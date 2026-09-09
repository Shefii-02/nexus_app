<?php

namespace Database\Seeders;

use App\Models\AppVersion;
use Illuminate\Database\Seeder;

class AppVersionSeeder extends Seeder
{
    /**
     * Seeds / refreshes the currently published release for each platform.
     * Safe to re-run — it upserts on (platform, version).
     *
     * Bump these values (or manage the `app_versions` table directly) each
     * time a new build is submitted to the stores. Set
     * `min_supported_version` to force-update everyone below that version.
     */
    public function run(): void
    {
        $releases = [
            [
                'platform'              => 'android',
                'version'               => '0.2.12',
                'build_number'          => 27,
                'min_supported_version' => null,
                'release_notes'         => 'Bug fixes and performance improvements.',
                'store_url'             => 'https://play.google.com/store/apps/details?id=in.univexa.bytbz',
            ],
            [
                'platform'              => 'ios',
                'version'               => '0.2.12',
                'build_number'          => 27,
                'min_supported_version' => null,
                'release_notes'         => 'Bug fixes and performance improvements.',
                'store_url'             => null, // set once the App Store listing is live
            ],
        ];

        foreach ($releases as $r) {
            AppVersion::updateOrCreate(
                ['platform' => $r['platform'], 'version' => $r['version']],
                [
                    'build_number'          => $r['build_number'],
                    'min_supported_version' => $r['min_supported_version'],
                    'release_notes'         => $r['release_notes'],
                    'store_url'             => $r['store_url'],
                    'is_active'             => true,
                    'published_at'          => now(),
                ]
            );
        }
    }
}
