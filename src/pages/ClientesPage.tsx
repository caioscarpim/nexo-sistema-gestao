import { useState, useEffect, useCallback } from 'react';
import { UserPlus, Loader2, AlertCircle } from 'lucide-react';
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
import type { Cliente } from '@/types';

const emptyForm = { nome: '', cidade: '', telefone: '', responsavel: '' };

export function ClientesPage() {
  const demoStore = useDemoData();
  const demo = demoStore.demo;
  const [data, setData] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Cliente | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Cliente | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchClientes = useCallback(async () => {
    if (demo) {
      setData(demoStore.clientes);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: result, error } = await supabase
      .from('clientes')
      .select('*')
      .order('id', { ascending: false });
    if (error) {
      console.error('Erro ao buscar clientes:', error.message);
    } else {
      setData(result ?? []);
    }
    setLoading(false);
  }, [demo, demoStore.clientes]);

  useEffect(() => {
    fetchClientes();
  }, [fetchClientes]);

  const filtered = data.filter(
    (c) =>
      c.nome?.toLowerCase().includes(search.toLowerCase()) ||
      c.cidade?.toLowerCase().includes(search.toLowerCase()) ||
      c.responsavel?.toLowerCase().includes(search.toLowerCase()),
  );

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (c: Cliente) => {
    setEditing(c);
    setForm({ nome: c.nome ?? '', cidade: c.cidade ?? '', telefone: c.telefone ?? '', responsavel: c.responsavel ?? '' });
    setFormError(null);
    setModalOpen(true);
  };

  const validate = (): string | null => {
    if (!form.nome.trim()) return 'O nome é obrigatório.';
    if (!form.cidade.trim()) return 'A cidade é obrigatória.';
    if (!form.telefone.trim()) return 'O telefone é obrigatório.';
    if (!isValidPhone(form.telefone)) return 'O telefone deve conter entre 10 e 11 dígitos numéricos.';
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
      if (editing) demoStore.updateCliente(editing.id, form);
      else demoStore.addCliente(form);
    } else if (editing) {
      const { error } = await supabase
        .from('clientes')
        .update(form)
        .eq('id', editing.id);
      if (error) console.error('Erro ao atualizar:', error.message);
    } else {
      const { error } = await supabase.from('clientes').insert(form);
      if (error) console.error('Erro ao inserir:', error.message);
    }
    setSaving(false);
    setModalOpen(false);
    if (!demo) fetchClientes();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    if (demo) {
      demoStore.removeCliente(deleting.id);
    } else {
      const { error } = await supabase.from('clientes').delete().eq('id', deleting.id);
      if (error) console.error('Erro ao excluir:', error.message);
    }
    setDeleteLoading(false);
    setDeleting(null);
    if (!demo) fetchClientes();
  };

  return (
    <div>
      <PageHeader
        title="Clientes"
        subtitle="Gerencie os clientes da sua fábrica"
        action={<Button icon={<UserPlus size={16} />} onClick={openNew}>Novo cliente</Button>}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
          <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nome, cidade ou responsável..." />
          <Badge tone="blue">{data.length} clientes</Badge>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : (
          <Table<Cliente & { id: string }>
            columns={[
              { header: 'Nome', render: (c) => <span className="font-medium text-slate-700">{c.nome}</span> },
              { header: 'Cidade', render: (c) => c.cidade },
              { header: 'Telefone', render: (c) => c.telefone },
              { header: 'Responsável', render: (c) => c.responsavel },
              { header: 'Ações', render: (c) => <ActionButtons onEdit={() => openEdit(c)} onDelete={() => setDeleting(c)} /> },
            ]}
            data={filtered as unknown as (Cliente & { id: string })[]}
            emptyMessage="Nenhum cliente encontrado."
          />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar cliente' : 'Novo cliente'}
        subtitle="Preencha os dados do cliente"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.nome || !form.cidade || !form.telefone || saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : undefined}>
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
          <FormField label="Nome *">
            <input className={inputClass} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Nome do cliente ou empresa" />
          </FormField>
          <FormField label="Cidade *">
            <input className={inputClass} value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} placeholder="Cidade, Estado" />
          </FormField>
          <FormField label="Telefone *">
            <input className={inputClass} value={form.telefone} onChange={(e) => setForm({ ...form, telefone: sanitizePhone(e.target.value) })} placeholder="(00) 90000-0000" />
          </FormField>
          <FormField label="Responsável">
            <input className={inputClass} value={form.responsavel} onChange={(e) => setForm({ ...form, responsavel: e.target.value })} placeholder="Nome do responsável" />
          </FormField>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Excluir cliente"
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
