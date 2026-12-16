<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class AdmissionRenewalResource extends JsonResource
{
    public function toArray($request)
    {
        $expiry = $this->current_expiry_date;
        $overdue = $this->status === 'pending' && $expiry && $expiry->lt(today());

        return [

            'id' => $this->id,

            'admission_id' => $this->admission_id,

            'student' => $this->student?->name,

            'student_id' => $this->student_id,

            'student_detail' => [
                'id' => $this->student?->id,
                'name' => $this->student?->name,
                'phone' => $this->student?->phone,
                'email' => $this->student?->email,
            ],

            'course' => $this->course?->name,

            'course_id' => $this->course_id,

            'course_detail' => [
                'id' => $this->course?->id,
                'name' => $this->course?->name,
                'code' => $this->course?->code,
                'fee_type' => $this->course?->fee_type,
            ],

            'current_expiry_date' => $this->current_expiry_date,

            'renewal_from' => $this->renewal_from,

            'renewal_to' => $this->renewal_to,

            'amount' => $this->amount,

            'discount_amount' => $this->discount_amount,

            'final_amount' => $this->final_amount,

            'status' => $this->status,

            'is_overdue' => $overdue,

            // negative = days past the current expiry
            'days_to_expiry' => $expiry ? today()->diffInDays($expiry, false) : null,

            'admission_status' => $this->admission?->status,

            'paid_at' => $this->paid_at,

            'remarks' => $this->remarks,

            'created_at' => $this->created_at,
        ];
    }
}
