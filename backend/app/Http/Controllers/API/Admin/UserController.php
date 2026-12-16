<?php

namespace App\Http\Controllers\API\Admin;

use App\Chat\Events\UserOnlineStatus;
use App\Http\Controllers\Controller;
use App\Http\Controllers\API\ApiResponse;
use App\Http\Requests\StoreTeacherRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Models\UserPlatform;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use App\Services\Media\MediaService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

class UserController extends Controller
{
    use ApiResponse;

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        $userData = User::find($user->id);

        return $this->successResponse(UserResource::make($userData), 'User profile retrieved successfully');
    }



    /** the logged-in user edits their own details (never role, status or permissions) */
    public function updateOwnProfile(Request $request, MediaService $media): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'name'   => ['required', 'string', 'max:255'],
            'email'  => ['nullable', 'email', 'max:255', 'unique:users,email,' . $user->id],
            'phone'  => ['nullable', 'string', 'max:20', 'unique:users,phone,' . $user->id],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_avatar' => ['nullable', 'boolean'],
        ]);

        $update = collect($data)->only(['name', 'email', 'phone'])->all();

        if ($request->hasFile('avatar')) {
            $update['avatar'] = $media->upload($request->file('avatar'), $user->id, 'avatar')->id;
        } elseif ($request->boolean('remove_avatar')) {
            // back to the generated initials picture
            $update['avatar'] = null;
        }

        $user->update($update);

        return $this->successResponse(
            UserResource::make($user->fresh()),
            'Profile updated successfully'
        );
    }

    public function changeOwnPassword(Request $request): JsonResponse
    {
        $user = $request->user();

        // an admin "logged in as" this user must not be able to change their password
        if (auth('api')->payload()->get('impersonated_by')) {
            return $this->errorResponse('Not allowed while signed in as another user', null, 403);
        }

        $request->validate([
            'current_password' => ['required', 'string'],
            'password'         => ['required', 'confirmed', Password::min(8)],
        ]);

        if (!Hash::check($request->current_password, $user->password)) {
            return $this->errorResponse('Current password is incorrect', ['current_password' => ['Current password is incorrect']], 422);
        }

        // the model's "hashed" cast hashes it
        $user->update(['password' => $request->password]);

        return $this->successResponse(null, 'Password changed successfully');
    }

    public function allUsers(Request $request): JsonResponse
    {
        $filters = request()->query('filters', []);
        $users = User::get();
        $q = $request->q;

        $users = User::query()
            ->when($q, function ($query) use ($q) {
                $query->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%");
            })
            ->limit(20)
            ->get();

        return response()->json([
            'data' => UserResource::collection($users)
        ]);
    }

    public function byRole(Request $request)
    {
        $validated = $request->validate(['role' => 'required|in:admin,staff,teacher,student']);
        $meId = $request->user()->id;

        $users = User::where('acc_type', $validated['role'])
            ->where('id', '!=', $meId)
            ->get();

        return response()->json([
            'data' => UserResource::collection($users)
        ]);
        // return response()->json(['data' => $users]);
    }

    public function RegisterDevice(Request $request)
    {
        $user = $request->user();

        // Older app builds don't send this field — default to enabled so their
        // behaviour is unchanged. When notifications are off we also clear the
        // push tokens so the FCM / call notification services naturally skip
        // this user (they already `continue` on a null token).
        $notificationsEnabled = $request->boolean('notifications_enabled', true);

        UserPlatform::updateOrCreate(
            [
                // 'device_id' => $request->device_id,
                'user_id' => $user->id
            ],
            [
                'fcm_token' => $notificationsEnabled ? $request->fcm_token : null,
                'voip_token' => $notificationsEnabled ? $request->voip_token : null,
                'notifications_enabled' => $notificationsEnabled,
                'platform' => $request->platform,
                'ip_address' => $request->ip(),
                'device_info' => $request->device_info,
                'app_version' => $request->app_version,
                'last_active_at' => $request->last_active_at,
                'latitude' => $request->latitude,
                'longitude' => $request->longitude,
                'district' => $request->district,
                'city'    => $request->city,
                'status' => 'active'
            ]
        );

        broadcast(
            new UserOnlineStatus($user->id, true, now())
        );

        return response()->json([
            'status' => true,
            'message' => 'Device Registered'
        ]);
    }

    /**
     * Lightweight update of just the OS notification-permission state for the
     * current user's device row. Called by the app on launch / resume so the
     * "notification-off users" list stays accurate without a full device
     * re-registration.
     */
    public function updateNotificationState(Request $request): JsonResponse
    {
        $user = $request->user();
        $enabled = $request->boolean('enabled');

        $values = ['notifications_enabled' => $enabled, 'status' => 'active'];

        if (! $enabled) {
            $values['fcm_token'] = null;
            $values['voip_token'] = null;
        }

        UserPlatform::updateOrCreate(['user_id' => $user->id], $values);

        return response()->json([
            'status' => true,
            'message' => 'Notification state updated',
        ]);
    }


    public function visitorStore(Request $request)
    {
        $currentUser = $request->user();

        UserPlatform::updateOrCreate(
            [
                // 'device_id' => $request->device_id,
                'user_id'   => $currentUser->id
            ],
            [
                'last_active_at' => now(),
                'status'         => 'active'
            ]
        );

        $user = User::find($currentUser->id);

        $user->last_activation = now();

        if (!$user->last_login) {
            $user->last_login = now();
        }

        $user->save();

        return response()->json([
            'status' => true,
            'message' => 'Time Updated'
        ]);
    }

    public function search(Request $request)
    {
        $q = isset($request->q) ? $request->string('q')->trim() : $request->string('search')->trim();


        if ($q->length() < 2) {
            return response()->json(['data' => []]);
        }

        $users = \App\Models\User::query()
            ->where(function ($query) use ($q) {
                $query->where('name',   'like', "%{$q}%")
                    ->orWhere('email',  'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%");
            })
            ->where('id', '!=', $request->user()->id)
            ->select('id', 'name', 'email', 'phone', 'avatar')
            ->limit(20)
            ->get();

        return response()->json(['status' => true, 'data' => $users]);
    }



    public function teacherSearch(Request $request): JsonResponse
    {
        $filters = request()->query('filters', []);
        $users = User::get();
        $q = $request->q ?? $request->search;

        if($q && strlen($q) < 1) {
            return response()->json(['data' => []]);
        }

        $users = User::query()
            ->where('acc_type', 'teacher')
            ->when($q, function ($query) use ($q) {
                $query->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%");
            })
            ->limit(20)
            ->get();

        return response()->json([
            'data' => UserResource::collection($users)
        ]);
    }
    public function staffSearch(Request $request): JsonResponse
    {
        $filters = request()->query('filters', []);
        $users = User::get();
        $q = $request->q ?? $request->search;

         if($q && strlen($q) < 1) {
            return response()->json(['data' => []]);
        }


        $users = User::query()
            ->where('acc_type', 'staff')
            ->when($q, function ($query) use ($q) {
                $query->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%");
            })
            ->limit(20)
            ->get();

        return response()->json([
            'data' => UserResource::collection($users)
        ]);
    }



    public function destroyAccount(Request $request)
    {
        $user = $request->user();

        DB::beginTransaction();
        try {
            $this->deleteUserData($user);

            $userId = $user->id;
            $user->forceDelete(); // ← permanent delete, bypasses SoftDeletes

            DB::commit();

            Log::info("Account permanently deleted", ['user_id' => $userId]);

            return response()->json(['message' => 'Account deleted successfully']);
        } catch (Throwable $e) {
            DB::rollBack();
            Log::error('Account deletion failed', [
                'user_id' => $user->id,
                'error'   => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Failed to delete account',
            ], 500);
        }
    }

    private function deleteUserData(User $user): void
    {
        DB::table('activity_logs')->where('user_id', $user->id)->delete();
        DB::table('announcement_user')->where('user_id', $user->id)->delete();
        DB::table('app_notifications')->where('user_id', $user->id)->delete();
        DB::table('calls')->where('teacher_id', $user->id)->delete();
        DB::table('calls')->where('student_id', $user->id)->delete();
        DB::table('call_recipients')->where('student_id', $user->id)->delete();
        DB::table('conversation_participants')->where('user_id', $user->id)->delete();

        // ── Messages: must clean up dependents BEFORE deleting the messages ──
        $messageIds = DB::table('messages')->where('sender_id', $user->id)->pluck('id');

        if ($messageIds->isNotEmpty()) {
            DB::table('message_reactions')->whereIn('message_id', $messageIds)->delete();
            DB::table('message_reads')->whereIn('message_id', $messageIds)->delete();

            // Polls attached to this user's messages
            $pollIds = DB::table('polls')->whereIn('message_id', $messageIds)->pluck('id');
            if ($pollIds->isNotEmpty()) {
                DB::table('poll_votes')->whereIn('poll_id', $pollIds)->delete();
                DB::table('poll_options')->whereIn('poll_id', $pollIds)->delete();
                DB::table('polls')->whereIn('id', $pollIds)->delete();
            }

            // Other messages replying to this user's messages — don't cascade-delete
            // those messages, just detach the reply link.
            DB::table('messages')->whereIn('reply_to', $messageIds)->update(['reply_to' => null]);
        }

        DB::table('messages')->where('sender_id', $user->id)->delete();
        DB::table('message_reactions')->where('user_id', $user->id)->delete(); // reactions THIS user made elsewhere
        DB::table('message_reads')->where('user_id', $user->id)->delete();
        DB::table('poll_votes')->where('user_id', $user->id)->delete(); // votes THIS user cast elsewhere

        DB::table('refresh_tokens')->where('user_id', $user->id)->delete();
        DB::table('staff')->where('user_id', $user->id)->delete();
        DB::table('staff_payments')->where('staff_id', $user->id)->delete();
        DB::table('students')->where('user_id', $user->id)->delete();
        DB::table('teachers')->where('user_id', $user->id)->delete();
        DB::table('teachers_courses')->where('teacher_id', $user->id)->delete();
        DB::table('teacher_payments')->where('teacher_id', $user->id)->delete();
        DB::table('teacher_payment_items')->where('teacher_id', $user->id)->delete();
        DB::table('user_app_permissions')->where('user_id', $user->id)->delete();
        DB::table('user_devices')->where('user_id', $user->id)->delete();
        DB::table('user_platforms')->where('user_id', $user->id)->delete();

        // ── Courses / conversations this user "owns" — DECIDE how to handle ──
        // (see explanation above — reassign, block, or cascade; nulling shown
        // here only works if these columns are nullable in your schema)
        DB::table('courses')->where('teacher_id', $user->id)->update(['teacher_id' => null]);
        DB::table('conversations')->where('created_by', $user->id)->update(['created_by' => 1]);

        // ── Media files: delete storage files AND their DB rows ──────────────
        $mediaFiles = DB::table('media_files')->where('user_id', $user->id)->get();
        foreach ($mediaFiles as $mediaFile) {
            if ($mediaFile->file_path && Storage::exists($mediaFile->file_path)) {
                Storage::delete($mediaFile->file_path);
            }
        }
        DB::table('media_files')->where('user_id', $user->id)->delete();
    }
}
