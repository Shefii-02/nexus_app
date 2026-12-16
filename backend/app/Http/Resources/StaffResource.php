<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class StaffResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id' => $this->id,
            'department' => $this->staff?->department,
            'designation' => $this->staff?->designation,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->staff?->address,
            'status'  => $this->status ?? $this->status,
            'avatar' => $this->avatar_url,
            'role' => $this->getRoleNames()->first() ?? 'staff',
            'permissions' => $this->permissions_map,
            'created_at'=> $this->created_at,
            'last_active'=> $this->last_activation,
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
