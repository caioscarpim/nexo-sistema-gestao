import { useState, useEffect, useCallback } from 'react';
import { Plus, Wallet, TrendingDown, Loader2, Pencil, Trash2, AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { FormField, inputClass } from '@/components/ui/Table';
import { supabase } from '@/lib/supabase';
import { useDemoData } from '@/lib/demoContext';
import { isFutureDate } from '@/lib/validators';
import type { Gasto } from '@/types';

const categoriaTone: Record<string, 'blue' | 'green' | 'amber' | 'red' | 'slate'> = {
  'Matérias-primas': 'blue',
  'Embalagens': 'green',
  'Combustível/Frete': 'amber',
  'Manutenção': 'red',
  'Outros': 'slate',
};

const emptyForm = {
  data_gasto: new Date().toISOString().slice(0, 10),
  categoria: 'Matérias-primas',
  descricao: '',
  valor: 0,
};

export function GastosPage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const [data, setData] = useState<Gasto[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Gasto | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Gasto | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const fetchGastos = useCallback(async () => {
    if (demo) {
      setData(demoStore.gastos);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: result, error } = await supabase
      .from('gastos')
      .select('*')
      .order('id', { ascending: false });
    if (error) {
      console.error('Erro ao buscar gastos:', error.message);
    } else {
      setData(result ?? []);
    }
    setLoading(false);
  }, [demo, demoStore.gastos]);

  useEffect(() => {
    fetchGastos();
  }, [fetchGastos]);

  const total = data.reduce((acc, g) => acc + Number(g.valor), 0);
  const porCategoria = Object.entries(
    data.reduce((acc, g) => {
      acc[g.categoria] = (acc[g.categoria] ?? 0) + Number(g.valor);
      return acc;
    }, {} as Record<string, number>),
  ).sort((a, b) => b[1] - a[1]);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (g: Gasto) => {
    setEditing(g);
    setForm({
      data_gasto: g.data_gasto,
      categoria: g.categoria,
      descricao: g.descricao,
      valor: Number(g.valor),
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (isFutureDate(form.data_gasto)) {
      setFormError('A data do gasto não pode ser no futuro.');
      return;
    }
    setFormError(null);
    setSaving(true);
    if (demo) {
      if (editing) demoStore.updateGasto(editing.id, form);
      else demoStore.addGasto(form);
    } else if (editing) {
      const { error } = await supabase
        .from('gastos')
        .update({
          data_gasto: form.data_gasto,
          categoria: form.categoria,
          descricao: form.descricao,
          valor: form.valor,
        })
        .eq('id', editing.id);
      if (error) console.error('Erro ao atualizar gasto:', error.message);
    } else {
      const { error } = await supabase.from('gastos').insert({
        data_gasto: form.data_gasto,
        categoria: form.categoria,
        descricao: form.descricao,
        valor: form.valor,
      });
      if (error) console.error('Erro ao registrar gasto:', error.message);
    }
    setSaving(false);
    setModalOpen(false);
    setEditing(null);
    if (!demo) fetchGastos();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    const { error } = await supabase.from('gastos').delete().eq('id', deleting.id);
    if (error) console.error('Erro ao excluir gasto:', error.message);
    setDeleteLoading(false);
    setDeleting(null);
    if (!demo) fetchGastos();
  };

  return (
    <div>
      <PageHeader
        title="Gastos"
        subtitle="Controle de despesas da fábrica"
        action={<Button icon={<Plus size={16} />} onClick={openNew}>Registrar gasto</Button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-red-50 text-red-500"><Wallet size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Total de gastos</p>
              <p className="text-xl font-bold text-slate-800">R$ {total.toFixed(2).replace('.', ',')}</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600"><TrendingDown size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Registros</p>
              <p className="text-xl font-bold text-slate-800">{data.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-brand-50 text-brand-600"><Wallet size={20} /></div>
            <div>
              <p className="text-sm text-slate-500">Maior categoria</p>
              <p className="text-xl font-bold text-slate-800 truncate">{porCategoria[0]?.[0] ?? '—'}</p>
            </div>
          </div>
        </Card>
      </div>

      {porCategoria.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Por Categoria" subtitle="Distribuição dos gastos" />
          <div className="p-6 space-y-3">
            {porCategoria.map(([cat, val], i) => {
              const pct = total > 0 ? (val / total) * 100 : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-slate-600">{cat}</span>
                    <span className="text-sm font-medium text-slate-700">R$ {val.toFixed(0)}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${['bg-brand-500', 'bg-emerald-500', 'bg-amber-500', 'bg-red-500', 'bg-slate-400'][i % 5]}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Histórico de Gastos" subtitle="Todos os registros" />
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : data.length === 0 ? (
          <div className="text-center py-12 text-sm text-slate-400">Nenhum gasto registrado.</div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Data</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Categoria</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Descrição</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Valor</th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-6 py-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {data.map((g) => (
                  <tr key={g.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-3.5 text-sm text-slate-500">{new Date(g.data_gasto + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                    <td className="px-6 py-3.5"><Badge tone={categoriaTone[g.categoria] ?? 'slate'}>{g.categoria}</Badge></td>
                    <td className="px-6 py-3.5 text-sm text-slate-600">{g.descricao}</td>
                    <td className="px-6 py-3.5 text-sm font-semibold text-slate-700 text-right">R$ {Number(g.valor).toFixed(2).replace('.', ',')}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(g)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                          title="Editar"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => setDeleting(g)}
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
        onClose={() => { setModalOpen(false); setEditing(null); }}
        title={editing ? 'Editar gasto' : 'Registrar gasto'}
        subtitle={editing ? 'Altere os dados do registro' : 'Adicione uma despesa'}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setModalOpen(false); setEditing(null); }}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.descricao || form.valor <= 0 || saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              {editing ? 'Salvar alterações' : 'Registrar'}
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
          <FormField label="Data">
            <input type="date" className={inputClass} value={form.data_gasto} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, data_gasto: e.target.value })} />
          </FormField>
          <FormField label="Categoria">
            <select className={inputClass} value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>
              <option value="Matérias-primas">Matérias-primas</option>
              <option value="Embalagens">Embalagens</option>
              <option value="Combustível/Frete">Combustível/Frete</option>
              <option value="Manutenção">Manutenção</option>
              <option value="Outros">Outros</option>
            </select>
          </FormField>
          <FormField label="Descrição">
            <input className={inputClass} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="Descrição do gasto" />
          </FormField>
          <FormField label="Valor (R$)">
            <input type="number" step="0.01" min={0} className={inputClass} value={form.valor || ''} onChange={(e) => setForm({ ...form, valor: Number(e.target.value) })} placeholder="0,00" />
          </FormField>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Excluir gasto"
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
