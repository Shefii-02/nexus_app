<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserAppPermission extends Model
{
    protected $fillable = [
        'user_id',
        'permission_key',
        'granted',
    ];

    protected $casts = [
        'granted' => 'boolean',
    ];

    /**
     * Fixed set of valid permission keys — used for validation and seeding.
     *
     * Must stay in sync with `StaffPermissionKeys.all` in the Flutter app
     * (lib/screens/teams/staff.dart). Unknown keys are dropped on save via
     * `->only(self::KEYS)`, and User::getPermissionsMapAttribute() returns
     * every key here, defaulting to false.
     */
    public const KEYS = [
        'group_manage',
        'individual_chat_manage',
        'course_manage',
        'admission_manage',
        'teacher_manage',
        'staff_manage',
        'student_manage',
        'teacher_payments',
        'staff_payments',
        'teacher_payment_manage',
        'staff_payment_manage',
        'payment_manage',
        'announcement_manage',
        'notification_manage',
        'notification_off_users_view',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
