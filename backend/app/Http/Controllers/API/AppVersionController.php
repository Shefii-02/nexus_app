<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\AppVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AppVersionController extends Controller
{
    use ApiResponse;

    private const DEFAULT_STORE_URLS = [
        'android' => 'https://play.google.com/store/apps/details?id=in.univexa.bytbz',
        // Numeric App Store id is filled in once the app is live; until then
        // the client falls back to its own configured URL.
        'ios' => null,
    ];

    /**
     * GET /api/app-version?platform=ios&version=0.2.12&build=27
     *
     * Public — the client calls this on launch (even with an expired token)
     * to decide whether to show an optional or a forced update prompt.
     */
    public function check(Request $request): JsonResponse
    {
        $data = $request->validate([
            'platform' => ['required', 'in:android,ios'],
            'version'  => ['nullable', 'string', 'max:32'],
            'build'    => ['nullable', 'integer'],
        ]);

        $platform = $data['platform'];
        $currentVersion = $data['version'] ?? '0.0.0';
        $currentBuild = $data['build'] ?? 0;

        $latest = AppVersion::latestFor($platform);

        if (!$latest) {
            return $this->successResponse([
                'update_available' => false,
                'force_update'     => false,
            ], 'No published version on record');
        }

        $updateAvailable =
            AppVersion::compareVersions($currentVersion, $latest->version) < 0
            || $currentBuild < $latest->build_number;

        $forceUpdate = false;
        if ($latest->min_supported_version) {
            $forceUpdate = AppVersion::compareVersions(
                $currentVersion,
                $latest->min_supported_version
            ) < 0;
        }

        return $this->successResponse([
            'update_available'      => $updateAvailable,
            'force_update'          => $forceUpdate,
            'latest_version'        => $latest->version,
            'latest_build'          => $latest->build_number,
            'min_supported_version' => $latest->min_supported_version,
            'release_notes'         => $latest->release_notes,
            'store_url'             => $latest->store_url
                ?: (self::DEFAULT_STORE_URLS[$platform] ?? null),
        ], 'Version info');
    }
}
