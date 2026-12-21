export const COLUMNS = [
  { id: 'todo', label: 'To Do', dotColor: 'bg-slate-400', headerBg: 'bg-slate-100/80' },
  { id: 'in_progress', label: 'In Progress', dotColor: 'bg-blue-500', headerBg: 'bg-blue-50/80' },
  { id: 'in_review', label: 'In Review', dotColor: 'bg-amber-500', headerBg: 'bg-amber-50/80' },
  { id: 'done', label: 'Done', dotColor: 'bg-emerald-500', headerBg: 'bg-emerald-50/80' },
];

export const PRIORITY_CONFIG = {
  low: {
    label: 'Low',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-400',
  },
  medium: {
    label: 'Medium',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    dot: 'bg-amber-500',
  },
  high: {
    label: 'High',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
  },
};

const LABEL_PALETTE = [
  'bg-indigo-50 text-indigo-700 border-indigo-200/70',
  'bg-sky-50 text-sky-700 border-sky-200/70',
  'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  'bg-violet-50 text-violet-700 border-violet-200/70',
  'bg-pink-50 text-pink-700 border-pink-200/70',
  'bg-orange-50 text-orange-700 border-orange-200/70',
];

export function getLabelColor(label) {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) | 0;
  }
  return LABEL_PALETTE[Math.abs(hash) % LABEL_PALETTE.length];
}
