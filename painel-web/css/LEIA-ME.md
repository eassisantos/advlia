# CSS do painel web

O arquivo servido é `painel-web/publico/estilo.css`, **montado** a partir dos pedaços desta pasta (`NN-nome.css`, na ordem
do número). Edite aqui e rode `npm run css`; o teste `css-modular` falha se o `estilo.css` ficar fora de dia.

A ordem é a cascata: quem vem depois vence. Regra nova vai no pedaço da tela; não anexe no fim do último arquivo.
Os valores de cor, raio e medida ficam em `publico/tokens.css`.

| Pedaço | O que tem |
|---|---|
| 01-base | reset, barras de rolagem, casca (trilho, coluna, topo) |
| 02-pecas-e-funil | peças comuns, filtros, Funil, relatórios, Ajustes |
| 03-atendimento-caso-aprovacoes | Conversas, Caso, Aprovações |
| 04-gaveta-movimento-celular-agenda | diálogo, gaveta do caso, movimento, telas médias e celular, agenda |
| 05-hoje-e-ajustes | Hoje, cartões, mover caso, equipe do caso |
| 06-contraste-e-correcoes | contraste entre áreas, Kanban, execuções, conversa com especialista |
| 07-marketing | Marketing › Anúncios |
| 08-lia-e-acrescimos | Lia e os acréscimos posteriores |
| 09-lista-de-casos-e-tabelas | lista de casos, colunas ajustáveis, quadros de tabela |
| 10-auditoria-de-ux | auditoria de UX de 04/12/2026 |
| 11-juridico-e-revisoes | Jurídico, editor de modelo e as revisões visuais de 06/12/2026 |

Lote 2 (feito na 0.135.1): saíram as declarações que uma regra posterior, com o mesmo seletor, já sobrescrevia (61
declarações e 14 regras inteiras; 28 de 30 capturas de tela ficaram idênticas byte a byte e as outras 2 só variam por
ruído de renderização) e os acréscimos soltos do fim do último pedaço foram fundidos nas regras de origem.

Para achar o que ainda se sobrepõe: o mesmo `data-slot` aparece em vários pedaços (as regras de `@media` ficam de fora de
propósito). Antes de mexer, tire capturas das telas e compare depois: a cascata não perdoa.

Próximo (lote 3 em diante): dividir o `publico/app.js` por tela.
