import { useState, useEffect, useCallback } from 'react';
import { PackagePlus, Loader2, Power, AlertCircle, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Table, SearchInput, FormField, inputClass } from '@/components/ui/Table';
import { ActionButtons } from '@/components/ui/Misc';
import { supabase } from '@/lib/supabase';
import { useDemoData } from '@/lib/demoContext';
import { sanitizePeso, isValidPeso } from '@/lib/validators';
import type { Produto } from '@/types';

const emptyForm = { nome: '', categoria: '', peso: '', unidade_de_medida: 'g', valor_preco: 0 };

export function ProdutosPage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const [data, setData] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Produto | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Produto | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchProdutos = useCallback(async () => {
    if (demo) {
      setData(demoStore.produtos);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: result, error } = await supabase
      .from('produtos')
      .select('*')
      .order('id', { ascending: false });
    if (error) {
      console.error('Erro ao buscar produtos:', error.message);
    } else {
      setData(result ?? []);
    }
    setLoading(false);
  }, [demo, demoStore.produtos]);

  useEffect(() => {
    fetchProdutos();
  }, [fetchProdutos]);

  const filtered = data.filter((p) => p.nome?.toLowerCase().includes(search.toLowerCase()));

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Produto) => {
    setEditing(p);
    setForm({ nome: p.nome ?? '', categoria: p.categoria ?? '', peso: p.peso ?? '', unidade_de_medida: p.unidade_de_medida ?? 'g', valor_preco: p.valor_preco ?? 0 });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.peso || !isValidPeso(form.peso)) {
      setFormError('O peso deve conter apenas números positivos. Use ponto para casas decimais (ex: 150.5).');
      return;
    }
    setFormError(null);
    setSaving(true);
    if (demo) {
      if (editing) demoStore.updateProduto(editing.id, form);
      else demoStore.addProduto({ ...form, ativo: true });
    } else if (editing) {
      const { error } = await supabase.from('produtos').update(form).eq('id', editing.id);
      if (error) console.error('Erro ao atualizar:', error.message);
    } else {
      const { error } = await supabase.from('produtos').insert({ ...form, ativo: true });
      if (error) console.error('Erro ao inserir:', error.message);
    }
    setSaving(false);
    setModalOpen(false);
    if (!demo) fetchProdutos();
  };

  const handleToggleAtivo = async (p: Produto) => {
    setTogglingId(p.id);
    if (demo) {
      demoStore.updateProduto(p.id, { ativo: !p.ativo });
      setTogglingId(null);
      return;
    }
    const { error } = await supabase
      .from('produtos')
      .update({ ativo: !p.ativo })
      .eq('id', p.id);
    if (error) console.error('Erro ao alterar status:', error.message);
    setTogglingId(null);
    fetchProdutos();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setDeleteError(null);

    // Check if product has related history
    const [pedidosRes, producaoRes, estoqueRes] = await Promise.all([
      supabase.from('itens_pedido').select('id', { count: 'exact', head: true }).eq('produto_id', deleting.id),
      supabase.from('producao').select('id', { count: 'exact', head: true }).eq('produto_id', deleting.id),
      supabase.from('estoque_movimentacoes').select('id', { count: 'exact', head: true }).eq('produto_id', deleting.id),
    ]);

    const hasHistory = (pedidosRes.count ?? 0) > 0 || (producaoRes.count ?? 0) > 0 || (estoqueRes.count ?? 0) > 0;

    if (hasHistory) {
      setDeleteError('Este produto possui histórico relacionado (pedidos, produção ou movimentações de estoque) e não pode ser excluído. Você pode inativá-lo para removê-lo das seleções sem perder o histórico.');
      setDeleteLoading(false);
      return;
    }

    const { error } = await supabase.from('produtos').delete().eq('id', deleting.id);
    if (error) console.error('Erro ao excluir:', error.message);
    setDeleteLoading(false);
    setDeleting(null);
    if (!demo) fetchProdutos();
  };

  return (
    <div>
      <PageHeader
        title="Produtos"
        subtitle="Catálogo de produtos da fábrica"
        action={<Button icon={<PackagePlus size={16} />} onClick={openNew}>Novo produto</Button>}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
          <SearchInput value={search} onChange={setSearch} placeholder="Buscar produtos..." />
          <div className="flex gap-2">
            <Badge tone="green">{data.filter((p) => p.ativo).length} ativos</Badge>
            <Badge tone="slate">{data.filter((p) => !p.ativo).length} inativos</Badge>
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : (
          <Table<Produto & { id: string }>
            columns={[
              { header: 'Nome', render: (p) => <span className="font-medium text-slate-700">{p.nome}</span> },
              { header: 'Categoria', render: (p) => <Badge tone="slate">{p.categoria}</Badge> },
              { header: 'Peso', render: (p) => `${p.peso} ${p.unidade_de_medida}` },
              { header: 'Valor', render: (p) => <span className="font-semibold text-slate-700">R$ {Number(p.valor_preco).toFixed(2).replace('.', ',')}</span> },
              { header: 'Status', render: (p) => <Badge tone={p.ativo ? 'green' : 'slate'}>{p.ativo ? 'Ativo' : 'Inativo'}</Badge> },
              {
                header: 'Ações',
                render: (p) => (
                  <div className="flex items-center gap-1">
                    <ActionButtons onEdit={() => openEdit(p)} onDelete={() => { setDeleteError(null); setDeleting(p); }} />
                    <button
                      onClick={() => handleToggleAtivo(p)}
                      disabled={togglingId === p.id}
                      className={`p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                        p.ativo
                          ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                          : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                      }`}
                      title={p.ativo ? 'Inativar' : 'Ativar'}
                    >
                      {togglingId === p.id ? <Loader2 size={16} className="animate-spin" /> : <Power size={16} />}
                    </button>
                  </div>
                ),
              },
            ]}
            data={filtered as unknown as (Produto & { id: string })[]}
            emptyMessage="Nenhum produto encontrado."
          />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar produto' : 'Novo produto'}
        subtitle="Dados do produto"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.nome || !form.peso || saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              {editing ? 'Salvar alterações' : 'Cadastrar'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200">
              <AlertTriangle size={18} className="text-rose-500 mt-0.5 shrink-0" />
              <p className="text-sm text-rose-700">{formError}</p>
            </div>
          )}
          <FormField label="Nome">
            <input className={inputClass} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Nome do produto" />
          </FormField>
          <FormField label="Categoria">
            <input className={inputClass} value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} placeholder="Ex: Biscoitos, Bolos, Salgados" />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Peso">
              <input className={inputClass} value={form.peso} onChange={(e) => setForm({ ...form, peso: sanitizePeso(e.target.value) })} placeholder="Ex: 150 ou 1.5" />
            </FormField>
            <FormField label="Unidade de medida">
              <select className={inputClass} value={form.unidade_de_medida} onChange={(e) => setForm({ ...form, unidade_de_medida: e.target.value })}>
                <option value="g">Gramas (g)</option>
                <option value="kg">Quilogramas (kg)</option>
                <option value="ml">Mililitros (ml)</option>
                <option value="L">Litros (L)</option>
                <option value="un">Unidade (un)</option>
              </select>
            </FormField>
          </div>
          <FormField label="Valor / Preço (R$)">
            <input type="number" step="0.01" className={inputClass} value={form.valor_preco || ''} onChange={(e) => setForm({ ...form, valor_preco: Number(e.target.value) })} placeholder="0,00" />
          </FormField>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => { setDeleting(null); setDeleteError(null); }}
        title="Excluir produto"
        subtitle="Confirme a exclusão do registro"
        footer={
          <>
            <Button variant="secondary" onClick={() => { setDeleting(null); setDeleteError(null); }}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleteLoading} icon={deleteLoading ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              Excluir
            </Button>
          </>
        }
      >
        {deleteError ? (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200">
            <AlertCircle size={18} className="text-amber-500 mt-0.5 shrink-0" />
            <p className="text-sm text-amber-700">{deleteError}</p>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Tem certeza que deseja excluir este registro? Essa ação não pode ser desfeita.
          </p>
        )}
      </Modal>
    </div>
  );
}
