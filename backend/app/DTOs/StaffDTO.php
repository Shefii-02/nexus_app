<?php

namespace App\DTOs;

class StaffDTO
{
    public function __construct(
        public string $department,
        public string $designation,
        public string $name,
        public string $email,
        public string $password,
        public string $phone,
        public string $address,
        public string $acc_type = 'staff',
        public string $status = 'active',
        public string $role = 'staff',
        public bool $roleSent = false,
    ) {}

    public static function fromArray(array $data): self
    {
        return new self(
            department: $data['department'] ?? '',
            designation: $data['designation'] ?? '',
            name: $data['name'] ?? '',
            email: $data['email'] ?? '',
            password: $data['password'] ?? '',
            // phone: $data['phone'] ?? '',
            phone: self::formatPhone($data['phone'] ?? ''),
            address: $data['address'] ?? '',
            // $data['acc_type'] ??
            acc_type:  'staff',
            status: $data['status'] ?? 'active',
            role: !empty($data['role']) ? $data['role'] : 'staff',
            roleSent: !empty($data['role']),
        );
    }
    public function toUserArray(): array
    {
        return [
            'name' => $this->name,
            'email' => $this->email,
            'password' => bcrypt($this->password),
            'phone' => $this->phone,
            'acc_type' => $this->acc_type,
            'status' => $this->status,
        ];
    }

    public function toStaffArray(int $userId): array
    {
        return [
            'user_id' => $userId,
            'department' => $this->department,
            'designation' => $this->designation,
            'name' => $this->name,
            'email' => $this->email,
            'password' => $this->password,
            'phone' => $this->phone,
            'address' => $this->address,
            'status' => $this->status,
        ];
    }


    private static function formatPhone(?string $phone): string
    {
        if (empty($phone)) {
            return '';
        }

        // Remove all non-numeric characters except +
        $phone = preg_replace('/[^0-9+]/', '', trim($phone));

        // Remove leading +
        $phone = ltrim($phone, '+');

        // Remove country code 91 if present
        if (str_starts_with($phone, '91')) {
            $phone = substr($phone, 2);
        }

        // Keep only last 10 digits
        $phone = substr($phone, -10);

        return '+91 ' . $phone;
    }
}
