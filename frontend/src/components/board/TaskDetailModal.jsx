import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Loader2,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';
import { commentApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { COLUMNS, getLabelColor } from '../../utils/constants';
import { formatRelativeTime, isTaskOverdue } from '../../utils/date';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';

export function TaskDetailModal({
  open,
  projectId,
  task,
  members,
  onClose,
  onUpdate,
  onDelete,
  onCommentCountChange,
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('todo');
  const [priority, setPriority] = useState('medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [labelsInput, setLabelsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState('');

  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingBody, setEditingBody] = useState('');

  useEffect(() => {
    if (task && open) {
      setTitle(task.title);
      setDescription(task.description || '');
      setStatus(task.status);
      setPriority(task.priority);
      setAssigneeId(task.assigneeId ? String(task.assigneeId) : '');
      setDueDate(task.dueDate || '');
      setLabelsInput((task.labels || []).join(', '));
      setFormError('');
      setConfirmDelete(false);
      setEditingCommentId(null);
      setNewComment('');
    }
  }, [task, open]);

  const loadComments = useCallback(async () => {
    if (!task?.id) return;
    setCommentsLoading(true);
    setCommentsError('');
    try {
      const list = await commentApi.list(projectId, task.id);
      setComments(list);
    } catch (err) {
      setCommentsError(err.message || 'Failed to load comments');
    } finally {
      setCommentsLoading(false);
    }
  }, [projectId, task?.id]);

  useEffect(() => {
    if (open && task?.id) {
      loadComments();
    }
  }, [open, task?.id, loadComments]);

  if (!task) return null;

  const overdue = isTaskOverdue({ ...task, dueDate, status });

  const handleSaveTask = async (e) => {
    e.preventDefault();
    setFormError('');
    if (title.trim().length < 2) {
      setFormError('Title must be at least 2 characters.');
      return;
    }

    const labels = labelsInput
      .split(',')
      .map((l) => l.trim().toLowerCase())
      .filter(Boolean);

    setSaving(true);
    try {
      await onUpdate(task.id, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assigneeId: assigneeId ? Number(assigneeId) : null,
        dueDate: dueDate || null,
        labels,
      });
    } catch (err) {
      setFormError(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTask = async () => {
    setDeleting(true);
    try {
      await onDelete(task.id);
    } catch (err) {
      setFormError(err.message || 'Failed to delete task');
      setDeleting(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setPostingComment(true);
    try {
      const created = await commentApi.create(projectId, task.id, newComment.trim());
      setComments((prev) => [...prev, created]);
      setNewComment('');
      onCommentCountChange?.(task.id, 1);
    } catch (err) {
      toast.error(err.message || 'Could not add comment');
    } finally {
      setPostingComment(false);
    }
  };

  const handleSaveEditComment = async (commentId) => {
    if (!editingBody.trim()) return;
    try {
      const updated = await commentApi.update(projectId, task.id, commentId, editingBody.trim());
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      setEditingCommentId(null);
      setEditingBody('');
      toast.success('Comment updated');
      onCommentCountChange?.(task.id, 0);
    } catch (err) {
      toast.error(err.message || 'Could not update comment');
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await commentApi.remove(projectId, task.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      toast.success('Comment deleted');
      onCommentCountChange?.(task.id, -1);
    } catch (err) {
      toast.error(err.message || 'Could not delete comment');
    }
  };

  const previewLabels = labelsInput
    .split(',')
    .map((l) => l.trim().toLowerCase())
    .filter(Boolean);

  return (
    <Modal open={open} onClose={onClose} title="Task details" size="xl">
      <div className="space-y-6">
        {overdue && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            This task is overdue. Update the due date or move it to Done.
          </div>
        )}

        {formError && (
          <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-sm text-rose-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Edit Form */}
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label htmlFor="detail-title" className="block text-xs font-medium text-slate-700 mb-1.5">
              Title
            </label>
            <input
              id="detail-title"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="detail-desc" className="block text-xs font-medium text-slate-700 mb-1.5">
              Description
            </label>
            <textarea
              id="detail-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add details, links, or acceptance criteria..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="detail-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="detail-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="detail-priority"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Priority
              </label>
              <select
                id="detail-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="detail-assignee"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Assignee
              </label>
              <select
                id="detail-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={String(m.userId)}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-due" className="block text-xs font-medium text-slate-700 mb-1">
                Due date
              </label>
              <input
                id="detail-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="detail-labels" className="block text-xs font-medium text-slate-700 mb-1">
              Labels <span className="text-slate-400 font-normal">(comma-separated)</span>
            </label>
            <input
              id="detail-labels"
              type="text"
              value={labelsInput}
              onChange={(e) => setLabelsInput(e.target.value)}
              placeholder="frontend, api, urgent"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {previewLabels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {Array.from(new Set(previewLabels)).map((label) => (
                  <span
                    key={label}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getLabelColor(
                      label
                    )}`}
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete task
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDeleteTask}
                    disabled={deleting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 transition"
                  >
                    {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save task
            </button>
          </div>
        </form>

        {/* Comments Section */}
        <div className="pt-5 border-t border-slate-200">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquare className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Comments{' '}
              <span className="text-xs font-normal text-slate-400">({comments.length})</span>
            </h3>
          </div>

          <form onSubmit={handleAddComment} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a comment..."
              maxLength={2000}
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={postingComment || !newComment.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition shrink-0"
            >
              {postingComment ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Post
            </button>
          </form>

          {commentsLoading ? (
            <div className="py-6 flex justify-center text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : commentsError ? (
            <p className="text-xs text-rose-600 py-2">{commentsError}</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No comments yet. Start the conversation!
            </p>
          ) : (
            <ul className="space-y-3">
              {comments.map((comment) => {
                const isOwn = user?.id === comment.userId;
                const isEditing = editingCommentId === comment.id;
                const wasEdited =
                  comment.updatedAt && comment.createdAt && comment.updatedAt !== comment.createdAt;

                return (
                  <li
                    key={comment.id}
                    className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3"
                  >
                    <Avatar name={comment.author?.name} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {comment.author?.name}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {formatRelativeTime(comment.createdAt)}
                            {wasEdited ? ' (edited)' : ''}
                          </span>
                        </div>

                        {isOwn && !isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(comment.id);
                                setEditingBody(comment.body);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-white transition"
                              aria-label="Edit comment"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-white transition"
                              aria-label="Delete comment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            rows={2}
                            value={editingBody}
                            onChange={(e) => setEditingBody(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveEditComment(comment.id)}
                              className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditingBody('');
                              }}
                              className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap break-words">
                          {comment.body}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
