<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CourseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

            // 🧾 BASIC
            'thumbnail' => $this->thumbnailMedia
                ? asset('storage/' . $this->thumbnailMedia->file_path)
                : null,
            'code' => $this->code,
            'name' => $this->name,
            'description' => $this->description,

            // 📅 DATES
            'started_at' => $this->started_at,
            'ended_at' => $this->ended_at,

            // 💰 PRICING
            'actual_price' => (float) $this->actual_price,
            'net_price' => (float) $this->net_price,

            // 🎯 FLAGS
            'coupon_available' => (bool) $this->coupon_available,
            'is_renewal' => (bool) $this->is_renewal,

            // 🧑‍🏫 TYPE
            'class_type' => $this->class_type,

            // 👨‍🏫 RELATION
            'teacher_id' => $this->teacher_id,

            'teacher' => $this->whenLoaded('teacher', function () {
                return [
                    'id' => $this->teacher->id,
                    'name' => $this->teacher->name ?? null,
                    'email' => $this->teacher->email ?? null,
                ];
            }),

            // 💳 FEE
            'fee_type' => $this->fee_type,
            'fee_amount' => (float) $this->fee_amount,
            'duration_days' => $this->duration_days,

            'students_count' => $this->when(isset($this->students_count), fn () => (int) $this->students_count),
            'classes_count' => $this->when(isset($this->classes_count), fn () => (int) $this->classes_count),
            'materials_count' => $this->when(isset($this->materials_count), fn () => (int) $this->materials_count),

            'addon_teachers' => $this->whenLoaded('teachers', fn () => $this->teachers->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->name,
                'email' => $t->email,
                'phone' => $t->phone,
            ])->values()),

            'students' => $this->whenLoaded('enrollments', fn () => $this->enrollments->map(fn ($a) => [
                'admission_id' => $a->id,
                'id' => $a->student?->id,
                'name' => $a->student?->name,
                'email' => $a->student?->email,
                'phone' => $a->student?->phone,
                'admission_date' => $a->admission_date,
                'expiry_date' => $a->expiry_date,
                'net_fee' => (float) $a->net_fee,
                'status' => $a->status,
            ])->values()),

            'classes' => $this->whenLoaded('classes', fn () => $this->classes->map(fn ($k) => [
                'id' => $k->id,
                'title' => $k->title,
                'class_number' => $k->class_number,
                'teacher' => $k->teacher?->name,
                'scheduled_date' => $k->scheduled_date,
                'duration_minutes' => $k->duration_minutes,
                'status' => $k->status,
            ])->values()),

            'materials' => $this->whenLoaded('materials', fn () => $this->materials->map(fn ($m) => [
                'id' => $m->id,
                'title' => $m->title,
                'material_type' => $m->material_type,
                'file_url' => $m->file_url,
                'status' => $m->status,
            ])->values()),

            // 📊 STATUS
            'status' => $this->status,

            // 🕒 META
            'created_at' => $this->created_at?->toDateTimeString(),
            'updated_at' => $this->updated_at?->toDateTimeString(),
        ];
    }
}
