import { useState } from 'react';
import { AlertCircle, Crown, Loader2, Trash2, UserPlus } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';

export function MembersModal({
  open,
  onClose,
  members,
  isOwner,
  onInvite,
  onRemove,
}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [inviting, setInviting] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const handleInvite = async (e) => {
    e.preventDefault();
    setError('');
    setInviting(true);
    try {
      await onInvite(email.trim());
      setEmail('');
    } catch (err) {
      setError(err.message || 'Could not invite member');
    } finally {
      setInviting(false);
    }
  };

  const handleRemove = async (member) => {
    setError('');
    setRemovingId(member.userId);
    try {
      await onRemove(member.userId);
    } catch (err) {
      setError(err.message || 'Could not remove member');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Project members"
      subtitle={`${members.length} ${members.length === 1 ? 'person' : 'people'} in this project`}
    >
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isOwner ? (
        <form onSubmit={handleInvite} className="mb-5">
          <label htmlFor="invite-email" className="block text-xs font-medium text-slate-700 mb-1.5">
            Invite a registered teammate by email
          </label>
          <div className="flex gap-2">
            <input
              id="invite-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@example.com"
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={inviting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition shrink-0"
            >
              {inviting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              Invite
            </button>
          </div>
        </form>
      ) : (
        <p className="mb-4 text-xs text-slate-500 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
          Only the project owner can invite or remove members.
        </p>
      )}

      <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
        {members.map((member) => (
          <li
            key={member.userId}
            className="flex items-center justify-between gap-3 px-3.5 py-3 bg-white"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={member.name} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{member.name}</p>
                <p className="text-xs text-slate-500 truncate">{member.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  member.role === 'owner'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {member.role === 'owner' && <Crown className="w-3 h-3" />}
                {member.role === 'owner' ? 'Owner' : 'Member'}
              </span>

              {isOwner && member.role !== 'owner' && (
                <button
                  type="button"
                  onClick={() => handleRemove(member)}
                  disabled={removingId === member.userId}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50 transition"
                  title={`Remove ${member.name}`}
                  aria-label={`Remove ${member.name}`}
                >
                  {removingId === member.userId ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
