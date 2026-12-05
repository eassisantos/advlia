# Demanda: painel web do ADV com padrões de um CRM jurídico

Pedido do dono, 01/12/2026, repassado pela conta `claude` à `claude1`. **Uso interno do escritório, sem
comercialização.**

## 1. Objetivo

Construir o painel web do ADV (já planejado em `docs/painel-web-stack.md`) aproveitando os **padrões de interface e de
fluxo** do LíderHub, um CRM de atendimento jurídico estudado em detalhe. O LíderHub é bom no balcão (caixa de entrada,
funil, agente de IA, contrato pelo celular) e fraco no jurídico; o ADV é o contrário. O painel junta os dois.

Referência de interface, sem dados de cliente: `/mnt/dados/projetos/internos/conhecendomike/referencia-ui/`
(comece pelo `LEIA-ME.md`).

## 2. Decisões que continuam valendo

As de `docs/painel-web-stack.md`: Node 22 `node:http` sem dependências, HTML/JS estático sem build, SSE, rede local ou
Tailscale, sem banco, sem nuvem de terceiros para dado de cliente, **escrita só pelos comandos `adv`**, aprovação com
hash SHA-256 e registro de quem aprovou. O LíderHub usa React, Tailwind e shadcn: **reproduza os padrões em CSS puro**,
com tokens próprios. Pode adotar a convenção `data-slot="…"` em cada peça (ajuda teste e estilo).

## 3. O que aproveitar do estudo

| Padrão | Onde está na referência | Como fica no ADV |
|---|---|---|
| Casca: trilho 64 px + coluna da seção 224 px + cabeçalho 48 px | `00` §2, `01` §3.1 | Seções: Escritório, Atendimento, Casos, Prazos, Aprovações, Configurações |
| Funil em Kanban, Lista e Relatório; filtros; período por criação ou ganho; tempo parado | `01` §4.1 | Colunas = **fases do ADV** (contato → … → encerrado), portões de aprovação marcados |
| Caixa de entrada em 3 colunas (lista 280 · conversa · painel 360), status IA/aberta/pendente | `02` | Fila de transferência do `adv whatsapp`; painel lateral = resumo do caso (`adv caso resumo`) |
| Balões, separador de dia, tiques de leitura, evento de sistema, nota interna | `02` | Mesmo vocabulário; texto do cliente sempre com `textContent` |
| Diálogos curtos ("só o mínimo"): Novo contato pede só o telefone; Nova atividade pede título e data | `01` §4.1–4.2 | Novo caso, nova anotação, adiar prazo |
| Estados vazios com prévia fantasma e uma ação | `01` §4.6 | Todas as listas |
| Tokens semânticos com 4 variações por estado (`-ink`, `-tint`, `-line`, `-soft`) | `00` §3 | Prazo urgente, aprovação pendente, assinado, documento novo |
| Barra de ações em massa flutuante | `01` §3.4 | `adv lote` sobre os casos marcados |
| Assistente em painel lateral que empurra o conteúdo, com perguntas em etapas | `01` §4.4 | Opcional, fase futura: o Claude pelo `servidor/mcp.js` |
| Animações discretas e `prefers-reduced-motion` | `03` | Só o necessário: entrada de diálogo, chegada de mensagem, alerta |
| API: cursor, `Idempotency-Key`, erro `{code, message, details}` | `04` | Formato das respostas do servidor do painel |

## 4. O que não fazer
- Copiar marca, logo, nome, cores de marca ou o CSS do LíderHub. Identidade própria: pedir ao EDM.
- Usar dados reais: só o escritório de teste e casos fictícios (regra da `claude1`).
- Enviar mensagem ao cliente pelo painel sem a aprovação da advogada, ou mostrar nome e conversa em log, URL ou
  notificação.
- Usar a API não oficial do WhatsApp: o painel segue o caminho do `whatsapp/` (API oficial).

## 5. Twenty CRM: descartado (decisão do dono, 01/12/2026)
O painel web do ADV ocupa o lugar do **Twenty CRM**. Não planeje integração nem migração com o Twenty. Desligar o
Twenty em produção e os workflows do n8n que dependem dele (alertas de prazo, geração de documentos com ZapSign) é
tarefa da conta `claude`, fora desta demanda; as funções que eles cumprem (prazos na agenda, contrato para assinar)
precisam existir no ADV ou no painel antes do desligamento.

O `internos/crms/crmjuprev-v01` é **outro projeto de CRM, independente** (decisão do dono, 01/12/2026): o painel não
o substitui nem se integra a ele.

## 6. Fases sugeridas (encaixadas no plano de 3 fases do `painel-web-stack.md`)

| Fase | Entrega | Prova de que funcionou |
|---|---|---|
| 0. Protótipo | Identidade (EDM) e 4 telas estáticas com dados fictícios: Escritório (funil por fase), Fila e conversa, Caso, Aprovações | O dono aprova o visual no navegador e no celular |
| 1. Só leitura | Casca, funil por fase, prazos, fila e conversa do WhatsApp, documentos por caso | Os números batem com `adv painel --json` no escritório de teste |
| 2. Aprovações | Aprovar proposta e contrato com hash, assumir, devolver, resolver | Registro igual ao de `adv whatsapp aprovar` |
| 3. Alertas | SSE com eventos e sons por tipo, estado de assinatura e de backup | Cada evento fictício toca o som certo |

## 7. Primeiro passo
Ler a referência (`LEIA-ME.md` e `01`), propor ao dono a lista de telas e o mapa da casca, e só então começar a fase 0.

## 8. Decisões do dono (01/12/2026)

Proposta de telas e casca **aceita**:
- casca com trilho de 64 px, coluna da seção de 224 px e cabeçalho de 48 px;
- seções Escritório, Atendimento, Casos, Prazos, Aprovações e Configurações;
- telas T1 a T11, das quais T1 a T4 formam a fase 0.

Também ficou decidido:
- **Kanban:** colunas de 240 px em 4 blocos recolhíveis (Entrada, Preparação, Processo, Encerrado). O funil do
  atendimento (9 fases do WhatsApp) fica só na seção Atendimento.
- **Sem arrastar cartão.** A etapa avança pelo arquivo da etapa e pelo portão decidido, e o cartão leva à ficha.
- **"Remarcar ação"** no lugar de "adiar prazo". Prazo processual não se adia; ele só aparece, com o aviso de conferir.
- **EDM depois.** A fase 0 usa tokens provisórios (`painel-web/prototipo/fonte/tokens.css`).

Fase 0 entregue em `painel-web/prototipo/` (veja o `LEIA-ME.md` de lá). Falta a aprovação do dono no navegador e no
celular.

**Fase 1 (01/12/2026).** O dono escolheu construir o painel novo dentro do plugin, sem dependências, em vez de reformar o
painel-claude (Next.js). O `/adv` continua abrindo o painel-claude até o novo cobrir tudo. A fase 1 está em
`painel-web/servidor.mjs` (veja `painel-web/LEIA-ME.md`):
- login por pessoa;
- funil por etapa, com a meta de dias da etapa;
- fila e conversa do WhatsApp;
- ficha do caso com documentos, prazos, agenda, decisões e histórico;
- aprovações para ler, com o SHA-256 de cada arquivo.

Tudo é lido por `adv painel --web --json` e pelos outros comandos. O teste `painel-web-servidor` compara os números com o
`adv painel` num escritório fictício. Falta testar no escritório de teste da conta `claude` e no celular do dono, atrás de
HTTPS.

Ponto aberto para a fase 2 (resolvido na 0.42.0, veja abaixo): os portões 2 e 3 não têm comando próprio no `adv`. Hoje são uma anotação em
`decisoes.md`, e o painel precisa de um comando que registre quem aprovou e o hash. Nem o `adv whatsapp aprovar` nem o
`adv peca contratacao --aprovar` gravam o hash hoje (só quem e quando).

**Resolvido (0.42.0, decisão do dono de 01/12/2026):**
- Os portões 2 e 3 ganharam comando próprio: `adv caso aprovar --portao 2|3 --decisao aprovar|assinar|devolver`.
- Toda aprovação da advogada grava em `aprovacoes[]` do `caso.json` o SHA-256 de cada arquivo lido e do conjunto. Vale
  para a decisão de viabilidade, os portões, o pacote de contratação e a proposta ou contrato do WhatsApp.
- Com `--hash`, que o painel sempre passa, uma aprovação de arquivo que mudou depois de mostrado é recusada.
- O painel só volta a pedir uma aprovação se o arquivo mudou depois da decisão.

**Fase 2 (0.43.0).** O painel grava pelos comandos `adv`, por uma lista fechada (`painel-web/servidor/acoes.mjs`):
- aprovar, decidir e devolver portões e o pacote de contratação, só a advogada, com o hash da tela;
- assumir, devolver e resolver no WhatsApp;
- sugestão de resposta;
- anotar e remarcar, num caso ou em lote;
- Registro das decisões.

A prova: o teste `painel-web-acoes` compara o registro feito pelo painel com o feito pelo terminal.

Ficam no `adv`: novo caso, organizar documentos e gerar resumo. O `/adv` segue abrindo o painel-claude até o novo ter
agenda, produção e a conversa com a equipe.

**Agenda e produção (0.44.0, pedido do dono de 01/12/2026: antes dos alertas).** Ficaram iguais às do painel-claude:
- **Agenda de 14 dias:** confirmar data da vigia, avisos de 7 e 1 dia, realizado, conferir e cumprir prazo, prévia e
  envio ao Google Agenda (envio só a advogada).
- **Prazos:** as listas Vencidos e urgentes, Próximos e Sem conferência.
- **Produção completa.**

Para o `/adv` trocar de painel ainda faltam a tela Hoje, a conversa com a equipe (Claude) e as configurações editáveis.

**Tela Hoje e roteiro de teste (0.45.0).** A ordem combinada com o dono em 01/12/2026: Hoje → teste na conta `claude` →
trocar o `/adv` → alertas → configurações → conversa com a equipe (talvez nunca).
- **Hoje** é a tela de entrada: números do dia, "Foco agora" e cartões.
- **`node painel-web/servidor.mjs conferir`** compara o painel com o `adv` no escritório, só com contagens.
- O roteiro de teste para a conta `claude` está em `docs/painel-web-teste-conta-claude.md`.

**Fase 1 completa e troca do `/adv` (0.46.0 e 0.47.0).** O `/adv` liga e abre este painel (porta 8787) no lugar do
painel-claude. Ficaram prontas as telas da fase 1 que ainda mostravam "Esta tela entra na fase…":
- **Prazos › Intimações (DJEN)** (T7): o que a vigia já leu, sem rede. Mostra a última leitura, os avisos de 30 dias
  (as intimações SEM CASO em destaque) e os prazos abertos que vieram do diário.
- **Funil › Relatório por período**: últimos 30 ou 90 dias, este mês ou personalizado, contando por entrada (criação
  do caso) ou por encerramento.
- **Ajustes › Escritório, Pessoas e papéis, Metas e limites**: só leitura, com o comando `adv config` de cada linha.
  A edição fica para as configurações editáveis (feita na 0.76.0: ações `ajuste_escritorio` e `ajuste_atendimento`).

Continuam fora da fase 1, por decisão: novo caso, organizar documentos e gerar resumo, que ficam no `adv`. Alertas e
sons, e o estado do backup e da assinatura, são da fase 3.


**Layout do LíderHub, parte 1 (0.48.0).** O layout de todas as telas do LíderHub foi levantado, só a estrutura e sem
dado de cliente, em `internos/conhecendomike/referencia-ui/05-layout-completo-por-tela.md`, com a tabela "Como isto
entra no painel do ADV". Entraram:
- o Caso em painel lateral de 880 px sobre a tela de onde veio, com abas e coluna de campos;
- no Kanban, a régua de etapas no card e o rodapé da coluna com agregado.

Na 0.49.0 entraram os filtros em popover de 2 níveis e as visualizações salvas (só no navegador).

Na 0.50.0, o Relatório com abas (Visão geral, Equipe, Desfechos), a partir de uma gravação da navegação do dono
(`06-gravacao-relatorio.md`).

Na 0.51.0, os Ajustes no padrão de página das Configurações e os **Alertas e sons** (som por evento com ▶ Testar,
só no navegador), a partir da segunda gravação (`07-gravacao-configuracoes.md`).

Na 0.52.0 entraram a grade Semana | Mês na Agenda, o sino de notificações e o menu da conta (tema em 3 botões).

Na 0.53.0, nas Conversas o escopo Todas | Minhas, a busca e a ordem, e na Lista as colunas visíveis.

Na 0.54.0, Caso › Contrato, as lacunas marcadas nas Aprovações e a régua "até onde a assistente vai".

Na 0.55.0, os percentis na Produção e os diálogos no padrão "Nova atividade".

A partir daqui, a fila é o `docs/painel-web-backlog-liderhub.md`: o que o dono explorar no LíderHub entra lá,
numerado e sem repetir, e sai em lotes de 50 ou mais.
