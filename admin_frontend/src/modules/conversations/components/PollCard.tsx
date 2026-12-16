// src/modules/conversations/components/PollCard.tsx
import { useState } from 'react';
import { closePoll, getPollVoters } from '../services/chatService';
import type { Poll, PollVoters } from '../services/chatService';

interface Props {
  poll: Poll;
  canManage: boolean;
}

export function PollCard({ poll, canManage }: Props) {
  const [closed, setClosed] = useState(poll.is_closed);
  const [voters, setVoters] = useState<PollVoters | null>(null);
  const [loading, setLoading] = useState(false);

  const total = poll.options.reduce((sum, o) => sum + o.count, 0);

  const toggleVoters = async () => {
    if (voters) return setVoters(null);
    setLoading(true);
    try {
      setVoters(await getPollVoters(poll.id));
    } finally {
      setLoading(false);
    }
  };

  const handleClose = async () => {
    if (!window.confirm('Close this poll? Voting will stop.')) return;
    await closePoll(poll.id);
    setClosed(true);
  };

  return (
    <div className="poll-card">
      <div className="poll-question">📊 {poll.question}</div>
      <div className="poll-hint">
        {poll.allow_multiple_votes ? 'Select one or more' : 'Select one'}
        {closed && ' · Closed'}
      </div>

      {poll.options.map(opt => {
        const pct = total ? Math.round((opt.count / total) * 100) : 0;
        const optVoters = voters?.options.find(o => o.id === opt.id)?.voters ?? [];
        return (
          <div key={opt.id} className="poll-option">
            <div className="poll-option-row">
              <span>{opt.text}</span>
              <span>{opt.count}</span>
            </div>
            <div className="poll-bar"><div className="poll-bar-fill" style={{ width: `${pct}%` }} /></div>
            {optVoters.length > 0 && (
              <div className="poll-voters">{optVoters.map(v => v.name).join(', ')}</div>
            )}
          </div>
        );
      })}

      <div className="poll-footer">
        <span>{poll.total_voters} {poll.total_voters === 1 ? 'vote' : 'votes'}</span>
        <span className="poll-actions">
          {canManage && (
            <button onClick={toggleVoters} disabled={loading}>
              {voters ? 'Hide voters' : loading ? '…' : 'View voters'}
            </button>
          )}
          {canManage && !closed && <button onClick={handleClose}>Close poll</button>}
        </span>
      </div>
    </div>
  );
}
