import { Link } from 'react-router-dom';
import { ArrowRight, Crown, FolderKanban, Users } from 'lucide-react';
import { formatRelativeTime } from '../../utils/date';

export function ProjectCard({ project }) {
  const isOwner = project.role === 'owner';

  return (
    <Link
      to={`/projects/${project.id}`}
      className="group flex flex-col justify-between bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-indigo-300 transition"
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition">
            <FolderKanban className="w-4 h-4" />
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
              isOwner
                ? 'bg-indigo-50 text-indigo-700 ring-indigo-200'
                : 'bg-slate-100 text-slate-600 ring-slate-200'
            }`}
          >
            {isOwner && <Crown className="w-3 h-3" />}
            {isOwner ? 'Owner' : 'Member'}
          </span>
        </div>

        <h3 className="text-base font-semibold text-slate-900 group-hover:text-indigo-700 transition line-clamp-1">
          {project.name}
        </h3>
        <p className="text-sm text-slate-500 mt-1 line-clamp-2 min-h-[2.5rem]">
          {project.description || 'No description provided yet.'}
        </p>
      </div>

      <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            {project.memberCount ?? 1}
          </span>
          <span>
            {project.taskCount ?? 0} {project.taskCount === 1 ? 'task' : 'tasks'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-slate-400 group-hover:text-indigo-600 transition">
          {formatRelativeTime(project.updatedAt)}
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
}
