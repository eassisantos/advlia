# Roteamento: quem faz, em que modelo, com que esforço

Fonte única: a tabela abaixo. `agents/*.md` está no formato do Claude Code (`tools: Read, Write, …`, `model:` e
`effort:` iguais aos da tabela): o formato do Antigravity (`tools: [read_file, …]`, sem modelo) fazia o Claude Code
subir o agente sem ferramenta nenhuma e no modelo da conta (auditoria de 07/12/2026). O teste `coerencia` compara cada
agente com a tabela. Para mudar a tabela, atualize também `skills/adv/SKILL.md` se necessário.

Coordenador: nos pedidos da fila do painel, `sonnet` (`MODELO_COORDENADOR` em `painel-web/servidor/executor.mjs`); cada
especialista chamado por ele roda no modelo e no esforço da tabela.

## Agentes por modelo

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| estrategista | opus | high | decide via, pedidos e risco do caso: erro aqui custa o caso |
| revisor | opus | high | última barreira antes do advogado; precisa achar o que os outros não viram |
| pesquisador-jurisprudencia | opus | high | citação errada ou inventada é o maior risco de IA na advocacia |
| redator | opus | high | a peça é o que vai a juízo; argumentação e precisão |
| analista-documental | sonnet | high | leitura minuciosa de CNIS e CTPS, com a calculadora; precisão de dados |
| organizador-documental | sonnet | medium | lê imagem e PDF para dizer tipo, titular e data; regras fechadas, o `adv` move e confere |
| especialista-tempo-especial-rural | sonnet | high | enquadramento técnico por período e prova rural ano a ano |
| especialista-incapacidade-bpc | sonnet | high | grupo familiar, renda e prova médica: muitos detalhes, regras claras |
| especialista-salario-maternidade | sonnet | medium | regras fechadas, calculadora faz a conta |
| calculista | sonnet | medium | roda os comandos e explica os números; não faz conta de cabeça |
| triagem | sonnet | medium | entrevista estruturada com roteiro |
| contratacao | sonnet | medium | preenche modelos e calcula proposta dentro de limites éticos |
| financeiro | sonnet | medium | roda `adv atrasados` e confere valores |
| atendimento | sonnet | medium | primeiro contato: identifica prazo correndo e urgência (prazo perdido não tem conserto); mensagens-modelo |
| relacionamento | haiku | low | mensagens de andamento e avisos a partir de modelos |

Regra de bolso: **opus** onde há julgamento jurídico ou risco de inventar; **sonnet** onde há análise com regras claras e
calculadora; **haiku** onde há só texto a partir de modelo, sem decisão de risco (relacionamento). Nenhum agente faz conta: todos usam o `adv`.

## Fora da equipe de agentes: a Lia

A Lia é a assistente do painel web (`painel-web/servidor/lia.mjs`). Não é agente de `agents/`, então fica fora da tabela
acima. Esta linha é a fonte única do modelo dela; o teste `coerencia` confere com `MODELO_LIA` do código. Ela não tem
esforço fixo (o padrão do CLI). Só consulta: não grava (ver `referencias/lia.md`).

| Assistente | Modelo | Esforço | Por quê |
|---|---|---|---|
| lia | sonnet | padrão do CLI | conversa sobre o escritório inteiro e só consulta; análise de fundo vai para o especialista |

## Divisão do trabalho: três camadas

O que a máquina faz sozinha não vai para agente; o que é decisão não vai para máquina nem para agente.

| Camada | Quem | Faz | Não faz |
|---|---|---|---|
| 1. Automático (sem pedido) | `adv vigia`, lembretes, backup, painel, atendimento do WhatsApp | intimações e prazo provisório, movimentos, agenda A CONFIRMAR, prazos em risco, datas do direito, avisos de compromisso ao cliente, pré-consulta, rascunho do CNIS recebido | decidir, escrever peça, falar fora dos modelos aprovados |
| 2. Equipe (agentes) | os 15 agentes abaixo, chamados pelo coordenador | ler, analisar, calcular com o `adv`, redigir, revisar | protocolar, assinar, enviar, decidir pelo advogado |
| 3. Advogado | a pessoa | portões (aceitar, estratégia, protocolo), conferência de prazo, assinatura, envio | — |

### Pedidos do painel web

Quem pede à equipe pelo painel web deixa o pedido no caso (`adv caso pedir`) e escolhe quem faz (decisão do dono,
02/12/2026): a equipe, por um método (`--metodo`, o coordenador chama os especialistas e a revisão), ou um especialista
só (`--agente`, `AGENTES_DA_EQUIPE` = os agentes das frentes, sem coordenar nem chamar outros). Ele roda de dois jeitos: alguém cola o
texto no Claude Code, ou, com o servidor ligado com `--executor` (decisão do dono, 02/12/2026; pelo `adv servidor` ou pelo
`/adv`, que liga com ele por padrão desde a 0.108.0; `adv config --painel-executor nao` tira), a advogada clica em
[Rodar agora] na aba Equipe e o servidor roda `claude -p` com o plugin (`painel-web/servidor/executor.mjs`): um pedido
por vez, `--permission-mode dontAsk` com ferramentas mínimas (roda na pasta do caso; lê e grava só nela e lê o plugin,
Bash só os comandos do `adv` da lista abaixo, MCP `adv-dados`, pesquisa web), `--max-budget-usd` (padrão US$ 5) e tempo máximo (30 min), regras no
system prompt (não protocola, não envia mensagem, não aprova portão). Teto de gasto por dia, somando pedidos, conversas,
Lia, marketing e automações: `ADV_TETO_DIA_USD` ou `--teto-dia` (padrão US$ 30; 0 = sem teto); cada execução leva no
máximo o que resta. O texto traz o método, o caso e o fechamento: ao
terminar, a sessão roda `adv caso pedido --caso <pasta> --id <id> --feito --por "ADV"` (se não fechar e terminar bem, o
executor fecha). Pedido que não se aplica: `--cancelar`. Métodos aceitos: `METODOS_DA_EQUIPE` em `lib/escritorio/equipe.mjs`.

**Automações** (Lote C, 03/12/2026; `referencias/automacoes.md`): com a advogada tendo ligado em Equipe de IA › Automações,
o servidor roda `adv automacoes passo` a cada minuto e manda ao executor (`rodarAutomatico`) os pedidos de origem
`automacao` ou `devolucao`: as mesmas ferramentas, regras e limites, **uma automática de cada vez**, no fim da fila (o
pedido de uma pessoa passa na frente), marcada como automática e contada no teto do dia. Pedido para uma pessoa
(`--pessoa`, devolução no portão) nunca vai para a IA: o executor recusa.

### Conversa com um especialista

Na aba Equipe do caso a advogada escolhe um especialista e conversa com ele (pedido do dono, 02/12/2026; padrão do
painel do assistente do LíderHub: [Nova conversa], [Histórico], [Copiar], "Pensou por … · N consultas" recolhível e
confirmação antes de mudar algo). Cada pergunta é uma vez do mesmo executor (mesma fila, só a advogada, só com
`--executor`, mesmo limite de gasto e tempo): `claude -p --agent adv:<especialista>`, com o modelo e as instruções do
agente, `--session-id` na primeira pergunta e `--resume` nas seguintes. Só consulta (`ferramentasDaConversa`): lê a pasta
do caso e o plugin, Bash só o `adv` com os comandos de `COMANDOS_DE_CONSULTA`, sem Write, Edit nem Agent; regras em
`regrasDaConversa`. O que precisar ser feito volta como "Proposta de pedido:", e a advogada põe na fila pelo botão
[Pôr na fila…] (vira pedido a esse especialista). As conversas ficam em `.painel-web/conversas/` (dado do escritório).

No Marketing (lote 2, 02/12/2026) o mesmo executor chama um agente do plugin **ema** numa campanha do escritório:
`claude -p --agent ema:<copywriter|diretor-arte-peca|auditor>` (`TAREFAS_EQUIPE`, referência `marketing`), com o plugin
ema de `ADV_EMA_DIR`, da pasta ao lado do adv ou do instalado na conta (sem ele, o painel recusa e diz o que fazer; no
Docker, a pasta é montada em `/ema`). Ferramentas (`ferramentasDoMarketing`): lê
`marketing/escritorio/` e as referências do adv, grava só em `equipe/` da campanha, sem Bash, rede nem subagente; regras em
`regrasDoMarketing`. O pedido (prompt) vem do `adv marketing equipe <id> --pedido`. Nada entra na campanha sem a pessoa
escolher na tela. O modelo e o esforço são os do agente do EMA.

### Lia, a assistente do painel

A Lia (pedido do dono, 02/12/2026; regras em `referencias/lia.md`) roda no mesmo executor: `claude -p --model sonnet`,
sem `--agent` (não é agente da equipe), `--session-id` na primeira pergunta e `--resume` nas seguintes. Só consulta
(`ferramentasDaLia` em `painel-web/servidor/lia.mjs`): lê casos, atendimento, relatórios, intimações e o plugin; Bash só
o `adv` com `COMANDOS_DA_LIA`; `--gravar`, `--registrar`, `--confirmar`, `--enviar`, Write, Edit e a web negados
(`--disallowedTools`). O que precisar ser feito volta como proposta (`anotar`, `remarcar`, `pedido`), que a pessoa
confirma na tela pela ação comum do painel, e expira em 15 minutos. Análise jurídica de fundo ela devolve à equipe.

### Claude CLI primeiro, API depois

Pedido do dono (07/12/2026). O executor chama o `claude`; se ele falhar **antes de responder** (sem login, limite, erro ao
iniciar), sem ferramenta usada e com gasto abaixo de US$ 0,05, e houver chave, repete pela API com o que sobrou do limite.
Cancelamento, tempo esgotado e limite do pedido não repetem. Sem CLI instalado, vai direto à API. Cada execução guarda o
`caminho` (`cli` ou `api`). Numa conversa, o CLI só retoma a própria sessão se a última resposta veio dele; senão abre
outra e leva o histórico no pedido.

### O que o pedido à equipe pode

Lista fechada, igual no CLI e na API (`COMANDOS_DO_PEDIDO`): `caso` status, resumo, exigencias, arquivos, ler, anotar,
pendente, proxima, prazo, processo, cliente, contrato, beneficio, etapa, agente, pedido; `documentos` listar, conferir,
organizar; `peca` modelos, nova, contratacao; `cnis ler`, `revisao preconferir`, `agenda add`; as calculadoras e consultas,
`ajuda`. `intimacoes` só com `--processo`. Nunca `--aprovar`, `--confirmar`, `--enviar`, `--registrar`, `--mesmo-assim`, `--assinado_em`,
`--meio_assinatura`, `--procuracao_em`. `caso.json` e `historico.jsonl` mudam só pelo `adv`. Fica com uma pessoa: decidir e
aprovar portão, conferir e cumprir prazo, excluir, editar, arquivar, abrir pedido, WhatsApp, assinatura, ajustes, lixeira
e backup. Pela API, o `--caso` só pode ser o do pedido.

Pedido e conversa ficam presos ao caso (0.151.0): rodam na pasta dele, e o `adv` recebe `ADV_SO_CASO` e recusa qualquer
caminho fora dela e do plugin (`lib/nucleo/so-caso.mjs`), no CLI e na API. As ferramentas do MCP que alcançam o
escritório (`MCP_FORA_DO_CASO`) ficam negadas. A Lia continua consultando o escritório inteiro.

### O que nenhum modo lê

Chaves (`chaves/`, arquivos `.env`) e dados de acesso do painel (`.painel-web/`) ficam fora de pedido, conversa,
marketing e Lia (0.148.2): no CLI, `LEITURAS_RESERVADAS` em `--disallowedTools`; pela API, `reservado()` em
`servidor/agente-api.mjs`, aplicado a ler, listar, buscar, gravar e aos argumentos do `adv`. A exceção são os anexos da
própria conversa da Lia. Pela API, o `adv` também recusa `--opção=valor`.

### Frentes da equipe

Fonte única: `FRENTES` em `lib/escritorio/equipe.mjs` repete esta tabela (o teste `equipe` compara). Mudou uma, mude a
outra. O painel web mostra a frente de cada caso na aba Equipe.

| Frente | Agentes | Entrega | Começa de |
|---|---|---|---|
| Entrada | atendimento → triagem | `contato.md`, `triagem.md` | `pre-consulta.md` e `documentos/00-recebidos/` quando o contato veio do WhatsApp |
| Decisão | estrategista | `viabilidade.md`, `estrategia.md` | triagem e números do `adv` |
| Contrato | contratacao | `contratacao.md`, `contratos/` | viabilidade aceita |
| Documentos | organizador-documental | `classificacao-documentos.json`, `documentos.json` (inventário), `documentos.md` | `documentos/00-recebidos/` (o que chegou) |
| Prova | analista-documental; especialistas (tempo especial e rural; incapacidade e BPC; salário-maternidade) | `vinculos.json`, `analise-documental.md`, pareceres técnicos | `cnis-rascunho.json` quando já existe |
| Números | calculista; financeiro | `calculo.json`, `planejamento.md`; `atrasados.json`, `financeiro.md` | vínculos conferidos; DIB da estratégia |
| Peça | pesquisador-jurisprudencia → redator | `pesquisa.md`, `pecas/` | teses da estratégia |
| Controle | revisor | `revisao.md` (VEREDITO) | só a peça e as fontes |
| Cliente | relacionamento | `comunicacao.md` | só o que a automação não manda (andamento, resultado, cliente sem canal) |

## Trilhas: o caminho conforme a complexidade

O coordenador escolhe a trilha depois da triagem e registra em `decisoes.md` ("trilha rápida" ou "trilha completa").

| | Trilha rápida | Trilha completa |
|---|---|---|
| Quando | requerimento ou recurso administrativo de BPC, salário-maternidade, incapacidade ou aposentadoria por idade urbana, sem tempo especial ou rural, sem tese controvertida | ação judicial, revisão, tempo especial ou rural, tese controvertida, valor alto, cliente com prazo de decadência perto |
| Decisão | estrategista em uma chamada: tarefa `viabilidade-e-estrategia` (portões 1 e 2 juntos, uma conversa com o advogado) | `viabilidade` antes do contrato e `produzir` (estratégia) depois dos números |
| Pesquisa | pulada (`--pular-motivo "trilha rápida: sem tese a pesquisar"`); se a estratégia listar tese, volta para a completa | pesquisador com as teses |
| Cálculo | só se for aposentadoria | calculista |
| Peça | redator (requerimento, recurso ao CRPS) | redator |
| Revisão | revisor (sempre) | revisor (sempre) |

## Quem atende cada aviso automático

| Aviso (painel, `adv vigia alertas`) | Quem | O quê |
|---|---|---|
| Intimação nova (prazo PROVISÓRIO) | coordenador, método `intimacoes-do-dia`; ato que pede peça → estrategista e redator | prazo real no caso, provisório cumprido, peça se houver |
| Intimação SEM CASO | coordenador | ligar o processo ao caso (`adv caso processo`) ou abrir o caso |
| Sentença ou acórdão | estrategista (`produzir`: recorrer ou não) | recomendação ao advogado; prazo pela intimação |
| Trânsito em julgado; RPV ou precatório | financeiro | atrasados, honorários, repasse |
| Perícia, audiência ou avaliação A CONFIRMAR | coordenador confere a publicação e confirma; preparo com o especialista do benefício | `adv agenda confirmar`; a automação avisa o cliente |
| Aviso de compromisso sem canal ou lembrete que falhou | relacionamento | mensagem para a equipe enviar por outro meio |
| Aposentadoria que chega (APOSENTAR) | calculista (`refazer` com a data de hoje) → estrategista | confirmar a regra e a melhor DER; reabrir o caso |
| Decadência ou prescrição | estrategista | pedir revisão ou ajuizar antes da data |
| Cessação do auxílio | relacionamento (orienta o cliente); a pessoa do escritório pede a prorrogação ao INSS | antes da DCB |
| Revisão do BPC, CadÚnico, procuração | relacionamento | orientar a família ou renovar o documento |
| Backup | pessoa da conta `claude` | conferir disco e agendamento |

## Quem atende cada pedido (o coordenador decide nesta ordem)

1. **Pergunta que um comando responde** (prazo, qualidade de segurado, renda do BPC, janela rural, período da
   maternidade, atrasados, agenda, intimações): rode o comando e responda. **Não chame agente.**
2. **Tarefa de uma função** (ler um CNIS, escrever uma mensagem, revisar uma peça): um agente, com o método curto.
3. **Caso inteiro:** método `caso-completo` (ou o do benefício), com os agentes na ordem das etapas.

## Paralelo: ondas

Cada onda roda junta (os agentes gravam arquivos diferentes); a seguinte só começa quando a anterior termina.

| Onda | Juntos | Depende de |
|---|---|---|
| A | triagem · relacionamento (confirmação da consulta, se o cliente não tem canal automático) | contato |
| B | contratacao · analista-documental (só se o advogado autorizar começar antes da assinatura, registrado em `decisoes.md`; senão, o analista entra depois do contrato) | viabilidade aceita |
| C | especialistas do caso entre si | `vinculos.json` |
| D | calculista · financeiro (estimativa de atrasados para a estratégia, se a DIB já é clara) | especialistas |
| E | pesquisador · financeiro (atrasados da DIB escolhida) · relacionamento (andamento ao cliente) | estratégia aprovada |
| F | redator | pesquisa |
| G | revisor, **sozinho** | peça |

- Nunca em paralelo: estratégia antes da pesquisa; redação antes da revisão; o revisor sempre por último e sozinho.
- No máximo 3 agentes ao mesmo tempo. Vários casos: uma onda de cada caso por vez, as urgências primeiro (prazo, cessação,
  decadência).

## Economia

- Passe a cada agente só os arquivos que ele lê (o agente diz quais); não cole documentos no pedido.
- Retome do que o caso registra (`adv caso status`, `decisoes.md`); não refaça etapa pronta.
- `refazer` muda só o que a reprovação pede. No máximo 2 voltas de revisão; depois, o advogado decide.
- O revisor não recebe a opinião de quem fez: é independência, e também economia de contexto.

## Registro das chamadas (eficiência)

Toda vez que o coordenador chamar um agente num caso (a porta manda ler esta referência para o modelo e o esforço), registra cada chamada de agente num caso: `adv caso agente --caso <pasta> --agente <nome> --modelo
<haiku|sonnet|opus> [--etapa <etapa>]`. O `adv producao` e o painel somam por modelo, agente e etapa (referência
`producao`, seção Eficiência). Isso conta **chamadas**, não custo: o ADV não vê os tokens, e o custo real está na conta do
Claude. Serve para achar onde o modelo maior (opus) está sendo usado a mais do que a tabela acima manda.
