<?php

namespace App\Chat\Controllers;

use App\Http\Controllers\Controller;
use App\Chat\Models\Conversation;
use App\Chat\Resources\ConversationDetailResource;
use App\Chat\Resources\MainConversationResource;
use App\Models\ConversationParticipant;
use App\Models\MediaFile;
use App\Models\User;
use App\Services\Notification\FcmNotificationService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ConversationController extends Controller
{
    /**
     * List all conversations for the authenticated user.
     * Includes last message, unread count, participant info.
     */

    public function index(Request $request): JsonResponse
    {
        $user   = $request->user();
        $userId = $user->id;
        $search  = trim((string) $request->query('search', ''));
        $tab     = $request->query('tab', 'all');
        $page    = max(1, (int) $request->query('page', 1));
        // no per_page keeps the old behaviour (everything) for older clients
        $perPage = min(1000, max(1, (int) $request->query('per_page', 1000)));
        // $conversations = Conversation::with([
        //     'participants.user:id,name,avatar,acc_type,phone,email',
        //     'messages' => fn($q) => $q->latest()->limit(1),
        //     'messages.sender:id,name',
        //     'media',
        // ])
        //     ->forUser($userId)
        //     ->where('conversations.status', '!=', 'archived')
        //     ->leftJoin('conversation_participants as cp', function ($join) use ($userId) {
        //         $join->on('cp.conversation_id', '=', 'conversations.id')
        //             ->where('cp.user_id', $userId)
        //             ->where('cp.status', 'active');
        //     })
        //     ->select('conversations.*')
        //     // ->selectSub(function ($q) use ($userId) {
        //     //     $q->from('messages')
        //     //         ->selectRaw('COUNT(*)')
        //     //         ->whereColumn('messages.conversation_id', 'conversations.id')
        //     //         ->where('messages.sender_id', '!=', $userId)
        //     //         ->whereNull('messages.read_at'); // Adjust according to your schema
        //     // }, 'unread_count')
        //     ->selectSub(function ($q) use ($userId) {
        //         $q->from('messages')
        //             ->selectRaw('COUNT(*)')
        //             ->whereColumn('messages.conversation_id', 'conversations.id')
        //             ->where('messages.sender_id', '!=', $userId)
        //             ->whereNotExists(function ($sub) use ($userId) {
        //                 $sub->selectRaw(1)
        //                     ->from('message_reads')
        //                     ->whereColumn('message_reads.message_id', 'messages.id')
        //                     ->where('message_reads.user_id', $userId);
        //             });
        //     }, 'unread_count')
        //     ->orderByDesc('cp.is_pinned')
        //     ->orderByDesc('unread_count')
        //     ->orderByDesc(function ($q) {
        //         $q->select('created_at')
        //             ->from('messages')
        //             ->whereColumn('messages.conversation_id', 'conversations.id')
        //             ->latest()
        //             ->limit(1);
        //     })
        //     ->paginate(1000);
        // // $conversations = Conversation::with([
        // //     'participants.user:id,name,avatar,acc_type,phone,email',
        //     'messages' => fn($q) => $q->latest()->limit(1),
        //     'messages.sender:id,name',
        //     'media', // ← group avatar relation; remove if you don't have this
        // ])
        //     ->forUser($userId)
        //     ->where('status', '!=', 'archived')
        //     ->orderByDesc(function ($query) {
        //         $query->select('created_at')
        //             ->from('messages')
        //             ->whereColumn('conversation_id', 'conversations.id')
        //             ->latest()
        //             ->limit(1);
        //     })
        //     ->paginate(1000);

        // $conversations->getCollection()->transform(function ($conv) use ($user) {
        //     $activeParticipants = $conv->participants->where('status', 'active');
        //     $participant = $activeParticipants->firstWhere('user_id', $user->id);

        //     $conv->unread_count = $conv->getUnreadCountFor($user->id);
        //     $conv->is_muted = $participant?->is_muted ?? false;
        //     $conv->is_pinned = $participant?->is_pinned ?? false;

        //     $conv->reply_permission_value = $conv->reply_permission;
        //     $conv->reply_permission = $conv->canUserSend($user) ?? 0;

        //     $conv->total_members = $activeParticipants->count();

        //     if ($conv->type === 'single') {
        //         $otherParticipant = $activeParticipants
        //             ->first(fn($p) => $p->user_id != $user->id);
        //         $conv->other_user = $otherParticipant?->user;
        //     }

        //     $conv->module_id = $conv->module_id ?? null;
        //     $conv->type = $conv->type ?? 'single';

        //     return $conv;
        // });

        $conversations = Conversation::with([
            'participants.user:id,name,avatar,acc_type,phone,email',
            'messages' => fn($q) => $q->latest()->limit(1),
            'messages.sender:id,name',
            'media',
        ])
            ->forUser($userId)
            ->where('conversations.status', '!=', 'archived')
            ->leftJoin('conversation_participants as cp', function ($join) use ($userId) {
                $join->on('cp.conversation_id', '=', 'conversations.id')
                    ->where('cp.user_id', '=', $userId)
                    ->where('cp.status', '=', 'active');
            })
            ->select('conversations.*')
            ->orderByDesc('cp.is_pinned')
            ->orderByDesc(function ($query) {
                $query->select('created_at')
                    ->from('messages')
                    ->whereColumn('messages.conversation_id', 'conversations.id')
                    ->latest()
                    ->limit(1);
            })
            ->when($search !== '', function ($q) use ($search, $userId) {
                $like = '%' . $search . '%';
                $q->where(function ($w) use ($like, $userId) {
                    $w->where('conversations.title', 'like', $like)
                        ->orWhere(function ($single) use ($like, $userId) {
                            $single->where('conversations.type', 'single')
                                ->whereHas('participants', function ($p) use ($like, $userId) {
                                    $p->where('user_id', '!=', $userId)
                                        ->where('status', 'active')
                                        ->whereHas('user', fn ($u) => $u->where('name', 'like', $like)
                                            ->orWhere('phone', 'like', $like)
                                            ->orWhere('email', 'like', $like));
                                });
                        })
                        ->orWhereExists(function ($m) use ($like) {
                            $m->select(DB::raw(1))->from('messages')
                                ->whereColumn('messages.conversation_id', 'conversations.id')
                                ->where('messages.is_deleted', false)
                                ->where('messages.message', 'like', $like);
                        });
                });
            })
            ->when($tab === 'groups', fn ($q) => $q->where('conversations.type', 'group'))
            ->when($tab === 'unread', function ($q) use ($userId) {
                $q->whereExists(function ($m) use ($userId) {
                    $m->select(DB::raw(1))->from('messages')
                        ->whereColumn('messages.conversation_id', 'conversations.id')
                        ->where('messages.sender_id', '!=', $userId)
                        ->where('messages.is_deleted', false)
                        ->where(function ($w) {
                            $w->whereNull('cp.last_read_at')
                                ->orWhereColumn('messages.created_at', '>', 'cp.last_read_at');
                        });
                });
            })
            ->paginate($perPage, ['*'], 'page', $page);

        $conversations->getCollection()->transform(function ($conv) use ($user, $search) {

            if ($search !== '') {
                $conv->matched_message = \App\Chat\Models\Message::where('conversation_id', $conv->id)
                    ->where('is_deleted', false)
                    ->where('message', 'like', '%' . $search . '%')
                    ->latest()
                    ->first(['id', 'message', 'created_at']);
            }

            $activeParticipants = $conv->participants->where('status', 'active');
            $participant = $activeParticipants->firstWhere('user_id', $user->id);
            $conv->unread_count = $conv->getUnreadCountFor($user->id);
            $conv->is_muted = $participant?->is_muted ?? false;
            $conv->is_pinned = $participant?->is_pinned ?? false;
            $conv->reply_permission_value = $conv->reply_permission;
            $conv->can_reply = $conv->canUserSend($user);

            $conv->total_members = $activeParticipants->count();
            if ($conv->type === 'single') {
                $otherParticipant = $activeParticipants->first(fn($p) => $p->user_id != $user->id);
                $conv->other_user = $otherParticipant?->user;
            }
            $conv->module_id = $conv->module_id ?? null;
            $conv->type = $conv->type ?? 'single';
            return $conv;
        });
        // tab totals, independent of the search text and the selected tab
        $base = fn () => Conversation::forUser($userId)
            ->where('conversations.status', '!=', 'archived')
            ->leftJoin('conversation_participants as cp', function ($join) use ($userId) {
                $join->on('cp.conversation_id', '=', 'conversations.id')
                    ->where('cp.user_id', '=', $userId)
                    ->where('cp.status', '=', 'active');
            });

        $counts = [
            'all'    => $base()->count('conversations.id'),
            'groups' => $base()->where('conversations.type', 'group')->count('conversations.id'),
            'unread' => $base()->whereExists(function ($m) use ($userId) {
                $m->select(DB::raw(1))->from('messages')
                    ->whereColumn('messages.conversation_id', 'conversations.id')
                    ->where('messages.sender_id', '!=', $userId)
                    ->where('messages.is_deleted', false)
                    ->where(function ($w) {
                        $w->whereNull('cp.last_read_at')
                            ->orWhereColumn('messages.created_at', '>', 'cp.last_read_at');
                    });
            })->count('conversations.id'),
        ];

        return response()->json([
            'data' => MainConversationResource::collection($conversations->getCollection()),
            'meta' => [
                'current_page' => $conversations->currentPage(),
                'last_page'    => $conversations->lastPage(),
                'per_page'     => $conversations->perPage(),
                'total'        => $conversations->total(),
            ],
            'counts' => $counts,
        ]);

        return response()->json([
            'data' => MainConversationResource::collection($conversations->getCollection()),
            'meta' => [
                'current_page' => $conversations->currentPage(),
                'last_page'    => $conversations->lastPage(),
                'per_page'     => $conversations->perPage(),
                'total'        => $conversations->total(),
            ],
        ]);
    }
    // public function index(Request $request): JsonResponse
    // {
    //     $userId = $request->user()->id;
    //     $user   = $request->user();

    //     $conversations = Conversation::with([
    //         'participants.user:id,name,avatar,acc_type,phone,email',
    //         'messages' => fn($q) => $q->latest()->limit(1),
    //         'messages.sender:id,name',
    //     ])
    //         ->forUser($userId)
    //         ->where('status', '!=', 'archived')
    //         ->orderByDesc(function ($query) {
    //             $query->select('created_at')
    //                 ->from('messages')
    //                 ->whereColumn('conversation_id', 'conversations.id')
    //                 ->latest()
    //                 ->limit(1);
    //         })
    //         ->paginate(30);

    //     $conversations->getCollection()->transform(function ($conv) use ($user) {

    //         // Keep Eloquent participant models before converting to arrays
    //         $activeParticipants = $conv->participants
    //             ->where('status', 'active');

    //         $participant = $activeParticipants->firstWhere('user_id', $user->id);

    //         $conv->unread_count = $conv->getUnreadCountFor($user->id);
    //         $conv->is_muted = $participant?->is_muted ?? false;
    //         $conv->is_pinned = $participant?->is_pinned ?? false;

    //         $conv->last_message = $conv->messages->first();

    //         $conv->reply_permission_value = $conv->reply_permission;
    //         $conv->reply_permission = $conv->canUserSend($user) ?? 0;

    //         $conv->total_members = $activeParticipants->count();

    //         // For single chats, get other user BEFORE converting participants to arrays
    //         if ($conv->type === 'single') {

    //             $otherParticipant = $activeParticipants
    //                 ->first(fn($p) => $p->user_id != $user->id);

    //             $conv->other_user = $otherParticipant?->user;

    //             // Log::info('Other user for single chat: ' . ($conv->other_user?->name ?? 'None'));
    //             // Log::info('Participants: ' . $activeParticipants->pluck('user_id')->implode(', '));
    //             // Log::info($activeParticipants);
    //         }

    //         // Convert participants to API response format
    //         // $conv->participants = $activeParticipants
    //         //     ->map(fn($p) => [
    //         //         'id' => $p->user->id,
    //         //         'name' => $p->user->name,
    //         //         'phone' => $p->user->phone,
    //         //         'email' => $p->user->email,
    //         //         'avatar' => $p->user->avatar_url ?? null,
    //         //         'role' => $p->user->acc_type,
    //         //         'is_creator' => $p->user->id === $conv->created_by,
    //         //     ])
    //         //     ->values();

    //         $conv->module_id = $conv->module_id ?? null;
    //         $conv->type = $conv->type ?? 'single';

    //         unset($conv->messages);

    //         return $conv;
    //     });
    //     // $conversations->getCollection()->transform(function ($conv) use ($user) {
    //     //     $participant = $conv->participants->firstWhere('user_id', $user->id);
    //     //     $conv->unread_count  = $conv->getUnreadCountFor($user->id);
    //     //     $conv->is_muted      = $participant?->is_muted ?? false;
    //     //     $conv->is_pinned     = $participant?->is_pinned ?? false;
    //     //     $conv->last_message  = $conv->messages->first();
    //     //     $conv->reply_permission_value = $conv->reply_permission;
    //     //     $conv->reply_permission = $conv->canUserSend($user) ?? 0;
    //     //     $conv->total_members = $conv->participants->where('status', 'active')->count();
    //     //     $conv->participants = $conv->participants->where('status', 'active')->map(fn($p) => [
    //     //         'id'     => $p->user->id,
    //     //         'name'   => $p->user->name,
    //     //         'phone'  => $p->user->phone,
    //     //         'avatar' => $p->user->avatar_url ?? null,
    //     //         'role'   => $p->user->acc_type,
    //     //         'is_creator' => $p->user->id === $conv->created_by,
    //     //     ])->values();
    //     //     // $conv->created_by_user = $conv->participants->firstWhere('user_id', $conv->created_by)?->user;
    //     //     $conv->module_id = $conv->module_id ?? null;

    //     //     // For single chats, expose the other user as the "title"
    //     //     if ($conv->type === 'single') {
    //     //         $other = $conv->participants->firstWhere('user_id', '!=', $user->id);
    //     //         $conv->other_user = $other?->user;
    //     //     }
    //     //     $conv->type = $conv->type ?? 'single';
    //     //     unset($conv->messages);
    //     //     return $conv;
    //     // });



    //     return response()->json($conversations);
    // }

    /**
     * Create an single chat — prevents duplicates per module.
     */
    public function createIndividual(Request $request): JsonResponse
    {
        $request->validate([
            'user_id'   => 'required|exists:users,id',
            'module_id' => 'nullable|integer',
        ]);

        $authId   = $request->user()->id;
        $targetId = $request->user_id;
        $moduleId = $request->module_id;
        $targetUser = User::where('id', $targetId)->first();

        if ($authId === $targetId) {
            return response()->json(['message' => 'Cannot chat with yourself.'], 422);
        }

        // Find existing conversation (scoped to module to avoid duplicates)
        $existing = Conversation::findIndividual($authId, $targetId, $moduleId);
        if ($existing) {
            return response()->json(['conversation' => new MainConversationResource($existing->load('participants.user:id,name,avatar,acc_type'))]);
            // $existing->load('participants.user:id,name,avatar')
            // ]);
        }

        DB::beginTransaction();
        try {
            $conversation = Conversation::create([
                'type'       => 'single',
                'title'       => $targetUser->name,
                'created_by' => $authId,
                'module_id'  => $moduleId,
            ]);

            foreach ([$authId, $targetId] as $uid) {
                ConversationParticipant::create([
                    'conversation_id' => $conversation->id,
                    'user_id'         => $uid,
                    'created_by'      => $authId,
                ]);

                (new FcmNotificationService())->sendNewMessage($uid, [
                    'conversation_id'   => $conversation->id,
                    'sender_name'       => $request->user()->name,
                    'preview'           => Str::limit("New Conversation Created..", 80),
                    'conversation_name' => $conv?->title ?? $request->user()->name,
                ]);
            }

            DB::commit();
            return response()->json([
                'conversation' => new MainConversationResource($conversation->load('participants.user:id,name,avatar,acc_type'))
                // $conversation->load('participants.user:id,name,avatar')
            ], 201);
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json(['message' => 'Failed to create conversation.'], 500);
        }
    }

    /**
     * Create a group conversation.
     */
    public function createGroup(Request $request): JsonResponse
    {
        $request->validate([
            'title'       => 'required|string|max:255',
            'user_ids'    => 'required|array|min:2',
            'user_ids.*'  => 'exists:users,id',
            'avatar'      => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120', // 5MB
            'module_id'   => 'nullable|integer',
        ]);

        $authId = config('adminId', 1) ?? $request->user()->id;
        $ownUser = $request->user();

        $userIds = array_unique(array_merge([$authId, $ownUser->id], $request->user_ids));

        DB::beginTransaction();
        try {
            // ── Handle avatar upload (optional) ──────────────────────────
            $mediaId = null;
            if ($request->hasFile('avatar')) {
                $file = $request->file('avatar');
                $path = $file->store('chat/group_avatars', 'public');

                $media = MediaFile::create([
                    'user_id'   => $authId,
                    'file_name' => $file->getClientOriginalName(),
                    'file_path' => $path,
                    'file_type' => $file->getClientMimeType(),
                    'file_size' => $file->getSize(),
                ]);

                $mediaId = $media->id;
            }

            $conversation = Conversation::create([
                'type'       => 'group',
                'title'      => $request->title,
                'created_by' => $ownUser->id,
                'avatar'     => $mediaId,
                'module_id'  => $request->module_id,
            ]);

            foreach ($userIds as $uid) {
                ConversationParticipant::create([
                    'conversation_id' => $conversation->id,
                    'user_id'         => $uid,
                    'created_by'      => $authId,
                ]);

                (new FcmNotificationService())->sendNewMessage($uid, [
                    'conversation_id'   => $conversation->id,
                    'sender_name'       => $request->user()->name,
                    'preview'           => Str::limit("New Conversation Created..", 80),
                    'conversation_name' => $conversation->title ?? $request->user()->name,
                ]);
            }

            DB::commit();

            $conversation->load(['participants.user:id,name,avatar', 'media']);

            return response()->json([
                'conversation' => [
                    'id'         => $conversation->id,
                    'title'      => $conversation->title,
                    'type'       => $conversation->type,
                    'avatar'     => $conversation->media_url,
                    'created_by' => $conversation->created_by,
                    'module_id'  => $conversation->module_id,
                    'participants' => $conversation->participants->map(fn($p) => [
                        'id'     => $p->user->id,
                        'name'   => $p->user->name,
                        'avatar' => $p->user->avatar_url ?? null,
                    ])->values(),
                ],
            ], 201);
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json(['message' => 'Failed to create group.'], 500);
        }
    }
    // public function createGroup(Request $request): JsonResponse
    // {
    //     $request->validate([
    //         'title'       => 'required|string|max:255',
    //         'user_ids'    => 'required|array|min:2',
    //         'user_ids.*'  => 'exists:users,id',
    //         'avatar'      => 'nullable|string',
    //         'module_id'   => 'nullable|integer',
    //     ]);

    //     $authId = config('adminId', 1) ?? $request->user()->id;
    //     $userIds = array_unique(array_merge([$authId], $request->user_ids));

    //     DB::beginTransaction();
    //     try {
    //         $conversation = Conversation::create([
    //             'type'       => 'group',
    //             'title'      => $request->title,
    //             'created_by' => $authId,
    //             'avatar'     => $request->avatar,
    //             'module_id'  => $request->module_id,
    //         ]);

    //         foreach ($userIds as $uid) {
    //             ConversationParticipant::create([
    //                 'conversation_id' => $conversation->id,
    //                 'user_id'         => $uid,
    //                 'created_by'      => $authId,
    //             ]);

    //             (new FcmNotificationService())->sendNewMessage($uid, [
    //                 'conversation_id'   => $conversation->id,
    //                 'sender_name'       => $request->user()->name,
    //                 'preview'           => Str::limit("New Conversation Created..", 80),
    //                 'conversation_name' => $conv?->title ?? $request->user()->name,
    //             ]);
    //         }

    //         DB::commit();
    //         return response()->json([
    //             'conversation' => $conversation->load('participants.user:id,name,avatar')
    //         ], 201);
    //     } catch (\Throwable $e) {
    //         DB::rollBack();
    //         return response()->json(['message' => 'Failed to create group.'], 500);
    //     }
    // }

    /**
     * Get a single conversation with participants.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $userId = $request->user()->id;

        $conversation = Conversation::forUser($userId)
            ->with('participants.user:id,name,avatar,email')
            ->findOrFail($id);

        if ($conversation->type === 'single') {
            $other = $conversation->participants
                ->firstWhere('user_id', '!=', $userId);
            $conversation->other_user = $other?->user;
        }
        return response()->json(['conversation' => $conversation]);
    }

    /**
     * Update group info (title, avatar).
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $conversation = Conversation::where('type', 'group')
            ->where('created_by', $request->user()->id)
            ->findOrFail($id);

        $request->validate([
            'title'  => 'sometimes|string|max:255',
            'avatar' => 'sometimes|nullable|string',
            'status' => 'sometimes|in:active,archived',
        ]);

        $conversation->update($request->only('title', 'avatar', 'status'));

        return response()->json(['conversation' => $conversation]);
    }

    /**
     * Leave or remove a participant.
     */
    public function leaveGroup(Request $request, int $id): JsonResponse
    {
        $userId = $request->user()->id;

        $participant = ConversationParticipant::where('conversation_id', $id)
            ->where('user_id', $userId)
            ->firstOrFail();

        $participant->update(['status' => 'left', 'left_at' => now()]);

        return response()->json(['message' => 'Left group successfully.']);
    }

    /**
     * Add participants to a group.
     */
    public function addParticipants(Request $request, int $id): JsonResponse
    {
        $request->validate([
            'user_ids'   => 'required|array',
            'user_ids.*' => 'exists:users,id',
        ]);

        $conversation = Conversation::where('type', 'group')
            ->forUser($request->user()->id)
            ->findOrFail($id);

        foreach ($request->user_ids as $uid) {
            ConversationParticipant::updateOrCreate(
                ['conversation_id' => $id, 'user_id' => $uid],
                ['status' => 'active', 'left_at' => null, 'created_by' => $request->user()->id, 'deleted_at' => null]
            );

            (new FcmNotificationService())->sendNewMessage($uid, [
                'conversation_id'   => $conversation->id,
                'sender_name'       => $request->user()->name,
                'preview'           => Str::limit("New Member Added..", 80),
                'conversation_name' => $conv?->title ?? $request->user()->name,
            ]);
        }

        return response()->json([
            'conversation' => $conversation->load('participants.user:id,name,avatar')
        ]);
    }

    /**
     * Mute/unmute conversation.
     */
    public function toggleMute(Request $request, int $id): JsonResponse
    {
        $participant = ConversationParticipant::where('conversation_id', $id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $participant->update(['is_muted' => !$participant->is_muted]);

        return response()->json(['is_muted' => $participant->is_muted]);
    }

    /**
     * Pin/unpin conversation.
     */
    public function togglePin(Request $request, int $id): JsonResponse
    {
        $participant = ConversationParticipant::where('conversation_id', $id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $participant->update(['is_pinned' => !$participant->is_pinned]);

        return response()->json(['is_pinned' => $participant->is_pinned]);
    }

    /**
     * Report a conversation.
     */
    public function report(Request $request, int $id): JsonResponse
    {
        $request->validate(['reason' => 'required|string']);

        \App\Models\ConversationReport::create([
            'conversation_id' => $id,
            'user_id'         => $request->user()->id,
            'reason'          => $request->reason,
        ]);

        return response()->json(['message' => 'Reported successfully.']);
    }

    public function sharedMedia(Request $request, int $conversationId)
    {
        $user = $request->user();

        $isMember = DB::table('conversation_participants')
            ->where('conversation_id', $conversationId)
            ->where('user_id', $user->id)
            ->exists();

        if (!$isMember) {
            return response()->json([
                'message' => 'Forbidden'
            ], 403);
        }

        $type = $request->query('type', 'media');

        $query = DB::table('messages')
            ->leftJoin(
                'media_files',
                'media_files.id',
                '=',
                'messages.media_url'
            )
            ->where('messages.conversation_id', $conversationId)
            ->where('messages.is_deleted', 0)
            ->whereNull('messages.deleted_at')
            ->orderByDesc('messages.id');

        switch ($type) {

            case 'media':
                $query->whereIn('messages.type', [
                    'image',
                    'video',
                ]);
                break;
            case 'audio':
                $query->whereIn('messages.type', [
                    'audio',
                    'voice',
                ]);
                break;
            case 'voice':
                $query->whereIn('messages.type', [
                    'audio',
                    'voice',
                ]);
                break;
            case 'links':
                $query->where(function ($q) {
                    $q->where('messages.type', 'link')
                        ->orWhere(function ($t) {
                            $t->where('messages.type', 'text')
                                ->where('messages.message', 'like', '%http%');
                        });
                });
                break;

            case 'docs':
                $query->where('messages.type', 'file');
                break;

            default:
                return response()->json([
                    'message' => 'Invalid type'
                ], 422);
        }

        $rows = $query->get([
            'messages.id',
            'messages.type',
            'messages.message',
            'messages.media_url',
            'messages.created_at',

            'media_files.file_name',
            'media_files.file_path',
            'media_files.file_size',
            'media_files.file_type',
        ]);

        $data = $rows->map(function ($row) use ($type) {

            $base = [
                'id'      => $row->id,
                'type'    => $row->type,
                'sent_at' => $row->created_at,
            ];

            $fileUrl = $row->file_path
                ? Storage::disk('public')->url($row->file_path)
                : null;

            if ($type === 'media') {

                return array_merge($base, [
                    'media_url' => $fileUrl,
                    'thumb_url' => $fileUrl,
                ]);
            }

            if ($type === 'audio' || $type === 'voice') {

                return array_merge($base, [
                    'media_url' => $fileUrl,
                    'thumb_url' => $fileUrl,
                    'file_name' => $row->file_name,
                    'file_size' => $row->file_size,
                ]);
            }


            if ($type === 'links') {

                $url = $row->message;
                if (preg_match('~https?://[^\s<>"]+~i', (string) $url, $m)) {
                    $url = $m[0];
                }

                $domain = null;

                if (!empty($url)) {
                    $parsed = parse_url($url);
                    $domain = $parsed['host'] ?? null;
                }

                return array_merge($base, [
                    'link_title'  => null,
                    'link_url'    => $url,
                    'link_domain' => $domain,
                ]);
            }

            if ($type === 'docs') {

                $fileName = $row->file_name
                    ?: basename(parse_url($fileUrl, PHP_URL_PATH) ?? '');

                $fileExt = strtolower(
                    pathinfo($fileName, PATHINFO_EXTENSION)
                );

                return array_merge($base, [
                    'file_name' => $fileName,
                    'file_ext'  => $fileExt,
                    'file_size' => $row->file_size,
                    'media_url' => $fileUrl,
                ]);
            }

            return $base;
        });

        return response()->json([
            'success' => true,
            'data' => $data
        ]);
    }





    // app/Http/Controllers/Chat/ConversationController.php

    // 1 — Full detail: permission + member list with role/phone/avatar
    public function detail(Request $request, int $id)
    {
        $conv = Conversation::with(['participants.user:id,name,phone,avatar,acc_type'])
            ->findOrFail($id);

        $user = $request->user();

        abort_unless(
            $conv->participants->contains('user_id', $user->id),
            403,
            'Not a participant.'
        );

        return response()->json([
            'conversation' => new ConversationDetailResource($conv),
        ]);
    }
    // public function detail(Request $request, int $id)
    // {
    //     $conv = Conversation::with(['participants.user:id,name,phone,avatar,acc_type'])->findOrFail($id);
    //     $user = $request->user();

    //     abort_unless(
    //         $conv->participants->contains('user_id', $user->id),
    //         403,
    //         'Not a participant.'
    //     );

    //     return response()->json([
    //         'conversation' => [
    //             'id'               => $conv->id,
    //             'title'            => $conv->title,
    //             'avatar'           => $conv->avatar,
    //             'type'             => $conv->type,
    //             'status'           => $conv->status,
    //             'reply_permission' => $conv->reply_permission,
    //             'created_by'       => $conv->created_by,
    //             'total_members'    => $conv->participants->where('status', 'active')->count(),
    //             'participants'     => $conv->participants->where('status', 'active')->map(fn($p) => [
    //                 'id'     => $p->user->id,
    //                 'name'   => $p->user->name,
    //                 'phone'  => $p->user->phone,
    //                 'avatar' => $p->user->avatar_url ?? null,
    //                 'role'   => $p->user->acc_type,
    //                 'is_creator' => $p->user->id === $conv->created_by,
    //             ])->values(),
    //         ],
    //     ]);
    // }

    // Profile of a chat user + the groups they have joined
    public function userProfile(Request $request, int $userId)
    {
        $me = $request->user();
        $target = User::findOrFail($userId);

        $groups = Conversation::where('type', 'group')
            ->whereHas('participants', fn ($p) => $p->where('user_id', $userId)->where('status', 'active'))
            ->when(!in_array($me->acc_type, ['admin', 'staff']), function ($q) use ($me) {
                // non-admins only see groups they share with this user
                $q->whereHas('participants', fn ($p) => $p->where('user_id', $me->id)->where('status', 'active'));
            })
            ->with('media')
            ->withCount(['participants as total_members' => fn ($p) => $p->where('status', 'active')])
            ->orderBy('title')
            ->get()
            ->map(fn ($c) => [
                'id' => $c->id,
                'title' => $c->title,
                'avatar' => $c->media_url,
                'status' => $c->status,
                'total_members' => $c->total_members,
                'is_creator' => $c->created_by === $userId,
            ])
            ->values();

        return response()->json([
            'user' => [
                'id' => $target->id,
                'name' => $target->name,
                'email' => $target->email,
                'phone' => $target->phone,
                'avatar' => $target->avatar_url,
                'role' => $target->acc_type,
                'status' => $target->status,
                'joined_at' => $target->created_at,
                'last_active' => $target->last_activation,
            ],
            'groups' => $groups,
        ]);
    }

    // 2 — Update reply permission only (admin/staff)
    public function updateReplyPermission(Request $request, int $id)
    {
        $conv = Conversation::findOrFail($id);
        $user = $request->user();

        if (!in_array($user->acc_type, ['admin', 'staff'])) {
            return response()->json(['status' => false, 'message' => 'Not authorized.'], 403);
        }

        $validated = $request->validate([
            'reply_permission' => 'required|in:admin,staff,teacher,all',
        ]);

        $conv->update($validated);

        // broadcast(new \App\Events\ConversationUpdated($conv->id, ['reply_permission' => $conv->reply_permission]))->toOthers();

        return response()->json(['status' => true, 'reply_permission' => $conv->reply_permission]);
    }

    // 3 — Sync participants: replace full member set (used by "All Teachers/Students/Staff" auto-sync + custom multi-select)
    public function syncParticipants(Request $request, int $id)
    {
        $conv = Conversation::findOrFail($id);
        $user = $request->user();

        if (!in_array($user->acc_type, ['admin', 'staff'])) {
            return response()->json(['status' => false, 'message' => 'Not authorized.'], 403);
        }

        $validated = $request->validate([
            'user_ids'   => 'required|array|min:1',
            'user_ids.*' => 'integer|exists:users,id',
        ]);

        DB::transaction(function () use ($conv, $validated) {
            $incoming = collect($validated['user_ids']);
            $current  = $conv->participants()->pluck('user_id');

            $toAdd    = $incoming->diff($current);
            $toRemove = $current->diff($incoming);

            foreach ($toAdd as $uid) {
                $conv->participants()->create(['user_id' => $uid, 'status' => 'active']);
            }

            if ($toRemove->isNotEmpty()) {
                $conv->participants()->whereIn('user_id', $toRemove)
                    ->update(['status' => 'removed']);
            }

            // reactivate anyone previously removed but now re-included
            $conv->participants()
                ->whereIn('user_id', $incoming)
                ->where('status', '!=', 'active')
                ->update(['status' => 'active']);
        });

        $updated = $conv->fresh(['participants.user:id,name,phone,avatar,acc_type']);

        // broadcast(new \App\Events\ConversationUpdated($conv->id, ['participants_changed' => true]))->toOthers();

        return response()->json([
            'status'  => true,
            'total_members' => $updated->participants->where('status', 'active')->count(),
            'participants'  => $updated->participants->where('status', 'active')->map(fn($p) => [
                'id' => $p->user->id,
                'name' => $p->user->name,
                'phone' => $p->user->phone,
                'avatar' => $p->user->avatar_url,
                'role' => $p->user->acc_type,
            ])->values(),
        ]);
    }

    // 4 — Group status edit (active/suspended/expired/declined)
    public function updateStatus(Request $request, int $id)
    {
        $conv = Conversation::findOrFail($id);
        $user = $request->user();

        if (!in_array($user->acc_type, ['admin', 'staff'])) {
            return response()->json(['status' => false, 'message' => 'Not authorized.'], 403);
        }

        $validated = $request->validate([
            'status' => 'required|in:active,suspended,expired,declined',
        ]);

        $conv->update($validated);
        // broadcast(new \App\Events\ConversationUpdated($conv->id, ['status' => $conv->status]))->toOthers();

        return response()->json(['status' => true, 'conversation_status' => $conv->status]);
    }

    // 5 — Remove group entirely
    public function destroy(Request $request, int $id)
    {
        $conv = Conversation::findOrFail($id);
        $user = $request->user();
        // $conv->created_by !== $user->id &&
        if ($user->acc_type !== 'admin') {
            return response()->json(['status' => false, 'message' => 'Not authorized.'], 403);
        }

        // broadcast(new \App\Events\ConversationDeleted($conv->id))->toOthers();
        $conv->delete(); // add cascading deletes for messages/participants at DB level if not already set

        return response()->json(['status' => true, 'message' => 'Group removed.']);
    }


    public function updateInfo(Request $request, int $id)
    {
        $conv = Conversation::findOrFail($id);
        $user = $request->user();

        if (!in_array($user->acc_type, ['admin', 'staff'])) {
            return response()->json(['status' => false, 'message' => 'Not authorized.'], 403);
        }

        $validated = $request->validate([
            'title'  => 'required|string|max:255',
            'status' => 'required|in:active,suspended,expired,declined',
            'avatar' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120', // 5MB
        ]);

        $conv->title = $validated['title'];
        $conv->status = $validated['status'];

        // ── Avatar upload (optional — only replace if a new file was sent) ──
        if ($request->hasFile('avatar')) {
            // Capture the old media row BEFORE we overwrite conv->avatar,
            // so we can clean up both the file on disk and the DB row.
            $oldMedia = $conv->avatar ? MediaFile::find($conv->avatar) : null;

            $file = $request->file('avatar');
            $path = $file->store('chat/group_avatars', 'public');

            $media = MediaFile::create([
                'user_id'   => $user->id,
                'file_name' => $file->getClientOriginalName(),
                'file_path' => $path,
                'file_type' => $file->getClientMimeType(),
                'file_size' => $file->getSize(),
            ]);

            $conv->avatar = $media->id;

            // Delete old file from disk + its DB row now that the new one
            // is safely created and linked — avoids leaving orphaned rows
            // or orphaned files if anything above had failed first.
            if ($oldMedia) {
                if (Storage::disk('public')->exists($oldMedia->file_path)) {
                    Storage::disk('public')->delete($oldMedia->file_path);
                }
                $oldMedia->delete();
            }
        }

        $conv->save();
        $conv->load('media');

        // broadcast(new \App\Events\ConversationUpdated($conv->id, [
        //     'title'  => $conv->title,
        //     'status' => $conv->status,
        //     'avatar' => $conv->media_url,
        // ]))->toOthers();

        return response()->json([
            'status' => true,
            'conversation' => [
                'id'     => $conv->id,
                'title'  => $conv->title,
                'status' => $conv->status,
                'avatar' => $conv->media_url,
            ],
        ]);
    }



    // public function sharedMedia(Conversation $conversation, Request $request)
    // {
    //     $type = $request->query('type', 'media'); // 'media' | 'links' | 'docs'

    //     $query = $conversation->messages()->whereNull('deleted_at');

    //     if ($type === 'media') {
    //         $query->whereIn('type', ['image', 'video', 'audio']);
    //     } elseif ($type === 'links') {
    //         $query->where('type', 'link');
    //     } elseif ($type === 'docs') {
    //         $query->where('type', 'file');
    //     }

    //     $items = $query->latest()->get()->map(fn($m) => [
    //         'id'          => $m->id,
    //         'type'        => $m->type,
    //         'media_url'   => $m->file_url,
    //         'thumb_url'   => $m->thumb_url,
    //         'link_title'  => $m->link_title,
    //         'link_url'    => $m->link_url,
    //         'link_domain' => $m->link_domain,
    //         'file_name'   => $m->file_name,
    //         'file_ext'    => $m->file_ext,
    //         'file_size'   => $m->file_size,
    //         'sent_at'     => $m->created_at?->toIso8601String(true),
    //     ]);

    //     return response()->json(['data' => $items]);
    // }
}
