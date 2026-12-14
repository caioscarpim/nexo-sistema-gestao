# Project memory

## Product intent & audience

- Production/business management system (ERP-like) for a Portuguese-language small/medium business.
- Manages clients, products, employees, orders, production tracking, expenses, and stock movements.
- Includes a visitor/demo mode for exploring the system without authentication or DB writes.

## Brand personality & voice

- UI and user-facing text in Portuguese.
- Professional, functional, data-oriented tone.

## Visual design & UX direction

- Page-based architecture (`src/pages/`) with forms, tables, and lists.
- Tailwind CSS for styling; Lucide React for icons.
- Production-quality, polished UI expected (non-cookie-cutter).
- `@/` path alias maps to `src/`.
- Dates displayed as dd/mm/aaaa; currency as R$ (pt-BR format).
- Long text in tables truncated (~40 chars) with "..." and full content via tooltip.
- Data-fetch errors surfaced prominently on screen (red alert above table) rather than silently failing.
- Login page has a secondary demo-entry button below the form; a small amber demo-mode banner sits at the top of the app (demo mode only) with an exit link.
- Relatórios uses a reusable `PeriodFilter` component: options "7 dias", "30 dias", "Este mês" (default), "Personalizado"; inclusive of end day; invalid range shows warning; empty result shows "Sem dados no período selecionado".

## Decisions, constraints & rationale

- **Supabase schema is the single source of truth.** Never alter the database or create migrations; only adjust project code to match schema. Views are read-only sources; mutations go to base tables.
- `PedidosPage` listing reads from view `vw_pedidos_resumo` (columns: id, cliente_id, cliente, data_pedido, status, observacao, qtd_itens, qtd_total, valor_total, produtos) — single query, no joins for the table. Create/edit/delete still target `pedidos` and `itens_pedido`; list reloads from view after mutations.
- All table primary keys are named `id` (not `clienteId` / `idPedido`). Corrected in `src/types/index.ts`, `ClientesPage`, `PedidosPage`, `DashboardPage`, `RelatoriosPage`.
- TypeScript types centralized in `src/types/index.ts`.
- Order statuses: `Concluído` | `Em produção` | `Pendente` | `Cancelado`.
- Stock movement types: `entrada` | `saida` | `ajuste`.
- Tables: `clientes`, `produtos`, `funcionarios`, `pedidos`, `itens_pedido`, `producao`, `gastos`, `estoque_movimentacoes`; view: `vw_pedidos_resumo`.
- Build verification (`npm run build`) expected after changes.
- **Demo mode (visitante):** flag stored in localStorage (`isDemoMode === 'true'`); bypasses authentication on protected routes. Supabase `.select()` reads remain live, but with no user_id filters/session checks. All writes are intercepted centrally in the Supabase client — no DB requests. "Sair do modo demo" clears the flag and returns to login.
- **Demo data architecture (completed):** all data is loaded once at demo entry into a shared React Context (demoContext); tab navigation performs no refetch; CRUD is 100% in-memory with temporary IDs from `crypto.randomUUID()`. Pages (Clientes, Produtos, Funcionários, Gastos, Pedidos, Produção, Estoque) read/write via the context. Stock duplication bug fixed — each loss registers exactly one movement.
- **Dashboard in demo mode:** the 4 stat cards, revenue-vs-expenses chart, expenses-by-category donut, and 3 lists are computed from in-memory data, respecting period filter and reference date.
- **Relatórios in demo mode:** datasets come from demo context instead of DB fetch; all blocks (Vendas, Produção, Estoque, Gastos) respect the period filter.
- User explicitly forbids altering existing layout, colors, texts, visual components, or functionality — only targeted logic changes. Demo mode was implemented centrally precisely to avoid touching individual page visuals.

## Open questions & assumptions

- **`vw_pedidos_resumo` was not found in the connected Supabase project** (query returned "relation does not exist"; DB appeared empty of tables). Possibly created in another project/environment — code will surface the error until pointed at the right project. Unresolved.
- Supabase RLS policies and auth flow not yet documented.
- No indication of deployment target or environment config.
- Demo mode assumes reads are permitted without an active session (no RLS blocking public SELECTs); unverified.
- Demo mode's single-load behavior means data may become stale during long sessions (no refresh mechanism); accepted for now.