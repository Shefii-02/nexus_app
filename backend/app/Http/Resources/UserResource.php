<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'acc_type' => $this->acc_type,
            'status' => $this->status,
            'created_at' => $this->created_at,
            'last_active' => $this->last_activation,
            'avatar' => $this->avatar_url,
            'parent_name' => $this->student?->parent_name,
            'role' => $this->acc_type,
            'roles' => $this->getRoleNames(),
            'permission_names' => $this->allPermissionNames(),
            // 'permissions' => $this->getAllPermissions()->pluck('name'),
            'permissions' => $this->permissions_map,
            'profile_complete' => !empty($this->email),
            'app_permissions' => $this->permissions_map,
        ];
    }
}

