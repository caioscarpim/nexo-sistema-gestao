import { useState, useEffect } from 'react';
import { Factory, Loader2, AlertCircle, User } from 'lucide-react';
import { enterDemoMode } from '@/lib/supabase';
import { supabase } from '@/lib/supabase';

interface LoginPageProps {
  onLogin: () => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) onLogin();
    });
  }, [onLogin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError('Email ou senha incorretos. Verifique suas credenciais e tente novamente.');
      setLoading(false);
      return;
    }

    onLogin();
  };

  return (
    <div className="min-h-screen bg-[#0E2747] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[#E8A33D] flex items-center justify-center shadow-md mb-3">
            <Factory size={28} className="text-[#0E2747]" strokeWidth={1.8} />
          </div>
          <h1 className="text-2xl font-extrabold text-white font-display">Nexo</h1>
          <p className="text-sm text-[#C5D3E8] mt-1">Gestão de Fábrica</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-7">
          <h2 className="text-lg font-semibold text-slate-800 mb-1">Entrar</h2>
          <p className="text-sm text-slate-500 mb-6">Acesse sua conta para continuar</p>

          {error && (
            <div className="flex items-start gap-2.5 p-3 mb-4 rounded-lg bg-rose-50 border border-rose-200">
              <AlertCircle size={18} className="text-rose-500 mt-0.5 shrink-0" />
              <p className="text-sm text-rose-700">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-[10px] border border-slate-300 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Senha</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
                className="w-full px-3.5 py-2.5 text-sm rounded-[10px] border border-slate-300 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !email || !password}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-[10px] bg-[#0E2747] text-white hover:bg-[#1C3D69] active:bg-[#081A31] shadow-sm transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-amber-400/50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                enterDemoMode();
                onLogin();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 active:bg-slate-100 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <User size={16} />
              Entrar como Visitante (Modo Demo)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
