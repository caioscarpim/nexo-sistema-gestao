import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Factory,
  Boxes,
  Package,
  ShoppingCart,
  Loader2,
  AlertCircle,
  Inbox,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PeriodFilter, type PeriodPreset } from '@/components/ui/PeriodFilter';
import { useDataReferencia, resolveDataReferencia } from '@/hooks/useDataReferencia';
import { supabase } from '@/lib/supabase';

// -------------------- Types --------------------

interface Kpis {
  receita: number;
  var_receita_pct: number | null;
  inicio_anterior: string;
  fim_anterior: string;
  receita_projetada: number;
  gastos: number;
  var_gastos_pct: number | null;
  lucro: number;
  margem_projetada_pct: number | null;
  producao: number;
  var_producao_pct: number | null;
  perda_pct: number | null;
  estoque_total_unidades: number;
  pedidos_em_andamento: number;
}

interface SeriePoint {
  periodo: string;
  receita: number;
  gastos: number;
  parcial: boolean;
}

interface GastoCategoria {
  categoria: string;
  total: number;
  pct: number;
}

interface TopProduto {
  nome: string;
  receita: number;
}

interface EstoqueItem {
  id: number;
  nome: string;
  estoque: number;
  dias_cobertura: number | null;
  situacao: string;
  ativo: boolean;
}

interface PedidoAndamento {
  id: number;
  cliente: string;
  data_pedido: string;
  valor_total: number;
}

// -------------------- Date helpers (America/Sao_Paulo) --------------------

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function computeRange(preset: PeriodPreset, hojeStr: string, customIni?: string, customFim?: string): { ini: string; fim: string } {
  const hoje = parseYmd(hojeStr);
  if (preset === 'custom') {
    return { ini: customIni ?? hojeStr, fim: customFim ?? hojeStr };
  }
  if (preset === 'hoje') return { ini: hojeStr, fim: hojeStr };
  if (preset === '7d') {
    const start = new Date(hoje);
    start.setDate(start.getDate() - 6);
    return { ini: ymd(start), fim: hojeStr };
  }
  if (preset === 'mes') {
    const start = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    return { ini: ymd(start), fim: hojeStr };
  }
  // 12m
  const start = new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1);
  return { ini: ymd(start), fim: hojeStr };
}

// -------------------- Formatting (pt-BR) --------------------

const currencyFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const currencyCompactFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL',
  notation: 'compact', maximumFractionDigits: 1,
});
const numberFmt = new Intl.NumberFormat('pt-BR');
const numberCompactFmt = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

function fmtCurrency(v: number): string {
  if (Math.abs(v) >= 100000) return currencyCompactFmt.format(v);
  return currencyFmt.format(v);
}

function fmtCurrencyFull(v: number): string {
  return currencyFmt.format(v);
}

function fmtNumber(v: number): string {
  if (Math.abs(v) >= 100000) return numberCompactFmt.format(v);
  return numberFmt.format(v);
}

function fmtDateShort(s: string): string {
  const d = parseYmd(s);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function fmtDateLong(s: string): string {
  const d = parseYmd(s);
  return d.toLocaleDateString('pt-BR');
}

function fmtMonthYear(date: Date): string {
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function fmtPct(v: number | null): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(1).replace('.', ',')}%`;
}

function fmtPeriodLabel(preset: PeriodPreset, ini: string, fim: string, hojeStr: string): string {
  if (preset === 'hoje') return `Hoje · ${fmtDateLong(ini)}`;
  if (preset === '7d') return `Últimos 7 dias · de ${fmtDateShort(ini)} até hoje`;
  if (preset === 'mes') {
    const m = parseYmd(ini);
    const isCurrent = fim === hojeStr;
    if (isCurrent) return `${fmtMonthYear(m)} · de ${fmtDateShort(ini)} até hoje`;
    return `${fmtMonthYear(m)} · de ${fmtDateShort(ini)} até ${fmtDateShort(fim)}`;
  }
  if (preset === '12m') return `Últimos 12 meses · de ${fmtDateShort(ini)} até hoje`;
  return `Personalizado · de ${fmtDateShort(ini)} até ${fmtDateShort(fim)}`;
}

// -------------------- UI helpers --------------------

function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-slate-100 ${className}`} />;
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200">
      <AlertCircle size={16} className="text-rose-500 mt-0.5 shrink-0" />
      <p className="text-sm text-rose-700">{message}</p>
    </div>
  );
}

function EmptyBox({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <Inbox size={28} className="text-slate-300 mb-2" />
      <p className="text-sm text-slate-400">{message}</p>
    </div>
  );
}

// -------------------- KPI Card --------------------

interface KpiCardProps {
  label: string;
  value: string;
  icon: typeof Wallet;
  iconColor: string;
  trend?: { pct: number | null; positiveIsGood: boolean; suffix?: string };
  subtext?: string;
  loading?: boolean;
  error?: string | null;
  valueClass?: string;
}

function KpiCard({ label, value, icon: Icon, iconColor, trend, subtext, loading, error, valueClass }: KpiCardProps) {
  const trendGood = trend ? (trend.positiveIsGood ? (trend.pct ?? 0) >= 0 : (trend.pct ?? 0) <= 0) : false;
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-card p-5 hover:shadow-card-hover transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-sm text-slate-500 font-medium">{label}</p>
          {loading ? (
            <SkeletonBlock className="h-8 w-32 mt-2" />
          ) : error ? (
            <p className="text-sm text-rose-500 mt-2">Erro ao carregar</p>
          ) : (
            <p className={`text-2xl font-bold mt-1 ${valueClass ?? 'text-slate-800'}`}>{value}</p>
          )}
        </div>
        <div className={`p-2.5 rounded-lg ${iconColor} shrink-0`}>
          <Icon size={20} />
        </div>
      </div>
      {!loading && !error && trend && trend.pct !== null && (
        <div className="flex items-center gap-1.5 mt-3">
          {trendGood ? (
            <TrendingUp size={14} className="text-emerald-600" />
          ) : (
            <TrendingDown size={14} className="text-red-500" />
          )}
          <span className={`text-xs font-medium ${trendGood ? 'text-emerald-600' : 'text-red-500'}`}>
            {fmtPct(trend.pct)}
          </span>
          {trend.suffix && <span className="text-xs text-slate-400">{trend.suffix}</span>}
        </div>
      )}
      {!loading && !error && subtext && (
        <p className="text-xs text-slate-400 mt-2">{subtext}</p>
      )}
    </div>
  );
}

// -------------------- Chart helpers --------------------

function SerieTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 shadow-card rounded-lg px-3 py-2 text-xs">
      <p className="font-medium text-slate-700 mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />
        <span className="text-slate-500">Receita:</span>
        <span className="font-semibold text-slate-700">{fmtCurrencyFull(payload[0]?.payload?.receita ?? 0)}</span>
      </div>
      <div className="flex items-center gap-2 mt-0.5">
        <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
        <span className="text-slate-500">Gastos:</span>
        <span className="font-semibold text-slate-700">{fmtCurrencyFull(payload[0]?.payload?.gastos ?? 0)}</span>
      </div>
    </div>
  );
}

const DONUT_COLORS = ['#2563eb', '#f43f5e', '#f59e0b', '#10b981', '#8b5cf6', '#64748b', '#06b6d4', '#ec4899'];

// -------------------- Main component --------------------

const dashPresets: Exclude<PeriodPreset, 'custom'>[] = ['hoje', '7d', 'mes', '12m'];

export function DashboardPage() {
  const { dataReferencia } = useDataReferencia();
  const hojeStr = resolveDataReferencia(dataReferencia);

  const [preset, setPreset] = useState<PeriodPreset>('mes');
  const [customIni, setCustomIni] = useState('');
  const [customFim, setCustomFim] = useState('');

  const range = useMemo(
    () => computeRange(preset, hojeStr, customIni, customFim),
    [preset, hojeStr, customIni, customFim],
  );
  const periodLabel = useMemo(
    () => fmtPeriodLabel(preset, range.ini, range.fim, hojeStr),
    [preset, range, hojeStr],
  );

  // data states
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [kpisLoading, setKpisLoading] = useState(true);
  const [kpisError, setKpisError] = useState<string | null>(null);

  const [serie, setSerie] = useState<SeriePoint[]>([]);
  const [serieLoading, setSerieLoading] = useState(true);
  const [serieError, setSerieError] = useState<string | null>(null);

  const [categorias, setCategorias] = useState<GastoCategoria[]>([]);
  const [catLoading, setCatLoading] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);

  const [topProdutos, setTopProdutos] = useState<TopProduto[]>([]);
  const [topLoading, setTopLoading] = useState(true);
  const [topError, setTopError] = useState<string | null>(null);

  const [estoque, setEstoque] = useState<EstoqueItem[]>([]);
  const [estoqueLoading, setEstoqueLoading] = useState(true);
  const [estoqueError, setEstoqueError] = useState<string | null>(null);

  const [pedidosAndamento, setPedidosAndamento] = useState<PedidoAndamento[]>([]);
  const [pedidosLoading, setPedidosLoading] = useState(true);
  const [pedidosError, setPedidosError] = useState<string | null>(null);

  const fetchKpis = useCallback(async (ini: string, fim: string) => {
    setKpisLoading(true);
    setKpisError(null);
    const { data, error } = await supabase.rpc('dash_kpis', { p_inicio: ini, p_fim: fim });
    if (error) {
      setKpisError(error.message);
    } else {
      setKpis(Array.isArray(data) ? (data[0] as Kpis) ?? null : (data as Kpis) ?? null);
    }
    setKpisLoading(false);
  }, []);

  const fetchSerie = useCallback(async (ini: string, fim: string) => {
    setSerieLoading(true);
    setSerieError(null);
    const { data, error } = await supabase.rpc('dash_serie', { p_inicio: ini, p_fim: fim, p_agrupar: 'auto' });
    if (error) setSerieError(error.message);
    else setSerie((data ?? []) as SeriePoint[]);
    setSerieLoading(false);
  }, []);

  const fetchCategorias = useCallback(async (ini: string, fim: string) => {
    setCatLoading(true);
    setCatError(null);
    const { data, error } = await supabase.rpc('dash_gastos_categoria', { p_inicio: ini, p_fim: fim });
    if (error) setCatError(error.message);
    else setCategorias((data ?? []) as GastoCategoria[]);
    setCatLoading(false);
  }, []);

  const fetchTopProdutos = useCallback(async (ini: string, fim: string) => {
    setTopLoading(true);
    setTopError(null);
    const { data, error } = await supabase.rpc('dash_top_produtos', { p_inicio: ini, p_fim: fim, p_limite: 5 });
    if (error) setTopError(error.message);
    else setTopProdutos((data ?? []) as TopProduto[]);
    setTopLoading(false);
  }, []);

  const fetchEstoque = useCallback(async () => {
    setEstoqueLoading(true);
    setEstoqueError(null);
    const { data, error } = await supabase.from('vw_estoque_atual').select('*').eq('ativo', true).order('dias_cobertura', { ascending: true, nullsFirst: false }).limit(4);
    if (error) setEstoqueError(error.message);
    else setEstoque((data ?? []) as EstoqueItem[]);
    setEstoqueLoading(false);
  }, []);

  const fetchPedidosAndamento = useCallback(async () => {
    setPedidosLoading(true);
    setPedidosError(null);
    const { data, error } = await supabase.from('vw_pedidos_em_andamento').select('*').order('data_pedido', { ascending: true }).limit(5);
    if (error) setPedidosError(error.message);
    else setPedidosAndamento((data ?? []) as PedidoAndamento[]);
    setPedidosLoading(false);
  }, []);

  // period-dependent fetches
  useEffect(() => {
    fetchKpis(range.ini, range.fim);
    fetchSerie(range.ini, range.fim);
    fetchCategorias(range.ini, range.fim);
    fetchTopProdutos(range.ini, range.fim);
  }, [range.ini, range.fim, fetchKpis, fetchSerie, fetchCategorias, fetchTopProdutos]);

  // filter-independent fetches
  useEffect(() => {
    fetchEstoque();
    fetchPedidosAndamento();
  }, [fetchEstoque, fetchPedidosAndamento]);

  // Derived display values
  const receitaProj = kpis ? kpis.receita_projetada - kpis.receita : 0;
  const isHoje = preset === 'hoje';
  const prevLabel = useMemo(() => {
    if (!kpis) return '';
    if (kpis.inicio_anterior && kpis.fim_anterior) {
      return `vs ${fmtDateShort(kpis.inicio_anterior)}–${fmtDateShort(kpis.fim_anterior)}`;
    }
    return '';
  }, [kpis]);

  const situacaoTone: Record<string, 'amber'> = { Baixo: 'amber', Crítico: 'amber', 'Sem estoque': 'amber' };

  const topMax = topProdutos.length > 0 ? Math.max(...topProdutos.map((p) => p.receita)) : 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={periodLabel}
        action={
          <PeriodFilter
            preset={preset}
            presets={dashPresets}
            onPreset={(p) => {
              setPreset(p);
              if (p !== 'custom') {
                const r = computeRange(p, hojeStr);
                setCustomIni(r.ini);
                setCustomFim(r.fim);
              }
            }}
            customIni={customIni}
            customFim={customFim}
            onCustom={(ini, fim) => {
              setCustomIni(ini);
              setCustomFim(fim);
              setPreset('custom');
            }}
            maxDate={hojeStr}
          />
        }
      />

      <p className="text-xs text-slate-400 mb-4">
        Dados de demonstração · referência: {fmtDateLong(hojeStr)}
      </p>

      {/* ---------- KPI cards ---------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Receita"
          value={kpis ? fmtCurrency(kpis.receita) : '—'}
          icon={TrendingUp}
          iconColor="bg-emerald-50 text-emerald-600"
          loading={kpisLoading}
          error={kpisError}
          trend={kpis ? { pct: kpis.var_receita_pct, positiveIsGood: true, suffix: prevLabel } : undefined}
          subtext={receitaProj > 0 ? `+ ${fmtCurrency(receitaProj)} em andamento` : undefined}
        />
        <KpiCard
          label="Gastos"
          value={kpis ? fmtCurrency(kpis.gastos) : '—'}
          icon={Wallet}
          iconColor="bg-rose-50 text-rose-600"
          loading={kpisLoading}
          error={kpisError}
          trend={kpis ? { pct: kpis.var_gastos_pct, positiveIsGood: false, suffix: prevLabel } : undefined}
        />
        <KpiCard
          label="Resultado"
          value={kpis ? fmtCurrency(kpis.lucro) : '—'}
          icon={Wallet}
          iconColor="bg-brand-50 text-brand-600"
          loading={kpisLoading}
          error={kpisError}
          valueClass={kpis && kpis.lucro < 0 ? 'text-rose-600' : 'text-slate-800'}
          subtext={kpis && kpis.margem_projetada_pct !== null ? `Projetado: ${fmtPct(kpis.margem_projetada_pct)} com pedidos em andamento` : undefined}
        />
        <KpiCard
          label="Produção"
          value={kpis ? `${fmtNumber(kpis.producao)} un` : '—'}
          icon={Factory}
          iconColor="bg-amber-50 text-amber-600"
          loading={kpisLoading}
          error={kpisError}
          trend={kpis ? { pct: kpis.var_producao_pct, positiveIsGood: true, suffix: prevLabel } : undefined}
          subtext={kpis && kpis.perda_pct !== null ? `perdas de ${fmtPct(kpis.perda_pct).replace('+', '')}` : undefined}
        />
      </div>

      {/* ---------- Charts row ---------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Line chart - 2/3 */}
        <Card className="lg:col-span-2">
          <CardHeader title="Receita x Gastos" subtitle={periodLabel} />
          <div className="p-4">
            {serieLoading ? (
              <SkeletonBlock className="h-72 w-full" />
            ) : serieError ? (
              <ErrorBox message={serieError} />
            ) : serie.length === 0 ? (
              <EmptyBox message={isHoje ? 'Sem dados para hoje — os dados chegam até ontem.' : 'Nenhum dado no período selecionado.'} />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={serie} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradReceita" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="periodo"
                    tickFormatter={(v: string) => fmtDateShort(v)}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => currencyCompactFmt.format(v)}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickLine={false}
                    axisLine={false}
                    width={70}
                  />
                  <Tooltip content={<SerieTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="receita"
                    stroke="#2563eb"
                    strokeWidth={2}
                    fill="url(#gradReceita)"
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="gastos"
                    stroke="#f43f5e"
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
            {serie.length > 0 && serie.some((s) => s.parcial) && (
              <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                <span className="inline-block w-4 border-t-2 border-dashed border-slate-400" />
                Trecho tracejado = projeção (parcial)
              </p>
            )}
          </div>
        </Card>

        {/* Donut - 1/3 */}
        <Card>
          <CardHeader title="Gastos por categoria" subtitle={periodLabel} />
          <div className="p-4">
            {catLoading ? (
              <SkeletonBlock className="h-72 w-full" />
            ) : catError ? (
              <ErrorBox message={catError} />
            ) : categorias.length === 0 ? (
              <EmptyBox message={isHoje ? 'Sem gastos hoje.' : 'Nenhum gasto no período.'} />
            ) : (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={categorias}
                      dataKey="total"
                      nameKey="categoria"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {categorias.map((_, i) => (
                        <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: unknown, _n: unknown, p: any) => [fmtCurrencyFull(Number(v ?? 0)), p?.payload?.categoria ?? '']}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1.5 mt-2">
                  {categorias.map((c, i) => (
                    <div key={c.categoria} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                        <span className="text-slate-600 truncate">{c.categoria}</span>
                      </div>
                      <span className="text-slate-500 font-medium ml-2 shrink-0">{fmtPct(c.pct)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </Card>
      </div>

      {/* ---------- Lists row ---------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Estoque em atenção */}
        <Card>
          <CardHeader
            title="Estoque em atenção"
            subtitle="Produtos com menor cobertura"
            action={
              kpis && !kpisLoading ? (
                <Badge tone="slate">{fmtNumber(kpis.estoque_total_unidades)} un total</Badge>
              ) : null
            }
          />
          <div className="p-4">
            {estoqueLoading ? (
              <div className="space-y-3">
                {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-12 w-full" />)}
              </div>
            ) : estoqueError ? (
              <ErrorBox message={estoqueError} />
            ) : estoque.length === 0 ? (
              <EmptyBox message="Nenhum produto em atenção." />
            ) : (
              <ul className="space-y-2">
                {estoque.map((e) => (
                  <li key={e.id} className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-700 truncate">{e.nome}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {e.estoque} un · {e.dias_cobertura !== null ? `${e.dias_cobertura} dias` : 'sem histórico'}
                      </p>
                    </div>
                    {situacaoTone[e.situacao] ? (
                      <Badge tone="amber">{e.situacao}</Badge>
                    ) : (
                      <Badge tone="slate">{e.situacao}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        {/* Top produtos */}
        <Card>
          <CardHeader title="Top produtos" subtitle="Por receita no período" />
          <div className="p-4">
            {topLoading ? (
              <div className="space-y-3">
                {[0, 1, 2, 3, 4].map((i) => <SkeletonBlock key={i} className="h-10 w-full" />)}
              </div>
            ) : topError ? (
              <ErrorBox message={topError} />
            ) : topProdutos.length === 0 ? (
              <EmptyBox message={isHoje ? 'Sem vendas hoje.' : 'Nenhuma venda no período.'} />
            ) : (
              <ul className="space-y-3">
                {topProdutos.map((p, i) => (
                  <li key={i}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-slate-700 truncate">{i + 1}. {p.nome}</span>
                      <span className="text-sm font-semibold text-slate-700 ml-2 shrink-0">{fmtCurrency(p.receita)}</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-500 transition-all"
                        style={{ width: `${topMax > 0 ? (p.receita / topMax) * 100 : 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        {/* Pedidos em andamento */}
        <Card>
          <CardHeader
            title="Pedidos em andamento"
            subtitle="Mais antigos primeiro"
            action={
              kpis && !kpisLoading ? (
                <Badge tone="blue">{kpis.pedidos_em_andamento} em andamento</Badge>
              ) : null
            }
          />
          <div className="p-4">
            {pedidosLoading ? (
              <div className="space-y-3">
                {[0, 1, 2, 3, 4].map((i) => <SkeletonBlock key={i} className="h-12 w-full" />)}
              </div>
            ) : pedidosError ? (
              <ErrorBox message={pedidosError} />
            ) : pedidosAndamento.length === 0 ? (
              <EmptyBox message="Nenhum pedido em andamento." />
            ) : (
              <ul className="space-y-2">
                {pedidosAndamento.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-700 truncate">
                        #{p.id} · {p.cliente}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{fmtDateLong(p.data_pedido)}</p>
                    </div>
                    <span className="text-sm font-semibold text-slate-700 ml-2 shrink-0">{fmtCurrency(p.valor_total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
