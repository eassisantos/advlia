# adv (Advocacia Previdenciária) — instruções para quem mantém o plugin

Vale quando o Claude trabalha **no código do plugin**. Para usar, veja `README.md`.

- Camadas: porta `skills/adv` (gatilho "ADV"/"equipe previdenciária") e atalhos `/adv:<método>` → `metodos/` (quando e
  sequência) → `referencias/` (conhecimento e contrato) → `agents/` (equipe, com `skills/protocolo-adv`) →
  `ferramentas/adv.mjs` (despacha) → `ferramentas/comandos/` (um por comando) → `ferramentas/lib/{nucleo,calculo,
  beneficios,escritorio,fontes}/` (lógica). Biblioteca não imprime nem encerra (lança `ErroAdv`). Servidor MCP em
  `servidor/` (`ferramentas/fontes.mjs` e `ferramentas/calculos.mjs`) usa a mesma `lib/`. Mapa em `ferramentas/LEIA-ME.md`.
- Roteamento entre modelos: fonte única é a tabela de `referencias/roteamento.md` (modelo e esforço por agente); o
  frontmatter dos agentes repete e o teste `coerencia` compara. Opus para julgamento jurídico (estrategista, revisor,
  pesquisador, redator), sonnet para análise com calculadora, haiku para mensagens de andamento.
- Fontes únicas (mudou um, mude o outro e o teste): `ETAPAS`/`BENEFICIOS`/`ARQUIVOS_DA_ETAPA` (`lib/escritorio/caso.mjs` =
  `referencias/caso.md` = `modelos/caso/`); tabelas da EC 103 (`lib/calculo/regras.mjs` = `referencias/regras-de-aposentadoria.md`);
  `TETO`/`SALARIO_MINIMO`/`ANO_TABELAS` (`lib/nucleo/tabelas.mjs` = `referencias/calculo-da-rmi.md`); `FATORES_CONVERSAO`/`TIPOS`
  (`lib/calculo/tempo.mjs` = `referencias/tempo-e-carencia.md`); `PRAZOS_COMUNS` e feriados (`lib/escritorio/prazos.mjs` = `referencias/prazos.md`);
  endpoints (`lib/fontes/apis.mjs` = `referencias/apis.md`); `PARENTESCOS_DO_GRUPO`/`TIPOS_RENDA` (`lib/beneficios/bpc.mjs` = `referencias/bpc.md`);
  `IDADE_RURAL`/`TABELA_ART142`/`LACUNA_MAXIMA_MESES` (`lib/beneficios/rural.mjs` = `referencias/rural.md`); `FATOS`/`CATEGORIAS`
  (`lib/beneficios/maternidade.mjs` = `referencias/salario-maternidade.md`); `TIPOS_AGENDA`/`CAMPOS_CLIENTE`/`CAMPOS_CONTRATO`/
  `ANTECEDENCIA_INTERNA` (`lib/escritorio/caso.mjs` = `referencias/caso.md`); `INICIO_SELIC`/`LIMITE_SALARIOS_MINIMOS`
  (`lib/calculo/atrasados.mjs` = `referencias/financeiro.md`); `PRAZO_PROVISORIO`/`MOVIMENTOS_RELEVANTES`/`ALERTAS_DE_PRAZO`/`ATOS_AGENDA`/`DATAS_DO_DIREITO`
  (`lib/escritorio/vigia.mjs` = `referencias/vigia.md`, os testes `vigia` e `direitos` comparam); `CAMPOS_BENEFICIO`
  (`lib/escritorio/caso.mjs` = `referencias/caso.md`); `FORA_DO_BACKUP` (`lib/escritorio/backup.mjs` = `referencias/caso.md`,
  teste `backup-e-lembretes`); provedor do WhatsApp (`lib/atendimento/provedor.mjs`, regra única do serviço, lembretes,
  `adv servidor` e painel = "Provedor" em `referencias/whatsapp.md`, teste `whatsapp-lote1`); canais do WhatsApp
  (`FUNCOES_CANAL`/`MAXIMO_CANAIS`, `lib/atendimento/canais.mjs` = "Canais" em `referencias/whatsapp.md`, teste `whatsapp-lote2`;
  só `adv whatsapp canal` grava; a resposta sai pelo canal de entrada; um contato por telefone, janela de 24 h por canal); quem já é cliente
  (Lote 3: `lib/atendimento/cliente.mjs` = "Quem já é cliente" em `referencias/whatsapp.md`, teste `whatsapp-lote3`; contato ligado ao caso
  pelo telefone, `situacao_do_caso` só leitura, `ETAPA_PARA_O_CLIENTE` cobre todas as `ETAPAS`, data na resposta só da ferramenta); fechamento (Lote 4: `lib/atendimento/fechamento.mjs` = "Até o fechamento" em
  `referencias/whatsapp.md`, teste `whatsapp-lote4`; proposta aceita em `contrato.proposta_aceita`, aviso `preparar_contrato`,
  a automação gera o pacote e para, contrato assinado = fase `cliente`; ações `whatsapp_aprovar` (prévia + hash) e `whatsapp_fase`);
  painel (Lote 5, teste `whatsapp-lote5`): Início › Como funciona e o glossário (`PASSOS_DO_ESCRITORIO`/`GLOSSARIO` em `app.js`
  repetem as referências: mudou o fluxo, mude a página), "Sobre esta tela", passos dos canais e um cartão por canal em Integrações; `COMPROMISSOS_AVISO`
  (`lib/atendimento/lembretes.mjs` = `referencias/whatsapp.md` e `whatsapp/modelos-meta/lembrete_compromisso.json`);
  `ROTEIROS`/`CRITERIOS_PADRAO` (`lib/atendimento/roteiros.mjs` = `referencias/roteiros-de-atendimento.md`, teste `roteiros-atendimento`;
  inteligência dos agentes do LíderHub reescrita para o ADV, decisão do dono de 04/12/2026, plano em `docs/plano-roteiros-de-atendimento.md`;
  proposta padrão por roteiro em `lib/atendimento/propostas.mjs`: só a advogada aprova, com hash; mudou o texto, a aprovação cai;
  lote 3: incapacidade, auxílio-acidente e maternidade, com `estimar_cobertura_inss` (`qualidadeEm`) e `estimar_maternidade`;
  lote 4: outras áreas em `roteiros-outras-areas.mjs`, desligadas por padrão (`roteiros.ativos`); `RISCO_A_VIDA` (`regras.mjs`) age antes do modelo;
  lote 5: `visao-roteiros.mjs`, `adv whatsapp roteiros` e Ajustes › Atendimento › Roteiros, só a advogada);
  `MOTIVOS_FECHAMENTO`/`CATEGORIAS_FECHAMENTO` (`lib/atendimento/regras.mjs` = `referencias/whatsapp.md` = `painel-web/publico/nomes.json`, testes
  `atendimento` e `nomes`);
  `AGENTES_REVISADOS`/`CRITERIOS_REVISAO` (`lib/escritorio/caso.mjs` = `referencias/revisao.md`, teste `producao`);
  `FRENTES` (`lib/escritorio/equipe.mjs` = tabela "Frentes da equipe" de `referencias/roteamento.md`, teste `equipe`);
  `METAS_PADRAO`/`LIMITES_PADRAO` (`lib/escritorio/producao.mjs` = `referencias/producao.md`, teste `producao`; política do
  escritório, ajustável por `adv config --meta/--limite`).
- **Direito muda.** Toda regra, valor e prazo no código tem fonte e data de conferência no comentário ou na referência.
  Ao mudar uma regra: abra a fonte oficial, atualize código + referência + teste com um caso de resultado conhecido, e
  registre no `CHANGELOG.md`. Todo janeiro: teto, salário mínimo e `ANO_TABELAS`.
  Janeiro de 2027: Lei 15.371/2026 no salário-maternidade (arts. 71-B, 72 e o 73-A duplicado). Até 04/03/2027: destino da
  MP 1.394 (roteiro `apostas`). Detalhe em `referencias/roteiros-de-atendimento.md`, "Normas conferidas".
- O cálculo é conservador: nada de arredondar a favor do cliente; o que o `adv` não calcula vai em `fora_do_escopo`.
- Só APIs públicas e gratuitas, só leitura. Nada que protocole, peticione, assine ou envie mensagem. Duas exceções. O
  Google Agenda (`lib/fontes/google.mjs` = seção Google de `referencias/apis.md`, teste `google`): só compromissos do
  escritório, só com `--confirmar`, título com tipo e apelido (nada de saúde, CPF ou nome completo), evento privado, nunca
  apaga. O ZapSign (`lib/fontes/zapsign.mjs`, `lib/escritorio/assinatura.mjs`, `adv assinatura`): só com pacote aprovado, só com
  `--confirmar`, sandbox por padrão, não cria documento duas vezes (teste `assinatura`). E o serviço `whatsapp/servico/` (caminho B), que responde só a quem escreveu, com as guardas de `lib/atendimento/` (regras
  em `regras.mjs` = `referencias/whatsapp.md`, o teste `atendimento` compara). Ele tem dependência própria (SDK da
  Anthropic, `whatsapp/servico/package.json`); a `lib/` continua sem dependência e recebe o cliente da API injetado.
  A resposta da equipe pelo painel web (decisão do dono, 02/12/2026; `lib/atendimento/envio.mjs`, `adv whatsapp enviar`,
  teste `envio`) usa esse serviço: uma pessoa, um contato, um clique, só em conversa assumida, com as guardas pelo papel
  (equipe: todas; advogada: sem promessa nem senha), 1 minuto para desfazer, sem disparo em massa. O painel não tem o
  token: põe na fila (`envios_pendentes`) e o serviço envia com a janela de 24 h aberta (fora dela, o convite
  `retomar_atendimento`).
- Chaves: só no arquivo das chaves (`lib/atendimento/chaves.mjs`, 600, fora do backup). O painel web mostra só se cada uma
  está preenchida; colar uma chave só a advogada e só no próprio computador (localhost, sem proxy), com o valor pela
  entrada padrão do `adv chaves --definir` (nunca em argumento, resposta ou log). Teste `envio` e `painel-web-acoes`.
- Login do Claude pelo painel (pedido do dono, 07/12/2026; `painel-web/servidor/login-claude.mjs`, regras em
  `docs/painel-web-stack.md`, seção 4): só a advogada e só em localhost; o painel nunca vê a senha nem guarda o código.
- Portais com login (Meu INSS, PJe, eproc, e-SAJ) só pelo navegador, no método `consultar-portais` (regras em
  `referencias/portais.md`): só leitura, só o caso pedido, o login é sempre da pessoa (a automação para e pede; nunca
  digita senha, código, PIN ou captcha), nunca abre intimação pendente (ciência), nada fica em Downloads. Só na conta `claude`.
- Esta conta (claude1) não acessa dados de clientes nem segredos: exemplos fictícios (nomes marcados "fictício", números
  CNJ de teste). Casos reais rodam na conta `claude`.
- Windows (pedido do dono, 03/12/2026; `referencias/windows.md`, teste `windows`): diferenças de sistema só em
  `painel-web/servidor/plataforma.mjs` (regras de permissão com `//` + caminho POSIX, adv com barras normais, `claude.exe`
  sem shell), `lib/nucleo/notificar.mjs` e nos ramos `win32` de `instalacao.mjs`/`configuracao.mjs`. Caminho guardado ou
  comparado sempre com `/`; id de caso por `split(/[\\/]/)`. Pacote: `npm run pacote:windows`.
- Node ≥ 22, sem dependências. Depois de qualquer mudança: `npm test` (unidade + fumaça, segundos); mexeu em `lib/fontes/apis.mjs`:
  `ADV_REDE=1 npm run test:fumaca`. `claude plugin validate .` antes de entregar; suba a versão em
  `.claude-plugin/plugin.json` e `package.json`.
- Desempenho de contexto: descrição de agente ≤ 200 caracteres, da porta ≤ 300 (texto da porta ≤ 650 palavras), protocolo ≤ 450 palavras, atalho ≤ 120
  (o teste `coerencia` confere). Mudou agente, método ou referência: `npm run indice`.
- O único painel é o painel web (decisão de 02/12/2026: saíram o painel ao lado da conversa, `/adv-painel`, e o painel em
  texto, `adv painel --gravar` e o método `painel`; a rotina responde pelo `adv dia`). `modulo/register.tsx` (mod do Claude
  Code, sem estado nem tela, carregado em `modules` do `hooks/hooks.json`) só faz duas coisas: `/adv` sozinho abre o painel
  web (`ganchos/abrir-painel-web.mjs`) sem chamar o modelo, `/adv <pedido>` chama a equipe; e o ditado "a d v" vira
  "ADV,". Mudou o módulo: `claude plugin test .` (`modulo/tests/`).
- Padrão visual (08/12/2026): `docs/padrao-visual.md`; cor, raio e tamanho de fonte só por token (`publico/tokens.css`,
  teste `padrao-visual`). Mudou o padrão: tokens, documento e teste juntos.
- Nomes na tela (etapas, benefícios, compromissos, fases e motivos do WhatsApp) repetem as listas da `lib/` em
  `painel-web/publico/nomes.json`: o teste `nomes` compara.
- `painel-web/` é o painel web próprio (decisão de 01/12/2026), sem dependências: `servidor.mjs` lê só pelo `adv … --json`
  (`painel --web`, `caso status`, `caso exigencias`, `caso arquivos`, `caso ler`, `documentos conferir|listar`, `whatsapp conversa`, `whatsapp proposta-padrao`, `peca modelos --ver`), nunca pelos arquivos, e grava só pela
  lista fechada de `servidor/acoes.mjs` (cada ação é um comando `adv`, menos as pessoas do painel em `servidor/usuarios.mjs`: só a
  advogada cadastra e desativa (`usuario_desativar`, 0.143.0: o cadastro fica, o login e as sessões caem), a senha provisória nasce no navegador e só vira hash, o primeiro acesso cria a própria senha; `--por` é quem está logado; aprovar só a advogada,
  sempre com o hash da tela). Nunca envia mensagem ao cliente.
  Conversa com um especialista (aba Equipe; `--agent adv:<nome>`, `--resume`): mesmo executor e fila, só consulta, sem
  gravar (`ferramentasDaConversa`/`regrasDaConversa`); o que precisar ser feito vira proposta e pedido pela advogada.
  Executor da equipe (decisão do dono, 02/12/2026; `servidor/executor.mjs`, teste `painel-web-executor`): só com
  `servidor.mjs --executor` (com `--rede`, só com `--https`), a advogada roda um pedido da fila do caso com `claude -p`
  e o plugin: um por vez, `dontAsk` com as ferramentas de `ferramentasDoPedido` (grava só na pasta do caso, Bash só o
  `adv`), `--max-budget-usd` e tempo máximo, regras em `REGRAS_DA_EXECUCAO`. Nunca `bypassPermissions`. Andamento em
  `.painel-web/execucoes/`. Mudou as ferramentas ou as regras: atualize `referencias/roteamento.md` e o teste.
  Parâmetro que a tela lê do endereço (`aba`, `periodo`, `id`, `vista`, `ver`) entra na lista de `gravarNaUrl`
  (`js/06-filtros-na-url.js`), senão some na regravação.
  O front fica em `publico/` e serve ao servidor e ao protótipo (`prototipo/`; mudou o front, `node painel-web/prototipo/fonte/gerar.mjs`).
  `publico/nomes.json` repete `ETAPAS`/`BENEFICIOS`/`TIPOS_AGENDA`/`FASES`/`MOTIVOS`, os portões e `PRAZOS_COMUNS` (em `PRAZOS`): testes
  `painel-web-prototipo` e `painel-web-servidor`.
- Marketing (decisão do dono, 02/12/2026; o painel é o frontend do criador de campanhas): `lib/escritorio/marketing.mjs`,
  `adv marketing`, ações `marketing_*` e rotas `/api/marketing*` (o envio de mídia vai a um temporário e entra pelo
  `adv marketing midia`; a mídia só é servida pelo caminho que o adv devolve). Fonte única: `SERVICOS`/`ALERTAS_OAB`/
  `CONFERENCIA_OAB`/`LIMITES`/`TAREFAS_EQUIPE` = `referencias/marketing.md` (teste `marketing`). A equipe do EMA (lote 2)
  roda pelo executor (`--agent ema:<nome>`, `ferramentasDoMarketing`: grava só em `equipe/` da campanha, sem Bash nem
  rede; teste `painel-web-executor`); nada dela entra na campanha sem a pessoa escolher na tela. Nada publica: o pacote (SHA-256 do JSON
  canônico) vai para a conta `claude`, pausado; só a advogada gera, com a conferência da OAB. Texto de anúncio informa,
  não oferece serviço (Provimento 205/2021, Anexo Único). Exceção do dono à regra das APIs gratuitas: **geradores de
  mídia pagos** (lote 3: `lib/fontes/fal.mjs` = seção fal de `referencias/apis.md`; `GERACAO` = `referencias/marketing.md`;
  só a advogada, sempre com confirmação depois do preço, teto por mês e por anúncio por dia, `FAL_KEY` só no arquivo das
  chaves e só para o fal; teste `marketing`).
- Cadastro pelo painel (decisão do dono, 03/12/2026; regras em `referencias/caso.md` "Cadastro do caso" e
  `referencias/whatsapp.md` "Apagar um contato"): ações `caso_novo` (equipe até a Triagem; `adv caso novo` recusa caso
  parecido sem `--mesmo-assim`), `caso_campos` (lista fechada = `CAMPOS_*`; contrato só a advogada; `alteracoes` com
  de/para; pacote aprovado cai se um campo dele mudar), `caso_arquivar` e `caso_excluir` (só a advogada; excluir manda o
  caso inteiro para a lixeira, Lote B) e `contato_apagar` (só a advogada, palavra APAGAR; o caso fica). Campos pessoais:
  a advogada vê e edita na ficha do caso (`/api/caso` pelo papel); a equipe recebe só "preenchido" ou os 2 últimos
  dígitos; o `/api/painel` (relido a cada 30 s) nunca leva dado pessoal. Testes `caso-cadastro`, `atendimento` e `painel-web-acoes`.
- Editar, excluir e a lixeira (Lote B, decisão do dono, 03/12/2026; regras em `referencias/caso.md` "Editar, excluir e a
  lixeira"; `lib/escritorio/edicao.mjs`, `lixeira.mjs`, `historico.mjs`; teste `edicao-e-lixeira`): `LISTAS_EDITAVEIS`
  (anotação, prazo, compromisso pela posição e a impressão; prazo com data nova perde a conferência), documentos
  (renomear, mover, excluir), `adv lixeira` (restaurar; apagar de vez só a advogada, com APAGAR) e `historico.jsonl` do
  caso e do escritório. Ações `item_editar`, `item_excluir`, `documento`, `lixeira_restaurar` (equipe e advogada) e
  `lixeira_apagar` (só a advogada). A lixeira entra no backup.
- Ajustes editáveis (pedido do dono, 02/12/2026): ações `ajuste_escritorio` (`adv config`) e `ajuste_atendimento`
  (`adv whatsapp config --campo`), só a advogada, campos em lista fechada em `painel-web/servidor/ajustes.mjs` (teste
  `painel-web-ajustes`). Pasta e chave ficam só no terminal. Os dados do escritório e de quem contrata (endereço,
  e-mail, CPF do contratado…) entram pelo `ajuste_atendimento` (Lote B) e só a advogada os lê, pela rota
  `/api/escritorio/dados`, fora do `/api/painel`.
- Portões: `PORTOES`/`DECISOES_PORTAO` (`lib/escritorio/caso.mjs` = `referencias/escritorio.md`, teste `aprovacoes`). Toda
  aprovação da advogada (`caso decidir`, `caso aprovar`, `peca contratacao --aprovar`, `whatsapp aprovar`) grava o SHA-256
  do que foi lido (`lib/nucleo/hash.mjs`) e, com `--hash`, recusa arquivo que mudou depois de mostrado.
  O `/adv` liga este servidor (`ganchos/abrir-painel-web.mjs`, porta 8787, escritório do `adv config`) e abre o navegador;
  com o executor e as automações (decisão do dono, 04/12/2026; ligado por padrão desde a 0.108.0, `adv config
  --painel-executor nao` liga sem; as automações em si continuam desligadas até a advogada ligar; painel já no ar sem o executor não é religado, o /adv avisa; teste `abrir-painel-web`).
  Teste na conta `claude`: `docs/painel-web-teste-conta-claude.md` (prova: `node painel-web/servidor.mjs conferir`); falta
  a conversa com a equipe e as configurações editáveis. O que vem do LíderHub segue a fila
  `docs/painel-web-backlog-liderhub.md` (lotes de 50 ou mais, sem repetir item).
- Gasto e isolamento da IA (0.151.0): teto do WhatsApp em `lib/atendimento/uso.mjs` (`limites` = "Teto de gasto" em
  `referencias/whatsapp.md`); preços só em `lib/nucleo/precos.mjs`; teto do dia do painel em `TETO_DIA_PADRAO_USD`;
  pedido e conversa presos ao caso (`ADV_SO_CASO`, `lib/nucleo/so-caso.mjs` = `referencias/roteamento.md`): comando novo
  na lista do pedido não pode depender de ler fora do caso. Nada da pessoa vai em mensagem `system` do atendente.
- Servidor do escritório (decisão do dono, 03/12/2026; plano em `docs/plano-servidor-do-escritorio.md`, lotes A–D, todos
  feitos): roda no computador do escritório (`adv servidor`, nativo ou Docker); a IA automática anda até o próximo
  portão e para (nada sai sem a advogada, com teto de gasto); edição completa pelo painel por papel, com histórico e
  lixeira. Lote B feito na 0.86.0 (regras acima: "Cadastro pelo painel", "Editar, excluir e a lixeira", "Ajustes editáveis").
  Lote A feito: `adv servidor` (`lib/escritorio/servidor.mjs`, teste `servidor`) liga e religa painel + executor + Lia
  (porta 8788; chave só no ambiente da Lia, nunca no do painel); as rotinas continuam no agendador do sistema.
  Lote D feito (0.87.0): a Lia no Windows (`instalar-windows.ps1 -ComLia`, `adv servidor lembretes`), escutando só em
  `127.0.0.1` (`LIA_HOST`), HTTPS pelo Tailscale Funnel só para `/webhook` (decisão do dono, 03/12/2026; o destino
  repete `/webhook`). Testes `servidor` e `windows`.
  0.88.0: avisos "Pedido para você" e "Automação pausada" no sino; o revisor opina na etapa assumida
  (`ARQUIVOS_DA_ASSUMIDA`, `adv/opiniao-do-revisor.md`); CNPJ do contratado (`cnpjValido`, aceita o alfanumérico);
  o contato do WhatsApp apagado a pedido da pessoa não passa pela lixeira (LGPD).
- Segurança da conta (0.89.0; decisão do dono, 03/12/2026: duas etapas opcional para todos; regras em
  `docs/painel-web-stack.md`, seção 4): `painel-web/servidor/duas-etapas.mjs` (TOTP sem dependência), `acesso.mjs`
  (passo pendente no login, `usarCodigo`, `sessoesDe`), ações `conta_*` e `usuario_duas_etapas_desligar` em
  `servidor/usuarios.mjs`, rota `/api/conta/seguranca` (nunca o segredo). Teste `duas-etapas`.
  "Esqueci minha senha" (0.148.0; regras em `docs/painel-web-stack.md`, seção 4): `/esqueci` com código de recuperação
  da senha (ação `conta_codigos_senha`, `criarAcesso().recuperar`), sem e-mail nem SMS; não desliga as duas etapas.
  Teste `recuperar-senha`.
  Lote C feito (0.85.0): portões com aprovar, devolver (para a IA ou para uma pessoa, com motivo) e assumir
  (`lib/escritorio/portoes.mjs`; `DECISOES_VIABILIDADE`/`DECISOES_PORTAO`/`AGENTE_QUE_REFAZ` = `referencias/escritorio.md`,
  teste `aprovacoes`); automações `GATILHOS`/`LIMITES_AUTOMACAO`/`ETAPAS_DA_IA`/`CORRECOES_AUTOMATICAS`
  (`lib/escritorio/automacoes.mjs` = `referencias/automacoes.md`, teste `automacoes`), desligadas por padrão, só a
  advogada liga (ação `automacoes_config`); o executor roda uma automática de cada vez, depois dos pedidos das pessoas.
- Modelos editáveis (decisão do dono, 03/12/2026; regras em `modelos/pecas/LEIA-ME.md`, "Modelos do escritório";
  `lib/escritorio/modelos-escritorio.mjs`, `adv peca modelo`, teste `modelos-escritorio`): a cópia do escritório
  (`<escritório>/modelos/`) vale no lugar da do plugin, que nunca muda; versões em `modelos/.versoes/`, etiquetas e
  arquivados em `modelos/modelos.json`. Só a advogada edita (rota `/api/modelo/salvar`, texto pela entrada padrão;
  ações `modelo_novo|_original|_etiquetas|_arquivar`). Peça e pacote já gerados não mudam.
  Editor em folha (0.128.0): `painel-web/publico/folha-md.js` converte Markdown ⇄ blocos sem perda (teste `folha-md`,
  servido em `ESTATICOS` e embutido no protótipo). Papel timbrado (pedido do dono, 06/12/2026; `lib/escritorio/timbrado.mjs`,
  `adv peca timbrado`, rotas `/api/timbrado*`, ações `timbrado_*`, só a advogada; teste `timbrado`): imagem A4 + margens,
  na folha e no Imprimir / salvar PDF; o texto e o envio ao ZapSign não mudam. 0.129.0 (UX do editor do LíderHub):
  quebra de página e assinatura arrastável como blocos do `folha-md.js` (o arquivo guarda a linha `____ QUEM`), timbrado
  com posição fundo|cabecalho|rodape e tamanho p|m|g (`POSICOES`/`TAMANHOS` = `modelos/pecas/LEIA-ME.md`).
- "Copiar comando" virou "Rodar" (decisão do dono, 03/12/2026; tabela em `referencias/escritorio.md`, "O que o painel
  roda e o que fica no terminal"): ações `agenda_novo`, `prazo_lancar`, `contratacao_gerar`, `assinatura_preparar`,
  `peca_nova`, `simular` (`--sem-gravar`) e `rotina_rodar` (só a advogada). Pastas, chaves, envio ao ZapSign e o que usa
  chave ficam no terminal. Teste `painel-web-acoes`.
- Gestão (decisão do dono, 04/12/2026; `docs/plano-organizacao-do-painel.md`): a seção "Operações" virou "Gestão"
  (rotas `#/operacoes/*` iguais) e recebeu Produção, relatório do atendimento, Uso de IA e Automações; backup em
  Gestão › Rotinas; "Escritório" no trilho virou "Início"; o Funil é item de Casos; Conversas tem coluna lateral.
- Equipe de IA (decisão do dono, 04/12/2026): seção própria no trilho com Especialistas, Execuções e Automações
  (`#/equipe/…`; os endereços `#/operacoes/…` antigos trocam de lugar). No celular, Gestão sai da barra e fica no menu da conta.
  Item de menu fora da seção do endereço declara `rota`.
  Especialistas seguem a página de agentes do LíderHub (`internos/conhecendomike/referencia-ui/16-…`): lista com busca,
  filtros, versão e menu ⋯; tela com trilho de tópicos com estado (Testar/Mapa, Respostas, Modelos e mensagens,
  Integrações, Ativação, Execuções e feedback) e Avançado (Geral, Processos, Conhecimento, Propriedades). A ficha vem
  dos arquivos do plugin (`painel-web/servidor/equipe.mjs`, `/api/equipe`; no protótipo, embutida); o painel só mostra.
  Teste `painel-web-equipe`.
- Menus recolhíveis (pedido do dono, 04/12/2026): coluna da seção (`adv-coluna-recolhida`, tecla `[`) e trilho de
  tópicos do especialista (`adv-topicos-recolhidos`) viram faixa de ícones; a largura usa `--coluna-menu`, nunca
  `--coluna` (o relatório do funil depende dela).
- Operações (decisão do dono, 03/12/2026): seção no trilho do painel web, a central do escritório. Agora (servidor,
  equipe de IA, automações, rotinas, backup; `problemasDeOperacao` dá o selo do trilho), Rotinas, Execuções e Lixeira,
  que saíram de Ajustes › Acompanhar (`#/config/rotinas|execucoes|lixeira` troca para `#/operacoes/…`). Só a advogada
  roda; a equipe vê. Teste `painel-web-prototipo`.
- Documentos (decisão do dono, 03/12/2026): seção do trilho logo depois de Casos. A organizar (`documento_novo` =
  `contarParaOrganizar`, sem ler conteúdo), Faltando (`documentos_pendentes`; abre a conversa ou copia o pedido: o
  painel não envia ao cliente), Todos (`adv documentos todos` = `documentosDoEscritorio`, rota `/api/documentos/todos`,
  sem conteúdo), Modelos de peças e Contratos (vieram de Casos; `#/casos/documentos|contratos|modelos` troca de lugar).
  Testes `documentos` e `painel-web-prototipo`.
- JavaScript do painel em pedaços (lote 3, 06/12/2026; `painel-web/js/LEIA-ME.md`, teste `js-modular`): edite
  `painel-web/js/NN-*.js` e rode `npm run js`, que monta o `publico/app.js` (nunca edite ele direto). Os pedaços não são
  módulos: juntos são um só bloco `(() => { … })()` com o estado compartilhado; o primeiro abre e o último fecha.
  O que não depende de estado nem de DOM mora em `publico/util.js` (`AdvUtil`, testado no Node: teste `util-painel`); se a
  função lê `D`, `N`, `E`, `LIA` ou o documento, fica nos pedaços.
- Servidor e lib em módulos (0.145.0, teste `modularizacao`): rotas do painel em `painel-web/servidor/rotas/`
  (`escrita` = POST, `leitura` = GET, recebem o contexto do `criarServidor`), ações em `painel-web/servidor/acoes/` por
  assunto (o `acoes.mjs` monta a lista fechada); `caso.mjs` e `marketing.mjs` reexportam `caso-revisao`/`caso-painel` e
  `marketing-equipe`/`marketing-geracao` e guardam as listas de fonte única. Teste que confere código como texto lê pelo
  `testes/dados/fonte-do-painel.mjs`.
- CSS do painel em pedaços (decisão do dono, 06/12/2026; `painel-web/css/LEIA-ME.md`, teste `css-modular`): edite
  `painel-web/css/NN-*.css` e rode `npm run css`, que monta o `publico/estilo.css` (servido, embutido no protótipo e lido
  pelos testes; nunca edite ele direto). A ordem é a cascata: regra nova vai no pedaço da tela, não no fim do último.
- Nunca torne visível outra skill além da `adv`. Método novo: `metodos/<nome>.md`, linha na tabela da porta, atalho
  `skills/<nome>/SKILL.md` (oculto) e linha no `COMECE-AQUI.md` (o teste `coerencia` confere).
