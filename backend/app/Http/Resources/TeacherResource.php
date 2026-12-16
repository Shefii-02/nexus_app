<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class TeacherResource extends JsonResource
{
    public function toArray($request)
    {

        return [
            'id' => $this->id,
            'subject' => $this->teacher?->subject,
            'qualification' => $this->teacher?->qualification,
            'experience_years' => $this->teacher?->experience_years,
            'address' => $this->teacher?->address,
            'status'  => $this->status ?? $this->user->status,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'courses_count' => (int) ($this->courses_count ?? 0) + (int) ($this->assigned_courses_count ?? 0),
            'avatar' => $this->avatar_url,

            'created_at' => $this->created_at,
            'last_active' => $this->last_activation,
            'courses' => $this->when($this->relationLoaded('courses') && $this->relationLoaded('assignedCourses'), function () {
                $map = fn ($c, $role) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'code' => $c->code,
                    'class_type' => $c->class_type,
                    'status' => $c->status,
                    'started_at' => $c->started_at,
                    'ended_at' => $c->ended_at,
                    'role' => $role,
                ];

                return $this->courses->map(fn ($c) => $map($c, 'primary'))
                    ->concat(
                        $this->assignedCourses
                            ->reject(fn ($c) => $this->courses->contains('id', $c->id))
                            ->map(fn ($c) => $map($c, 'addon'))
                    )
                    ->values();
            }),
            'classes' => $this->when($this->relationLoaded('courseClasses'), fn () => $this->courseClasses->map(fn ($k) => [
                'id' => $k->id,
                'title' => $k->title,
                'course' => $k->course?->name,
                'class_number' => $k->class_number,
                'scheduled_date' => $k->scheduled_date,
                'duration_minutes' => $k->duration_minutes,
                'status' => $k->status,
            ])->values()),
            'user' => [
                'id' => $this->id,
                'name' => $this->name,
                'email' => $this->email,
                'phone' => $this->phone,
                'status'  => $this->status,
                'created_at' => $this->created_at,
                'last_active' => $this->last_activation,
                'last_activated' => $this->last_activation,
            ]
        ];
    }
}
