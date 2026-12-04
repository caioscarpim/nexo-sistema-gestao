import { useState, useEffect } from 'react';
import { Settings, LogOut, Mail, Factory, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { supabase } from '@/lib/supabase';

interface ConfiguracoesPageProps {
  onLogout: () => void;
}

export function ConfiguracoesPage({ onLogout }: ConfiguracoesPageProps) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email ?? null);
      setLoading(false);
    });
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    await supabase.auth.signOut();
    setLoggingOut(false);
    onLogout();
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
      <PageHeader title="Configurações" subtitle="Gerencie sua conta e o sistema" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-3xl">
        <Card>
          <CardHeader title="Conta" subtitle="Informações do usuário autenticado" action={<Settings size={16} className="text-slate-400" />} />
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white text-sm font-semibold shadow-sm">
                {userEmail ? userEmail.charAt(0).toUpperCase() : '?'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-700 truncate">{userEmail ?? 'Usuário'}</p>
                <p className="text-xs text-slate-400">Usuário autenticado</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 py-2 border-t border-slate-50">
              <Mail size={16} className="text-slate-400" />
              <span className="text-sm text-slate-600">{userEmail ?? '—'}</span>
            </div>
            <Button variant="danger" onClick={handleLogout} disabled={loggingOut} icon={loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}>
              Sair da conta
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Sistema" subtitle="Informações do aplicativo" action={<Factory size={16} className="text-slate-400" />} />
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
                <Factory size={22} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Nexo</p>
                <p className="text-xs text-slate-500">Gestão de Fábrica</p>
              </div>
            </div>
            <div className="flex items-center justify-between py-2 border-t border-slate-50">
              <span className="text-sm text-slate-500">Versão</span>
              <Badge tone="slate">1.0</Badge>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
