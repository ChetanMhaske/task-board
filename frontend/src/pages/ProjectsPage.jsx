import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, FolderPlus, Plus, RefreshCw } from 'lucide-react';
import { projectApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { ProjectCard } from '../components/projects/ProjectCard';
import { CreateProjectModal } from '../components/projects/CreateProjectModal';
import { Spinner } from '../components/ui/Spinner';

export function ProjectsPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await projectApi.list();
      setProjects(list);
    } catch (err) {
      setError(err.message || 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleCreateProject = async (payload) => {
    const project = await projectApi.create(payload);
    toast.success(`Project "${project.name}" created!`);
    navigate(`/projects/${project.id}`);
  };

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Projects</h1>
          <p className="text-sm text-slate-500 mt-1">
            Projects you own or collaborate on. Select a project to open its Kanban board.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {loading ? (
        <Spinner label="Loading your projects..." />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 flex flex-col items-center text-center gap-3">
          <AlertCircle className="w-7 h-7 text-rose-500" />
          <div>
            <p className="font-semibold text-rose-900">Could not load projects</p>
            <p className="text-sm text-rose-700 mt-0.5">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadProjects}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100/60 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try again
          </button>
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
            <FolderPlus className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">No projects yet</h2>
          <p className="text-sm text-slate-500 mt-1 max-w-sm">
            Create your first project to organize tasks, invite teammates, and track progress on a
            Kanban board.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Create your first project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}

      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateProject}
      />
    </div>
  );
}
