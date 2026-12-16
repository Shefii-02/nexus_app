// src/modules/conversations/ConversationPage.tsx
import { useEffect, useState } from 'react';
import { ConversationSidebar } from './components/ConversationSidebar';
import { ChatWindow } from './components/ChatWindow';
import { useConversations } from './hooks/useConversations';
import { useRealtime } from './hooks/useRealtime';
import './styles/chat.css';
import type { Conversation } from './services/chatService';
import { useAuthUser } from '../../hooks/useAuthUser';

export default function ConversationPage() {
  const { id: currentUserId, name: currentUserName, role: currentUserRole } = useAuthUser();

  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

  useRealtime(currentUserId);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'unread' | 'groups'>('all');

  // wait for the user to stop typing before hitting the API
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const {
    conversations,
    loading,
    loadingMore,
    hasMore,
    total,
    counts,
    loadMore,
    patchConversation,
    removeConversation,
    startIndividualChat,
    startGroupChat,
    handleToggleMute,
    handleTogglePin,
    markConversationRead,
    updateConversationLastMessage,
  } = useConversations(debouncedSearch, tab);

  const handleSelectConversation = (conv: Conversation) => {
    setActiveConversation(conv);
    markConversationRead(conv.id);
    setMobileView('chat');
  };

  const handleBack = () => {
    setMobileView('list');
    setActiveConversation(null);
  };

  return (
    <div className="chat-root">
      <div className={`chat-sidebar ${mobileView === 'chat' ? 'mobile-hidden' : ''}`}>
        <ConversationSidebar
          conversations={conversations}
          loading={loading}
          loadingMore={loadingMore}
          hasMore={hasMore}
          total={total}
          counts={counts}
          onLoadMore={loadMore}
          search={search}
          onSearch={setSearch}
          tab={tab}
          onTab={setTab}
          activeId={activeConversation?.id ?? null}
          currentUserId={currentUserId}
          onSelect={handleSelectConversation}
          onCreateIndividual={startIndividualChat}
          onCreateGroup={startGroupChat}
          onMute={handleToggleMute}
          onPin={handleTogglePin}
        />
      </div>

      <div className={`chat-main ${mobileView === 'list' ? 'mobile-hidden' : ''}`}>
         {activeConversation ? (
          <ChatWindow
            key={activeConversation.id}
            conversation={activeConversation}
            conversations={conversations}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            currentUserRole={currentUserRole}
            onConversationUpdated={(patch) => patchConversation(activeConversation.id, patch)}
            onConversationRemoved={() => { removeConversation(activeConversation.id); handleBack(); }}
            onBack={handleBack}
            onNewMessage={updateConversationLastMessage}
          />
        ) : (
          <div className="chat-empty-state">
            <div className="chat-empty-icon">💬</div>
            <h3>Select a conversation</h3>
            <p>Choose from your existing conversations or start a new one</p>
          </div>
        )}
      </div>
    </div>
  );
}