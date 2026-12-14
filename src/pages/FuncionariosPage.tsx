import { useState, useEffect, useCallback } from 'react';
import { UserPlus, Loader2, Power, AlertCircle, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Table, SearchInput, FormField, inputClass } from '@/components/ui/Table';
import { ActionButtons } from '@/components/ui/Misc';
import { supabase } from '@/lib/supabase';
import { useDemoData } from '@/lib/demoContext';
import { sanitizePhone, isValidPhone } from '@/lib/validators';
import type { Funcionario } from '@/types';

const emptyForm = { nome: '', telefone: '', ativo: true };

export function FuncionariosPage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const [data, setData] = useState<Funcionario[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Funcionario | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Funcionario | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchFuncionarios = useCallback(async () => {
    if (demo) {
      setData(demoStore.funcionarios);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: result, error } = await supabase
      .from('funcionarios')
      .select('*')
      .order('id', { ascending: false });
    if (error) {
      console.error('Erro ao buscar funcionários:', error.message);
    } else {
      setData(result ?? []);
    }
    setLoading(false);
  }, [demo, demoStore.funcionarios]);

  useEffect(() => {
    fetchFuncionarios();
  }, [fetchFuncionarios]);

  const filtered = data.filter((f) => f.nome?.toLowerCase().includes(search.toLowerCase()));

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (f: Funcionario) => {
    setEditing(f);
    setForm({ nome: f.nome ?? '', telefone: f.telefone ?? '', ativo: f.ativo });
    setFormError(null);
    setModalOpen(true);
  };

  const validate = (): string | null => {
    if (!form.nome.trim()) return 'O nome é obrigatório.';
    if (form.telefone && !isValidPhone(form.telefone)) return 'O telefone deve conter entre 10 e 11 dígitos numéricos.';
    return null;
  };

  const handleSave = async () => {
    const error = validate();
    if (error) {
      setFormError(error);
      return;
    }
    setFormError(null);
    setSaving(true);
    if (demo) {
      if (editing) demoStore.updateFuncionario(editing.id, form);
      else demoStore.addFuncionario(form);
    } else if (editing) {
      const { error } = await supabase.from('funcionarios').update(form).eq('id', editing.id);
      if (error) console.error('Erro ao atualizar:', error.message);
    } else {
      const { error } = await supabase.from('funcionarios').insert(form);
      if (error) console.error('Erro ao inserir:', error.message);
    }
    setSaving(false);
    setModalOpen(false);
    if (!demo) fetchFuncionarios();
  };

  const handleToggleAtivo = async (f: Funcionario) => {
    setTogglingId(f.id);
    if (demo) {
      demoStore.updateFuncionario(f.id, { ativo: !f.ativo });
      setTogglingId(null);
      return;
    }
    const { error } = await supabase
      .from('funcionarios')
      .update({ ativo: !f.ativo })
      .eq('id', f.id);
    if (error) console.error('Erro ao alterar status:', error.message);
    setTogglingId(null);
    fetchFuncionarios();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setDeleteError(null);

    const { count } = await supabase
      .from('producao')
      .select('id', { count: 'exact', head: true })
      .eq('funcionario_id', deleting.id);

    if ((count ?? 0) > 0) {
      setDeleteError('Este funcionário possui registros de produção e não pode ser excluído. Você pode inativá-lo para removê-lo das seleções sem perder o histórico.');
      setDeleteLoading(false);
      return;
    }

    const { error } = await supabase.from('funcionarios').delete().eq('id', deleting.id);
    if (error) console.error('Erro ao excluir:', error.message);
    setDeleteLoading(false);
    setDeleting(null);
    if (!demo) fetchFuncionarios();
  };

  return (
    <div>
      <PageHeader
        title="Funcionários"
        subtitle="Equipe da fábrica"
        action={<Button icon={<UserPlus size={16} />} onClick={openNew}>Novo funcionário</Button>}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
          <SearchInput value={search} onChange={setSearch} placeholder="Buscar funcionários..." />
          <div className="flex gap-2">
            <Badge tone="green">{data.filter((f) => f.ativo).length} ativos</Badge>
            <Badge tone="slate">{data.filter((f) => !f.ativo).length} inativos</Badge>
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : (
          <Table<Funcionario & { id: string }>
            columns={[
              { header: 'Nome', render: (f) => <span className="font-medium text-slate-700">{f.nome}</span> },
              { header: 'Telefone', render: (f) => f.telefone },
              { header: 'Status', render: (f) => <Badge tone={f.ativo ? 'green' : 'slate'}>{f.ativo ? 'Ativo' : 'Inativo'}</Badge> },
              {
                header: 'Ações',
                render: (f) => (
                  <div className="flex items-center gap-1">
                    <ActionButtons onEdit={() => openEdit(f)} onDelete={() => { setDeleteError(null); setDeleting(f); }} />
                    <button
                      onClick={() => handleToggleAtivo(f)}
                      disabled={togglingId === f.id}
                      className={`p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                        f.ativo
                          ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                          : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                      }`}
                      title={f.ativo ? 'Inativar' : 'Ativar'}
                    >
                      {togglingId === f.id ? <Loader2 size={16} className="animate-spin" /> : <Power size={16} />}
                    </button>
                  </div>
                ),
              },
            ]}
            data={filtered as unknown as (Funcionario & { id: string })[]}
            emptyMessage="Nenhum funcionário encontrado."
          />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar funcionário' : 'Novo funcionário'}
        subtitle="Dados do funcionário"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.nome || saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : undefined}>
              {editing ? 'Salvar alterações' : 'Cadastrar'}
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
          <FormField label="Nome">
            <input className={inputClass} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Nome completo" />
          </FormField>
          <FormField label="Telefone">
            <input className={inputClass} value={form.telefone} onChange={(e) => setForm({ ...form, telefone: sanitizePhone(e.target.value) })} placeholder="(00) 90000-0000" />
          </FormField>
          <FormField label="Status">
            <select className={inputClass} value={form.ativo ? 'true' : 'false'} onChange={(e) => setForm({ ...form, ativo: e.target.value === 'true' })}>
              <option value="true">Ativo</option>
              <option value="false">Inativo</option>
            </select>
          </FormField>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => { setDeleting(null); setDeleteError(null); }}
        title="Excluir funcionário"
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
            <AlertTriangle size={18} className="text-amber-500 mt-0.5 shrink-0" />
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
