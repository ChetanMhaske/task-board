import { getInitials } from '../../utils/date';

const COLORS = [
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-800',
  'bg-sky-100 text-sky-700',
  'bg-rose-100 text-rose-700',
  'bg-violet-100 text-violet-700',
];

export function Avatar({ name, size = 'sm', className = '' }) {
  const safeName = name || '?';
  let hash = 0;
  for (let i = 0; i < safeName.length; i += 1) {
    hash = (hash * 31 + safeName.charCodeAt(i)) | 0;
  }
  const color = COLORS[Math.abs(hash) % COLORS.length];
  const sizeClass = {
    xs: 'w-5 h-5 text-[10px]',
    sm: 'w-7 h-7 text-xs',
    md: 'w-9 h-9 text-sm',
  }[size];

  return (
    <span
      title={safeName}
      className={`inline-flex items-center justify-center rounded-full font-semibold shrink-0 select-none ${sizeClass} ${color} ${className}`}
    >
      {getInitials(safeName)}
    </span>
  );
}
