import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, History, Loader2, RefreshCw, X } from 'lucide-react';
import { activityApi } from '../../api/client';
import { formatRelativeTime } from '../../utils/date';
import { Avatar } from '../ui/Avatar';

export function ActivityDrawer({ open, projectId, refreshKey, onClose }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadActivity = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const data = await activityApi.list(projectId, { limit: 60 });
      setLogs(data.logs || []);
    } catch (err) {
      setError(err.message || 'Could not load activity log');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (open) {
      loadActivity();
    }
  }, [open, refreshKey, loadActivity]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-label="Project activity log"
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Activity Log</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={loadActivity}
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              title="Refresh activity"
              aria-label="Refresh activity"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              aria-label="Close activity log"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading && logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              <span className="text-xs">Loading activity...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-2 text-sm text-rose-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : logs.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-12">No activity recorded yet.</p>
          ) : (
            <ol className="relative border-l border-slate-200 ml-3 space-y-5">
              {logs.map((entry) => (
                <li key={entry.id} className="ml-5 relative">
                  <span className="absolute -left-[33px] top-0.5 ring-4 ring-white rounded-full">
                    <Avatar name={entry.actor?.name || '?'} size="xs" />
                  </span>
                  <p className="text-sm text-slate-800 leading-snug">{entry.details}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeTime(entry.createdAt)}
                    </span>
                    <span className="text-[10px] font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                      {entry.action}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}
