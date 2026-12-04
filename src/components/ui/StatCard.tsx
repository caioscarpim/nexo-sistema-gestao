import { type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  trend?: { value: string; positive: boolean };
  accent?: 'blue' | 'green' | 'amber' | 'violet';
}

const accents = {
  blue: 'text-brand-600',
  green: 'text-emerald-600',
  amber: 'text-amber-600',
  violet: 'text-brand-600',
};

export function StatCard({ label, value, icon: Icon, trend, accent = 'blue' }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-800">{value}</p>
        </div>
        <Icon size={20} strokeWidth={1.7} className={accents[accent]} />
      </div>
      {trend && <div className={`mt-3 text-xs font-semibold ${trend.positive ? 'text-emerald-600' : 'text-red-500'}`}>{trend.positive ? '↑' : '↓'} {trend.value}</div>}
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-800">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
