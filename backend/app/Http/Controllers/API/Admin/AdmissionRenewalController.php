<?php

namespace App\Http\Controllers\Api\Admin;

use App\DTOs\AdmissionRenewalDTO;
use App\Http\Controllers\API\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\AdmissionRenewalRequest;
use App\Http\Resources\AdmissionRenewalResource;
use App\Services\AdmissionRenewal\AdmissionRenewalService;
use Illuminate\Http\Request;

class AdmissionRenewalController extends Controller
{
    use ApiResponse;

    public function __construct(
        private AdmissionRenewalService $service
    ) {}

    public function due(Request $request)
    {
        return $this->paginatedResponse(
            AdmissionRenewalResource::collection(
                $this->service->due($request->query())
            )
        );
    }

    public function index(Request $request)
    {
        return $this->paginatedResponse(
            AdmissionRenewalResource::collection(
                $this->service->all($request->query())
            )
        );
    }

    public function show($id)
    {
        return $this->successResponse(
            new AdmissionRenewalResource(
                $this->service->find($id)
            )
        );
    }

    public function store(
        AdmissionRenewalRequest $request
    ) {
        return $this->successResponse(
            new AdmissionRenewalResource(
                $this->service->create(
                    AdmissionRenewalDTO::fromArray(
                        $request->validated()
                    )
                )
            )
        );
    }

    public function markPaid(Request $request, $id)
    {
        $request->validate(['payment_method' => 'nullable|string|in:cash,upi,card,bank_transfer,cheque,online']);

        return $this->successResponse(
            $this->service->markAsPaid($id, $request->input('payment_method', 'cash')),
            'Renewal paid successfully'
        );
    }
}
