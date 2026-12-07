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
| 03-dialogo-acoes-do-caso | diálogos das ações do caso (mover, devolver, campos) |
| 04-navegacao-casca-e-conteudo | rotas, casca (trilho, coluna, topo), notificações |
| 05-equipe-de-ia | Especialistas, Execuções, Automações |
| 06-filtros-na-url | filtros na URL (`lerDaUrl`, `gravarNaUrl`), vazio e tela não encontrada |
| 07-funil-e-visoes-salvas | Funil, filtros em 2 níveis e visões salvas |
| 08-kanban-e-tabela-de-casos | Kanban, cartões, tabela de casos e exportação CSV |
| 09-relatorio-do-funil | Relatório do funil (Visão geral · Equipe · Perda) |
| 10-atendimento-filtros-e-lista | Conversas: filtros salvos e lista |
| 11-atendimento-relatorio | relatório do atendimento (Visão geral · Satisfação · Motivos) |
| 12-atendimento-gaveta | gaveta do atendimento (Eventos · Mensagens, ficha) |
| 13-atendimento-tela-e-lote | tela Atendimento e ações em lote |
| 14-atendimento-conversa-e-mensagens | conversa e mensagens, menus e emojis |
| 15-atendimento-envio-e-compositor | janela de 24 h, fila de envio e compositor |
| 16-atendimento-painel-do-contato | painel do contato, fechamento e apagar contato |
| 17-atendimento-resumo-do-caso | resumo do caso, arquivos e leitor na conversa |
| 18-caso-tela-e-pedidos | o caso aberto: cabeçalho, abas e pedidos à equipe |
| 19-caso-especialista-e-campos | conversa com o especialista e os campos do caso |
| 20-caso-documentos-e-edicao | documentos, arquivos e edição de itens do caso |
| 21-caso-prazos-contrato-e-linha | prazos, contrato e linha do tempo do caso |
| 22-hoje | Hoje |
| 23-agenda-e-prazos | Agenda e prazos |
| 24-producao | Produção |
| 25-aprovacoes-como-funciona-e-intimacoes | Aprovações, Como funciona, intimações do DJEN |
| 26-ajustes-base-pessoas-e-metas | Ajustes: base, lixeira, escritório, pessoas e metas |
| 27-ajustes-alertas-e-sons | alertas e sons |
| 28-ajustes-atendimento | ajustes do atendimento (Lia, roteiros, propostas padrão) |
| 29-ajustes-integracoes-e-chaves | integrações, canais do WhatsApp, chaves e guias |
| 30-ajustes-automacoes-rotinas-e-conta | automações, backup, rotinas e conta (duas etapas) |
| 31-uso-de-ia-documentos-e-primeiros-passos | Uso de IA, Documentos, notificações, primeiros passos |
| 32-modelos-lista-e-galeria | Modelos de peças: lista e galeria |
| 33-modelos-folha-e-blocos | folha do editor: campos, blocos e condicionais |
| 34-modelos-editor | editor de modelo |
| 35-modelos-previa-timbrado-e-impressao | prévia, papel timbrado e impressão |
| 36-modelos-contratos | contratos |
| 37-modelos-contatos-mensagens-e-agendadas | contatos, mensagens e agendadas |
| 38-ajuda-e-utilitarios | ajuda, avisos, cartão da pessoa, busca, atalhos |
| 39-lia | Lia, a assistente do painel: estado e tela |
| 40-lia-conversa-e-propostas | conversa da Lia e as propostas que ela faz |
| 41-lia-anexos-ditado-e-mencoes | anexos, ditado e menções na Lia |
| 42-desenho | ícones e desenho |
| 43-marketing-anuncios | Marketing › Anúncios |
| 44-marketing-equipe-e-pacote | equipe do EMA e pacote da campanha |
| 45-modo-servidor | ler, atualizar e sair no modo servidor |

Lote 5 (06/12/2026): os quatro pedaços acima de mil linhas (funil/relatório, atendimento, ajustes e modelos) foram
cortados entre declarações em 19 pedaços novos, sem mudar uma linha de código (o `app.js` ficou idêntico byte a byte).

Lote 6 (0.145.0, 07/12/2026): o caso, a Lia, o marketing, Hoje/Agenda/Produção e o diálogo foram cortados do mesmo
jeito, de 36 para 45 pedaços, e a numeração refeita em sequência; o `app.js` ficou idêntico byte a byte.

## O que já é módulo de verdade (lote 4)

`painel-web/publico/util.js` guarda as 206 declarações (176 no lote 4, mais 30 no lote 5) do painel que **não dependem de estado, de DOM nem de rede**
(formatadores de data, dinheiro e texto, filtros da URL, tabelas de nomes, textos das telas). É um script clássico que
expõe `AdvUtil` (mesmo padrão do `folha-md.js`) e o `app.js` o recebe numa desestruturação no começo do bloco. Por isso
roda no Node: o teste `util-painel` carrega o arquivo sem `window` nem `document`, e falha se alguém puxar o estado
(`D`, `N`, `E`, `LIA`) ou o navegador para dentro dele.

Regra para decidir onde uma função mora: se ela lê ou grava `D`, `N`, `E`, `LIA` ou mexe no documento, fica nos pedaços do
`app.js`; se só recebe valores e devolve valores, vai para o `util.js` (e entra na desestruturação do `app.js`).
Ao criar um nome novo no `util.js`, exporte-o no fim do arquivo e inclua-o na linha `const { … } = AdvUtil;`.

Os outros 633 itens (as telas) dependem do estado compartilhado. Torná-las módulos exigiria passar o estado por um objeto
único (contexto) em vez de variáveis do bloco: é o próximo degrau, e só vale se um dia for preciso testar uma tela
sozinha. Hoje o ganho de manutenção está nos pedaços por tela e no `util.js` testável.
