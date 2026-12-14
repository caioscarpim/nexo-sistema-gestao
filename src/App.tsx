import { useState, useEffect } from 'react';
import { Eye } from 'lucide-react';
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
import { DemoDataProvider } from '@/lib/demoContext';
import { supabase, isDemoMode, exitDemoMode } from '@/lib/supabase';
import type { PageKey } from '@/types';

function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [demo, setDemo] = useState(isDemoMode());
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
    setDemo(isDemoMode());
    setAuthenticated(true);
    setPage('dashboard');
  };

  const handleLogout = () => {
    setAuthenticated(false);
    setPage('dashboard');
  };

  const handleExitDemo = () => {
    exitDemoMode();
    setDemo(false);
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

  const demoBanner = demo && (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-center gap-3">
      <Eye size={14} className="text-amber-600 shrink-0" />
      <p className="text-xs text-amber-700 text-center">
        Modo Visitante: as alterações são temporárias e não afetam o banco de dados
      </p>
      <button
        onClick={handleExitDemo}
        className="text-xs font-medium text-amber-700 underline hover:text-amber-800 shrink-0 transition-colors"
      >
        Sair do modo demo
      </button>
    </div>
  );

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

  const content = (
    <Layout currentPage={page} onNavigate={setPage} userEmail={userEmail} onLogout={handleLogout}>
      {renderPage()}
    </Layout>
  );

  return demo ? <div>{demoBanner}<DemoDataProvider>{content}</DemoDataProvider></div> : content;
}

export default App;
