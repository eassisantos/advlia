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

Próximo passo (lote 2): tirar das regras duplicadas as que se sobrescrevem (ex.: `agenda-lista` está em 4 lugares) e
levar cada regra para o pedaço da sua tela.
