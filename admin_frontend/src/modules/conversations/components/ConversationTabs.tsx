// src/modules/conversations/components/ConversationTabs.tsx
type TabType = 'all' | 'unread' | 'groups';

interface TabsProps {
  counts?: Record<TabType, number>;
  active: TabType;
  onChange: (t: TabType) => void;
}

export function ConversationTabs({ active, onChange, counts }: TabsProps) {
  return (
    <div className="conv-tabs">
      {(['all', 'unread', 'groups'] as TabType[]).map(tab => (
        <button
          key={tab}
          className={`conv-tab ${active === tab ? 'active' : ''}`}
          onClick={() => onChange(tab)}
        >
          {tab.charAt(0).toUpperCase() + tab.slice(1)}
          {counts && <span className={`conv-tab-count ${tab === 'unread' && counts.unread > 0 ? 'hot' : ''}`}>{counts[tab]}</span>}
        </button>
      ))}
    </div>
  );
}
