# CSS do painel web

O arquivo servido é `painel-web/publico/estilo.css`, **montado** a partir dos pedaços desta pasta (`NN-nome.css`, na ordem
do número). Edite aqui e rode `npm run css`; o teste `css-modular` falha se o `estilo.css` ficar fora de dia.

A ordem é a cascata: quem vem depois vence. Regra nova vai no pedaço da tela; não anexe no fim do último arquivo.
Os valores de cor, raio e medida ficam em `publico/tokens.css`.

| Pedaço | O que tem |
|---|---|
| 01-base | reset, barras de rolagem, casca (trilho, coluna, topo) |
| 02-pecas | peças comuns e filtros |
| 03-funil-e-relatorios | Funil e relatórios |
| 04-ajustes-agenda-e-menu-da-conta | Ajustes, agenda e menu da conta |
| 05-backlog-do-liderhub | itens do backlog do LíderHub |
| 06-atendimento-caso-aprovacoes | Conversas, Caso, Aprovações |
| 07-gaveta-movimento-celular-agenda | diálogo, gaveta do caso, movimento, telas médias e celular, agenda |
| 08-hoje-e-ajustes | Hoje, cartões, mover caso, equipe do caso |
| 09-contraste-e-correcoes | contraste entre áreas, Kanban, execuções, conversa com especialista |
| 10-marketing | Marketing › Anúncios |
| 11-lia | Lia |
| 12-ajustes-listas-e-agenda | listas de Ajustes e agenda |
| 13-conversas-e-itens-do-liderhub | Conversas e itens do LíderHub |
| 14-modelos-editor-e-folha | editor de modelo e folha |
| 15-tabelas-filtros-toque-e-online | tabelas, filtros, toque e Online agora |
| 16-lista-de-casos-e-tabelas | lista de casos, colunas ajustáveis, quadros de tabela |
| 17-auditoria-de-ux | auditoria de UX de 04/12/2026 |
| 18-juridico-e-revisoes | Jurídico, editor de modelo e as revisões visuais de 06/12/2026 |
| 19-padrao-visual | as peças unificadas de `docs/padrao-visual.md`; é o último de propósito |

Lote 2 (feito na 0.135.1): saíram as declarações que uma regra posterior, com o mesmo seletor, já sobrescrevia (61
declarações e 14 regras inteiras; 28 de 30 capturas de tela ficaram idênticas byte a byte e as outras 2 só variam por
ruído de renderização) e os acréscimos soltos do fim do último pedaço foram fundidos nas regras de origem.

Para achar o que ainda se sobrepõe: o mesmo `data-slot` aparece em vários pedaços (as regras de `@media` ficam de fora de
propósito). Antes de mexer, tire capturas das telas e compare depois: a cascata não perdoa.

Lote 3 (0.145.0, 07/12/2026): os pedaços 02 e 08, os maiores, foram cortados entre regras, de 11 para 18 pedaços,
sem mudar a ordem; o `estilo.css` ficou idêntico byte a byte.
