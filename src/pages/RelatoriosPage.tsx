import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  TrendingUp,
  Factory,
  Boxes,
  Wallet,
  Loader2,
  Calendar,
  ShoppingCart,
  Package,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Users,
  BarChart3,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/Misc';
import { PeriodFilter, periodPresetLabels, type PeriodPreset as SharedPeriodPreset } from '@/components/ui/PeriodFilter';
import { useDataReferencia, resolveDataReferencia } from '@/hooks/useDataReferencia';
import { useDemoData } from '@/lib/demoContext';
import { supabase } from '@/lib/supabase';
import type { Pedido, ItemPedido, Cliente, Produto, Producao, Funcionario, Gasto, EstoqueMovimentacao } from '@/types';

type PeriodPreset = SharedPeriodPreset;

const reportPresets: Exclude<PeriodPreset, 'custom'>[] = ['7d', '30d', 'mes'];

function toLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeRange(preset: Exclude<PeriodPreset, 'custom'>, hojeStr: string): { ini: string; fim: string } | null {
  if (preset === 'mes') {
    const [y, m] = hojeStr.split('-').map(Number);
    return { ini: `${y}-${String(m).padStart(2, '0')}-01`, fim: hojeStr };
  }
  const days = preset === 'hoje' ? 1 : preset === '7d' ? 7 : preset === '30d' ? 30 : 365;
  const d = new Date(hojeStr + 'T00:00:00');
  d.setDate(d.getDate() - (days - 1));
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { ini: `${y}-${mo}-${dd}`, fim: hojeStr };
}

// O Supabase entrega no máximo 1000 linhas por consulta:
// esta função busca página por página até trazer tudo.
async function fetchAllRows<T>(table: string): Promise<T[]> {
  const pageSize = 1000;
  const all: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

const barColors = ['bg-brand-500', 'bg-emerald-500', 'bg-amber-500', 'bg-red-500', 'bg-slate-400', 'bg-sky-500'];

export function RelatoriosPage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const { dataReferencia } = useDataReferencia();
  const hojeStr = resolveDataReferencia(dataReferencia);

  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PeriodPreset>('mes');
  const [customIni, setCustomIni] = useState('');
  const [customFim, setCustomFim] = useState('');

  // raw data
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [itens, setItens] = useState<ItemPedido[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [producao, setProducao] = useState<Producao[]>([]);
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<EstoqueMovimentacao[]>([]);

    const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ped, ite, cli, pro, prd, fun, gas, mov] = await Promise.all([
        fetchAllRows<Pedido>('pedidos'),
        fetchAllRows<ItemPedido>('itens_pedido'),
        fetchAllRows<Cliente>('clientes'),
        fetchAllRows<Produto>('produtos'),
        fetchAllRows<Producao>('producao'),
        fetchAllRows<Funcionario>('funcionarios'),
        fetchAllRows<Gasto>('gastos'),
        fetchAllRows<EstoqueMovimentacao>('estoque_movimentacoes'),
      ]);
      setPedidos(ped);
      setItens(ite);
      setClientes(cli);
      setProdutos(pro);
      setProducao(prd);
      setFuncionarios(fun);
      setGastos(gas);
      setMovimentacoes(mov);
    } catch (err) {
      console.error('Erro ao carregar os relatórios:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (demo) {
      setPedidos(demoStore.pedidos);
      setItens(demoStore.itensPedido);
      setClientes(demoStore.clientes);
      setProdutos(demoStore.produtos);
      setProducao(demoStore.producao);
      setFuncionarios(demoStore.funcionarios);
      setGastos(demoStore.gastos);
      setMovimentacoes(demoStore.movimentacoes);
      setLoading(false);
      return;
    }
    fetchAll();
  }, [demo, fetchAll, demoStore.pedidos, demoStore.itensPedido, demoStore.clientes, demoStore.produtos, demoStore.producao, demoStore.funcionarios, demoStore.gastos, demoStore.movimentacoes]);

  const range = useMemo(() => {
    if (period === 'custom') {
      if (!customIni || !customFim) return null;
      return { ini: customIni, fim: customFim };
    }
    return computeRange(period, hojeStr);
  }, [period, customIni, customFim, hojeStr]);

  const periodoInvalido = range !== null && range.ini > range.fim;

  const startDate = range?.ini ?? null;
  const endDate = range?.fim ?? null;

  const inPeriod = useCallback(
    (dateStr: string) => {
      if (startDate && dateStr < startDate) return false;
      if (endDate && dateStr > endDate) return false;
      return true;
    },
    [startDate, endDate],
  );

  // ---- Maps ----
  const produtoMap = useMemo(() => {
    const m = new Map<number, Produto>();
    produtos.forEach((p) => m.set(p.id, p));
    return m;
  }, [produtos]);

  const clienteMap = useMemo(() => {
    const m = new Map<number, Cliente>();
    clientes.forEach((c) => m.set(c.id, c));
    return m;
  }, [clientes]);

  const funcMap = useMemo(() => {
    const m = new Map<number, Funcionario>();
    funcionarios.forEach((f) => m.set(f.id, f));
    return m;
  }, [funcionarios]);

  // ---- VENDAS ----
  const vendasData = useMemo(() => {
    const pedidosConcluidos = pedidos.filter((p) => p.status === 'Concluído' && inPeriod(p.data_pedido));
    const pedidoIds = new Set(pedidosConcluidos.map((p) => p.id));
    const itensVenda = itens.filter((i) => pedidoIds.has(i.pedido_id));

    const faturamento = itensVenda.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.valor_unitario), 0);
    const qtdTotal = itensVenda.reduce((acc, i) => acc + Number(i.quantidade), 0);

    // produtos mais vendidos
    const prodMap: Record<string, number> = {};
    itensVenda.forEach((i) => {
      const nome = produtoMap.get(i.produto_id)?.nome ?? 'Produto removido';
      prodMap[nome] = (prodMap[nome] ?? 0) + Number(i.quantidade);
    });
    const produtosMaisVendidos = Object.entries(prodMap)
      .map(([nome, quantidade]) => ({ nome, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 8);

    // clientes que mais compram (por faturamento)
    const cliMap: Record<string, number> = {};
    pedidosConcluidos.forEach((p) => {
      const cli = clienteMap.get(p.cliente_id);
      const nome = cli?.nome ?? 'Cliente removido';
      const itensDoPedido = itensVenda.filter((i) => i.pedido_id === p.id);
      const val = itensDoPedido.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.valor_unitario), 0);
      cliMap[nome] = (cliMap[nome] ?? 0) + val;
    });
    const clientesTop = Object.entries(cliMap)
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 8);

    return { faturamento, qtdTotal, pedidosCount: pedidosConcluidos.length, produtosMaisVendidos, clientesTop };
  }, [pedidos, itens, produtoMap, clienteMap, inPeriod]);

  // ---- PRODUÇÃO ----
  const producaoData = useMemo(() => {
    const producaoPeriod = producao.filter((p) => inPeriod(p.data_producao));
    const qtdTotal = producaoPeriod.reduce((acc, p) => acc + Number(p.quantidade), 0);

    // por produto
    const prodMap: Record<string, number> = {};
    producaoPeriod.forEach((p) => {
      const nome = produtoMap.get(p.produto_id)?.nome ?? 'Produto removido';
      prodMap[nome] = (prodMap[nome] ?? 0) + Number(p.quantidade);
    });
    const porProduto = Object.entries(prodMap)
      .map(([nome, quantidade]) => ({ nome, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade);

    // por funcionário
    const funcProdMap: Record<string, number> = {};
    producaoPeriod.forEach((p) => {
      const nome = funcMap.get(p.funcionario_id)?.nome ?? 'Funcionário removido';
      funcProdMap[nome] = (funcProdMap[nome] ?? 0) + Number(p.quantidade);
    });
    const porFuncionario = Object.entries(funcProdMap)
      .map(([nome, quantidade]) => ({ nome, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade);

    // evolução (agrupar por dia/semana dependendo do período)
    const evolucaoMap: Record<string, number> = {};
    producaoPeriod.forEach((p) => {
      const key = p.data_producao;
      evolucaoMap[key] = (evolucaoMap[key] ?? 0) + Number(p.quantidade);
    });
    const evolucao = Object.entries(evolucaoMap)
      .map(([data, quantidade]) => ({ data, quantidade }))
      .sort((a, b) => a.data.localeCompare(b.data))
      .slice(-20);

    return { qtdTotal, porProduto, porFuncionario, evolucao };
  }, [producao, produtoMap, funcMap, inPeriod]);

  // ---- ESTOQUE ----
  const estoqueData = useMemo(() => {
    // estoque atual por produto (todas as movimentacoes, sem filtro de periodo)
    const estoqueAtual: { nome: string; categoria: string; atual: number }[] = [];
    const entradasPeriod: Record<string, number> = {};
    const saidasVendasPeriod: Record<string, number> = {};
    const perdasPeriod: Record<string, number> = {};
    const perdasPorMotivo: Record<string, number> = {};

    let totalEntradas = 0;
    let totalSaidasVendas = 0;
    let totalPerdas = 0;

    produtos.forEach((p) => {
      const movs = movimentacoes.filter((m) => m.produto_id === p.id);
      const ent = movs.filter((m) => m.tipo === 'entrada').reduce((s, m) => s + m.quantidade, 0);
      const sai = movs.filter((m) => m.tipo === 'saida').reduce((s, m) => s + m.quantidade, 0);
      const aj = movs.filter((m) => m.tipo === 'ajuste').reduce((s, m) => s + m.quantidade, 0);
      const atual = ent - sai + aj;
      estoqueAtual.push({ nome: p.nome, categoria: p.categoria, atual });

      // movimentações no período
      const movsPeriod = movs.filter((m) => inPeriod(m.data_movimentacao));
      movsPeriod.forEach((m) => {
        if (m.tipo === 'entrada') {
          entradasPeriod[p.nome] = (entradasPeriod[p.nome] ?? 0) + m.quantidade;
          totalEntradas += m.quantidade;
        } else if (m.tipo === 'saida') {
          // diferenciar venda vs perda pelo motivo
          if (m.motivo && m.motivo.toLowerCase().startsWith('perda')) {
            perdasPeriod[p.nome] = (perdasPeriod[p.nome] ?? 0) + m.quantidade;
            totalPerdas += m.quantidade;
            const motivoLimpo = m.motivo.replace(/^Perda:\s*/i, '');
            perdasPorMotivo[motivoLimpo] = (perdasPorMotivo[motivoLimpo] ?? 0) + m.quantidade;
          } else {
            saidasVendasPeriod[p.nome] = (saidasVendasPeriod[p.nome] ?? 0) + m.quantidade;
            totalSaidasVendas += m.quantidade;
          }
        }
      });
    });

    const produtosAbaixoMinimo = estoqueAtual
      .filter((e) => e.atual <= 5)
      .sort((a, b) => a.atual - b.atual);

    const entradasLista = Object.entries(entradasPeriod)
      .map(([nome, qtd]) => ({ nome, qtd }))
      .filter((e) => e.qtd > 0)
      .sort((a, b) => b.qtd - a.qtd);

    const saidasVendasLista = Object.entries(saidasVendasPeriod)
      .map(([nome, qtd]) => ({ nome, qtd }))
      .filter((e) => e.qtd > 0)
      .sort((a, b) => b.qtd - a.qtd);

    const perdasLista = Object.entries(perdasPeriod)
      .map(([nome, qtd]) => ({ nome, qtd }))
      .filter((e) => e.qtd > 0)
      .sort((a, b) => b.qtd - a.qtd);

    const perdasPorMotivoLista = Object.entries(perdasPorMotivo)
      .map(([motivo, qtd]) => ({ motivo, qtd }))
      .sort((a, b) => b.qtd - a.qtd);

    return {
      estoqueAtual,
      produtosAbaixoMinimo,
      entradasLista,
      saidasVendasLista,
      perdasLista,
      perdasPorMotivoLista,
      totalEntradas,
      totalSaidasVendas,
      totalPerdas,
    };
  }, [produtos, movimentacoes, inPeriod]);

  // ---- GASTOS ----
  const gastosData = useMemo(() => {
    const gastosPeriod = gastos.filter((g) => inPeriod(g.data_gasto));
    const total = gastosPeriod.reduce((acc, g) => acc + Number(g.valor), 0);

    const catMap: Record<string, number> = {};
    gastosPeriod.forEach((g) => {
      catMap[g.categoria] = (catMap[g.categoria] ?? 0) + Number(g.valor);
    });
    const porCategoria = Object.entries(catMap)
      .map(([categoria, valor]) => ({ categoria, valor }))
      .sort((a, b) => b.valor - a.valor);

    // evolução por dia
    const evMap: Record<string, number> = {};
    gastosPeriod.forEach((g) => {
      evMap[g.data_gasto] = (evMap[g.data_gasto] ?? 0) + Number(g.valor);
    });
    const evolucao = Object.entries(evMap)
      .map(([data, valor]) => ({ data, valor }))
      .sort((a, b) => a.data.localeCompare(b.data))
      .slice(-20);

    return { total, porCategoria, evolucao };
  }, [gastos, inPeriod]);

  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtDate = (d: string) => {
    const parts = d.split('-');
    return `${parts[2]}/${parts[1]}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="animate-spin text-brand-500" size={32} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Relatórios" subtitle="Análises e indicadores da fábrica" />

      {/* Filtros de período */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Calendar size={16} className="text-slate-400" />
            <span className="font-medium">Período:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {reportPresets.map((key) => (
              <Button
                key={key}
                variant={period === key ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setPeriod(key)}
              >
                {periodPresetLabels[key]}
              </Button>
            ))}
            <Button
              variant={period === 'custom' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setPeriod('custom')}
            >
              Personalizado
            </Button>
          </div>
          {period === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customIni}
                max={customFim || hojeStr}
                onChange={(e) => setCustomIni(e.target.value)}
                className="px-2 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
              />
              <span className="text-slate-400 text-sm">até</span>
              <input
                type="date"
                value={customFim}
                min={customIni}
                max={hojeStr}
                onChange={(e) => setCustomFim(e.target.value)}
                className="px-2 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
              />
            </div>
          )}
        </div>
        {periodoInvalido && (
          <p className="mt-3 text-sm text-rose-600">A data inicial é posterior à data final. Ajuste o período para ver os dados.</p>
        )}
      </Card>

      {periodoInvalido ? (
        <Card className="p-10">
          <p className="text-sm text-slate-400 text-center">Sem dados no período selecionado.</p>
        </Card>
      ) : (
      <>
      {/* ============ VENDAS ============ */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
            <TrendingUp size={18} />
          </div>
          <h2 className="text-lg font-bold text-slate-800">Vendas</h2>
          <Badge tone="green">Concluídos</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600"><Wallet size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Faturamento total</p>
                <p className="text-xl font-bold text-slate-800">{fmtCurrency(vendasData.faturamento)}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-brand-50 text-brand-600"><ShoppingCart size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Quantidade vendida</p>
                <p className="text-xl font-bold text-slate-800">{vendasData.qtdTotal.toLocaleString('pt-BR')} un</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600"><Package size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Pedidos concluídos</p>
                <p className="text-xl font-bold text-slate-800">{vendasData.pedidosCount}</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader title="Produtos mais vendidos" subtitle="Por quantidade" />
            <div className="p-6 space-y-4">
              {vendasData.produtosMaisVendidos.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Nenhuma venda no período.</p>
              ) : (
                vendasData.produtosMaisVendidos.map((p, i) => (
                  <ProgressBar
                    key={i}
                    value={p.quantidade}
                    max={vendasData.produtosMaisVendidos[0].quantidade}
                    label={`${i + 1}. ${p.nome}`}
                    rightLabel={`${p.quantidade} un`}
                    color={i < 2 ? 'bg-emerald-500' : 'bg-slate-300'}
                  />
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Clientes que mais compram" subtitle="Por faturamento" />
            <div className="p-6 space-y-4">
              {vendasData.clientesTop.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Nenhuma venda no período.</p>
              ) : (
                vendasData.clientesTop.map((c, i) => (
                  <ProgressBar
                    key={i}
                    value={c.valor}
                    max={vendasData.clientesTop[0].valor}
                    label={`${i + 1}. ${c.nome}`}
                    rightLabel={fmtCurrency(c.valor)}
                    color={i < 2 ? 'bg-brand-500' : 'bg-slate-300'}
                  />
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ============ PRODUÇÃO ============ */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
            <Factory size={18} />
          </div>
          <h2 className="text-lg font-bold text-slate-800">Produção</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-brand-50 text-brand-600"><Factory size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Quantidade produzida</p>
                <p className="text-xl font-bold text-slate-800">{producaoData.qtdTotal.toLocaleString('pt-BR')} un</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600"><Package size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Produtos distintos</p>
                <p className="text-xl font-bold text-slate-800">{producaoData.porProduto.length}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600"><Users size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Funcionários ativos na produção</p>
                <p className="text-xl font-bold text-slate-800">{producaoData.porFuncionario.length}</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader title="Produção por produto" subtitle="Quantidade produzida" />
            <div className="p-6 space-y-4">
              {producaoData.porProduto.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Nenhuma produção no período.</p>
              ) : (
                producaoData.porProduto.map((p, i) => (
                  <ProgressBar
                    key={i}
                    value={p.quantidade}
                    max={producaoData.porProduto[0].quantidade}
                    label={`${i + 1}. ${p.nome}`}
                    rightLabel={`${p.quantidade} un`}
                    color={i < 2 ? 'bg-brand-500' : 'bg-slate-300'}
                  />
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Produção por funcionário" subtitle="Quantidade produzida" />
            <div className="p-6 space-y-4">
              {producaoData.porFuncionario.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Nenhuma produção no período.</p>
              ) : (
                producaoData.porFuncionario.map((f, i) => (
                  <ProgressBar
                    key={i}
                    value={f.quantidade}
                    max={producaoData.porFuncionario[0].quantidade}
                    label={`${i + 1}. ${f.nome}`}
                    rightLabel={`${f.quantidade} un`}
                    color={i < 2 ? 'bg-amber-500' : 'bg-slate-300'}
                  />
                ))
              )}
            </div>
          </Card>
        </div>

        {producaoData.evolucao.length > 1 && (
          <Card className="mt-4">
            <CardHeader title="Evolução da produção" subtitle="Quantidade produzida por data" />
            <div className="p-6">
              <div className="flex items-end justify-between gap-2 px-2" style={{ height: 200 }}>
                {producaoData.evolucao.map((e, i) => {
                  const max = Math.max(...producaoData.evolucao.map((x) => x.quantidade));
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                      <div className="relative w-full flex items-end justify-center" style={{ height: 160 }}>
                        <div
                          className="w-full max-w-[36px] rounded-t-md bg-brand-500 transition-all duration-300 group-hover:opacity-80"
                          style={{ height: `${max > 0 ? (e.quantidade / max) * 100 : 0}%` }}
                        >
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-7 left-1/2 -translate-x-1/2 text-xs font-medium text-slate-600 whitespace-nowrap bg-slate-100 px-2 py-0.5 rounded">
                            {e.quantidade} un
                          </div>
                        </div>
                      </div>
                      <span className="text-xs text-slate-500 font-medium">{fmtDate(e.data)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* ============ ESTOQUE ============ */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
            <Boxes size={18} />
          </div>
          <h2 className="text-lg font-bold text-slate-800">Estoque</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600"><ArrowDownCircle size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Entradas no período</p>
                <p className="text-xl font-bold text-slate-800">{estoqueData.totalEntradas.toLocaleString('pt-BR')} un</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-600"><ArrowUpCircle size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Saídas por vendas</p>
                <p className="text-xl font-bold text-slate-800">{estoqueData.totalSaidasVendas.toLocaleString('pt-BR')} un</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-red-50 text-red-500"><AlertTriangle size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Perdas no período</p>
                <p className="text-xl font-bold text-slate-800">{estoqueData.totalPerdas.toLocaleString('pt-BR')} un</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Alerta produtos abaixo do mínimo */}
        {estoqueData.produtosAbaixoMinimo.length > 0 && (
          <Card className="mb-4 border-amber-200">
            <CardHeader
              title="Produtos abaixo do estoque mínimo"
              subtitle="Produtos com 5 ou menos unidades"
              action={<Badge tone="amber">{estoqueData.produtosAbaixoMinimo.length} produto(s)</Badge>}
            />
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Produto</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Categoria</th>
                    <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Estoque atual</th>
                  </tr>
                </thead>
                <tbody>
                  {estoqueData.produtosAbaixoMinimo.map((p, i) => (
                    <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-3.5 text-sm font-medium text-slate-700">{p.nome}</td>
                      <td className="px-6 py-3.5"><Badge tone="slate">{p.categoria}</Badge></td>
                      <td className="px-6 py-3.5 text-sm text-right">
                        <span className={p.atual <= 0 ? 'text-rose-500 font-bold' : 'text-amber-500 font-bold'}>
                          {p.atual}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader title="Estoque atual por produto" subtitle="Saldo de todas as movimentações" />
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Produto</th>
                    <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Estoque</th>
                  </tr>
                </thead>
                <tbody>
                  {estoqueData.estoqueAtual.length === 0 ? (
                    <tr><td colSpan={2} className="text-center py-8 text-sm text-slate-400">Nenhum produto cadastrado.</td></tr>
                  ) : (
                    estoqueData.estoqueAtual.map((p, i) => (
                      <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-3 text-sm font-medium text-slate-700">{p.nome}</td>
                        <td className="px-6 py-3 text-sm text-right font-bold">
                          <span className={p.atual <= 0 ? 'text-rose-500' : p.atual <= 5 ? 'text-amber-500' : 'text-slate-800'}>
                            {p.atual}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader title="Entradas no período" subtitle="Movimentações de entrada" />
              <div className="p-6 space-y-3">
                {estoqueData.entradasLista.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-2">Nenhuma entrada no período.</p>
                ) : (
                  estoqueData.entradasLista.map((e, i) => (
                    <ProgressBar key={i} value={e.qtd} max={estoqueData.entradasLista[0].qtd} label={e.nome} rightLabel={`${e.qtd} un`} color="bg-emerald-500" />
                  ))
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="Saídas por vendas" subtitle="Saídas não relacionadas a perdas" />
              <div className="p-6 space-y-3">
                {estoqueData.saidasVendasLista.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-2">Nenhuma saída por venda no período.</p>
                ) : (
                  estoqueData.saidasVendasLista.map((s, i) => (
                    <ProgressBar key={i} value={s.qtd} max={estoqueData.saidasVendasLista[0].qtd} label={s.nome} rightLabel={`${s.qtd} un`} color="bg-rose-500" />
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>

        {/* Perdas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
          <Card>
            <CardHeader title="Perdas por produto" subtitle="Quantidade perdida no período" />
            <div className="p-6 space-y-3">
              {estoqueData.perdasLista.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-2">Nenhuma perda registrada no período.</p>
              ) : (
                estoqueData.perdasLista.map((p, i) => (
                  <ProgressBar key={i} value={p.qtd} max={estoqueData.perdasLista[0].qtd} label={p.nome} rightLabel={`${p.qtd} un`} color="bg-red-500" />
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Perdas por motivo" subtitle="Agrupado por motivo da perda" />
            <div className="p-6 space-y-3">
              {estoqueData.perdasPorMotivoLista.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-2">Nenhuma perda registrada no período.</p>
              ) : (
                estoqueData.perdasPorMotivoLista.map((m, i) => (
                  <ProgressBar key={i} value={m.qtd} max={estoqueData.perdasPorMotivoLista[0].qtd} label={m.motivo} rightLabel={`${m.qtd} un`} color={barColors[i % barColors.length]} />
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ============ GASTOS ============ */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-red-50 text-red-500">
            <Wallet size={18} />
          </div>
          <h2 className="text-lg font-bold text-slate-800">Gastos</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-red-50 text-red-500"><Wallet size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Total gasto no período</p>
                <p className="text-xl font-bold text-slate-800">{fmtCurrency(gastosData.total)}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600"><BarChart3 size={20} /></div>
              <div>
                <p className="text-sm text-slate-500">Categorias</p>
                <p className="text-xl font-bold text-slate-800">{gastosData.porCategoria.length}</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader title="Gastos por categoria" subtitle="Distribuição das despesas" />
            <div className="p-6 space-y-3">
              {gastosData.porCategoria.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Nenhum gasto no período.</p>
              ) : (
                gastosData.porCategoria.map((g, i) => {
                  const pct = gastosData.total > 0 ? (g.valor / gastosData.total) * 100 : 0;
                  return (
                    <div key={g.categoria}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-slate-600">{g.categoria}</span>
                        <span className="text-sm font-medium text-slate-700">{fmtCurrency(g.valor)}</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColors[i % barColors.length]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Evolução dos gastos" subtitle="Gasto por data no período" />
            <div className="p-6">
              {gastosData.evolucao.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Nenhum gasto no período.</p>
              ) : gastosData.evolucao.length > 1 ? (
                <div className="flex items-end justify-between gap-2 px-2" style={{ height: 200 }}>
                  {gastosData.evolucao.map((e, i) => {
                    const max = Math.max(...gastosData.evolucao.map((x) => x.valor));
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                        <div className="relative w-full flex items-end justify-center" style={{ height: 160 }}>
                          <div
                            className="w-full max-w-[36px] rounded-t-md bg-red-500 transition-all duration-300 group-hover:opacity-80"
                            style={{ height: `${max > 0 ? (e.valor / max) * 100 : 0}%` }}
                          >
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-7 left-1/2 -translate-x-1/2 text-xs font-medium text-slate-600 whitespace-nowrap bg-slate-100 px-2 py-0.5 rounded">
                              {fmtCurrency(e.valor)}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs text-slate-500 font-medium">{fmtDate(e.data)}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-slate-800">{fmtCurrency(gastosData.evolucao[0].valor)}</p>
                    <p className="text-sm text-slate-500 mt-1">Em {fmtDate(gastosData.evolucao[0].data)}</p>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
      )}
    </div>
  );
}
