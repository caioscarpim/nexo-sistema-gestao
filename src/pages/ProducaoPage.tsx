import { useState, useEffect, useCallback } from 'react';
import { Factory, Plus, Loader2, Pencil, Trash2, AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { FormField, inputClass } from '@/components/ui/Table';
import { supabase } from '@/lib/supabase';
import { useDemoData } from '@/lib/demoContext';
import { isFutureDate } from '@/lib/validators';
import type { Producao, Funcionario, Produto } from '@/types';

interface ProducaoRow extends Producao {
  funcionario_nome: string;
  produto_nome: string;
}

export function ProducaoPage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const [registros, setRegistros] = useState<ProducaoRow[]>([]);
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    funcionario_id: 0,
    produto_id: 0,
    quantidade: 0,
    data_producao: new Date().toISOString().slice(0, 10),
  });

  const fetchProducao = useCallback(async () => {
    if (demo) {
      const funcMap = new Map(demoStore.funcionarios.map((f) => [f.id, f.nome]));
      const prodMap = new Map(demoStore.produtos.map((p) => [p.id, p.nome]));
      setRegistros(
        demoStore.producao.map((r) => ({
          ...r,
          funcionario_nome: funcMap.get(r.funcionario_id) ?? 'N/A',
          produto_nome: prodMap.get(r.produto_id) ?? 'N/A',
        })),
      );
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: prodData, error } = await supabase
      .from('producao')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      console.error('Erro ao buscar produção:', error.message);
      setLoading(false);
      return;
    }

    const { data: funcData } = await supabase.from('funcionarios').select('*');
    const { data: prodData2 } = await supabase.from('produtos').select('*');

    const funcMap = new Map<number, string>();
    funcData?.forEach((f: Funcionario) => funcMap.set(f.id, f.nome));
    const prodMap = new Map<number, string>();
    prodData2?.forEach((p: Produto) => prodMap.set(p.id, p.nome));

    const rows: ProducaoRow[] = (prodData ?? []).map((r: Producao) => ({
      ...r,
      funcionario_nome: funcMap.get(r.funcionario_id) ?? 'N/A',
      produto_nome: prodMap.get(r.produto_id) ?? 'N/A',
    }));

    setRegistros(rows);
    setLoading(false);
  }, [demo, demoStore.funcionarios, demoStore.produtos, demoStore.producao]);

  const fetchAux = useCallback(async () => {
    if (demo) {
      setFuncionarios(demoStore.funcionarios);
      setProdutos(demoStore.produtos.filter((p) => p.ativo));
      return;
    }
    const { data: funcData } = await supabase.from('funcionarios').select('*').order('nome');
    const { data: prodData } = await supabase.from('produtos').select('*').eq('ativo', true).order('nome');
    setFuncionarios(funcData ?? []);
    setProdutos(prodData ?? []);
  }, [demo, demoStore.funcionarios, demoStore.produtos]);

  useEffect(() => {
    fetchProducao();
    fetchAux();
  }, [fetchProducao, fetchAux]);

  const totalHoje = registros
    .filter((r) => r.data_producao === new Date().toISOString().slice(0, 10))
    .reduce((acc, r) => acc + Number(r.quantidade), 0);
  const totalMes = registros.reduce((acc, r) => acc + Number(r.quantidade), 0);

  const openNew = () => {
    setEditingId(null);
    setForm({
      funcionario_id: funcionarios[0]?.id ?? 0,
      produto_id: produtos[0]?.id ?? 0,
      quantidade: 0,
      data_producao: new Date().toISOString().slice(0, 10),
    });
    setModalOpen(true);
  };

  const openEdit = (r: ProducaoRow) => {
    setEditingId(r.id);
    setForm({
      funcionario_id: r.funcionario_id,
      produto_id: r.produto_id,
      quantidade: Number(r.quantidade),
      data_producao: r.data_producao,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (isFutureDate(form.data_producao)) {
      setFormError('A data de fabricação não pode ser no futuro.');
      return;
    }
    setFormError(null);
    setSaving(true);
    if (demo) {
      if (editingId !== null) demoStore.updateProducao(editingId, form);
      else demoStore.addProducao(form);
    } else if (editingId !== null) {
      const { error } = await supabase
        .from('producao')
        .update({
          funcionario_id: form.funcionario_id,
          produto_id: form.produto_id,
          quantidade: form.quantidade,
          data_producao: form.data_producao,
        })
        .eq('id', editingId);
      if (error) console.error('Erro ao editar produção:', error.message);
    } else {
      const { error } = await supabase.from('producao').insert({
        funcionario_id: form.funcionario_id,
        produto_id: form.produto_id,
        quantidade: form.quantidade,
        data_producao: form.data_producao,
      });
      if (error) console.error('Erro ao registrar produção:', error.message);
    }
    setSaving(false);
    setModalOpen(false);
    setEditingId(null);
    if (!demo) fetchProducao();
  };

  const handleDelete = async () => {
    if (deletingId === null) return;
    setDeleting(true);
    if (demo) {
      demoStore.removeProducao(deletingId);
      setDeleting(false);
      setDeletingId(null);
      return;
    }
    const { error } = await supabase.from('producao').delete().eq('id', deletingId);
    if (error) console.error('Erro ao excluir produção:', error.message);
    setDeleting(false);
    setDeletingId(null);
    if (!demo) fetchProducao();
  };

  return (
    <div>
      <PageHeader
        title="Produção"
        subtitle="Acompanhe a produção da fábrica"
        action={<Button icon={<Plus size={16} />} onClick={openNew}>Registrar produção</Button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-brand-50 text-brand-600"><Factory size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Produzido hoje</p>
              <p className="text-xl font-bold text-slate-800">{totalHoje.toLocaleString('pt-BR')} un</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600"><Factory size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Produzido no total</p>
              <p className="text-xl font-bold text-slate-800">{totalMes.toLocaleString('pt-BR')} un</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600"><Factory size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Registros</p>
              <p className="text-xl font-bold text-slate-800">{registros.length}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Histórico de Produção" subtitle="Registros de fabricação" />
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : registros.length === 0 ? (
          <div className="text-center py-12 text-sm text-slate-400">Nenhum registro de produção encontrado.</div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Funcionário</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Produto</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Quantidade</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Data de Fabricação</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {registros.map((r) => (
                  <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-3.5 text-sm font-medium text-slate-700">{r.funcionario_nome}</td>
                    <td className="px-6 py-3.5 text-sm text-slate-600">{r.produto_nome}</td>
                    <td className="px-6 py-3.5"><Badge tone="blue">{Number(r.quantidade).toLocaleString('pt-BR')} un</Badge></td>
                    <td className="px-6 py-3.5 text-sm text-slate-500">{new Date(r.data_producao + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(r)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                          title="Editar"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => setDeletingId(r.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Excluir"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditingId(null); }}
        title={editingId !== null ? 'Editar Produção' : 'Registrar Produção'}
        subtitle={editingId !== null ? 'Altere os dados do registro' : 'Registre uma nova produção'}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setModalOpen(false); setEditingId(null); }}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.funcionario_id || !form.produto_id || form.quantidade <= 0 || saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              {editingId !== null ? 'Salvar alterações' : 'Registrar'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200">
              <AlertCircle size={18} className="text-rose-500 mt-0.5 shrink-0" />
              <p className="text-sm text-rose-700">{formError}</p>
            </div>
          )}
          <FormField label="Funcionário">
            <select className={inputClass} value={form.funcionario_id} onChange={(e) => setForm({ ...form, funcionario_id: Number(e.target.value) })}>
              <option value={0}>Selecione...</option>
              {funcionarios.filter((f) => f.ativo).map((f) => (
                <option key={f.id} value={f.id}>{f.nome}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Produto">
            <select className={inputClass} value={form.produto_id} onChange={(e) => setForm({ ...form, produto_id: Number(e.target.value) })}>
              <option value={0}>Selecione...</option>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Quantidade produzida">
              <input type="number" min={0} className={inputClass} value={form.quantidade || ''} onChange={(e) => setForm({ ...form, quantidade: Number(e.target.value) })} placeholder="0" />
            </FormField>
            <FormField label="Data de fabricação">
              <input type="date" className={inputClass} value={form.data_producao} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, data_producao: e.target.value })} />
            </FormField>
          </div>
        </div>
      </Modal>

      <Modal
        open={deletingId !== null}
        onClose={() => setDeletingId(null)}
        title="Excluir Produção"
        subtitle="Confirme a exclusão do registro"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingId(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleting} icon={deleting ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              Excluir
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Tem certeza que deseja excluir este registro de produção? Esta ação não pode ser desfeita.
        </p>
      </Modal>
    </div>
  );
}
