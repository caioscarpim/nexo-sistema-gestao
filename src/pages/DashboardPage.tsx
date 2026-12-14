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
import { useDemoData } from '@/lib/demoContext';
import type { Cliente, Pedido, ItemPedido, Producao, Gasto, EstoqueMovimentacao, Produto } from '@/types';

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

// -------------------- Demo-mode computations (in-memory) --------------------

interface DemoDatasets {
  clientes: Cliente[];
  produtos: Produto[];
  pedidos: Pedido[];
  itensPedido: ItemPedido[];
  producao: Producao[];
  gastos: Gasto[];
  movimentacoes: EstoqueMovimentacao[];
}

function pctVar(atual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return ((atual - anterior) / anterior) * 100;
}

function estoqueProduto(movs: EstoqueMovimentacao[], produtoId: number): number {
  const doProduto = movs.filter((m) => m.produto_id === produtoId);
  const ent = doProduto.filter((m) => m.tipo === 'entrada').reduce((s, m) => s + m.quantidade, 0);
  const sai = doProduto.filter((m) => m.tipo === 'saida').reduce((s, m) => s + m.quantidade, 0);
  const aj = doProduto.filter((m) => m.tipo === 'ajuste').reduce((s, m) => s + m.quantidade, 0);
  return ent - sai + aj;
}

function receitaPedidos(pedidos: Pedido[], itens: ItemPedido[], filtro: (p: Pedido) => boolean): number {
  let sum = 0;
  for (const p of pedidos) {
    if (p.status !== 'Concluído' || !filtro(p)) continue;
    for (const i of itens) if (i.pedido_id === p.id) sum += Number(i.quantidade) * Number(i.valor_unitario);
  }
  return sum;
}

function computeDemoKpis(d: DemoDatasets, ini: string, fim: string): Kpis {
  const inPeriod = (s: string) => s >= ini && s <= fim;
  const iniD = parseYmd(ini);
  const fimD = parseYmd(fim);
  const lenDays = Math.round((fimD.getTime() - iniD.getTime()) / 86400000) + 1;
  const fimPrevD = new Date(iniD);
  fimPrevD.setDate(fimPrevD.getDate() - 1);
  const iniPrevD = new Date(fimPrevD);
  iniPrevD.setDate(iniPrevD.getDate() - (lenDays - 1));
  const iniPrev = ymd(iniPrevD);
  const fimPrev = ymd(fimPrevD);
  const inPrev = (s: string) => s >= iniPrev && s <= fimPrev;

  const receita = receitaPedidos(d.pedidos, d.itensPedido, (p) => inPeriod(p.data_pedido));
  const receitaAnterior = receitaPedidos(d.pedidos, d.itensPedido, (p) => inPrev(p.data_pedido));
  const gastos = d.gastos.filter((g) => inPeriod(g.data_gasto)).reduce((a, g) => a + Number(g.valor), 0);
  const gastosAnterior = d.gastos.filter((g) => inPrev(g.data_gasto)).reduce((a, g) => a + Number(g.valor), 0);
  const producao = d.producao.filter((p) => inPeriod(p.data_producao)).reduce((a, p) => a + Number(p.quantidade), 0);
  const producaoAnterior = d.producao.filter((p) => inPrev(p.data_producao)).reduce((a, p) => a + Number(p.quantidade), 0);
  const perdas = d.movimentacoes
    .filter((m) => m.tipo === 'saida' && (m.motivo ?? '').toLowerCase().startsWith('perda') && inPeriod(m.data_movimentacao))
    .reduce((a, m) => a + m.quantidade, 0);

  const emAndamento = d.pedidos.filter((p) => p.status === 'Pendente' || p.status === 'Em produção');
  let receitaEmAndamento = 0;
  for (const p of emAndamento) {
    if (!inPeriod(p.data_pedido)) continue;
    for (const i of d.itensPedido) if (i.pedido_id === p.id) receitaEmAndamento += Number(i.quantidade) * Number(i.valor_unitario);
  }

  const estoqueTotal = d.produtos.reduce((a, p) => a + estoqueProduto(d.movimentacoes, p.id), 0);
  const receitaProjetada = receita + receitaEmAndamento;

  return {
    receita,
    var_receita_pct: pctVar(receita, receitaAnterior),
    inicio_anterior: iniPrev,
    fim_anterior: fimPrev,
    receita_projetada: receitaProjetada,
    gastos,
    var_gastos_pct: pctVar(gastos, gastosAnterior),
    lucro: receita - gastos,
    margem_projetada_pct: receitaProjetada > 0 ? ((receitaProjetada - gastos) / receitaProjetada) * 100 : null,
    producao,
    var_producao_pct: pctVar(producao, producaoAnterior),
    perda_pct: producao > 0 ? (perdas / producao) * 100 : null,
    estoque_total_unidades: estoqueTotal,
    pedidos_em_andamento: emAndamento.length,
  };
}

function computeDemoSerie(d: DemoDatasets, ini: string, fim: string): SeriePoint[] {
  const inPeriod = (s: string) => s >= ini && s <= fim;
  const dias = Math.round((parseYmd(fim).getTime() - parseYmd(ini).getTime()) / 86400000) + 1;
  const porMes = dias > 62;
  const keyOf = (s: string) => (porMes ? `${s.slice(0, 7)}-01` : s);
  const map = new Map<string, { receita: number; gastos: number }>();
  for (const p of d.pedidos) {
    if (p.status !== 'Concluído' || !inPeriod(p.data_pedido)) continue;
    const k = keyOf(p.data_pedido);
    const cur = map.get(k) ?? { receita: 0, gastos: 0 };
    for (const i of d.itensPedido) if (i.pedido_id === p.id) cur.receita += Number(i.quantidade) * Number(i.valor_unitario);
    map.set(k, cur);
  }
  for (const g of d.gastos) {
    if (!inPeriod(g.data_gasto)) continue;
    const k = keyOf(g.data_gasto);
    const cur = map.get(k) ?? { receita: 0, gastos: 0 };
    cur.gastos += Number(g.valor);
    map.set(k, cur);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([periodo, v]) => ({ periodo, receita: v.receita, gastos: v.gastos, parcial: false }));
}

function computeDemoCategorias(d: DemoDatasets, ini: string, fim: string): GastoCategoria[] {
  const inPeriod = (s: string) => s >= ini && s <= fim;
  const period = d.gastos.filter((g) => inPeriod(g.data_gasto));
  const total = period.reduce((a, g) => a + Number(g.valor), 0);
  const map = new Map<string, number>();
  period.forEach((g) => map.set(g.categoria, (map.get(g.categoria) ?? 0) + Number(g.valor)));
  return [...map.entries()]
    .map(([categoria, v]) => ({ categoria, total: v, pct: total > 0 ? (v / total) * 100 : 0 }))
    .sort((a, b) => b.total - a.total);
}

function computeDemoTop(d: DemoDatasets, ini: string, fim: string): TopProduto[] {
  const inPeriod = (s: string) => s >= ini && s <= fim;
  const nomePorId = new Map(d.produtos.map((p) => [p.id, p.nome]));
  const map = new Map<string, number>();
  for (const p of d.pedidos) {
    if (p.status !== 'Concluído' || !inPeriod(p.data_pedido)) continue;
    for (const i of d.itensPedido) {
      if (i.pedido_id !== p.id) continue;
      const nome = nomePorId.get(i.produto_id) ?? 'Produto removido';
      map.set(nome, (map.get(nome) ?? 0) + Number(i.quantidade) * Number(i.valor_unitario));
    }
  }
  return [...map.entries()]
    .map(([nome, receita]) => ({ nome, receita }))
    .sort((a, b) => b.receita - a.receita)
    .slice(0, 5);
}

function computeDemoEstoque(d: DemoDatasets, hojeStr: string): EstoqueItem[] {
  const inicio30 = ymd(new Date(parseYmd(hojeStr).getTime() - 29 * 86400000));
  const itens: EstoqueItem[] = d.produtos
    .filter((p) => p.ativo)
    .map((p) => {
      const estoque = estoqueProduto(d.movimentacoes, p.id);
      const saidas30 = d.movimentacoes
        .filter((m) => m.produto_id === p.id && m.tipo === 'saida' && m.data_movimentacao >= inicio30 && m.data_movimentacao <= hojeStr)
        .reduce((a, m) => a + m.quantidade, 0);
      const mediaDia = saidas30 / 30;
      const dias_cobertura = mediaDia > 0 ? Math.floor(estoque / mediaDia) : null;
      const situacao =
        estoque <= 0 ? 'Sem estoque' : dias_cobertura !== null && dias_cobertura < 7 ? 'Crítico' : dias_cobertura !== null && dias_cobertura < 15 ? 'Baixo' : 'Ok';
      return { id: p.id, nome: p.nome, estoque, dias_cobertura, situacao, ativo: p.ativo };
    });
  return itens
    .sort((a, b) => {
      if (a.dias_cobertura === null && b.dias_cobertura === null) return a.estoque - b.estoque;
      if (a.dias_cobertura === null) return 1;
      if (b.dias_cobertura === null) return -1;
      return a.dias_cobertura - b.dias_cobertura;
    })
    .slice(0, 4);
}

function computeDemoPedidosAndamento(d: DemoDatasets): PedidoAndamento[] {
  const nomePorId = new Map(d.clientes.map((c) => [c.id, c.nome]));
  return d.pedidos
    .filter((p) => p.status === 'Pendente' || p.status === 'Em produção')
    .map((p) => ({
      id: p.id,
      cliente: nomePorId.get(p.cliente_id) ?? 'Cliente não encontrado',
      data_pedido: p.data_pedido,
      valor_total: d.itensPedido
        .filter((i) => i.pedido_id === p.id)
        .reduce((a, i) => a + Number(i.quantidade) * Number(i.valor_unitario), 0),
    }))
    .sort((a, b) => a.data_pedido.localeCompare(b.data_pedido))
    .slice(0, 5);
}

// -------------------- Main component --------------------

const dashPresets: Exclude<PeriodPreset, 'custom'>[] = ['hoje', '7d', 'mes', '12m'];

export function DashboardPage() {
  const { dataReferencia } = useDataReferencia();
  const hojeStr = resolveDataReferencia(dataReferencia);
  const demoStore = useDemoData();
  const demo = demoStore.demo;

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
    if (demo) {
      setKpisLoading(false);
      setSerieLoading(false);
      setCatLoading(false);
      setTopLoading(false);
      return;
    }
    fetchKpis(range.ini, range.fim);
    fetchSerie(range.ini, range.fim);
    fetchCategorias(range.ini, range.fim);
    fetchTopProdutos(range.ini, range.fim);
  }, [demo, range.ini, range.fim, fetchKpis, fetchSerie, fetchCategorias, fetchTopProdutos]);

  // filter-independent fetches
  useEffect(() => {
    if (demo) {
      setEstoqueLoading(false);
      setPedidosLoading(false);
      return;
    }
    fetchEstoque();
    fetchPedidosAndamento();
  }, [demo, fetchEstoque, fetchPedidosAndamento]);

  // Demo mode: everything is computed from the in-memory shared state
  const demoDatasets: DemoDatasets = useMemo(
    () => ({
      clientes: demoStore.clientes,
      produtos: demoStore.produtos,
      pedidos: demoStore.pedidos,
      itensPedido: demoStore.itensPedido,
      producao: demoStore.producao,
      gastos: demoStore.gastos,
      movimentacoes: demoStore.movimentacoes,
    }),
    [demoStore.clientes, demoStore.produtos, demoStore.pedidos, demoStore.itensPedido, demoStore.producao, demoStore.gastos, demoStore.movimentacoes],
  );

  const demoKpis = useMemo(() => (demo ? computeDemoKpis(demoDatasets, range.ini, range.fim) : null), [demo, demoDatasets, range.ini, range.fim]);
  const demoSerie = useMemo(() => (demo ? computeDemoSerie(demoDatasets, range.ini, range.fim) : []), [demo, demoDatasets, range.ini, range.fim]);
  const demoCategorias = useMemo(() => (demo ? computeDemoCategorias(demoDatasets, range.ini, range.fim) : []), [demo, demoDatasets, range.ini, range.fim]);
  const demoTop = useMemo(() => (demo ? computeDemoTop(demoDatasets, range.ini, range.fim) : []), [demo, demoDatasets, range.ini, range.fim]);
  const demoEstoque = useMemo(() => (demo ? computeDemoEstoque(demoDatasets, hojeStr) : []), [demo, demoDatasets, hojeStr]);
  const demoPedidosAndamento = useMemo(() => (demo ? computeDemoPedidosAndamento(demoDatasets) : []), [demo, demoDatasets]);

  const activeKpis = demo ? demoKpis : kpis;
  const activeSerie = demo ? demoSerie : serie;
  const activeCategorias = demo ? demoCategorias : categorias;
  const activeTop = demo ? demoTop : topProdutos;
  const activeEstoque = demo ? demoEstoque : estoque;
  const activePedidosAndamento = demo ? demoPedidosAndamento : pedidosAndamento;

  // Derived display values
  const receitaProj = activeKpis ? activeKpis.receita_projetada - activeKpis.receita : 0;
  const isHoje = preset === 'hoje';
  const prevLabel = useMemo(() => {
    if (!activeKpis) return '';
    if (activeKpis.inicio_anterior && activeKpis.fim_anterior) {
      return `vs ${fmtDateShort(activeKpis.inicio_anterior)}–${fmtDateShort(activeKpis.fim_anterior)}`;
    }
    return '';
  }, [activeKpis]);

  const situacaoTone: Record<string, 'amber'> = { Baixo: 'amber', Crítico: 'amber', 'Sem estoque': 'amber' };

  const topMax = activeTop.length > 0 ? Math.max(...activeTop.map((p) => p.receita)) : 0;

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
          value={activeKpis ? fmtCurrency(activeKpis.receita) : '—'}
          icon={TrendingUp}
          iconColor="bg-emerald-50 text-emerald-600"
          loading={kpisLoading}
          error={kpisError}
          trend={activeKpis ? { pct: activeKpis.var_receita_pct, positiveIsGood: true, suffix: prevLabel } : undefined}
          subtext={receitaProj > 0 ? `+ ${fmtCurrency(receitaProj)} em andamento` : undefined}
        />
        <KpiCard
          label="Gastos"
          value={activeKpis ? fmtCurrency(activeKpis.gastos) : '—'}
          icon={Wallet}
          iconColor="bg-rose-50 text-rose-600"
          loading={kpisLoading}
          error={kpisError}
          trend={activeKpis ? { pct: activeKpis.var_gastos_pct, positiveIsGood: false, suffix: prevLabel } : undefined}
        />
        <KpiCard
          label="Resultado"
          value={activeKpis ? fmtCurrency(activeKpis.lucro) : '—'}
          icon={Wallet}
          iconColor="bg-brand-50 text-brand-600"
          loading={kpisLoading}
          error={kpisError}
          valueClass={activeKpis && activeKpis.lucro < 0 ? 'text-rose-600' : 'text-slate-800'}
          subtext={activeKpis && activeKpis.margem_projetada_pct !== null ? `Projetado: ${fmtPct(activeKpis.margem_projetada_pct)} com pedidos em andamento` : undefined}
        />
        <KpiCard
          label="Produção"
          value={activeKpis ? `${fmtNumber(activeKpis.producao)} un` : '—'}
          icon={Factory}
          iconColor="bg-amber-50 text-amber-600"
          loading={kpisLoading}
          error={kpisError}
          trend={activeKpis ? { pct: activeKpis.var_producao_pct, positiveIsGood: true, suffix: prevLabel } : undefined}
          subtext={activeKpis && activeKpis.perda_pct !== null ? `perdas de ${fmtPct(activeKpis.perda_pct).replace('+', '')}` : undefined}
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
            ) : activeSerie.length === 0 ? (
              <EmptyBox message={isHoje ? 'Sem dados para hoje — os dados chegam até ontem.' : 'Nenhum dado no período selecionado.'} />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={activeSerie} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
            {activeSerie.length > 0 && activeSerie.some((s) => s.parcial) && (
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
            ) : activeCategorias.length === 0 ? (
              <EmptyBox message={isHoje ? 'Sem gastos hoje.' : 'Nenhum gasto no período.'} />
            ) : (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={activeCategorias}
                      dataKey="total"
                      nameKey="categoria"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {activeCategorias.map((_, i) => (
                        <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: unknown, _n: unknown, p: any) => [fmtCurrencyFull(Number(v ?? 0)), p?.payload?.categoria ?? '']}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1.5 mt-2">
                  {activeCategorias.map((c, i) => (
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
              activeKpis && !kpisLoading ? (
                <Badge tone="slate">{fmtNumber(activeKpis.estoque_total_unidades)} un total</Badge>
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
            ) : activeEstoque.length === 0 ? (
              <EmptyBox message="Nenhum produto em atenção." />
            ) : (
              <ul className="space-y-2">
                {activeEstoque.map((e) => (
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
            ) : activeTop.length === 0 ? (
              <EmptyBox message={isHoje ? 'Sem vendas hoje.' : 'Nenhuma venda no período.'} />
            ) : (
              <ul className="space-y-3">
                {activeTop.map((p, i) => (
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
              activeKpis && !kpisLoading ? (
                <Badge tone="blue">{activeKpis.pedidos_em_andamento} em andamento</Badge>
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
            ) : activePedidosAndamento.length === 0 ? (
              <EmptyBox message="Nenhum pedido em andamento." />
            ) : (
              <ul className="space-y-2">
                {activePedidosAndamento.map((p) => (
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
