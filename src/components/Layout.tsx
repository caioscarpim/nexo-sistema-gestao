import { type ReactNode, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Package,
  UserCheck,
  ShoppingCart,
  Factory,
  Boxes,
  Wallet,
  BarChart3,
  Settings,
  Menu,
  X,
  ChevronRight,
  LogOut,
  Network,
} from 'lucide-react';
import { type PageKey } from '@/types';

interface NavItem {
  key: PageKey;
  label: string;
  icon: typeof LayoutDashboard;
}

const navItems: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'clientes', label: 'Clientes', icon: Users },
  { key: 'produtos', label: 'Produtos', icon: Package },
  { key: 'funcionarios', label: 'Funcionários', icon: UserCheck },
  { key: 'pedidos', label: 'Pedidos', icon: ShoppingCart },
  { key: 'producao', label: 'Produção', icon: Factory },
  { key: 'estoque', label: 'Estoque', icon: Boxes },
  { key: 'gastos', label: 'Gastos', icon: Wallet },
  { key: 'relatorios', label: 'Relatórios', icon: BarChart3 },
];

interface LayoutProps {
  currentPage: PageKey;
  onNavigate: (page: PageKey) => void;
  children: ReactNode;
  userEmail: string | null;
  onLogout: () => void;
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex items-center ${compact ? 'gap-2' : 'gap-3'}`}>
      <div className={`${compact ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl'} flex items-center justify-center bg-[#E8A33D] text-[#0E2747]`}>
        <Network size={compact ? 17 : 21} strokeWidth={1.8} />
      </div>
      <span className={`${compact ? 'text-base' : 'text-xl'} font-extrabold tracking-tight text-white`}>Nexo</span>
    </div>
  );
}

export function Layout({ currentPage, onNavigate, children, userEmail, onLogout }: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavigate = (page: PageKey) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const initials = userEmail ? userEmail.charAt(0).toUpperCase() : '?';
  const displayName = userEmail ? userEmail.split('@')[0] : 'Usuário';

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0E2747] text-[#C5D3E8]">
      <div className="border-b border-white/10 px-6 py-6">
        <Logo />
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-6">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8AA4C4]">Menu principal</p>
        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.key;
            return (
              <li key={item.key}>
                <button
                  onClick={() => handleNavigate(item.key)}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all duration-150 ${
                    active
                      ? 'bg-[#1C3D69] text-white'
                      : 'text-[#C5D3E8] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon size={18} strokeWidth={1.7} className={active ? 'text-[#E8A33D]' : 'text-[#9FB9D5] group-hover:text-white'} />
                  {item.label}
                  {active && <ChevronRight size={15} className="ml-auto text-[#E8A33D]" />}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 px-3 py-4">
        <button
          onClick={() => handleNavigate('configuracoes')}
          className={`mb-3 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
            currentPage === 'configuracoes' ? 'bg-[#1C3D69] text-white' : 'text-[#C5D3E8] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Settings size={18} strokeWidth={1.7} className={currentPage === 'configuracoes' ? 'text-[#E8A33D]' : 'text-[#9FB9D5]'} />
          Configurações
        </button>
        <div className="flex items-center gap-3 border-t border-white/10 px-2 pt-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1C3D69] text-sm font-bold text-[#E8A33D]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{displayName}</p>
            <p className="truncate text-xs text-[#8AA4C4]">{userEmail ?? '—'}</p>
          </div>
          <button onClick={onLogout} className="rounded-lg p-1.5 text-[#8AA4C4] transition-colors hover:bg-white/10 hover:text-[#E8A33D]" title="Sair">
            <LogOut size={16} strokeWidth={1.7} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:flex">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[#081a31]/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-2xl animate-in slide-in-from-left duration-200">
            <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-[#C5D3E8] hover:bg-white/10">
              <X size={18} />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button onClick={() => setMobileOpen(true)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100">
            <Menu size={20} />
          </button>
          <Logo compact />
        </div>
        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
