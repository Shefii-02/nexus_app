<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class StaffPaymentResource
extends JsonResource
{
    public function toArray($request)
    {
        return [

            'id' => $this->id,

            'staff_id' => $this->staff_id,

            'staff'           => $this->whenLoaded('staff', fn() => [
                'id'    => $this->staff->id,
                'name'  => $this->staff->name,
                'email' => $this->staff->email,
                'phone' => $this->staff->phone,
                'department' => $this->staff->relationLoaded('staff') ? $this->staff->staff?->department : null,
                'designation' => $this->staff->relationLoaded('staff') ? $this->staff->staff?->designation : null,
                'avatar'=>$this->staff->avatar_url,
            ]),

            'salary_month' =>
            date('Y-m', strtotime($this->salary_month)),

            'salary_amount' =>
            floatval($this->salary_amount),

            'bonus_amount' =>
            floatval($this->bonus_amount),

            'deduction_amount' =>  floatval($this->deduction_amount),
            'deduction_reason' =>  $this->deduction_reason,

            'final_amount' =>  floatval($this->final_amount),

            'status' =>  $this->status,

            'payment_method'    => $this->payment_method,
            'payment_reference' => $this->payment_reference,
            'transaction_no'    => $this->transaction_no,
            'payment_date'      => $this->payment_date != null ? date('Y-m-d', strtotime($this->payment_date)) : "",
            'remarks' => $this->remarks,
            'created_at' => $this->created_at?->toDateTimeString(),
            'updated_at' => $this->updated_at?->toDateTimeString(),
            'created_by' => $this->created_by,
            'created_by_name' => $this->whenLoaded('createdBy', fn () => $this->createdBy?->name),
            'released_by' => $this->released_by,
            'released_by_name' => $this->whenLoaded('releaser', fn () => $this->releaser?->name),
        ];
    }
}
