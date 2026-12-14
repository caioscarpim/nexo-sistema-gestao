import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase, isDemoMode, exitDemoMode } from '@/lib/supabase';
import type { Cliente, Produto, Funcionario, Pedido, ItemPedido, Producao, Gasto, EstoqueMovimentacao } from '@/types';

interface DemoData {
  clientes: Cliente[];
  produtos: Produto[];
  funcionarios: Funcionario[];
  pedidos: Pedido[];
  itensPedido: ItemPedido[];
  producao: Producao[];
  gastos: Gasto[];
  movimentacoes: EstoqueMovimentacao[];
}

interface DemoContextValue extends DemoData {
  demo: boolean;
  loading: boolean;
  error: string | null;
  addCliente: (c: Partial<Cliente>) => void;
  updateCliente: (id: number, patch: Partial<Cliente>) => void;
  removeCliente: (id: number) => void;
  addProduto: (p: Partial<Produto>) => void;
  updateProduto: (id: number, patch: Partial<Produto>) => void;
  removeProduto: (id: number) => void;
  addFuncionario: (f: Partial<Funcionario>) => void;
  updateFuncionario: (id: number, patch: Partial<Funcionario>) => void;
  removeFuncionario: (id: number) => void;
  addPedido: (p: Partial<Pedido>) => number;
  updatePedido: (id: number, patch: Partial<Pedido>) => void;
  removePedido: (id: number) => void;
  addItensPedido: (pedidoId: number, items: Omit<ItemPedido, 'id' | 'created_at' | 'pedido_id'>[]) => void;
  removeItensPedido: (pedidoId: number) => void;
  addProducao: (p: Partial<Producao>) => void;
  updateProducao: (id: number, patch: Partial<Producao>) => void;
  removeProducao: (id: number) => void;
  addGasto: (g: Partial<Gasto>) => void;
  updateGasto: (id: number, patch: Partial<Gasto>) => void;
  removeGasto: (id: number) => void;
  addMovimentacao: (m: Partial<EstoqueMovimentacao>) => void;
  updateMovimentacao: (id: number, patch: Partial<EstoqueMovimentacao>) => void;
  removeMovimentacao: (id: number) => void;
}

const DemoDataContext = createContext<DemoContextValue | null>(null);

export function useDemoData(): DemoContextValue {
  const ctx = useContext(DemoDataContext);
  if (!ctx) throw new Error('useDemoData deve ser usado dentro de DemoDataProvider');
  return ctx;
}

function newId(): number {
  // ID temporário negativo e único para a sessão (derivado de crypto.randomUUID)
  return -(parseInt(crypto.randomUUID().slice(0, 8), 16) + 1);
}

export function DemoDataProvider({ children }: { children: ReactNode }) {
  const [demo, setDemo] = useState(isDemoMode());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DemoData>({
    clientes: [], produtos: [], funcionarios: [], pedidos: [], itensPedido: [],
    producao: [], gastos: [], movimentacoes: [],
  });

  useEffect(() => {
    // detecta entrada/saída do modo demo (login page muda o localStorage)
    const interval = setInterval(() => setDemo(isDemoMode()), 300);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!demo) return;
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      const [
        { data: cli, error: e1 }, { data: pro, error: e2 }, { data: fun, error: e3 },
        { data: ped, error: e4 }, { data: ite, error: e5 }, { data: prd, error: e6 },
        { data: gas, error: e7 }, { data: mov, error: e8 },
      ] = await Promise.all([
        supabase.from('clientes').select('*'),
        supabase.from('produtos').select('*'),
        supabase.from('funcionarios').select('*'),
        supabase.from('pedidos').select('*'),
        supabase.from('itens_pedido').select('*'),
        supabase.from('producao').select('*'),
        supabase.from('gastos').select('*'),
        supabase.from('estoque_movimentacoes').select('*'),
      ]);
      if (!alive) return;
      const firstError = e1 || e2 || e3 || e4 || e5 || e6 || e7 || e8;
      if (firstError) setError(firstError.message);
      setData({
        clientes: (cli ?? []) as Cliente[],
        produtos: (pro ?? []) as Produto[],
        funcionarios: (fun ?? []) as Funcionario[],
        pedidos: (ped ?? []) as Pedido[],
        itensPedido: (ite ?? []) as ItemPedido[],
        producao: (prd ?? []) as Producao[],
        gastos: (gas ?? []) as Gasto[],
        movimentacoes: (mov ?? []) as EstoqueMovimentacao[],
      });
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [demo]);

  const value: DemoContextValue = {
    ...data,
    demo,
    loading,
    error,

    addCliente: (c) =>
      setData((d) => ({ ...d, clientes: [{ id: newId(), created_at: new Date().toISOString(), ...c } as Cliente, ...d.clientes] })),
    updateCliente: (id, patch) =>
      setData((d) => ({ ...d, clientes: d.clientes.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    removeCliente: (id) =>
      setData((d) => ({ ...d, clientes: d.clientes.filter((x) => x.id !== id) })),

    addProduto: (p) =>
      setData((d) => ({ ...d, produtos: [{ id: newId(), created_at: new Date().toISOString(), ...p } as Produto, ...d.produtos] })),
    updateProduto: (id, patch) =>
      setData((d) => ({ ...d, produtos: d.produtos.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    removeProduto: (id) =>
      setData((d) => ({ ...d, produtos: d.produtos.filter((x) => x.id !== id) })),

    addFuncionario: (f) =>
      setData((d) => ({ ...d, funcionarios: [{ id: newId(), created_at: new Date().toISOString(), ...f } as Funcionario, ...d.funcionarios] })),
    updateFuncionario: (id, patch) =>
      setData((d) => ({ ...d, funcionarios: d.funcionarios.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    removeFuncionario: (id) =>
      setData((d) => ({ ...d, funcionarios: d.funcionarios.filter((x) => x.id !== id) })),

    addPedido: (p) => {
      const id = newId();
      setData((d) => ({ ...d, pedidos: [{ id, created_at: new Date().toISOString(), ...p } as Pedido, ...d.pedidos] }));
      return id;
    },
    updatePedido: (id, patch) =>
      setData((d) => ({ ...d, pedidos: d.pedidos.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    removePedido: (id) =>
      setData((d) => ({
        ...d,
        pedidos: d.pedidos.filter((x) => x.id !== id),
        itensPedido: d.itensPedido.filter((i) => i.pedido_id !== id),
      })),
    addItensPedido: (pedidoId, items) =>
      setData((d) => ({
        ...d,
        itensPedido: [
          ...d.itensPedido,
          ...items.map((i) => ({ id: newId(), created_at: new Date().toISOString(), pedido_id: pedidoId, ...i }) as ItemPedido),
        ],
      })),
    removeItensPedido: (pedidoId) =>
      setData((d) => ({ ...d, itensPedido: d.itensPedido.filter((i) => i.pedido_id !== pedidoId) })),

    addProducao: (p) =>
      setData((d) => ({ ...d, producao: [{ id: newId(), created_at: new Date().toISOString(), ...p } as Producao, ...d.producao] })),
    updateProducao: (id, patch) =>
      setData((d) => ({ ...d, producao: d.producao.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    removeProducao: (id) =>
      setData((d) => ({ ...d, producao: d.producao.filter((x) => x.id !== id) })),

    addGasto: (g) =>
      setData((d) => ({ ...d, gastos: [{ id: newId(), created_at: new Date().toISOString(), ...g } as Gasto, ...d.gastos] })),
    updateGasto: (id, patch) =>
      setData((d) => ({ ...d, gastos: d.gastos.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    removeGasto: (id) =>
      setData((d) => ({ ...d, gastos: d.gastos.filter((x) => x.id !== id) })),

    addMovimentacao: (m) =>
      setData((d) => ({ ...d, movimentacoes: [{ id: newId(), created_at: new Date().toISOString(), ...m } as EstoqueMovimentacao, ...d.movimentacoes] })),
    updateMovimentacao: (id, patch) =>
      setData((d) => ({ ...d, movimentacoes: d.movimentacoes.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    removeMovimentacao: (id) =>
      setData((d) => ({ ...d, movimentacoes: d.movimentacoes.filter((x) => x.id !== id) })),
  };

  return <DemoDataContext.Provider value={value}>{children}</DemoDataContext.Provider>;
}

export { exitDemoMode };
