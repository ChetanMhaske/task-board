import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, Calendar, MessageSquare } from 'lucide-react';
import { getLabelColor, PRIORITY_CONFIG } from '../../utils/constants';
import { formatShortDate, isTaskOverdue } from '../../utils/date';
import { Avatar } from '../ui/Avatar';

export function TaskCardBody({ task, isDraggingOverlay = false }) {
  const priority = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;
  const overdue = isTaskOverdue(task);

  return (
    <div
      className={`rounded-xl border bg-white p-3.5 transition select-none ${
        isDraggingOverlay
          ? 'shadow-xl ring-2 ring-indigo-500/40 rotate-[1.5deg] border-indigo-300'
          : overdue
            ? 'border-rose-300 bg-rose-50/30 shadow-sm hover:shadow hover:border-rose-400'
            : 'border-slate-200/90 shadow-sm hover:shadow hover:border-slate-300'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${priority.badge}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
          {priority.label}
        </span>

        {overdue && (
          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 text-rose-700 px-1.5 py-0.5 text-[10px] font-semibold">
            <AlertTriangle className="w-3 h-3" />
            Overdue
          </span>
        )}
      </div>

      <h4 className="text-sm font-medium text-slate-900 leading-snug line-clamp-2">{task.title}</h4>

      {task.labels?.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2.5">
          {task.labels.slice(0, 3).map((label) => (
            <span
              key={label}
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${getLabelColor(
                label
              )}`}
            >
              {label}
            </span>
          ))}
          {task.labels.length > 3 && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              +{task.labels.length - 3}
            </span>
          )}
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2.5 min-w-0">
          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                overdue ? 'text-rose-600' : 'text-slate-500'
              }`}
            >
              <Calendar className="w-3 h-3 shrink-0" />
              {formatShortDate(task.dueDate)}
            </span>
          )}
          {task.commentCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <MessageSquare className="w-3 h-3" />
              {task.commentCount}
            </span>
          )}
        </div>

        {task.assignee ? (
          <Avatar name={task.assignee.name} size="xs" />
        ) : (
          <span className="text-[10px] text-slate-400 italic">Unassigned</span>
        )}
      </div>
    </div>
  );
}

export function TaskCard({ task, onClick }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onClick(task)}
      className={`cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl ${
        isDragging ? 'opacity-35' : ''
      }`}
    >
      <TaskCardBody task={task} />
    </div>
  );
}
