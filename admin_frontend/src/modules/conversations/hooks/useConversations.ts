// src/modules/conversations/hooks/useConversations.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getConversations,
  createIndividualChat,
  createGroupChat,
  toggleMute,
  togglePin,
  type Conversation,
  type Message,
  type ConversationCounts,
} from '../services/chatService';
import { getEcho } from '../services/echo';

const PAGE_SIZE = 30;

const sortConversations = (list: Conversation[]) =>
  [...list].sort((a, b) => {
    if (!!a.is_pinned !== !!b.is_pinned) return a.is_pinned ? -1 : 1;
    const aTime = a.last_message?.created_at ?? a.updated_at;
    const bTime = b.last_message?.created_at ?? b.updated_at;
    return new Date(bTime).getTime() - new Date(aTime).getTime();
  });

export function useConversations(search = '', tab: 'all' | 'unread' | 'groups' = 'all') {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<ConversationCounts>({ all: 0, unread: 0, groups: 0 });
  const [error, setError] = useState<string | null>(null);
  const pageRef = useRef(1);
  const requestId = useRef(0);

  // first page — runs again whenever the search text or tab changes
  const loadConversations = useCallback(async () => {
    const id = ++requestId.current;
    try {
      setLoading(true);
      setError(null);
      pageRef.current = 1;
      const res = await getConversations({ page: 1, per_page: PAGE_SIZE, search: search.trim() || undefined, tab });
      if (id !== requestId.current) return; // a newer request replaced this one
      setConversations(res.data ?? []);
      setHasMore((res.meta?.current_page ?? 1) < (res.meta?.last_page ?? 1));
      setTotal(res.meta?.total ?? res.data?.length ?? 0);
      if (res.counts) setCounts(res.counts);
    } catch (e) {
      if (id === requestId.current) setError('Failed to load conversations');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [search, tab]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    const id = requestId.current;
    try {
      setLoadingMore(true);
      const next = pageRef.current + 1;
      const res = await getConversations({ page: next, per_page: PAGE_SIZE, search: search.trim() || undefined, tab });
      if (id !== requestId.current) return;
      pageRef.current = next;
      setConversations(prev => {
        const seen = new Set(prev.map(c => c.id));
        return [...prev, ...(res.data ?? []).filter(c => !seen.has(c.id))];
      });
      setHasMore((res.meta?.current_page ?? next) < (res.meta?.last_page ?? next));
    } catch {
      setError('Failed to load more conversations');
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, search, tab]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Listen for new messages to update conversation list
  useEffect(() => {
    const echo = getEcho();
    // Listen on each conversation channel for updates
    conversations.forEach((conv) => {
      echo.private(`conversation.${conv.id}`)
          .listen('.message.sent', (data: any) => {
            setConversations(prev => prev.map(c =>
              c.id === conv.id
                ? { ...c, last_message: data.message, unread_count: c.unread_count + 1 }
                : c
            ));
          });
    });

    return () => {
      conversations.forEach(conv => echo.leave(`conversation.${conv.id}`));
    };
  }, [conversations.length]);

  const startIndividualChat = useCallback(async (userId: number, moduleId?: number) => {
    const conv = await createIndividualChat(userId, moduleId);
    setConversations(prev => {
      const exists = prev.find(c => c.id === conv.id);
      if (exists) return prev;
      return [conv, ...prev];
    });
    return conv;
  }, []);

  const startGroupChat = useCallback(async (title: string, userIds: number[], moduleId?: number) => {
    const conv = await createGroupChat(title, userIds, moduleId);
    setConversations(prev => [conv, ...prev]);
    return conv;
  }, []);

  const handleToggleMute = useCallback(async (conversationId: number) => {
    const result = await toggleMute(conversationId);
    setConversations(prev => prev.map(c =>
      c.id === conversationId ? { ...c, is_muted: result.is_muted } : c
    ));
  }, []);

  const handleTogglePin = useCallback(async (conversationId: number) => {
    const result = await togglePin(conversationId);
    setConversations(prev => {
      const updated = prev.map(c =>
        c.id === conversationId ? { ...c, is_pinned: result.is_pinned } : c
      );
      return updated.sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return 0;
      });
    });
  }, []);

  const markConversationRead = useCallback((conversationId: number) => {
    setConversations(prev => {
      const target = prev.find(c => c.id === conversationId);
      if (target && target.unread_count > 0) {
        setCounts(cn => ({ ...cn, unread: Math.max(0, cn.unread - 1) }));
      }
      return prev.map(c => (c.id === conversationId ? { ...c, unread_count: 0 } : c));
    });
  }, []);

  const updateConversationLastMessage = useCallback((conversationId: number, message: Message) => {
    setConversations(prev => sortConversations(prev.map(c =>
      c.id === conversationId ? { ...c, last_message: message } : c
    )));
  }, []);

  /** patch fields of one conversation (e.g. after editing group info) */
  const patchConversation = useCallback((conversationId: number, patch: Partial<Conversation>) => {
    setConversations(prev => prev.map(c => (c.id === conversationId ? { ...c, ...patch } : c)));
  }, []);

  const removeConversation = useCallback((conversationId: number) => {
    setConversations(prev => prev.filter(c => c.id !== conversationId));
  }, []);

  return {
    conversations,
    loading,
    loadingMore,
    hasMore,
    total,
    counts,
    loadMore,
    updateConversationLastMessage,
    patchConversation,
    removeConversation,
    error,
    loadConversations,
    startIndividualChat,
    startGroupChat,
    handleToggleMute,
    handleTogglePin,
    markConversationRead,
  };
}
