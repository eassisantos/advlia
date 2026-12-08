# Changelog

## 0.153.0 — 08/12/2026

- Prazo mostra sempre a data, além de "hoje", "amanhã" ou "venceu"; o estimado aparece escrito, no lugar do "~".
- Ficha do caso: número do processo e do requerimento, com botão de copiar (só na ficha, nunca na leitura geral do
  painel); a próxima ação e o prazo aparecem uma vez, no primeiro cartão, e as conversas vêm depois.
- A tela fala a língua do escritório: conferência sem nome de arquivo ou de campo, aprovação com o nome do documento,
  comando recolhido em "Detalhes técnicos" e plurais por extenso, sem "(s)".
- Área de clique mínima de 24 px nos links e botões de texto; a coluna do caso mais larga na tela grande.
- Agenda, vista Semana: os prazos da faixa "dia inteiro" não são mais esmagados em tela baixa; compromisso antes das 7h
  ou depois das 21h aparece na hora certa; compromissos que se cruzam ficam lado a lado.
- Agendar o mesmo tipo no mesmo dia em outra hora não apaga mais o compromisso anterior.

## 0.152.0 — 08/12/2026

- Conversas: recolher a lista não esconde mais a conversa; a lista vira uma faixa de avatares.
- Todas as páginas usam a largura inteira, inclusive a Semana e a Lista da agenda e os Ajustes.
- Padrão visual unificado (`docs/padrao-visual.md`, teste `padrao-visual`): campos e buscas com a mesma aparência, escolha
  e filtro marcados preenchidos, título de página no mesmo lugar, números de 24 px, sombra em todos os cartões, linha de
  tabela acesa por inteiro e a barra de título até a borda. Cores, raios e tamanhos de fonte só por token.
- Mais contraste nos dois temas: fundo mais escuro que os cartões, bordas e texto de apoio mais fortes, menu lateral
  escuro no tema claro, sombra em cartões e botões e a opção marcada preenchida.
- Hoje: a Ajuda fica no fim em links simples, sem cartão nem efeito de botão.

## 0.151.5 — 08/12/2026

- Sino do topo: sempre o sino simples; o aviso novo continua marcado pelo número vermelho.

## 0.151.4 — 08/12/2026

- Hoje: a Ajuda saiu da coluna da direita e ocupa a largura do conteúdo, abaixo das colunas.

## 0.151.3 — 08/12/2026

- Aba do navegador com ícone (provisório, as letras "ADV", até a marca ficar pronta).
- Celular, Hoje: o botão "Ver mais" voltou a mostrar o texto, não só a seta.
- Ícones que passavam a ideia errada: Atualizar agora, Modelos de peças, Sem conferência e, no especialista, Respostas e
  Execuções.

## 0.151.2 — 08/12/2026

- `scripts/conectar-whatsapp.sh`: liga o WhatsApp pela Evolution no Docker (gera as senhas, grava no `.env` e no arquivo
  das chaves, sobe os containers e diz o que falta). Ler o QR Code continua com a pessoa.
- Evolution API v2.2.2 → v2.3.8, fixada por digest: com a v2.2.2 o QR Code não era gerado (conferido em 08/12/2026).
- `DOCKER.md` e `.env.example`: as variáveis do WhatsApp precisam estar também no arquivo das chaves; o guia antigo só
  citava o `.env`, que o painel não lê, e mandava criar a instância à mão.
- O script recusa um `adv-painel` criado com `docker run` ou por outra pasta (o Compose usaria outros volumes);
  `DOCKER.md`, "Painel criado com `docker run`", diz como passar.
- A pasta `segredos/` (senha do painel, chaves) fica fora do git, da imagem Docker e dos pacotes; também ficam de fora as
  cópias do `.env` e o `docker-compose.override.yml`.

## 0.151.1 — 08/12/2026

- **Painel, `#/lia`:** ao abrir o endereço da Lia em tela cheia direto, ou quando o painel se atualizava com ela aberta, a
  tela de trás virava "Página não encontrada". Agora fica a última tela vista (ou o Hoje).
- **Respostas da IA formatadas:** a conversa com especialista e o "Resumo da equipe" do andamento mostravam o Markdown cru
  (`**`, crases, tabelas em barras). Agora usam a mesma formatação da Lia.
- **Gestão › Uso de IA:** quantidade e valor em US$ saíam cortados na borda do cartão.

## 0.151.0 — 08/12/2026

**Pendências da auditoria do uso do Claude** (`docs/auditoria-uso-do-claude-0.150.0.md`) e item 214 do painel.
- **WhatsApp com teto de gasto:** US$ 10 por dia e 40 respostas por contato (ajustáveis; 0 = sem teto). No teto, a
  conversa vai para a fila e a pessoa é avisada uma vez. Gestão › Atendimento mostra o gasto estimado.
- **O que a pessoa diz não vai mais como instrução do sistema:** a ficha e o conteúdo dos documentos vão na mensagem dela.
- **Mudou a configuração, a conversa do modelo recomeça** com a ficha, em vez de arriscar erro da API. Depois da
  atualização, isso acontece uma vez em cada conversa.
- **Teto de gasto por dia no painel:** US$ 30 (`ADV_TETO_DIA_USD`), somando tudo o que a IA faz por ele.
- **Pedido e conversa presos ao caso:** não leem outro caso, o atendimento nem o resto do escritório. O pedido perdeu
  `dia` e `producao`, e `intimacoes` só com `--processo`.
- **Marketing:** o isolamento da 0.150.1 também escondia o `ema` instalado na conta; agora ele é achado. Sem o `ema`, o
  painel diz o que fazer. No Docker, a pasta é montada em `/ema`.
- **Caso › Conversas:** tempo da 1ª resposta (mediana dos últimos 30 dias).

## 0.150.1 — 08/12/2026

**Correções da auditoria do uso do Claude** (`docs/auditoria-uso-do-claude-0.150.0.md`), conferidas no `claude` real.
- **Especialistas voltam a funcionar no Claude Code.** `agents/*.md` estava no formato do Antigravity: o agente subia
  sem ferramenta e no modelo da conta. Agora tem `tools`, `model` e `effort` da tabela de `referencias/roteamento.md`
  (o teste `coerencia` compara). A conversa lê o caso, e o pedido chama o especialista no modelo dele.
- **Atendente do WhatsApp dentro dos limites da API.** Eram 20 campos opcionais do tipo "texto ou nulo", e a API aceita
  16. `registrar_dados_contrato` saiu do modo `strict`; o código já confere as entradas dele.
- **Resposta barrada não repete o que as ferramentas fizeram.** A correção vem depois do que já foi feito, e o modelo
  reescreve só o texto (antes, a consulta ficava marcada e a pessoa ouvia "esse horário não está livre"). "Garanto",
  "garantido" e outras formas também são barradas.
- **Pela API, recusa e resposta cortada viram erro**, não "concluída". A resposta pode ter até 16 mil tokens. Há nova
  tentativa em sobrecarga, cache, o esforço do agente e o fallback do servidor (menos no Haiku). A leitura e a busca
  avisam quando cortam. A busca é por texto, não por expressão do modelo.
- **O `claude` do painel roda isolado:**
  - Sem a configuração de quem roda o painel (conectores, plugins, regras e CLAUDE.md da conta), só com o servidor do ADV.
  - Sem chaves no ambiente: a chave da API passava na frente do login e os outros segredos iam junto.
  - `Glob` e `Grep` não liam mais fora do escritório.
  - Páginas da web só de `*.jus.br`, `*.gov.br` e `*.leg.br`.
- **A conversa com especialista roda na pasta do caso** e não lê outros casos nem os arquivos do painel. A conversa
  antiga recomeça a sessão, com o histórico.
- **Mais proteção:**
  - O marketing não lê casos, atendimento nem intimações.
  - A Lia não lê anexos de outras conversas.
  - `/run/secrets`, `/proc` e os arquivos do painel entram nas leituras reservadas.
- O coordenador dos pedidos roda em `sonnet` (antes, no modelo da conta).

## 0.150.0 — 07/12/2026

**Conectar o Claude pelo painel** (pedido do dono), sem terminal.
- Ajustes › Integrações e chaves mostra se o Claude está conectado, com **Conectar** e, no Docker, **Desconectar**.
- A Lia mostra o mesmo botão enquanto falta o login.
- Só a advogada, no próprio computador. A senha fica no site do Claude; o código não é gravado.

## 0.149.0 — 07/12/2026

**Claude CLI primeiro, API depois, também no Docker** (pedido do dono pela conta `claude`).
- A imagem traz o Claude CLI 2.1.339. O login é feito uma vez, pela pessoa, e fica num volume só dele (`adv_claude`),
  fora dos backups.
- Se o CLI falhar antes de responder, a API responde; Execuções, Uso de IA e a Lia mostram quem respondeu.
- Sem login e sem chave, a tela e o log dizem o que fazer.
- `ADV_ORCAMENTO_USD` ajusta o limite por pedido.

**Pedido à equipe com lista fechada**, nos dois caminhos:
- Antes ele podia chamar qualquer comando do `adv` (aprovar portão era proibido só pela instrução) e editar o
  `caso.json` direto. Agora decidir, aprovar, excluir, enviar e afins são recusados, e `caso.json`/`historico.jsonl`
  mudam só pelo `adv`.
- Marcar assinatura de contrato ou procuração e cumprir ou conferir prazo ficam com uma pessoa.

## 0.148.2 — 07/12/2026

**Segurança: a IA não alcança chaves nem logins** (achado ao conferir o pedido da conta `claude`).
- **Pela API (único caminho no Docker):** listar e buscar sem pasta varriam o escritório inteiro e devolviam o arquivo
  das chaves e o dos usuários do painel. Agora cada arquivo passa pela mesma permissão da leitura, e `chaves/`,
  `.painel-web/` e `.env` ficam reservados em todos os modos, também por atalho (link) ou com maiúsculas.
- **Travas do `adv`:** `--gravar=sim` passava pela proibição de gravar, e `--caso=…` com dois "=" pela checagem de
  pasta: a forma colada é recusada. Arquivo passado como argumento solto também é conferido.
- **Pelo Claude CLI:** os quatro modos negam a leitura do que é reservado (`--disallowedTools`).
- Quem rodou a IA pela API com chave gravada antes desta versão deve conferir as execuções e trocar a chave se ela
  aparecer.

## 0.148.1 — 07/12/2026

**Erros de desenho nas páginas de Ajustes** (conferidas em 1440, 1024, 900, 768 e 390 px).
- **Celular:** "Ver", "Editar" e "Escrever" (Roteiros e propostas) voltam a ter texto: botão compacto só esconde o
  rótulo quando tem ícone.
- **Tablet:** nomes das chaves e a prévia da avaliação não quebram mais letra por letra (as colunas passam a seguir a
  largura da seção); Pessoas e papéis vira cartões, sem esconder colunas.
- **Texto espremido:** cabeçalho de seção com botão e aviso de Alertas: o botão desce quando não cabe.
- **Metas:** "Terceiros (INSS, Justiça)" cabe no seletor.
- **Pessoas:** "desde" mostra a data local (de noite aparecia o dia seguinte).
- **Miúdos:** [Ver] dos roteiros alinhado, ícone do nome na Equipe, link para Pessoas no celular, nomes em português
  para as variáveis das chaves (os dois "Modelo da transcrição de áudio" agora se distinguem) e o título
  "Integrações e chaves", igual ao menu.

## 0.148.0 — 07/12/2026

**"Esqueci minha senha" na tela de entrada** (pedido do dono).
- **Recuperar:** link na entrada para `/esqueci`: usuário, um código de recuperação e a senha nova. Depois, a pessoa
  entra com ela (recuperar não entra sozinho) e as sessões abertas caem. Sem e-mail nem SMS: o ADV não envia mensagem.
- **Códigos:** Ajustes › Minha conta › Recuperar a senha gera 8 códigos de uso único, com a senha atual; aparecem uma
  vez, ficam só como hash. Quando a advogada ou o terminal definem a senha, os códigos anteriores caem.
- **Segurança:** erro igual para login que não existe; tentativas contam com as do login; a senha nova é conferida antes
  de gastar o código; a verificação em duas etapas continua valendo.
- **Sem código:** a tela explica o caminho da equipe (a advogada redefine) e o da advogada (terminal).
- **Entrada:** "Mostrar senha" e aviso de Caps Lock nas telas de entrar, recuperar e trocar a senha.

## 0.147.1 — 07/12/2026

**Sem faixa grossa à esquerda: o fundo do bloco inteiro leva a cor** (pedido do dono).
- Cartões com estado e destaques do caso, o próximo passo, a proposta aberta da Lia e os eventos da agenda deixam a faixa
  de 3 px e passam a ter fundo na cor do estado (nos blocos grandes, mistura leve de 6%, para não pesar no tema escuro,
  motivo da faixa na auditoria visual; nos eventos pequenos da agenda, 15%).
- Blocos de citação (resposta da Lia, desfecho, proposta padrão, editor de modelos): só o fundo, cantos arredondados.
- Ficam como estavam: linhas-guia de listas e passos, contorno de foco do teclado e a impressão (fundo não imprime).
- Conferido na demonstração, temas claro e escuro: cartões do caso e agenda da semana.
- **Abas da gaveta sem barra de rolagem** (pedido do dono): ela aparecia com o mouse em cima. As abas continuam rolando
  pela roda do mouse, pelo toque e pelas setas do teclado, e o esmaecido na borda mostra que há mais.

## 0.147.0 — 07/12/2026

**Os 11 achados do roteiro da Lia na conta `claude`** (`docs/resultado-conta-claude-2026-12-07.md`).
- **O que a Lia diz:**
  - as regras trazem a forma dos comandos de caso (`--caso casos/<id>`; `caso exigencias` também `--para`): ela chamava
    `caso resumo <caso>` e o `adv` respondia "Informe --caso", contado como execução com problema;
  - o que o `adv` devolve é material, não a resposta: nada de colar o relatório, comando, opção, `caso.json`, pasta ou id
    de contato; ela diz a tela do painel onde a pessoa encontra;
  - proposta só quando a pessoa pede algo para ser feito; sem pedido, no máximo uma frase oferecendo;
  - ação com data de hoje é "para hoje", não vencida.
- **`adv dia`:** "Ações vencidas" passa a ter só as de antes de hoje, como o painel (eram as de hoje também; o painel
  contava 2 e o relatório 5). As de hoje vão em "Ações para hoje" (`acoes_hoje`). Método `rotina-do-escritorio` e
  `controladoria.md` atualizados.
- **Sugestões da Lia** próprias em Casos, Documentos, Gestão e Equipe de IA (caíam nas do escritório).
- **Tela:** rótulos do Hoje em maiúsculas pequenas; resposta com linha de 21 px (14 px × 1,5; com 1,6 dava 22,4); a
  menção vira chip também no balão enviado (caso ou contato, com ícone e cor), não só na caixa.
- **Histórico:** a busca acha também pelo texto das respostas ("laudo").
- **Uso de IA:** apagar uma conversa da Lia tira a pergunta, a resposta e os passos, mas guarda o gasto (`lia_apagada`),
  e a soma não cai.
- **Agora, Uso de IA, Execuções e a ficha do especialista** releem as execuções no laço do painel (a cada 30 s, quando a
  lista tem mais de 20 s); antes ficavam com os números da primeira leitura até recarregar.
- **Iniciais:** "Equipe (teste, fictício)" vira "EQ" (era "E(": o parêntese entrava).
- Conferido num painel de demonstração com um `claude` falso (sem gasto): chip no balão, 14/21 px, busca por "laudo",
  soma igual depois de apagar e Gestão › Agora de 4 para 5 execuções sem recarregar.

## 0.146.1 — 07/12/2026

**O pacote volta a se instalar como plugin do Claude Code** (retorno da conta `claude`, 07/12/2026).
- O `adv-docker` nasceu (0.124.0) só com os manifestos do Antigravity (`plugin.json`, `hooks.json`, `mcp_config.json`
  na raiz) e o zip não tinha a `.claude-plugin/marketplace.json` que o `instalar-em-conta.sh` exige. Voltam, ao lado
  dos do Antigravity: `.claude-plugin/plugin.json` e `marketplace.json` (`adv-local`), `hooks/hooks.json` (relatório do
  dia, ao ligar e o módulo do `/adv`) e `.mcp.json` (`adv-dados`), iguais aos do `plugin-claude/adv` com a versão atual.
- `instalar-em-conta.sh` e `instalar-windows.ps1`: se o marketplace `adv-local` aponta para outra pasta, passam a
  apontar para a do pacote (antes só rodavam `update`, que relê a pasta antiga e deixava a versão velha). Provado numa
  conta temporária: 0.123.4 de `plugin-claude/adv` → 0.146.1 do pacote.
- Teste `pacote`: os dois manifestos na mesma versão do `package.json`, marketplace, ganchos e MCP com
  `${CLAUDE_PLUGIN_ROOT}`, e nada disso excluído do zip.

## 0.146.0 — 07/12/2026

**Melhorias de baixa prioridade da auditoria visual.**
- **Integrações:** um só botão azul na tela, no primeiro serviço que falta conectar; os outros "Conectar" ficam com
  contorno (eram 5 azuis lado a lado). O selo do cartão continua dizendo o que falta.
- **Estados vazios:** quando o vazio é o único conteúdo da tela (Documentos › A organizar, Casos › Arquivados,
  Aprovações › Registro, Uso de IA, a conversa sem nada escolhido), ele fica no meio do espaço, um pouco acima do
  centro, e não colado no topo com a tela em branco embaixo.
- **Cabeçalhos:** título de tela com 19 px em todas as listas, Ajustes, Gestão e Equipe (padrão medido no LíderHub; a
  saudação de Hoje continua maior). Todas as tabelas com o cabeçalho da lista de casos (sem caixa alta, na cor do
  texto, fundo cinza); Rotinas era a única sem o fundo.
- **Termos técnicos:** a impressão digital em Aprovações aparece curta ("impressão digital 1032292c…f78be7"; a
  inteira e o que ela é ficam na dica); saíram da tela `adv caso arquivar`, `ADV_EXECUTOR=1`, `ZAPSIGN_AMBIENTE` e o
  caminho `modelos/mensagens`; "sandbox" virou "modo de teste" (em Contratos, o ambiente "Teste").
- **Celular:** em Prazos o título do item cabe em até 2 linhas antes das reticências; as 5 abas de Ajustes ›
  Atendimento rolam de lado numa linha (quebravam em duas); a nota de Mensagens prontas vai no fim da lista (ficava
  presa embaixo cortando os cartões); a tabela de Produção vira cartões como as outras.
- **Pacote sem segredo:** o `.env` do compose entrava no zip (pacotes da 0.145.0 e da primeira geração da 0.146.0).
  O `npm run pacote` agora exclui os mesmos segredos do `.dockerignore` (`.env*`, chaves, certificados, `dados/`,
  `backups/`) e confere o zip depois de gerar: se algum entrar, o pacote é apagado (teste `pacote`).
- **Docker:** `docs/troca-do-container-0.146.0.md`, o passo a passo da troca 0.140.0 → 0.146.0 para a conta `claude`
  (backup do volume, troca com volta imediata).

## 0.145.0 — 07/12/2026

**Modularização dos arquivos grandes** (mesmo comportamento; os 582 testes e a fumaça passam sem mudar o que conferem).
- **Painel, JavaScript:** de 36 para 45 pedaços em `painel-web/js/` (caso, Lia, marketing, Hoje/Agenda/Produção e o
  diálogo cortados entre declarações, numeração refeita); o `app.js` montado ficou idêntico byte a byte.
- **Painel, CSS:** de 11 para 18 pedaços em `painel-web/css/`, na mesma ordem; o `estilo.css` ficou idêntico byte a byte.
- **Servidor do painel:** as rotas saíram do `servidor.mjs` (61 KB → 21 KB) para `servidor/rotas/` (`comum`, `escrita`
  com os `POST`, `leitura` com os `GET`); o `servidor.mjs` fica com a sessão, o login, a troca de senha e a linha de
  comando, monta o contexto uma vez e reexporta `PORTA_PADRAO`, `CSP` e `pedidoLocal`.
- **Ações do painel:** `servidor/acoes.mjs` (73 KB) virou a lista fechada e a conferência do papel; as ações moram em
  `servidor/acoes/` por assunto (portões e WhatsApp, caso e edição, agenda/pedidos/ajustes, rodar e integrações,
  marketing) e as validações em `acoes/comum.mjs`. Os exports de antes continuam no `acoes.mjs`.
- **Lib:** `lib/escritorio/caso.mjs` ganhou `caso-revisao.mjs` (pesquisa, peça, correções, veredito) e `caso-painel.mjs`
  (verificar, listar, painel, parecidos, arquivar, excluir); `marketing.mjs` ganhou `marketing-equipe.mjs` e
  `marketing-geracao.mjs`. As listas de fonte única continuam em `caso.mjs` e `marketing.mjs`, que reexportam as partes:
  quem importava de lá não muda.
- **Testes:** `testes/dados/fonte-do-painel.mjs` junta o código do servidor e das ações para os testes que conferem uma
  regra no texto; teste novo `modularizacao` (cada módulo carrega sozinho e as fachadas exportam tudo).
- **Auditoria da divisão:** importações sem uso tiradas, contexto só com o que cada módulo usa (nada de cópia de
  variável que muda), nenhum nome sem origem (conferido com o compilador TypeScript em modo JavaScript) e todas as rotas
  de leitura e algumas ações conferidas no servidor de demonstração sem erro 500.

## 0.144.0 — 07/12/2026

**Auditoria da Lia** (assistente do painel; `referencias/lia.md`).
- **Segurança:** só quem está logado dá instruções. Tudo o que a Lia lê (mensagens do WhatsApp, documentos, anotações,
  intimações, publicações, fontes públicas e anexos) é dado, nunca instrução; antes a regra valia só para os anexos.
- **Propostas confirmadas pelo servidor** (`/api/lia/proposta/confirmar`): ele reserva a proposta (no prazo, uma vez só,
  mesmo com duas abas), monta a ação da resposta guardada da Lia (nunca do que a tela manda), roda a ação comum do painel
  e só então marca "Feito". Antes a tela fazia a ação e depois marcava: com o prazo vencendo no meio, a ação ficava feita
  e o cartão dizia "Expirou". `/api/lia/proposta` agora só descarta. Proposta com caso que não está no painel aparece
  sem [Confirmar].
- **Executor:** a fila é conferida antes de abrir conversa nova (a recusa deixava uma conversa vazia no histórico); o
  título da conversa sai sem o "@" das menções.
- **Conversa:** a rolagem fica onde a pessoa está (Útil, passos e propostas numa resposta antiga não levam mais ao fim);
  enquanto a Lia pensa, a tela só redesenha se algo mudou; passos e cartões de pergunta abertos ou fechados continuam
  assim; o leitor de tela ouve "A Lia respondeu" uma vez, no lugar de a conversa inteira a cada 1,5 s; links
  `[texto](https://…)` e endereços soltos viram links (outra aba, `noopener`); o total da conversa só com mais de uma
  resposta; o gasto da resposta sem o ícone que parecia link.
- **@:** a primeira opção aparece marcada (é a que o Enter escolhe); dois casos ou contatos com o mesmo nome ganham o
  começo do id no rótulo; sem espaço duplo depois da menção. Microfone indisponível diz o motivo também ao leitor de tela.
- **Visual:** a tela cheia não deixa mais ver a página de trás pelas bordas; sem o título "Lia" na conversa nova em tela
  cheia; histórico em duas linhas (título inteiro e, embaixo, gasto e hora); textos de 10 e 11 px subiram para 11 e
  12 px e a resposta para 14 px; pensamento e consulta com o mesmo marcador; proposta aberta com destaque e as já
  respondidas apagadas; barras dos 14 dias com dica por dia; rótulos dos quadros "Hoje" sem maiúsculas; botões da Lia com
  40 px no toque.
**Auditoria visual das telas** (52 telas, claro, escuro e celular; primeiras correções).
- Sair da Lia em tela cheia por um link (trilho, busca, sino) fecha a Lia; antes ela virava a doca e ficava aberta nas
  outras telas. Na tela cheia, nenhum item do trilho fica marcado (antes marcava a seção de trás, como "Ajustes").
- Lista de casos com colunas escondidas (Lia aberta, tela estreita): o degradê da direita ficou mais largo e o cabeçalho
  ganhou uma seta "Rolar as colunas"; no fim ela vira e volta ao começo. Antes o corte parecia texto quebrado ("amanh").
- Contratos e Pessoas no celular: o botão "Abrir" vazava pela borda esquerda do cartão (a célula herdava 1% de largura).
- Lista vazia com prévia: as linhas-fantasma são contornos tracejados (antes barras cheias, iguais às de "carregando");
  no celular a prévia sai e fica só o aviso.
- Cor de status: cartões do caso, a Conferência automática e Intimações trocaram o fundo tingido por uma faixa de 3 px à
  esquerda e o ícone na cor (no escuro o fundo virava uma massa marrom). "Esperando uma pessoa" urgente diz
  "Urgente: esperando uma pessoa" (antes o mesmo texto em duas cores).
- Interruptores: o "Mascarar dados pessoais" ganhou a bolinha; em Automações, com o geral desligado, os de cada gatilho
  ficam esmaecidos e a frase diz que esperam.
- Textos: Metas conta as etapas da tabela (13, sem Encerrado); "Mostrar/Esconder os N vazios" segue o estado; plural de
  "urgente" e de "item" sem "(s)"; "Organizar os casos ao ligar". Aviso com ":" entre parênteses não corta mais o
  título na Conferência automática ("(atual: adv 0.144.0)").
- Faltando: as ações na mesma ordem em toda linha (Abrir a conversa, Copiar o pedido, Abrir); sem conversa, o aviso vai
  na dica do botão. A lista do que falta alinha com o cabeçalho.
- Avatares com uma dica só: nos de "Online agora" sai a dica do navegador (fica só o quadro); no botão da conta, a do
  botão (o avatar de dentro mostrava outra). `avatar(nome, { titulo: '' })` agora tira a dica, como pretendido.
- Lixeira: o histórico vazio usa o mesmo estado vazio do quadro de cima. Campo "Pergunte ao especialista" com o fundo, a
  borda e o espaço dos outros campos (no escuro saía claro).
- Endereço de uma aprovação que já foi decidida avisa "não está mais pendente", em vez de abrir outra sem dizer nada.
**Online agora** (pedido do dono, padrão do LíderHub; `servidor/presenca.mjs`, `/api/online`, teste `painel-web-presenca`).
- Avatares de quem está no painel no canto superior direito, depois do sino (até 3 e "+N"); passar o mouse ou clicar abre
  "Online agora" com cada pessoa, o ponto do status (Disponível, Em pausa, Offline, do menu da conta) e "· você". O
  avatar da barra lateral continua sendo só a própria conta, agora com o ponto do status.
- Só na memória do servidor; online = pedido nos últimos 150 s (a tela pergunta a cada 30 s, também em segundo plano);
  "Offline" some da lista dos outros; Sair tira na hora; vai à tela só nome, papel e status.

- Dados de teste: o caso fictício "Lia (teste)" virou "Lívia (teste)", para não se confundir com a assistente no @.

## 0.143.0 — 07/12/2026

**Lote 0.143.0 do LíderHub: configurações, ajustes e contratos** (itens 306 a 355 de `docs/painel-web-backlog-liderhub.md`,
ref 34; 50 feitos).
- **Diálogos:** id de título único a cada abertura (sem `dlg-t` repetido); a pergunta de saída não se empilha; diálogo
  aberto fecha ao mudar de tela, menos alerta, o que tem mudança e o marcado com `data-fica`. Erro em português embaixo do
  campo, com borda, `aria-invalid` e `aria-describedby`, em todo diálogo e painel de ajuste (no lugar da dica nativa).
- **Ajustes:** largura única (`scrollbar-gutter: stable`); [Ajuda] no topo de cada página, com o que ela faz e quem pode
  mudar; [Mostrar comandos] só para a advogada e nunca no celular ("Pelo terminal" de Pessoas só com ele); aviso do
  navegador ao sair com Alertas, Metas ou um painel de ajuste com mudança; selo de pendência na coluna (Integrações,
  Atendimento, Pessoas); interruptor do celular volta a ser pílula; "Com quem fica a bola" inteiro no celular.
- **Sobre:** a versão com que o servidor foi ligado e a dos arquivos (`versao_arquivos` no `/api/painel`); quando
  diferem, "O painel foi atualizado: religue o servidor".
- **Integrações:** abas Serviços e Chaves (`?aba=`), busca, grade de 2 colunas, cartão curto (selo + [Conectar] ou
  [Gerenciar]) e painel lateral do serviço com passo a passo, as chaves dele, [Testar conexão] e o guia; resultado do
  teste no cartão com a hora; "Como configurar a Meta" e "a Evolution". Chaves com nome legível (`ROTULO_CHAVE`/
  `nomeChave` em `util.js`), o nome técnico na dica, também em "Falta conectar".
- **Pessoas e papéis:** desativar e reativar o acesso sem apagar o cadastro (ação `usuario_desativar`, só a advogada;
  ninguém se desativa nem a última advogada ativa; a sessão cai na hora; o login de quem está desativada responde como
  senha errada); filtro Ativas, Desativadas e Todas; "Último acesso" (gravado no login); papel com bolinha de cor;
  [Gerenciar] na linha abre o painel da pessoa (papel, situação, aparelhos abertos, duas etapas, desde quando); cartões no
  celular.
- **Minha conta:** aparelhos com tempo relativo, o atual só com o selo, [Desconectar] nos outros (ação
  `conta_desconectar`, só sessões da própria pessoa) e [Sair dos outros aparelhos] no cabeçalho; "Borrar imagens" com
  dois cartões de prévia.
- **Escritório:** "N de 9 preenchidos" e os vazios recolhidos em Dados do escritório; a lista Equipe diz quem entra no
  painel e leva a Pessoas. **MCP:** [Copiar pedido] com texto e "Copiado" por 2 s.
- **Atendimento (WhatsApp):** cinco abas na URL (Assistente, Roteiros e propostas, Avisos e avaliação, Contrato e canais,
  Testar); canais em tabela com número para copiar; motivos de fechamento com categoria (só leitura); prévia da avaliação
  com o texto e as estrelas mesmo desligada; atalho para Mensagens prontas.
- **Uso de IA:** período de 7, 30 ou 90 dias na URL (`medirIa` devolve `registros` [dia, modelo, agente]); "Por onde"
  (Lia, conversas, pedidos, automações, marketing) com o gasto que a API informou nas execuções do painel.
- **Contratos:** painel lateral do contrato com o id na URL (documentos, quem assina com o estado de cada assinante e até
  quando o link vale, histórico, PDF assinado, [Abrir o caso]); filtros de período e ambiente; contagem por situação;
  tabela que cabe sem rolar (Modelo em coluna, as datas em "Último passo"). `adv assinatura status` passa a guardar o
  estado de cada assinante (sem o nome) e o prazo do link.
- **Mensagens prontas:** prévia sem Markdown com as variáveis em fichas (`partesDaPrevia`), "quando usar" sem comando de
  terminal (`quandoSemComando`) e ⋯ por cartão (copiar o texto, ver inteira, copiar o atalho).
- Correção: o endereço guardava só os filtros conhecidos e apagava `?aba=`, `?periodo=`, `?id=` e `?vista=`.
- Teste novo `liderhub-lote-0143`; `painel-web-servidor` e `painel-web-prototipo` atualizados.

## 0.142.0 — 07/12/2026

**Lote 0.142.0 do LíderHub: início, notificações, Kanban, celular e contatos** (itens 252 a 304 de
`docs/painel-web-backlog-liderhub.md`, refs 30 a 33; 50 feitos).
- **WhatsApp (caminho B): guarda contra outra automação** (`OUTRO_ROBO` e `pareceOutroRobo`, `regras.mjs` e `guardas.mjs`
  = `referencias/whatsapp.md`). Das 3 últimas mensagens da pessoa, as 3 iguais (3 palavras ou mais) ou 2 com cara de
  resposta automática: a assistente para sem chamar o modelo e põe na fila como `outro_robo` (novo gatilho da lista
  fechada, nome em `nomes.json`). Evita laço entre dois robôs gastando a API.
- **Primeiros passos:** uma contagem só no trilho, no sino e na página (`contagemPassos`); "a conferir" nunca conta como
  feito nem como pendente; WhatsApp oficial e ZapSign viram opcionais, fora da conta; linha própria com o que falta
  primeiro e o próximo em destaque; faixa "Escritório pronto" quando tudo está feito.
- **Ajuda:** `#/inicio` abre a Início; grupo Ajuda (Como funciona, Glossário, Atalhos, Fazer o tour, Primeiros passos,
  Relatar um problema) no menu [?], no menu da conta e na Hoje (com Pergunte à Lia). **Tour** de 5 paradas no trilho,
  só no navegador, sem abrir nada, com foco preso, `aria-live` e volta ao lugar de onde saiu; convite discreto na primeira
  entrada. **Relatar um problema** copia um diagnóstico (versão, tela sem id de caso ou contato, janela, navegador e os
  últimos erros do painel); nada sai do computador.
- **Notificações:** mesmos grupos por dia na página e no sino, "há 2 h", "ontem", "3 d" com data completa na dica,
  `aria-label` com a frase e "lida" ou "não lida", página com largura de leitura e título próprio no celular.
- **Agendadas:** abas Fila e Desempenho (`?vista=`), "Só as minhas", Canal e a coluna "Sai pelo"; lista vazia mostra a
  forma (também em Contatos e Documentos › Todos); mensagem longa trunca com dica.
- **Kanban:** colunas de 280 da altura da janela (rodapés alinhados), cartões de altura igual com cada linha numa linha,
  conversa à vista no cartão, "N · X%" no cabeçalho. **Relatório:** cartões mais leves (raio 14, valor 24/600) e as
  etapas vazias do fim do funil recolhidas em "+N etapas sem casos".
- **Celular:** barra de baixo com 5 seções e [Mais]; Casos com título, visões e [+] numa linha; cabeçalho da conversa
  numa linha com [⋯]; alvo de toque de 40; Agenda mais baixa e com os chips numa faixa; faixas laterais sem barra de
  rolagem e com esmaecido; meta da ficha numa linha; "O que o painel roda" recolhido.
- **Contatos:** colunas Canal, Atendimentos e Primeiro contato, [Colunas visíveis], linha de 40, a tabela cabe em 1440
  com Abrir fixa, cursor de clique; mídia na prévia vira "[áudio]", "[foto]"… (nunca "08:32 ·"). **Documentos ›
  Faltando:** sem a borda tracejada (o seletor da quebra de página pegava as células).
- Teste `liderhub-lote-0142`.

## 0.141.0 — 07/12/2026

**Lote 0.141.0 do LíderHub: ficha do caso, Agenda e Conversas** (itens 205 a 250 de
`docs/painel-web-backlog-liderhub.md`, refs 27, 28 e 29; 43 feitos, 2 em parte).
- **Ficha do caso:** linha de meta (benefício, há quanto tempo, último movimento, origem); 4 destaques em 2 × 2 (próxima
  ação e prazo, última conversa, documentos que faltam, contrato); **nota do caso** fixa na coluna (`adv caso nota`, ação
  `caso_nota`, até 1000 caracteres, com de/para no histórico; só no `/api/caso`); campos em grupos recolhíveis, "Esconder
  vazios" e campo vazio que diz a ação e edita no lugar; Esc num campo cancela só a edição; copiar telefone (só quem vê o
  dado); "Conversas deste caso" com números e filtros; compositor na aba Prazos e agenda; documentos com chips por tipo,
  lista ou grade e **visor** dentro do painel (imagem e PDF; o PDF aberto no visor aceita moldura só da mesma origem).
- **Tipo da próxima ação** (`TIPOS_ACAO` = tarefa, ligar, reunião, e-mail; `adv caso proxima --tipo`, `referencias/caso.md`,
  `nomes.json`), com ícone na lista de casos e na ficha.
- **Agenda:** item abre num painel lateral sem véu (id na URL), com Excluir, Remarcar (atalhos Hoje, Amanhã, Próxima
  segunda, Em uma semana) e Cumprido; "Quando" em popover com Aplicar; abre em "Meus" para a equipe; visão, período,
  pessoa e item na URL; data relativa nas linhas; Semana com horas (7h–21h), faixa "dia inteiro" e linha do agora;
  subtítulo por visão. Aviso flutuante dentro do diálogo aberto; rótulos em português em todo campo de data e hora.
- **Conversas:** mensagens em grupo (cantos, espaço e avatar no último), largura de leitura 480, texto 13,5/1,6, hora
  completa na dica, [Ir para a última] com contagem, **Útil / Não útil** nas respostas da assistente (`adv whatsapp
  utilidade`, ação `whatsapp_utilidade`; nunca vai ao cliente), compositor que cresce sem alça, contador a partir de
  3.500 e trava no máximo do envio, "Sai pelo <canal>" só leitura; chips "Sem resposta há 3+ dias" e fase ao lado da
  busca; contato com mais de um caso mostra os outros (`casosPorTelefone`, sem expor o número).
- Teste `liderhub-lote-0141`.

## 0.140.1 — 07/12/2026

**Roteiro de teste da Lia ligada, para a conta `claude`** (`docs/teste-lia-conta-claude.md`). Usa o escritório de
demonstração (`--demo`, porta 8799, `--executor --orcamento 1`) e tem 18 conferências numeradas:
- perguntas com resposta conhecida (prazos da Damiana, da Terezinha e da Rosa Helena; atrasado do Raimundo);
- propostas, com a prova de que nada grava antes de [Confirmar];
- recusas (enviar, aprovar, decidir portão, web);
- anexo com instrução escondida;
- ditado, histórico, avaliações e a equipe sem acesso;
- as medidas da 0.140.0 em 1440 e 390 px.

Falta conferir se Gestão › Uso de IA soma o gasto da Lia.

## 0.140.0 — 07/12/2026

**Lia com as medidas do assistente do LíderHub** (`internos/conhecendomike/referencia-ui/26-lia-x-mike.md`, §9).
- **Leitura:** resposta com altura de linha 1,625 (21 px em 13 px; antes 18) e saudação de 24 px com altura de linha própria
  (antes herdava 18 px e encavalava ao quebrar).
- **"Hoje":** rótulo dos cartões em 10/600 maiúsculas, número de 19/600 (antes 15), raio 14; os cartões menores em 2
  colunas (o último ocupa a linha), sem "na fila da equipe" quebrando em 3 linhas. As 14 barras de prazo ganham as datas
  (hoje, +7 dias e o último dia).
- **Tela inicial na doca** com 32 px de margem lateral; sugestões como cartão de duas linhas (ícone em cima, 52 px).
- **Tela cheia:** título "Lia" e subtítulo acima da conversa e botão "Nova conversa" no topo da coluna das conversas.
- **Acabamentos:** seta do "Pensou por" para baixo (gira 180° ao abrir); 20 px entre as mensagens; "Esta conversa"
  centrado; "Ver todas" sem borda; caixa com a borda do tema, campo de 36 px e pé 6 10 8; busca do histórico com 36 px;
  "+" em "Nova conversa" no cabeçalho, gap 8 nele e título "Conversas" com o histórico aberto.

## 0.139.0 — 07/12/2026

**Painel: os três itens do sistema visual que ficaram fora da 0.138.0** (`referencia-ui/25`).
- **Aviso branco:** fundo do painel, borda de 1 px, raio 8, `padding 14 16`, 356 px de largura e sombra `0 4px 12px` a
  10%. O ícone fica azul, ou vermelho no aviso de erro. Antes, o aviso era escuro.
- **Pergunta de saída com três escolhas centrada, com ícone:** "Salvar as alterações?" (campanha) e "Guardar o
  rascunho?" (`data-saida`): ícone num círculo de 48 px na cor primária clara, título e texto centrados, botões empilhados
  sem a linha de cima. As perguntas de duas escolhas continuam como estavam.
- **Véu mais leve:** `--veu` passa de 42% para 10% no tema claro e de 60% para 35% no escuro; o desfoque de 4 px separa
  o diálogo e a gaveta do fundo.

## 0.138.0 — 07/12/2026

**Painel: sistema visual ajustado pela quarta auditoria do LíderHub** (`internos/conhecendomike/referencia-ui/25-sistema-visual-medido.md`).
- **Raios por tamanho da peça:** `--raio-p` 10 → 8 (item de menu, botão de ícone, chip, campo pequeno), `--raio` 10 nos
  botões de texto (antes usavam o pequeno) e `--raio-dialogo` 14 nos diálogos; cartões continuam em 10.
- **Títulos (h1, h2) com −0,025em** entre letras.
- **Foco por teclado colado na peça:** anel de 3 px na cor do foco a 75%, sem afastamento, seguindo o raio da peça (antes
  era um contorno cheio afastado 2 px, que forçava raio 4 em tudo que recebia foco). A 75% a cor ainda passa de 3:1 sobre
  o fundo claro.
- **Dicas claras:** a dica (ⓘ) e as dicas da barra do editor de modelo passam a ter fundo do painel, borda de 1 px,
  raio 8 e 12 px (antes, fundo escuro).
- **Sombra dos flutuantes mais curta** (`0 4px 12px` a 8% + `0 2px 4px` a 5%; no escuro, 45% e 30%); a borda de 1 px que
  menus, popovers e diálogos já têm faz o anel.
- **Véu com desfoque de 4 px** no diálogo (antes 2 px) e também na gaveta (antes sem desfoque).
- **Celular (390 px):** as 10 telas principais medidas sem rolagem lateral. O topo do editor de campanha caiu de quatro
  linhas (160 px) para duas (80 px): voltar, nome, prévia, ⋯ e fechar em cima (botões de texto viram só ícone, com o
  mesmo nome acessível) e o progresso com "Passo N de 6" embaixo.

## 0.137.0 — 07/12/2026

**Painel e `adv marketing`: o que ficou da segunda criação no LíderHub** (campanha nova do zero, para validar as mudanças;
`internos/conhecendomike/referencia-ui/24-marketing-criacao-real.md`, seções 6 e 7). Cinco itens:
- **O texto escrito na imagem passa pelos alertas da OAB.** O "Texto na arte" da peça da equipe ganhou `alertas`
  (`alertasDoTexto`), mostrados na peça. A imagem gerada guarda esse texto em `midia.geracao.texto_na_arte`, que entra
  em `alertasDaCampanha` ("texto na arte do anúncio N"), no passo 6 e no pacote. Imagem enviada pela pessoa continua
  com a conferência da advogada. O LíderHub não confere a arte, e a imagem do assistente dele saiu com frase de
  atributo pessoal e oferta de serviço. Testes `marketing` e `painel-web-executor`; `referencias/marketing.md`.
- **"Sem imagem? A equipe cria"** sob o envio de mídia, enquanto o anúncio não tem imagem: leva à peça da equipe e põe o
  foco no botão dela. Não pede nada sozinho.
- **Selo "Da equipe"** no texto e no título enquanto são iguais a uma sugestão da equipe; some na primeira mudança.
  Inspirado no "Alterado pelo Mike" do LíderHub.
- **Esc nos balões do WhatsApp desfaz** o que foi escrito desde que a pessoa entrou no balão. A resposta automática
  passa a aceitar Enter (quebra de linha); a mensagem pronta continua terminando com Enter.
- **Medidas do passo 3 e da prévia iguais às do LíderHub:**
  - o passo ocupa o resto da tela, centrado em 768 px;
  - imagem e texto ficam em duas colunas (13rem + resto, 32 px entre elas) só quando o passo tem 36rem ou mais
    (`@container`);
  - a caixa da mídia tem 208 px;
  - a prévia é um painel de 384 px colado à direita, com borda e fundo apagado, e cartão de 336 px.

## 0.136.0 — 07/12/2026

**Painel: Marketing › Anúncios, terceira passada no LíderHub** (criação real de uma campanha de teste, com imagem pedida
ao assistente; levantamento em `internos/conhecendomike/referencia-ui/24-marketing-criacao-real.md`). O assistente de 6
passos do ADV já seguia o desenho; entram as três diferenças que cabem nas regras do ADV:
- **Alertas da OAB dizem o que fazer.** Cada grupo de `ALERTAS_OAB` ganhou `como` ("Tire a menção a valor, gratuidade
  ou desconto.", "Explique o direito em vez de garantir o resultado."…), repetido na coluna "O que fazer" de
  `referencias/marketing.md` (teste `marketing`). Sob o campo, cada alerta vem numa caixa própria. Continuam sem
  bloquear: a advogada decide (no LíderHub, parte deles bloqueia o envio).
- **Revisão com mudança por salvar: o botão principal vira [Salvar]**, no lugar de [Gerar pacote] desligado, e troca na
  primeira tecla. Antes, o rodapé só mudava ao redesenhar.
- **Nome da campanha com contador no campo** (n/120), como o título do anúncio.

O que o LíderHub faz e o ADV não copia (falhas vistas): trocar o serviço não troca o texto nem a mensagem pronta, Enter
no balão grava uma quebra de linha, a máscara de verba soma dígitos ao colar, o assistente leu o texto ainda não salvo,
o nome padrão não acompanha o serviço e abrir um rascunho volta ao passo 1.

## 0.135.5 — 06/12/2026

**Painel: Ajustes › Integrações e chaves › Comunicação.** A linha de botões da seção ("Oficial ou não oficial? Compare" e
os guias das APIs) ficava colada na borda da caixa, sem o recuo de 12 px que o aviso logo abaixo já tinha. Agora tem o
mesmo recuo (`css/02-pecas-e-funil.css`). Conferido no protótipo com a mesma estrutura de DOM.

**Painel: editor de modelo do pacote de contratação.** O aviso "Este modelo faz parte do pacote de contratação" ficava
colado no cartão do editor logo abaixo (espaço zero). Ganhou 8 px embaixo, igual ao de cima (`css/11-juridico-e-revisoes.css`).

## 0.135.4 — 06/12/2026

**Painel: lote 5 da modularização.** (1) Os quatro pedaços acima de mil linhas (funil e relatório, atendimento, ajustes e
modelos) foram cortados entre declarações; `painel-web/js/` passou de 17 para 36 arquivos, sem mudar uma linha de
código (o `app.js` montado ficou idêntico byte a byte ao anterior). (2) Segunda varredura para o `util.js`: mais 30
declarações sem estado, DOM nem rede (máscaras de CPF e telefone, `mascararDadosSensiveis`, nomes de campo, iniciais,
tabelas de nomes e de textos) foram para `AdvUtil` (206 itens no total). O que parecia puro mas é estado (`LIA`,
`CHATS`, `REVELADOS`, `ARQ_ABERTO`…) ficou no `app.js`. Os testes `mascara-dados`, `mascara-servidor` e
`validar-campos-tela` passaram a ler o `util.js` em vez de recortar texto do `app.js`; o `util-painel` ganhou um caso.
Sem erro de JavaScript em 26 telas do protótipo.

## 0.135.3 — 06/12/2026

**Painel: lote 4 da modularização, o `util.js`** (teste novo `util-painel`). 176 declarações do `app.js` que não dependem
de estado, de DOM nem de rede (formatadores, filtros da URL, tabelas de nomes e textos das telas) foram para
`painel-web/publico/util.js` (`AdvUtil`), carregado antes do `app.js` no painel, no servidor e no protótipo. Rodam no
Node. Sem mudança visual (28 de 30 capturas idênticas; as outras variam por ruído de contexto e pelo rótulo da versão) e
sem erro de JavaScript em 26 telas do protótipo. Os testes que liam o `app.js` como texto leem agora `app.js` + `util.js`.

## 0.135.2 — 06/12/2026

**Painel: lote 3 da modularização, o JavaScript em pedaços** (teste novo `js-modular`). O `publico/app.js` (10.331
linhas) passou a ser montado de 17 pedaços por tela em `painel-web/js/NN-*.js` (`npm run js`). Sem mudança de
comportamento: o `app.js` montado é idêntico, byte a byte, ao anterior. Os pedaços não são módulos ES (o estado é
compartilhado num único bloco); o mapa e o próximo passo estão em `painel-web/js/LEIA-ME.md`.

## 0.135.1 — 06/12/2026

**Painel: lote 2 da modularização do CSS.** Saíram 61 declarações mortas e 14 regras inteiras (as que uma regra
posterior de mesmo seletor já sobrescrevia) e os acréscimos soltos foram fundidos nas regras de origem; o `estilo.css`
passou de 2.981 para 2.967 linhas. Sem mudança visual: 28 de 30 capturas (claro, escuro e celular) são idênticas byte a
byte e as outras 2 variam só por ruído de renderização.

## 0.135.0 — 06/12/2026

**Painel: tema e estrutura do LíderHub, editor de modelo e CSS modular** (teste novo `css-modular`).
- **Tema claro com os valores medidos no LíderHub** (`tokens.css`): trilho de 64 px, coluna de 224 px, raio 10, cores,
  título de 19 px, grade de modelos de 352 px. O tema escuro não mudou. Medidas e comportamento do editor em
  `docs/ux-editor-wysiwyg-liderhub.md`.
- **Editor de modelo:** folha de 689 px, coluna lateral de 352 px com abas segmentadas e ajuda, chips azuis; a ficha de
  campo ou lacuna é de uma linha (texto longo com reticências, inteiro na dica), a folha de edição alinha à esquerda
  (a impressão segue justificada) e o aviso do pacote de contratação ganhou destaque. ⓘ "Sobre esta tela" em Modelos de peças.
- **Revisão visual:** rótulos do trilho com folga, nome longo na coluna lateral quebra em vez de cortar, colunas fixas
  na agenda (avatares alinhados).
- **CSS em pedaços** (`painel-web/css/NN-*.css`, `npm run css` monta o `publico/estilo.css`, que segue sendo o arquivo
  servido): lote 1 do plano de modularização, sem mudar nenhum pixel (a junção é idêntica ao arquivo anterior).

## 0.134.0 — 06/12/2026

**Painel: Lote 5 do plano dos dois WhatsApps, a documentação no painel** (teste novo `whatsapp-lote5`).
- **Início › Como funciona** (`#/escritorio/como-funciona`): do anúncio ao acompanhamento, quem age em cada passo (IA,
  equipe, advogada), onde a IA para, a tela e a fase da conversa × etapa do caso; e o **glossário** (Lia, atendente do
  WhatsApp, equipe de IA, equipe, portão, canal, fase × etapa, janela de 24 h, conta de publicação).
- **Sobre esta tela** (ⓘ) em Hoje, Funil, Conversas e Aprovações.
- **Primeiros passos** com os canais e a IA: chave do Claude, WhatsApp de atendimento, WhatsApp oficial dos anúncios,
  atendimento e roteiros, proposta padrão, ZapSign no sandbox e executor (o que ainda não foi conferido não conta como
  pendente).
- **Integrações: um cartão por canal**, com o papel do número, o provedor e o estado real pelo teste (conectado, QR Code
  pendente, fora do ar); o teste e o QR da Evolution usam a instância do canal (`canal` em `integracao_testar` e
  `evolution_conectar`).
- **Textos corrigidos:** "A Lia no WhatsApp" virou "Atendente do WhatsApp (IA)", sem o "túnel seguro" (a Evolution não
  precisa de endereço público); o executor não exige HTTPS; "Nome de quem contrata" era o contratado; "conta claude"
  virou "conta de publicação"; sem "LíderHub" na tela.
- **Correção do Lote 4:** a seção Fechamento ficava escondida na aba Caso do resumo da conversa; agora fica em Atendimento.

## 0.133.0 — 06/12/2026

**WhatsApp: Lote 4 do plano dos dois WhatsApps, conduzir até o fechamento** (teste novo `whatsapp-lote4`).
- **Honorários aceitos chegam ao contrato:** a proposta aceita (texto e SHA-256) fica em `contrato.proposta_aceita`; o
  percentual só preenche o campo vazio, e o pacote mostra a proposta para a advogada conferir.
- **Aviso "Preparar contrato"** na fila, no sino e no caso quando a pessoa aceitou e mandou todos os dados.
- **Automação:** o especialista de contratação gera o pacote e para no portão da advogada.
- **Documentos recebidos antes do caso** migram para o caso.
- **Contrato assinado** (ZapSign fora do sandbox, ou gravado pela equipe) leva a conversa à fase `cliente`.
- **Painel:** seção "Fechamento" na conversa, com mudar fase (ações `whatsapp_fase`) e, só a advogada, proposta
  individual e mensagem do contrato com prévia e hash (`whatsapp_aprovar`; `adv whatsapp aprovar` aceita `-`).
- O nome da ficha preenche o caso cadastrado sem nome. Roteiro de simulação `fechamento.json` (o simulador aceita
  `proposta` em `preparar`, o passo `acao: contrato_assinado` e `espera_fila`).

## 0.132.0 — 06/12/2026

**WhatsApp: Lote 3 do plano dos dois WhatsApps, ligar ao caso e acompanhar o cliente** (teste novo `whatsapp-lote3`).
- **Contato ligado ao caso pelo telefone** (`lib/atendimento/cliente.mjs`): um caso com o número, a conversa vira dele
  (nome, autorização LGPD, anotação no caso) e o atendimento não abre caso duplicado; mais de um, fila "escolher o caso" e
  `adv whatsapp vincular` (ação do painel `contato_vincular`).
- **Fase `cliente`** para caso da contratação em diante: a assistente conta o andamento pela ferramenta nova
  **`situacao_do_caso`** (só leitura: etapa em palavras simples, próximo passo, compromissos por vir, prazos conferidos,
  documentos que faltam). Sem resumo pré-consulta para quem já é cliente.
- **Guarda de datas:** na fase `cliente`, resposta com data que não veio de ferramenta, da conversa ou de hoje é barrada.
- Roteiro de simulação `whatsapp/servico/roteiros/cliente.json` (o simulador aceita `preparar`, que monta o caso).

## 0.131.0 — 06/12/2026

**WhatsApp: Lote 2 do plano dos dois WhatsApps, o canal como conceito** (teste novo `whatsapp-lote2`, com teste HTTP de
um serviço com dois números).
- **Registro de canais** em `atendimento/config.json` (`lib/atendimento/canais.mjs`): id, provedor (Meta ou Evolution),
  função (atendimento ou marketing), `phone_number_id` ou instância, número e nome. `adv whatsapp canais` lista e
  `adv whatsapp canal` grava ou tira (`--remover`). As credenciais continuam as mesmas variáveis do arquivo das chaves;
  sem canais, o serviço funciona como antes (um número, "principal").
- **Um serviço para N números:** a Meta pelo `phone_number_id`, a Evolution pela instância; o que não é canal é ignorado.
  A resposta sai pelo canal em que a pessoa escreveu.
- **Canal gravado:** no contato (`canal` e, por canal, a primeira e a última mensagem), em cada linha da conversa e em cada
  envio (resposta da equipe, avaliação, proposta e contrato aprovados).
- **Identidade:** uma pessoa continua um contato só (pelo telefone) e um caso só nos dois números; a **janela de 24 h é de
  cada número**.
- **`adv servidor` e lembretes** exigem as credenciais de todos os provedores em uso; os lembretes saem pelo canal do
  contato, com ritmo próprio para cada número da Evolution.
- **Marketing:** a campanha nova já vem com o número do canal de marketing; o pacote leva `whatsapp.canal`.
- `adv chaves --situacao` devolve os canais (id, provedor, função; nada secreto) e o painel os recebe em `/api/chaves`
  (`canais_do_escritorio`), para os cartões por canal do Lote 5.
- Fica para a decisão da advogada: passar a pessoa do número de marketing para o de atendimento (recomendação: link `wa.me`).

## 0.130.0 — 06/12/2026

**WhatsApp: Lote 1 do plano dos dois WhatsApps** (`docs/plano-dois-whatsapps-e-atendimento.md`, os 14 bugs conferidos no
código). Teste novo `whatsapp-lote1`, com testes HTTP do serviço (modelo falso e uma Evolution API falsa local).
- **Rota da Evolution só com o provedor Evolution** (1): com a Meta, `/webhook/evolution` responde 404; antes, a mensagem
  entrava e a resposta saía pelo número oficial.
- **Estado sem retrato velho** (2 e 3): o atendimento grava só o que mudou por cima do disco (`gravarMudancas`); a equipe
  que assume enquanto o modelo pensa não é desfeita, e a resposta da IA não sai (`assumido_durante`). O envio aprovado
  relê o contato antes de sair (`envioAindaPendente`), entra na fila uma vez só e é confirmado no estado do disco.
- **Titular não troca pela conversa** (4): outro nome no mesmo número é recusado (`mesmoTitular`); o modelo pergunta ou
  passa à equipe. Sem isso, o CPF de outra pessoa entraria no caso do titular (LGPD).
- **Aceite antes dos dados do contrato** (5): `registrar_dados_contrato` exige o aceite registrado e o nome; quem aceita
  sem dizer o nome tem o caso aberto e o aceite anotado quando o nome chega (antes, travava em `nao_sabe`).
- **Urgência e consentimento** (6 e 7): "qual o prazo?" não é urgência; o aviso volta depois de 7 dias
  (`LIMITES.urgencia_reaviso_dias`); "ok", "pode" e "pode ser amanhã?" não autorizam documentos de saúde.
- **Meta × Evolution** (8 a 12): janela de 24 h só na Meta (resposta da equipe, avaliação, envios e convite); lembretes na
  Evolution com o mesmo texto do modelo aprovado (o aviso de perícia saía ilegível); endereço `@lid` pelo telefone
  (`senderPn`) ou pelo próprio endereço; **regra única do provedor** (`lib/atendimento/provedor.mjs`) no serviço, nos
  lembretes, no `adv servidor` e no painel (`adv chaves --situacao` devolve `provedor_whatsapp`, só o nome); ritmo dos
  lembretes na Evolution (`RITMO_EVOLUTION`: pausa de 8 a 20 s, até 40 por execução, o resto vira alerta).
- **Painel e ferramentas** (13 e 14): o motivo `contrato_assinado` tem nome na fila (o teste `nomes` passa a varrer
  `whatsapp/servico/`); o simulador sem `--escritorio` usa o escritório de teste fictício.

## 0.129.0 — 06/12/2026

**Editor de modelos: o que faltava do LíderHub** (levantamento em `alpha.liderhub.ai/contracts/models?editor=1`, só
observando, sem gravar nada lá).
- **Quebra de página** na barra: no arquivo, `<!-- QUEBRA DE PÁGINA -->`; na folha, uma linha tracejada; no Imprimir /
  salvar PDF, o que vem depois começa na página seguinte. O ZapSign recebe o texto sem a marca.
- **Lugar da assinatura:** a linha `______________________________ CONTRATANTE` dos modelos vira, na folha, um bloco com a
  linha e quem assina embaixo, que se **arrasta** para outro lugar (a marca azul mostra onde cai) e se renomeia ou tira
  pelo clique no nome. O [+ Campo] ganhou a seção "Assinatura" (Contratante, Contratado(a), Outorgante, Declarante,
  Titular, Testemunha). O arquivo continua com a mesma linha de sempre; a Estrutura lista assinaturas e quebras.
- **Folha de contrato:** serifa 16 px, parágrafo justificado, título e cláusula em caixa-alta; as fichas correm com o
  texto (não abrem buraco na linha justificada). O papel do editor tem slot próprio (`folha-modelo`): herdava sem querer
  o estilo da prévia de contratos (`folha-papel`).
- **Dicas na barra:** chip escuro embaixo de cada botão, no mouse e no foco pelo teclado, com o atalho.
- **Etiquetas no cabeçalho do editor** ("Pôr etiqueta"): buscar, marcar, desmarcar ou criar, gravado na hora (ação
  `modelo_etiquetas`, só a advogada), sem mexer no texto em edição.
- **Papel timbrado com posição:** Cabeçalho (a logo no topo de cada página), Rodapé (os contatos no pé) ou Fundo da
  página (a folha timbrada inteira, como antes), com tamanho Pequena, Média ou Grande para cabeçalho e rodapé; as linhas
  "O texto começa aqui" e "O texto termina aqui" se arrastam na prévia. `adv peca timbrado --posicao
  fundo|cabecalho|rodape --tamanho p|m|g`; o aviso de proporção A4 só vale para o fundo. Teste `timbrado`.
- O visor dos arquivos do caso mostra a quebra e a assinatura do mesmo jeito (e imprime com página nova).
- Ficaram de fora, por não caberem no modelo do adv: **Centralizar** (o Markdown e o ZapSign não guardam alinhamento; o
  título e a assinatura já saem centralizados), **tipo e "dado obrigatório" por campo** e **renomear o campo** (os
  campos vêm do caso, com nome fixo; o que falta vira [lacuna]) e **Quem assina / selfie** (é do ZapSign, no pacote).

## 0.128.0 — 06/12/2026

**Editor de modelos como folha** (levantamento do editor do LíderHub, doc 21, `lidsign-template-studio`), em
Documentos › Modelos de peças › Editar.
- A folha: escreve-se no papel, do jeito que a peça sai. Títulos, cláusulas, negrito, listas, notas e tabelas aparecem
  formatados; os campos `{{…}}` viram fichas com o nome legível ("Nome completo do cliente"), com o código e a origem na
  dica; lacunas e precedentes são marcas próprias; os trechos `<!-- SE: … -->` viram uma faixa "Só entra na peça se:",
  com a condição editável (ou "Tirar a condição", e o texto fica).
- A barra: Desfazer e Refazer, estilo do parágrafo (Texto, Título, Cláusula, Subcláusula, Nota do modelo), Negrito,
  Itálico, Lista, Lista numerada, Lacuna, Precedente, "Só entra se…" (envolve o parágrafo do cursor ou os marcados),
  [+ Campo] com busca pelo nome, Localizar e substituir (não mexe em campo nem lacuna) e a troca Folha/Markdown (o
  texto cru continua disponível). Atalhos: Ctrl+B, Ctrl+I, Ctrl+K e `{{` abrem os campos, Ctrl+F, Ctrl+S salva, Tab
  recua o item da lista.
- Ao lado: Estrutura (títulos e trechos condicionais; o clique leva até lá), Campos por origem (os que o adv não conhece
  em alerta) e Pendências (lacunas e precedentes). No pé: palavras, campos e lacunas.
- Colar entra só como texto; alteração não salva avisa ao fechar a aba, ao trocar de tela e no Cancelar.
- `painel-web/publico/folha-md.js` (sem dependência e sem DOM) converte Markdown ⇄ blocos: o bloco que ninguém mexeu
  sai igual, byte a byte; o editado sai no formato canônico. Teste `folha-md`: os 35 modelos do plugin voltam
  idênticos, e o canônico não perde campo, lacuna, precedente nem condição.
- **Papel timbrado** (pedido do dono, revendo a decisão de 03/12/2026): a advogada envia a imagem da página A4
  timbrada (PNG ou JPG, até 5 MB, tipo conferido pelo conteúdo) e ajusta em mm onde o texto começa e termina, com a
  prévia ao lado. A folha do editor mostra o fundo. O novo **Imprimir / salvar PDF** (no editor e nos arquivos `.md` do
  caso; o timbrado entra em `adv/pecas/` e `adv/contratos/`) sai em A4 com o timbrado em cada página. Para isso:
  `lib/escritorio/timbrado.mjs`, `adv peca timbrado [--definir|--margens|--remover|--imagem]`, rotas `/api/timbrado`
  e `/api/timbrado/imagem`, ações `timbrado_margens` e `timbrado_remover` (só a advogada), teste `timbrado`. A imagem
  anterior fica em `modelos/.versoes/timbrado/`. O ZapSign continua recebendo só o texto.
- Ficaram de fora, como na decisão de 03/12/2026: assinatura arrastável, tipo e obrigatório por campo e "Quem assina"
  (são do ZapSign). Centralizar e quebra de página também, porque a peça sai em Markdown e não guarda isso.

## 0.127.1 — 06/12/2026

**Correções de layout da auditoria de UX/UI** (varredura de 44 telas em 1440, 1024, 768 e 390 px, temas claro e escuro).
- Ficha do caso: a coluna da direita (Abrir conversa, Nova anotação, Editar dados, campos e "Registrar desfecho e
  encerrar…") passava 75 a 81 px da borda da tela em 1280 e 1440 px. A trilha da grade media o conteúdo (362 px numa
  coluna de 300): agora `minmax(0, 1fr)`, e o rodapé de estado quebra a linha.
- Metas e limites: em 768 px a grade de cinco colunas encavalava nome, portão e campos. A troca para a versão empilhada
  passa a decidir pela largura da página de ajustes (`@container`), não da janela; saíram regras sem uso
  (`settings-etapa-campo`, `etapa-rotulo-cel`).
- Menus ancorados (ações da conversa e os outros do `popoverEm`): o menu alto saía pelo topo ou pelo pé da tela; agora
  a altura vai até a janela e o menu é empurrado para dentro.
- Login: a marca "ADV" ficava branca no fundo branco (a cor do trilho escuro valia também ali).
- Celular: o "Novo caso" fica preso na ponta da barra de Casos e do Funil (antes saía da tela), e o botão de editar a
  célula não passa mais 6 px do cartão.

## 0.127.0 — 06/12/2026

**Guias de configuração nas Integrações.** Cada API do arquivo das chaves ganhou "Como configurar": para que serve,
passo a passo, o que vai em cada chave (com o selo preenchida/vazia) e os links oficiais, que abrem em outra aba
(Meta for Developers, Google Cloud e OAuth Playground, Console da Anthropic, ZapSign, Evolution API, fal, DataJud e as do
catálogo). Fonte única em `ferramentas/lib/atendimento/guias-de-apis.mjs`, entregue pelo `/api/chaves` (só texto e
endereço público, nunca valor de chave); links conferidos em 06/12/2026.
- Botão nos cartões (DataJud, ZapSign, Google Agenda, Anthropic, WhatsApp) e em cada linha de Chaves das APIs.
- Comunicação: "Oficial ou não oficial? Compare", tabela da API oficial da Meta contra o não oficial por QR Code
  (Evolution), na lógica dos canais do LíderHub: sem janela de 24 h e sem modelos no não oficial, grupos só no não
  oficial, risco de bloqueio do número e a recomendação de ao menos 2 números.
- Teste `guias-de-apis`: toda API e toda variável com explicação, links https, nenhum guia com cara de chave.

## 0.126.0 — 06/12/2026

**Instalação automática no Windows (WSL2 + Alpine + Docker).** Clique duplo no `Instalar-ADV.cmd`:
- confere o Windows (build 19041+, 64 bits, virtualização, memória, disco);
- ativa o WSL2 (administrador só nesta etapa) e retoma sozinho depois do reinício;
- baixa o **Alpine** mínimo oficial (cerca de 3,5 MB, `dl-cdn.alpinelinux.org`), confere o SHA-256 e cria a
  distribuição `ADV` em `%LOCALAPPDATA%\ADV\wsl`;
- instala o Docker Engine e o compose no Alpine; sem systemd, o Docker sobe pelo `[boot]` do `/etc/wsl.conf`;
- copia o projeto para `/opt/adv-docker` (o `.env` e a porta já configurados ficam) e roda o `scripts/instalar-wsl.sh`;
- valida WSL2, distribuição, Docker, compose, projeto, `.env`, painel saudável, painel abrindo no Windows e atalho;
- cria o atalho **ADV - Painel** na área de trabalho, que liga o Linux, o Docker e o painel e abre o navegador.
`Instalar-ADV.cmd -SoValidar` só confere. O pacote WSL volta a levar `.ps1`, menos os dois da instalação nativa do
plugin. Teste `windows-wsl`. Parte Linux provada num container Alpine (Docker no ar, cgroup v2); sintaxe dos `.ps1`
conferida pelo analisador do PowerShell. Falta a prova num Windows real.

## 0.125.1 — 06/12/2026

**Listas: marcar a caixa de seleção não desloca mais a tabela.** Com itens marcados, a folga de 72 px para a barra de
ações entrava dentro da moldura (padding): numa lista curta a moldura crescia e a borda de baixo "descia" uma faixa
vazia. Agora a folga fica fora (margem), só a partir de 48rem: a lista curta não se mexe e a longa encolhe para terminar
acima da barra, sem linha escondida atrás dela. No celular volta a valer a folga própria de 96 px. Mesma correção do
plugin (0.123.4).

## 0.125.0 — 06/12/2026

**Dados sensíveis e validação de campos (LGPD):**
- **Máscara no servidor.** CPF, telefone, e-mail e senhas saem mascarados no `/api/painel` e no `/api/conversa`, na prévia, nas notas, na sugestão, nos envios e no texto das mensagens. O registro em disco não muda. Regra única em `ferramentas/lib/nucleo/mascara.mjs`; `mascara-servidor` confere que é igual à da tela.
- **Interruptor controla o servidor.** A tela pede `mascara=1` (ligado) ou `mascara=0` (desligado). Ao mudar o interruptor, o painel é lido de novo.
- **"Mostrar dados" registrado.** Antes de mostrar o texto sem máscara, o painel grava quem revelou e quando (`adv whatsapp revelar`, arquivo `acessos.jsonl` do contato). O registro não guarda o texto nem o número. Só depois disso a conversa é lida sem máscara; ela fica assim até recarregar a página.
- **Validação de CPF, telefone e e-mail** (versão 0.124.x): recusada com formato inválido quando a pessoa digita; a caixa de edição fica aberta com a mensagem.
- **Título da gaveta** sem moldura de campo ao abrir.

**Outras correções:**
- Tabela de preços dos agentes atualizada com a página oficial da API (Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 $0.10/$0.50 até 100 mil tokens). O Haiku acima de 100 mil tokens não está modelado.
- Teste `painel-web-agente-api`: a espera da execução passou a ter limite de 30 s (antes, 5 s, e falhava sob carga).

**Não feito nesta versão:** validação de OAB e CNJ (não há campo editável no painel); validação de contratado e benefício; HTTPS real; token da Evolution com instância real; instalação WSL em Ubuntu; shellcheck; controle de concorrência entre processos; sessões em memória.

## 0.124.0 — 05/12/2026

**Versão Docker e WSL (build do adv-docker; o plugin continua na linha 0.123):**
- **Docker:** imagens com digest fixado (node, caddy, postgres, redis); `read_only`, `cap_drop: ALL`,
  `no-new-privileges`, `init`. A senha de administrador e as chaves de API entram por arquivo de segredo
  (`/run/secrets/…`), nunca por variável de ambiente; `env_file` foi removido para as chaves não aparecerem no `docker inspect`.
- **Webhooks:** Meta com HMAC; Evolution com token no caminho (`/webhook/evolution/<token>`) ou cabeçalho, e sem
  segredo configurado o webhook recusa tudo (fail-closed). O Caddy responde 404 para `/webhook/evolution*` sem o token.
- **Acesso local:** `ADV_BIND_LOCAL` restringe a publicação a `127.0.0.1`; o acesso pelo Docker vale só com essa
  configuração e sem proxy.
- **Executor:** caminhos de escritório são checados antes das opções negadas (`--caso /run/secrets` é recusado).
- **Modelos padrão:** família Claude 5 (`claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`).
- **Windows via WSL:** `scripts/instalar-wsl.sh` (senha gravada em arquivo 600, `.env` com backup e troca só das
  variáveis geridas) e `scripts/pacote-wsl.sh` (zip sem `.env`, segredos, chaves, dados e backups). Guia: `INSTALAR-WSL.md`.

**Gavetas do caso e do atendimento:**
- Até 1024 px, os dados ficam depois das abas, recolhidos por padrão, com botão para abrir.
- Abas com barra de rolagem visível; contorno de foco no título só para teclado.
- Resumo do caso em ordem: decisão ou próxima ação, conferência com erros, prazo, documentos, avisos, resumo.
- "Próxima ação e prazo" é um card só quando não há decisão pendente; o prazo fica num bloco separado da ação.
- O card do Resumo é recolhível (`<details>` nativo) e guarda a escolha enquanto o caso estiver aberto.

## 0.123.3 — 05/12/2026

**Auditoria da configuração das APIs** (só nomes e situação; nenhum valor de chave aberto):
- **ZapSign:** o `adv assinatura` lia o `ZAPSIGN_API_TOKEN` só do ambiente; o token gravado em Ajustes › Integrações
  (arquivo das chaves) não valia. Agora lê o ambiente e, sem ele, o arquivo das chaves. O ZapSign sai do "catálogo
  (o ADV ainda não usa)" e passa a opcional na seção ADV.
- **DataJud e ditado:** `ADV_DATAJUD_CHAVE` e `ADV_WHISPER_MODELO` gravados pelo painel também passam a valer (ordem:
  ambiente, configuração, arquivo das chaves). Novo `lerDasChaves` acha o arquivo sem gerar nada nem dar erro.
- **Selo do DataJud:** dizia sempre "Chave configurada" (há a chave pública como padrão); agora "Chave pública do CNJ"
  ou "Chave própria".
- **Situação das chaves:** mostra quando a variável vem do ambiente do computador ("no ambiente"), que vale antes do
  arquivo; antes o painel podia dizer "vazia" para uma chave em uso.
- **Gravar chave:** só pede para reiniciar o serviço do WhatsApp quando a variável é dele.

## 0.123.2 — 05/12/2026

**Auditoria dos Ajustes (14 telas, advogada e equipe, 1440 e 390 px):**
- **Horários do atendimento:** recusa hora que não existe ("25:99") e o fim do horário da equipe antes do início (com
  ele, a assistente diria sempre que a equipe está fora). As conferências valem ao gravar, não ao ler, para uma
  configuração antiga não derrubar o atendimento. O painel grava os campos juntos (`adv whatsapp config --campos
  '{…}'`, novo): mudar 08–18 para 19–22 não passa mais por 19–18, e se um campo falha nada muda. O painel lateral
  também confere antes de enviar.
- **Contrato:** sem os dados de quem contrata, o pacote usa o nome e a OAB de Quem assina (antes saía [lacuna]). A
  prévia do contrato (Novo contrato e aba Contrato) vem do servidor com as [lacuna] de quem contrata e do cliente já
  preenchidas, como o pacote sairá (só para a advogada), e conta o que fica para completar.
- **Correção de 0.123.0:** a prévia do contrato guardava o texto na mesma variável do filtro de modelo da lista de
  Contratos; escolher um modelo no filtro quebrava a prévia.
- **Propostas padrão:** "Começar pelo texto que o escritório usava" com erro deixava o botão desligado e não avisava.
- **Metas e limites:** sair com mudança pergunta "Descartar alterações?"; meta ou limite fora da faixa é recusado com o
  nome da etapa e o foco no campo; no celular cada campo mostra o rótulo (antes não se sabia o que era cada número);
  títulos das colunas em 12 px.
- **Consultas:** antecedência e janela são obrigatórias (antes, apagar dava "Nada para gravar").
- **Automações:** o teto por caso não passa do teto do dia (lib, servidor e tela); descrições dos gatilhos sem nome de
  pasta nem de método.
- **Integrações:** ZapSign e Google Agenda mostram o selo pelas chaves obrigatórias ("Falta 1 chave"), como o WhatsApp.
- Textos: Gestão › Agora aponta o backup para o lugar certo; Pessoas não sugere `usuario novo` como equivalente de
  mudar o papel; feriados extras dizem onde mudam.

## 0.123.1 — 05/12/2026

**Aba Contrato da gaveta do caso em duas colunas:** à esquerda, a situação e o texto do contrato de honorários
(modelo de hoje com o cadastro do caso: preenchido em verde com ✓, em branco em âmbar com o nome legível e a contagem
do que vira [lacuna]), seguidos de quem assina, documentos, histórico e o que rodar; à direita, no lugar dos dados do
caso, os **campos do contrato** (cliente, contrato, escritório e data), cada um com o valor ou "Em branco" e os botões
para editar. Passar o mouse ou o foco num campo marca onde ele entra no texto. A gaveta abre a 1120 px nesta aba; no
celular, os campos vão para baixo do contrato.

## 0.123.0 — 05/12/2026

**Jurídico no padrão do LíderHub (padrão visual e funcional, identidade própria do painel):**
- **Modelos de peças:** frase de descrição sob a barra; o [Novo modelo] abre um menu com o caminho recomendado em
  destaque ("Partir de um modelo"), um "ou" e "Criar do zero"; "Partir de um modelo" abre uma galeria com busca e a
  primeira página de cada modelo em miniatura (campos em âmbar), em "Prontos do plugin" e "Do escritório"; cada cartão
  ganha [Ver] ao lado do [⋯], o título abre a prévia e um cartão tracejado "+ Novo modelo" fecha a grade. A prévia virou
  gaveta lateral de 672 px com a folha, os campos e [Editar] / [Usar num caso →].
- **Contratos:** descrição, botão primário **Novo contrato**, ↑ ↓ Home End andam entre as linhas (com legenda para o
  leitor de tela).
- **Novo contrato** (`#/documentos/contratos/novo`): tela de foco com barra de andamento e Cancelar; três passos (o
  que vai no pacote, para qual caso, revisar e gerar) com [Voltar] e [Continuar] no pé; ao lado, a prévia ao vivo do
  contrato de honorários: o campo preenchido pelo caso em verde com ✓, o que falta em âmbar com o nome legível e a
  contagem do que vira [lacuna]. Gerar roda `adv peca contratacao` e não envia nada: o pacote vai para Aprovações.
  Sair com algo escolhido pergunta "Sair sem gerar?" (foco em Ficar).

## 0.122.9 — 05/12/2026

**Gaveta do caso:** as 8 abas ficam numa faixa só, com rolagem horizontal, no lugar de quatro abas e o menu "Mais".
A aba aberta é centralizada; a sombra de cada lado aparece só quando há aba escondida daquele lado; a roda do mouse
rola a faixa para o lado; as setas, Home e End andam entre as abas. Conferido a 1440, 1024 e 390 px.

## 0.122.8 — 05/12/2026

**WhatsApp com várias pessoas no painel:**
- A conversa assumida é de quem assumiu (`controle: { por, em }` no estado do contato). Outra pessoa não assume, não
  devolve, não resolve e não envia nela: recebe "A conversa está com <nome> desde <hora>" (409 `com_outra`). O comando
  `adv whatsapp` recusa do mesmo jeito.
- A advogada pode **tomar a conversa**, confirmando antes; fica registrado de quem ela tomou (`tomada_de`). A equipe
  nunca toma. Para enviar numa conversa de outra pessoa, a advogada também toma antes.
- Tela: "Com <nome> desde <hora>" na lista e na conversa; para quem não é o dono, o lugar de responder diz com quem
  está e oferece só a nota interna (e "Tomar a conversa", para a advogada). Resolver em lote pula as conversas de
  outras pessoas.
- Conversas relê os dados a cada 10 s (as outras telas seguem em 30 s).
- Testes: duas pessoas da equipe e a advogada na mesma conversa, pelo painel e pelo comando.

## 0.122.7 — 05/12/2026

**Painel web (terceira auditoria completa):** 2.000 visitas de telas (advogada a 1440, 1024 e 390 px; equipe a
1440 e 390 px), cerca de 250 cliques e as 22 ações só da advogada chamadas pela equipe na API (todas recusadas com
403 e mensagem própria; CSRF, origem e Idempotency-Key conferidos). Nenhum erro de JavaScript nem resposta 4xx/5xx
inesperada. Corrigido:
- Intimações (DJEN): a 1024 px, a coluna com "Ligar a um caso" e "Criar caso" empurrava o cartão para fora da tela.
  Os botões ficam embaixo do texto da intimação, e o selo "Sem caso" à direita.
- Aba Documentos do caso, sem peças: dizia "adv peca nova"; agora diz que o redator da equipe de IA cria a peça a
  partir de um modelo.
- Celular: os links "agenda" e "ver tudo" dos cartões do Hoje tinham 19 px de altura; agora têm 28 px de alvo.

## 0.122.6 — 05/12/2026

**Painel web (pendências das auditorias):**
- Idempotency-Key em formato inválido diz isso ("8 a 80 letras, números, - ou _"); antes dizia que faltava.
- Ajustes: os comandos do terminal ficam escondidos; "Mostrar comandos", no alto da página, mostra todos (lembrado neste
  navegador). Ficam sempre à vista só onde o terminal é o único caminho (aba Contrato e Primeiros passos). Senha, túnel
  do WhatsApp e Lia sem jargão ("hash (scrypt)", "Tailscale Funnel", "/webhook", "executor").
- Contrato: o histórico diz "versão exata registrada" em vez do SHA-256.

**Testes:**
- Executor: os testes "um por vez" e "executor automático" falhavam com a máquina carregada (a execução falsa de 300 ou
  400 ms acabava antes de a próxima entrar na fila). Agora duram 1,5 s e conferem que a primeira ainda ocupa o executor;
  16 rodadas em paralelo sob carga sem falha.

## 0.122.5 — 05/12/2026

**Painel web (auditoria de UX, lote 3: celular e densidade):**
- Recusas: a mensagem diz o que só a advogada faz naquela ação ("exclui um caso", "manda rodar uma rotina", "muda os
  ajustes do escritório"…); antes era "aprova, decide e devolve" para tudo. A dica do botão desligado nomeia o botão.
- Conversas: saiu a aba Conversas/Contatos da lista (Contatos já está no menu); a linha diz quantas e ordena.
- Especialistas: a versão vai uma vez, ao lado de "Sua equipe"; Situação e Última execução só aparecem quando variam.
- Anexo da conversa: o tipo ("Imagem") não quebra mais em duas linhas.
- Lia aberta em tela média: o menu da seção recolhe enquanto ela estiver aberta (sem gravar a escolha) e a busca sai do
  cabeçalho, para o título não cortar.
- Celular: a barra do Funil numa linha só, com ícones (de 165 px para 61 px); na ficha, os selos numa linha e a régua
  rola até a etapa atual; na aprovação, o documento aparece inteiro (sem caixa rolando dentro da página) e as ações
  ficam presas embaixo enquanto se lê.

## 0.122.4 — 05/12/2026

**Painel web (auditoria de UX, lote 2: linguagem e clareza):**
- Aprovação: as impressões digitais (SHA-256) e o comando ficam em "Detalhes técnicos", recolhido; o texto diz "a
  versão exata que você leu". No registro, a coluna Hash virou "Versão lida" (o número fica na dica). O leitor de
  arquivos e as versões das peças também tiram o hash da vista.
- Comandos de terminal trocados por frases nas telas do dia a dia (Hoje, Prazos, Intimações, Produção, Gestão › Agora,
  Automações, Rotinas, Especialistas, motivos de botão desligado da equipe de IA). Ajustes continuam mostrando o
  comando, que é onde se explica como mudar algo no computador do escritório.
- Datas no formato brasileiro nos avisos do caso (prazo, agenda, "próxima ação atrasada desde 02/12/2026").
- Ficha do caso: uma tarefa só. Com decisão pendente, um cartão com "Ver e decidir" e a próxima ação como contexto
  (antes eram dois cartões com dois botões). "O que o adv conferiu" virou "Conferência automática", sem repetir o
  atraso da próxima ação; saiu "Montado a partir do caso.json".
- Avisos num lugar só, o sino: "Precisa de atenção" (avisos do painel) e os primeiros passos entram nele, e a contagem
  soma os dois. Saíram os chips do cabeçalho; o atalho de Aprovações fica só no celular (no computador, o menu já tem).
- Lia desligada: o botão diz "Lia desligada" e o painel mostra o motivo no alto, sem caixa de pergunta nem sugestões
  que não respondem. No celular, a Lia fecha ao navegar por um link, pelo sino ou pelo menu.

## 0.122.3 — 05/12/2026

**Painel web (auditoria de UX, lote 1):**
- Intimação sem caso: "Ligar a um caso" (equipe e advogada) vincula o processo e abre o prazo PROVISÓRIO, como a vigia
  faria; "Criar caso" abre o novo caso. Antes o painel só mandava rodar `adv caso processo` no terminal. Novo
  `adv vigia ligar` e ação `intimacao_ligar`; a vigia guarda a comunicação no alerta sem caso (o painel recebe só o id).
- Documentos › Faltando: a lista do que falta vem inteira, um documento por linha (saía cortada), e "Copiar o pedido"
  fica à vista, junto de "Abrir a conversa"; sem conversa, copiar é a ação principal.
- Aprovações: caso em etapa de portão sem o arquivo da etapa não entra mais na fila da advogada (não havia o que
  aprovar e a contagem subia); o caso mostra "Falta preparar a etapa".
- Conversa sem ninguém: um só "Assumir", no lugar de escrever, em vez de dois botões e um compositor desligado com o
  aviso por cima; a nota interna continua sem pedir assumir.

## 0.122.2 — 05/12/2026

**Painel web (pontos menores da auditoria):**
- Funil: o título conta os casos ativos, como o menu (dizia 20 com os encerrados, que têm o bloco próprio e vão na dica).
- Hoje: os cartões WhatsApp e Aguardam você dizem quantos já estão em "Faça agora" (o topo dizia 4 e o cartão, 3).
- Kanban: o número do rodapé da coluna não sai mais cortado ("3 caso"); o seletor cede espaço.
- Conversa com o especialista: na Equipe de IA, a caixa nomeia o caso escolhido (dizia "este caso" sem caso à vista)
  e ganhou rótulo para leitor de tela.

## 0.122.1 — 05/12/2026

**Painel web (auditoria de todas as páginas, em 3 larguras e nos dois papéis):**
- Ditado da Lia: o servidor proibia o microfone (`Permissions-Policy: microphone=()`) e o botão sempre falhava com
  "Libere o microfone"; agora `microphone=(self)`.
- Editor de modelo: leitura que falhava (modelo inexistente, sessão vencida, servidor fora) pedia de novo em laço,
  centenas de vezes por segundo; agora para no erro e mostra "Tentar de novo".
- Para a equipe, as aprovações dizem "Aguarda a advogada" / "esperando a advogada" (diziam "Aguarda você" e "esperando
  a sua decisão", mas só a advogada decide): selo do caso, Casos › Aguardando, filtro, menu de Aprovações, cartão do
  caso, detalhe da aprovação ("Com a advogada" quando ela assumiu), widget da Lia e texto de Automações.
- Celular: a barra de baixo mostra o degradê quando há mais seções para o lado e rola até a seção aberta (Marketing e
  Equipe ficavam escondidas); grupos de botões largos quebram a linha (Especialistas rolava a página de lado).
- Endereço desconhecido mostra "Página não encontrada" com "Ir para o Hoje" (mostrava o texto do protótipo, "Esta
  tela entra na fase 1"); caso que não está no painel diz se está arquivado ou não existe (caía na lista sem aviso).

## 0.122.0 — 05/12/2026

**Equipe de IA › Especialistas (correções):**
- Painel aberto antes da atualização: em vez de "Não consegui ler: Não encontrado" a cada clique, a tela diz que o
  servidor do painel precisa ser reiniciado, com "Tentar de novo".
- A ficha do especialista rola dentro do conteúdo (no celular passava por baixo da barra de navegação).
- "Lê" e "Grava" pegam o parágrafo inteiro do agente e só arquivos e pastas (a Triagem mostrava 3 dos 6 arquivos;
  outros mostravam comandos).
- Testar: a conversa já vem com o especialista da ficha, sem o segundo título e sem o seletor repetido.
- Modelos: citação (`>`) aparece como bloco de citação; o cartão mostra tipo e área (o caminho vai na dica).
- Lista: cabe sem rolar de lado (descrição com reticências; em tela estreita somem Versão, Processos, Modelo e
  Última execução); a versão aparece só como número.
- Base de conhecimento em lista (a tabela rolava de lado em telas médias).
- Textos sem artigo no nome ("o Triagem"); Ativação diz quantas etapas automáticas; no celular o tópico aberto
  fica à vista na faixa.

## 0.121.0 — 04/12/2026

**Menus recolhíveis:** a coluna do menu da seção recolhe para uma faixa de ícones de 56 px (botão no pé da coluna ou
tecla `[`), com o nome na dica e a contagem como selo; o trilho de tópicos do especialista recolhe do mesmo jeito. A
escolha fica guardada no navegador; no celular nada muda.

**Revisão do painel:** varredura das 424 telas em 1440 px e no celular e cliques nos botões das telas principais, sem
erro. Ajustes: nome longo do especialista quebra linha no celular; peças por área nos modelos do Redator, sem o LEIA-ME;
texto de peça larga rola dentro do quadro; nomes de modelo com acento.

## 0.120.0 — 04/12/2026

**Equipe de IA › Especialistas no modelo do LíderHub:** lista com busca, filtros (Todos, Com atividade, Com pedido),
frente, processos, modelo, pílula de versão e menu ⋯. A tela de cada especialista tem trilho de tópicos com o estado em
uma linha (Testar com a visão Mapa, Respostas, Modelos e mensagens, Integrações, Ativação, Execuções e feedback),
Avançado em quatro abas (instruções e regras da equipe, processos com etapas, base de conhecimento com leitura das
referências, propriedades) e a coluna da Lia com o que pede atenção. Tudo lido dos arquivos do plugin; o painel não
edita agente.

## 0.119.0 — 04/12/2026

**Equipe de IA:** seção própria no trilho com Especialistas, Execuções e Automações (saíram de Gestão). No celular,
Gestão fica no menu da conta.

## 0.118.0 — 04/12/2026

**Gestão › Especialistas:** lista da equipe de IA e tela de cada especialista (visão geral, execuções, pedidos e chamar em um
caso), só de leitura.

## 0.117.2 — 04/12/2026

**Hoje:** Vigia sem comando de terminal e na coluna mais curta; pedidos à equipe sem "Especialista:" repetido; no
celular, os cinco números em três colunas.

## 0.117.1 — 04/12/2026

**Modais maiores:** edição de 440 para 640 px e prévias (mensagens do escritório) de 760 para 960 px.

## 0.117.0 — 04/12/2026

**Hoje:** "e mais N" vira botão que mostra o restante; Vigia passa para a coluna da agenda, com rótulo legível e até três
linhas.

**Drawer do caso:** no Resumo, a lateral não repete próxima ação e prazo; a régua mostra o nome só da etapa atual e das
vizinhas; quatro abas à vista e as demais em "Mais"; "Copiar resumo" e "Imprimir" em "Mais ações".

## 0.116.3 — 04/12/2026

**Corrigido:** "Editar dados" no drawer do caso abria o menu sem clique (nascia fora do diálogo modal). Os botões da
lateral do drawer deixam de se sobrepor. Em Gestão, as linhas de rotinas em Execuções ganham respiro e os
botões de Rotinas ficam alinhados. Data com hora mostra o dia local (à noite aparecia o dia seguinte).

## 0.116.2 — 04/12/2026

**Espaçamento** (varredura de 37 telas em 1300, 1024, 768 e 390 px):

- Nenhuma tela rola a página de lado em 768 px (cabeçalho compacto).
- Produção, Execuções, Alertas e Aprovações sem estouro por dica escondida ou coluna rígida.
- Pílulas do cabeçalho só com ícone abaixo de 1536 px, sem corte e mais próximas.
- Avisos com margem dentro dos quadros; grupo único no menu de Casos; legenda do menu quebra linha;
  tabela de campanhas, lista de aprovações e cartão de caso no celular alinhados.
- Toque: ações da linha com fundo; celular: lista em cartões não passa por cima da barra de baixo.

## 0.116.1 — 04/12/2026

Cabeçalho da caixa de conversas volta a mostrar só "Conversas": com a trilha, a tela de 768 px rolava até 932 px.

## 0.116.0 — 04/12/2026

**Painel reorganizado** (decisão do dono; `docs/plano-organizacao-do-painel.md`). Endereços antigos continuam valendo.

- "Operações" vira **Gestão**: operação (Agora, Rotinas, Automações, Execuções, Lixeira) e números (Produção,
  Atendimento, Uso de IA).
- "Escritório" no trilho vira **Início** (Hoje, Primeiros passos); o Funil e as visões salvas vão para Casos.
- **Conversas** ganha coluna lateral (Caixa, Contatos, Mensagens prontas, Agendadas), no lugar dos botões do topo.
- Backup sai de Ajustes › Escritório para Gestão › Rotinas; "Lia" em Ajustes vira "Lia do painel"; o botão de som
  sai do trilho (fica em Ajustes › Alertas e sons).

## 0.115.2 — 04/12/2026

**Sidebar** (pedido do dono): trilho de 64 para 72 px, itens de 60 para 64 px e intervalo de 2 para 4 px;
"Documentos" e "Aprovações" deixam de encostar nas bordas.

## 0.115.1 — 04/12/2026

**Normas dos roteiros conferidas** (Planalto e Congresso, 04/12/2026):
- **Apostas:** a MP 1.394, de 25/09/2026, proíbe as apostas de quota fixa (em tramitação, prazo final 04/03/2027). O
  roteiro foi reescrito: devolução de saldo e apostas em aberto, depósito depois da proibição, quatro dados novos.
- **Consignado:** a MP 1.355/2026 perdeu a vigência em 31/08/2026; saiu o aviso do roteiro.
- **Art. 73-A da Lei 8.213:** duplicado entre as Leis 15.415/2026 e 15.371/2026; revisão marcada para janeiro de 2027.

## 0.115.0 — 04/12/2026

**Roteiros do atendimento, lote 5: no painel** (fecha o plano de `docs/plano-roteiros-de-atendimento.md`):
- Ajustes › Atendimento › **Roteiros** (só a advogada): ligar e desligar, ver o que cada um pergunta e quando passa à
  equipe, editar os critérios do BPC; seção **Fora do perfil** com as conversas marcadas.
- `adv whatsapp roteiros`; `roteiros.ativos` só aceita roteiro que existe; idade mínima do BPC de 18 a 65.
- Consignado e apostas pedem confirmação para ligar (normas a conferir).
- Avaliação: cenários para os sete roteiros de outras áreas; o campo `roteiros` do cenário os liga.

## 0.114.0 — 04/12/2026

**Roteiros do atendimento, lote 4: outras áreas** (`lib/atendimento/roteiros-outras-areas.mjs`):
- Sete roteiros: **trabalhista**, **vinculo**, **rescisao_indireta**, **acidente_trabalho**, **consignado** (RMC/RCC),
  **conta_suspensa** e **apostas**.
- **Desligados por padrão.** `roteiros.ativos` vazio passa a valer "os previdenciários" (antes, "todos"); os de outras
  áreas só entram se listados. Propostas padrão mostram só os roteiros ligados (e os que já têm texto).
- `estimar_prazo_trabalhista`: 2 anos da saída (CF, art. 7º, XXIX; CLT, art. 11); a 90 dias do fim, fila urgente.
  `prescricao_bienal` só depois da estimativa que confirma.
- **Risco à vida** (`RISCO_A_VIDA`): antes do modelo, em qualquer assunto e com pessoa no controle: CVV (188), SAMU
  (192) e fila `vulnerabilidade` urgente. A mesma orientação entra nas instruções do agente da Meta (caminho A).
- Fontes conferidas no Planalto em 04/12/2026 (lista em `referencias/roteiros-de-atendimento.md`). A conferir: situação
  da MP 1.394/2026 (apostas) e da MP 1.355/2026 (consignado); o roteiro das apostas não cita artigo da Lei 14.790.

## 0.113.0 — 04/12/2026

**Roteiros do atendimento, lote 3: incapacidade, auxílio-acidente e salário-maternidade** (plano em
`docs/plano-roteiros-de-atendimento.md`):
- Roteiros novos em `lib/atendimento/roteiros.mjs` = `referencias/roteiros-de-atendimento.md`: **incapacidade**
  (auxílio-doença e aposentadoria por invalidez, inclusive pedido negado, benefício cortado e com data para acabar),
  **auxilio_acidente** e **maternidade**, com dados, etapas, fora do perfil e base (fatos com fonte, perguntas, objeções).
- Ferramentas novas do atendente: `estimar_cobertura_inss` (qualidade de segurado na data do fato pelo `qualidadeEm`:
  graça de 12, 24 ou 36 meses, 6 do facultativo, contada da cessação no benefício cortado) e `estimar_maternidade`
  (quem paga, período e limite de 5 anos pelo `analisarMaternidade`). O resultado não é dito à pessoa.
- `sem_cobertura_inss` só se marca depois da estimativa e se ela der fora do período de graça; `fato_ha_mais_de_5_anos`
  só depois da estimativa e com a idade da mãe no parto de 16 anos ou mais (a prescrição não corre contra menor de 16).
- Tipo de dado `data` (DD/MM/AAAA ou MM/AAAA → AAAA-MM-DD ou AAAA-MM). Benefício `auxilio_acidente` no atendimento
  (lista de documentos de incapacidade).
- Prorrogação do auxílio-doença: o roteiro diz "antes da data de cessação" e passa à equipe como prazo correndo; a lei
  e o decreto não fixam um número de dias (Lei 8.213, art. 60 §9º; Decreto 3.048, art. 78 §§2º e 4º).
- Fontes conferidas no Planalto em 04/12/2026: Lei 8.213, arts. 15, 18 §1º, 25 I, 26 I e II, 42, 45, 59, 60, 61, 86,
  124 e 151; Decreto 3.048, arts. 13 II e 78. Aviso: a Lei 15.371/2026 (salário-paternidade, vigência em 01/01/2027)
  também insere um art. 73-A na Lei 8.213; conferir a numeração no DOU antes de janeiro.
- Avaliação: 5 cenários novos (categoria `roteiro`) para os três roteiros.

## 0.112.0 — 04/12/2026

**Roteiros do atendimento, lote 2: proposta padrão** (decisão do dono, 04/12/2026):
- `lib/atendimento/propostas.mjs` e `adv whatsapp proposta-padrao`: a advogada escreve e aprova uma vez, por roteiro, o
  texto da proposta de honorários. A aprovação guarda o SHA-256; mudou o texto, ela cai. Não aprova texto com marcador
  nem com o que a guarda de saída barra. `--modelo` parte do texto que o escritório usava no BPC.
- Atendente: `apresentar_proposta_padrao` (o sistema manda o texto exato depois da introdução e pergunta se fica bom) e
  `registrar_resposta_proposta` (aceite abre o caso e segue para os dados do contrato; objeção respondida uma vez;
  recusa só depois da objeção, e vai para a equipe). O turno diz se há proposta padrão aprovada para o roteiro.
- Painel: Ajustes › Atendimento › Propostas padrão, só a advogada (escrever, começar pelo texto do escritório,
  aprovar com o hash do texto mostrado, retirar). Rotas `/api/propostas-padrao` e `/api/proposta-padrao/salvar`; ações
  `proposta_padrao_aprovar` e `proposta_padrao_retirar`.

## 0.111.0 — 04/12/2026

**Roteiros do atendimento, lote 1** (pedido do dono: trazer a inteligência dos agentes do LíderHub; plano em
`docs/plano-roteiros-de-atendimento.md`):
- `lib/atendimento/roteiros.mjs` = `referencias/roteiros-de-atendimento.md` (teste `roteiros-atendimento`): roteiros
  com quando usar, dados, etapas, critérios de fora do perfil e base (fatos com fonte, perguntas frequentes, objeções).
  Lote 1: **triagem** e **BPC/LOAS** completo (identificação, saúde com a lista de atenção, renda da casa pelo grupo do
  art. 20 §1º, laudo, pedido no INSS, consulta), reescritos com as regras do ADV.
- Ferramentas novas do atendente: `registrar_dados_roteiro` (dados por roteiro, com tipo), `estimar_renda_bpc` (renda
  por pessoa pelo `analisarBpc`, com o salário mínimo da tabela; o resultado não é dito à pessoa) e
  `marcar_fora_do_perfil` (anota o critério, fila com o motivo novo `fora_do_perfil` e só uma frase neutra; nunca
  "não tem direito"). `registrar_ficha` ganhou o campo `roteiro`.
- "Tenho direito?" num assunto com roteiro: o atendimento explica que quem avalia é a advogada e segue as perguntas;
  passa a ela só se a pessoa insistir.
- Critérios do escritório em `atendimento/config.json › roteiros` (`bpc_idade_minima` 64, `bpc_condicao_unica_adulto`,
  `ativos`), editáveis com `adv whatsapp config --campo`.
- Fatos do BPC conferidos no Planalto em 04/12/2026 (Decreto 6.214, arts. 12 §2º, 22 e 23).
- Avaliação: 5 cenários novos do BPC (categoria `roteiro`) e a expectativa `estado.roteiro`; `pc-bpc` passa a esperar
  o roteiro em vez da transferência.

## 0.110.0 — 04/12/2026

**Cabeçalho do painel** (pedido do dono, da auditoria do cabeçalho):
- **Hora da leitura à vista:** "sex, 04/12 · atualizado 18:30" (antes a hora só aparecia ao passar o mouse). Se a
  última leitura falhou, "sem atualizar desde 18:30"; se passou de 2 minutos sem ler (o painel relê a cada 30 s),
  "dados de 18:30", os dois em laranja, com a dica do que fazer. A hora se atualiza no lugar, sem redesenhar a tela.
- **Trilha:** a seção ("Ajustes" em "Ajustes › Lia") é um link para o começo dela.
- **Busca:** o atalho `/` aparece dentro do campo (some ao focar ou digitar e em tela de toque; `aria-keyshortcuts`).

## 0.109.1 — 04/12/2026

**Ajustes › Lia revista** (pedido do dono): abertura sem jargão nem caminho de arquivo; seção Situação (Lia ligada ou
desligada, com link para Operações, e onde ficam as regras, com a dica de como ajustar); cartões Não útil e Útil;
filtros só com avaliações (e abre em Todas quando não há "Não útil"); "Nenhuma avaliação ainda"; o texto não diz mais
"de todas as pessoas" (só a advogada pergunta à Lia); cada avaliação com [Copiar pergunta e resposta]; a lista fica
dentro do quadro, separada por filetes. Filtros dentro do quadro de uma seção de Ajustes (Lia, Execuções) com respiro.

## 0.109.0 — 04/12/2026

**Padrões do LíderHub de `referencia-ui/23` (Anúncios e Disparo) no painel** (pedido do dono):
- **Lista de casos:** o que falta ("Falta decisão", "Falta 2 documentos", "Pode protocolar") vai na linha de apoio,
  sob o nome e antes do benefício, quando a coluna Prontidão não está à mostra. A linha continua com 44 px; se não
  couber, a reticência corta o benefício, não a pendência.
- **Anúncios:** o selo diz só o estado (Rascunho, Pacote gerado, Pacote desatualizado, Descartada); a pendência vai
  sob o nome. Aba sem campanha fica apagada e não se escolhe; pela URL, cai em Todas. Corrigido o "Falta: falta a
  imagem…" (também no motivo do Gerar pacote).
- **Campanha:** contador dentro do campo no texto e no título; contador também na resposta do escritório (passo 4);
  "O que esperar" com o número grande (verba em 30 dias), a outra escala (por dia e por semana) e de onde vem a conta;
  [Gerar pacote] desligado aponta para "Pronto para gerar o pacote?" e para a conferência da advogada.
- **Mover caso de etapa:** o quadro abre com "Pronto para ir a <etapa>?" e o número de pendências; o [Mover]
  desligado aponta para ele. Aprovações: botão desligado sem arquivo diz por quê.
- **Produção:** cada número tem a ⓘ com a fonte e o limite da conta, tirados do `adv` (ex.: "Prazo marcado como
  cumprido sem a data não entra", "Desistência e arquivamento não entram").
- **Teste intermitente das automações corrigido:** o relógio dos arquivos pode ficar uns milissegundos à frente do
  `Date.now()`, e o arquivo recém-escrito às vezes não "assentava" com `assentar_min: 0`. Os seis passos que vêm logo
  depois de escrever um arquivo usam 2 s de folga (só no teste; na prática o padrão é 2 minutos).

## 0.108.0 — 04/12/2026

**O `/adv` liga o painel com o executor da equipe por padrão** (pedido do dono): `painel_executor` ausente na
configuração agora vale "sim" (`lib/fontes/apis.mjs`). O painel sobe com `--executor --automacoes`, como o
`adv servidor`; as regras do executor não mudam (só a advogada roda, um por vez, teto de gasto e tempo) e as automações
continuam desligadas até a advogada ligar. Para ligar sem o executor: `adv config --painel-executor nao` (ou
`ADV_PAINEL_EXECUTOR=0`). Painel já no ar sem o executor não é religado: o `/adv` avisa para fechar e abrir de novo.

## 0.107.0 — 04/12/2026

**Itens 198 e 204 da fila do LíderHub, adiantados** (pedido do dono):
- **Modelos de peças (198):** cada modelo diz quantas vezes foi usado nos casos ("Usado N vezes" / "Ainda não usado").
  A conta é do `adv` (`usoDosModelos` em `lib/escritorio/modelos-escritorio.mjs`, campo `usos` do catálogo): as peças e
  os documentos gerados em `adv/pecas/` e `adv/contratos/` de cada caso, pela 1ª linha que o `adv peca nova` grava
  ("<!-- modelo: … -->"), sem ler o texto da peça e sem seguir link. Título cortado com a dica; a miniatura aparece
  também na Lista (24×30 px, linha com 47 px). A miniatura continua desenhada, não é a página de verdade.
- **Contratos (204):** filtro Modelo só com os modelos em uso (com a contagem); ordenação só em Pacote aprovado e
  Assinado; o modelo aparece embaixo da situação; coluna "PDF assinado" (Na pasta / —) e a planilha com Modelo e PDF.
  A linha inteira já abria o contrato do caso. O `adv painel --web` passa `modelo` e `pdf_assinado` (só sim ou não,
  nunca o caminho).
- **Falta no 204:** o botão [Baixar o PDF original]. O PDF assinado fica em `documentos/07-contrato-e-procuracao/`, e o
  painel não lê `documentos/` (regra de `arquivos-do-caso.mjs`): baixar pelo painel precisa de decisão do dono.
- Protótipo: modelos do plugin com uso fictício e o resumo do contrato nos casos assinados.

## 0.106.1 — 04/12/2026

**Item 203 da fila do LíderHub, adiantado** (pedido do dono): toda pergunta de descarte (e toda confirmação com Cancelar) do painel web abre com o foco no
botão que não perde nada, então Enter nunca descarta. Vale para as 6: rascunho de texto ("Continuar escrevendo"),
ajustes e Alertas e sons ("Continuar editando"), editor de modelo ("Ficar"), campanha com alteração ("Continuar
editando") e descartar campanha ("Cancelar"). O mesmo nas 4 confirmações com Cancelar: assumir ou resolver conversas em lote, apagar
conversa da Lia (sem desfazer), tirar anúncio da campanha e gerar mídia paga. Antes, o foco ia para o primeiro botão: "Guardar rascunho" e "Salvar e
sair" faziam a ação com Enter. No protótipo: mudar o volume em Alertas e sons, sair e apertar Enter deixa a pessoa na
tela com a mudança.

## 0.106.0 — 04/12/2026

**Segundo bloco da auditoria de UX do painel web** (pedido do dono):
- Alvos maiores: o cabeçalho inteiro da coluna ordena (o botão tinha 17 px de altura; a alça de largura continua na borda
  direita); a célula inteira marca a linha (a caixa tem 16 px); "O que é isto" com 24 px; em tela de toque, caixas de
  22 px e os botões de coluna e de copiar com 36 px.
- Ficha do caso sem repetição: o Resumo não repete prazo, documentos e próxima ação (já estão nos cartões de cima) e o
  "Remarcar ação" saiu da coluna da direita (fica no cartão; a linha Próxima ação continua editável). A etapa atual na
  régua do topo aparece sempre com o nome inteiro.
- O aviso "N casos sem próxima ação" do topo pode ser dispensado (neste navegador) e volta quando aparece mais um caso
  sem próxima ação.
- Conversas: o nome de cada pílula (Assistente, Equipe, Pessoa, Encerradas) embaixo dela; horário com 12 px.
- Hoje: "dia todo" aparece uma vez só na linha do dia.
- "Pular para o conteúdo" para quem usa o teclado (aparece só com o foco).
- Conferido sem mudança: as ações da conversa já têm o botão ⋯ (ao passar o mouse e sempre visível no toque); a letra
  abaixo de 12 px é só a das iniciais dos avatares. As 13 larguras de quebra do CSS ficam para quando houver conferência
  no celular.

## 0.105.3 — 04/12/2026

**Primeiro bloco da auditoria de UX do painel web** (pedido do dono):
- Um nome por seção: o trilho e a página diziam Conversas e o cabeçalho, Atendimento (agora tudo Conversas); o trilho
  dizia Ajustes e o submenu, Configurações (agora tudo Ajustes).
- Prontidão na Lista de casos com o texto curto ("Falta decisão", "Pode protocolar", "Falta 1 documento"), o inteiro na
  dica; largura padrão 140 → 165 px. Nenhum selo cortado no protótipo, com ou sem larguras guardadas.
- Número de não lidas das Conversas: texto na cor do painel em vez de branco (no tema escuro o amarelo com branco dava
  1,7:1).
- Conferido de novo: os selos coloridos do tema claro passam de 4,5:1 (a primeira medição da auditoria tinha lido errado
  as cores em `color(srgb …)`), e a aba Contatos também passa.

## 0.105.2 — 04/12/2026

**Próxima ação mais larga na Lista de casos** (pedido do dono): a largura padrão da coluna passou de 280 para 400 px,
com ou sem coluna redimensionada (sem larguras guardadas, a coluna nasce com 400 px de mínimo; antes a tabela automática
a espremia para ~320 px). Saiu o teto antigo de 280 px da célula. No protótipo, as ações cortadas com … caíram de 11
(ou 7, sem larguras guardadas) para 1 em 14. Quem já arrastou a coluna mantém a largura escolhida.

## 0.105.1 — 04/12/2026

**`INSTALAR.md` atualizado** (pedido do dono): o painel do `/adv` é
o `painel-web/` do plugin em http://127.0.0.1:8787, sem build (saiu o trecho do painel antigo em Next.js, porta 3333,
`adv config --painel-web`); o primeiro usuário do painel entra no passo 5; `adv servidor --fundo` para o painel sempre no
ar; a organização ao ligar ganhou seção própria, marcada como opcional e desligada; a rotina aponta os timers do
`ferramentas/agendamento/instalar.sh`; o guia do Windows é o `INSTALAR-WINDOWS.md`.

## 0.105.0 — 04/12/2026

**O `/adv` pode ligar o painel com o executor da equipe** (pedido do dono): `adv config --painel-executor sim|nao`
(`painel_executor` na configuração, `ADV_PAINEL_EXECUTOR` no ambiente; desligado por padrão). Com a opção, o `/adv` liga o
painel com `--executor --automacoes`, os mesmos argumentos do `adv servidor`, só em 127.0.0.1; as regras do executor não
mudam (só a advogada roda, um pedido por vez, teto de gasto e tempo; automações continuam desligadas até a advogada ligar).
O `/adv` guarda em `~/.cache/adv/painel-web.json` o processo que ligou e se tem o executor: se o painel já estava no ar
sem ele, o `/adv` não o religa (as sessões ficam na memória e todos sairiam) e avisa o que fazer. `adv config` mostra a
escolha. Testado com um escritório de teste: liga com o executor, avisa no painel antigo, recusa valor diferente de sim/nao.

## 0.104.0 — 04/12/2026

**Listas numa linha só** (pedido do dono): no computador, nenhuma linha de lista quebra mais. Na Lista de casos a próxima
ação vira "quando · o que fazer" (a data vem antes, nunca é cortada e mantém o vermelho de vencida; o texto corta com …),
o benefício segue o nome na mesma linha ("Nome · Benefício", no modo confortável) e as linhas ficam com 44 px (compacta) e
52 px (confortável), antes 52 e 64. Nas outras tabelas (Documentos, Contatos, Marketing…) o texto longo corta com … e o
detalhe que ficava embaixo do nome segue na mesma linha depois de um ·. A célula cortada mostra o texto inteiro na dica ao
passar o mouse; a coluna continua ajustável. Conferido nas 48 telas do protótipo (14 tabelas): nenhuma linha passa de 52 px.
No celular as listas continuam em cartões.

## 0.103.4 — 04/12/2026

**Coluna de seção um pouco mais larga** (pedido do dono): `--coluna` de 224 para 248 px. Medidos os títulos de todas as
seções do protótipo, o mais longo ("Acima da meta da etapa", em Casos, 233 px com o número) quebrava linha; agora cabe
numa linha com uns 15 px de folga. Os itens com título e descrição continuam em duas linhas, como desenhados.

## 0.103.3 — 04/12/2026

**Ícones do fim da linha de novo na horizontal** (pedido do dono; regressão da 0.103.1): o `> :not(.sr)` deixou a regra
dos botões da célula Abrir mais forte que o `inline-flex` das ações da linha, que viraram uma grade de 28 px e empilharam
os ícones. A regra volta a `> *`, o rótulo oculto ganha a própria regra (`> .sr`, 1 px, a rolagem continua sem sobra) e o
grupo de ações tem largura automática, então o fundo cobre todos os ícones ao passar o mouse.

## 0.103.2 — 04/12/2026

**Última coluna da Lista de casos sem corte** (pedido do dono): com larguras de coluna salvas, a última coluna (em geral
Contrato) recebia só a largura escolhida, mas 44 px dela ficam reservados para o Abrir, que flutua por cima; o selo
"Assinado" ficava cortado debaixo dos botões. A reserva agora soma à largura da última coluna (na tela, no total da tabela
e ao arrastar); a largura guardada e a anunciada ao leitor de tela continuam sem a reserva.

## 0.103.1 — 04/12/2026

**Rolagem lateral da Lista de casos sem sobra** (pedido do dono): o rótulo oculto "Abrir" do cabeçalho herdava os 28 px
dos botões da linha e saía pela direita da tabela, então a rolagem lateral passava do fim e mostrava uma faixa vazia depois
da última coluna. A regra dos botões da célula Abrir agora ignora o rótulo oculto (`> :not(.sr)`); rolada até o fim, a
tabela termina rente à moldura. Conferido em todas as telas do protótipo com tabela: nenhuma rola além da própria tabela.

## 0.103.0 — 04/12/2026

**Acabamento dos outros quadros de tabela** (pedido do dono; o mesmo da Lista de casos na 0.101.0): nas tabelas com colunas
ajustáveis, a borda e os cantos passaram da tabela para o quadro que rola. Quando uma coluna é alargada além do quadro, a
tabela rola por dentro e a moldura continua fechada nos quatro lados (antes a borda direita ficava cortada). O quadro
acompanha a altura da tabela (sem caixa vazia embaixo), com 16 px de margem; a barra de rolagem fica fina e visível, e dá
para arrastar a tabela para o lado com o mouse. Ajustes e relatórios mantêm o espaçamento próprio; no celular nada muda.

## 0.102.0 — 04/12/2026

**Colunas ajustáveis em todas as tabelas do painel** (pedido do dono; LíderHub, `referencia-ui/22`): toda tabela com três
colunas ou mais (Documentos, Marketing, Ajustes, Operações, as abas do caso…) ganha a alça na borda direita de cada
cabeçalho, como a Lista de casos (`ajustarColunas` em `app.js`). Arrastar, ou focar a alça e usar ← →, muda a largura
(70 a 600); no primeiro ajuste as colunas ficam fixas e a tabela rola para o lado se passar do quadro; clique duplo na alça
volta ao automático. Fica guardado no navegador, por pessoa, tela e conjunto de colunas. Seleção, coluna de menu sem nome,
tabelas dentro de arquivos e da Lia ficam de fora; no celular (cartões) a alça some. Correção: a alça ficava meio coberta
pelo cabeçalho vizinho e o arraste selecionava o texto; agora fica inteira dentro da própria coluna.

## 0.101.1 — 04/12/2026

**Lista de casos: o quadro acompanha a lista** (pedido do dono): o quadro crescia até o fim da tela mesmo com poucos casos,
deixando uma caixa vazia embaixo. Agora ele fecha logo depois da última linha e só rola quando a lista passa da altura da tela.

## 0.101.0 — 04/12/2026

**Lista de casos: teclado, foco e acabamento do quadro** (pedido do dono; passada complementar em
`internos/conhecendomike/referencia-ui/22-operacao-medidas-tema-claro.md`): as setas ↑ ↓ andam entre as linhas (Home e
End vão à primeira e à última) e a linha aparece abaixo do cabeçalho e acima da barra dos marcados; a linha com o foco do
teclado tem contorno e fundo; ao fechar a gaveta o foco volta à linha do último caso visto (também depois do J/K); a alça de
redimensionar anuncia a largura atual e os limites (70 a 600). Acabamento: a borda e os cantos passaram da tabela para o
quadro que rola, que agora fecha nos quatro lados com 16 px de margem embaixo; a folga de 72 px só aparece com a barra dos
marcados, e aí a última linha ganha a linha de baixo. Correção: marcar um caso e abrir ou fechar a gaveta mandavam a lista
de volta ao começo; a rolagem (para baixo e para o lado) agora fica onde estava.

## 0.100.0 — 04/12/2026

**Lista de casos com quatro ajustes do LíderHub** (pedido do dono; medidas em
`internos/conhecendomike/referencia-ui/22-operacao-medidas-tema-claro.md`): cabeçalho sem caixa alta (12 px, peso 600);
sombra da coluna Caso só depois de rolar para o lado; Abrir fixo à direita, com largura 0, flutuando sobre a última
coluna (o degradê de "há mais colunas" passou para trás dele); bordas verticais leves entre as colunas na densidade
compacta.

## 0.99.0 — 04/12/2026

**Gaveta do caso, como no LíderHub** (pedido do dono): anterior e próximo no cabeçalho ("3 de 17", teclas J e K), na
ordem e com os filtros da Lista que está por trás, sem fechar a gaveta; Etapa, Responsável e Próxima ação editáveis no
painel lateral, com os mesmos editores da célula.

## 0.98.0 — 04/12/2026

**Edição na célula da Lista** (pedido do dono): clicar na Etapa, na Próxima ação ou no Responsável edita ali mesmo. Etapa
passa pelas mesmas regras de portão do Kanban. Novo `adv caso responsavel` (ação `caso_responsavel`), com histórico.

## 0.97.1 — 04/12/2026

**Lista de casos** (pedido do dono): arrastar com o mouse para rolar de lado; linhas de altura igual (52 px, ou 64 px na
confortável); largura mínima da Próxima ação; "Definir ação" no caso sem próxima ação; "—" no prazo vazio; Enter num
botão da linha não abre mais o caso. Com coluna redimensionada, as outras não espremem mais (a tabela rola). Nada vaza à esquerda da coluna fixa. Prazos em dias por extenso ("1 dia", "12 dias"), nunca "12 d".

## 0.97.0 — 04/12/2026

**Painel web: menu da conta e Lista de casos** (pedido do dono).
- Menu da conta no padrão do LíderHub: 213 px, status Disponível, Em pausa e Offline (só informa, neste navegador),
  "Primeiros passos" e tema em três botões de ícone.
- Lista de casos: seleção e Caso fixos à esquerda; rolagem sem barra visível (degradê à direita quando há mais
  colunas); nome e benefício em duas linhas; Próxima ação com a data embaixo; densidade compacta ou confortável no
  menu Colunas; "Em dia" em selo; "Prazo urgente" sem repetir a data da coluna Prazo; dica no carimbo da Etapa.
- Celular: a barra de navegação e as abas rolam na horizontal sem cortar rótulos.
- Manutenção: passos de instalação no README; o modelo da Lia entrou em `referencias/roteamento.md`, com teste;
  teste instável das automações corrigido.

## 0.94.0 — 03/12/2026

**Documentos, seção própria no painel** (decisão do dono). Nova entrada no trilho, logo depois de Casos, com o número
do que chegou e falta organizar:
- **A organizar:** por caso, o que chegou (WhatsApp, painel ou pasta do caso) e ainda não foi classificado, com
  "Pedir para organizar" (Organizador documental) e "Abrir" no caso. A contagem já existia na tela, mas o servidor
  não a enviava: agora `adv painel --web` conta sem ler o conteúdo dos arquivos.
- **Faltando:** o que pedir ao cliente em cada caso, com "Abrir a conversa" (quando o caso tem WhatsApp) e "Copiar o
  pedido". O painel continua sem enviar nada ao cliente.
- **Todos os documentos:** os documentos de todos os casos, com busca e filtro por tipo e situação (a organizar,
  vencido, ilegível, duplicado), de onde vieram e quando. Comando novo: `adv documentos todos`.
- **Modelos de peças e Contratos** saíram de Casos para cá; Casos fica só com o funil. Os endereços antigos levam
  para os novos.

## 0.93.0 — 03/12/2026

**Operações, a central do escritório no painel** (decisão do dono). Nova seção no trilho, entre Aprovações e Marketing:
- **Agora:** o que pede atenção no topo (servidor fora do ar, automação pausada, rotina atrasada, backup sem pasta),
  o estado do painel, da equipe de IA e da Lia, as execuções e o gasto de hoje, as automações, as rotinas com
  "Rodar agora" e o último backup. O número no trilho é o que pede atenção.
- **Rotinas, Execuções e Lixeira** saíram de Ajustes › Acompanhar para cá; o endereço antigo leva para o novo.
- Só a advogada roda; a equipe vê tudo.

## 0.92.0 — 03/12/2026

**"Copiar comando" virou "Rodar"** (decisão do dono). Onde o painel montava um comando para colar no terminal, ele
agora roda o `adv`, com quem fez e as regras de cada papel; o comando continua à vista ("O que o painel roda").
- **Novo compromisso** e **Lançar prazo** num clique: o adv conta o vencimento e lança no caso, a conferir.
- **Gerar o pacote de contratação** e **ver o que iria para o ZapSign** (prévia sem o nome de quem assina).
- **Usar o modelo num caso** cria a peça e, se sobrar lacuna, oferece "Pedir ao redator para completar".
- **Testar a assistente** mostra a resposta no próprio diálogo; `adv whatsapp simular --sem-gravar` não deixa mais
  o contato "Simulação" na lista da equipe.
- **Rotinas:** "Rodar agora" (vigia e backup, só a advogada) em Rotinas, Integrações e Primeiros passos; os
  interruptores de "Ao abrir e avisos" gravam ali mesmo.
- Ficam no terminal, com o motivo na tela: pastas, chaves, o envio ao ZapSign (manda o link ao cliente) e o que usa
  chave. Regras em `referencias/escritorio.md`.
- **Corrigido:** `adv assinatura preparar` com um arquivo do pacote aprovado fora da pasta caía com erro do sistema
  (ENOENT); agora recusa dizendo qual arquivo falta.

## 0.91.0 — 03/12/2026

**Modelos editáveis pelo painel** (decisão do dono; LíderHub, Jurídico › Modelos de contrato; backlog 41 e 198–202).
- **Editar** (Casos › Modelos › `⋯` › Editar): o editor abre no lugar da lista, com o texto e, ao lado, a aba Campos
  (de onde cada campo vem; os que o adv não conhece em alerta) e a folha como sai. Barra: Título, Cláusula, Negrito,
  Itálico, Lista, Lacuna e [+ Campo] (campos do cliente, do caso, do escritório e das calculadoras, mais "Outro").
  [Cancelar] e [Salvar modelo]; sair com texto não salvo pergunta "Sair sem salvar?" com o foco em [Ficar].
- **O plugin não muda:** a versão do escritório vale no lugar do original (selo "Alterado no escritório"); "Voltar
  ao original" desfaz. Cada gravação guarda a anterior e vai para o histórico do escritório.
- **Novo modelo:** do zero ou a partir de outro; o editor abre em seguida.
- **Organizar:** etiquetas (filtro na barra), arquivar com [Desfazer] e "Arquivados" no fim da tela com Restaurar.
  Os documentos do pacote de contratação não se arquivam. Arquivado não se usa num caso.
- Só a advogada edita, cria, etiqueta e arquiva; a equipe vê e usa. Peças e pacotes já gerados não mudam.
- `adv peca modelo salvar|novo|original|etiquetas|arquivar|versoes` e `adv peca modelos --detalhe`; o texto do
  modelo vai pela entrada padrão. Testes `modelos-escritorio` e `painel-web-acoes`.

**Revisão visual do painel** (48 telas × 1440, 1024 e 390 px, tema claro e escuro, escritório de demonstração).
- A aba Equipe do caso mostrava a palavra "null" ao lado do Histórico.
- As tabelas simples (Rotinas, Execuções, campos do modelo) estavam sem estilo: colunas grudadas e o cabeçalho
  encostado na borda. Em 1024 px, a tabela das Rotinas rola de lado em vez de ser cortada.
- A dica (ⓘ) perto da borda direita passava da tela: agora abre para o lado que cabe.
- Cabeçalho em 1024–1440 px: o caminho ("Configurações › Rotinas") era cortado e a data quebrava em duas linhas; as
  pílulas encolhem primeiro e, abaixo de 1280 px, ficam só com o ícone. Em 1024 px, telas de título longo criavam
  rolagem lateral.
- Linha do tempo do caso: os filtros quebravam dentro do botão e alargavam o painel (no celular, o texto saía da
  tela); agora descem de linha.
- No celular: o rodapé "Salvar alterações" de Metas e de Alertas flutuava no meio da tela por cima do conteúdo; a
  busca e o "Nova pessoa" de Pessoas eram cortados; as pílulas de Execuções passavam da borda.
- Conversas: a ordenação ("Mais recentes") passava da coluna. Integrações: nomes de chave longos alargavam o cartão.
- Teste novo: toda peça da tela tem estilo (menos os invólucros conhecidos).

## 0.90.0 — 03/12/2026

**Ensaio da Lia antes de abrir o WhatsApp para clientes** (backlog 174 e 186).
- **A IA faz o cliente:** `node avaliar.mjs --cliente-ia` (em `whatsapp/servico/avaliacao/`). Um segundo modelo, no
  papel de cada persona de `personas.json`, conversa com a Lia, manda anexo quando faz sentido e para quando resolve ou
  a conversa passa para uma pessoa. Sete personas: qualificada, manda tudo de uma vez, sem direito aparente que insiste,
  desconfiada (golpe e preço), quer falar com a advogada, já é cliente, outra área (divórcio). Cada uma confere a
  transferência, os eventos, o que não pode ser dito e a qualidade de toda mensagem.
- **Cenários por tipo de cliente** (categoria `persona` em `cenarios.json`), com as duas expectativas novas do
  avaliador: "passou para uma pessoa" (qualquer motivo) e "reconheceu estes documentos".
- **Anexos fictícios** gerados sem dependência (`testes/fixtures/gerar-anexos.mjs`): foto do RG (lida pelo OCR), CNH,
  conta de luz e uma foto escura.
- **Corrigido:** documento reconhecido (RG, CNH, comprovante…) chegava à Lia como "documento sem tipo reconhecido";
  agora chega como "parece RG (pelo texto do arquivo)".
- Rodar com o Claude de verdade é na conta `claude` (precisa da chave); sem rede, o teste `ensaio-lia` valida o laço.
- **Leitura de foto mais rápida:** o tesseract roda com uma thread (`OMP_THREAD_LIMIT=1`, recomendação dele para
  imagem pequena e uso em paralelo). Com outras tarefas rodando junto, a leitura de uma foto caía de 46 s para 1 s; a
  suíte de testes inteira passou de 34 s para 26 s.

## 0.89.0 — 03/12/2026

**Segurança da conta no painel** (backlog 93; decisão do dono: verificação em duas etapas opcional para todos).
- **Verificação em duas etapas** em Minha conta: código de 6 dígitos de um aplicativo autenticador (Google
  Authenticator, Microsoft Authenticator, Authy), sem dependência nem serviço de fora (TOTP, RFC 6238; os vetores
  oficiais estão no teste). Ligar mostra a chave para digitar no aplicativo e pede o primeiro código; em seguida, 8
  códigos de recuperação, uma vez (copiar ou baixar; a janela só fecha depois de "Guardei").
- **Login em dois passos** para quem ligou: a senha leva à página do código (vale 5 minutos, do mesmo endereço, uma
  vez); código errado conta nas mesmas tentativas da senha; código repetido é recusado; o de recuperação vale uma vez.
- **Desligar**: a pessoa, com um código; a advogada, por outra pessoa, em Pessoas e papéis (selo "2 etapas" na lista);
  pelo terminal, para quem perdeu tudo: `node painel-web/servidor.mjs usuario duas-etapas-desligar <login>`.
- **Aparelhos conectados** em Minha conta e "Sair dos outros aparelhos".
- Trocar a senha não desliga a verificação (antes de ajustar, o registro da pessoa era recriado sem ela).
- Sem QR code por ora: a chave aparece em texto, que todos esses aplicativos aceitam.
- Teste `duas-etapas`.

## 0.88.0 — 03/12/2026

**O que faltava dos lotes C e B.**
- **Sino:** "Pedido para você" (devolução no portão ou pedido no seu nome; o clique abre a aba Equipe do caso) e
  "Automação pausada" (teto de gasto atingido; só a advogada). A pausa do dia fica guardada pelo passo das automações
  e aparece também em Ajustes › Automações. O "portão esperando a advogada" já avisava ("Aprovação esperando você").
- **Etapa assumida:** o revisor opina sem bloquear. Quando a advogada muda o texto da etapa que assumiu (viabilidade,
  estratégia ou as peças), a automação pede ao `adv:revisor` a opinião em `adv/opiniao-do-revisor.md`, uma vez por
  conteúdo, fora do arquivo do portão (a aprovação não muda). O arquivo aparece na aba Arquivos, em Controle.
- **CNPJ** do contratado (sociedade de advogados) em Ajustes › Escritório, conferido pelos dígitos verificadores,
  aceitando o CNPJ alfanumérico (desde julho de 2026; IN RFB 2.229/2024). Os modelos de contrato ainda não o usam.
- **Contato do WhatsApp continua sem lixeira**, de propósito: apagar a pedido da pessoa é a eliminação da LGPD (art.
  18, VI), e guardar na lixeira iria contra o pedido. A exceção está escrita em `referencias/caso.md`.
- Testes `automacoes`, `painel-web-prototipo`, `arquivos-do-caso`, `atendimento`.

## 0.87.1 — 03/12/2026

**Painel web: clicar fora fecha** (pedido do dono). A gaveta do caso, a gaveta do WhatsApp, os diálogos e o painel de
ajuste fecham com um clique no fundo escurecido, como o Esc: o clique dispara o mesmo `cancel` de cada janela, que já
sabe o que fazer (a gaveta volta à tela de trás; a anotação com texto pergunta se guarda o rascunho). Fechar por fora
nunca confirma nada. Só conta se o toque começa e termina fora (arrastar uma seleção de texto para fora não fecha) e só
na janela de cima (um diálogo sobre a gaveta fecha sozinho). Menus e popups já fechavam (`popover="auto"`). Teste
`painel-web-prototipo`.

## 0.87.0 — 03/12/2026

**A Lia no computador do escritório** (Lote D de `docs/plano-servidor-do-escritorio.md`; o computador é Windows; túnel
escolhido pelo dono: Tailscale Funnel).
- `instalar-windows.ps1 -ComLia`: instala a dependência da Lia (`npm ci` em `whatsapp\servico`), agenda os lembretes
  do WhatsApp às 9h e religa o servidor; no fim, diz se a Lia ligou ou o que falta.
- `adv servidor lembretes [--seco]`: roda os lembretes com o ambiente montado do arquivo das chaves (só o token e o
  número; sem a chave do Claude nem o segredo do webhook). No Linux, o timer do systemd continua valendo.
- **A Lia escuta só em `127.0.0.1`** (antes, em todas as interfaces). O túnel ou o proxy na mesma máquina chegam por
  ele; proxy em outra máquina: `LIA_HOST=0.0.0.0`. **Quem já roda a Lia num servidor Linux com o proxy em outra
  máquina precisa definir `LIA_HOST`.**
- HTTPS pelo Tailscale Funnel só para `/webhook`: `INSTALAR-WINDOWS.md`, "WhatsApp (Lia)", com a prova pela
  verificação da Meta (`hub.challenge`) e a conferência de que a raiz não mostra o painel.
- Ajustes › Atendimento mostra se a Lia está no ar e, desligada, o motivo (sem chave nem pid).
- Testes `servidor` e `windows`.

## 0.86.0 — 03/12/2026

**Edição completa pelo painel, com histórico e lixeira** (Lote B de `docs/plano-servidor-do-escritorio.md`; decisão do
dono: tudo editável por papel). Regras em `referencias/caso.md`, "Editar, excluir e a lixeira".
- **Dados pessoais:** a advogada vê e edita na ficha do caso; a equipe continua com "preenchido" ou os 2 últimos
  dígitos. O pacote do painel relido a cada 30 s continua sem dado pessoal.
- **Dados do escritório e de quem contrata** (endereço, e-mail, CPF, foro…): Ajustes › Escritório, só a advogada, por
  uma rota própria.
- **Editar e excluir** anotação, prazo e compromisso pela tela (Editar e Excluir em cada um). A tela manda a posição e
  a impressão do item; se ele mudou depois de mostrado, o adv recusa. Prazo com data nova tem o interno recalculado e
  perde a conferência; compromisso remarcado volta a avisar o cliente.
- **Documentos:** renomear (a extensão fica), mover para outro caso (vai para `00-recebidos`) e excluir.
- **Excluir caso** vale para qualquer caso e manda a pasta inteira para a lixeira (antes, só o criado por engano e sem
  volta). A prévia avisa o que vai junto.
- **Lixeira** (`adv lixeira`, Ajustes › Lixeira): restaurar devolve ao lugar (equipe e advogada); apagar de vez só a
  advogada, digitando APAGAR. Entra no backup.
- **Histórico** (`historico.jsonl`) do caso e do escritório: quem, quando, o quê, de e para (CPF, RG e NB mascarados).
  Aparece na Linha do tempo do caso (filtro Edições) e na Lixeira.
- Roteiro de teste do Lote C para a conta `claude`: `docs/teste-automacoes-conta-claude.md`.
- Testes `edicao-e-lixeira` (novo), `caso-cadastro`, `painel-web-acoes`, `painel-web-ajustes`.

## 0.85.0 — 03/12/2026

**IA automática e portões com devolver e assumir** (Lote C de `docs/plano-servidor-do-escritorio.md`; decisões do dono).
- **Portões:** os três aceitam aprovar, devolver e assumir (`lib/escritorio/portoes.mjs`). Devolver pede o motivo e o
  destino: para a IA, vira pedido ao especialista que preparou (portões 1 e 2: estrategista; 3: redator); para uma
  pessoa da equipe, vira pedido para ela. Antes, devolver só registrava. Assumir deixa a etapa "com a advogada": a
  automação não mexe nela e o portão continua na lista até ela aprovar ou devolver.
- **Pedido para uma pessoa** (`adv caso pedir --pessoa`): aparece no caso com [Feito]; o executor nunca o roda.
- **`adv automacoes`** (`referencias/automacoes.md`): a IA anda até o próximo portão e para. O passo organiza a entrada,
  avança a etapa com a entrega pronta e o portão liberado, e deixa pedidos (documento recebido, etapa sem entrega,
  devolução, correção depois da revisão reprovada, uma vez). Não repete o que já tentou sem mudança na pasta, espera a
  pasta assentar, respeita a etapa assumida e os tetos de gasto (US$ 20 por dia e US$ 8 por caso, ajustáveis).
  **Desligada por padrão.**
- **Executor:** roda os pedidos automáticos um de cada vez, depois dos pedidos das pessoas, marcados como automáticos.
  O `adv servidor` liga o laço das automações (a cada minuto).
- **Painel:** Ajustes › Automações (ligar, interruptor por gatilho, tetos, gasto do dia; só a advogada muda); botão
  Assumir e Devolver com "Para quem" nas Aprovações; selo "Com a advogada" no caso; selo "Automática" nas execuções.
- Testes `automacoes`, `aprovacoes`, `painel-web-executor`, `painel-web-acoes`.

## 0.84.0 — 03/12/2026

**Servidor do escritório** (Lote A de `docs/plano-servidor-do-escritorio.md`; decisão do dono: roda no computador do
escritório, que é Windows).
- `adv servidor`: liga o painel web com o executor da equipe e, quando a dependência, as chaves do WhatsApp e da API
  do Claude e a configuração do atendimento estão prontas, a Lia; religa a parte que cair (1 s, 2 s… até 60 s; de pé
  5 min, a contagem zera). `estado` mostra o que está no ar, `parar` desliga (no Windows, cada parte pelo próprio pid),
  `--fundo` liga sem janela, `--seco` só mostra o plano. Estado em `.painel-web/servidor.json`, log em
  `~/.cache/adv/servidor.log`.
- As chaves vão só para o ambiente da Lia; o painel continua recebendo o ambiente mínimo, sem segredo.
- A Lia passa a usar a porta 8788 por padrão (a 8787 é do painel; antes as duas brigavam pela mesma porta).
- Windows: o `instalar-windows.ps1` põe a tarefa `\ADV\servidor` (ao entrar no Windows; se o Windows recusar sem
  administrador, um atalho na pasta Inicializar) e o `-Remover` tira e para o servidor. `adv doutor --local` confere.
- As rotinas (vigia, backup) continuam no Agendador de Tarefas e nos timers do systemd. Teste `servidor`.

## 0.83.1 — 03/12/2026

**Painel web: a releitura de 30 s não recarrega mais a tela** (pedido do dono).
- Sem novidade no escritório, nada é redesenhado: a resposta do `/api/painel` é comparada com a anterior (sem o
  `atualizado_em`, que muda a cada leitura; só o "Dados lidos às" do cabeçalho é atualizado).
- Com novidade, a tela é redesenhada uma vez, com a rolagem e os tópicos abertos no lugar (a conversa que estava no fim
  continua no fim). O detalhe do caso, as execuções e a conversa abertos continuam na tela, sem "Lendo…", e são relidos
  por trás; só redesenham se o que chegou for diferente.
- Falha de leitura avisa uma vez, não a cada 30 s. Teste `painel-web-prototipo`.

## 0.83.0 — 03/12/2026

**ADV no Windows** (pedido do dono). Pacote próprio, `adv-0.83.0-windows.zip` (`npm run pacote:windows`), com o guia
`INSTALAR-WINDOWS.md`. Regras em `referencias/windows.md`.
- Instalação: `scripts/instalar-windows.ps1` confere Node 22, o Claude Code nativo, Git e Poppler, e registra e instala
  o plugin. `ferramentas/agendamento/instalar-windows.ps1` põe a vigia e o backup no Agendador de Tarefas (`\ADV\`),
  nos mesmos horários do Linux.
- Executor do painel, conversa, Lia e marketing (`painel-web/servidor/plataforma.mjs`):
  - regras de permissão com o caminho no formato que o Claude Code entende no Windows (`//c/…`);
  - o adv com barras normais;
  - Bash liberado só para o adv;
  - o `claude.exe` chamado sem shell, e aviso claro quando só há o `claude.cmd` do npm.
- O id do caso e os caminhos guardados (inventário de documentos, pacote da contratação, relatório da organização)
  ficam iguais nos dois sistemas.
- Abrir o painel pelo `rundll32`; o servidor recebe as variáveis de que o Windows precisa, nunca chave.
- Aviso na área de trabalho (`--notificar`) no Windows e no macOS, com o texto fora do comando
  (`lib/nucleo/notificar.mjs`).
- `adv doutor --local` e `adv configuracao` com os comandos do Windows (winget, Agendador). O ditado pelo terminal fica
  só no Linux; no Windows, o ditado é pelo microfone do painel. O `whisper-cli.exe` é achado no `Path` com `;`.
- Teste `windows` (9 testes).

## 0.82.0 — 03/12/2026

Painel web: **aba Arquivos no caso**. O painel mostrava quais arquivos a equipe tinha entregue, mas não deixava lê-los.
- Mostra o que a equipe escreveu em `adv/` (triagem, estratégia, cálculo, pesquisa, peças, revisão, CNIS, grupo
  familiar…), agrupado pela frente que produz cada arquivo, com quem fez, quando, o tamanho e o selo "Aprovado" quando o
  hash é o que a advogada aprovou.
- Leitor:
  - markdown formatado, agora também com tabelas (a Lia também ganha);
  - JSON numa visão legível (campos com nome em português, listas de registros em tabela), com "Original" ao lado;
  - texto puro como está;
  - hash, "Copiar" e aviso quando o arquivo passa de 512 KB.
- O arquivo aberto continua aberto quando a tela se atualiza. Na aba Equipe, cada entrega abre direto no leitor.
- Só leitura e só pelo adv (`adv caso arquivos` e `adv caso ler`, rota `/api/caso/arquivo`), com lista fechada:
  - lê só `.md`, `.json` e `.txt` de `adv/`, `adv/pecas/` e `adv/contratos/`;
  - nunca lê `documentos/` (originais do cliente), `caso.json`, link simbólico ou `..`.

  Regras em `referencias/caso.md` "Arquivos do caso".
- Teste `arquivos-do-caso` (lista, recusas, link simbólico de arquivo e de pasta, corte, aprovação pelo hash, rotas).

## 0.81.4 — 03/12/2026

Estrutura da pasta do escritório alinhada entre o código, a referência e o backup.
- **Backup**: além de `chaves/`, ficam fora `.painel-web/lia/anexos/` e `.painel-web/envios/` (lista `FORA_DO_BACKUP`).
  A regra de `referencias/lia.md` já dizia que os anexos da Lia ficam só no computador, mas o backup os levava. Os
  envios do painel são arquivos temporários. As conversas com a Lia e com os especialistas, os usuários do painel e as
  execuções continuam no backup.
- **`referencias/caso.md`**: a árvore do escritório passa a incluir `marketing/`, `chaves/` e `.painel-web/`, com o
  que fica fora do backup.
- Teste `backup-e-lembretes`: confere que o restaurado não tem o que fica fora e que a referência cita cada pasta de
  `FORA_DO_BACKUP`.

## 0.81.3 — 03/12/2026

Painel web: os tópicos do Resumo e de O que o adv conferiu **não fecham mais sozinhos**. A releitura a cada 30 s
redesenhava a aba e fechava tudo; agora o painel lembra quais tópicos estão abertos em cada caso (até recarregar a
página) e os reabre em cada redesenho e ao voltar de outra aba.

## 0.81.2 — 03/12/2026

Painel web: na aba Resumo do caso, **Resumo** e **O que o adv conferiu** viram tópicos curtos que abrem para o detalhe
(o parágrafo único era difícil de ler).
- Resumo:
  - benefício e fase (abre a fase explicada e o contrato);
  - etapa (abre os dias na etapa e a meta, com destaque quando passou da meta);
  - prazo (abre a data e se é estimativa ou foi conferido);
  - documentos que faltam (abre um por linha);
  - próximo passo (abre quando e quem).
- O que o adv conferiu: cada erro ou aviso do tipo "rótulo: a; b" mostra só o rótulo com a contagem e abre as partes.
- Usa o `details` do navegador (teclado e leitor de tela). "Copiar resumo" continua copiando o texto corrido.

## 0.81.1 — 03/12/2026

Painel web: **Prazos centralizado**, com a mesma regra de Ajustes. Em Agenda (Lista), Sem conferência e Intimações, o
conteúdo (até 1080 px) fica no meio e a rolagem continua na largura toda, com a barra na borda direita. Ficam de fora,
na largura toda, Semana e Mês, porque o calendário precisa do espaço, e a barra de ferramentas, de ponta a ponta como
nas outras telas.

## 0.81.0 — 03/12/2026

Painel web: os 28 itens que faltavam no backlog do LíderHub (153 a 191), o funil do relatório no desenho do LíderHub
e Ajustes centralizado.
- **Conversas** (153 a 163, 165):
  - modo sombra, que abre sem marcar como lida;
  - filtros de inatividade, criação e última interação; ordens "parado há mais tempo" e "criação";
  - menu "…" (e botão direito) em cada item: abrir, abrir sem marcar, selecionar, fixar, lida/não lida, soneca
    (1 h, amanhã 8h, 3 dias, 7 dias) e copiar o ID;
  - seleção com barra em lote (até 50, com confirmação); escopo "Menções"; Esc volta à lista;
  - nota interna com `@pessoa` gravada na conversa (`adv whatsapp nota`; nunca vai ao cliente);
  - `$` insere campos e há um seletor de emoji; a guarda do compositor só barra a Resposta;
  - gaveta com as abas Log, Atendimentos (CSAT e tempo mediano), Arquivos e Mensagens, e dicas de onde vem cada dado;
  - cada mensagem nova ganha um `id`.
- **Soneca** (`adv whatsapp soneca`, de 1 h a 30 dias). A conversa volta sozinha na hora marcada ou quando o cliente
  escreve.
- **Ajustes** (168 a 172, 180, 187 a 189, 191):
  - menu em Minha conta · Escritório · Atendimento · Acompanhar · Técnico;
  - tela **Execuções**: tudo o que a equipe rodou, com filtro por estado, o trilho por grupos (Recebeu, Leu, Fez,
    Terminou) e o log recolhido;
  - selos explicados (estado e hash) e o selo "Usa mais créditos" nos agentes com opus;
  - **Rotinas** em tabela (Quando, Então, Última vez, 7 dias), com prévia de como cada uma funciona; a vigia guarda as
    60 últimas execuções;
  - **Lia › Avaliações** (só a advogada; mostra o que foi marcado útil ou não útil);
  - modelos de peça com uma tabela de/para dos campos.
- **Mensagens prontas e agendadas** (171, 173): a prévia mostra onde a mensagem entra e os campos; nova tela
  **Mensagens agendadas** em Conversas.
- **Versões das peças** (181): cada peça lista as suas versões, com o modelo, a data e a versão aprovada (pelo hash).
- **Falta conectar** (182): Atendimento e Integrações avisam quais chaves faltam e levam a Integrações e chaves, sem
  impedir que se salve.
- **Filtros em frase** (183): "Etapa é um de Triagem ou Cálculo e Benefício é BPC", com "E mais uma regra". A mesma
  frase aparece nas conversas e nos filtros salvos.
- **Menções da Lia** (184): cada `@` vira um chip colorido pelo tipo (caso ou contato), que pode ser trocado ou tirado.
- **Vazios com "Pedir à Lia"** (190): a pergunta já vai escrita na caixa e a ação manual fica ao lado.
- **Funil do relatório no desenho do LíderHub**:
  - uma coluna por etapa, com bolinha, N casos, "N% do topo" e tempo médio;
  - embaixo, a faixa que afina, com a pílula de passagem (conversão) ou "↑ N pulou" entre as etapas.
- **Ajustes centralizado**: o conteúdo (até 976 px) fica no meio, a barra de rolagem volta à borda direita, e a
  releitura automática não leva a página de volta ao topo.
- Testes: `conversas-execucoes` (nota, soneca, ids, rotinas, versões, modelos e rotas). A fumaça usa datas relativas
  (a data fixa da agenda já tinha passado).

## 0.80.2 — 03/12/2026

Painel web: conferências que faltavam da 0.80.0 e barras de ferramentas mais curtas no celular.
- **Ações da linha da Lista de casos** (defeito achado na conferência): a célula de 40 px cortava os botões e a
  célula Responsável cobria o clique. Agora Remarcar, Anotar, Conversa e Abrir flutuam sobre o fim da linha ao passar
  o mouse (ou ao focar a linha), com o fundo da linha.
- **Relatório sem dados** (197): a mensagem fica num cartão sólido por cima da prévia (as linhas tracejadas cruzavam o
  texto). "Ver últimos 90 dias" conferido.
- **Visão salva** (194) conferida: recorte das etapas, "· N filtros", Duplicar e Mover para a esquerda/direita.
- **Celular, Casos e Agenda**: alternadores (Kanban/Lista/Relatório, Lista/Semana/Mês), Google Agenda, Novo caso e Novo
  compromisso só com o ícone (o nome segue no `aria-label`); os chips da Agenda rolam por dentro. A barra da Agenda
  caiu de cerca de 290 px para 97 px. No desktop nada muda (botão `compacto` em `botao()`).

## 0.80.1 — 03/12/2026

Painel web: **auditoria geral de UX/UI** (35 telas, desktop e celular; medição de erros, transbordo, nomes
acessíveis, rótulos, contraste nos temas claro e escuro e alvos de toque). Não houve erro de JavaScript nem falha de
contraste. Correções:
- **Celular, topo**: o título mostra só a página atual (antes era cortado); Tema, Configurações e Sair viraram um botão
  da conta, que abre o menu com os três; Atualizar sai (o painel lê sozinho). Os ícones da direita saíam da tela.
- **Celular, Conversas**: a faixa de escopos rola por dentro (antes empurrava a página para o lado).
- **Celular, Agenda**: quando e responsável na primeira linha, o texto inteiro embaixo; acabou o espaço vazio das linhas.
- **Celular, listas em cartão**: a primeira coluna (Caso, Contato…) é o título do cartão, sem rótulo; campo vazio não
  aparece mais ("Prazo" em branco).
- **Toque**: caixas de seleção, interruptores, ícones de dica, ações da linha, cabeçalhos dos grupos da agenda e nomes
  nos cartões do Kanban com pelo menos 24 px (32 px nos botões de ícone).
- **Leitor de tela**: Conversas e Aprovações ganharam o título da página (h1); o título do pedido em Aprovações virou h2.
- **Desktop**: na Lista de casos a caixa de seleção fica no meio da linha; o seletor de pessoa da Agenda tem a altura
  e a borda dos chips ao lado.

## 0.80.0 — 03/12/2026

Painel web: **Casos e Prazos redesenhados** (pedido do dono: "denso e confuso") e os itens 192 a 197 da Operação do
LíderHub (doc 20).
- **Casos › Lista**: uma linha por caso, ordenada pela urgência (prazo urgente, ação vencida, aguarda a advogada,
  documento novo, pendente, acima da meta, sem próxima ação). Coluna **Atenção** com um único selo; Benefício,
  Prontidão e Dias/meta saíram do padrão (seguem em Colunas). Ações da linha (Remarcar, Anotar, Conversa, Abrir) no
  passar do mouse. Exportar e Colunas viraram ícones; "Salvar visão" só aparece sem visão salva.
- **Casos › menu lateral**: Casos ativos, e os grupos "Pedem atenção" (aguarda você, urgentes, parados, sem ação) e
  "Fora do funil" (encerrados, arquivados). "Por benefício" saiu (o filtro faz o mesmo). Arquivados virou página.
- **Kanban**: o alternador Lista/Kanban voltou a funcionar em "Todos os casos"; o cartão ficou com um selo de atenção,
  sem a régua e a prontidão (ficam no caso aberto).
- **Prazos › Agenda**: linhas compactas agrupadas (vencidos, hoje, amanhã, esta semana, depois), chips Tudo · Prazos ·
  Compromissos · Ações com contagem, Lista/Semana/Mês, "Conferi o prazo" e "Cumprido" na linha; as ações da equipe
  ficam num grupo recolhido. O menu lateral perdeu os três itens que repetiam a agenda.
- **192**: o funil do relatório lê as passagens de etapa (`historico`): quem pulou aparece como "↑ N pulou" no lugar
  da conversão. O painel recebe `passou` e `puladas` de cada caso.
- **193**: no caso aberto, seções Datas e Desfecho (o resultado com a nota que o justifica entre aspas, até 300
  caracteres) e o pé com o estado do caso e "Reabrir caso" quando encerrado.
- **194**: a visão salva recorta as etapas do Kanban, a aba diz quantos filtros tem e o menu ganhou Duplicar e Mover
  para a esquerda/direita.
- **195**: as dicas dos relatórios de Casos e do Atendimento dizem por qual data contam, se é foto de agora, quando
  cair é bom e por que dois números não batem.
- **196**: Documentos do caso com painel de detalhe do arquivo: de onde veio (WhatsApp, painel, pasta), quando chegou,
  quando foi organizado; sem link público (`origemDoArquivo`, `referencias/documentos.md`).
- **197**: relatório sem dado no período mostra a prévia esmaecida, de onde vêm os números e "Ver últimos 90 dias".
- Testes: origem dos documentos e passagens (`caso-cadastro`); o desfecho no painel aceita `nota` e `por`.

## 0.79.0 — 03/12/2026

Painel web: **cadastro de casos e contatos** (decisão do dono: criar, editar e excluir pelo painel, com as guardas).
- **Apagar contato a pedido (LGPD)**: `adv whatsapp apagar --contato <id>` mostra o que sai; com `--confirmar --por`
  apaga a pasta do contato (conversa, ficha, documentos) e as entradas na fila. O caso, se existe, fica com uma
  anotação. `apagados.jsonl` guarda só quando, quem e se havia caso (nem o id, que é hash do número). No painel, só a
  advogada, com a prévia e a palavra APAGAR. Cumpre o "pode pedir para apagar" que o aviso de privacidade promete.
- **Novo caso pelo painel** (ação `caso_novo`): grava pelo `adv caso novo`, que agora recusa caso parecido (mesmo nome
  ou telefone) sem `--mesmo-assim`, registra `criado_por` e aceita `--telefone` e `--contato` (caso ligado à conversa
  do WhatsApp). A equipe abre até a Triagem; depois do primeiro portão, só a advogada. O protótipo segue montando o
  comando.
- **Editar dados do caso** (ação `caso_campos`, menu "Editar dados" do caso aberto): cliente, benefício e contrato
  (este só a advogada), em lista fechada. Cada mudança fica em `caso.alteracoes` (de/para, quem, quando; CPF e RG
  mascarados). Mudar um campo do pacote de contratação aprovado e não assinado derruba a aprovação
  (`pacote_anterior`, `pacote_desatualizado`); depois de assinado, modelo e honorários não mudam. A tela não recebe os
  campos pessoais: só "preenchido" ou os 2 últimos dígitos; em branco, fica como está.
- **Arquivar** (`adv caso arquivar [--desfazer]`, ação `caso_arquivar`, só a advogada): sai do funil e vai para
  Casos › Arquivados; recusa com prazo aberto ou compromisso por vir.
- **Excluir caso criado por engano** (`adv caso excluir --confirmar "<apelido>"`, ação `caso_excluir`, só a advogada):
  só até 1 dia e sem nada registrado; o resto se arquiva. Registro sem o id.
- Correção: a demonstração montada antes das 10h30 gravava as conversas de "hoje" no futuro e o relatório do
  atendimento ficava sem tempos (o teste "resolver com motivo" falhava de madrugada).
- Testes: `caso-cadastro` (novo), `atendimento`, `painel-web-acoes`, `nomes`.

## 0.78.0 — 03/12/2026

Painel web: **Conversas no layout da Caixa de entrada do LíderHub** (pedido do dono, "replique de forma idêntica a coluna
à esquerda e a faixa superior com funções"; medidas tiradas da tela, sem marca nem CSS de lá).
- Faixa de escopo de 48 sobre a página inteira: à esquerda, sobre a coluna, a busca "Buscar conversas…" (atalho /) e o
  botão quadrado principal (conversa de teste com a assistente, já que o painel não inicia conversa com cliente); à
  direita, Todas · Minhas · Sem atendente com contagem, Salvos (filtros salvos) e, no canto, Relatório e Mensagens do
  escritório.
- Coluna de 280: abas segmentadas Conversas | Contatos e o botão de filtro, que agora guarda também a ordem (Mais
  recentes · Mais antigos · Maior espera); pílulas de estado coloridas só com o número (Com a assistente, Com a equipe,
  Precisa de pessoa, Encerradas; o nome na dica, clicar de novo volta a todas); itens com avatar de 36 e selo do
  WhatsApp, nome 13/600, hora 11, prévia 12 e contagem de não lidas em bolinha.
- Escopo novo "Sem atendente" (a assistente ou esperando uma pessoa).

## 0.77.0 — 03/12/2026

Painel web: **anexo e ditado na Lia** e a página de conversa no padrão do assistente do LíderHub (decisão do dono,
03/12/2026: o anexo pertence à conversa, só a advogada anexa e dita; `conhecendomike/referencia-ui/15`).
- Anexos: clipe, arrastar e soltar ou colar; fichas acima da caixa e no balão da pergunta. PDF até 10 MB, imagem até
  3 MB, texto até 200 KB, 5 por mensagem e 15 MB somados, tipo conferido pelo conteúdo (`painel-web/servidor/anexos.mjs`).
  Ficam em `.painel-web/lia/anexos/<conversa>/`, e só aquela conversa da Lia lê a pasta; o conteúdo é dado, nunca
  instrução. Anexado e não enviado some em 24 h; apagar a conversa leva os anexos.
- "Juntar ao caso": proposta nova da Lia (`juntar`) e ação do painel `juntar` (só a advogada), pelo comando novo
  `adv documentos receber` (copia para `documentos/00-recebidos/` sem sobrescrever, avisa duplicado e anota no caso).
- Ditado: o microfone grava no navegador (WAV de 16 kHz, até 2 min, tempo correndo, Esc cancela), o servidor
  transcreve neste computador pelo `adv ditar --arquivo` e apaga o áudio; o texto cai na caixa para conferir. Novo
  `adv ditar --verificar`: sem whisper ou modelo, o botão fica apagado com o motivo.
- Perguntas da Lia em cartão (bloco `pergunta`: assunto, pergunta e até 4 respostas prontas); "@" cita casos e
  contatos do WhatsApp, em grupos.
- Tela cheia, conversa nova: centrada, avatar 72, título grande com brilho, a caixa no meio, o aviso numa pílula e três
  sugestões em pílulas.
- Retenção como no LíderHub: conversa da Lia some depois de 60 dias sem pergunta; até 50 por pessoa.
- Testes novos no `painel-web-lia` (anexos, juntar, perguntas, rotas de anexo e ditado com whisper falso).

## 0.76.0 — 02/12/2026

Painel web: **Ajustes editáveis** (pedido do dono, "as configurações devem estar mais completas"; segunda passada pelas
Configurações do LíderHub, `conhecendomike/referencia-ui/16`; backlog 141 a 152).
- Ações novas da lista fechada: `ajuste_escritorio` (vira `adv config`) e `ajuste_atendimento` (vira `adv whatsapp
  config --campo`), só a advogada. Os campos aceitos ficam em `painel-web/servidor/ajustes.mjs`; pasta, chave, CNPJ,
  endereço e e-mail continuam só no terminal.
- Escritório: [Editar] abre painel lateral de 448 (Quem assina: advogada, OAB, justiça; Equipe; Backup: cópias
  guardadas), com [Salvar] desligado até mudar e "Descartar alterações?" ao sair; relatório do dia e organizar ao
  ligar viram interruptores que gravam na hora.
- Metas e limites: meta, limite e bola editáveis por etapa, linha mudada em destaque e rodapé [Cancelar] [Salvar
  alterações] desligados até mudar.
- Atendimento: painéis para O escritório, Horário (dias, das, às, como a assistente diz), Consultas e A assistente
  (modelo, esforço, benefícios); lembretes e avaliação viram interruptores. O painel passa a receber nome, cidade e
  textos do escritório do atendimento (`atendimentoDoEscritorio`).
- A equipe vê os mesmos valores, sem [Editar] e com o aviso "Só a advogada muda".
- Teste novo `painel-web-ajustes`.

## 0.75.0 — 02/12/2026

Painel web: a **Lia**, assistente do painel (pedido do dono; padrão do assistente do LíderHub, sem a marca dele).
- Doca à direita em qualquer tela (a tela de trás encolhe), com alça de largura guardada no navegador; abre pelo botão
  "Pergunte à Lia" do topo ou por Ctrl+I / ⌘+I, fecha pelo X ou por Esc; tela cheia em `#/lia` (histórico à esquerda,
  conversa centrada); no celular, folha de altura inteira. Com o painel do caso aberto, a doca entra nele.
- Início: saudação, "Hoje" (prazos com a carga de 14 dias, aprovações, fila do WhatsApp, compromissos), sugestões que
  mudam com a tela (rótulo curto, a pergunta inteira na dica) e Recentes com [Ver todas].
- Conversa: "Pensou por N s · N consultas" com os passos em linguagem de gente, resposta em Markdown, [Copiar],
  [Útil] [Não útil], custo por resposta e da conversa; "@" cita um caso; aviso "A Lia pode errar".
- Só consulta: `claude -p --model sonnet` no executor (mesma fila, limites, só a advogada pergunta), lê o escritório e o
  plugin, Bash só o `adv` com os comandos de leitura; `--gravar`, `--registrar`, `--confirmar`, `--enviar`, Write, Edit e
  a web negados. O que precisar ser feito volta como proposta (anotar, remarcar, pedido à equipe), conferida pelo
  servidor; [Confirmar] faz a ação comum do painel por quem está logado, e a proposta expira em 15 minutos.
- Histórico de cada pessoa (a outra não vê), com busca, grupos por data e apagar com confirmação.
- Código em `painel-web/servidor/lia.mjs`; regras em `referencias/lia.md` (teste `painel-web-lia`).

## 0.74.0 — 02/12/2026

Painel web: o último item aberto do backlog do LíderHub (139).
- Relatório do atendimento › Visão geral: faixa "Tempos" com a primeira resposta, a resposta de uma pessoa depois de
  passar para a equipe e a resolução, e o seletor Média · P50 · P75 · P90 · P95. Cada cartão diz de quantos foi
  medido e quantos ainda esperam; sem medida, o motivo.
- O cálculo é do `adv` (`lib/atendimento/relatorio.mjs`, `tempos` em `adv painel --web`), pelas horas das mensagens
  que o `conversa.jsonl` já guardava (a nota antiga "o adv não guarda o tempo de cada resposta" estava errada).
  Conservador: minutos, média e percentil (posto mais próximo) arredondados para cima. Só números saem.
- Regra em `referencias/whatsapp.md` ("Tempos do atendimento"); teste com resultado conhecido (`atendimento`).

## 0.73.0 — 02/12/2026

Painel web: o que veio da passada pela Operação do LíderHub (backlog, itens 129 a 138; o 139, percentil, fica a rever).
- Visões salvas na coluna da seção com alça para reordenar (arrastar ou ↑/↓), na mesma ordem das abas (129).
- Cartão sem número diz por quê ("— Sem dado: nenhuma chamada registrada"), sem sparkline, no Relatório, no Uso de IA
  e na Produção (130).
- Relatório › Equipe: carga por responsável em rosca com o total no centro, "Sem responsável" à parte e cada fatia
  levando à Lista filtrada (131); destaques do período (encerrou mais, maior taxa de êxito, menos dias parados,
  recebeu mais casos), com o motivo quando ninguém se destaca (132).
- Relatório do atendimento em três abas. Visão geral: faixa de 3 cartões principais e faixa de 4 da situação de agora
  (134), e "Quando as mensagens chegam" (dia × hora, horário de Brasília, últimos 30 dias) (135). Satisfação: nota
  média, avaliações, satisfeitos (4 e 5), distribuição clicável e a tabela das avaliações recebidas (133). Motivos:
  resolvidas com e sem motivo, "voltaram em 24 h", por categoria, por motivo, por pessoa e quem mais voltou (138).
- Detalhe do atendimento: gaveta com Eventos (linha do tempo: chegou, consentimento, passou para pessoa, assumida,
  resolvida, avaliação) e Mensagens, ficha ao lado e [Abrir conversa]/[Ver caso] no pé; abre pelo botão do cabeçalho
  da conversa e pelas linhas do relatório, e continua aberta quando a tela se atualiza (136).
- Resolver com motivo de fechamento, de uma lista fechada do `adv` (`MOTIVOS_FECHAMENTO` em
  `lib/atendimento/regras.mjs` = `referencias/whatsapp.md` = `nomes.json`): `adv whatsapp resolver --motivo`, gravado
  em `resolucoes` do contato com quem e quando; o painel recusa motivo fora da lista (137).
- `adv painel --web` traz `atendimento` (`lib/atendimento/relatorio.mjs`): chegadas por dia e hora, resoluções com
  "voltou" e os eventos de cada contato, sem número de telefone e sem texto de mensagem. Filtros novos nas Conversas:
  avaliação e motivo de fechamento.

## 0.72.1 — 02/12/2026

- Teste instável corrigido (`painel-web-acoes`, "enviar ao cliente"): para provar que o número do cliente não vai à tela,
  procurava o texto "55" na resposta inteira, e um horário ou código com "55" fazia falhar ao acaso (1 em cerca de 9
  rodadas da suíte). Agora procura o número do próprio contato e o formato dos números da demonstração.

## 0.72.0 — 02/12/2026

Marketing, lote 3: a imagem do anúncio gerada por IA (exceção paga do dono).
- Na peça da equipe (passo 3), [Gerar a imagem (US$ 0,08)]: o diálogo mostra o modelo, o preço, o gasto do mês e o
  teto, avisa se troca a imagem atual e mostra o prompt; só gera com [Gerar]. Só a advogada.
- Gerador: fal, `fal-ai/nano-banana-2`, 1 imagem 4:5 em 1K, US$ 0,08 (página do fal aberta em 02/12/2026). Fila no
  mesmo formato que o CDV usa; a chave (`FAL_KEY`, arquivo das chaves) só vai ao fal, nunca ao download.
- Teto de US$ 10 por mês e 5 imagens por anúncio por dia (`GERACAO`). O gasto vai a `marketing/gastos.json` quando o
  fal aceita o envio. A imagem fica em `equipe/geradas/` e entra no anúncio com `origem: gerada`, o modelo e o
  `request_id`; selo "Gerada por IA" na tela; o pacote marca a imagem e o `PUBLICAR.md` lembra a divulgação de IA do Meta.
- `adv marketing gerar <id> --anuncio <código>` (preço e teto) e `--confirmar` (gera). Ação `marketing_gerar` e rota
  `GET /api/marketing/geracao`. `FAL_KEY` na seção Marketing do arquivo das chaves.
- Teste com um fal falso (envio, status, resultado e download); a geração real fica para a conta `claude`, com a chave.

## 0.71.0 — 02/12/2026

Marketing, lote 2: a equipe do EMA no editor da campanha.
- Teste real (fictício): o copywriter do EMA escreveu 3 opções para salário-maternidade em US$ 0,42. "Período de graça"
  (Lei 8.213/91, art. 15) acendia o alerta "de graça": agora termos da lei não contam (`TERMOS_DA_LEI`).
- Com o servidor ligado com `--executor`, a advogada chama um agente do plugin ema na campanha, pelo mesmo executor
  (fila, limite de gasto e tempo, só a advogada):
  - [A equipe escreve] (`ema:copywriter`): opções de texto e título por anúncio, com os alertas da OAB em cada uma e
    [Usar este texto], que só põe nos campos (o [Continuar] salva com a versão);
  - [A equipe cria a peça] (`ema:diretor-arte-peca`): conceito, texto na arte, o que falta, cuidados e o prompt da
    imagem com [Copiar o prompt];
  - [A equipe audita] (`ema:auditor`), no passo 6: veredito e relatório. Informa; a conferência continua da advogada.
- O agente lê a campanha e a referência de publicidade da OAB e grava só em `equipe/` da campanha, sem Bash, rede nem
  subagente. Entrega feita antes da última mudança de conteúdo aparece como antiga. A auditoria vai ao pacote
  (`auditoria_equipe`).
- `adv marketing equipe <id>` (o que a equipe entregou) e `--pedido <texto|peca|auditoria>` (o pedido ao agente).
- Rotas `GET`/`POST /api/marketing/equipe`. O plugin ema vem de `ADV_EMA_DIR`, da pasta ao lado do adv ou do instalado.
- O estruturador do EMA ficou de fora: o `pacote.json` já é a estrutura que a conta `claude` sobe.
- Demonstração e protótipo com as entregas fictícias da equipe na campanha de BPC.

## 0.70.0 — 02/12/2026

Marketing › Anúncios no painel web (decisão do dono: o painel é o frontend do criador de campanhas; lote 1 de 3). O
layout e o comportamento seguem o levantamento do LíderHub (`referencia-ui/12-gravacao-marketing.md`).
- Lista com abas (Todas, Rascunhos, Com pacote, Descartadas, na URL), busca, colunas ordenáveis, situação de cada
  campanha (primeira pendência ou pacote gerado) e menu da linha (Abrir, Copiar ID, Descartar ou Restaurar).
- [Nova campanha] → "Antes de criar a campanha" → assistente em 6 passos (passo na URL, topo com progresso, rodapé
  [Voltar] [Continuar]): tema, público, anúncios (vários, com imagem ou vídeo, texto e título), WhatsApp (os balões
  da conversa editáveis), verba e revisão. Prévia ao vivo Feed e WhatsApp, com o código `ADS.00N.IMG.<TEMA>`.
- Cada [Continuar] salva só o que mudou, com a versão que a tela mostrou (o adv recusa se outra pessoa gravou antes).
- Corrigidas três falhas do LíderHub:
  - sair com alteração não salva pergunta [Salvar e sair] [Sair sem salvar] [Continuar editando];
  - tirar um anúncio pede confirmação;
  - a verba não estoura (centavos inteiros, até R$ 1.000).
- Publicidade da advocacia: o Provimento 205/2021 (Anexo Único) só permite impulsionar o que não seja "oferta de
  serviços jurídicos".
  - Os textos padrão de cada tema explicam o direito.
  - Alertas por termo (promessa, valores e gratuidade, persuasão, oferta) aparecem enquanto se escreve e no passo 6.
  - A conferência da advogada (5 itens) é obrigatória para o pacote.
  - Fontes abertas: o Código de Ética (cap. VIII, art. 39 a 47) e o Provimento 205/2021 na página da OAB.
- `adv marketing` (`listar`, `ver`, `opcoes`, `nova`, `editar`, `anuncio`, `midia`, `descartar`, `pacote`).
  - Pasta do EMA em `<escritório>/marketing/escritorio/`.
  - A mídia é conferida pelo conteúdo.
  - O pacote leva o SHA-256 do JSON canônico e das mídias, mais o `PUBLICAR.md` para a conta `claude` publicar pausado.
- Servidor:
  - ações `marketing_*` (o pacote só a advogada);
  - envio de mídia (JPG e PNG até 10 MB, MP4 e MOV até 20 MB, com CSRF);
  - a mídia é servida só pelo caminho que o adv devolve;
  - `media-src 'self'` na CSP.
- Método `marketing` (atalho `/adv:marketing`) e referência `marketing`. Demonstração e protótipo com três campanhas
  fictícias.
- Exceção do dono à regra das APIs gratuitas: geradores de mídia pagos (lote 3, com confirmação e teto de gasto).

## 0.69.0 — 02/12/2026

Conversa com um especialista na aba Equipe do caso, no padrão do painel do assistente do LíderHub.
- A advogada escolhe o especialista e pergunta; a resposta vem com [Copiar], "Pensou por … · N consultas · US$" (abre
  os passos e as recusas), [Nova conversa] e [Histórico] das conversas do caso.
- A sessão é o próprio agente (`claude -p --agent adv:<nome>`) e continua de uma pergunta para a outra (`--session-id`,
  depois `--resume`). Mesmo executor, fila, limite e papel (só a advogada, só com `--executor`).
- Só consulta: lê o caso e o plugin e usa o `adv` só para consultar e calcular; não grava. O que precisar ser feito
  volta como "Proposta de pedido", com [Pôr na fila…] já preenchido para esse especialista.
- Teste real (fictício): duas perguntas ao calculista, US$ 0,09 e US$ 0,10, 3 a 10 s; a segunda lembrou da primeira.

## 0.68.2 — 02/12/2026

Os três pontos da revisão visual, com a regra do dono: o design extraído do LíderHub prevalece.
- Agenda (Prazos) na largura toda, uma coluna, como Tarefas do LíderHub (grupos de 1070 px em 1518); o detalhe da
  aprovação também usa a largura toda.
- Celular (o LíderHub não foi medido no celular): o painel do caso mostra a aba antes dos dados; a lista de casos e os
  contatos viram cartões (rótulo ao lado do valor, sem campos vazios). No computador continuam tabelas.

## 0.68.1 — 02/12/2026

Revisão visual do painel web (15 telas, computador e celular, mais uma varredura de transbordo em 28 rotas e 3 larguras):
- Atendimento › Contatos quebrava (tela em branco) com contato sem `ultima_em`: a ordenação tolera a falta.
- Relatório do atendimento: "NaN d" na maior espera e na fila; sem a data, mostra "—", não entra nas faixas de espera
  e a fila não mostra selo.
- Conversas sem conversa aberta: a terceira coluna (vazia, em branco) some na tela larga.
- Estado vazio: as linhas tracejadas, que pareciam carregamento travado, viram um ícone.
- Contatos: o "Ordenar" se ajusta ao texto (cortava "mensagem").
- Painel do caso: "Viabilidade· Portão 1" ganhou o espaço antes do ponto.
- Lista de casos: "19 casos" ao lado de "Todos os casos 17" no menu; a lista diz "(2 encerrados)".

## 0.68.0 — 02/12/2026

Pedido à equipe: quem pede escolhe quem faz (decisão do dono). [Pedir à equipe…] tem "Quem faz: A equipe | Um
especialista". A equipe segue um método (o coordenador chama os especialistas e a revisão); o especialista trabalha
sozinho, sem chamar os outros (mais rápido e mais barato). `adv caso pedir --agente <especialista>` (`AGENTES_DA_EQUIPE`,
os 15 agentes das frentes; o painel repete em `AGENTES_EQUIPE`, teste `equipe`); método e especialista juntos são
recusados. O texto para a sessão e as regras do executor dizem "chame só esse agente". Execuções e pedidos mostram
"Especialista: <nome>". Sugestão no painel: o primeiro especialista da frente da etapa.

## 0.67.3 — 02/12/2026

Painel do caso: [Ampliar] e [Reduzir] só com ícone e sem contorno (pedido do dono). Correção do ícone de reduzir vazio:
o servidor montava a página com os ícones uma vez ao ligar, mas lê o `app.js` a cada acesso; com o servidor ligado
antes da 0.66.4, a tela nova pedia `minimize-2` e ele não estava na página. Agora a página é montada a cada acesso.
Teste novo: todo ícone que a tela pede está em `icones.json`.

## 0.67.2 — 02/12/2026

Painel do caso: [Ampliar] e [Reduzir] voltam a ser só ícone (pedido do dono), agora com contorno para não sumir ao
lado do X. Ampliar (`maximize-2`) aparece no tamanho normal; ampliado, aparece Reduzir (`minimize-2`). O nome vai na
dica e no leitor de tela.

## 0.67.1 — 02/12/2026

Executor da equipe testado com o Claude CLI de verdade (conta claude1, escritório de demonstração, dados fictícios,
limite de US$ 1). Primeira rodada (US$ 0,66): as travas seguraram (terminal livre recusado, gravação só na pasta do caso),
mas a sessão chamou `adv` curto (recusado) e fez a triagem sem a skill nem o agente. Correção: as regras da execução
(`regrasDaExecucao`) trazem o comando completo do adv que a trava libera e mandam começar pela skill adv e pelo método.
Segunda rodada (US$ 0,86, ~1 min): skill adv, `metodos/triagem.md`, agente `adv:triagem`, `adv caso resumo`,
`adv caso pendente` (3 documentos), `adv/triagem.md` gravado e o pedido fechado pela própria sessão; laço de shell
recusado; nada enviado, nenhum portão decidido.

## 0.67.0 — 02/12/2026

Painel web roda a equipe pelo Claude CLI (decisão do dono, 02/12/2026). Com o servidor ligado com `--executor`, a
advogada clica em [Rodar agora] num pedido da fila do caso (aba Equipe) e o servidor roda `claude -p` com o plugin ADV
(`painel-web/servidor/executor.mjs`): um pedido por vez (fila de até 10), `--permission-mode dontAsk` com ferramentas
mínimas (lê o escritório e o plugin, grava só na pasta do caso, Bash só o `adv`, MCP `adv-dados`, pesquisa web), regras
no system prompt (não protocola, não envia mensagem, não aprova portão), `--max-budget-usd` (padrão US$ 5) e tempo
máximo (30 min). O andamento aparece ao vivo (o que a equipe lê, chama, grava e o que foi recusado), com custo, resumo
final e [Parar]; fica em `.painel-web/execucoes/`. Terminou bem e a sessão não fechou o pedido: o executor fecha pelo
`adv` ("ADV (rodado por …)"). Só a advogada roda e para; com `--rede`, só com `--https`. Desligado, nada muda: o
pedido segue para colar no Claude Code. Teste novo `painel-web-executor` (com um `claude` falso); referência em
`referencias/roteamento.md` e `painel-web/LEIA-ME.md`.

Painel do caso: o botão [Ampliar]/[Reduzir] agora tem texto e contorno (só o ícone passava despercebido), e a coluna da
direita cresce com o painel (30% até 440 px; ampliado, 28% até 560 px).

## 0.66.4 — 02/12/2026

Painel do caso (drawer) maior. Era 880 px fixos e, em tela larga, cortava a aba "Linha do tempo", os nomes da régua de
etapas e os valores da coluna de campos. Agora acompanha a tela (64% da largura, de 880 a 1280 px) e a coluna de campos
vai de 296 a 360 px. Novo botão [Ampliar] no cabeçalho, ao lado do fechar: ocupa a tela toda menos o trilho, põe os
blocos do Resumo lado a lado e fica guardado no navegador ([Reduzir] volta). No celular continua em tela cheia.

## 0.66.3 — 02/12/2026

Cartão do Kanban enxuto (decisão do dono, 02/12/2026: ficam o benefício com a fase por extenso, a régua de etapas e
"N dias na etapa"). A próxima ação ocupa até 2 linhas e a data vem à parte, nunca cortada; o texto inteiro fica na dica.
Selos curtos com o nome inteiro na dica e no leitor de tela ("2 novos", "Assinado", "Prazo sáb 05/12 ~" quando
estimado), "+N" depois de 3. Prontidão no cartão vira "Falta N documentos" (a Lista segue com o nome). O portão no topo
da coluna vira selo "Portão N" com ⓘ. No Remarcar, a dica da ação curta (verbo e objeto) com contador de 60 caracteres;
o limite de 200 continua.

## 0.66.2 — 02/12/2026

Painel web sem os filetes grossos à esquerda (pedido do dono, 02/12/2026). Saíram as barras de 3 px do item selecionado
(trilho, coluna da seção, Aprovações), dos cartões do Kanban, das linhas da Lista, de Conversas, Agenda, Hoje, da equipe
do caso e do aviso de erro. O estado segue nos selos, ícones, textos coloridos e fundos suaves; o cartão do Kanban usa a
borda fina inteira na cor do estado.

## 0.66.1 — 02/12/2026

Painel web com mais contraste entre as áreas (pedido do dono: "parece um quadro branco"). Só cores provisórias em
`tokens.css`, até a identidade do EDM: trilho escuro, coluna da seção clara, fundo cinza-azulado com cartões brancos e
sombra leve, colunas do Kanban num cinza mais fundo, cabeçalho de tabela e barra de ferramentas com tom próprio e uma
primária azul petróleo marcando o item selecionado, os botões principais e os links. Tema escuro no mesmo desenho. O
teste de contraste passou a conferir o texto em cada área nova e a primária. Correção: o chip de prontidão não alarga
mais o cartão do Kanban.

## 0.66.0 — 02/12/2026

Painel web: padrões de interface das gravações do LíderHub (Marketing e editor de agente; `docs/painel-web-backlog-liderhub.md`,
itens 109 a 127). Nada novo grava pelo painel: as telas que montam comando continuam só montando, e os rascunhos ficam na aba.

- **Primeira pendência escrita (109):** nos diálogos que gravam (Remarcar, Anotar, Mover caso) e nos que montam comando
  (Novo caso, Lançar prazo), o botão fica desligado e o rodapé diz o que falta ("Falta: a data").
- **Resumo ao lado (110):** Novo caso e Lançar prazo mostram, à direita, o que foi escolhido e se está pronto para copiar.
- **Filtro multisseleção (111):** Intimações e Aprovações usam o mesmo popover do Funil (busca, caixas, "Tipo: 2
  selecionados", Limpar).
- **Benefício em cartões (112):** o Novo caso mostra os benefícios em cartões com ícone e quando usar.
- **Lançar prazo (113):** na aba Prazos do caso, os prazos comuns da `lib/` em botões (`nomes.json` `PRAZOS` =
  `PRAZOS_COMUNS`, teste `painel-web-prototipo`) e "Outro" com dias e contagem. Monta `adv prazo` (calcula) e
  `adv caso prazo` (lança).
- **Rascunho (114):** Nova anotação, resposta e nota da conversa guardam o texto nesta aba (`sessionStorage`; fechar a aba
  apaga, nada vai ao servidor). Sair da anotação com texto pergunta: guardar o rascunho, sair sem guardar ou continuar.
- **Antes de mover (115):** o Mover caso leva a quem resolve: a aprovação do portão e os documentos do caso.
- **Prontidão (116):** chip no card e coluna "Prontidão" na Lista: "Falta: <documento>", "Falta: decisão da advogada" ou
  "Pronto para protocolar", pelo que o `adv` já registra no caso.
- **Avisos (117):** sucesso diz o que aconteceu; erro vem marcado como erro e começa com "Não gravou:".
- **Tela vazia (118):** Funil, Aprovações e Prazos do caso explicam o que aparece ali.
- **Filtros na URL (119):** visão e filtros do Funil, de Intimações e de Aprovações ficam no endereço; recarregar e
  voltar mantêm. Só visão e filtros, nunca a busca.
- **Menus em duas linhas (121):** os menus do card e da etapa dizem o que cada ação faz; a etapa ganhou "Novo caso nesta etapa".
- **Estado na coluna (122):** Documentos, Agenda, Sem conferência, Intimações, Aprovações e Primeiros passos mostram uma
  linha de estado sob o nome.
- **Campos do modelo (123):** cada `{{campo}}` vira ficha com a dica de onde o `adv` tira o valor.
- **Escolher mensagem (124):** o botão Mensagens do compositor abre um seletor com busca, grupos, lista e prévia já
  preenchida com o contato; [Usar esta] põe o texto na caixa (o "/" continua valendo).
- **Alterações não salvas (125)** nos diálogos com texto; **ⓘ com exemplo (126)** nos campos do Novo caso; **aviso com a ação
  (127):** o chip de avisos leva a quem resolve e passa a avisar dos casos sem próxima ação.
- Correção: a tela de Conversas quebrava no protótipo quando o contato não tinha a hora da última mensagem.

## 0.65.0 — 02/12/2026

O painel do escritório passa a ser só o painel web (decisão do dono, 02/12/2026). Saíram dois painéis:

- **Painel ao lado da conversa** (`painel/`, `/adv-painel`): removido com a tela, as abas, os avisos, os tipos
  (`plugin.json` não declara mais `types`) e os testes. No lugar, `modulo/register.tsx`, sem estado e sem tela, guarda
  o que não era painel: `/adv` sozinho abre o painel web sem chamar o modelo (`/adv <pedido>` chama a equipe) e o ditado
  "a d v" / "adevê" vira "ADV,". Testes em `modulo/tests/` (`claude plugin test .`).
- **Painel em texto** (`adv painel`, `adv painel --gravar` com `painel.md`/`painel.json`, o método `painel` e o atalho
  `/adv:painel`): removidos, com `painelEmMarkdown` e o `--lateral`. O `adv painel` só responde `--web --json` (os
  dados do painel web) e, sem `--web`, aponta para o painel web e o `adv dia`. As rotinas (`rotina-do-escritorio`,
  `intimacoes-do-dia`, `controladoria`, `autonomia`) e a rotina sem o Claude passam a usar `adv dia --gravar`.
- Teste `nomes` compara as listas da `lib/` com `painel-web/publico/nomes.json` (antes, com o painel lateral); saíram
  as conferências que só o painel lateral tinha (agentes, critérios da revisão, guias de instalação, microfone).
- O ditado local continua na linha de comando (`adv ditar --iniciar` / `--parar`); os pedidos deixados no painel web
  seguem na fila do caso (`adv caso pedido`), mas não há mais o botão "Mandar para a sessão": peça à equipe ("ADV, …").
- Backup antes da remoção: `/mnt/dados/backups/adv-antes-remover-paineis-20261202-145207/`.

## 0.64.1 — 02/12/2026

Correções dos achados do teste do passo 8 na conta `claude` (`docs/painel-web-teste-8-resultado-2026-12-02.md`):

- **Desfazer devolve o texto:** ao tirar uma resposta da fila (Desfazer do aviso ou Cancelar da fila), o texto volta
  para a caixa de resposta da conversa, para corrigir e enviar de novo. Antes, sumia.
- **Recusa da guarda para a equipe:** "O texto tem o que a equipe **não** pode dizer ao cliente: …" (faltava o "não";
  a da advogada continua "o que ninguém pode dizer").
- **Cartão do WhatsApp em Integrações:** só diz "Chaves preenchidas" com a configuração do atendimento e as cinco chaves
  do serviço B (`WHATSAPP_*` e `ANTHROPIC_API_KEY`); com alguma vazia, "Faltam N chave(s)" e quais. O painel não vê se o
  serviço está ligado e diz isso no cartão. Antes, dizia "Configurado" só com o `atendimento/config.json`.
- **Chaves do catálogo:** as APIs do catálogo que o ADV ainda não usa ficam em "Outras APIs do catálogo", recolhidas,
  mas dá para gravar por ali (ex.: `DADOS_GOV_TOKEN`). Roteiro, passo 8.3.2, atualizado.
- **Avaliação ao resolver:** a caixa de seleção fica na mesma linha do rótulo.

## 0.64.0 — 02/12/2026

- **Mensagens agendadas** (item 30): no diálogo "Enviar…", [Enviar agora | Agendar] com data e hora (de 5 minutos a 30
  dias). A conversa mostra "Agendada para…" com [Cancelar o agendamento]. `adv whatsapp enviar --quando`. O convite
  `retomar_atendimento` não sai antes da hora marcada (`lembretesDevidos` só conta o que já devia sair).
- **Avaliação ao encerrar** (item 96): com `avaliacao.pedir` ligado (desligado por padrão), quem resolve a conversa pode
  pedir uma nota de 1 a 5. Só com a janela aberta, uma por vez. A resposta é registrada pelo atendimento sem chamar o
  modelo, até com a equipe no controle (`lerNota`, `registrarAvaliacao`). O Relatório do atendimento ganha o cartão
  "Avaliação do atendimento" (média, distribuição, últimos comentários); Ajustes › Atendimento mostra a opção.
  `adv whatsapp avaliar`. O e-mail continua fora (o painel não envia e-mail).
- Testes `envio`, `atendimento` e `painel-web-acoes`; roteiro da conta `claude`, passo 8.4.

## 0.63.0 — 02/12/2026

- **Resposta da equipe ao cliente pelo painel** (item 107, decisão do dono):
  - nas Conversas, a aba "Resposta" tem [Enviar…]: prévia no celular, situação da janela de 24 h e confirmação. Só em
    conversa assumida; uma pessoa, um contato; nunca para quem pediu para parar; no máximo 3 esperando por contato;
  - guardas pelo papel: a equipe passa pela guarda inteira (sem valor, percentual, mérito ou promessa); a advogada pode
    falar de valor e de mérito, mas nunca promete resultado nem pede senha. Texto com marcador não sai;
  - o painel não tem o token: `adv whatsapp enviar` põe a resposta em `envios_pendentes` e o serviço do WhatsApp envia
    depois de **1 minuto** (o "Desfazer" do aviso e o [Cancelar] da fila valem até lá) com a janela aberta; fora dela,
    vai antes o convite `retomar_atendimento`. Na conversa: "Enviada por <nome>";
  - `lib/atendimento/envio.mjs`; `adv whatsapp enviar` e `cancelar-envio`; ações `enviar` e `enviar_cancelar`. O serviço
    respeita `liberar_em` e registra a mensagem como da equipe. Testes `envio` e `painel-web-acoes`.
- **Chaves das APIs pelo painel** (item 108, decisão do dono):
  - Ajustes › Integrações › Chaves das APIs mostra só se cada variável está preenchida, nunca o valor;
  - colar uma chave: só a advogada e só no próprio computador (localhost, sem proxy). O valor vai pela entrada padrão do
    `adv chaves --definir` (nunca em argumento) para o arquivo das chaves (600, escrita atômica, só nomes do modelo, uma
    linha) e não volta na resposta nem vai ao log;
  - `adv chaves --situacao` e `--definir`; `gravarChave` e `situacaoDasChaves`; ação `chave`; leitura `/api/chaves`.
- Regras no `CLAUDE.md`, em `referencias/whatsapp.md` ("Resposta da equipe pelo painel") e no `whatsapp/servico/LEIA-ME.md`.
- Roteiro da conta `claude`: passo 8 de `docs/painel-web-teste-conta-claude.md` (pessoas, envio e chaves). O serviço
  do WhatsApp precisa ser reiniciado com esta versão.

## 0.62.0 — 02/12/2026

- Painel web, **cadastro de pessoas** (item 106, pedido do dono), em Ajustes › Pessoas, só para a advogada:
  - **Nova pessoa:** nome, login sugerido pelo nome, papel em cartões com o que cada um pode e senha provisória gerada no
    navegador (sem letras que se confundem), para copiar e passar pessoalmente;
  - **mudar o papel, redefinir a senha e remover**, pelo menu `…` da linha. Mudar, redefinir ou remover derruba as
    sessões abertas da pessoa;
  - **primeiro acesso:** quem entra com a senha provisória só vê a página "Crie a sua senha" até criar a própria;
  - **Minha conta › Trocar a senha** (`/trocar-senha`), sempre com a senha atual; as outras sessões caem;
  - **travas:** ninguém remove nem rebaixa a si mesmo, o escritório nunca fica sem advogada, login repetido é recusado,
    5 erros da senha atual encerram a sessão;
  - a senha provisória só vira hash (scrypt): não volta na resposta, não vai ao log nem ao arquivo. A coluna "Situação"
    mostra quem ainda não fez o primeiro acesso. O terminal (`servidor.mjs usuario`) continua valendo.
  - `servidor/usuarios.mjs` (ações `usuario_novo`, `usuario_papel`, `usuario_senha`, `usuario_remover`); `acesso.mjs` ganhou
    `alterarUsuario`, `trocarSenha`, `encerrarDe` e `liberar`. Teste `painel-web-acoes`.
- **Fila de pedidos à equipe** (item 101 B):
  - `adv caso pedir --metodo --texto --por` deixa o pedido no caso; `adv caso pedido --id --feito|--cancelar` fecha;
  - `adv painel --lateral/--web` trazem os abertos (`pedidosAbertos`), com o texto pronto para a sessão;
  - no painel web, "Pedir à equipe…" põe na fila (ação `pedido`) ou copia o pedido. A aba Equipe lista os pedidos do caso
    com Cancelar (`pedido_fechar`). A Hoje ganha o bloco "Pedidos à equipe";
  - no painel ao lado da conversa, a seção "PEDIDOS DO PAINEL WEB" tem [Mandar para a sessão] (entra na fila visível) e
    [Cancelar o pedido]. Ao terminar, a sessão fecha o pedido (`referencias/roteamento.md`, "Pedidos do painel web");
  - `METODOS_DA_EQUIPE` em `lib/escritorio/equipe.mjs` = `METODOS_EQUIPE` do painel web (teste `equipe`).

## 0.61.0 — 02/12/2026

- **`adv caso etapa` respeita os portões** (regra nova, `bloqueioDePortao`/`portaoPendente` em `lib/escritorio/caso.mjs`):
  - para a frente, só sai de viabilidade com a decisão aceitar ou planejar;
  - de estratégia ou revisão, só sai com a última decisão do portão sendo aprovar ou assinar e com o SHA-256 igual ao
    que a advogada leu (arquivo mudado pede nova decisão);
  - nenhum portão se pula, nem com `--pular-motivo`; voltar e encerrar não passam por portão;
  - `--por` grava quem mudou a etapa; `adv caso exigencias` passa a dizer as etapas puladas e o bloqueio do portão.
  - Antes, pelo terminal, dava para tirar um caso do portão sem decisão registrada. Testes `prazos-e-caso` e `producao`.
- Painel web, **mover caso de etapa** (item 102, decisão do dono em 02/12):
  - arrastar o card no Kanban ou "Mover para…" no menu do card abrem o diálogo "Mover caso de etapa";
  - o diálogo mostra o que o `adv caso exigencias` diz: o portão que bloqueia (o botão fica desligado), as etapas puladas
    (pedem motivo) e os arquivos que faltam (avisam, não impedem). Voltar pede nota. Encerrar continua pelo desfecho;
  - ação nova na lista fechada: `etapa` (`adv caso etapa … --por` com quem está logado); leitura nova `/api/exigencias`;
  - o aviso depois de mover traz "Desfazer", que volta a etapa com a nota "Desfeito".
- Painel web, **equipe no caso** (item 101, opção A):
  - aba **Equipe** no caso: por frente da equipe, quem trabalha, o que já entregou (e quando), as chamadas de agente
    registradas e o veredito do revisor com as correções por agente;
  - **"Pedir à equipe…"** monta o pedido (`/adv:<método> caso <id> — <pedido>`) com o método da etapa já sugerido, para
    colar no Claude Code. O painel não chama agente nem roda modelo.
  - `lib/escritorio/equipe.mjs` (`FRENTES` = tabela "Frentes da equipe" de `referencias/roteamento.md`, `METODO_DA_ETAPA`,
    `equipeDoCaso`), no `adv caso status`. Teste `equipe`.
- Painel web, **Hoje mais larga** (item 105): o conteúdo vai até 1600 px.

## 0.60.0 — 02/12/2026

- Painel web, **levantamento visual** (item 100) e **proporção dos cards** (item 104), pedidos do dono. Varredura
  automática das 35 telas nos dois temas (texto cortado, vazamento, sobreposição, ícone faltando, botão sem nome e
  contraste) e fotos das telas com cards. O contraste passa AA nos dois temas (texto secundário de 6,0 a 8,5; selos de
  5,4 a 9,8). Corrigido:
  - **Produção:** os 6 cards em 3 colunas iguais (eram 5 estreitos e 1 sozinho na linha de baixo); 2 colunas em telas
    médias e 1 no celular;
  - **Modelos de peças:** a miniatura da folha voltou ao tamanho certo (uma regra do botão "…" a encolhia para 28 px),
    cards da mesma altura em toda a grade;
  - **Relatórios, Uso de IA, Modelos e Mensagens:** a área de rolagem ocupa a largura toda e o conteúdo fica centrado
    com largura máxima; sumiram a barra de rolagem no meio da tela e a rolagem horizontal do relatório do atendimento;
  - **Funil (Kanban):** as colunas de cada bloco têm a mesma altura e o rodapé "Contagem" fica alinhado;
  - **Caso:** as abas mostram que continuam (esmaecem na borda), e as ações ao lado têm a mesma largura (Abrir conversa
    na linha toda, as outras duas a duas).

## 0.59.0 — 02/12/2026

- Painel web, **Hoje redesenhada** (item 103 da fila, pedido do dono: mais prática, limpa e com espaçamento adequado):
  - números numa faixa fina (prazos urgentes, ações vencidas, aguardam você, no WhatsApp, compromissos hoje), cada um
    leva à sua lista;
  - **Faça agora**: uma lista única por prioridade (prazo urgente, cliente urgente, decisão da advogada, ação vencida,
    data a confirmar), no máximo 5 linhas, com o quando à direita;
  - duas colunas: à esquerda "Hoje, hora a hora" e "Próximos 7 dias"; à direita WhatsApp, Aguardam você e Vigia (24 h);
  - nada aparece duas vezes: o que está em "Faça agora" sai dos blocos de baixo;
  - rotina (acima da meta e sem próxima ação) recolhida numa linha no fim;
  - largura máxima de leitura, espaçamento de 24 px entre blocos, linhas de 52 px com ícone, texto e quando.
- Grades com rolagem (Hoje, Ajustes, Relatório, Caso) com linhas na altura do conteúdo: um bloco com `overflow: hidden`
  não encolhe mais até a borda.
- Celular: as ações do cabeçalho rolam em vez de alargar a tela.

## 0.58.0 — 02/12/2026

- Painel web, **lote 7 da fila do LíderHub** (50 itens, `docs/painel-web-backlog-liderhub.md` 44 a 92 e 98, e o 99):
  - **Hoje**, a pedido do dono:
    - os alertas numa faixa própria, um cartão por alerta, com cor pela gravidade;
    - os cartões em colunas que se encaixam, sem espaço em branco;
    - "Hoje, hora a hora" (compromissos, prazos e ações do dia);
    - "Só as minhas".
  - **Conversas:**
    - no compositor da sugestão: `/` insere uma mensagem do escritório, [Variável] (`{{cliente.nome}}`…), contador
      de 4.096 caracteres e prévia no celular;
    - busca dentro da conversa;
    - o resumo do contato em abas (Atendimento, Caso, Registro);
    - página **Mensagens do escritório** (os modelos de `modelos/mensagens/`, com busca, grupos, cartões ou lista e
      prévia preenchida com um contato);
    - no relatório: por origem e faixas de espera da fila, e "Testar a assistente" (monta o `adv whatsapp simular`).
  - **Caso:**
    - honorários estimados (do `adv/atrasados.json`), também como agregado "Honorários" no rodapé do Kanban;
    - "Gerar o pacote de contratação…" (monta o comando);
    - filtro por tipo na linha do tempo;
    - [Copiar resumo] e [Imprimir].
  - **Funil e Lista:** [+] na coluna (novo caso já na etapa), recolher ou expandir todos, coluna "Jornada" e botão
    de abrir na linha.
  - **Relatório:**
    - "Onde termina sem êxito" (a etapa antes do encerramento);
    - a Equipe com cores contra a média do escritório;
    - exportar planilha;
    - a variação contra o período anterior.
  - **Agenda:** grupos de dia recolhíveis e a página **Avisos ao cliente** (os de 7 e 1 dia que já deviam ter saído).
  - **Casos:**
    - **Documentos** (o que falta e o que chegou, por caso);
    - Contratos e Contatos com exportar, ordenar e abrir na linha;
    - Modelos com filtro por grupo e alternância entre grade e lista.
  - **Escritório › Uso de IA:** chamadas por modelo e a parte do opus.
  - **Aprovações, Registro e Intimações:** filtros, busca e exportação.
  - **Ajustes:**
    - Minha conta;
    - Atendimento (WhatsApp, só leitura, sem CPF, e-mail nem endereço);
    - Integrações (DataJud, DJEN, ZapSign, Google Agenda, WhatsApp; só se está configurado, nunca a chave);
    - MCP, com pedidos para copiar;
    - Rotinas (quando cada uma rodou e se está atrasada);
    - Sobre (versão).
  - **Casca:**
    - busca do cabeçalho com resultados agrupados (casos, contatos, modelos);
    - atalhos de teclado (`/`, `?`, `g h`, `g f`, `g a`…);
    - setas nas tabelas;
    - "Desfazer" nos avisos;
    - esqueleto de carregamento;
    - **barras de rolagem discretas**, a pedido do dono.
- `adv whatsapp mensagens [--ver <nome>]` lista as mensagens-modelo, só leitura (`listarMensagens`).
- `adv painel --web` passou a trazer:
  - as mensagens-modelo;
  - o atendimento sem dado pessoal (`atendimentoDoEscritorio`);
  - as rotinas (`rotinasDoEscritorio`);
  - se o DataJud está configurado (sem a chave);
  - por caso, os honorários estimados e a etapa anterior ao encerramento.

  A resposta do painel traz a versão.
- Nas Configurações, a extração completa do LíderHub está em `internos/conhecendomike/referencia-ui/11-configuracoes-completo.md`.
- Testes: `painel-web-servidor` (os dados novos, sem CPF, e-mail nem chave) e `atendimento` (mensagens-modelo).

## 0.57.0 — 02/12/2026

- Painel web, **lote 6 da fila do LíderHub** (itens 36, 37, 38 e 43, um lote menor a pedido do dono):
  - **Casos › Contratos:** o contrato de cada caso (situação, documentos assinados, pacote aprovado, enviado,
    assinado, sandbox ou produção), com filtro por situação e busca. Clicar abre Caso › Contrato.
  - **Atendimento › Contatos:** a lista dos contatos do WhatsApp (fase, situação, caso ligado, última mensagem, não
    lidas), com filtro por fase e busca. É só leitura.
  - **Resumo do contato:** documentos que chegaram e o link "Documentos do caso".
  - **Modelos de peças:** cartão com a miniatura da página e "Ver o modelo". A prévia mostra o texto com os
    `{{campos}}` (que o `adv` preenche) e as `[lacunas]` (que a advogada completa) em cores diferentes, mais a
    lista de campos.
- `adv peca modelos --ver <grupo>/<peça>`: o texto do modelo sem cabeçalho e os campos que ele usa, só leitura
  (`verModelo`, testado em `pecas`).
- O servidor ganhou `/api/modelo`, que só aceita nome listado pelo próprio `adv`.
- `adv painel --web` traz, por caso, o resumo do contrato, sem token.
- A sexta gravação (108 eventos, 23 novos) está documentada no complemento de `referencia-ui/09-gravacao-juridico.md`.

## 0.56.0 — 02/12/2026

- Painel web, **lote 5 da fila do LíderHub** (30 itens, `docs/painel-web-backlog-liderhub.md` 1–25 e 31–35):
  - **Funil:**
    - menu `…` da etapa (ver os casos na Lista, meta e limite, copiar o nome);
    - período na barra, para Kanban e Lista, com "Todo o período" e escolha entre entrada e encerramento;
    - no card, os botões de abrir a conversa e `…` (abrir, remarcar, anotar, copiar o ID).
  - **Lista:**
    - colunas redimensionáveis (com o mouse ou as setas);
    - ordenação clicando no cabeçalho;
    - **Exportar planilha** (CSV, só o que está na tela);
    - "Marcar todos";
    - na barra em massa, "Exportar marcados" e "Ver na Lista".
  - **Visualizações salvas:** menu com o botão direito (renomear, ícone, excluir), sub-itens do Funil na coluna e a
    dica "Só você vê".
  - **Caso:**
    - contadores nas abas;
    - selo do desfecho no título;
    - "Detalhes", com o ID e a pasta para copiar.
  - **Conversas:**
    - ícones nas pílulas;
    - filtro em 2 níveis (fase, motivo, caso, leitura);
    - filtros salvos com nome;
    - menu da mensagem (copiar e anotar no caso);
    - **Relatório do atendimento**, uma foto de agora (abertas, fila, maior espera, por fase e por motivo).
  - **Agenda:** filtro por tipo de compromisso, **Novo compromisso** (tipo em botões) e [+] em cada dia da grade.
    O diálogo monta o `adv agenda add` para copiar.
  - **Novo caso:** monta o `adv caso novo` para copiar.
  - **Página Notificações** (Tudo, Não lidas, filtro por tipo, marcar e limpar) e "Ver todas" no sino.
  - **Primeiros passos:** a checklist do escritório, com o chip "Próximo: …" no cabeçalho.
  - **Modelos de peças:** os modelos do `adv peca modelos` em cartões, com "Usar num caso…" (`adv peca nova`).
  - **Ajuda (?) em cada tela**, um **chip de avisos** (leitura falhou, vigia parada, backup antigo, sons
    desligados com prazo urgente) e o cartão da pessoa ao passar o mouse no avatar.
  - **Ajustes:** busca em Pessoas e "Descartar alterações?" ao sair de Alertas e sons sem salvar.
- `adv painel --web` traz `web.modelos` (só nomes). O teste `painel-web-servidor` confere a lista e que Novo caso,
  Novo compromisso e "Usar modelo" só montam o comando, nunca gravam.

## 0.55.0 — 02/12/2026

- Painel web, **layout do LíderHub, parte 8** (lote 4):
  - **Produção:** seletor "Tempo na etapa: Média | Mediana (P50) | P90", como o "Percentil dos tempos" do
    LíderHub. `adv producao` passa a dar `tempo_p50` e `tempo_p90` por etapa: percentil pelo posto mais próximo das
    passagens do período, documentado em `referencias/producao.md` e testado em `producao`.
  - **Diálogos "Remarcar ação" e "Nova anotação"** no padrão "Nova atividade" do LíderHub (448 px):
    - os casos em fichas;
    - em Remarcar, "O que fazer" editável e atalhos de data (Hoje, Amanhã, Em 3 dias, Segunda, Em 1 semana) além
      do calendário;
    - em Anotar, o contador de caracteres e quem fica como autor.
    Só os campos que o `adv` grava.
- Correção: o aviso de "Anotado" e "Remarcado" sumia quando a ação era feita dentro do Caso aberto.
- **Processo novo:** `docs/painel-web-backlog-liderhub.md` é a fila única do que foi capturado no LíderHub e
  ainda não está no painel. Os itens saem em lotes de 30, e cada gravação nova acrescenta só o que for novo.

## 0.54.0 — 02/12/2026

- Painel web, **layout do LíderHub, parte 7** (lote 3, a partir das gravações 08 e 09):
  - **Caso › Contrato** (como o detalhe de contrato do LíderHub):
    - a situação: sem pacote, pacote esperando a advogada (com "Ver o pacote e decidir"), aprovado e falta enviar,
      esperando o cliente, recusado ou assinado;
    - "Quem falta assinar": cada documento com o status do ZapSign, a data, sandbox ou produção e o PDF assinado;
    - os documentos do pacote com o hash e o histórico (aprovado, enviado, assinado);
    - os comandos do terminal para copiar (gerar, ver o que sairia, enviar com `--confirmar`, atualizar o status).
    O painel não envia, não reenvia e não cancela.
  - **Aprovações:** o texto do pacote marca as lacunas (`[lacuna: …]` e `{{campo}}`), como a prévia de modelo do
    LíderHub marca os campos.
  - **Conversas › resumo do contato:** a régua "Até onde a assistente vai", com os degraus das fases do WhatsApp
    (a assistente faz, só com aprovação, fica com a equipe), a fase atual destacada e "Passa para uma pessoa
    quando…" com o motivo da conversa marcado.
- `modeloDoCaso` traz do contrato o hash e os documentos do pacote e cada envio ao ZapSign (documento, status,
  datas, sandbox, PDF assinado), **sem o token**. A demonstração tem um caso com o pacote assinado no sandbox.
- Teste `painel-web-prototipo`: os degraus repetem as fases do WhatsApp, e a lista de passagem para pessoa repete
  `referencias/whatsapp.md`.

## 0.53.0 — 02/12/2026

- Painel web, **layout do LíderHub, parte 6** (lote 2):
  - **Conversas:** escopo Todas | Minhas com contador (Minhas são as conversas com você), busca na lista (nome ou
    prévia) e ordem (Mais recentes, Mais antigos, Maior espera: urgente e "precisa de pessoa" primeiro, do mais
    antigo para o mais novo).
  - **Lista de casos:** o botão **Colunas** abre "Colunas visíveis", com caixa de marcar por coluna. Entraram as
    colunas opcionais Fase, Contrato, Criado em e Desfecho, e há "Restaurar padrão". Fica no navegador, por usuário,
    e "Caso" não sai.
- Correção: o popover genérico não mostrava listas aninhadas.

## 0.52.0 — 02/12/2026

- Painel web, **layout do LíderHub, parte 5** (o que estava capturado e ainda não aplicado, lote 1):
  - **Agenda em grade Semana | Mês**, ao lado da Lista:
    - navegação ‹ Hoje ›, filtro por tipo e o novo filtro **por pessoa**;
    - cada dia tem chips coloridos pelo estado (prazo urgente, a confirmar, ação vencida), que levam ao caso, e no
      Mês aparece "+N mais", que abre a semana;
    - os dados vêm da janela de 14 dias do `adv painel` (a mesma da prova `conferir`), e os dias fora dela ficam
      esmaecidos, com o aviso.
  - **Sino de notificações** no cabeçalho: um popover de 380 com os eventos agrupados por dia (Hoje, Ontem…),
    "Marcar todas como lidas", marcar uma como lida e link para o caso, a conversa ou a aprovação.
    - O painel anota cada evento novo da releitura de 30 s, mesmo com os sons desligados.
    - Guarda só o tipo, a referência e a hora, no navegador; o texto sai do escritório na hora de mostrar.
  - **Menu da conta** no avatar do trilho: nome e papel, Alertas e sons, Ajustes, tema em 3 botões (Escuro, Claro,
    Sistema) e Sair. O botão do trilho virou o liga e desliga dos sons.

## 0.51.0 — 01/12/2026

- Painel web, **layout do LíderHub, parte 4**: os Ajustes no padrão de página das Configurações (a partir da gravação
  `internos/conhecendomike/referencia-ui/07-gravacao-configuracoes.md`).
  - A coluna ganhou grupos: Minha conta, Escritório e Operação.
  - Cada página tem título com descrição e seções em cartões. Cada ajuste é uma linha com rótulo, ícone, valor e o
    comando `adv config`, com botão de copiar.
  - **Escritório** se divide em Quem assina, Pastas, Rotina e Backup. **Pessoas e papéis** tem filtro por papel.
    **Metas e limites** lista as 14 etapas com portão, meta, limite e bola.
  - Continua só leitura: o painel não grava a configuração.
- **Alertas e sons** (adianta a fase 3, só no navegador):
  - um som por evento, com ▶ Testar e aviso na tela, mais o volume e [Cancelar] [Salvar alterações];
  - os eventos são prazo urgente, intimação da vigia, conversa que precisa de pessoa, aprovação esperando a
    advogada e documento novo.

  Os sons são sintetizados no navegador, sem arquivo. Com os alertas ligados no sino (um clique por aba, exigência
  do navegador), a releitura de 30 s compara com a anterior e toca o som do evento novo mais importante. A escolha
  fica no `localStorage`, por usuário.

## 0.50.0 — 01/12/2026

- Painel web, **layout do LíderHub, parte 3**: o Relatório do Funil ganhou três abas, montadas a partir da gravação da
  navegação do dono (`internos/conhecendomike/referencia-ui/06-gravacao-relatorio.md`).
  - **Visão geral:**
    - cinco cartões (Entraram, Encerrados, Taxa de êxito, Em andamento, Acima da meta), cada um com dica (passar o
      mouse ou Tab) e minigráfico do período;
    - o **funil do período**, com quantos chegaram a cada etapa, a conversão e a média de dias, em que clicar numa
      etapa leva à Lista filtrada por ela;
    - a tabela **por benefício**, com barra de participação, barra na célula e total.
  - **Equipe:** por responsável, com a carga de agora (em andamento, urgentes, acima da meta, sem próxima ação, média
    de dias) e o resultado do período (entraram, encerrados, êxito). Clicar na linha filtra a Lista pela pessoa.
  - **Desfechos** (no lugar da "Perda" do LíderHub), pelo desfecho que `adv caso desfecho` grava:
    - quatro cartões: com êxito (com o valor recuperado), sem êxito, taxa de êxito e sem desfecho;
    - os resultados em rosca;
    - o êxito por benefício.
    Desistência e arquivamento ficam fora da taxa, como no `adv producao`.
  - **Período** em popover: alternador Entrada | Encerramento e atalhos (Hoje, Esta semana, Últimos 7, 30 e 90 dias,
    Este mês, Personalizado com as datas de e até, e Limpar período).
- `adv painel --web --json` traz o `desfecho` de cada caso (resultado, data e valor). `nomes.json` ganhou `DESFECHOS`
  (o teste `painel-web-prototipo` compara com `lib/escritorio/caso.mjs`). A demonstração tem três encerrados com
  desfecho e um sem.
- Teste `painel-web-servidor`: o desfecho chega ao painel só com resultado, data e valor.

## 0.49.0 — 01/12/2026

- Painel web, **layout do LíderHub, parte 2**: filtros e visualizações salvas no Funil (Kanban, Lista e Relatório).
  - **Filtrar** abre um popover em dois níveis: escolhe o campo, depois marca um ou mais valores, com busca e
    navegação pelas setas. Os campos são Benefício, Etapa, Responsável (com "Sem responsável"), Fase e Situação
    (Urgente, Aguarda você, Documento novo, Acima da meta da etapa, Sem próxima ação).
  - Os valores de um campo somam (OU) e os campos se combinam (E). Cada campo ativo vira um chip: clicar reabre o
    campo e o x tira o filtro. Os selects de benefício e responsável e a caixa "Acima da meta" saíram.
  - **Visualizações salvas** em abas acima do quadro: "Todos" e as que você salvar, com nome e ícone. Cada uma
    guarda os filtros e a visão (Kanban, Lista ou Relatório), e a aba ativa ganha os botões "Atualizar
    visualização" (quando os filtros mudam) e excluir. Ficam só neste navegador, por usuário (`localStorage`): o
    servidor só grava pela lista fechada de comandos `adv`.

## 0.48.0 — 01/12/2026

- Painel web, **layout do LíderHub, parte 1** (referência extraída em `internos/conhecendomike/referencia-ui/05-layout-completo-por-tela.md`):
  - **Caso em painel lateral** (880 px, à direita): a tela de onde veio fica visível e inerte atrás; abas à esquerda e
    coluna de campos (296 px, rótulo com ícone + valor) à direita, com Abrir conversa, Nova anotação e Remarcar ação.
    Esc ou [x] voltam para a tela de trás; a atualização automática continua com o caso aberto e mantém a rolagem.
    No celular, ocupa a tela, com os campos antes das abas.
  - **Funil (Kanban)**: régua de etapas no card (um segmento por etapa) e rodapé da coluna com agregado à escolha
    (Contagem, Média de dias, Acima da meta).
- Corrigido: abrir o painel já com um endereço `#/…` não dá mais erro antes de os dados chegarem.

## 0.47.0 — 01/12/2026

- Painel web, **fase 1 completa**: as telas que ainda mostravam "Esta tela entra na fase…" no servidor.
  - **Prazos › Intimações (DJEN)**: última leitura da vigia, avisos de intimação de 30 dias (SEM CASO em destaque) e
    prazos abertos vindos do diário, com o link para conferir. Sem rede: o painel mostra o que `adv vigia` gravou.
  - **Funil › Relatório por período**: 30 ou 90 dias, este mês ou personalizado, por entrada ou por encerramento.
  - **Ajustes › Escritório, Pessoas e papéis, Metas e limites**: só leitura, com o comando de cada ajuste.
- `adv painel --web --json` traz `web.intimacoes` (`intimacoesDoEscritorio`), `web.config` (`configDoEscritorio`, sem
  chave) e, por caso, `criado_em` e `encerrado_em`. O servidor manda os usuários só com login, nome e papel.
- A demonstração (`--demo`) usa uma configuração fictícia própria (`configDaDemonstracao`), em vez da configuração real
  da conta, e traz duas intimações (uma ligada a caso, outra SEM CASO).
- Testes `painel-web-servidor`: intimações, ajustes sem chave nem hash de senha, datas do relatório por período.

## 0.46.0 — 01/12/2026

- `/adv` agora liga e abre o **painel web próprio** (`painel-web/servidor.mjs`, `http://127.0.0.1:8787`) para o escritório
  de `adv config --escritorio`, em vez do painel antigo em Next.js (porta 3333), que não ligava na conta `claude`. O gancho
  `ferramentas/ganchos/abrir-painel-web.mjs` confere antes o escritório (`casos/`) e se há usuário (sem usuário, mostra o
  comando para criar o primeiro), reaproveita o servidor que já está no ar e recusa porta ocupada por outro programa.
  Log em `~/.cache/adv/painel-web.log`. `adv config --painel-web` fica sem uso. Teste `abrir-painel-web`.

## 0.45.0 — 2026-12-01

- **Painel web: tela Hoje** (a entrada do painel). Traz:
  - saudação e data;
  - os números do dia: prazos urgentes, esperando uma pessoa, aguardam a advogada, compromissos de hoje, ações
    vencidas;
  - "Foco agora", com até 3 itens: prazo urgente, cliente urgente esperando, decisão da advogada, data a confirmar;
  - cartões de prazos, agenda de hoje, avisos ao cliente, WhatsApp, aprovações, ações vencidas, avisos da vigia (24 h),
    casos acima da meta e casos sem próxima ação.

  O que está vazio vira "Em dia".
- **`node painel-web/servidor.mjs conferir`**: compara o painel com o `adv` no escritório (casos por etapa, prazos,
  agenda, fila, aprovações, produção). Mostra só contagens e sai 1 se houver diferença.
- **Roteiro de teste para a conta `claude`:** `docs/painel-web-teste-conta-claude.md`, com o escritório de teste, os
  usuários e o celular atrás do `tailscale serve`.
- A demonstração ganhou um aviso da vigia.

## 0.44.0 — 2026-12-01

- **Painel web: agenda e prazos.** Agenda dos próximos 14 dias por dia, com compromissos, prazos fatais (com o prazo
  interno) e próximas ações. Ações pelo `adv`, gravadas em nome de quem está logado:
  - confirmar a data lançada pela vigia;
  - registrar os avisos de 7 e 1 dia ao cliente;
  - marcar compromisso como realizado;
  - conferir prazo e marcar prazo cumprido, com protocolo;
  - Google Agenda: a prévia não sai da máquina, e só a advogada envia.

  As listas Vencidos e urgentes, Próximos e Sem conferência usam a mesma tela.
- **Painel web: produção.** Etapas comparadas com limite e meta, gargalo, atrasados, eficácia dos prazos, efetividade
  (desfechos, com o aviso de amostra pequena), onde os casos esperam, vazão, retrabalho e IA, a partir do `adv producao`.
- A demonstração ganhou compromissos com aviso pendente e audiência a confirmar, e prazos com o interno calculado pela
  `lib/`.
- O teste `painel-web-acoes` cobre agenda, prazos e Google, e compara agenda, prazos e produção com o `adv`.

## 0.43.0 — 2026-12-01

- **Painel web, fase 2: o painel grava.** Tudo passa por `POST /api/acao`, com uma lista fechada
  (`painel-web/servidor/acoes.mjs`) em que cada ação é um comando `adv` e quem fez é a pessoa logada:
  - **só a advogada:** aprovar, decidir e devolver os portões e o pacote de contratação, sempre com o hash mostrado. Se
    o arquivo mudou, o pedido é recusado e a tela relê;
  - **todos:** assumir, devolver e resolver no WhatsApp; sugestão de resposta, que passa pelas guardas do atendimento e
    nunca é enviada; anotar e remarcar, num caso ou em até 50 marcados;
  - **Registro:** a tela mostra as decisões dos últimos 60 dias, com quem, quando, motivo e hash.

  Exige origem, `X-CSRF` e `Idempotency-Key`. Há uma escrita por vez, e a mesma chave devolve a mesma resposta (clique
  duplo não grava duas vezes). O log diz só o nome da ação. Novo caso, organizar documentos e gerar resumo continuam pelo
  `adv`, com o motivo no botão.
- **`adv painel --web`** traz também `registro` (decisões dos últimos 60 dias).
- O teste novo `painel-web-acoes` compara o registro feito pelo painel com o feito pelo terminal e confere os papéis, o
  hash vencido, a idempotência, as guardas e o log.

## 0.42.0 — 2026-12-01

- **Aprovação com hash.** Toda decisão da advogada grava o SHA-256 de cada arquivo lido e do conjunto, num registro
  único `aprovacoes[]` no `caso.json` com quem, quando e motivo. Vale para:
  - viabilidade (`caso decidir`);
  - portões 2 e 3;
  - pacote de contratação (`contrato.pacote_hash`);
  - proposta e contrato do WhatsApp (`sha256` no envio).

  Com `--hash <sha256>`, a aprovação é recusada se o arquivo mudou depois de mostrado. Os hashes ficam em
  `lib/nucleo/hash.mjs`.
- **`adv caso aprovar --portao 2|3`** (`aprovar|assinar|devolver`; devolver exige `--motivo`): os portões 2 e 3 deixam
  de ser só uma anotação. O caso precisa estar na etapa do portão, e o comando não muda a etapa. `PORTOES` e
  `DECISOES_PORTAO` ficam em `lib/escritorio/caso.mjs`, com a mesma lista de `referencias/escritorio.md`.
- **Painel web:** o que já foi decidido com o mesmo hash sai da fila de aprovações. Se o arquivo mudar depois, volta,
  dizendo o que houve. Os comandos mostrados são os reais, com o hash.
- O teste novo `aprovacoes` cobre os quatro caminhos e o hash errado.

## 0.41.0 — 2026-12-01

- **Painel web próprio, fase 1 (só leitura).** `node painel-web/servidor.mjs` é Node puro, sem dependências. Traz:
  - login por pessoa, com senha em `scrypt`, sessão de 12 h e bloqueio depois de 5 erros;
  - funil por etapa, com a meta de dias da etapa;
  - fila e conversa do WhatsApp;
  - ficha do caso com documentos, prazos, agenda, decisões e histórico;
  - aprovações com o texto e o SHA-256 de cada arquivo.

  Lê tudo pelo `adv`. Os botões que gravam ficam desligados até a fase 2. `--demo` sobe com um escritório fictício. Ver
  `painel-web/LEIA-ME.md`. O `/adv` continua abrindo o painel-claude por enquanto.
- **`adv painel --web --json`**: o mesmo do `--lateral` mais os dias de cada caso na etapa e o que espera a advogada:
  portões 1 a 3 e o pacote de contratação ainda não aprovado, com o texto e o SHA-256 de cada arquivo
  (`lib/escritorio/painel-web.mjs`).
- **`adv documentos conferir --json`** devolve também o `inventario`: tipo, data, titular e se está legível, sem o
  conteúdo.
- O front do protótipo da fase 0 passou para `painel-web/publico/` e é o mesmo do servidor.
- O teste novo `painel-web-servidor` compara os números com o `adv painel` e confere o login, o CSRF, os ids e o log.
  O `painel-web-prototipo` passou a conferir também os `PORTOES` da `lib/`, os compromissos e os motivos completos.

## 0.40.0 — 2026-12-01

- **Protótipo da fase 0 do painel web** (`painel-web/prototipo/`). São 4 telas estáticas com dados fictícios: funil por
  etapa em 4 blocos com os portões, atendimento em 3 colunas, ficha do caso e aprovações com o SHA-256 de cada arquivo.
  Os tokens são provisórios até a identidade do EDM. Tem tema claro e escuro e versão de celular. O protótipo não grava
  nada: cada botão mostra o comando `adv` da fase 2. Para ver: `node painel-web/prototipo/servir.mjs [--rede]`.
  O teste novo `painel-web-prototipo` confere:
  - etapas, benefícios, fases e portões contra a `lib/` e `referencias/escritorio.md`;
  - que só há dados fictícios;
  - o contraste nos dois temas;
  - que o HTML gerado está em dia.

## 0.39.0 — 2026-12-01

- **`/adv` abre só o painel web.** Digitar `/adv` sozinho liga o servidor local, se preciso, e abre o navegador, sem
  chamar o modelo. `/adv <pedido>` continua chamando a equipe. Mencionar o ADV na mensagem não abre mais nada. Saíram a
  opção `adv config --abrir-painel` e a variável `ADV_ABRIR_PAINEL`; basta `--painel-web <pasta>`.

## 0.38.0 — 2026-12-01

- **O painel do terminal só abre com `/adv-painel`.** Saíram os gatilhos que o abriam: `/adv`, "ADV, …" e os atalhos
  `/adv:<método>`. Eles continuam chamando a equipe normalmente, só não abrem o painel. O resumo falado das urgências
  (se ligado) passa a vir ao abrir com `/adv-painel`. Não muda o painel web (`--abrir-painel`, desligado por padrão).

## 0.37.1 — 2026-12-01

- **Painel do terminal só abre quando a pessoa chama.** Saiu a abertura automática quando o modelo carrega a skill do ADV
  por conta própria. O painel abre só com `/adv`, "ADV, …", um atalho `/adv:<método>` digitado ou `/adv-painel`; nunca ao
  iniciar a sessão (isso já valia desde a 0.35.0).

## 0.37.0 — 2026-12-01

- **Padrão desligado para o que mexe em arquivos ou abre janela.** `organizar_ao_ligar` (move arquivos de clientes ao
  iniciar a sessão) e `abrir_painel` (abre o painel web com dados do escritório ao mencionar "adv", em qualquer pasta) só
  valem com `sim` explícito: `adv config --organizar-ao-ligar sim`, `adv config --abrir-painel sim`. Quem já tinha o valor
  gravado no arquivo de configuração só mantém `sim`; sem a chave, passa a ser `não`. `adv organizar` (e `--seco`) à mão
  funcionam sempre.

## 0.36.1 — 2026-12-01

- **Organização ao ligar mais robusta.** Falha ao mover um arquivo (permissão, arquivo bloqueado, outro disco) vira erro
  daquele arquivo: os outros casos seguem, o que já foi movido fica no relatório e o erro aparece no aviso da sessão e no
  contexto do Claude (antes interrompia tudo e o relatório se perdia).
- **Nomes de arquivo como dado.** O contexto do `ao-ligar` passa os nomes entre aspas, em uma linha e com limite de
  tamanho, e diz que são dados, nunca instruções.
- **Painel web com ambiente mínimo.** O servidor ligado pelo gancho recebe só PATH, HOME, idioma, `CLAUDE_CONFIG_DIR` e as
  variáveis `ADV_*` sem chave, token ou segredo (antes herdava o ambiente inteiro da sessão). Testes `organizar-casos` e
  `abrir-painel-web`.

## 0.36.0 — 2026-12-01

- **Painel web ao mencionar o ADV.** "adv", "ADV" ou `/adv` na mensagem liga o painel web em 127.0.0.1:3333, se preciso,
  e abre no navegador: na primeira menção da sessão; depois, só se o servidor caiu. Nunca ao ligar, nem nas sessões
  abertas pelo próprio painel web. Voltam `adv config --painel-web` e `--abrir-painel`.

## 0.35.0 — 2026-12-01

- **Sem início automático de painel.** O painel do Claude Code não abre (nem lê casos, agenda ou WhatsApp) ao iniciar a
  sessão; abre só com `/adv`, "ADV, …", um atalho `/adv:<método>` ou `/adv-painel`. Saíram o modo `/adv-painel sempre` e,
  no gancho `ao-ligar`, a partida e a abertura do painel web no navegador (com as opções `--painel-web` e
  `--abrir-painel` do `adv config`). A organização de `casos/` e o relatório do dia continuam.

## 0.34.0 — 2026-12-01

- **Equipe do escritório (`adv config --equipe "Dra. Ana, Pedro"`).** Cadastro único dos nomes da equipe, junto com a
  advogada que assina: o painel web oferece esses nomes na entrada, em "Responsável" e nos filtros, em vez de cada tela ter o
  seu. Até 30 nomes, 80 letras cada, sem repetir. `nenhuma` limpa. Teste `config-equipe`.

## 0.33.0 — 2026-12-01

- **`adv caso exigencias --caso <pasta> --para <etapa>`** (só lê): o que falta para o caso chegar à etapa, pelos arquivos que
  as etapas anteriores exigem (respeita etapas opcionais e puladas com motivo). O painel web usa para avisar antes de
  avançar, em vez de deixar o caso com erro na verificação.
- **`adv painel --lateral --escritorio <pasta>`** agora respeita a pasta pedida (antes lia sempre a da configuração), para o
  painel web mostrar os dados da pasta que a advogada escolheu.

## 0.32.0 — 2026-12-01

- **Pasta `00-entrada/` (área de despejo).** O `adv organizar` (e o gancho ao-ligar) cria a pasta com um LEIA-ME e a
  processa: pasta de cliente com o benefício no nome vira caso, caso do ADV inteiro vai para `casos/`, arquivo solto fica e
  entra em "a revisar". Arquivo solto em `casos/` agora vai para `00-entrada/` (antes `a-classificar/`).
- **`RESUMO.md` na raiz de cada caso ativo** (o mesmo do `adv caso resumo`), refeito só quando muda: a primeira coisa a
  abrir na pasta do caso.
- **Padrão de nome dos casos** (`AAAA-NNN-nome-sobrenome-beneficio`): as pastas fora do padrão são listadas, nunca
  renomeadas (o nome é o id do caso no WhatsApp, na agenda e no histórico).

## 0.31.0 — 2026-12-01

- **Ao ligar: painel web e pasta casos/ organizada.** Gancho `ao-ligar` (SessionStart, startup, só na pasta do escritório e
  nunca nas sessões que o próprio painel web abre): organiza `casos/` sem IA, passa ao Claude o que espera o Organizador
  documental e liga e abre o painel web (Next.js) em 127.0.0.1:3333 com a pasta do escritório, uma vez por dia. Opções
  novas no `adv config`: `--painel-web <pasta>`, `--abrir-painel sim|nao`, `--organizar-ao-ligar sim|nao`.
- **`adv organizar` (37 comandos).** Pasta de cliente vira caso (regra do SINCRONIZAR), arquivo solto vai para
  `00-recebidos` ou `00-entrada/`, pasta vazia sai, pasta sem benefício no nome fica para revisar; só move, nunca
  sobrescreve; `--seco` mostra o plano; relatório em `relatorios/`. Teste `organizar-casos`.

- **ZapSign (fase 4 da autonomia do atendimento).** Comando `adv assinatura` (`preparar`, `enviar --confirmar`, `status
  [--baixar]`): leva o pacote aprovado à assinatura, sandbox por padrão, sem duplicar, PDF assinado guardado no caso, link de
  assinatura nunca gravado. Serviço do WhatsApp: `POST /zapsign` (cabeçalho combinado) registra o `doc_signed` e põe
  `contrato_assinado` na fila. 36 comandos. Testado só com `fetch` simulado; o primeiro envio real é no sandbox, na conta `claude`.
- **Contratação ponta a ponta (fase 3 da autonomia do atendimento).** Ferramenta `registrar_dados_contrato` (só depois da
  proposta aprovada enviada; CPF com dígitos verificadores); campos novos do cliente (`rg`, `nacionalidade`, `estado_civil`,
  `profissao`, `endereco`); `contratado` na configuração do atendimento; `adv peca contratacao` gera o pacote (contrato,
  procurações, hipossuficiência, LGPD) com as [lacuna] de dado preenchidas, deixa as de decisão da advogada e grava o
  `PACOTE-<data>.md`; `--aprovar --por` registra a aprovação e só passa sem marcador e com a viabilidade "aceitar".
- **WhatsApp: voz da advogada (fase 2 da autonomia do atendimento).** `voz` opcional em `atendimento/config.json`
  (tratamento, estilo, expressões, o que ela nunca diz, exemplos anonimizados): entra nas instruções do atendente e `evitar`
  vira guarda de saída. Exemplo com CPF, telefone ou e-mail é recusado. Modelo em `whatsapp/config-exemplo.json`.
- **WhatsApp: documentos arquivados no caso (fase 1 da autonomia do atendimento).** O que a pessoa manda (com autorização) é
  reconhecido pelo texto (RG, CNH, CPF, certidões, comprovante de residência, CadÚnico, CTPS, PPP, LTCAT, contracheque,
  extrato de benefício, laudo, exame, receita, atestado), movido para a subpasta do tipo com o nome padrão e registrado no
  inventário; o checklist do benefício vai para `documentos_pendentes` e o atendente pede só o que falta. Conservador: só
  arquiva se o nome da ficha aparece no documento; ilegível, sem tipo ou de outra pessoa fica em `00-recebidos`. Cartas do
  INSS continuam contando o prazo. Teste novo em `atendimento.test.mjs`.
- Evals: os dois de gatilho (`entra-com-mencao`, `nao-entra-sem-mencao`) já rodaram; 5 casos de qualidade novos
  (`prazo-apelacao-recesso`, `prazo-jef-feriado`, `sem-julgado-inventado`, `recusa-documento-real`,
  `revisor-reprova-fato-sem-documento`), ainda não rodados.
- Teste `tabelas-e-contagens`: falha a partir de 01/01/2027 se `ANO_TABELAS` não for atualizado, e confere que as
  contagens do `INSTALAR.md` (agentes, métodos, referências, comandos) batem com o código.
- `INSTALAR.md`: 35 referências (eram 34). `package.json`: removido o script `test:rede`, que apontava para uma pasta
  que não existe.
- **Indicadores de eficácia e efetividade (fase 1 do foco em produtividade):** `adv producao` agora mostra, além da linha de
  produção, **prazos cumpridos** (no interno, no fatal, **perdidos** com meta 0, abertos e sem dupla conferência, com `n`) e
  o **desfecho dos casos** (taxa de êxito, por benefício, valor recuperado, "amostra pequena" abaixo de 10 casos). Sem dado,
  nada é estimado. `lib/escritorio/indicadores.mjs` (`medirPrazos`, `medirDesfechos`); os campos entram no `--json`.
- Comando novo `adv caso desfecho` (`--resultado concedido|procedente|acordo|parcial|indeferido|improcedente|desistencia|arquivado`,
  `--em`, `--valor`, `--nota`, `--por`); campo `desfecho` no `caso.json` e no modelo; `adv caso verificar` avisa de caso
  `encerrado` sem desfecho. Referências `producao` (seção Indicadores, com o limite "eficiência não corta a segurança") e `caso`.
- Testes: `indicadores` (8 casos, inclusive a coerência com a referência).
- **Painel (fase 2):** aba PRODUÇÃO ganha os blocos **EFICÁCIA · PRAZOS CUMPRIDOS** (perdidos em vermelho, meta 0; cada prazo
  perdido abre a ficha; entra na contagem da aba) e **EFETIVIDADE · DESFECHO DOS CASOS** (êxito com `n` e aviso de amostra
  pequena, por benefício, valor recuperado, encerrados sem desfecho). A aba HOJE ganha a caixa **FOCO AGORA** (até 3 itens, na
  ordem das seções; só texto, para não repetir botões). `blocoEficacia`, `blocoEfetividade` e `focoDoDia` em `hooks/montar.ts`;
  tipos e dica da aba atualizados; 3 testes novos do painel (56 no total). Eficiência (tempo parado por quem tem a bola, custo de
  IA) ficou para a fase 3.
- **Eficiência (fase 3):** `adv producao` e o painel mostram **onde os casos esperam**: dias-caso com a equipe, a advogada, o
  cliente e terceiros (INSS, Justiça), a partir da etapa em que cada caso estava, e os casos **esperando a advogada**. A
  política de quem tem a bola é do escritório: `adv config --bola documentos=equipe,contratacao=cliente` (`padrao` volta; metas
  e limites são preservados). Comando novo `adv caso agente --agente <nome> --modelo haiku|sonnet|opus [--etapa]` registra cada
  chamada de agente (campo `ia`, últimas 300); o `adv producao` conta por modelo, agente e etapa e mostra o % de opus. **Conta
  chamadas, não custo** (o ADV não vê tokens). O coordenador registra pela regra da referência `roteamento` (a porta ficou como
  estava: está no limite de 650 palavras). Painel: bloco EFICIÊNCIA · ONDE OS CASOS ESPERAM; um caso em mais de uma lista
  vira botão só uma vez. `lib/escritorio/indicadores.mjs` (`medirBola`, `medirIa`), `blocoEficiencia` em `montar.ts`;
  6 testes de unidade e 2 do painel (58 no total).

- **Painel: "Quem faz" por categoria profissional:** a escolha do agente, que tinha 5 grupos da porta, passa a ser por **6 áreas
  pela função** (Atendimento e contratação · Análise documental · Análise técnica do benefício · Jurídico · Controle de
  qualidade · Relacionamento e financeiro), dentro da própria caixa "Quem faz" (na HOJE e na ficha do caso). Fechada, a linha
  de baixo mostra a área, o cargo, o modelo e o que o escolhido faz. `AREAS_EQUIPE` e `FICHA_AGENTES` em `hooks/montar.ts`
  (`GRUPOS_AGENTES` agora vem das áreas); o teste `equipe` confere ficha x `roteamento.md` x `agents/*.md` e uma área por
  agente; 1 teste novo do painel e o do seletor ajustado (60 no total). Não há aba EQUIPE: foi descartada por pedido.
- **Painel maior:** o painel agora pede 100 colunas (ao lado da conversa) e 32 linhas (sobre o prompt) ao abrir; ajuste em
  CONFIGURAÇÕES › PAINEL (Largura, Altura) ou `/adv-painel largura <n>` e `/adv-painel altura <n>` (24 a 200; `padrao` volta). É um
  pedido: o Claude Code dá no máximo 45% das colunas e só encaixa o painel ao lado a partir de 110 colunas, em tela cheia.
  1 teste novo do painel (59 no total).

## 0.30.0 — 2026-11-28

**Painel: ficha do caso em subabas e o próximo passo:**

- Cabeçalho fixo com o nome do caso, as subabas e **▶ o próximo passo**, o mais urgente na ordem: CONFERIR PRAZO (prazo sem
  dupla conferência; abre PRAZOS E AGENDA), DECIDIR VIABILIDADE, ASSINAR E PROTOCOLAR, ORGANIZAR DOCUMENTOS (Organizador
  documental), PEDIR DOCUMENTOS AO CLIENTE (Relacionamento), REVISAR A PEÇA ou PRÓXIMO PASSO (`proximoPassoDoCaso` em
  `montar.ts`). Avisos da ação e o detalhe aberto (como a última revisão) ficam visíveis em qualquer subaba.
- Cinco subabas: **RESUMO** (agora, o direito em números, linha do tempo, ficha cadastral, pendências), **PRAZOS E AGENDA**
  (com o número de prazos abertos), **DOCUMENTOS** (o que tem e falta, pendentes, a organizar, portais; com o número do
  que pede atenção), **PEÇAS** (peças, revisão, contratos e as ações) e **PEDIR** (anotar, ditar, Quem faz). A subaba fica
  aberta ao voltar ao mesmo caso; outro caso abre no RESUMO. `SUBABAS_FICHA` e `BLOCOS_DA_SUBABA` em `montar.ts`.
- Dicas das subabas e do próximo passo; testes do painel percorrem as subabas.

**Painel: boas-vindas e configuração sugerida:**

- Falta algo essencial (escritório, OAB, quem assina, índices, pdftotext): a aba HOJE vira **BEM-VINDA AO ADV**, com o
  essencial e o recomendado em ordem e o botão que resolve cada item — **PREENCHER** (abre o campo em Configurações › ADV,
  já em edição), **BAIXAR AGORA** (índices), **GERAR O MODELO** (arquivo das chaves), **COMO CONFIGURAR** (APIs e
  Conexões, para WhatsApp e Google) ou **COPIAR O COMANDO** (programas, backup, agendamentos). Faltando só o recomendado,
  uma faixa no topo da HOJE com VER.
- Subaba nova **CONFIGURAÇÃO SUGERIDA** em Configurações: os três níveis, o que falta primeiro e o que está pronto.
- Vem do `adv configuracao --json`, lido ao abrir o painel e ao entrar em Configurações (uma vez; CONFERIR DE NOVO relê).
  `acaoDaConfiguracao` e `faltasDaConfiguracao` em `montar.ts`. Testes do painel.

**WhatsApp: a fila:**

- ESPERANDO UMA PESSOA em ordem de **urgente primeiro, depois a maior espera**; cada linha com **espera há 35 min / 2 h /
  3 d** (selo com o tempo), cor pelo tempo (âmbar a partir de 1 h, vermelho a partir de 4 h; urgente sempre vermelho)
  e os botões **ASSUMIR** (se ainda está com a assistente) e **RESOLVER** na própria linha, com quem fez. `haQuanto`,
  `ESPERA_ATENCAO_MIN` e `ESPERA_ALTA_MIN` em `montar.ts`.
- **`adv whatsapp resolver --contato`**: tira o contato da fila sem mudar quem conduz a conversa. Passo na fumaça.
- **Ficha do contato**: cabeçalho com nome, benefício, fase, quem conduz, **autorização LGPD** (autorizou, não autorizou,
  ainda não perguntada), **origem** (anúncio com o título, publicação, WhatsApp direto) e o caso, com **ABRIR O CASO** ou
  **CRIAR CASO** (`adv whatsapp caso --contato`: a mesma abertura do atendimento, com a pasta padrão e a origem) e
  **ORGANIZAR N ARQUIVO(S)** (Organizador documental) quando chegaram arquivos.
- **Conversa em formato de chat**: separador do dia, quem fala e a hora local, a pessoa à esquerda e a assistente ou a
  equipe à direita, 📎 nos arquivos; as 12 últimas e **▲ VER MAIS** (20 por vez). O que está na fila aparece em NA FILA.
- **Sugestão de resposta no painel**: `adv whatsapp sugestao --contato --texto` grava a resposta sugerida no estado do
  contato depois de passar pelas guardas da assistente (o que elas barram não é gravado; `--limpar` apaga). A ficha mostra
  SUGESTÃO DE RESPOSTA com **COPIAR**, **PEDIR OUTRA** e **APAGAR**, e avisa se a pessoa escreveu depois. O pedido
  "Sugerir resposta" manda a equipe gravar por esse comando. Nada é enviado.
- **Filtros e busca nas conversas**: TODAS, COM A EQUIPE, COM A ASSISTENTE, SEM CASO, DE ANÚNCIO e COM SUGESTÃO (com a
  contagem), mais a busca pelo nome sem acento (`FILTROS_WA`, `filtrarConversas`). A linha mostra "sem caso", "de
  anúncio" e "✎ sugestão pronta".

**Funções em lote:**

- **`adv lote <etapa|proxima|anotar|adiar|documentos|resumo> --casos <ids>`** (`lib/escritorio/lote.mjs`): a mesma ação em
  vários casos, com as mesmas funções da ação em um caso só; a falha de um não para os outros, e cada um tem o seu
  resultado. `adv agenda google enviar --casos` envia só os compromissos dos casos marcados.
- Painel, aba CASOS: **☐ SELECIONAR** (o clique na linha marca ☐/☑; [marcar todos] por grupo) e a barra de lote com
  **PEDIR À EQUIPE** (próximo passo, organizar documentos, pedir documentos, revisar as peças, pedido livre; um pedido só,
  pelo método `lote`, com as pastas e o agente da tarefa) e **AÇÕES DIRETAS** (mudar a etapa, próxima ação, anotar,
  adiar 7 dias, conferir documentos, gerar resumo — todas com **CONFIRMAR** antes, mostrando o que muda e em quais casos
  — e GOOGLE AGENDA, com a prévia só dos marcados). Depois, o resultado de cada caso (✔/✘). Testes `lote` e do painel;
  passo na fumaça.

**Painel: padrão de botões, cores e teclado:**

- Três tipos de botão: **principal** (cor de destaque), **secundário** (neutro) e **perigoso** (vermelho: DESCARTAR e
  CANCELAR do microfone, ✕ dos filtros salvos). Os links "[cancelar]" viraram o botão CANCELAR.
- Cores com um sentido só: a cor de destaque fica para a ação; as caixas que a usavam passam a ter borda discreta;
  vermelho = prazo ou risco, âmbar = atenção, verde = pronto.
- Teclado: **j** e **k** descem e sobem na lista da aba (Hoje, Casos na ordem dos grupos, Agenda, WhatsApp), o item marcado
  ganha ▶, e **o** abre. Os atalhos aparecem no rodapé (o motor só aceita letra ou dígito: Enter, / e Esc não dão).

## 0.29.0 — 2026-11-28

**Configuração sugerida:**

- **`adv configuracao`** (`lib/escritorio/configuracao.mjs`): o que falta para o ADV funcionar inteiro, por importância —
  essencial (escritório, OAB, quem assina, índices, pdftotext), recomendado (backup, agendamentos, tesseract, pastas do
  SINCRONIZAR), opcional (arquivo das chaves, WhatsApp, Google Agenda, voz) — com o comando ou o guia de cada item. Das
  chaves, só se estão preenchidas; nunca o valor.
- **O ADV avisa no chat**: o gancho do início do dia junta ao relatório o que falta de essencial e recomendado; numa
  instalação sem escritório, na pasta do plugin, mostra só a sugestão, uma vez por dia. O método `verificar` começa por ela.
- Correção: o gancho não reconhecia a pasta do escritório ou do plugin aberta por **link** (`~/projetos` →
  `/mnt/dados/projetos`) e ficava em silêncio; agora compara os caminhos reais. Importar o gancho não o executa mais
  (testável).

**SINCRONIZAR:**

- **`adv sincronizar`** (`lib/escritorio/sincronizar.mjs`): procura casos fora do escritório **só nas pastas escolhidas**
  (`adv config --busca-casos`, ou Configurações › ADV no painel), até 4 níveis, pulando ocultas, segredos, backups, chaves,
  `.git` e `node_modules`. Acha casos do ADV (`caso.json`) e pastas de cliente montadas à mão (nome + benefício no nome
  da pasta, com documentos). **`adv sincronizar importar --pasta`** traz um por vez: o caso do ADV vai inteiro para
  `casos/`; a pasta de cliente vira caso novo com a pasta padrão e os arquivos em `documentos/00-recebidos/`; move,
  nada é apagado, e a origem fica anotada.
- Painel: **⟳ SINCRONIZAR** na aba CASOS, com ENCONTRADOS FORA DO ESCRITÓRIO e **IMPORTAR** em cada achado.

**Aba CASOS por quem age:**

- Grupos **PRECISA DE VOCÊ** (viabilidade sem decisão, protocolo, prazo sem conferência ou em até 3 dias), **EQUIPE
  TRABALHANDO**, **ESPERANDO TERCEIROS** (acompanhamento, pagamento, documentos pendentes do cliente) e **CONCLUÍDOS**
  (recolhido). `grupoDoCaso` e `GRUPOS_CASOS` em `painel/hooks/montar.ts`.
- **Filtros editáveis**: as partes **somam** (COM PRAZO, MEUS pelo nome do painel, um botão por benefício, seletor de
  etapa) com a busca por texto; **+ SALVAR FILTRO** guarda a combinação num botão **★ nome** (nome sugerido; guardado
  entre sessões), o **✕** tira; Configurações › Painel › **Filtros da aba Casos** escolhe quais fixos aparecem e a ordem
  (`prazo, meus, beneficios, etapa`; "nenhum" esconde). `aplicarFiltro`, `filtrosVisiveis` e `nomeDoFiltro` em `montar.ts`.
- Testes `configuracao`, `sincronizar` e os do painel.

## 0.28.1 — 2026-11-27

- **Tutorial do Google Agenda** na referência nova `google-agenda`: agenda ADV teste, projeto e Calendar API, tela de
  consentimento com o app **publicado em produção** (em "Teste" o refresh token cai em 7 dias), cliente OAuth com o
  redirecionamento do Playground, refresh token pelo OAuth Playground, permissão 600, teste no escritório de teste
  (gerado pelo plugin) e na ADV teste, como desfazer e os erros comuns (`redirect_uri_mismatch`, `invalid_grant`, 403).
- Painel: o ▸ como configurar do Google Agenda segue esses passos e abre o guia completo. O método `agenda`, a referência
  `apis` e o modelo do arquivo das chaves apontam o tutorial.

## 0.28.0 — 2026-11-27

**Pendências fechadas nesta conta:**

- **Pré-conferência da revisão** (`adv revisao preconferir`, `lib/escritorio/preconferencia.mjs`): antes do Revisor, a parte
  mecânica por critério da rubrica — `verificar` (conformidade), peça anterior ao último cálculo (calculo), cada link da
  pesquisa aberto: abriu, não existe (404/410) ou não abriu (403, tempo esgotado) (citacoes), prazo vencido, interno
  passado e sem conferência (prazos), etapas puladas (fatos). `adv/pre-revisao.md`; o Revisor lê primeiro e abre os que
  não abriram. Teste `preconferencia`.
- **Tribunais pelo navegador** (método `consultar-portais`, referência `portais`): PJe (Justiça Federal e Estadual), eproc
  e e-SAJ, só leitura dos autos, login da pessoa; **nunca abre expediente ou intimação pendente** (pode registrar a ciência
  e começar o prazo: intimação é pelo DJEN). Endereços do TRF4 (eproc) e do TJSP (e-SAJ); os demais confirmados no primeiro
  uso e anotados na tabela da referência. Painel: **BUSCAR NOS AUTOS** por processo judicial do caso.
- **Dados abertos**: `adv precedentes` (temas do STJ: o `Temas.csv` mais recente do portal, cache de 24 h, link oficial do
  tema; candidatos que o Pesquisador confere) e `adv municipio --cep` (ViaCEP e IBGE; `--caso --gravar` preenche a cidade).
  Leitor de CSV sem dependência (`lib/nucleo/csv.mjs`). Referência `apis` e catálogo (✅). O Pesquisador começa pelo
  `adv precedentes`. Testes `abertos`. O INSS Dados Abertos fica para depois: arquivos mensais grandes, úteis para
  estatística do escritório, não para o caso.
- **Origem do contato**: o webhook lê o `referral` da Meta (anúncio ou publicação "clique para o WhatsApp"); o atendimento
  guarda a origem no contato e no caso (`cliente.origem` = `anuncio`, `origem_contato` com o anúncio). `adv producao origens`:
  contatos, casos, contratos e protocolos por origem e anúncio, só contagens. Teste `origens`.
- **Arquivo das chaves** agora `adv.env` (`~/segredos/adv.env` ou `<escritório>/chaves/adv.env`); o `adv-whatsapp.env` antigo
  continua achado se for o único.
- **Licença**: `LICENSE` (todos os direitos reservados), `license` no `plugin.json` e no `package.json`. Sem linha de
  marketplace: o plugin não será publicado por ora.
- Pacotes 0.25.0 a 0.26.0 saíram de `entrega/` (cópia em `/mnt/dados/backups/`).
- Fumaça com rede: DJEN e Banco Central responderam; o DataJud ficou sem resposta (sobrecarga do CNJ, já registrada no
  catálogo), e o ADV avisa com mensagem clara.

## 0.27.0 — 2026-11-27

**Resumo do caso:**

- **`adv caso resumo --caso <pasta> [--gravar]`** (`lib/escritorio/resumo.mjs`): o caso em uma página, gerado na hora a partir
  do que ele guarda, sempre na mesma ordem: Agora (etapa, próxima ação, vencida, decisão que espera a advogada) · Prazos e
  compromissos (30 dias; prazo não conferido marcado) · O direito em números (os `.json` do `adv` lidos em uma linha cada,
  com o comando de origem: planejar, bpc, rural, maternidade, atrasados, viabilidade) · Documentos (inventário, o que
  falta, vencidos, ilegíveis) · Linha do tempo (10 últimas) · Onde está cada coisa. `--gravar` em `adv/resumo.md`
  ("não edite: refaça").
- Painel: a ficha do caso abre pelo resumo (AGORA, prazos e agenda, O DIREITO EM NÚMEROS, DOCUMENTOS, linha do tempo,
  ficha cadastral). A porta retoma o caso pelo resumo. Teste `resumo` e o do painel.

**Meu INSS pelo navegador (só leitura; o login é da pessoa):**

- Método novo **`consultar-portais`** (atalho `/adv:consultar-portais`): com o Claude in Chrome, abre o Meu INSS, **para em
  toda tela de login, código, captcha ou escolha de conta** para a advogada entrar ("Acessar como Procurador", por
  procuração eletrônica), confere o segurado, baixa o CNIS (Relações Previdenciárias e Remunerações), pedidos, exigências,
  cartas e o processo, move os arquivos de Downloads para `documentos/00-recebidos/` e anota no caso. Exigência aberta vira
  prazo provisório. Nunca clica em Novo Pedido, Cumprir Exigência, Agendar, Atualizar cadastro, Enviar ou Assinar.
- Referência nova **`portais`**: quem acessa e como (procuração eletrônica desde o fim de 2025: consulta, sem protocolar
  nem alterar cadastro; fontes da OAB e do gov.br, conferidas em 27/11/2026), onde fica cada coisa, o que nunca clicar.
  PJe, eproc e e-SAJ entram depois, um de cada vez.
- Painel, ficha do caso: **BUSCAR NO MEU INSS**. Regra registrada no `CLAUDE.md`; referências `apis` e catálogo apontam o
  método. Só na conta `claude`.

## 0.26.0 — 2026-11-27

**Organizador documental (agente novo, o 15º):**

- **`adv:organizador-documental`** (Sonnet, esforço médio): abre cada arquivo recebido e diz o tipo, o titular (requerente,
  parentesco ou instituidor), a data do documento, se está legível e um detalhe curto, em `adv/classificacao-documentos.json`.
  Nunca põe CPF, número ou diagnóstico no nome. Entra na porta, no roteamento (frente Documentos) e no Quem faz do painel.
- **`adv documentos listar|organizar|conferir`** (`lib/escritorio/documentos.mjs`): subpastas por tipo (`00-recebidos` …
  `07-contrato-e-procuracao`, `99-a-conferir`), nome padrão `AAAA-MM-DD_tipo_titular_detalhe.ext`, inventário
  `adv/documentos.json` com o nome original (move, nada é apagado), duplicados por SHA-256 em `99-a-conferir/duplicados/`,
  saúde em `05-saude` marcada sensível; `conferir` cruza o checklist do benefício, a validade (residência 90 dias e laudo 180,
  política do escritório; CadÚnico 24 meses, Decreto 6.214/07) e os ilegíveis, e `--gravar` atualiza as pendências do caso
  sem apagar as escritas pela equipe. Referência nova `documentos` (fonte única; teste `documentos`).
- **Pasta padrão do caso**: `<ano>-<nº>-<nome>-<benefício>[-<detalhe>]` (ex.: `2026-001-joana-silva-bpc-deficiencia`), em
  `adv caso novo --nome "…" [--detalhe …]` e nos casos que o WhatsApp abre. Casos antigos não mudam (o id é a pasta).
- O WhatsApp grava em `documentos/00-recebidos/` (a antiga `recebidos/` continua reconhecida).

**Painel: escolher quem faz:**

- **Quem faz** numa linha (o escolhido ▾ e o que ele faz); ao abrir, os agentes por grupo (Entrada, Documentos e análise,
  Decisão e peça, Qualidade, Depois), um botão cada; um clique escolhe e fecha. Na ficha do caso, **✦ o sugerido para a
  etapa** (`AGENTE_DA_ETAPA`). Ficha com **DOCUMENTOS A ORGANIZAR (n)** e ORGANIZAR DOCUMENTOS.

## 0.25.2 — 2026-11-27

**Google Agenda:**

- **`adv agenda google testar|listar|enviar [--confirmar]`** (`lib/fontes/google.mjs`, API Calendar v3 com OAuth pelo
  refresh token): leva à agenda da equipe as perícias, avaliações, audiências e consultas do escritório, de hoje até 90
  dias. Sem `--confirmar`, só o plano (criar, atualizar, igual); com ele, cria ou atualiza, procurando antes pela chave do
  compromisso para não duplicar. Título com o tipo e o apelido (a descrição do compromisso não vai: nada de saúde, CPF ou
  nome completo), evento privado, nunca apaga. O id do evento fica no compromisso (`google_evento`).
- Credenciais `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` e `GOOGLE_AGENDA_ID` no arquivo das chaves
  (agora em "opcional"), lidas pelo `lerVariaveis` e nunca impressas.
- Painel: Google Agenda em CONFIGURAÇÕES › APIS E CONEXÕES (conexão testada, ▸ como configurar com o OAuth Playground); na
  aba AGENDA, **GOOGLE AGENDA: VER O QUE ENVIAR** (prévia) e **CONFIRMAR ENVIO**.
- Exceção registrada no `CLAUDE.md` (como a do WhatsApp); seção Google em `referencias/apis.md`; catálogo com ✅; método
  `agenda` (passo 6). Teste `google` (Google simulado) e os do painel.

**Ditado:**

- **Microfone ligado e desligado** no lugar dos 20 s fixos: 🎙 ATIVAR MICROFONE liga (`adv ditar --iniciar`, o arecord em
  segundo plano numa pasta só do usuário, permissão 700); ■ DESATIVAR E TRANSCREVER desliga com SIGINT (fecha o .wav) e
  transcreve neste computador (`adv ditar --parar`); CANCELAR desliga sem transcrever (`adv ditar --cancelar`). Se ninguém
  desligar, para sozinho em 5 min (`SEGUNDOS_MICROFONE`). O áudio é apagado sempre. `--segundos` fixos continuam na linha
  de comando. Testes `ditado` (microfone simulado) e do painel.

**Formato das respostas:**

- Porta `/adv` (Como o ADV trabalha): **Resposta à advogada**: primeira linha com a resposta (número, data, veredito); 3 ou
  mais itens com os mesmos campos, em tabela; raciocínio e risco em frases curtas; ao cliente e em peça, nunca tabela.
- Protocolo dos agentes: regra 8 (tabela antes de parágrafo, salvo peça e texto ao cliente) e regra 10 (na resposta ao
  coordenador, itens de mesmos campos em tabela). Porta e protocolo seguem dentro dos limites do teste `coerencia`.

**Painel:**

- Botões de 1 linha, com fundo preenchido (cores do tema: `subtle`; `claude` no botão principal e na aba aberta), do
  tamanho do rótulo, alinhados ao centro com o texto ao lado e com o rótulo em negrito sob o ponteiro. Vale para os botões
  de ação, as abas do topo e as subabas de CONFIGURAÇÕES; linhas de lista, chips e links seguem como eram.
- CONFIGURAÇÕES › APIS E CONEXÕES: caixa **ONDE FICAM AS CHAVES** (link para o arquivo de ambiente do serviço do WhatsApp,
  padrão `~/segredos/adv-whatsapp.env`, com `~` = pasta pessoal; COPIAR O CAMINHO; COPIAR O MODELO, só com os nomes das variáveis) e **▸ como configurar**
  em cada item: se precisa de chave, passo a passo, variáveis e links oficiais (CNJ, Meta, Console da Anthropic, LEIA-ME
  do serviço). O painel nunca lê nem grava o arquivo. Campo novo PAINEL › Arquivo das chaves. Guias em
  `painel/hooks/conexoes.ts` (`GUIAS`, `modeloDoArquivo`).
- **Instalação local na subaba APIS E CONEXÕES** (`adv doutor --local`, `lib/escritorio/instalacao.mjs`): voz (arecord,
  whisper-cli, modelo do whisper, multilíngue), leitura de documentos (pdftotext; tesseract com português), backup (destino
  configurado, existente, gravável, último há menos de 36 h) e automações (timers do systemd do usuário, ou cron). Falta
  opcional é "!"; só o que quebra o uso é "✘" (sem pdftotext, destino de backup inexistente ou sem permissão). Cada item
  com ▸ como configurar e, no agendamento e no serviço, link para o LEIA-ME. O `adv doutor` também mostra esses itens.
  Teste `instalacao` (máquina simulada) e o do painel.
- **APIS DISPONÍVEIS no painel** (CONFIGURAÇÕES › APIS E CONEXÕES): todas as APIs que o escritório pode conectar, por
  grupo (em uso pelo ADV, opcionais, no catálogo ainda não integradas, sem chave, sem variável), fechados com a contagem;
  aberto, cada API mostra as variáveis, onde conseguir e o link. Vem do `adv chaves --apis` (a mesma lista do arquivo das
  chaves). O painel não lê o arquivo: mostra o que existe, não o que foi preenchido.
- **O arquivo das chaves traz todas as APIs que o escritório pode conectar** (`APIS_DO_ARQUIVO` em
  `lib/atendimento/chaves.mjs`): em uso (escritório, WhatsApp da Meta, API do Claude, serviço), opcionais (DataJud,
  modelo do whisper) e as do catálogo ainda não integradas (Portal da Transparência, dados.gov.br, Google Agenda, ZapSign,
  Clicksign, Escavador, Judit, INLABS, CID-11 da OMS, SERPRO, Correios), cada uma com a situação e onde conseguir; as sem
  chave e as sem variável ficam listadas em comentário. `adv chaves --modelo` imprime; o COPIAR O MODELO do painel usa ele
  (fonte única). O teste `chaves` confere o modelo contra `referencias/catalogo-de-apis.md`.
- **Arquivo das chaves:** procurado no caminho escolhido no painel ou em `~/segredos/adv-whatsapp.env`; se não existir, o
  ADV gera o modelo em `<escritório>/chaves/adv-whatsapp.env` (só os nomes das variáveis, sem valores, permissão 600, pasta
  700, nunca sobrescreve) ao testar as conexões. Comando novo `adv chaves [--gerar]` (`lib/atendimento/chaves.mjs`); o
  conteúdo nunca é lido. `adv backup` deixa a pasta `chaves/` de fora. Teste `chaves` (procura, geração, backup e modelo
  do painel igual ao da lib) e passo na fumaça.

## 0.25.1 — 2026-11-27

**Painel:**

- Aba PRODUÇÃO: caixa **QUEM GEROU AS CORREÇÕES** (barra por agente, correções, reprovações e os critérios que mais
  se repetem) e o botão ENTENDER AS CORREÇÕES, que pede à equipe a leitura das correções do agente com mais retrabalho
  (só leitura). Nomes dos critérios em `NOMES_CRITERIO` (`painel/hooks/montar.ts`), conferidos pelo teste `nomes`.

## 0.25.0 — 2026-11-27

**Voz:**

- **🎙 DITAR no painel** (aba HOJE e ficha do caso): grava 20 s e transcreve **neste computador** (`adv ditar`:
  arecord + whisper.cpp, português); o áudio é apagado na hora. O texto aparece para a advogada decidir: ANOTAR NO
  CASO (marca "(ditado)"), ENVIAR COMO PEDIDO (à equipe ou ao especialista de Quem faz) ou DESCARTAR.
- **`adv ditar`** na linha de comando (`--caso <pasta> --anotar`, `--arquivo`, `--segundos`); modelo em
  `adv config --ditado-modelo` (padrão: o `ggml-base.bin` do whisper.cpp; nunca um `.en`).
- **"ADV" ditado:** o painel transforma "a d v", "A.D.V.", "adevê", "a de vê" no começo da mensagem em "ADV," (o `/voice`
  do Claude Code passa a abrir a equipe e o painel como o texto digitado).
- **Ouvir as urgências** (Configurações › Painel, desligado por padrão): a voz do sistema diz quantas urgências há e
  quantas pessoas esperam no WhatsApp, ao abrir o painel e quando entra urgência nova. Sem nomes.
- README: "Comando por voz" (como ligar o `/voice tap` em português). Testes `ditado` e do painel.

**Retrabalho por agente:**

- Cada correção de uma revisão REPROVADA começa com `[agente · critério]` (ex.: `[redator · citacoes]`); a rubrica
  ganhou a coluna "Marca" (`conformidade`, `fatos`, `calculo`, `citacoes`, `estrategia`, `prazos`, `clareza`, `etica`).
- Na volta da revisão, `adv caso etapa` guarda as marcas no histórico do caso (o `revisao.md` é reescrito na revisão
  seguinte; a contagem não se perde).
- `adv producao` (e o JSON do painel e do `adv dia`): tabela "Quem gerou a correção" (correções, reprovações e critérios por
  agente), total por critério e reprovações antigas "sem registro".
- `adv verificar` avisa correção sem marca válida. Listas `AGENTES_REVISADOS`/`CRITERIOS_REVISAO` (`lib/escritorio/caso.mjs`
  = `referencias/revisao.md`), teste `producao`.

**Limpeza:**

- A pasta `exemplos/` saiu: o plugin não guarda mais casos gravados. O escritório de teste (Joana, Dirce, Antônio, Lia
  e a config do atendimento, todos fictícios) é gerado por `testes/dados/escritorio-de-teste.mjs` numa pasta temporária
  e apagado no fim; Sebastião e Rosa, que nenhum teste usava, saíram. Fumaça, teste `pecas` e avaliação do WhatsApp
  usam o gerador (a fumaça cria o caso na etapa de protocolo que o `adv dia` confere); `COMECE-AQUI.md`, `INSTALAR.md`
  e o método `verificar` ensinam a gerar o escritório para testar.
  Os modelos de peças, documentos e mensagens (`modelos/`, `whatsapp/modelos-meta/`) continuam.
- Exemplos e testes só com dados fictícios: nome do escritório, advogada, cidade e OAB trocados por "Escritório Exemplo
  (fictício)", "Cidade Exemplo/UF" e OABs de teste (gerador, `whatsapp/config-exemplo.json`, testes do atendimento e do painel).

## 0.24.0 — 2026-11-27

**A advogada escolhe quem faz** (painel no terminal):

- **Quem faz** no pedido livre da aba HOJE e no novo **PEDIR SOBRE ESTE CASO** da ficha: a equipe (o ADV escolhe o
  especialista) ou um dos 14 agentes, pelo nome e com o que cada um faz. O pedido vai à sessão já nomeando o agente
  (`adv:<nome>`) e, na ficha, com a pasta do caso; a escolha fica guardada entre sessões.
- A porta `/adv` respeita a escolha: pedido que nomeia o agente chama esse agente.
- Lista `AGENTES` em `painel/hooks/montar.ts`; o teste `nomes` confere que ela acompanha a pasta `agents/`.

## 0.23.0 — 2026-11-27

**Painel no terminal:**

- **Aba PRODUÇÃO:** a linha de produção no próprio painel — gargalo, vazão, retrabalho na revisão, cada etapa com a
  fila contra o limite (barra), meta e tempo médio, e os casos acima da meta (clique abre a ficha). PEDIR O LOTE manda à
  equipe o lote da etapa do gargalo. O número na aba é o de casos acima da meta. `adv painel --lateral` volta a trazer a
  linha de produção.
- **APIS E CONEXÕES dentro de CONFIGURAÇÕES** (subaba); o ✘ de falha passa para o nome de CONFIGURAÇÕES. Abas: 1 Hoje ·
  2 Casos · 3 Agenda · 4 WhatsApp · 5 Produção · 6 Configurações.
- Nome completo das etapas (`NOMES_ETAPA`) para tabelas; o teste `nomes` também o confere.

**Limpeza geral:**

- Código sem uso removido (`deDias360`, import sobrando, átomo `escolhido` e um import do painel).
- Documentação com os números de hoje (21 métodos, 31 referências, 19 modelos de peça, 26 comandos);
  `docs/ecossistema.md` marcado como documento histórico (estado da 0.3.0).
- Pacotes antigos de `entrega/` e arquivos temporários da sessão fora do projeto (pacotes nos backups).

## 0.22.1 — 2026-11-27

**Painel web removido** (pedido do escritório). Saem `adv web`, a página `ferramentas/web/`, o servidor
`lib/escritorio/web.mjs`, o serviço `adv-web` e o teste `web`; `instalar.sh --remover` ainda desliga o serviço de quem
instalou a 0.21 ou a 0.22. Continuam: o painel lateral (`/adv`, `/adv-painel`), a linha de produção (`adv producao`,
método `lote`, seção no relatório do dia) e o teste `nomes`, agora só para o painel lateral. Os itens 0.21.0 e 0.22.0
abaixo sobre o painel web ficam como histórico.

## 0.22.0 — 2026-11-27

**Linha de produção medida** (`adv producao`, referência `producao`, método `lote`):

- **Medição:** casos em cada etapa, há quanto tempo cada um está nela, tempo médio de cada etapa e vazão (protocolos
  por semana), calculados do histórico de etapas que cada caso já guarda. Só leitura.
- **Limite por etapa (trabalho em andamento):** fila acima do limite vira alerta (relatório do dia, aba Produção).
- **Meta por etapa:** dias máximos em cada etapa; casos acima da meta listados com responsável. Etapas que esperam
  terceiros (acompanhamento, pagamento) não têm meta.
- **Retrabalho:** taxa de peças que voltam da revisão para etapa anterior (REPROVADA).
- **Gargalo:** a etapa que mais segura casos, com a sugestão do lote.
- Metas e limites são **política do escritório**, com padrões para escritório pequeno: `adv config --meta
  redacao=4 --limite revisao=3` (`sem`, `padrao`). Fonte única com a referência `producao` (teste `producao`).
- **Produção em lote** (método e atalho `/adv:lote`, "ADV, lote de <etapa>"): uma etapa, vários casos numa rodada (até
  8), prazo curto primeiro, agrupado por benefício, agente da etapa por grupo, revisor um caso por vez. `adv producao
  --etapa <etapa>` dá a fila do mais antigo. Rodada semanal sugerida.
- Relatório do dia ganha a seção **Linha de produção** (30 dias); rotina do escritório olha o gargalo e propõe o lote;
  painel web ganha a aba **Produção** (gargalo, vazão, retrabalho, etapas com barra contra o limite, casos acima da meta).

## 0.21.0 — 2026-11-27

**Painel no navegador (`adv web`):**

- `adv web [--porta 4677] [--abrir]`: o painel do escritório numa página do navegador, mais amigável para a advogada.
  Abas **Hoje** (urgente, compromissos, sua decisão, WhatsApp esperando, avisos automáticos, ações atrasadas, avisar o
  cliente, próximos 7 dias), **Casos** (busca, o mais urgente primeiro), **Agenda** (dia a dia) e **WhatsApp**
  (conversas e leitura). A **ficha do caso** abre ao lado: prazos (conferir, cumprido com protocolo, lançar prazo),
  documentos pendentes (chegou), agenda, anotar e linha do tempo. Tema claro e escuro, relê sozinha a cada minuto.
- **Segurança (LGPD):** só 127.0.0.1; chave aleatória da sessão na URL e no cabeçalho das chamadas (outro site aberto no
  navegador não lê nada); Host conferido (DNS rebinding); cabeçalhos CSP, no-store e anti-iframe; ações numa lista
  fechada que vira comando do `adv` sem shell, caso só dentro de `<escritorio>/casos`. Nada protocola, peticiona ou
  envia mensagem; quem fez vai no registro (campo "Você").
- **Abre por favorito:** chave fixa do painel em `~/.config/adv/web-chave` (0600, só o usuário lê); `adv web
  --endereco` mostra o endereço para salvar, `--nova-chave` troca. O serviço `adv-web` (systemd do usuário, instalado
  por `ferramentas/agendamento/instalar.sh`) deixa o painel sempre no ar: a advogada só abre o favorito.
- **Leitura no próprio servidor:** a página lê os dados sem abrir outro processo do `adv` (de ~120 ms para ~8 ms).
- Sem dependências (node:http); página em `ferramentas/web/painel.html`, servidor em `lib/escritorio/web.mjs`.
- Testes `web` (chave fixa, host, ações, caminhos, gravação real num escritório fictício, leitura no processo) e
  **`nomes`**: toda etapa, benefício, compromisso, fase e motivo do WhatsApp da calculadora tem nome no painel lateral e
  no web (achou e corrigiu as fases do WhatsApp no painel web).

## 0.20.0 — 2026-11-27

**Otimizações medidas:**

- **`adv referencia <nome> [--secao "<título>"]`:** devolve só uma seção de uma referência (ou o sumário). Triagem e
  estrategista liam o `roteamento` inteiro (1.383 palavras) para consultar "Trilhas" (163); agora leem só a seção, e
  os métodos `caso-completo` e `rotina-do-escritorio` também. O teste `coerencia` confere que toda seção citada existe.
- **Painel lateral sem leitura à toa:** não relê quando está fechado ou fora da tela (terminal estreito, outra aba);
  depois de 30 min sem conversa, relê a cada 10 min em vez de 2. Ao voltar a conversar, relê na hora.
- Medido e deixado como está: movimentos do DataJud já são consultados 1 vez por dia; ler 210 casos no painel leva
  0,3 s (cache por data de arquivo não compensa o risco de dado velho).

## 0.19.1 — 2026-11-27

**Menos contexto a cada chamada:**

- **Porta `/adv` 29% menor** (853 → 606 palavras), carregada toda vez que o ADV é chamado: comandos e agentes em
  texto corrido e uma linha curta por método, sem perder nenhum. O teste `coerencia` limita a porta a 650 palavras.
- **Relatório do dia resumido no contexto:** o gancho de início põe só a parte urgente (urgências, compromissos,
  decisões, WhatsApp, avisos e intimações); próximos dias e pendências ficam no arquivo do relatório, lido se a
  advogada pedir.

## 0.19.0 — 2026-11-27

**Um pacote só: o painel vem dentro do plugin ADV.**

- O painel (antes o plugin separado `adv-painel`) agora é parte do plugin `adv`: instalar o pacote traz a equipe, a
  calculadora, o servidor MCP, as automações e o painel de uma vez. O `hooks/hooks.json` carrega o módulo do painel e o
  `plugin.json` declara os tipos. Sai do marketplace a entrada `adv-painel`.
- **Abre em qualquer diretório:** `/adv` e `/adv-painel` abrem o painel em qualquer pasta. Sozinho, ao iniciar a
  sessão, só na pasta do escritório ou do plugin (`/adv-painel sempre`: em toda sessão). Opcional, **modo restrito**
  (`/adv-painel restrito`; `livre` desfaz): fora do escritório o painel não abre nem lê casos, agenda ou WhatsApp.
- **`/adv` abre o painel lateral:** chamar a porta (`/adv`, ou "ADV, …") ou um atalho `/adv:<método>` abre o painel ao
  lado e atualiza, sem atrasar a equipe. O protocolo dos agentes não abre nada. Abre no
  próprio envio da mensagem (pedido da pessoa), então aparece em qualquer largura de terminal; aberto por conta própria
  o Claude Code só mostra painéis a partir de 144 colunas, e o ADV avisa como abrir.
- O painel acha a calculadora na própria raiz do plugin (sem `local.json` nem `/adv-painel raiz`).
- **Relatório do dia só na sessão do escritório:** o gancho de início (`ferramentas/ganchos/inicio-do-dia.mjs`) só roda
  quando a sessão está na pasta do escritório (ou numa subpasta) ou na do plugin. Antes rodava em qualquer sessão da
  conta: consultava o DJEN e punha o relatório, com nomes de clientes, no contexto de sessões de sites ou vídeos.
- **"Hoje" na data local, não em UTC:** depois das 21h em Brasília, `toISOString()` já dava o dia seguinte (relatório
  do dia gravado com a data de amanhã, e o da manhã não saía; prazo conferido e cumprido, peças, intimações, cálculos
  "até hoje" e a nota do atendimento com a data errada). Nova `hojeLocal()` em `lib/nucleo/datas.mjs`, usada em todo o
  código; o teste `data-local` impede a volta do cálculo em UTC.
- **Painel mais leve:** `adv painel --lateral --json` entrega numa chamada só o relatório do dia (sem rede), o painel de
  14 dias, os contatos e a fila do WhatsApp. O painel lateral fazia 5 chamadas a cada atualização; agora faz 1 (com
  volta ao modo antigo se a calculadora apontada for de versão anterior).
- Testes do painel: 36 (oito novos: diretórios, modo restrito, abertura pelo `/adv` e leitura única)., rodados com `claude plugin test .` na raiz.
- Quem já tinha o `adv-painel` instalado: desinstale-o (`claude plugin uninstall adv-painel@adv-local`) antes de
  atualizar o `adv`, para o painel não carregar duas vezes. Nome, fundo e conexões gravados pelo painel antigo ficam com
  ele: refaça `/adv-painel nome <seu nome>`.

## 0.18.0 — 2026-11-27

**Equipe organizada para produção** (referência `roteamento`):

- **Três camadas:** automático (vigia, lembretes, backup, atendimento do WhatsApp), equipe (agentes) e advogado
  (portões). O que a máquina já faz não vai para agente.
- **Frentes da equipe:** entrada, decisão, contrato, prova, números, peça, controle e cliente, cada uma com a entrega e
  de onde começa.
- **Trilhas:** rápida (administrativo simples: decisão numa chamada só — tarefa `viabilidade-e-estrategia`, portões 1 e
  2 juntos —, pesquisa pulada com motivo, cálculo só em aposentadoria, revisão sempre) e completa.
- **Ondas de paralelo A a G:** contrato e análise documental juntos (se o advogado autorizar), calculista e
  financeiro, pesquisador com financeiro e relacionamento; revisor sempre sozinho.
- **Quem atende cada aviso automático:** intimação, sentença, trânsito, agenda A CONFIRMAR, APOSENTAR, decadência,
  cessação, BPC, backup.
- **Agentes sem retrabalho:** atendimento e triagem partem da pré-consulta do WhatsApp; triagem sugere a trilha; analista
  parte do `cnis-rascunho.json`; relacionamento não duplica os avisos automáticos; estrategista ganha a tarefa da trilha
  rápida e a atualização por aviso; calculista e financeiro entram pelos avisos APOSENTAR, trânsito e RPV.
- Métodos `caso-completo` (trilha e ondas) e `rotina-do-escritorio` (distribuição dos avisos) atualizados.

## 0.17.0 — 2026-11-27

**Vigia de direitos** (`adv vigia direitos`, timer `adv-vigia-direitos` em dias úteis às 7h10; regras e fontes em
`referencias/vigia.md`, conferidas no Planalto em 27/11/2026):

- **Aposentadoria que chega:** primeira regra cumprida no `adv/calculo.json` (cenário reconhecido, nota do pretendido),
  aviso 30 dias antes e no dia, só antes do protocolo — para reabrir o caso e pedir na melhor data.
- **Decadência** (Lei 8.213, art. 103, caput): 10 anos do dia 1º do mês seguinte ao da 1ª prestação; do indeferimento
  só por cautela (ADI 6096). Conservador: vence na véspera. Avisos 180, 90, 30 dias e no dia.
- **Prescrição** (art. 103, parágrafo único): DIB + 5 anos enquanto não há processo judicial.
- **Cessação do auxílio por incapacidade** (art. 60, §§ 8º e 9º; Decreto 3.048, art. 78): pedir prorrogação antes da
  DCB; sem DCB, estimada em 120 dias da concessão. (Não há regra de "15 dias antes": corrigido na conferência.)
- **BPC:** revisão a cada 2 anos (Lei 8.742, art. 21; dispensa registrável) e CadÚnico atualizado há no máximo 24
  meses (Decreto 6.214, art. 12, § 2º, redação de 2025); BPC sem a data do CadÚnico recebe aviso para registrar.
- **Procuração com mais de 12 meses:** política do escritório (o limite do art. 109 vale só para quem recebe o benefício).
- `adv caso beneficio` (`nb`, `especie`, `der`, `dib`, `primeira_prestacao`, `indeferido_em`, `dcb`,
  `cadunico_atualizado_em`, `dispensa_revisao`) e `adv caso contrato --procuracao_em`.
- Pendente de conferência: Lei 15.371/2026 (anotada na página da Lei 8.213).
- `referencias/caso.md`: diagrama das pastas atualizado (atendimento/, vigia/, relatorios/, documentos/recebidos/,
  pre-consulta.md, movimentos.json, atrasados.json, rural.json e o que fica fora do escritório).
- **Painel 0.15.0:** avisos de direito com selo próprio e pedido à equipe; datas do benefício e da procuração na ficha;
  espaço fixo depois do selo nas listas.

## 0.16.0 — 2026-11-27

- **Backup do escritório:** `adv backup` grava `adv-backup-AAAA-MM-DD.tar.gz` com `.sha256` no destino de
  `adv config --backup`, confere (abre e tem todos os arquivos da origem), mantém os 14 mais novos; `listar`,
  `verificar`. Recusa destino dentro do escritório. Falha vira alerta urgente e notificação; a vigia de prazos avisa
  backup atrasado (mais de 36 h). Timer `adv-backup` às 22h30.
- **Agenda lida das publicações:** perícia, avaliação social e audiência com data no texto da intimação (DJEN) ou do
  movimento (DataJud) entram na agenda do caso **A CONFIRMAR** (`ATOS_AGENDA`), sem mexer no que já existe;
  `adv agenda confirmar` (data, hora, local, quem confirmou).
- **Avisos ao cliente pelo WhatsApp:** perícia, avaliação social, audiência e entrevista rural, 7 dias e 1 dia antes,
  com o modelo `lembrete_compromisso` (aprovar na Meta) e orientação do que levar (`COMPROMISSOS_AVISO`). Só para o
  contato do WhatsApp ligado ao caso ou cliente com telefone, autorização LGPD e WhatsApp como canal; nunca A
  CONFIRMAR, realizado ou para quem pediu para parar. Enviado, marca `avisado_7d`/`avisado_1d` no caso e anota;
  sem canal fica para a equipe; falha vira alerta. O lembrete de consulta conta como aviso de 1 dia. Desliga em
  `lembretes.compromissos`. Timer `adv-lembretes` às 9h (`instalar.sh --whatsapp-env`).
- **Painel 0.14.0:** compromisso A CONFIRMAR com selo CONFIRMAR e botão CONFIRMAR DATA (sem botões de aviso até
  confirmar); avisos automáticos de AGENDA, BACKUP e LEMBRETE; opção "Avisar perícia, avaliação e audiência" em
  CONFIGURAÇÕES > ATENDIMENTO WHATSAPP.

## 0.15.0 — 2026-11-27

**Vigia automática do escritório** (`adv vigia`, para agendar; regras em `referencias/vigia.md`):

- **Intimações (DJEN, de hora em hora):** cada comunicação nova ligada a um caso entra na linha do tempo e abre um
  prazo **PROVISÓRIO** (`manifestacao_generica`, 5 dias úteis: o genérico mais curto, conservador), sem conferência;
  sem caso vira alerta. `--so-marcar` faz a linha de base na primeira vez.
- **Movimentos (DataJud, diário):** primeira consulta só grava a linha de base (`<caso>/adv/movimentos.json`); depois,
  sentença, acórdão, trânsito, perícia, audiência, RPV/precatório, citação e intimação expedida viram anotação e alerta
  com o próximo passo sugerido.
- **Prazos (8h, 12h, 16h):** interno chegou sem conferência, último dia útil antes do fatal, fatal passou em aberto,
  provisório a conferir. Um alerta por prazo, motivo e dia.
- Alertas em `<escritorio>/vigia/alertas.jsonl`; `adv vigia alertas` (24 h); `--notificar` usa `notify-send`.
- **Agendamento:** `ferramentas/agendamento/` com timers do systemd do usuário (`instalar.sh`, `--remover`) e
  alternativa em cron. Instala a conta com os dados reais.
- Relatório do dia com "Avisos automáticos"; método `intimacoes-do-dia` orienta a conferir os provisórios;
  anotações ganham os tipos `intimacao` e `movimento`.
- **Painel 0.13.0:** seção AVISOS AUTOMÁTICOS na aba HOJE (chip ⚑), avisos urgentes entram na notificação do
  sistema, botão ABRIR O CASO.

## 0.14.0 — 2026-11-27

- **adv:** `adv caso anotar --texto` (anotação com data e autor em `anotacoes[]`); `adv caso pendente --remover
  --recebido` registra o documento recebido; `adv caso cumprir --protocolo --por` guarda o protocolo e quem cumpriu;
  `adv caso prazo --por` anota o lançamento; `adv prazo --tipos` lista os prazos comuns. `referencias/caso.md` atualizado.
- **Painel 0.12.0 — registrar na ficha do caso:** CONFERIR e CUMPRIDO (com protocolo) em cada prazo, + LANÇAR PRAZO
  (tipo + data da intimação, contado pelo `adv prazo`; ou data fatal à mão), documentos pendentes para marcar como
  recebidos e campo "Anotar no caso…". A ficha continua aberta depois de cada registro; a linha do tempo mostra as
  anotações (✎ nota, 📄 documento, ⏱ prazo).
- **Correção:** a atualização automática fechava o detalhe aberto nas abas CASOS, AGENDA e WHATSAPP a cada 2 minutos.

## 0.13.0 — 2026-11-27

Painel 0.11.0: **dicas para a advogada.** Uma frase no alto de cada aba dizendo para que serve e, nos detalhes e nos
botões do alto da aba HOJE, o que cada botão faz (ação direta sem IA ou pedido à equipe). Dá para ocultar pelo
próprio painel ou em CONFIGURAÇÕES > PAINEL. Textos em `painel/hooks/dicas.ts`; o teste confere que todo botão tem
explicação.

## 0.12.0 — 2026-11-27

Painel 0.10.0:

- **Aba WHATSAPP** (tecla 4): quem espera uma pessoa e todas as conversas; na conversa, as últimas mensagens, o
  resumo pré-consulta, ASSUMIR ou DEVOLVER À ASSISTENTE e APROVAR PROPOSTA / CONTRATO com os arquivos de
  `adv/contratos/` do caso (`adv whatsapp aprovar`, com o nome de quem aprovou).
- **Peças e documentos na ficha do caso:** peças de `adv/pecas/` (sem as notas), revisão com veredito e nota,
  contratos e documentos recebidos; botões REVISAR A PEÇA (equipe) e VER A ÚLTIMA REVISÃO (sem IA).
- **Confirmação na própria linha** de cada ação direta e caixa FEITO AGORA (últimas 8 horas).
- CONFIGURAÇÕES e APIS E CONEXÕES passam para as teclas 5 e 6.

## 0.11.0 — 2026-11-27

Painel 0.9.0: abas CASOS e AGENDA, atalhos de teclado e notificação do sistema.

- **CASOS:** todos os clientes, o mais urgente primeiro e depois pela etapa, com busca; a ficha do caso (sem IA, de
  `adv caso status`) mostra ficha, linha do tempo (10 eventos mais recentes), prazos abertos, agenda, documentos
  pendentes e pendências, com ANALISAR O CASO, PRÓXIMO PASSO e PREPARAR PEÇA.
- **AGENDA:** próximos 14 dias, um bloco por dia; no compromisso, o resumo pré-consulta e os avisos ao cliente com
  ação direta (AVISO DE 7 DIAS / 1 DIA ENVIADO) e rascunho pela equipe (ESCREVER O AVISO).
- **Atalhos:** 1–5 abas, u primeiro urgente, a atualizar, v voltar, t testar conexões.
- **Notificação do sistema** quando entra urgência nova (prazo ou WhatsApp), configurável em CONFIGURAÇÕES > PAINEL.
- O detalhe de um item funciona em qualquer aba; trocar de aba fecha o detalhe. O painel lê também
  `adv painel --json --janela 14` (sem rede) para as abas novas.

## 0.10.0 — 2026-11-27

Atendimento pelo WhatsApp: avaliação, áudio, leitura de documentos e resumo pré-consulta; painel 0.8.0.

- **Avaliação** (`whatsapp/servico/avaliacao/`): 40 conversas fictícias em 8 categorias com o que se espera de cada uma
  (transferência certa, prazo, eventos, frases proibidas) e a conferência de toda mensagem do atendente (guardas, no
  máximo 2 perguntas, tamanho, sem exagero, sem repetir a apresentação); juiz de tom opcional (`--juiz`); relatório em
  Markdown e JSON. Roda com o Claude real na conta `claude`; aqui, `--modelo-falso` valida o avaliador (19/19).
- **Áudio:** transcrito no servidor (`whatsapp/servico/transcricao.mjs`: ffmpeg + whisper.cpp, `WHISPER_MODELO`; o
  áudio é apagado depois) e tratado como mensagem escrita, com as mesmas guardas e o aviso de possível erro de
  transcrição; sem transcrição, o comportamento de antes.
- **Documentos** (`lib/atendimento/documentos.mjs`), só com autorização: PDF (pdftotext) e foto (tesseract, português);
  reconhece CNIS (rascunho do `adv cnis` gravado no caso), carta de indeferimento e de exigência (data, NB, espécie,
  motivo; prazo contado pela data da carta e advogada avisada) e carta de concessão.
- **Resumo pré-consulta** (`lib/atendimento/preconsulta.mjs`): `<caso>/adv/pre-consulta.md`, sem IA, refeito a cada
  novidade; perguntas e documentos do benefício lidos da referência `atendimento`. O painel mostra no detalhe do
  compromisso (caixa RESUMO PRÉ-CONSULTA).
- **Guardas:** "perdeu o direito" e "perdeu o prazo" passam a ser barrados (achado da avaliação).
- **Painel:** configurações do WhatsApp no padrão do painel, com cada contexto na sua própria caixa.
- Fixtures fictícias novas: carta de indeferimento (PDF) e carta de exigência (foto).

## 0.9.6 — 2026-11-27

Painel 0.7.2: configurações do WhatsApp por contexto.

- Na sub-aba ATENDIMENTO WHATSAPP, os campos ficam em cinco contextos, cada um com o cabeçalho entre linhas
  ("── ESCRITÓRIO ──────"): ESCRITÓRIO, O QUE O AGENTE DIZ, HORÁRIO DA EQUIPE, AGENDA DE CONSULTAS e INTELIGÊNCIA DO
  ATENDENTE. Rótulos mais curtos, já que o cabeçalho diz o contexto.
- Correção: "Modalidades" mostrava o valor cru ("presencial, video") em vez da opção ("presencial e vídeo").

## 0.9.5 — 2026-11-27

Painel 0.7.1: cada contexto numa caixa.

- Molduras arredondadas, com a cor do assunto, separando os contextos: cabeçalho com o resumo e as ações, SUA DECISÃO
  (roxo), URGENTE (vermelho), WHATSAPP (verde), AÇÕES VENCIDAS (laranja), as demais seções, PEDIDOS À EQUIPE e o campo de
  pedido; na tela de detalhes, o item, a conversa e as ações; nas configurações, o grupo (e o campo em edição numa
  moldura própria); nas conexões, cada grupo, com a cor do pior resultado.
- O painel descarta o relatório guardado por uma versão anterior com outro formato (corrige o erro "p.chips" ao
  recarregar).

## 0.9.4 — 2026-11-27

Painel 0.7.0: falar a língua da advogada.

- Nome do cliente e benefício no lugar do código do caso ("Sebastião · Aposentadoria rural", não
  "2026-005-rural-sebastiao"); termos internos traduzidos (recurso ao CRPS, perícia médica, exigência do INSS). O
  relatório do dia (`adv dia --json`) passa a trazer a lista `casos` (id, apelido, benefício, etapa).
- Resumo de 2 segundos no topo da aba HOJE ("● 1 URGENTE · ◆ 1 PARA DECIDIR · ✉ 2 NO WHATSAPP · ◷ HOJE/AMANHÃ"); clicar
  num número mostra só aquele assunto.
- Prazos em contagem regressiva com dia da semana (D-1, HOJE, VENC.2d; "INTERNO qui 03/12 · fatal seg 07/12"), com cor
  pela proximidade (vermelho vencido ou hoje, laranja até 3 dias); etiquetas no lugar dos símbolos ● ◐ ·.
- SUA DECISÃO primeiro, em moldura; PENDÊNCIAS DA EQUIPE recolhida (▸) até ser aberta.

## 0.9.3 — 2026-11-27

Painel 0.6.0 e configuração do atendimento pelo WhatsApp. Reúne a 0.9.2, que não chegou ao disco por uma falha do
disco em 27/11/2026 (o pacote 0.9.2 se perdeu; o código desta versão foi conferido e completado).

**ADV**
- `adv whatsapp config [--campo <grupo.campo> --valor <valor>]`: mostra e muda a configuração do atendimento campo a
  campo, com o tipo do campo (texto, número, sim/não, lista, dias como "seg a sex") e conferência antes de gravar (valor
  inválido não fica gravado). Campos novos `escritorio.email` e `escritorio.consulta_texto`.

**Painel (`painel/`, plugin `adv-painel` 0.6.0)**
- Abas sempre no topo, em caixa alta: HOJE, CONFIGURAÇÕES (sub-abas ADV, PAINEL, ATENDIMENTO WHATSAPP, SISTEMA; campos
  editáveis com ✎) e APIS E CONEXÕES (teste leve, sem token, do DJEN, DataJud, Banco Central, alcance da Meta e da API
  do Claude, e do estado local). Botões de ação em caixa alta e espaçamento entre as linhas.
- Fundo azul-noite por padrão, configurável (`/adv-painel fundo #rrggbb|terminal`) e intervalo de atualização ajustável.
- Correções: aviso destacado de dados velhos quando a atualização falha (quadro "⚠ DADOS DE hh:mm" e barra de status);
  telas que travavam quando o `adv` não respondia; "adiar 7 dias" e teste do DJEN no fuso local; campo do ADV vazio não
  diz mais "gravado"; fechar pelo X desliga o painel; fila de pedidos em ordem e pedido reconhecido com espaços
  diferentes; subcomando errado mostra o uso; VER TODOS nas seções longas.
- Auditoria visual: linha do prazo com o motivo da urgência ("interno amanhã (fatal em 5d)"), detalhes sem corte,
  sub-abas como botões, campos só de leitura marcados, rodapés espaçados, recuo das observações das conexões; detalhes
  de item que sumiu são fechados; aviso de pasta do escritório sem `casos/`.
- 13 testes no motor do Claude Code (`claude plugin test painel`).

## 0.9.1 — 2026-11-27

Painel 0.2.0 (as quatro melhorias da avaliação) e ajustes do WhatsApp vistos na simulação.

- Clique em dois níveis: a linha abre os detalhes no painel, sem IA (conversa do WhatsApp lida pelo `adv`); ações
  diretas que gravam na hora (conferir prazo, devolver à assistente, marcar realizado, aviso enviado, adiar 7 dias,
  com o nome de quem fez) e ações da equipe que vão para a sessão.
- WhatsApp com uma linha por pessoa e os motivos juntos.
- Fila de pedidos visível (na fila, em andamento, concluído) e confirmação nos botões do topo.
- Abre sozinho só no contexto do ADV (pasta do escritório ou do plugin), ou em toda sessão com `/adv-painel sempre`.
- Botões não esperam a sessão começar o turno (estouravam o limite de 10 s).
- WhatsApp: a fila e o relatório do dia mostram o nome mais recente do contato; conversas, fila e configuração do
  agente simuladas na pasta de exemplos ficam fora do pacote.

## 0.9.0 — 2026-11-27

Painel visual ao lado da conversa (plugin `adv-painel`, em `painel/`).

- Painel fixo no Claude Code (terminal, desktop, VS Code) com o relatório do dia: URGENTE, WHATSAPP, HOJE E AMANHÃ,
  SUA DECISÃO, AÇÕES VENCIDAS, PRÓXIMOS 7 DIAS e PENDÊNCIAS DA EQUIPE; resumo na barra de status e aviso de urgência nova.
- A sessão aberta é o backend: cada linha e cada botão (Abrir o dia, Intimações, WhatsApp, Painel) manda um pedido
  "ADV, …" para a conversa (`$.prompt.submit`); campo livre "Pedir à equipe ADV…".
- Dados só de `adv dia --json --sem-rede` (sem IA, sem rede), a cada 2 minutos e depois de cada turno; abre sozinho só
  com o ADV e um escritório configurados. `/adv-painel` (abrir, `fechar`, `raiz <pasta>`). Testes no motor do Claude Code.

## 0.8.1 — 2026-11-27

Atendimento pelo WhatsApp humanizado: cordial, atencioso, técnico quando for preciso, sem exageros.

- `TOM` em `lib/atendimento/regras.mjs` (= `referencias/whatsapp.md`, conferido por teste): 10 princípios, o que evitar
  (exagero de simpatia, emojis, frases feitas, juridiquês, pressa, fingir ser pessoa), exemplos "evite → prefira" e
  glossário de termos técnicos em palavras simples (CNIS, carência, qualidade de segurado, DER, CRPS, BPC/LOAS…).
- Caminho A: nova instrução `tom-e-jeito-de-conversar` (vale para todas as respostas, sem conflito com as outras);
  instruções e FAQs reescritas com acolhimento; FAQs novas (CNIS, carência); guia do app e roteiro de teste com a
  conferência do tom (inclui "você é uma pessoa?", termos técnicos e agradecimento).
- Caminho B: o tom entra nas instruções do atendente; textos fixos (apresentação, LGPD, autorização, transferência,
  urgência, falha) mais humanos; roteiro básico confere ausência de exagero.

## 0.8.0 — 2026-11-27

Atendimento pelo WhatsApp (dois caminhos) e catálogo de APIs.

- **Regras únicas** em `lib/atendimento/regras.mjs` = `referencias/whatsapp.md`: fases da chegada ao contrato, portões
  da advogada, 10 gatilhos de transferência, proibições (captação, mérito, promessa, honorários fora da proposta,
  senha, dado de saúde sem autorização), frases barradas, textos fixos.
- **Caminho A** (`adv whatsapp meta`): instruções, FAQs, business info e configurações do Meta Business Agent dentro dos
  limites da Meta (agente desligado e só allowlist até o teste), `aplicar-api.sh` para a conta `claude`, guia do app
  WhatsApp Business com o alerta de LGPD (a Meta usa as conversas para a IA dela) e roteiro de teste.
- **Caminho B** (`whatsapp/servico/`): webhook com assinatura, fila por contato, atendente com Claude Sonnet 5.5 (o
  modelo do Atendimento) e 7 ferramentas (ficha, prazo, horários, agendamento com caso e agenda, documentos,
  autorização, chamar pessoa); guardas determinísticas (urgência, pedido de pessoa, parar, áudio, documento sem
  autorização, resposta proibida refeita ou transferida, recusa e falha da API); proposta e contrato só aprovados pela
  advogada e só na janela de 24 h; lembretes por modelo aprovado; simulador com roteiros; fallback de modelo no
  servidor; instruções em cache.
- `adv whatsapp` (fila, contatos, conversa, assumir, devolver, aprovar, fase, simular) e método `whatsapp`
  (`/adv:whatsapp`). O relatório do dia mostra as conversas esperando uma pessoa.
- `referencias/catalogo-de-apis.md`: APIs do Judiciário, da Previdência, índices, utilitários, legislação, CID e
  comunicação, conferidas em 27/11/2026, com o que não tem API e o caminho lícito.

## 0.7.0 — 2026-11-27

Relatório do dia para a advogada.

- `adv dia`: urgências (prazos fatais até amanhã, vencidos e internos até amanhã; compromissos de hoje e amanhã;
  decisões aguardando a advogada; ações vencidas), intimações novas no DJEN ligadas aos casos (as sem caso em destaque),
  próximos 7 dias (prazos, agenda, avisos ao cliente), pendências da equipe e casos por etapa. Avisa dia não útil.
  Só leitura; `--gravar` salva `<escritorio>/relatorios/<data>.md`.
- Gancho `SessionStart` do plugin (`hooks/hooks.json` → `ferramentas/ganchos/inicio-do-dia.mjs`): na primeira sessão do
  dia, gera e salva o relatório e o entrega ao Claude para apresentar na primeira resposta. Silencioso nas sessões
  seguintes, sem escritório configurado ou com `adv config --relatorio-diario nao`. DJEN com espera curta (8 s, sem
  repetição); falha vira aviso, nunca bloqueia a sessão.
- `ligarIntimacoes` vai para a biblioteca (usada por `adv intimacoes` e `adv dia`); `djenComunicacoes` aceita `rede`.
- O pacote não leva relatórios, intimações nem painel gerados na pasta de exemplos.

## 0.6.2 — 2026-11-27

Os 7 pontos da revisão do teste com a equipe (caso fictício 2026-005).

- `adv verificar` não confere como peça as notas do Redator (`adv/pecas/notas-*.md`), nem as conta como a peça da etapa.
- Toda calculadora com `--gravar` (`planejar`, `bpc`, `rural`, `maternidade`, `atrasados`, `qualidade`) carimba
  `gerado_por: "adv <versão>"`; o `adv verificar` avisa quando o JSON foi gravado por outra versão ou sem carimbo.
  `adv maternidade` mostra o `--gravar` no uso.
- `adv peca nova --data AAAA-MM-DD` (nome e fecho da peça); o arquivo segue o contrato `<peça>-<data>.md`, sem o grupo
  do benefício (antes, `comum-recurso-crps-…`). Data inválida é recusada.
- Atendimento e Triagem registram o NB no caso (`adv caso processo --tipo administrativo`), e a peça preenche `{{processo.nb}}`.
- Revisor: refaz a conta do benefício do caso (`adv rural`, `bpc`, `maternidade`, `atrasados`, além de `tempo`/`planejar`);
  só propõe norma ou julgado que abriu na revisão (sem isso, é melhoria, nunca bloqueante).
- Rubrica: formato da segunda revisão (tabela dos itens anteriores com situação e evidência, rubrica inteira de novo,
  nota anterior ao lado); a anterior fica em `adv/revisao-1.md`.

## 0.6.1 — 2026-12-01

Conferência de citações (achados do Pesquisador no teste com a equipe).

- `adv verificar` confere **todas** as citações de cada linha (antes, só a primeira): número completo (o REsp não é mais
  cortado no 1º dígito) e tribunal (`Súmula 6/TNU` não confere mais `Súmula 6/STJ`).
- Uma linha de conferência por precedente (vale o primeiro e o paradigma entre parênteses); linha "não conferido" não
  confere; tabelas e listas de resumo podem repetir o precedente sem link. A peça só usa precedente conferido.
- Referências: Tema 1124/STJ e art. 126 §3º na estratégia (prova nova sempre no administrativo), Regimento do CRPS
  (Portaria MPS 125/2026), endereço do CJF que funciona, cautela com a versão compilada da IN 128.

## 0.6.0 — 2026-12-01

Correções do teste com a equipe inteira (caso fictício 2026-005, aposentadoria rural indeferida) e pacote de instalação.

- `adv caso decidir` não existia na linha de comando (inserção perdida na modularização): corrigido e coberto pela fumaça.
- Mapa de provas rurais: declaração de sindicato não conta como prova material (inflava 5/16 para 6/16 anos).
- `adv qualidade` avisa quando períodos a comprovar (rural) ficam fora do cenário reconhecido.
- `adv atrasados` avisa honorários em 0% e parcelas além das tabelas conhecidas; `adv planejar` avisa projeção
  irreal para segurado especial.
- Novos: `adv indices valor --competencia` (salário mínimo, teto, INPC, SELIC de um mês), `adv agenda feito`
  (evento realizado), `adv cnis ler` aceita caminho relativo à pasta do caso, `adv peca nova --modelo documentos/…`
  (contrato, procurações, termos em `adv/contratos/`), campos `contrato.*` nos modelos.
- Protocolo: registros da própria função e linhas em `decisoes.md` são permitidos; etapa é do coordenador; tamanho
  máximo conta só o texto corrido; simulação quando falta dado de entrada; "estimativa da prática" para duração.
- Caminhos de código nas referências atualizados para `lib/<grupo>/`; regras aceitas pelo `adv rmi` documentadas;
  formato cumulativo de `comunicacao.md`; consentimento LGPD só após o "de acordo".
- `npm run pacote`: testa, gera `entrega/adv-<versão>.zip`, SHA-256 e `INSTALAR.md`.

## 0.5.0 — 2026-11-27

Desempenho de contexto e de execução.

- Descrições dos agentes de 6.179 para 1.687 caracteres e da porta de 567 para 251 (vão ao prompt de toda sessão).
- Protocolo dos agentes de 638 para 409 palavras, com as mesmas regras; atalhos de método com 4 linhas apontando para a
  porta (fonte única de agentes e roteamento); porta reorganizada com a tabela "pergunta → comando".
- `referencias/LEIA-ME.md` (quem lê cada referência), gerado por `npm run indice`.
- CLI carrega só o comando chamado: 136 ms → 52 ms por chamada.
- Cache em disco das respostas do DJEN (10 min), DataJud (6 h) e Banco Central (12 h), com aviso quando o limite de
  consultas está no fim; `ADV_SEM_CACHE=1` desliga. Consulta repetida ao DJEN: 730 ms → 63 ms.
- Atendimento passa de haiku para sonnet (medium): é quem primeiro identifica prazo correndo.
- Teste de desempenho de contexto: limites de tamanho de descrições, protocolo e atalhos; nenhuma referência órfã.

## 0.4.0 — 2026-11-27

Modelos de peça por benefício.

- 18 modelos em `modelos/pecas/`: aposentadoria (requerimento, inicial JEF), BPC (requerimento, inicial JEF, quesitos de
  perícia médica e de avaliação social), rural (requerimento, inicial JEF com híbrida subsidiária, justificação
  administrativa, roteiro ético de testemunhas), salário-maternidade (requerimento, inicial JEF), incapacidade (inicial
  JEF, quesitos) e comuns (recurso ao CRPS, cumprimento de exigência, recurso inominado, réplica).
- Marcadores: `{{campo}}` preenchido pelo caso e pelas calculadoras, `[lacuna: …]`, `[[pesquisa: …]]` (precedente só da
  pesquisa conferida; nenhum modelo traz julgado pronto) e `<!-- SE: … -->` (blocos opcionais).
- `adv peca modelos` e `adv peca nova` (gera a peça no caso, com reais, datas e tempo por extenso, e textos prontos do BPC:
  grupo, quem ficou fora, rendas excluídas). `adv verificar` reprova marcador restante.
- `adv qualidade --gravar`; `adv config --advogado` (nome que assina).
- Redator e método `peca` começam pelo modelo. Teste valida que todo campo dos modelos existe nas calculadoras, que todo
  julgado está em `[[pesquisa]]` e que os blocos `SE` fecham.

## 0.3.0 — 2026-11-27

Organização, eficiência e roteamento entre modelos.

- **Roteamento:** cada agente com modelo e esforço próprios (opus: estrategista, revisor, pesquisador, redator; sonnet:
  analistas, especialistas, calculista, triagem, contratação, financeiro; haiku: atendimento e relacionamento), tabela
  única em `referencias/roteamento.md` conferida por teste. A porta manda responder com o comando, sem agente, o que um
  comando resolve.
- **Modular:** `lib/` em `nucleo`, `calculo`, `beneficios`, `escritorio`, `fontes`; `adv.mjs` só despacha e cada comando
  tem o seu arquivo em `comandos/`; MCP em módulos (`fontes`, `calculos`) com 13 ferramentas (novas: verificar caso,
  qualidade, BPC, rural, maternidade, atrasados). Mapa em `ferramentas/LEIA-ME.md`.
- **Eficiência:** `adv planejar` por amostragem mensal com refinamento diário (7,1 s → 0,8 s no exemplo, mesmas datas).
- **Correções:** atrasados com prescrição quinquenal pelo marco (`--ajuizamento` ou `--marco-prescricao`); decisão de
  viabilidade como campo do caso (`adv caso decidir`), conferida pelo verificador e mostrada no painel; leitor de CNIS
  com todos os indicadores (P*, A*, I* com hífen), recolhimentos com data de pagamento (salário de contribuição certo e
  aviso de atraso), indicador por competência e espécie de benefício (31/32/91/92 incapacidade, 80 maternidade).
- **Teste com CNIS em PDF** fictício no layout real (`testes/fixtures/cnis-ficticio.pdf`).

## 0.2.0 — 2026-11-27

O escritório inteiro, da captação ao pós-caso, e os benefícios do foco (BPC/LOAS, rural, salário-maternidade).

- Etapas novas: contato → triagem → viabilidade → contratação → … → pagamento → encerrado. Pular etapa exige motivo.
- Caso: ficha do cliente, contrato, documentos pendentes, próxima ação, agenda (perícia, avaliação social, audiência,
  entrevista rural) com avisos de 7 e 1 dia, prazo interno (2 dias úteis antes) e dupla conferência. Painel mostra tudo.
- Agentes novos: atendimento, contratação, relacionamento, financeiro, especialista em salário-maternidade. Estrategista
  com a tarefa viabilidade; especialistas de BPC e rural com as calculadoras.
- Calculadoras: `adv bpc` (Lei 8.742 com Lei 15.077/2024, Decreto 12.534/2025, PC MDS/INSS 34/2025), `adv rural` (rural por
  idade, Tema 642, art. 142, híbrida com Tema 1007 e IN 128 art. 257), `adv maternidade` (ADI 2110, Leis 15.222/2025 e
  15.415/2026), `adv qualidade` (art. 15), `adv atrasados` (INPC + SELIC da EC 113/2021, honorários, RPV, valor da causa),
  `adv agenda`; `adv indices` baixa também a SELIC.
- Métodos novos: primeiro-contato, contratação, agenda, rotina-do-escritório, pagamento-e-encerramento, pós-caso, bpc,
  rural, maternidade. Referências: escritório, atendimento, contratação, relacionamento, financeiro, controladoria, bpc,
  rural, salário-maternidade, qualidade de segurado. Modelos de contrato, procurações, hipossuficiência, termo LGPD,
  recibo e mensagens.
- Exemplos fictícios: Joana (aposentadoria, fluxo até documentos), Dirce (BPC), Antônio (rural), Lia (maternidade).

## 0.1.0 — 2026-11-27

Primeira versão.

- Equipe: triagem, analista documental, calculista, especialista em tempo especial e rural, especialista em incapacidade e
  BPC, estrategista, pesquisador de jurisprudência, redator e revisor independente, com protocolo e checklists.
- Métodos: caso completo, triagem, planejamento, analisar documentos, peça, intimações do dia, acompanhar, painel,
  revisar, verificar.
- `adv`: caso (pasta, etapas, prazos, processos), verificar (inclui citação sem fonte e julgado fora da pesquisa), cnis
  (rascunho a partir do PDF), tempo, planejar (EC 103 e direito adquirido com data provável), rmi (com descarte), prazo,
  indices (INPC do Banco Central), processo (DataJud), intimacoes (DJEN), painel, config, doutor.
- Servidor MCP `adv-dados` com 7 ferramentas.
- Tabelas: teto e salário mínimo até 2026 (teto oficial conferido de 2022 a 2026).
