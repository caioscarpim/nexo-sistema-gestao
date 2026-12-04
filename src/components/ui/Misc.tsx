import { type ReactNode } from 'react';
import { Pencil, Trash2 } from 'lucide-react';

interface ActionButtonsProps {
  onEdit: () => void;
  onDelete: () => void;
}

export function ActionButtons({ onEdit, onDelete }: ActionButtonsProps) {
  return (
    <div className="flex items-center gap-1">
      <button onClick={onEdit} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-600" title="Editar"><Pencil size={16} strokeWidth={1.7} /></button>
      <button onClick={onDelete} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500" title="Excluir"><Trash2 size={16} strokeWidth={1.7} /></button>
    </div>
  );
}

interface BarChartProps { data: { label: string; value: number }[]; color?: string; height?: number; formatValue?: (v: number) => string; }

export function BarChart({ data, color = 'bg-brand-600', height = 180, formatValue }: BarChartProps) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className="flex items-end justify-between gap-3 px-2" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="group flex flex-1 flex-col items-center gap-2">
          <div className="relative flex w-full items-end justify-center" style={{ height: height - 30 }}>
            <div className={`w-full max-w-[36px] rounded-t-md ${color} transition-all duration-300 group-hover:opacity-80`} style={{ height: `${max > 0 ? (d.value / max) * 100 : 0}%` }}>
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 opacity-0 transition-opacity group-hover:opacity-100">{formatValue ? formatValue(d.value) : d.value}</div>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

interface ProgressBarProps { value: number; max: number; label: string; rightLabel?: string; color?: string; }

export function ProgressBar({ value, max, label, rightLabel, color = 'bg-brand-600' }: ProgressBarProps) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between"><span className="text-sm text-slate-600">{label}</span>{rightLabel && <span className="text-sm font-semibold text-slate-700">{rightLabel}</span>}</div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color} transition-all duration-500`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

interface InfoRowProps { label: string; value: ReactNode; }
export function InfoRow({ label, value }: InfoRowProps) { return <div className="flex items-center justify-between border-b border-slate-100 py-3 last:border-0"><span className="text-sm text-slate-500">{label}</span><span className="text-sm font-semibold text-slate-700">{value}</span></div>; }
