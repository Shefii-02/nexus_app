<?php
namespace App\Http\Resources;
use Illuminate\Http\Resources\Json\JsonResource;

class RoleResource extends JsonResource
{
    public function toArray($req)
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'label' => str_replace('.', ' ', ucfirst($this->name)),
            'users_count' => (int) ($this->users_count ?? 0),
            'permissions' => PermissionResource::collection($this->permissions),
        ];
    }
}
