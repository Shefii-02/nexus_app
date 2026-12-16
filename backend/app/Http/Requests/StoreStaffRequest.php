<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Http\Exceptions\HttpResponseException;

class StoreStaffRequest extends BaseRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'password' => 'nullable',
            'phone' => 'required|string|max:20|unique:users,phone',
            // staff accounts can hold any role except the built-in admin / student / teacher ones
            'role' => ['nullable', 'string', \Illuminate\Validation\Rule::exists('roles', 'name')->where('guard_name', 'api'), \Illuminate\Validation\Rule::notIn(['admin', 'student', 'teacher'])],
            'department' => 'nullable|string|max:255',
            'designation' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:500',
        ];
    }
    protected function failedValidation(Validator $validator)
    {
        throw new HttpResponseException(response()->json([
            'status' => false,
            'message' => 'Validation failed',
            'errors' => $validator->errors(),
        ], 422));
    }
}
