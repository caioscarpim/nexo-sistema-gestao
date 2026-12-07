# NEXO

**Sistema de gestão para pequenas produções**, da modelagem do banco de dados à aplicação web funcional.

> Os dados usados neste projeto são fictícios.

📝 **Artigo completo no Medium:** [Abrir artigo](https://medium.com/@caioscarpim/nexo-desenvolvendo-um-sistema-de-gest%C3%A3o-para-pequenas-produ%C3%A7%C3%B5es-8ffd50e2c1e6?sharedUserId=caioscarpim)

---

## Sobre o projeto

Pequenas produções costumam controlar pedidos, estoque e gastos em planilhas, cadernos e mensagens. Isso gera erros de saldo, pedidos esquecidos e pouca visão do que dá lucro.

O NEXO reúne esses controles em um só sistema. O nome vem da ideia de **conexão**: cada área (pedidos, produção, estoque e gastos) está ligada às outras por meio de um banco de dados bem modelado.

A motivação para criar esse sistema veio de uma observação que fiz no meu trabalho, onde muitas informações são anotadas manualmente, o que dá pouca praticidade e dificulta ter uma visão do negócio como um todo.

A partir disso, decidi colocar meus conhecimentos em prática, pesquisar e aprender o que precisasse para criar uma solução para um problema que enxerguei.

**Obs**: o projeto foi focado no estudo e prática das minhas habilidades, não foi apresentado ao dono do negócio.

## O que o sistema controla

- **Clientes e pedidos**, com os itens de cada pedido e o status (Pendente, Em produção, Concluído ou Cancelado)
- **Produtos**, com categoria, peso, unidade de medida e preço
- **Produção**, registrada por funcionário, produto e data
- **Estoque**, com entradas, saídas e ajustes
- **Gastos**, organizados por categoria
- **Painel de indicadores**, com receita, gastos, lucro, margem, ticket médio, produção, perdas, pedidos em andamento e produtos com estoque baixo, comparados com o período anterior

## Telas do sistema
Clique para ver cada tela:

[Tela inicial com dashboard](imagens-nexo/tela-dashboard-nexo.png)

[Lista de Clientes Cadastrados](imagens-nexo/tela-clientes-nexo.png)

[Lista de Produtos](imagens-nexo/tela-produtos-nexo.png)

[Funcionários, ativos e inativos](imagens-nexo/tela-funcionarios-nexo.png)

[Pedidos (Em produção, Pendentes, Cancelados e Concluídos)](imagens-nexo/tela-pedidos-nexo.png)

[Histórico de Produção por funcionários](imagens-nexo/tela-producao-nexo.png)

[Estoque Atual por Produto, logo abaixo o Histórico de Movimentações](imagens-nexo/tela-estoque-nexo.png)

[Indicadores de gastos por categoria, logo abaixo Histórico de Gastos](imagens-nexo/tela-gastos-nexo.png)

[Relatórios, com indicadores e gráficos divididos por seções (Vendas, Produção, Estoque e Gastos)](imagens-nexo/tela-relatorios-nexo.png)


## Destaques técnicos

### Regras de estoque dentro do banco

O saldo de estoque nunca é digitado à mão: ele é calculado a partir das movimentações, e as movimentações são geradas por **triggers** no PostgreSQL. Assim, a regra vale para qualquer tela ou ferramenta que use o banco.

| Evento | O que o banco faz |
| --- | --- |
| Uma produção é registrada | Cria uma **entrada** de estoque. Se a produção for alterada ou excluída, a entrada acompanha. |
| Um pedido é marcado como **Concluído** | Gera uma **saída** de estoque para cada item do pedido. |
| Um pedido muda de status, perde um item ou é excluído | As saídas daquele pedido são refeitas ou removidas, sem duplicar nada. |
| Alguém tenta registrar uma saída maior que o saldo | A operação é **bloqueada** com a mensagem "Estoque insuficiente". |

### Integridade dos dados

- Chaves primárias e estrangeiras em todas as relações.
- Restrições (`CHECK`) que impedem quantidade menor ou igual a zero em movimentações e aceitam só os tipos `entrada`, `saida` e `ajuste`.

### Views e funções para os relatórios

- **Views:** resumo de cada pedido (cliente, itens, valor total e produtos), pedidos em andamento (com dias em aberto) e situação do estoque de cada produto.
- **Situação do estoque:** calculada pela venda média dos últimos 30 dias e classificada em *Normal*, *Baixo*, *Crítico*, *Sem giro* ou *Sem estoque*.
- **Funções do painel:** indicadores gerais, série de receita, gastos e produção (por dia, semana ou mês), gastos por categoria, produção por funcionário, clientes e produtos que mais vendem.

## Modelo do banco de dados

O banco tem 8 tabelas: `clientes`, `pedidos`, `itens_pedido`, `produtos`, `funcionarios`, `producao`, `estoque_movimentacoes` e `gastos`.

![Diagrama do banco de dados](database/nexo-diagrama-banco.png)

O SQL completo (tabelas, views, funções e triggers) está em [`database/schema.sql`](database/schema.sql).

## Tecnologias

| Área | Tecnologia |
| --- | --- |
| Banco de dados | Supabase (PostgreSQL), com SQL, views, funções e triggers em PL/pgSQL |
| Linguagem da aplicação | TypeScript |
| Estilo | Tailwind CSS |
| Build e execução | Vite |
| Construção da aplicação | Bolt.new (IA) |

## Como o projeto foi desenvolvido

Eu pensei em tudo que um negócio precisa controlar (clientes, pedidos, produtos, produção, estoque e gastos) e, a partir disso, defini as tabelas e as relações entre elas no Supabase.

A aplicação foi construída com apoio do Bolt.new, uma ferramenta de IA que gera o código a partir de descrições. Eu mudei o layout para um design que me agradava mais.

As regras de negócio do banco (triggers e funções) vieram de pesquisa e de sugestões de IA, mas a necessidade partiu de mim: percebi que o estoque ficava negativo e não tinha controle. Fui aprendendo com a IA como resolver isso e criei as regras de entrada, saída e bloqueio de estoque.

Testei o sistema em cada detalhe, e foi nesses testes que encontrei os problemas, pesquisei e corrigi.

## O que aprendi

- Aplicar regras de negócio no banco de dados com triggers e funções, na prática, para ter mais controle sobre os dados
- Testar um sistema funcionalidade por funcionalidade e pesquisar a solução de cada problema encontrado
- Usar uma ferramenta de IA (Bolt.new) para criar um sistema web, algo que eu nunca tinha feito antes

## Próximos passos

- Disponibilizar uma demonstração online com acesso seguro, para que as pessoas possam ver o sistema funcionando sem alterar os dados
- Usar os dados do sistema em projetos de análise de dados

## Autor

- [GitHub](https://github.com/caioscarpim)
- [LinkedIn](https://www.linkedin.com/in/caioscarpim)
- [Artigo no Medium](https://medium.com/@caioscarpim/nexo-desenvolvendo-um-sistema-de-gest%C3%A3o-para-pequenas-produ%C3%A7%C3%B5es-8ffd50e2c1e6?sharedUserId=caioscarpim)
