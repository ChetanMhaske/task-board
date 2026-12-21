import { Loader2 } from 'lucide-react';

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500">
      <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
