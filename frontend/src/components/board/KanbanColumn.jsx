import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { TaskCard } from './TaskCard';

export function KanbanColumn({ column, tasks, onAddTask, onSelectTask }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${column.id}`,
    data: { type: 'column', status: column.id },
  });

  return (
    <section
      className={`flex flex-col rounded-2xl border bg-slate-100/70 w-[290px] sm:w-[300px] lg:w-auto lg:flex-1 lg:min-w-[260px] shrink-0 max-h-[calc(100vh-230px)] min-h-[420px] transition ${
        isOver ? 'border-indigo-400 ring-2 ring-indigo-500/20 bg-indigo-50/40' : 'border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-200/70">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${column.dotColor}`} />
          <h3 className="text-sm font-semibold text-slate-800">{column.label}</h3>
          <span className="inline-flex items-center justify-center rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddTask(column.id)}
          className="rounded-lg p-1 text-slate-500 hover:text-indigo-600 hover:bg-white transition"
          title={`Add task to ${column.label}`}
          aria-label={`Add task to ${column.label}`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div
        ref={setNodeRef}
        className="flex-1 overflow-y-auto board-scroll p-2.5 space-y-2.5"
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.length === 0 ? (
            <div className="h-24 rounded-xl border border-dashed border-slate-300/80 flex items-center justify-center text-xs text-slate-400">
              Drop tasks here
            </div>
          ) : (
            tasks.map((task) => <TaskCard key={task.id} task={task} onClick={onSelectTask} />)
          )}
        </SortableContext>
      </div>
    </section>
  );
}
