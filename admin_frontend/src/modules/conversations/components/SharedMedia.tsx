// src/modules/conversations/components/SharedMedia.tsx
import { useEffect, useState } from 'react';
import { formatFileSize } from '../utils';
import { getSharedMedia, type SharedItem, type SharedType } from '../services/chatService';

const TABS: { key: SharedType; label: string }[] = [
  { key: 'media', label: 'Media' },
  { key: 'audio', label: 'Audio' },
  { key: 'links', label: 'Links' },
  { key: 'docs', label: 'Docs' },
];

export function SharedMedia({ conversationId }: { conversationId: number }) {
  const [type, setType] = useState<SharedType>('media');
  const [items, setItems] = useState<SharedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<SharedItem | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    getSharedMedia(conversationId, type)
      .then(d => alive && setItems(d))
      .catch(() => { if (alive) { setItems([]); setFailed(true); } })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [conversationId, type]);

  return (
    <div className="shared-media">
      <div className="shared-tabs">
        {TABS.map(t => (
          <button key={t.key} className={type === t.key ? 'active' : ''} onClick={() => setType(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {loading && <p className="drawer-note">Loading...</p>}
      {!loading && failed && <p className="drawer-note">Could not load {type}</p>}
      {!loading && !failed && items.length === 0 && <p className="drawer-note">No {type} shared yet</p>}

      {!loading && type === 'media' && items.length > 0 && (
        <div className="shared-grid">
          {items.map(i => (
            <button key={i.id} className="shared-thumb" onClick={() => setPreview(i)}>
              {i.type === 'video'
                ? <video src={i.media_url ?? ''} muted />
                : <img src={i.thumb_url ?? i.media_url ?? ''} alt="" loading="lazy" />}
              {i.type === 'video' && <span className="shared-play">▶</span>}
            </button>
          ))}
        </div>
      )}

      {!loading && type === 'audio' && items.map(i => (
        <div key={i.id} className="shared-row audio">
          <span className="shared-name">
            {i.type === 'voice' ? '🎤 Voice message' : `🎵 ${i.file_name ?? 'Audio'}`}
            <small>{new Date(i.sent_at).toLocaleString()}{i.file_size ? ` · ${formatFileSize(i.file_size)}` : ''}</small>
          </span>
          {i.media_url && <audio controls preload="none" src={i.media_url} />}
        </div>
      ))}

      {!loading && type === 'links' && items.map(i => (
        <a key={i.id} className="shared-row" href={i.link_url ?? '#'} target="_blank" rel="noreferrer">
          <span className="shared-icon">🔗</span>
          <span className="shared-name">
            {i.link_domain ?? i.link_url}
            <small>{i.link_url}</small>
          </span>
        </a>
      ))}

      {!loading && type === 'docs' && items.map(i => (
        <a key={i.id} className="shared-row" href={i.media_url ?? '#'} target="_blank" rel="noreferrer">
          <span className="shared-icon">📎</span>
          <span className="shared-name">
            {i.file_name ?? 'File'}
            <small>
              {(i.file_ext ?? '').toUpperCase()}{i.file_size ? ` · ${formatFileSize(i.file_size)}` : ''} · {new Date(i.sent_at).toLocaleDateString()}
            </small>
          </span>
        </a>
      ))}

      {preview && (
        <div className="shared-lightbox" onClick={() => setPreview(null)}>
          {preview.type === 'video'
            ? <video src={preview.media_url ?? ''} controls autoPlay onClick={e => e.stopPropagation()} />
            : <img src={preview.media_url ?? ''} alt="" onClick={e => e.stopPropagation()} />}
        </div>
      )}
    </div>
  );
}
