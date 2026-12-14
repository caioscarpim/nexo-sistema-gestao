import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Table, SearchInput, FormField, inputClass } from '@/components/ui/Table';
import { ActionButtons } from '@/components/ui/Misc';
import { supabase } from '@/lib/supabase';
import { useDemoData } from '@/lib/demoContext';
import { isFutureDate } from '@/lib/validators';
import type { Pedido, ItemPedido, Cliente, Produto } from '@/types';

const statusTone: Record<string, 'blue' | 'green' | 'amber' | 'red' | 'slate'> = {
  'Pendente': 'amber',
  'Em produção': 'blue',
  'Concluído': 'green',
  'Cancelado': 'slate',
};

interface PedidoResumoRow {
  id: number;
  cliente_id: number;
  cliente: string;
  data_pedido: string;
  status: string;
  observacao: string | null;
  qtd_itens: number;
  qtd_total: number;
  valor_total: number;
  produtos: string;
}

interface FormItem {
  produto_id: number;
  quantidade: number;
  valor_unitario: number;
}

export function PedidosPage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const [pedidos, setPedidos] = useState<PedidoResumoRow[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PedidoResumoRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<PedidoResumoRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [form, setForm] = useState({
    cliente_id: 0,
    data_pedido: new Date().toISOString().slice(0, 10),
    status: 'Pendente',
    observacao: '',
    itens: [] as FormItem[],
  });
  const [novoItem, setNovoItem] = useState({ produto_id: 0, quantidade: 1 });

  const fetchPedidos = useCallback(async () => {
    if (demo) {
      const cliMap = new Map(demoStore.clientes.map((c) => [c.id, c.nome]));
      const rows: PedidoResumoRow[] = demoStore.pedidos.map((p) => {
        const itens = demoStore.itensPedido.filter((i) => i.pedido_id === p.id);
        const valorTotal = itens.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.valor_unitario), 0);
        const qtdTotal = itens.reduce((acc, i) => acc + Number(i.quantidade), 0);
        const nomes = [...new Set(itens.map((i) => demoStore.produtos.find((pr) => pr.id === i.produto_id)?.nome ?? `Produto #${i.produto_id}`))];
        return {
          id: p.id,
          cliente_id: p.cliente_id,
          cliente: cliMap.get(p.cliente_id) ?? 'Cliente não encontrado',
          data_pedido: p.data_pedido,
          status: p.status,
          observacao: p.observacao,
          qtd_itens: itens.length,
          qtd_total: qtdTotal,
          valor_total: valorTotal,
          produtos: nomes.join(', '),
        };
      });
      setPedidos(rows.sort((a, b) => b.id - a.id));
      setLoading(false);
      return;
    }
    setLoading(true);
    setListError(null);
    const { data, error } = await supabase
      .from('vw_pedidos_resumo')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      setListError(error.message);
      setPedidos([]);
      setLoading(false);
      return;
    }

    setPedidos((data ?? []) as PedidoResumoRow[]);
    setLoading(false);
  }, [demo, demoStore.clientes, demoStore.pedidos, demoStore.itensPedido, demoStore.produtos]);

  const fetchAux = useCallback(async () => {
    if (demo) {
      setClientes(demoStore.clientes);
      setProdutos(demoStore.produtos.filter((p) => p.ativo));
      return;
    }
    const { data: cliData } = await supabase.from('clientes').select('*').order('nome');
    const { data: prodData } = await supabase.from('produtos').select('*').eq('ativo', true).order('nome');
    setClientes(cliData ?? []);
    setProdutos(prodData ?? []);
  }, [demo, demoStore.clientes, demoStore.produtos]);

  useEffect(() => {
    fetchPedidos();
    fetchAux();
  }, [fetchPedidos, fetchAux]);

  const filtered = pedidos.filter((p) => p.cliente?.toLowerCase().includes(search.toLowerCase()));

  const totalForm = form.itens.reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);

  const openNew = () => {
    setEditing(null);
    setStockError(null);
    setForm({ cliente_id: 0, data_pedido: new Date().toISOString().slice(0, 10), status: 'Pendente', observacao: '', itens: [] });
    setNovoItem({ produto_id: produtos[0]?.id ?? 0, quantidade: 1 });
    setModalOpen(true);
  };

  const openEdit = async (p: PedidoResumoRow) => {
    if (demo) {
      const itens = demoStore.itensPedido.filter((i) => i.pedido_id === p.id);
      setEditing(p);
      setStockError(null);
      setForm({
        cliente_id: p.cliente_id,
        data_pedido: p.data_pedido,
        status: p.status,
        observacao: p.observacao ?? '',
        itens: itens.map((i) => ({ produto_id: i.produto_id, quantidade: Number(i.quantidade), valor_unitario: Number(i.valor_unitario) })),
      });
      setNovoItem({ produto_id: produtos[0]?.id ?? 0, quantidade: 1 });
      setModalOpen(true);
      return;
    }
    const { data: itens } = await supabase.from('itens_pedido').select('*').eq('pedido_id', p.id);
    setEditing(p);
    setStockError(null);
    setForm({
      cliente_id: p.cliente_id,
      data_pedido: p.data_pedido,
      status: p.status,
      observacao: p.observacao ?? '',
      itens: (itens ?? []).map((i: ItemPedido) => ({ produto_id: i.produto_id, quantidade: Number(i.quantidade), valor_unitario: Number(i.valor_unitario) })),
    });
    setNovoItem({ produto_id: produtos[0]?.id ?? 0, quantidade: 1 });
    setModalOpen(true);
  };

  const addItem = () => {
    const prod = produtos.find((p) => p.id === novoItem.produto_id);
    if (!prod) return;
    setForm({
      ...form,
      itens: [...form.itens, { produto_id: prod.id, quantidade: novoItem.quantidade, valor_unitario: Number(prod.valor_preco) }],
    });
  };

  const removeItem = (idx: number) => {
    setForm({ ...form, itens: form.itens.filter((_, i) => i !== idx) });
  };

  const parseStockError = (errorMsg: string): string => {
    const produtoMatch = errorMsg.match(/produto[:\s]+([^,()]+)/i);
    const dispMatch = errorMsg.match(/dispon[ií]vel[:\s]*(\d+)/i);
    const solMatch = errorMsg.match(/solicitad[oa][:\s]*(\d+)/i);
    const produtoNome = produtoMatch ? produtoMatch[1].trim() : null;
    const disponivel = dispMatch ? dispMatch[1] : null;
    const solicitado = solMatch ? solMatch[1] : null;

    if (produtoNome && disponivel && solicitado) {
      return `Estoque insuficiente para "${produtoNome}". Disponível: ${disponivel} | Solicitado: ${solicitado}`;
    }
    if (produtoNome) {
      return `Estoque insuficiente para "${produtoNome}". Verifique o estoque disponível.`;
    }
    return 'Estoque insuficiente para concluir este pedido. Verifique o estoque dos produtos solicitados.';
  };

  const handleSave = async () => {
    if (isFutureDate(form.data_pedido)) {
      setDateError('A data do pedido não pode ser no futuro.');
      return;
    }
    setDateError(null);
    setSaving(true);
    setStockError(null);

    if (demo) {
      if (editing) {
        demoStore.updatePedido(editing.id, {
          cliente_id: form.cliente_id,
          data_pedido: form.data_pedido,
          status: form.status,
          observacao: form.observacao,
        });
        demoStore.removeItensPedido(editing.id);
        demoStore.addItensPedido(editing.id, form.itens);
      } else {
        const newId = demoStore.addPedido({
          cliente_id: form.cliente_id,
          data_pedido: form.data_pedido,
          status: form.status,
          observacao: form.observacao,
        });
        demoStore.addItensPedido(newId, form.itens);
      }
      setSaving(false);
      setModalOpen(false);
      return;
    }

    if (editing) {
      const { error } = await supabase
        .from('pedidos')
        .update({ cliente_id: form.cliente_id, data_pedido: form.data_pedido, status: form.status, observacao: form.observacao })
        .eq('id', editing.id);
      if (error) {
        if (form.status === 'Concluído' && /estoque|insuficiente|stock/i.test(error.message)) {
          setStockError(parseStockError(error.message));
          setSaving(false);
          return;
        }
        console.error('Erro ao atualizar pedido:', error.message);
        setSaving(false);
        return;
      }
      await supabase.from('itens_pedido').delete().eq('pedido_id', editing.id);
      if (form.itens.length > 0) {
        const { error: itensError } = await supabase.from('itens_pedido').insert(form.itens.map((i) => ({ pedido_id: editing.id, ...i })));
        if (itensError && form.status === 'Concluído' && /estoque|insuficiente|stock/i.test(itensError.message)) {
          setStockError(parseStockError(itensError.message));
          setSaving(false);
          return;
        }
      }
    } else {
      const { data: newPed, error } = await supabase
        .from('pedidos')
        .insert({ cliente_id: form.cliente_id, data_pedido: form.data_pedido, status: form.status, observacao: form.observacao })
        .select();
      if (error) {
        if (form.status === 'Concluído' && /estoque|insuficiente|stock/i.test(error.message)) {
          setStockError(parseStockError(error.message));
          setSaving(false);
          return;
        }
        console.error('Erro ao inserir pedido:', error.message);
        setSaving(false);
        return;
      }
      if (newPed && newPed[0] && form.itens.length > 0) {
        const newId = (newPed[0] as Pedido).id;
        const { error: itensError } = await supabase.from('itens_pedido').insert(form.itens.map((i) => ({ pedido_id: newId, ...i })));
        if (itensError && form.status === 'Concluído' && /estoque|insuficiente|stock/i.test(itensError.message)) {
          setStockError(parseStockError(itensError.message));
          setSaving(false);
          return;
        }
      }
    }
    setSaving(false);
    setModalOpen(false);
    fetchPedidos();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    if (demo) {
      demoStore.removePedido(deleting.id);
      setDeleteLoading(false);
      setDeleting(null);
      return;
    }
    await supabase.from('itens_pedido').delete().eq('pedido_id', deleting.id);
    await supabase.from('pedidos').delete().eq('id', deleting.id);
    setDeleteLoading(false);
    setDeleting(null);
    fetchPedidos();
  };

  return (
    <div>
      <PageHeader
        title="Pedidos"
        subtitle="Gerencie os pedidos dos clientes"
        action={<Button icon={<Plus size={16} />} onClick={openNew}>Novo pedido</Button>}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
          <SearchInput value={search} onChange={setSearch} placeholder="Buscar por cliente..." />
          <div className="flex gap-2">
            <Badge tone="amber">{pedidos.filter((p) => p.status === 'Pendente').length} pendentes</Badge>
            <Badge tone="blue">{pedidos.filter((p) => p.status === 'Em produção').length} em produção</Badge>
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : listError ? (
          <div className="flex items-start gap-2.5 m-6 p-3 rounded-lg bg-rose-50 border border-rose-200">
            <AlertCircle size={18} className="text-rose-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-rose-700">Erro ao carregar os pedidos:</p>
              <p className="text-sm text-rose-600 mt-0.5 break-words">{listError}</p>
            </div>
          </div>
        ) : (
          <Table<PedidoResumoRow & { id: string }>
            columns={[
              { header: 'Cliente', render: (p) => <span className="font-medium text-slate-700">{p.cliente}</span> },
              { header: 'Data', render: (p) => new Date(p.data_pedido + 'T00:00:00').toLocaleDateString('pt-BR') },
              {
                header: 'Produtos',
                render: (p) => {
                  const nome = p.produtos ?? '';
                  const curto = nome.length > 40 ? `${nome.slice(0, 40)}...` : nome;
                  return <span title={nome} className="cursor-default">{curto || '—'}</span>;
                },
              },
              { header: 'Quantidade', render: (p) => Number(p.qtd_total).toLocaleString('pt-BR') },
              { header: 'Status', render: (p) => <Badge tone={statusTone[p.status] ?? 'slate'}>{p.status}</Badge> },
              { header: 'Valor', render: (p) => <span className="font-semibold text-slate-700">{Number(p.valor_total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span> },
              { header: 'Ações', render: (p) => <ActionButtons onEdit={() => openEdit(p)} onDelete={() => setDeleting(p)} /> },
            ]}
            data={filtered as unknown as (PedidoResumoRow & { id: string })[]}
            emptyMessage="Nenhum pedido encontrado."
          />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar pedido' : 'Novo pedido'}
        subtitle="Registre um pedido"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.cliente_id || form.itens.length === 0 || saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              {editing ? 'Salvar alterações' : 'Registrar'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {dateError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200">
              <AlertCircle size={18} className="text-rose-500 mt-0.5 shrink-0" />
              <p className="text-sm text-rose-700">{dateError}</p>
            </div>
          )}
          {stockError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200">
              <AlertCircle size={18} className="text-rose-500 mt-0.5 shrink-0" />
              <p className="text-sm text-rose-700">{stockError}</p>
            </div>
          )}
          <FormField label="Cliente">
            <select className={inputClass} value={form.cliente_id} onChange={(e) => setForm({ ...form, cliente_id: Number(e.target.value) })}>
              <option value={0}>Selecione um cliente...</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Data">
              <input type="date" className={inputClass} value={form.data_pedido} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, data_pedido: e.target.value })} />
            </FormField>
            <FormField label="Status">
              <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="Pendente">Pendente</option>
                <option value="Em produção">Em produção</option>
                <option value="Concluído">Concluído</option>
                <option value="Cancelado">Cancelado</option>
              </select>
            </FormField>
          </div>
          <FormField label="Observação">
            <input className={inputClass} value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} placeholder="Observações do pedido" />
          </FormField>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Adicionar produto</label>
            <div className="flex gap-2">
              <select
                className={inputClass}
                value={novoItem.produto_id}
                onChange={(e) => setNovoItem({ ...novoItem, produto_id: Number(e.target.value) })}
              >
                {produtos.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome} — R$ {Number(p.valor_preco).toFixed(2).replace('.', ',')}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                className={`${inputClass} w-24`}
                value={novoItem.quantidade}
                onChange={(e) => setNovoItem({ ...novoItem, quantidade: Number(e.target.value) })}
              />
              <Button variant="secondary" onClick={addItem} icon={<Plus size={16} />}>Add</Button>
            </div>
          </div>

          {form.itens.length > 0 && (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">Itens do pedido</label>
              {form.itens.map((item, i) => {
                const prod = produtos.find((p) => p.id === item.produto_id);
                return (
                  <div key={i} className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div>
                      <p className="text-sm font-medium text-slate-700">{prod?.nome ?? `Produto #${item.produto_id}`}</p>
                      <p className="text-xs text-slate-500">{item.quantidade}x R$ {item.valor_unitario.toFixed(2).replace('.', ',')}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-slate-700">R$ {(item.quantidade * item.valor_unitario).toFixed(2).replace('.', ',')}</span>
                      <button onClick={() => removeItem(i)} className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
              <div className="flex items-center justify-between px-3 pt-2">
                <span className="text-sm font-medium text-slate-600">Total</span>
                <span className="text-base font-bold text-slate-800">R$ {totalForm.toFixed(2).replace('.', ',')}</span>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Excluir pedido"
        subtitle="Confirme a exclusão do registro"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleteLoading} icon={deleteLoading ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              Excluir
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Tem certeza que deseja excluir este registro? Essa ação não pode ser desfeita.
        </p>
      </Modal>
    </div>
  );
}
