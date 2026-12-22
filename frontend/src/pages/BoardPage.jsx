import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import {
  AlertCircle,
  ArrowLeft,
  History,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { projectApi, taskApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { COLUMNS } from '../utils/constants';
import { Spinner } from '../components/ui/Spinner';
import { Avatar } from '../components/ui/Avatar';
import { KanbanColumn } from '../components/board/KanbanColumn';
import { TaskCardBody } from '../components/board/TaskCard';
import { FilterBar } from '../components/board/FilterBar';
import { CreateTaskModal } from '../components/board/CreateTaskModal';
import { MembersModal } from '../components/board/MembersModal';
import { EditProjectModal } from '../components/board/EditProjectModal';
import { TaskDetailModal } from '../components/board/TaskDetailModal';
import { ActivityDrawer } from '../components/board/ActivityDrawer';

const INITIAL_FILTERS = { search: '', assigneeId: '', priority: '', label: '' };

function normalizeColumnPositions(list) {
  const byCol = {};
  for (const col of COLUMNS) byCol[col.id] = [];
  for (const task of list) {
    if (!byCol[task.status]) byCol[task.status] = [];
    byCol[task.status].push(task);
  }
  const normalized = [];
  for (const col of COLUMNS) {
    byCol[col.id].forEach((task, index) => {
      normalized.push({ ...task, position: index });
    });
  }
  return normalized;
}

export function BoardPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createInitialStatus, setCreateInitialStatus] = useState('todo');
  const [membersOpen, setMembersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const [selectedTask, setSelectedTask] = useState(null);

  const [activeDragTask, setActiveDragTask] = useState(null);
  const snapshotRef = useRef([]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projectData, tasksData] = await Promise.all([
        projectApi.get(projectId),
        taskApi.list(projectId),
      ]);
      setProject(projectData);
      setMembers(projectData.members || []);
      setTasks(tasksData);
    } catch (err) {
      setError(err.message || 'Failed to load project board');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const bumpActivity = () => setActivityRefreshKey((k) => k + 1);

  const allLabels = useMemo(() => {
    const set = new Set();
    tasks.forEach((t) => (t.labels || []).forEach((l) => set.add(l)));
    return Array.from(set).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (filters.assigneeId && String(task.assigneeId) !== filters.assigneeId) return false;
      if (filters.priority && task.priority !== filters.priority) return false;
      if (filters.label && !(task.labels || []).includes(filters.label)) return false;
      if (
        search &&
        !task.title.toLowerCase().includes(search) &&
        !(task.description || '').toLowerCase().includes(search)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, filters]);

  const tasksByColumn = useMemo(() => {
    const grouped = {};
    COLUMNS.forEach((col) => {
      grouped[col.id] = filteredTasks
        .filter((t) => t.status === col.id)
        .sort((a, b) => a.position - b.position || a.id - b.id);
    });
    return grouped;
  }, [filteredTasks]);

  const findContainerStatus = (id, list) => {
    if (typeof id === 'string' && id.startsWith('column-')) {
      return id.replace('column-', '');
    }
    const task = list.find((t) => t.id === id);
    return task ? task.status : null;
  };

  const handleDragStart = ({ active }) => {
    snapshotRef.current = tasks;
    const found = tasks.find((t) => t.id === active.id);
    setActiveDragTask(found || null);
  };

  const handleDragOver = ({ active, over }) => {
    if (!over) return;
    const activeId = active.id;
    const overId = over.id;
    if (activeId === overId) return;

    setTasks((prev) => {
      const activeStatus = findContainerStatus(activeId, prev);
      const overStatus = findContainerStatus(overId, prev);
      if (!activeStatus || !overStatus || activeStatus === overStatus) {
        return prev;
      }

      const activeTask = prev.find((t) => t.id === activeId);
      if (!activeTask) return prev;

      const withoutActive = prev.filter((t) => t.id !== activeId);
      const overColumnTasks = withoutActive
        .filter((t) => t.status === overStatus)
        .sort((a, b) => a.position - b.position || a.id - b.id);

      const overTaskIndex =
        typeof overId === 'string' && overId.startsWith('column-')
          ? overColumnTasks.length
          : overColumnTasks.findIndex((t) => t.id === overId);

      const insertIndex = overTaskIndex >= 0 ? overTaskIndex : overColumnTasks.length;
      const movedTask = { ...activeTask, status: overStatus };

      const nextOverCol = [...overColumnTasks];
      nextOverCol.splice(insertIndex, 0, movedTask);

      const otherTasks = withoutActive.filter((t) => t.status !== overStatus);
      return normalizeColumnPositions([...otherTasks, ...nextOverCol]);
    });
  };

  const handleDragEnd = async ({ active, over }) => {
    setActiveDragTask(null);
    const snapshot = snapshotRef.current;
    if (!over) {
      setTasks(snapshot);
      return;
    }

    const activeId = active.id;
    const overId = over.id;

    const originalTask = snapshot.find((t) => t.id === activeId);
    if (!originalTask) return;

    // Determine final column and position inside the current optimistic list
    let finalList = tasks;
    const currentStatus = findContainerStatus(activeId, finalList);
    const overStatus = findContainerStatus(overId, finalList);
    if (!currentStatus || !overStatus) {
      setTasks(snapshot);
      return;
    }

    if (currentStatus === overStatus && activeId !== overId) {
      const colTasks = finalList
        .filter((t) => t.status === currentStatus)
        .sort((a, b) => a.position - b.position || a.id - b.id);
      const oldIdx = colTasks.findIndex((t) => t.id === activeId);
      const newIdx = colTasks.findIndex((t) => t.id === overId);
      if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
        const reordered = arrayMove(colTasks, oldIdx, newIdx);
        const others = finalList.filter((t) => t.status !== currentStatus);
        finalList = normalizeColumnPositions([...others, ...reordered]);
        setTasks(finalList);
      }
    }

    const targetColTasks = finalList
      .filter((t) => t.status === overStatus)
      .sort((a, b) => a.position - b.position || a.id - b.id);
    const targetPosition = Math.max(
      0,
      targetColTasks.findIndex((t) => t.id === activeId)
    );

    // No-op check
    if (originalTask.status === overStatus && originalTask.position === targetPosition) {
      return;
    }

    try {
      const updatedTask = await taskApi.move(projectId, activeId, {
        status: overStatus,
        position: targetPosition,
      });
      setTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
      bumpActivity();
    } catch (err) {
      // Roll back optimistic UI immediately if API fails
      setTasks(snapshot);
      toast.error(err.message || 'Could not move task. Changes were reverted.');
    }
  };

  const handleDragCancel = () => {
    setActiveDragTask(null);
    setTasks(snapshotRef.current);
  };

  const handleCreateTask = async (payload) => {
    const newTask = await taskApi.create(projectId, payload);
    setTasks((prev) => [...prev, newTask]);
    toast.success('Task created');
    bumpActivity();
  };

  const handleUpdateTask = async (taskId, payload) => {
    const updated = await taskApi.update(projectId, taskId, payload);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTask(updated);
    toast.success('Task updated');
    bumpActivity();
  };

  const handleDeleteTask = async (taskId) => {
    await taskApi.remove(projectId, taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    setSelectedTask(null);
    toast.success('Task deleted');
    bumpActivity();
  };

  const handleCommentCountChange = (taskId, delta) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, commentCount: Math.max(0, (t.commentCount || 0) + delta) } : t
      )
    );
    bumpActivity();
  };

  const handleInviteMember = async (email) => {
    const member = await projectApi.inviteMember(projectId, email);
    setMembers((prev) => [...prev, member]);
    toast.success(`${member.name} joined the project`);
    bumpActivity();
  };

  const handleRemoveMember = async (userId) => {
    await projectApi.removeMember(projectId, userId);
    setMembers((prev) => prev.filter((m) => m.userId !== userId));
    setTasks((prev) =>
      prev.map((t) => (t.assigneeId === userId ? { ...t, assigneeId: null, assignee: null } : t))
    );
    toast.success('Member removed');
    bumpActivity();
  };

  const handleSaveProject = async (payload) => {
    const updated = await projectApi.update(projectId, payload);
    setProject((prev) => ({ ...prev, ...updated }));
    toast.success('Project settings updated');
    bumpActivity();
  };

  const handleDeleteProject = async () => {
    await projectApi.remove(projectId);
    toast.success('Project deleted');
    navigate('/projects', { replace: true });
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Spinner label="Loading Kanban board..." />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <h1 className="text-lg font-semibold text-rose-900">Unable to open project</h1>
          <p className="text-sm text-rose-700">{error || 'Project not found.'}</p>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-rose-200 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100/60 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to My Projects
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = project.role === 'owner';

  return (
    <div className="flex-1 flex flex-col max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
        <div className="min-w-0">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 transition mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            My Projects
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
            {project.name}
          </h1>
          {project.description && (
            <p className="text-sm text-slate-500 mt-0.5 line-clamp-1">{project.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMembersOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <div className="flex -space-x-1.5">
              {members.slice(0, 3).map((m) => (
                <Avatar key={m.userId} name={m.name} size="xs" className="ring-2 ring-white" />
              ))}
            </div>
            <Users className="w-3.5 h-3.5 sm:hidden" />
            <span>{members.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivityOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <History className="w-3.5 h-3.5" />
            Activity
          </button>

          {isOwner && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
              title="Project settings"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setCreateInitialStatus('todo');
              setCreateTaskOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add task
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4">
        <FilterBar
          filters={filters}
          onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
          onClear={() => setFilters(INITIAL_FILTERS)}
          members={members}
          labels={allLabels}
        />
      </div>

      {/* Kanban Columns */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="flex gap-4 overflow-x-auto board-scroll pb-4 flex-1 items-start">
          {COLUMNS.map((column) => (
            <KanbanColumn
              key={column.id}
              column={column}
              tasks={tasksByColumn[column.id] || []}
              onAddTask={(colId) => {
                setCreateInitialStatus(colId);
                setCreateTaskOpen(true);
              }}
              onSelectTask={(task) => setSelectedTask(task)}
            />
          ))}
        </div>

        <DragOverlay>
          {activeDragTask ? <TaskCardBody task={activeDragTask} isDraggingOverlay /> : null}
        </DragOverlay>
      </DndContext>

      {/* Modals & Drawers */}
      <CreateTaskModal
        open={createTaskOpen}
        initialStatus={createInitialStatus}
        members={members}
        onClose={() => setCreateTaskOpen(false)}
        onCreate={handleCreateTask}
      />

      <MembersModal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        members={members}
        isOwner={isOwner}
        onInvite={handleInviteMember}
        onRemove={handleRemoveMember}
      />

      <EditProjectModal
        open={settingsOpen}
        project={project}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveProject}
        onDelete={handleDeleteProject}
      />

      <TaskDetailModal
        open={Boolean(selectedTask)}
        projectId={projectId}
        task={selectedTask}
        members={members}
        onClose={() => setSelectedTask(null)}
        onUpdate={handleUpdateTask}
        onDelete={handleDeleteTask}
        onCommentCountChange={handleCommentCountChange}
      />

      <ActivityDrawer
        open={activityOpen}
        projectId={projectId}
        refreshKey={activityRefreshKey}
        onClose={() => setActivityOpen(false)}
      />
    </div>
  );
}
