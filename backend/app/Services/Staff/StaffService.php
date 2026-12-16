<?php

namespace App\Services\Staff;

use App\DTOs\StaffDTO;
use App\Models\Staff;
use App\Models\User;
use App\Repositories\Staff\StaffRepositoryInterface;
use App\Services\BaseService;
use Illuminate\Support\Facades\DB;

class StaffService extends BaseService
{
    public function __construct(StaffRepositoryInterface $repository)
    {
        parent::__construct($repository);
    }

   public function create(StaffDTO $dto): object
{
    return DB::transaction(function () use ($dto) {

        $user = User::withTrashed()
            ->where('phone', $dto->phone)
            ->first();

        /*
        |--------------------------------------------------------------------------
        | Existing User
        |--------------------------------------------------------------------------
        */

        if ($user) {

            // Restore soft-deleted user
            if ($user->trashed()) {
                $user->restore();
            }

            // Update user data
            $user->update(
                $dto->toUserArray()
            );

            // role chosen in the form (defaults to staff)
            $user->syncRoles([$dto->role]);

            // Find existing staff record
            $staff = Staff::where('user_id', $user->id)->first();

            if ($staff) {

                $staff->update(
                    $dto->toStaffArray($user->id)
                );

                return $staff->fresh();
            }

            // User exists but staff record doesn't exist
            return Staff::create(
                $dto->toStaffArray($user->id)
            );
        }

        /*
        |--------------------------------------------------------------------------
        | New User
        |--------------------------------------------------------------------------
        */

        $user = User::create(
            $dto->toUserArray()
        );

        $user->assignRole($dto->role);

        return Staff::create(
            $dto->toStaffArray($user->id)
        );
    });
}

    public function update(int $id, StaffDTO $dto): object
    {
        return DB::transaction(function () use ($id, $dto) {

            $staff = $this->repository->find($id);

            if (!$staff) {
                throw new \Exception('Staff not found');
            }

            // 🔹 1. Update USER TABLE
            $userData = array_filter([
                'name' => $dto->name,
                'email' => $dto->email,
                'phone' => $dto->phone,
                'status' => $dto->status,
                'password' => $dto->password ? bcrypt($dto->password) : null,
            ], fn($v) => $v !== null);

            if (!empty($userData)) {
                $staff->update($userData);
            }

            // 🔹 1b. Role (only changed when the form sent one)
            if ($dto->roleSent) {
                $staff->syncRoles([$dto->role]);
            }

            // 🔹 2. Update STAFF TABLE
            $staffData = array_filter([
                'department' => $dto->department,
                'designation' => $dto->designation,
                'phone' => $dto->phone,
                'address' => $dto->address,
                'status' => $dto->status,
            ], fn($v) => $v !== null);

            if (!empty($staffData)) {
                $staff->staff()->updateOrCreate(
                    [
                        'user_id' => $staff->id,
                    ],
                    $staffData
                );
            }

            return $staff->fresh()->load('staff');
        });
    }

    public function getByUserId(int $userId): ?object
    {
        return $this->repository->findByUserId($userId);
    }

    public function getByDepartment(string $department, int $page = 1, int $perPage = 15)
    {
        return $this->repository->getByDepartment($department);
    }

    public function getActive(int $page = 1, int $perPage = 15)
    {
        return $this->repository->getActiveStaff();
    }

    public function delete(int $id): bool
    {
        return DB::transaction(function () use ($id) {
            return $this->repository->delete($id);
        });
    }

    public function forceDelete(int $id): bool
    {
        return User::withTrashed()->findOrFail($id)->forceDelete(); // permanent delete
    }
}
