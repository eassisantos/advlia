# JavaScript do painel web

O arquivo servido é `painel-web/publico/app.js`, **montado** a partir dos pedaços desta pasta (`NN-nome.js`, na ordem do
número). Edite aqui e rode `npm run js`; o teste `js-modular` falha se o `app.js` ficar fora de dia ou deixar de ser
JavaScript válido. Nunca edite o `app.js` direto.

**Os pedaços não são módulos.** Juntos formam um único bloco `(() => { … })()` que compartilha o estado (`D`, `N`, `E`,
`SESSAO`, os helpers `el`, `botao`, `popoverEm`, `selo`…). O primeiro abre o bloco e o último fecha, então um pedaço
sozinho não é JavaScript válido. A divisão serve para achar e mexer no código por tela, sem mudar nada do que roda.

| Pedaço | O que tem |
|---|---|
| 01-base-e-utilidades | modo (protótipo ou servidor), estado, máscara de dados sensíveis, helpers de DOM |
| 02-dialogo-e-avisos | aviso flutuante, diálogos, popovers, selos |
| 03-navegacao-casca-e-conteudo | rotas, casca (trilho, coluna, topo), notificações |
| 04-equipe-de-ia | Especialistas, Execuções, Automações |
| 05-filtros-funil-e-relatorio | filtros na URL, Funil, visões salvas, Relatório |
| 06-atendimento | Conversas, relatório do atendimento, gaveta |
| 07-caso | o caso aberto |
| 08-hoje-agenda-e-producao | Hoje, Agenda e prazos, Produção |
| 09-aprovacoes-como-funciona-e-intimacoes | Aprovações, Como funciona, intimações do DJEN |
| 10-ajustes | Ajustes, ajustes editáveis, alertas e sons |
| 11-uso-de-ia-documentos-e-primeiros-passos | Uso de IA, Documentos, notificações, primeiros passos |
| 12-modelos-de-pecas | Modelos de peças e o editor de modelo |
| 13-ajuda-e-utilitarios | ajuda, avisos, cartão da pessoa, busca, atalhos |
| 14-lia | Lia, a assistente do painel |
| 15-desenho | ícones e desenho |
| 16-marketing | Marketing › Anúncios e a equipe do EMA |
| 17-modo-servidor | ler, atualizar e sair no modo servidor |

Próximo passo (lote 4): módulos ES de verdade, por tela, começando pelos pedaços que menos dependem do estado
compartilhado (`15-desenho`, `13-ajuda-e-utilitarios`). Só vale se o estado compartilhado for isolado antes.
