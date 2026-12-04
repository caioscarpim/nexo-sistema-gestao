export interface Cliente {
  id: number;
  created_at: string;
  nome: string;
  cidade: string;
  telefone: string;
  responsavel: string;
}

export interface Produto {
  id: number;
  created_at: string;
  nome: string;
  categoria: string;
  peso: string;
  unidade_de_medida: string;
  valor_preco: number;
  ativo: boolean;
}

export interface Funcionario {
  id: number;
  created_at: string;
  nome: string;
  telefone: string;
  ativo: boolean;
}

export interface ItemPedido {
  id: number;
  created_at: string;
  pedido_id: number;
  produto_id: number;
  quantidade: number;
  valor_unitario: number;
}

export interface Pedido {
  id: number;
  created_at: string;
  cliente_id: number;
  data_pedido: string;
  status: string;
  observacao: string;
}

export interface PedidoWithItens extends Pedido {
  itens?: ItemPedido[];
  cliente_nome?: string;
  valor_total?: number;
}

export interface Producao {
  id: number;
  created_at: string;
  funcionario_id: number;
  produto_id: number;
  quantidade: number;
  data_producao: string;
}

export interface EstoqueMovimentacao {
  id: number;
  created_at: string;
  produto_id: number;
  tipo: 'entrada' | 'saida' | 'ajuste';
  quantidade: number;
  motivo: string;
  data_movimentacao: string;
  observacao: string | null;
}

export interface Gasto {
  id: number;
  created_at: string;
  data_gasto: string;
  categoria: string;
  descricao: string;
  valor: number;
}

export type PageKey =
  | 'dashboard'
  | 'clientes'
  | 'produtos'
  | 'funcionarios'
  | 'pedidos'
  | 'producao'
  | 'estoque'
  | 'gastos'
  | 'relatorios'
  | 'configuracoes';
