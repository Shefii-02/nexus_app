// src/modules/conversations/components/GroupInfoDrawer.tsx
import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { getInitials } from '../utils';
import { SharedMedia } from './SharedMedia';
import {
  deleteGroup,
  getConversationDetail,
  leaveGroup,
  searchUsers,
  syncParticipants,
  updateGroupInfo,
  updateReplyPermission,
  type Conversation,
  type ConversationDetail,
  type Participant,
  type ReplyPermission,
  type User,
} from '../services/chatService';

interface Props {
  conversation: Conversation;
  currentUserId: number;
  currentUserRole?: string;
  onUpdated: (patch: Partial<Conversation>) => void;
  onRemoved: () => void;
  onClose: () => void;
}

type Tab = 'info' | 'members' | 'media' | 'permissions';

const STATUSES = ['active', 'suspended', 'expired', 'declined'];

const PERMISSIONS: { value: ReplyPermission; label: string; hint: string }[] = [
  { value: 'all', label: 'Everyone', hint: 'All members can send messages' },
  { value: 'teacher', label: 'Teachers and above', hint: 'Teachers, staff and admins can send' },
  { value: 'staff', label: 'Staff and admins', hint: 'Only staff and admins can send' },
  { value: 'admin', label: 'Admins only', hint: 'Only admins can send' },
];

const RANK: Record<string, number> = { admin: 3, staff: 2, teacher: 1, student: 0 };

const Avatar = ({ src, name, size = 'sm' }: { src?: string | null; name?: string | null; size?: 'sm' | 'lg' }) =>
  src ? <img src={src} alt={name ?? ''} /> : <span className={`avatar-initials ${size}`}>{getInitials(name ?? '?')}</span>;

export function GroupInfoDrawer({ conversation, currentUserId, currentUserRole, onUpdated, onRemoved, onClose }: Props) {
  const canManage = currentUserRole === 'admin' || currentUserRole === 'staff';
  const isAdmin = currentUserRole === 'admin';

  const [tab, setTab] = useState<Tab>('info');
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // info form
  const [title, setTitle] = useState(conversation.title ?? '');
  const [status, setStatus] = useState<string>(conversation.status ?? 'active');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // members
  const [memberSearch, setMemberSearch] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);

  const load = async () => {
    try {
      const d = await getConversationDetail(conversation.id);
      setDetail(d);
      setTitle(d.title ?? '');
      setStatus(d.status ?? 'active');
      onUpdated({ total_members: d.total_members, participants: d.participants });
    } catch {
      toast.error('Failed to load group details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [conversation.id]);

  // search users to add
  useEffect(() => {
    if (tab !== 'members' || query.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      try { setResults(await searchUsers(query.trim())); } catch { setResults([]); }
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [query, tab]);

  const members: Participant[] = detail?.participants ?? [];
  const memberIds = new Set(members.map(m => m.id));
  const total = detail?.total_members ?? conversation.total_members ?? members.length;

  const filteredMembers = members.filter(m => {
    const q = memberSearch.trim().toLowerCase();
    return !q || m.name?.toLowerCase().includes(q) || m.phone?.includes(q) || m.email?.toLowerCase().includes(q);
  });

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); }
    catch (e: any) { toast.error(e?.response?.data?.message ?? 'Something went wrong'); }
    finally { setBusy(false); }
  };

  const saveInfo = () => run(async () => {
    const updated = await updateGroupInfo(conversation.id, { title: title.trim(), status, avatar: avatarFile });
    onUpdated({ title: updated.title, status: updated.status as Conversation['status'], avatar: updated.avatar });
    setAvatarFile(null);
    await load();
  }, 'Group updated');

  const setMembers = (ids: number[], ok: string) => run(async () => {
    await syncParticipants(conversation.id, ids);
    await load();
  }, ok);

  const addMember = (u: User) => {
    setMembers([...members.map(m => m.id), u.id], `${u.name} added`);
    setQuery(''); setResults([]);
  };

  const removeMember = (m: Participant) => {
    if (!confirm(`Remove ${m.name} from this group?`)) return;
    setMembers(members.filter(x => x.id !== m.id).map(x => x.id), `${m.name} removed`);
  };

  const changePermission = (value: ReplyPermission) => run(async () => {
    await updateReplyPermission(conversation.id, value);
    const myRank = RANK[currentUserRole ?? 'student'] ?? 0;
    onUpdated({ reply_permission_value: value, reply_permission: myRank >= (RANK[value] ?? 0) || value === 'all' });
    setDetail(d => (d ? { ...d, reply_permission: value } : d));
  }, 'Permission updated');

  const handleLeave = async () => {
    if (!confirm('Leave this group?')) return;
    await run(async () => { await leaveGroup(conversation.id); onRemoved(); }, 'You left the group');
  };

  const handleDelete = async () => {
    if (!confirm('Delete this group for everyone? This cannot be undone.')) return;
    await run(async () => { await deleteGroup(conversation.id); onRemoved(); }, 'Group deleted');
  };

  const pickAvatar = (f?: File | null) => {
    if (!f) return;
    setAvatarFile(f);
    setAvatarPreview(URL.createObjectURL(f));
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'info', label: 'Info' },
    { key: 'members', label: `Members (${total})` },
    { key: 'media', label: 'Media' },
    { key: 'permissions', label: 'Permissions' },
  ];

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={e => e.stopPropagation()}>
        <div className="drawer-header">
          <button className="icon-btn" onClick={onClose}>✕</button>
          <h3>Group Info</h3>
        </div>

        <div className="drawer-avatar-section">
          <div className="drawer-avatar">
            <Avatar src={avatarPreview ?? detail?.avatar ?? conversation.avatar} name={conversation.title ?? 'G'} size="lg" />
          </div>
          <h2>{detail?.title ?? conversation.title}</h2>
          <p className="member-count">{total} member{total === 1 ? '' : 's'}</p>
        </div>

        <div className="drawer-tabs">
          {tabs.map(t => (
            <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="drawer-body">
          {loading && <p className="drawer-note">Loading...</p>}

          {/* ── INFO (editable) ── */}
          {!loading && tab === 'info' && (
            <div className="drawer-section">
              <div className="form-group">
                <label>Group name</label>
                <input value={title} onChange={e => setTitle(e.target.value)} disabled={!canManage} />
              </div>

              <div className="form-group">
                <label>Status</label>
                <select value={status} onChange={e => setStatus(e.target.value)} disabled={!canManage}>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {canManage && (
                <div className="form-group">
                  <label>Group photo</label>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => pickAvatar(e.target.files?.[0])} />
                  <button className="drawer-btn" onClick={() => fileRef.current?.click()}>
                    {avatarFile ? avatarFile.name : 'Choose photo'}
                  </button>
                </div>
              )}

              <Row label="Created" value={detail?.created_at ? new Date(detail.created_at).toLocaleDateString() : '—'} />
              <Row label="Created by" value={members.find(m => m.is_creator)?.name ?? '—'} />

              {canManage ? (
                <button className="drawer-btn primary" onClick={saveInfo} disabled={busy || !title.trim()}>
                  {busy ? 'Saving...' : 'Save changes'}
                </button>
              ) : (
                <p className="drawer-note">Only admins and staff can edit group info.</p>
              )}
            </div>
          )}

          {/* ── MEMBERS ── */}
          {!loading && tab === 'members' && (
            <div className="drawer-section">
              {canManage && (
                <div className="form-group">
                  <label>Add member</label>
                  <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, email or phone" />
                  {searching && <p className="drawer-note">Searching...</p>}
                  {results.length > 0 && (
                    <div className="drawer-results">
                      {results.map(u => {
                        const already = memberIds.has(u.id);
                        return (
                          <button key={u.id} disabled={already || busy} onClick={() => addMember(u)}>
                            <span className="participant-avatar"><Avatar src={u.avatar} name={u.name} /></span>
                            <span className="participant-info">
                              <span className="participant-name">{u.name}</span>
                              <span className="participant-email">{u.email ?? u.phone ?? u.mobile}</span>
                            </span>
                            <span>{already ? 'Added' : '+ Add'}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <input
                className="drawer-filter"
                value={memberSearch}
                onChange={e => setMemberSearch(e.target.value)}
                placeholder={`Search ${members.length} members`}
              />

              {filteredMembers.map(m => (
                <div key={m.id} className="participant-row">
                  <div className="participant-avatar"><Avatar src={m.avatar} name={m.name} /></div>
                  <div className="participant-info">
                    <span className="participant-name">
                      {m.name}
                      {m.id === currentUserId && ' (You)'}
                      {m.is_creator && ' 👑'}
                    </span>
                    <span className="participant-email">
                      {[m.role, m.phone, m.email].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {canManage && !m.is_creator && m.id !== currentUserId && (
                    <button className="drawer-btn danger sm" disabled={busy} onClick={() => removeMember(m)}>Remove</button>
                  )}
                </div>
              ))}
              {filteredMembers.length === 0 && <p className="drawer-note">No members found</p>}
            </div>
          )}

          {tab === 'media' && <SharedMedia conversationId={conversation.id} />}

          {/* ── PERMISSIONS ── */}
          {!loading && tab === 'permissions' && (
            <div className="drawer-section">
              <h4>Who can send messages</h4>
              {PERMISSIONS.map(p => {
                const current = detail?.reply_permission ?? conversation.reply_permission_value;
                return (
                  <label key={p.value} className={`perm-option ${current === p.value ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="reply-permission"
                      checked={current === p.value}
                      disabled={!canManage || busy}
                      onChange={() => changePermission(p.value)}
                    />
                    <span>
                      <strong>{p.label}</strong>
                      <small>{p.hint}</small>
                    </span>
                  </label>
                );
              })}
              {!canManage && <p className="drawer-note">Only admins and staff can change permissions.</p>}
              <p className="drawer-note">Everyone in the group can still read and react to messages.</p>
            </div>
          )}
        </div>

        <div className="drawer-footer">
          <button className="danger-btn" onClick={handleLeave} disabled={busy}>Leave Group</button>
          {isAdmin && (
            <button className="danger-btn" onClick={handleDelete} disabled={busy}>Delete Group</button>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="drawer-row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
