# Auditoria do uso do Claude — ADV 0.150.0 (07/12/2026)

Nada no código foi alterado. Testes com o `claude` 2.1.339 real usaram só pastas e dados fictícios (cerca de US$ 0,75 de
uso desta conta). Não há chave da API aqui: o que depende dela vem de simulação ou da documentação, e está marcado.

Marcas: **[real]** medido com o `claude` real · **[sim]** reproduzido com modelo simulado · **[doc]** documentação
oficial · **[código]** lido no código, não reproduzido.

## Críticos

**C1. Os 15 especialistas não funcionam no Claude Code** [real]
`agents/*.md` está no formato do Antigravity (`tools: [read_file, run_command, …]`, sem `model:`/`effort:`), desde a
0.124.0. O Claude Code não conhece esses nomes.
- Conversa com especialista no painel: sobe sem ferramenta nenhuma e não lê o caso (respondeu "SEM FERRAMENTA").
- Pedido à equipe: o subagente é recusado (`would be spawned with zero tools — refusing`). A execução termina como
  sucesso, e o executor fecha o pedido como feito (`executor.mjs`, `finalizar`) [código]. Sem subagente, não há revisor
  independente.
- Modelo: `redator` (Opus) e `relacionamento` (Haiku) rodaram em Sonnet, o padrão da conta.
- Comparação: com `plugin-claude/adv` (formato certo), leu o arquivo, em Haiku.
- A cópia 0.148.0 instalada nesta conta e a imagem Docker têm o formato quebrado.
- O teste `coerencia` **exige** esse formato; o `CLAUDE.md` do projeto diz o contrário.
- Correção: `agents/` no formato do Claude Code; se o `agy` ainda for necessário, gerar a variante no empacotamento.

**C2. O atendente do WhatsApp deve falhar em toda mensagem com a API real** [doc]
17 ferramentas `strict` com 20 parâmetros de tipo união (`["string","null"]`); o limite é 16 por requisição
(platform.claude.com/docs/en/build-with-claude/structured-outputs, "Schema complexity limits"). O esperado é erro 400,
e o contato receber o texto de falha. Os testes usam o modelo falso. `plugin-claude/adv` tem os mesmos 20.
- Confirmar na conta `claude`: `node whatsapp/servico/simulador.mjs` (sem `--modelo-falso`, com a chave).
- Correção: tirar `strict` de `registrar_dados_contrato` (as entradas já são conferidas no código) ou trocar os nulos por
  texto vazio; teste que conte os limites.

**C3. Pela API, recusa ou resposta cortada viram "concluída"** [sim]
`agente-api.mjs`: qualquer `stop_reason` diferente de `tool_use` marca sucesso. `refusal` (resposta vazia) e
`max_tokens` (texto pela metade) deram `estado: concluida`, e o pedido é fechado. `max_tokens` é 4096, com o raciocínio
do modelo dentro: uma peça não cabe.

## Altos (segurança)

**A1. `Grep` lê fora do escritório** [real]
`Glob` e `Grep` estão liberados sem caminho (pedido, conversa, Lia, marketing). `Read` fora foi negado; `Grep` devolveu
o mesmo conteúdo. Vale para qualquer arquivo que o usuário do processo leia e não esteja negado; no Docker,
`/run/secrets/*` não está na lista de negados (não testei dentro do container).
- Correção testada: tirar `Glob`/`Grep` de `--allowedTools` e declará-los em `--tools`. Fora: negado; dentro: funciona.

**A2. A conversa não fica restrita ao caso** [real]
Leu `casos/<outro>/` e um arquivo de `.painel-web/`: o que está na pasta de trabalho já vem liberado para leitura.
- Correção provável (não testada): rodar a conversa com `cwd` na pasta do caso.

**A3. A execução herda a configuração de quem roda o painel** [real]
Sem `--setting-sources` nem `--strict-mcp-config`: entraram 174 ferramentas MCP desta conta (Notion, Supabase etc.),
além de plugins, `CLAUDE.md`, ganchos e regras `allow` (aqui a lista está vazia; na conta `claude` não conferi). A mesma
pergunta custou US$ 0,209 assim e US$ 0,040 isolada.
- Correção: isolar e declarar o MCP `adv-dados` com `--mcp-config` (o isolamento também o retira).

**A4. Pedido: lê o escritório inteiro e tem `WebFetch`** [código]
Um texto malicioso num documento de cliente poderia mandar dados para um endereço externo, e a automação "Documento
recebido" roda sozinha. Não tentei explorar.
- Correção: sem `WebFetch` no pedido automático; `WebFetch` só em domínios oficiais.

**A5. Chave no ambiente passa na frente do login** [real, com chave falsa]
O CLI avisa que a chave tem precedência. No Docker, o `entrypoint.sh` exporta `ANTHROPIC_API_KEY` (do segredo) e o
executor repassa o ambiente inteiro: "Claude CLI primeiro" vira API paga, e os demais segredos vão junto.
- Correção: montar o ambiente do `claude` sem chaves (como o `ambienteMinimo` do `abrir-painel-web`).

## Médios

**WhatsApp**
- M1. Segunda tentativa repete efeitos [sim]: se a resposta é barrada depois de `agendar_consulta`, a consulta fica
  gravada e o cliente ouve "esse horário não está livre". O mesmo caminho conta objeção duas vezes [código].
- M2. "Eu garanto que vai dar certo" passa pela guarda [sim]: o padrão pega `garantido|garantimos|garantir`, não
  `garanto`.
- M3. Sem teto de gasto nem limite por contato, e o `usage` é descartado: qualquer número gera custo que o "Uso de IA"
  não mostra. Cada chamada leva ~41 mil caracteres de instruções e ~13 mil de ferramentas; o cache dura 5 min [código].
- M4. Texto da pessoa (nome, resumo, dados) e o que saiu de documento entram em mensagem `role: system`, o canal do
  operador [código].
- M5. Mudar a configuração (voz, roteiros) altera o início de uma conversa já gravada com blocos de raciocínio; pode dar
  400 e o histórico não é refeito [doc/código].

**API própria do painel** [código]
- M6. Sem cache de prompt, sem nova tentativa em 429/529, sem `effort` (o Opus 5.5 usa `medium`; a tabela pede `high`).
- M7. Cortes sem aviso: leitura para em 301 linhas ou 32 mil caracteres; busca olha só os 60 primeiros arquivos e pode
  responder "Nenhuma ocorrência"; PDF e imagem são lidos como texto.
- M8. A expressão de busca vem do modelo e roda no processo do painel (pode travá-lo).

**Painel e Docker**
- M9. O pedido não passa `--model`: o coordenador roda no modelo padrão da conta [real].
- M10. Marketing no Docker não roda: o plugin `ema` não está na imagem, e o CLI responde `--agent … not found`
  [real o erro; imagem lida no Dockerfile].
- M11. Só a automação tem teto por dia; pedidos manuais, conversas e Lia, só por execução (US$ 5) [código].

## Termos de uso (decisão do dono; não é parecer jurídico)

code.claude.com/docs/en/legal-and-compliance permite que o usuário entre no Claude Code sem modificação com a própria
assinatura, inclusive hospedado. Também diz que desenvolvedores de produtos devem usar chave de API, não podem
"intermediar" credenciais ou tokens, e que quem embute o Claude Code aceita os Termos Comerciais. O login pelo painel
(0.150.0, feito por mim sem essa conferência) repassa o código de autorização ao CLI, e as automações usam a assinatura
sem pessoa presente. Para escritório com dados de clientes, a chave de API (termos comerciais) é o caminho mais seguro.

## O que está certo

Nunca usa `bypassPermissions`; comandos do `adv` em lista fechada; `chaves/` negada; assinatura do webhook conferida;
risco à vida tratado antes do modelo; atendente trata `refusal` e `max_tokens`; IDs e preços dos modelos conferem.

## Ordem sugerida

1. 0.150.1: C1, C2, C3, A1, A3, A5 (com teste que use o `claude` real para C1 e A1).
2. 0.151.0: A2, A4, M1, M2, M3.
3. Depois: demais médios.

Até a 0.150.1, não confiar em resposta de especialista nem em pedido marcado como feito pelo painel.

## Situação na 0.150.1 (08/12/2026)

Reverificado no `claude` real com os argumentos do executor, dados fictícios e uma chave falsa no ambiente (custo de
cerca de US$ 0,21).

| Achado | Situação | Como foi conferido |
|---|---|---|
| C1 especialistas sem ferramenta | **corrigido** | conversa do redator: Opus, lê o caso; pedido: coordenador em Sonnet chama o `relacionamento`, que roda em Haiku e lê o caso |
| C2 20 uniões no strict | **corrigido no código**; falta a prova com chave real | teste `atendimento` conta 16 ou menos; conta `claude`: `node whatsapp/servico/simulador.mjs` sem `--modelo-falso` |
| C3 recusa e corte como "concluída" | **corrigido** | teste `painel-web-agente-api` e a reprodução de antes (agora `erro`) |
| A1 `Grep` fora do escritório | **corrigido** | negado na conversa e no pedido |
| A2 conversa lê outros casos | **corrigido** | roda na pasta do caso; outro caso e `.painel-web` negados |
| A3 configuração da conta | **corrigido** | 0 conectores na conversa, só os 13 do ADV no pedido (antes 174) |
| A5 chave na frente do login | **corrigido** | `apiKeySource: none` com a chave no ambiente do painel |
| A4 pedido lê o escritório e acessa a web | **parcial** | web só em `*.jus.br`, `*.gov.br`, `*.leg.br`; ler o escritório inteiro continua (o coordenador trabalha com caminhos a partir do escritório) |
| M1 nova tentativa repete ferramentas | **corrigido** | teste novo no `atendimento` |
| M2 "garanto" | **corrigido** | mesmo teste |
| M6 API sem cache, nova tentativa e esforço | **corrigido** | teste `painel-web-agente-api` |
| M7 cortes silenciosos, M8 expressão do modelo | **corrigido** | aviso de corte; busca por texto |
| M9 pedido sem `--model` | **corrigido** | `MODELO_COORDENADOR` |
| M3 WhatsApp sem teto nem registro de uso, M4 dados em `role: system`, M5 configuração e histórico com raciocínio, M11 teto por dia fora das automações | **corrigido na 0.151.0** | testes `atendimento` e `painel-web-executor` |
| M10 marketing sem o `ema` | **corrigido na 0.151.0** no computador; no Docker, montar a pasta do `ema` em `/ema` | teste `painel-web-executor`; falta a prova no container |
| A4 pedido lê o escritório | **corrigido na 0.151.0** | `claude` real: outro caso negado em Read, Grep, Write e no `adv` |
