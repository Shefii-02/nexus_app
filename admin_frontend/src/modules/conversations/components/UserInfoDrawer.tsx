// src/modules/conversations/components/UserInfoDrawer.tsx
import { useEffect, useState } from 'react';
import { getInitials } from '../utils';
import { SharedMedia } from './SharedMedia';
import { getUserProfile, type User, type UserProfile } from '../services/chatService';

interface Props {
  user: User;
  conversationId?: number;
  /** open the tapped group's chat */
  onOpenGroup?: (groupId: number) => void;
  onClose: () => void;
}

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString() : '—');

export function UserInfoDrawer({ user, conversationId, onOpenGroup, onClose }: Props) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    getUserProfile(user.id)
      .then(p => alive && setProfile(p))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [user.id]);

  const u = profile?.user;
  const name = u?.name ?? user.name;
  const avatar = u?.avatar ?? user.avatar;
  const groups = profile?.groups ?? [];

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={e => e.stopPropagation()}>
        <div className="drawer-header">
          <button className="icon-btn" onClick={onClose}>✕</button>
          <h3>Contact Info</h3>
        </div>

        <div className="drawer-avatar-section">
          <div className="drawer-avatar">
            {avatar
              ? <img src={avatar} alt={name} />
              : <span className="avatar-initials lg">{getInitials(name ?? '?')}</span>}
          </div>
          <h2>{name}</h2>
          {u?.role && <p className="user-email" style={{ textTransform: 'capitalize' }}>{u.role}</p>}
        </div>

        <div className="drawer-body">
          <div className="drawer-section">
            <div className="drawer-row"><span>Email</span><span>{u?.email ?? user.email ?? '—'}</span></div>
            <div className="drawer-row"><span>Phone</span><span>{u?.phone ?? user.phone ?? '—'}</span></div>
            <div className="drawer-row"><span>Status</span><span>{u?.status ?? '—'}</span></div>
            <div className="drawer-row"><span>Joined</span><span>{fmt(u?.joined_at)}</span></div>
            <div className="drawer-row"><span>Last active</span><span>{fmt(u?.last_active)}</span></div>
          </div>

          {conversationId && (
            <div className="drawer-section">
              <h4>Shared media, links and docs</h4>
              <SharedMedia conversationId={conversationId} />
            </div>
          )}

          <div className="drawer-section">
            <h4>Groups ({groups.length})</h4>
            {loading && <p className="drawer-note">Loading...</p>}
            {!loading && groups.length === 0 && <p className="drawer-note">No groups in common</p>}
            {groups.map(g => (
              <div
                key={g.id}
                className={`participant-row ${onOpenGroup ? 'clickable' : ''}`}
                role={onOpenGroup ? 'button' : undefined}
                tabIndex={onOpenGroup ? 0 : undefined}
                onClick={() => onOpenGroup?.(g.id)}
                onKeyDown={e => { if (e.key === 'Enter') onOpenGroup?.(g.id); }}
              >
                <div className="participant-avatar">
                  {g.avatar
                    ? <img src={g.avatar} alt={g.title ?? ''} />
                    : <span className="avatar-initials sm">{getInitials(g.title ?? 'G')}</span>}
                </div>
                <div className="participant-info">
                  <span className="participant-name">{g.title}{g.is_creator && ' 👑'}</span>
                  <span className="participant-email">{g.total_members} members · {g.status}</span>
                </div>
                {onOpenGroup && <span className="participant-chevron">›</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
