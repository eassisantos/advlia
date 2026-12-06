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

## O que já é módulo de verdade (lote 4)

`painel-web/publico/util.js` guarda as 176 declarações do painel que **não dependem de estado, de DOM nem de rede**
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
