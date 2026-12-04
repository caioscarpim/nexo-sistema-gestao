import { useState, useEffect } from 'react';
import { Layout } from '@/components/Layout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ClientesPage } from '@/pages/ClientesPage';
import { ProdutosPage } from '@/pages/ProdutosPage';
import { FuncionariosPage } from '@/pages/FuncionariosPage';
import { PedidosPage } from '@/pages/PedidosPage';
import { ProducaoPage } from '@/pages/ProducaoPage';
import { EstoquePage } from '@/pages/EstoquePage';
import { GastosPage } from '@/pages/GastosPage';
import { RelatoriosPage } from '@/pages/RelatoriosPage';
import { ConfiguracoesPage } from '@/pages/ConfiguracoesPage';
import { supabase } from '@/lib/supabase';
import type { PageKey } from '@/types';

function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [page, setPage] = useState<PageKey>('dashboard');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setAuthenticated(!!session);
      setUserEmail(session?.user?.email ?? null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthenticated(!!session);
      setUserEmail(session?.user?.email ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleLogin = () => {
    setAuthenticated(true);
    setPage('dashboard');
  };

  const handleLogout = () => {
    setAuthenticated(false);
    setPage('dashboard');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (!authenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const renderPage = () => {
    switch (page) {
      case 'dashboard': return <DashboardPage />;
      case 'clientes': return <ClientesPage />;
      case 'produtos': return <ProdutosPage />;
      case 'funcionarios': return <FuncionariosPage />;
      case 'pedidos': return <PedidosPage />;
      case 'producao': return <ProducaoPage />;
      case 'estoque': return <EstoquePage />;
      case 'gastos': return <GastosPage />;
      case 'relatorios': return <RelatoriosPage />;
      case 'configuracoes': return <ConfiguracoesPage onLogout={handleLogout} />;
      default: return <DashboardPage />;
    }
  };

  return (
    <Layout currentPage={page} onNavigate={setPage} userEmail={userEmail} onLogout={handleLogout}>
      {renderPage()}
    </Layout>
  );
}

export default App;
