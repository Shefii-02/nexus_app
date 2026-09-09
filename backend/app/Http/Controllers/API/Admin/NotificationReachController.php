<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\API\ApiResponse;
use App\Models\User;
use App\Models\UserPlatform;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Lists users the app can't reach with push notifications — either their device
 * reported OS notifications as off, their push token was invalidated, or they
 * never registered a device. Used by the admin/staff "Notifications Off" screen.
 */
class NotificationReachController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()->hasAppPermission('notification_off_users_view'),
            403,
            'You do not have permission to view this list.'
        );

        // Device rows that exist but can't receive a push.
        $offPlatformIds = UserPlatform::whereNull('deleted_at')
            ->where(function ($q) {
                $q->where('notifications_enabled', false)
                    ->orWhereNull('fcm_token');
            })
            ->pluck('user_id')
            ->unique();

        $registeredIds = UserPlatform::whereNull('deleted_at')
            ->pluck('user_id')
            ->unique();

        $neverRegisteredIds = User::whereNotIn('id', $registeredIds)->pluck('id');

        $ids = $offPlatformIds->merge($neverRegisteredIds)->unique()->values();

        $q = trim((string) $request->query('q', ''));
        $accType = $request->query('acc_type');

        $paginator = User::with('media')
            ->whereIn('id', $ids)
            ->when($q !== '', fn ($query) => $query->where(function ($w) use ($q) {
                $w->where('name', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%");
            }))
            ->when($accType, fn ($query) => $query->where('acc_type', $accType))
            ->orderBy('name')
            ->paginate($request->integer('per_page', 200));

        $platforms = UserPlatform::whereNull('deleted_at')
            ->whereIn('user_id', $paginator->getCollection()->pluck('id'))
            ->get()
            ->keyBy('user_id');

        $paginator->through(function (User $user) use ($platforms) {
            $platform = $platforms->get($user->id);

            if ($platform === null) {
                $reason = 'never_registered';
            } elseif ($platform->notifications_enabled === false) {
                $reason = 'disabled';
            } else {
                $reason = 'no_token';
            }

            return [
                'id'             => $user->id,
                'name'           => $user->name,
                'acc_type'       => $user->acc_type,
                'avatar'         => $user->avatar_url,
                'phone'          => $user->phone,
                'reason'         => $reason,
                'last_active_at' => $platform?->last_active_at,
            ];
        });

        return $this->paginatedResponse($paginator, 'Notification-off users retrieved');
    }
}
