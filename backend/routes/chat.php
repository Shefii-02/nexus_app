<?php

use App\Chat\Controllers\ConversationController;
use App\Chat\Controllers\MessageController;
use App\Chat\Events\TypingIndicator;
use App\Http\Controllers\API\Admin\PollController;
use App\Http\Controllers\API\Admin\UserController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Chat Module Routes (JWT protected via api middleware)
|--------------------------------------------------------------------------
*/

Route::middleware(['auth:api'])->prefix('chat')->group(function () {


    Route::get('users/by-role', [UserController::class, 'byRole']);
    Route::get('users/{userId}/profile', [ConversationController::class, 'userProfile'])->whereNumber('userId');
    Route::get('users/search', [UserController::class, 'allUsers']);
    // ─── Conversations ───────────────────────────────────────────────────
    Route::get('conversations',                  [ConversationController::class, 'index']);
    Route::post('conversations/individual',      [ConversationController::class, 'createIndividual']);
    Route::post('conversations/group',           [ConversationController::class, 'createGroup']);
    Route::get('conversations/{id}',             [ConversationController::class, 'show']);
    Route::put('conversations/{id}',             [ConversationController::class, 'update']);


    // routes/api.php — inside chat prefix group
    Route::get('conversations/{id}/detail',              [ConversationController::class, 'detail']);
    Route::post('conversations/{id}/reply-permission',   [ConversationController::class, 'updateReplyPermission']);
    Route::post('conversations/{id}/participants/sync',  [ConversationController::class, 'syncParticipants']);
    Route::post('conversations/{id}/info',              [ConversationController::class, 'updateInfo']);
    Route::post('conversations/{id}/status',              [ConversationController::class, 'updateStatus']);
    Route::delete('conversations/{id}',                   [ConversationController::class, 'destroy']);



    Route::delete('conversations/{id}/leave',    [ConversationController::class, 'leaveGroup']);
    Route::post('conversations/{id}/participants', [ConversationController::class, 'addParticipants']);
    Route::post('conversations/{id}/mute',       [ConversationController::class, 'toggleMute']);
    Route::post('conversations/{id}/pin',        [ConversationController::class, 'togglePin']);
    Route::post('conversations/{id}/report',     [ConversationController::class, 'report']);
    Route::get('conversations/{conversation}/shared-media', [ConversationController::class, 'sharedMedia']);
    // ─── Messages ────────────────────────────────────────────────────────
    Route::get('conversations/{conversationId}/messages',             [MessageController::class, 'index']);
    Route::post('conversations/{conversationId}/messages',            [MessageController::class, 'store']);
    Route::put('conversations/{conversationId}/messages/{messageId}', [MessageController::class, 'update']);
    Route::delete('conversations/{conversationId}/messages/{messageId}', [MessageController::class, 'destroy']);
    Route::post('conversations/{conversationId}/messages/read',       [MessageController::class, 'markRead']);
    Route::get('conversations/{conversationId}/messages/pinned',      [MessageController::class, 'pinned']);
    Route::post('conversations/{conversationId}/messages/{messageId}/pin',     [MessageController::class, 'togglePin']);
    Route::post('conversations/{conversationId}/messages/{messageId}/react',   [MessageController::class, 'addReaction']);
    Route::delete('conversations/{conversationId}/messages/{messageId}/react', [MessageController::class, 'removeReaction']);
    Route::post('conversations/{conversationId}/messages/{messageId}/report',  [MessageController::class, 'report']);

    // ─── Typing Indicator ────────────────────────────────────────────────
    Route::post('conversations/{conversationId}/typing', function (Request $request, int $conversationId) {
        $user = $request->user();
        broadcast(new TypingIndicator(
            $conversationId,
            $user->id,
            $user->name,
            $request->boolean('typing')
        ))->toOthers();
        return response()->json(['status' => 'ok']);
    });


    // ─── Polls ──────────────────────────────────────────────────────────
    Route::post('conversations/{conversationId}/polls', [PollController::class, 'store']);
    Route::post('polls/{pollId}/vote',                  [PollController::class, 'vote']);
    Route::get('polls/{pollId}/results',                [PollController::class, 'results']);
    Route::get('polls/{pollId}/voters',                 [PollController::class, 'voters']);   // admin/staff gated inside controller
    Route::post('polls/{pollId}/close',                 [PollController::class, 'close']);
});

// ─── Broadcasting Auth (Reverb) ───────────────────────────────────────────────
// In broadcasting.php channels file:
/*
Broadcast::channel('conversation.{conversationId}', function ($user, $conversationId) {
    return \App\Models\ConversationParticipant::where('conversation_id', $conversationId)
        ->where('user_id', $user->id)
        ->where('status', 'active')
        ->exists();
});
*/
