<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\API\ApiResponse;
use App\Http\Controllers\Controller;
use App\Services\Report\ReportCenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportCenterController extends Controller
{
    use ApiResponse;

    public function __construct(private ReportCenter $reports) {}

    private function denied(Request $request): ?JsonResponse
    {
        return in_array($request->user()?->acc_type, ['admin', 'staff'])
            ? null
            : $this->errorResponse('Not authorized', null, 403);
    }

    /** list of reports with the filters each one accepts */
    public function catalog(Request $request): JsonResponse
    {
        if ($denied = $this->denied($request)) {
            return $denied;
        }

        return $this->successResponse([
            'reports' => $this->reports->catalog(),
            'options' => $this->reports->options(),
        ]);
    }

    public function show(Request $request, string $key): JsonResponse
    {
        if ($denied = $this->denied($request)) {
            return $denied;
        }

        $result = $this->reports->run($key, $request->query());

        return $result
            ? $this->successResponse($result)
            : $this->errorResponse('Unknown report', null, 404);
    }
}
