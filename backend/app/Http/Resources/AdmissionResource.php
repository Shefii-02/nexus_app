<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdmissionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [

            'id' => $this->id,

            'student_id' => $this->student_id,

            'student' => $this->whenLoaded(
                'student',
                fn() => [
                    'id' => $this->student?->id,
                    'name' => $this->student?->name,
                    'email' => $this->student?->email,
                    'phone' => $this->student?->phone,
                    'avatar'=>$this->student?->avatar_url,
                ]
            ),

            'student_admissions_count' => isset($this->student_admissions_count) ? (int) $this->student_admissions_count : null,

            // course chat group: does it exist, and has this student joined it
            'group_id' => $this->groupState()['group_id'],
            'in_group' => $this->groupState()['in_group'],

            'student_name' => $this->student?->name,
            'course_name' => $this->course?->name,

            'course_id' => $this->course_id,

            'course' => $this->whenLoaded(
                'course',
                fn() => [
                    'id' => $this->course?->id,
                    'name' => $this->course?->name,
                    'actual_price' => $this->course?->actual_price,
                    'fee_type' => $this->course?->fee_type,
                    'duration_days' => $this->course?->duration_days,
                    'is_renewal' => $this->course?->is_renewal,
                ]
            ),

            'teacher_id' => $this->teacher_id,

            'teacher' => $this->whenLoaded(
                'teacher',
                fn() => [
                    'id' => $this->teacher?->id,
                    'name' => $this->teacher?->name,
                ]
            ),

            'actual_fee' => $this->actual_fee,

            'discount_amount' => $this->discount_amount,

            'discount_reason' => $this->discount_reason,

            'coupon_id' => $this->coupon_id,

            'net_fee' => $this->net_fee,

            'total_paid' =>
            $this->payments->sum('amount'),

            'balance_amount' =>
            $this->net_fee -
                $this->payments->sum('amount'),

            'payments' => $this->whenLoaded(
                'payments',
                fn() => $this->payments->map(
                    fn($payment) => [
                        'id' => $payment->id,
                        'amount' => $payment->amount,
                        'payment_method' => $payment->payment_method,
                        'transaction_no' => $payment->transaction_no,
                        'remarks' => $payment->remarks,
                        'paid_at' => $payment->paid_at,
                    ]
                )
            ),

            'admission_date' => $this->admission_date,

            'expiry_date' => $this->expiry_date,

            'status' => $this->status,

            'notes' => $this->notes,

            'created_by' => $this->created_by,

            'created_at' => $this->created_at,

            'updated_at' => $this->updated_at,
        ];
    }

    /** uses the list query's columns when present, otherwise looks it up (single admission) */
    private function groupState(): array
    {
        if (array_key_exists('in_group', $this->resource->getAttributes())) {
            return [
                'group_id' => $this->group_id ? (int) $this->group_id : null,
                'in_group' => (bool) $this->in_group,
            ];
        }

        $group = \App\Models\Conversation::where('type', 'group')
            ->where('module_id', $this->course_id)
            ->first();

        return [
            'group_id' => $group?->id,
            'in_group' => $group
                ? \App\Models\ConversationParticipant::where('conversation_id', $group->id)
                    ->where('user_id', $this->student_id)
                    ->where('status', 'active')
                    ->exists()
                : false,
        ];
    }
}
