// src/modules/conversations/services/chatService.ts

import apiClient from "../../../services/apiClient";
import type { Course } from "../../courses/courseService";

export type { Course };

export interface User {
  id: number;
  name: string;
  avatar?: string;
  email?: string;
  phone?: string;
  mobile?: string;
}

export interface MediaMeta {
  original_name: string;
  mime_type: string;
  size: number;
  extension: string;
}

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender: User;
  message: string | null;
  type: 'text' | 'image' | 'video' | 'audio' | 'file' | 'voice' | 'poll';
  poll?: Poll | null;
  media_url: string | null;
  media_meta: MediaMeta | null;
  reply_to: number | null;
  // reply_message?: Message | null;
  reply_to_message?: Message | null;
  is_deleted: boolean;
  is_edited: boolean;
  is_pinned: boolean;
  reactions: Reaction[];
  reads: MessageRead[];
  created_at: string;
}

export interface PollOption {
  id: number;
  text: string;
  count: number;
  voted_by_me?: boolean;
}

export interface Poll {
  id: number;
  question: string;
  allow_multiple_votes: boolean;
  is_closed: boolean;
  closes_at: string | null;
  total_voters: number;
  options: PollOption[];
}

export interface PollVoter {
  id: number;
  name: string;
  phone?: string;
  avatar?: string;
  voted_at: string;
}

export interface PollVoters {
  id: number;
  question: string;
  total_voters: number;
  options: { id: number; text: string; count: number; voters: PollVoter[] }[];
}

export const getPollVoters = (pollId: number) =>
  apiClient.get<{ poll: PollVoters }>(`${BASE}/polls/${pollId}/voters`).then(r => r.data.poll);

export const closePoll = (pollId: number) =>
  apiClient.post(`${BASE}/polls/${pollId}/close`).then(r => r.data);

export interface Reaction {
  id: number;
  message_id: number;
  user_id: number;
  user: User;
  reaction: string;
}

export interface MessageRead {
  message_id: number;
  user_id: number;
  read_at: string;
}

/** Participant as returned by the chat API (flat user fields; id is the user id). */
export interface Participant {
  id: number;
  name: string;
  phone?: string | null;
  email?: string | null;
  avatar?: string | null;
  role?: string;
  is_creator?: boolean;
  joined_at?: string | null;
}

export interface ConversationDetail {
  id: number;
  title: string | null;
  avatar: string | null;
  type: 'single' | 'group';
  status: string;
  reply_permission: 'admin' | 'staff' | 'teacher' | 'all';
  created_by: number;
  created_at?: string;
  total_members: number;
  participants: Participant[];
}

export type ReplyPermission = ConversationDetail['reply_permission'];

export interface UserProfile {
  user: {
    id: number;
    name: string;
    email?: string | null;
    phone?: string | null;
    avatar?: string | null;
    role?: string;
    status?: string | null;
    joined_at?: string | null;
    last_active?: string | null;
  };
  groups: {
    id: number;
    title: string | null;
    avatar: string | null;
    status: string;
    total_members: number;
    is_creator: boolean;
  }[];
}

export interface Conversation {
  id: number;
  type: 'single' | 'group';
  title: string | null;
  created_by: number;
  avatar: string | null;
  module_id: number | null;
  status: 'active' | 'archived' | 'blocked';
  /** whether the current user may send here (computed by the API) */
  reply_permission: boolean;
  reply_permission_value?: ReplyPermission;
  total_members?: number;
  matched_message?: { id: number; message: string; created_at: string } | null;
  participants?: Participant[];
  other_user?: User;
  last_message?: Message;
  unread_count: number;
  is_muted: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

const BASE = '/chat';

// ─── Conversations ────────────────────────────────────────────────────────────

export interface ConversationQuery {
  page?: number;
  per_page?: number;
  search?: string;
  tab?: 'all' | 'unread' | 'groups';
}

export interface ConversationPage {
  data: Conversation[];
  meta?: { current_page: number; last_page: number; per_page: number; total: number };
  counts?: ConversationCounts;
}

export interface ConversationCounts {
  all: number;
  unread: number;
  groups: number;
}

export const getConversations = (params?: ConversationQuery) =>
  apiClient.get<ConversationPage>(`${BASE}/conversations`, { params }).then(r => r.data);

export const getConversationDetail = (id: number) =>
  apiClient.get<{ conversation: ConversationDetail }>(`${BASE}/conversations/${id}/detail`).then(r => r.data.conversation);

export const updateReplyPermission = (id: number, reply_permission: ReplyPermission) =>
  apiClient.post<{ reply_permission: ReplyPermission }>(`${BASE}/conversations/${id}/reply-permission`, { reply_permission })
    .then(r => r.data);

export const syncParticipants = (id: number, userIds: number[]) =>
  apiClient.post<{ total_members: number }>(`${BASE}/conversations/${id}/participants/sync`, { user_ids: userIds })
    .then(r => r.data);

export const updateGroupInfo = (id: number, data: { title: string; status: string; avatar?: File | null }) => {
  const form = new FormData();
  form.append('title', data.title);
  form.append('status', data.status);
  if (data.avatar) form.append('avatar', data.avatar);
  return apiClient.post<{ conversation: { id: number; title: string; status: string; avatar: string | null } }>(
    `${BASE}/conversations/${id}/info`, form, { headers: { 'Content-Type': 'multipart/form-data' } }
  ).then(r => r.data.conversation);
};

export const deleteGroup = (id: number) =>
  apiClient.delete(`${BASE}/conversations/${id}`);

export const getUserProfile = (userId: number) =>
  apiClient.get<UserProfile>(`${BASE}/users/${userId}/profile`).then(r => r.data);

export const getConversation = (id: number) =>
  apiClient.get<{ conversation: Conversation }>(`${BASE}/conversations/${id}`).then(r => r.data.conversation);

export const createIndividualChat = (userId: number, moduleId?: number) =>
  apiClient.post<{ conversation: Conversation }>(`${BASE}/conversations/individual`, { user_id: userId, module_id: moduleId })
     .then(r => r.data.conversation);

export const createGroupChat = (title: string, userIds: number[], moduleId?: number, avatar?: string) =>
  apiClient.post<{ conversation: Conversation }>(`${BASE}/conversations/group`, {
    title, user_ids: userIds, module_id: moduleId, avatar,
  }).then(r => r.data.conversation);

export const updateGroup = (id: number, data: Partial<{ title: string; avatar: string; status: string,reply_permission: string  }>) =>
  apiClient.put<{ conversation: Conversation }>(`${BASE}/conversations/${id}`, data).then(r => r.data.conversation);

export const leaveGroup = (id: number) =>
  apiClient.delete(`${BASE}/conversations/${id}/leave`);

export const addParticipants = (id: number, userIds: number[]) =>
  apiClient.post<{ conversation: Conversation }>(`${BASE}/conversations/${id}/participants`, { user_ids: userIds })
     .then(r => r.data.conversation);

export const toggleMute = (id: number) =>
  apiClient.post<{ is_muted: boolean }>(`${BASE}/conversations/${id}/mute`).then(r => r.data);

export const togglePin = (id: number) =>
  apiClient.post<{ is_pinned: boolean }>(`${BASE}/conversations/${id}/pin`).then(r => r.data);

export const reportConversation = (id: number, reason: string) =>
  apiClient.post(`${BASE}/conversations/${id}/report`, { reason });

// ─── Messages ─────────────────────────────────────────────────────────────────

export const getMessages = (conversationId: number, cursor?: string) =>
  apiClient.get(`${BASE}/conversations/${conversationId}/messages`, { params: { cursor } }).then(r => r.data);

export const sendMessage = (
  conversationId: number,
  data: { message?: string; type: string; media?: File; reply_to?: number }
) => {
  const form = new FormData();
  if (data.message) form.append('message', data.message);
  form.append('type', data.type);
  if (data.media) form.append('media', data.media);
  if (data.reply_to) form.append('reply_to', String(data.reply_to));

  return apiClient.post<{ message: Message }>(`${BASE}/conversations/${conversationId}/messages`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then(r => r.data.message);
};

 
export const forwardMessage = (messageId: number, conversationIds: number[]) =>
  apiClient
    .post<{ messages: Message[] }>('/messages/forward', {
      message_id: messageId,
      conversation_ids: conversationIds,
    })
    .then(r => r.data.messages);

export const editMessage = (conversationId: number, messageId: number, message: string) =>
  apiClient.put<{ message: Message }>(`${BASE}/conversations/${conversationId}/messages/${messageId}`, { message })
     .then(r => r.data.message);

export const deleteMessage = (conversationId: number, messageId: number, forEveryone = false) =>
  apiClient.delete(`${BASE}/conversations/${conversationId}/messages/${messageId}`, {
    data: { for_everyone: forEveryone },
  });

export const markRead = (conversationId: number) =>
  apiClient.post(`${BASE}/conversations/${conversationId}/messages/read`);

export const addReaction = (conversationId: number, messageId: number, reaction: string) =>
  apiClient.post(`${BASE}/conversations/${conversationId}/messages/${messageId}/react`, { reaction });

export const removeReaction = (conversationId: number, messageId: number) =>
  apiClient.delete(`${BASE}/conversations/${conversationId}/messages/${messageId}/react`);

export const sendTyping = (conversationId: number, typing: boolean) =>
  apiClient.post(`${BASE}/conversations/${conversationId}/typing`, { typing });

export const getPinnedMessages = (conversationId: number) =>
  apiClient.get<{ messages: Message[] }>(`${BASE}/conversations/${conversationId}/messages/pinned`).then(r => r.data.messages);

export const togglePinMessage = (conversationId: number, messageId: number) =>
  apiClient.post(`${BASE}/conversations/${conversationId}/messages/${messageId}/pin`);

export const reportMessage = (conversationId: number, messageId: number, reason: string) =>
  apiClient.post(`${BASE}/conversations/${conversationId}/messages/${messageId}/report`, { reason });


// ─── User Search ──────────────────────────────────────────────────────────────
 
export const searchUsers = (query: string) =>
  apiClient
    .get<{ data: User[] }>('/users/search', { params: { q: query } })
    .then(r => r.data.data ?? []);
 
// ─── Courses ──────────────────────────────────────────────────────────────────
 
export const getCourses = () =>
  apiClient.get<{ data: Course[] }>('/courses_search').then(r => r.data.data ?? []);
 

export default apiClient;

// ─── Shared media (media / audio / links / docs) ─────────────────────────────

export type SharedType = 'media' | 'audio' | 'links' | 'docs';

export interface SharedItem {
  id: number;
  type: string;
  sent_at: string;
  media_url?: string | null;
  thumb_url?: string | null;
  file_name?: string | null;
  file_ext?: string | null;
  file_size?: number | null;
  link_url?: string | null;
  link_domain?: string | null;
}

export const getSharedMedia = (conversationId: number, type: SharedType) =>
  apiClient
    .get<{ data: SharedItem[] }>(`${BASE}/conversations/${conversationId}/shared-media`, { params: { type } })
    .then(r => r.data.data ?? []);
