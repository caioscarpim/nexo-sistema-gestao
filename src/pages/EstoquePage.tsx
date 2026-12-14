import { useState, useEffect } from 'react';
import { Boxes, Package, Layers, Loader2, ArrowDownCircle, ArrowUpCircle, Sliders, AlertTriangle, Pencil, Filter, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { FormField, inputClass } from '@/components/ui/Table';
import { supabase } from '@/lib/supabase';
import { useDemoData } from '@/lib/demoContext';
import { isFutureDate } from '@/lib/validators';
import type { Produto, EstoqueMovimentacao } from '@/types';

type MovimentoComProduto = EstoqueMovimentacao & { produto_nome?: string };

const motivosPerda = [
  'Produto estragado',
  'Produto vencido',
  'Embalagem rasgada',
  'Produto danificado',
  'Erro de produção',
  'Outro',
];

const todayStr = () => new Date().toISOString().slice(0, 10);

// O Supabase entrega no máximo 1000 linhas por consulta:
// esta função busca página por página até trazer tudo.
async function fetchAllMovimentacoes(): Promise<EstoqueMovimentacao[]> {
  const pageSize = 1000;
  const all: EstoqueMovimentacao[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from('estoque_movimentacoes')
      .select('*')
      .order('data_movimentacao', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const rows = (data ?? []) as EstoqueMovimentacao[];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

export function EstoquePage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<MovimentoComProduto[]>([]);
  const [loading, setLoading] = useState(true);
  const [perdaOpen, setPerdaOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [perdaError, setPerdaError] = useState<string | null>(null);
  const [editingPerdaId, setEditingPerdaId] = useState<number | null>(null);
  const [perdaForm, setPerdaForm] = useState({
    produto_id: 0,
    quantidade: 0,
    motivo: motivosPerda[0],
    data: todayStr(),
    observacao: '',
  });

  // Filters
  const [filterProduto, setFilterProduto] = useState('');
  const [filterTipo, setFilterTipo] = useState('');
  const [filterMotivo, setFilterMotivo] = useState('');
  const [filterDataIni, setFilterDataIni] = useState('');
  const [filterDataFim, setFilterDataFim] = useState('');

  async function fetchData() {
    if (demo) {
      setProdutos(demoStore.produtos);
      const nomeMap = new Map(demoStore.produtos.map((p) => [p.id, p.nome]));
      setMovimentacoes(
        demoStore.movimentacoes.map((m) => ({ ...m, produto_nome: nomeMap.get(m.produto_id) ?? 'Produto removido' })),
      );
      setLoading(false);
      return;
    }
    try {
      const [{ data: prodData, error: prodError }, movData] = await Promise.all([
        supabase.from('produtos').select('*').order('nome'),
        fetchAllMovimentacoes(),
      ]);

      if (prodError) console.error('Erro ao buscar produtos:', prodError.message);

      const produtosList = prodData ?? [];
      setProdutos(produtosList);

      const nomeMap = new Map<number, string>();
      produtosList.forEach((p: Produto) => nomeMap.set(p.id, p.nome));

      const movsWithNames = movData.map((m: EstoqueMovimentacao) => ({
        ...m,
        produto_nome: nomeMap.get(m.produto_id) ?? 'Produto removido',
      }));
      setMovimentacoes(movsWithNames);
    } catch (err) {
      console.error('Erro ao buscar movimentações:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, [demo, demoStore.produtos, demoStore.movimentacoes]);

  const estoquePorProduto = produtos.map((p) => {
    const movs = movimentacoes.filter((m) => m.produto_id === p.id);
    const entradas = movs.filter((m) => m.tipo === 'entrada').reduce((s, m) => s + m.quantidade, 0);
    const saidas = movs.filter((m) => m.tipo === 'saida').reduce((s, m) => s + m.quantidade, 0);
    const ajustes = movs.filter((m) => m.tipo === 'ajuste').reduce((s, m) => s + m.quantidade, 0);
    const atual = entradas - saidas + ajustes;
    return { produto: p, atual, entradas, saidas, ajustes, totalMovs: movs.length };
  });

  const totalItens = estoquePorProduto.reduce((s, e) => s + e.atual, 0);
  const produtosComEstoque = estoquePorProduto.filter((e) => e.atual > 0).length;

  const tipoConfig: Record<string, { label: string; tone: 'emerald' | 'rose' | 'amber'; icon: typeof ArrowDownCircle }> = {
    entrada: { label: 'Entrada', tone: 'emerald', icon: ArrowDownCircle },
    saida: { label: 'Saída', tone: 'rose', icon: ArrowUpCircle },
    ajuste: { label: 'Ajuste', tone: 'amber', icon: Sliders },
  };

  // Filtered movimentacoes
  const filteredMovs = movimentacoes.filter((m) => {
    if (filterProduto && m.produto_id !== Number(filterProduto)) return false;
    if (filterTipo && m.tipo !== filterTipo) return false;
    if (filterMotivo && !(m.motivo ?? '').toLowerCase().includes(filterMotivo.toLowerCase())) return false;
    if (filterDataIni && m.data_movimentacao < filterDataIni) return false;
    if (filterDataFim && m.data_movimentacao > filterDataFim) return false;
    return true;
  });

  const hasFilters = filterProduto || filterTipo || filterMotivo || filterDataIni || filterDataFim;

  const clearFilters = () => {
    setFilterProduto('');
    setFilterTipo('');
    setFilterMotivo('');
    setFilterDataIni('');
    setFilterDataFim('');
  };

  const openPerda = () => {
    setEditingPerdaId(null);
    setPerdaError(null);
    setPerdaForm({
      produto_id: produtos.filter((p) => p.ativo)[0]?.id ?? 0,
      quantidade: 0,
      motivo: motivosPerda[0],
      data: todayStr(),
      observacao: '',
    });
    setPerdaOpen(true);
  };

  const openEditPerda = (m: MovimentoComProduto) => {
    const motivoLimpo = m.motivo?.replace(/^Perda:\s*/i, '') ?? '';
    const motivoMatch = motivosPerda.find((mp) => mp === motivoLimpo) ?? 'Outro';
    setEditingPerdaId(m.id);
    setPerdaError(null);
    setPerdaForm({
      produto_id: m.produto_id,
      quantidade: m.quantidade,
      motivo: motivoMatch,
      data: m.data_movimentacao,
      observacao: m.observacao ?? '',
    });
    setPerdaOpen(true);
  };

  const handlePerda = async () => {
    setSaving(true);
    setPerdaError(null);

    if (isFutureDate(perdaForm.data)) {
      setPerdaError('A data da perda não pode ser no futuro.');
      setSaving(false);
      return;
    }

    const produto = estoquePorProduto.find((e) => e.produto.id === perdaForm.produto_id);
    if (!produto) {
      setPerdaError('Selecione um produto.');
      setSaving(false);
      return;
    }
    if (perdaForm.quantidade <= 0) {
      setPerdaError('A quantidade deve ser maior que zero.');
      setSaving(false);
      return;
    }

    if (editingPerdaId !== null) {
      // Editing: calculate available stock considering the old record will be replaced
      const oldMov = movimentacoes.find((m) => m.id === editingPerdaId);
      const oldQty = oldMov?.quantidade ?? 0;
      const availableWithOldRemoved = produto.atual + oldQty;
      if (perdaForm.quantidade > availableWithOldRemoved) {
        setPerdaError(`Quantidade maior que o estoque disponível (${availableWithOldRemoved} unidades).`);
        setSaving(false);
        return;
      }

      if (demo) {
        demoStore.updateMovimentacao(editingPerdaId, {
          produto_id: perdaForm.produto_id,
          quantidade: perdaForm.quantidade,
          motivo: `Perda: ${perdaForm.motivo}`,
          data_movimentacao: perdaForm.data,
          observacao: perdaForm.observacao || null,
        });
        setSaving(false);
        setPerdaOpen(false);
        setEditingPerdaId(null);
        return;
      }

      const { error } = await supabase
        .from('estoque_movimentacoes')
        .update({
          produto_id: perdaForm.produto_id,
          quantidade: perdaForm.quantidade,
          motivo: `Perda: ${perdaForm.motivo}`,
          data_movimentacao: perdaForm.data,
          observacao: perdaForm.observacao || null,
        })
        .eq('id', editingPerdaId);

      if (error) {
        const msg = error.message.toLowerCase();
        if (/estoque|insuficiente|stock/i.test(msg)) {
          setPerdaError('A quantidade excede o estoque disponível. A operação foi bloqueada pelo banco de dados.');
        } else {
          setPerdaError('Erro ao editar perda. Tente novamente.');
        }
        setSaving(false);
        return;
      }
    } else {
      if (perdaForm.quantidade > produto.atual) {
        setPerdaError(`Quantidade maior que o estoque disponível (${produto.atual} unidades).`);
        setSaving(false);
        return;
      }

      if (demo) {
        demoStore.addMovimentacao({
          produto_id: perdaForm.produto_id,
          tipo: 'saida',
          quantidade: perdaForm.quantidade,
          motivo: `Perda: ${perdaForm.motivo}`,
          data_movimentacao: perdaForm.data,
          observacao: perdaForm.observacao || null,
        });
        setSaving(false);
        setPerdaOpen(false);
        setEditingPerdaId(null);
        return;
      }

      const { error } = await supabase.from('estoque_movimentacoes').insert({
        produto_id: perdaForm.produto_id,
        tipo: 'saida',
        quantidade: perdaForm.quantidade,
        motivo: `Perda: ${perdaForm.motivo}`,
        data_movimentacao: perdaForm.data,
        observacao: perdaForm.observacao || null,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (/estoque|insuficiente|stock/i.test(msg)) {
          setPerdaError('A quantidade excede o estoque disponível. A operação foi bloqueada pelo banco de dados.');
        } else {
          setPerdaError('Erro ao registrar perda. Tente novamente.');
        }
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setPerdaOpen(false);
    setEditingPerdaId(null);
    fetchData();
  };

  return (
    <div>
      <PageHeader
        title="Estoque"
        subtitle="Controle de produtos acabados e matérias-primas"
        action={<Button icon={<AlertTriangle size={16} />} onClick={openPerda}>Registrar perda</Button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-brand-50 text-brand-600"><Package size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Produtos cadastrados</p>
              <p className="text-xl font-bold text-slate-800">{produtos.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600"><Layers size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Itens em estoque</p>
              <p className="text-xl font-bold text-slate-800">{produtosComEstoque}</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600"><Boxes size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Total de unidades</p>
              <p className="text-xl font-bold text-slate-800">{totalItens}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Estoque Atual por Produto" subtitle="Calculado a partir das movimentações: entradas − saídas + ajustes" />
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : produtos.length === 0 ? (
          <div className="text-center py-12 text-sm text-slate-400">Nenhum produto cadastrado.</div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Produto</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Categoria</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Entradas</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Saídas</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Ajustes</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Estoque Atual</th>
                </tr>
              </thead>
              <tbody>
                {estoquePorProduto.map(({ produto: p, atual, entradas, saidas, ajustes }) => (
                  <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-3.5 text-sm font-medium text-slate-700">{p.nome}</td>
                    <td className="px-6 py-3.5"><Badge tone="slate">{p.categoria}</Badge></td>
                    <td className="px-6 py-3.5 text-sm text-right text-emerald-600 font-medium">{entradas}</td>
                    <td className="px-6 py-3.5 text-sm text-right text-rose-600 font-medium">{saidas}</td>
                    <td className="px-6 py-3.5 text-sm text-right text-amber-600 font-medium">{ajustes}</td>
                    <td className="px-6 py-3.5 text-sm text-right font-bold text-slate-800">
                      <span className={atual <= 0 ? 'text-rose-500' : atual <= 5 ? 'text-amber-500' : 'text-slate-800'}>
                        {atual}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Histórico de Movimentações" subtitle="Registro de entradas, saídas e ajustes" />

        {/* Filters */}
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2 mb-3">
            <Filter size={16} className="text-slate-400" />
            <span className="text-sm font-medium text-slate-600">Filtros</span>
            {hasFilters && (
              <button onClick={clearFilters} className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-500 transition-colors">
                <X size={14} /> Limpar filtros
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select className={inputClass} value={filterProduto} onChange={(e) => setFilterProduto(e.target.value)}>
              <option value="">Todos os produtos</option>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
            <select className={inputClass} value={filterTipo} onChange={(e) => setFilterTipo(e.target.value)}>
              <option value="">Todos os tipos</option>
              <option value="entrada">Entrada</option>
              <option value="saida">Saída</option>
              <option value="ajuste">Ajuste</option>
            </select>
            <input
              className={inputClass}
              value={filterMotivo}
              onChange={(e) => setFilterMotivo(e.target.value)}
              placeholder="Motivo..."
            />
            <input
              type="date"
              className={inputClass}
              value={filterDataIni}
              onChange={(e) => setFilterDataIni(e.target.value)}
              max={todayStr()}
            />
            <input
              type="date"
              className={inputClass}
              value={filterDataFim}
              onChange={(e) => setFilterDataFim(e.target.value)}
              max={todayStr()}
            />
          </div>
          <div className="flex gap-2 mt-2 text-xs text-slate-400">
            <span>Data inicial</span>
            <span className="ml-auto">Data final</span>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : filteredMovs.length === 0 ? (
          <div className="text-center py-12 text-sm text-slate-400">
            {hasFilters ? 'Nenhuma movimentação encontrada com os filtros aplicados.' : 'Nenhuma movimentação registrada.'}
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Data</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Produto</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Tipo</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Quantidade</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Motivo</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Observação</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredMovs.slice(0, 300).map((m) => {
                  const cfg = tipoConfig[m.tipo] ?? tipoConfig.ajuste;
                  const Icon = cfg.icon;
                  const isPerda = (m.motivo ?? '').toLowerCase().startsWith('perda');
                  return (
                    <tr key={m.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-3.5 text-sm text-slate-600">
                        {m.data_movimentacao.split('-').reverse().join('/')}
                      </td>
                      <td className="px-6 py-3.5 text-sm font-medium text-slate-700">{m.produto_nome}</td>
                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center gap-1.5">
                          <Icon size={14} className={
                            m.tipo === 'entrada' ? 'text-emerald-500' :
                            m.tipo === 'saida' ? 'text-rose-500' : 'text-amber-500'
                          } />
                          <Badge tone={cfg.tone}>{cfg.label}</Badge>
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-sm text-right font-semibold text-slate-700">{m.quantidade}</td>
                      <td className="px-6 py-3.5 text-sm text-slate-600">{m.motivo}</td>
                      <td className="px-6 py-3.5 text-sm text-slate-500">{m.observacao ?? '—'}</td>
                      <td className="px-6 py-3.5 text-right">
                        {isPerda && (
                          <button
                            onClick={() => openEditPerda(m)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                            title="Editar perda"
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={perdaOpen}
        onClose={() => { setPerdaOpen(false); setEditingPerdaId(null); }}
        title={editingPerdaId !== null ? 'Editar Perda' : 'Registrar Perda'}
        subtitle={editingPerdaId !== null ? 'Altere os dados da perda' : 'Registre uma perda de estoque'}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setPerdaOpen(false); setEditingPerdaId(null); }}>Cancelar</Button>
            <Button onClick={handlePerda} disabled={!perdaForm.produto_id || perdaForm.quantidade <= 0 || saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              {editingPerdaId !== null ? 'Salvar alterações' : 'Registrar perda'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {perdaError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200">
              <AlertTriangle size={18} className="text-rose-500 mt-0.5 shrink-0" />
              <p className="text-sm text-rose-700">{perdaError}</p>
            </div>
          )}
          <FormField label="Produto">
            <select
              className={inputClass}
              value={perdaForm.produto_id}
              onChange={(e) => setPerdaForm({ ...perdaForm, produto_id: Number(e.target.value) })}
              disabled={editingPerdaId !== null}
            >
              <option value={0}>Selecione um produto...</option>
              {estoquePorProduto.filter((e) => e.produto.ativo || e.produto.id === perdaForm.produto_id).map(({ produto: p, atual }) => (
                <option key={p.id} value={p.id} disabled={atual <= 0 && p.id !== perdaForm.produto_id}>
                  {p.nome} (estoque: {atual})
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Motivo da perda">
            <select className={inputClass} value={perdaForm.motivo} onChange={(e) => setPerdaForm({ ...perdaForm, motivo: e.target.value })}>
              {motivosPerda.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Quantidade perdida">
              <input type="number" min={1} className={inputClass} value={perdaForm.quantidade || ''} onChange={(e) => setPerdaForm({ ...perdaForm, quantidade: Number(e.target.value) })} placeholder="0" />
            </FormField>
            <FormField label="Data">
              <input type="date" className={inputClass} value={perdaForm.data} max={todayStr()} onChange={(e) => setPerdaForm({ ...perdaForm, data: e.target.value })} />
            </FormField>
          </div>
          <FormField label="Observação">
            <input className={inputClass} value={perdaForm.observacao} onChange={(e) => setPerdaForm({ ...perdaForm, observacao: e.target.value })} placeholder="Detalhes da perda (opcional)" />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
