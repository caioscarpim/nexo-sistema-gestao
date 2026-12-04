import { Calendar } from 'lucide-react';

export type PeriodPreset = 'hoje' | '7d' | '30d' | 'mes' | '12m' | 'custom';

export const periodPresetLabels: Record<Exclude<PeriodPreset, 'custom'>, string> = {
  hoje: 'Hoje',
  '7d': '7 dias',
  '30d': '30 dias',
  mes: 'Este mês',
  '12m': '12 meses',
};

interface PeriodFilterProps {
  preset: PeriodPreset;
  /** Atalhos exibidos, em ordem. */
  presets: Exclude<PeriodPreset, 'custom'>[];
  onPreset: (p: PeriodPreset) => void;
  customIni: string;
  customFim: string;
  onCustom: (ini: string, fim: string) => void;
  /** Data máxima selecionável (normalmente a data de referência). */
  maxDate?: string;
}

export function PeriodFilter({ preset, presets, onPreset, customIni, customFim, onCustom, maxDate }: PeriodFilterProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {presets.map((k) => (
        <button
          key={k}
          onClick={() => onPreset(k)}
          className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
            preset === k
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          {periodPresetLabels[k]}
        </button>
      ))}
      <button
        onClick={() => onPreset('custom')}
        className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
          preset === 'custom'
            ? 'bg-brand-600 text-white shadow-sm'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
        }`}
      >
        Personalizado
      </button>
      {preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Calendar size={14} className="text-slate-400" />
          <input
            type="date"
            value={customIni}
            max={customFim || maxDate}
            onChange={(e) => onCustom(e.target.value, customFim)}
            className="px-2 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
          />
          <span className="text-slate-400 text-sm">até</span>
          <input
            type="date"
            value={customFim}
            min={customIni}
            max={maxDate}
            onChange={(e) => onCustom(customIni, e.target.value)}
            className="px-2 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
          />
        </div>
      )}
    </div>
  );
}
