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

  const [editing, setEditing] = useState(false);

  // in-app confirmation (leave / delete / remove member)
  const [confirm, setConfirm] = useState<null | { title: string; message: string; label: string; onYes: () => void }>(null);

  // add-members picker
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<Record<number, User>>({});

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
    setAvatarPreview(null);
    setEditing(false);
    await load();
  }, 'Group updated');

  const setMembers = (ids: number[], ok: string) => run(async () => {
    await syncParticipants(conversation.id, ids);
    await load();
  }, ok);

  const togglePick = (u: User) =>
    setPicked(p => {
      const next = { ...p };
      if (next[u.id]) delete next[u.id]; else next[u.id] = u;
      return next;
    });

  const closeAdd = () => { setAdding(false); setPicked({}); setQuery(''); setResults([]); };

  const addPicked = async () => {
    const users = Object.values(picked);
    if (!users.length) return;
    await setMembers(
      [...members.map(m => m.id), ...users.map(u => u.id)],
      users.length === 1 ? `${users[0].name} added` : `${users.length} members added`
    );
    closeAdd();
  };

  const removeMember = (m: Participant) =>
    setConfirm({
      title: 'Remove member?',
      message: `${m.name} will be removed from this group and will no longer see new messages.`,
      label: 'Remove',
      onYes: () => setMembers(members.filter(x => x.id !== m.id).map(x => x.id), `${m.name} removed`),
    });

  const changePermission = (value: ReplyPermission) => run(async () => {
    await updateReplyPermission(conversation.id, value);
    const myRank = RANK[currentUserRole ?? 'student'] ?? 0;
    onUpdated({ reply_permission_value: value, reply_permission: myRank >= (RANK[value] ?? 0) || value === 'all' });
    setDetail(d => (d ? { ...d, reply_permission: value } : d));
  }, 'Permission updated');

  const handleLeave = () =>
    setConfirm({
      title: 'Leave group?',
      message: `You will stop receiving messages from "${detail?.title ?? conversation.title}". An admin can add you back later.`,
      label: 'Leave group',
      onYes: () => run(async () => { await leaveGroup(conversation.id); onRemoved(); }, 'You left the group'),
    });

  const handleDelete = () =>
    setConfirm({
      title: 'Delete group?',
      message: 'This deletes the group and all its messages for everyone. This cannot be undone.',
      label: 'Delete group',
      onYes: () => run(async () => { await deleteGroup(conversation.id); onRemoved(); }, 'Group deleted'),
    });

  const cancelEdit = () => {
    setEditing(false);
    setTitle(detail?.title ?? conversation.title ?? '');
    setStatus(detail?.status ?? conversation.status ?? 'active');
    setAvatarFile(null);
    setAvatarPreview(null);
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

          {/* ── INFO ── */}
          {!loading && tab === 'info' && (
            <div className="drawer-section">
              {!editing ? (
                <>
                  <Row label="Group name" value={detail?.title ?? conversation.title ?? '—'} />
                  <Row label="Status" value={detail?.status ?? conversation.status ?? '—'} />
                  <Row label="Members" value={String(total)} />
                  <Row label="Created" value={detail?.created_at ? new Date(detail.created_at).toLocaleDateString() : '—'} />
                  <Row label="Created by" value={members.find(m => m.is_creator)?.name ?? '—'} />
                  {canManage ? (
                    <button className="drawer-btn primary" onClick={() => setEditing(true)}>✏️ Edit group info</button>
                  ) : (
                    <p className="drawer-note">Only admins and staff can edit group info.</p>
                  )}
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label>Group name</label>
                    <input value={title} onChange={e => setTitle(e.target.value)} autoFocus />
                  </div>

                  <div className="form-group">
                    <label>Status</label>
                    <select value={status} onChange={e => setStatus(e.target.value)}>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Group photo</label>
                    <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => pickAvatar(e.target.files?.[0])} />
                    <button className="drawer-btn" onClick={() => fileRef.current?.click()}>
                      {avatarFile ? avatarFile.name : 'Choose photo'}
                    </button>
                  </div>

                  <div className="drawer-actions">
                    <button className="drawer-btn" onClick={cancelEdit} disabled={busy}>Cancel</button>
                    <button className="drawer-btn primary" onClick={saveInfo} disabled={busy || !title.trim()}>
                      {busy ? 'Saving...' : 'Save changes'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── MEMBERS ── */}
          {!loading && tab === 'members' && (
            <div className="drawer-section">
              {canManage && !adding && (
                <button className="drawer-btn primary" style={{ marginTop: 0, marginBottom: 12 }} onClick={() => setAdding(true)}>
                  + Add member
                </button>
              )}

              {canManage && adding && (
                <div className="add-member-panel">
                  <div className="add-member-head">
                    <strong>Add members</strong>
                    <button className="icon-btn" onClick={closeAdd}>✕</button>
                  </div>
                  <input
                    className="drawer-filter"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search name, email or phone (2+ letters)"
                    autoFocus
                  />
                  {searching && <p className="drawer-note">Searching...</p>}
                  {!searching && query.trim().length >= 2 && results.length === 0 && (
                    <p className="drawer-note">No users found</p>
                  )}
                  {results.length > 0 && (
                    <div className="drawer-results">
                      {results.map(u => {
                        const already = memberIds.has(u.id);
                        const on = !!picked[u.id];
                        return (
                          <button key={u.id} disabled={already || busy} onClick={() => togglePick(u)}>
                            <input type="checkbox" readOnly checked={already || on} />
                            <span className="participant-avatar"><Avatar src={u.avatar} name={u.name} /></span>
                            <span className="participant-info">
                              <span className="participant-name">{u.name}</span>
                              <span className="participant-email">{u.email ?? u.phone ?? u.mobile}</span>
                            </span>
                            {already && <span className="drawer-note">In group</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {Object.keys(picked).length > 0 && (
                    <div className="picked-chips">
                      {Object.values(picked).map(u => (
                        <span key={u.id} className="picked-chip">
                          {u.name}<button onClick={() => togglePick(u)}>✕</button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="drawer-actions">
                    <button className="drawer-btn" onClick={closeAdd} disabled={busy}>Cancel</button>
                    <button className="drawer-btn primary" onClick={addPicked} disabled={busy || Object.keys(picked).length === 0}>
                      {busy ? 'Adding...' : `Add ${Object.keys(picked).length || ''} member${Object.keys(picked).length === 1 ? '' : 's'}`}
                    </button>
                  </div>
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

        {confirm && (
          <div className="modal-overlay" onClick={() => setConfirm(null)}>
            <div className="modal-box sm" onClick={e => e.stopPropagation()}>
              <h3>{confirm.title}</h3>
              <p className="drawer-note" style={{ fontSize: 14 }}>{confirm.message}</p>
              <div className="modal-actions">
                <button onClick={() => setConfirm(null)}>Cancel</button>
                <button
                  className="primary"
                  style={{ background: 'var(--danger)' }}
                  onClick={() => { const fn = confirm.onYes; setConfirm(null); fn(); }}
                >
                  {confirm.label}
                </button>
              </div>
            </div>
          </div>
        )}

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
