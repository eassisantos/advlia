# Painel web do ADV

Painel do escritório no navegador, no computador e no celular. Node 22, **sem dependências** (`node:http`), HTML e JS
estáticos sem build. Lê tudo pelo `adv … --json` e nunca pelos arquivos do escritório. Não envia mensagem ao cliente.
Demanda e decisões: `docs/painel-web-demanda.md`; stack: `docs/painel-web-stack.md`.

| Fase | Situação |
|---|---|
| 0. Protótipo | `prototipo/` (veja o LEIA-ME de lá): 4 telas com dados fictícios embutidos |
| 1. Leitura | **feita**: login, funil por etapa (Kanban, Lista e Relatório, com o período por entrada ou encerramento), fila e conversa do WhatsApp, ficha do caso com documentos, prazos e histórico, intimações do DJEN que a vigia leu (o painel não consulta a rede), e Ajustes só para ler: escritório (`adv config`), pessoas e papéis, metas e limites |
| 2. Aprovações e ações | **feita**: aprovar, decidir e devolver com o hash da tela (só a advogada), assumir, devolver e resolver no WhatsApp, sugestão de resposta, anotar e remarcar (um caso ou em lote), registro das decisões. Ainda pelo `adv`: novo caso, organizar documentos, resumo |
| Hoje | **feita**: a tela de entrada, com os números do dia, "Foco agora" (até 3 itens) e cartões de prazos, agenda, avisos ao cliente, WhatsApp, aprovações, ações vencidas, vigia, metas e próximas ações; o que está vazio vira "Em dia" |
| Agenda e produção | **feitas**: agenda de 14 dias (compromissos, prazos fatais e próximas ações por dia; confirmar data da vigia, avisos de 7 e 1 dia, realizado, conferir e cumprir prazo, prévia e envio ao Google Agenda) e produção (etapas x limite e meta, gargalo, atrasados, prazos, desfechos, onde os casos esperam, vazão, retrabalho, IA) |
| 3. Alertas | a fazer: SSE, sons por tipo, estado de assinatura e de backup |

O `/adv` continua abrindo o painel-claude (Next.js, `adv config --painel-web`) até o teste na conta `claude`
(`docs/painel-web-teste-conta-claude.md`). Depois, só a conversa com a equipe (Claude) e as configurações editáveis
ficam no painel-claude.

## Ver com dados fictícios

```bash
node painel-web/servidor.mjs --demo        # monta um escritório fictício numa pasta temporária e mostra a senha
```

Abra http://127.0.0.1:8787 e entre com `advogada` e a senha mostrada no terminal.

## Usar no escritório (conta `claude`)

Primeiro o roteiro de teste: `docs/painel-web-teste-conta-claude.md`. Para conferir os números do painel com os do `adv` no
escritório (só contagens, sem nome de cliente; sai 1 se diferem):

```bash
node painel-web/servidor.mjs conferir --escritorio <pasta>
```

```bash
node painel-web/servidor.mjs usuario novo daysianna --nome "Dra. …" --papel advogada   # pede a senha (10+ caracteres)
node painel-web/servidor.mjs usuario novo recepcao --nome "…" --papel equipe
node painel-web/servidor.mjs                       # escritório do adv config; ou --escritorio <pasta>
```

- **Usuários:** ficam em `<escritorio>/.painel-web/usuarios.json` (0600), com senha em `scrypt`. Para listar ou remover:
  `usuario listar`, `usuario remover <login>`.
- **Sessão:** só em memória, por 12 h; reiniciar o servidor desconecta todo mundo. O cookie é `HttpOnly` e
  `SameSite=Strict`. Cinco senhas erradas bloqueiam o login por 15 minutos.
- **Celular:** `--rede` abre na rede local. Sem HTTPS, a senha passa aberta: ponha atrás de `tailscale serve` ou Caddy
  e passe `--https` (o cookie ganha `Secure`). Nunca abra a porta para a internet.
- **Log:** só método, caminho, status, login e tempo. Nada de consulta, nome, conversa ou id de caso.
- **Executor da equipe** (desligado por padrão): `--executor [--orcamento 5] [--tempo-maximo 30]`. Na aba Equipe do
  caso, a advogada clica em [Rodar agora] num pedido da fila e o servidor roda `claude -p` com o plugin ADV, na pasta do
  escritório, com o login do Claude Code de quem ligou o servidor. Um pedido por vez; `--permission-mode dontAsk` com
  ferramentas mínimas (grava só na pasta do caso, Bash só o `adv`); para no limite de gasto (US$) ou de tempo; [Parar]
  cancela. O andamento fica em `<escritorio>/.painel-web/execucoes/`. Com `--rede`, só com `--https`. Precisa do
  comando `claude` no computador (ou `ADV_CLAUDE_BIN`). Casos reais: só na conta `claude`.

## Como funciona

| Caminho | O que faz |
|---|---|
| `GET /entrar`, `POST /entrar`, `POST /sair` | login e logout (origem conferida; `/sair` exige o token CSRF da sessão) |
| `POST /api/executar`, `POST /api/executar/cancelar`, `GET /api/execucoes`, `GET /api/execucao` | executor da equipe: rodar e parar um pedido (só a advogada, CSRF), listar e ler o andamento |
| `GET /api/painel` | `adv painel --web --json` → casos, contatos, aprovações, intimações, configuração (sem chave) e usuários (login, nome e papel) (cache de 4 s, um processo por vez) |
| `GET /api/conversa?contato=c-…` | `adv whatsapp conversa`, `peca modelos --ver`: só contato que está no último painel |
| `POST /api/acao` | grava pela lista fechada de `servidor/acoes.mjs` (cada uma é um comando `adv`; `--por` é quem está logado). Exige origem, `X-CSRF` e `Idempotency-Key`; uma escrita por vez; a mesma chave devolve a mesma resposta por 10 min |
| `GET /api/caso?id=…` | `adv caso status` + `documentos conferir` + `documentos listar`: só caso que está no último painel, sem os dados do cliente |
| `GET /api/marketing`, `GET /api/marketing/campanha?id=…`, `GET /api/marketing/midia?campanha=…&arquivo=…` | `adv marketing listar`, `opcoes` e `ver`; a mídia só pelo caminho que o `adv marketing ver --midia` devolve, dentro da pasta da campanha |
| `POST /api/marketing/midia?campanha=…&anuncio=…&versao=…` | o arquivo (JPG, PNG, MP4 ou MOV) vai a um temporário em `.painel-web/envios/` e entra pelo `adv marketing midia` (tipo pelo conteúdo, tamanho, versão); origem e `X-CSRF`; o temporário sai em seguida |
| `GET /` e estáticos | `publico/` (o mesmo `app.js` do protótipo, em modo servidor) |

O erro sai sempre como `{code, message, details}`, sem a saída do `adv`. A CSP não aceita script embutido nem de fora.

| Arquivo | O quê |
|---|---|
| `servidor.mjs` | HTTP, sessão, login e troca de senha, linha de comando; despacha para `servidor/rotas/` |
| `servidor/rotas/comum.mjs` | limites, tipos, CSP, sprite, origem local e cookies (o `servidor.mjs` reexporta `PORTA_PADRAO`, `CSP`, `pedidoLocal`) |
| `servidor/rotas/escrita.mjs` | rotas `POST` (ações, modelo, proposta padrão, mídia, timbrado, documento, Lia, executor); devolve `NAO_TRATADO` para o que não é dela |
| `servidor/rotas/leitura.mjs` | rotas `GET` (`/api/painel`, caso, conversa, equipe, marketing, lixeira…), só pelo `adv … --json` |
| `servidor/adv.mjs` | lista fechada de leituras do `adv`, ids conferidos |
| `servidor/modelo.mjs` | do JSON do `adv` para o que a tela usa |
| `servidor/acoes.mjs` | o que o painel grava: `aprovar`, `devolver` (só advogada), `whatsapp` (assumir, devolver, resolver), `sugestao`, `anotar`, `remarcar`, `agenda` (confirmar, avisado, feito), `prazo` (conferir, cumprir), `google` (prévia; enviar só a advogada) |
| `servidor/acoes/*.mjs` | as ações por assunto (`portoes-e-whatsapp`, `caso-e-edicao`, `agenda-pedidos-e-ajustes`, `rodar-e-integracoes`, `marketing`) e as validações comuns (`comum`); o `acoes.mjs` monta a lista fechada e confere o papel |
| `servidor/acesso.mjs` | usuários, senhas, sessões, bloqueio |
| `servidor/presenca.mjs` | Online agora: quem fez pedido nos últimos 150 s e o status escolhido, só em memória (`/api/online`) |
| `demonstracao.mjs` | escritório fictício (pela `lib/` do ADV) |
| `publico/` | front: `app.js`, `estilo.css`, `tokens.css` (provisório, a identidade virá do EDM), `nomes.json`, `icones.json` |

Testes:
- `painel-web-prototipo` confere os nomes e o contraste do front e se o HTML gerado está em dia;
- `painel-web-servidor` compara os números servidos com o `adv painel` e confere o login, o CSRF, os ids e o log;
- `painel-web-acoes` cobre o que grava: o registro é igual ao do terminal, os papéis, o hash vencido, a
  `Idempotency-Key` e as guardas da sugestão.

| Ação | O que o `adv` faz |
|---|---|
| Aprovar ou decidir | `caso decidir`, `caso aprovar --portao 2\|3` ou `peca contratacao --aprovar`, sempre com o `--hash` da tela: arquivo que mudou é recusado e a tela relê |
| Devolver | portões 2 e 3: `caso aprovar --decisao devolver`; viabilidade e pacote: anotação no caso |
| WhatsApp | `whatsapp assumir`, `devolver` ou `resolver` (a conversa assumida é de quem assumiu; a advogada pode tomar); a sugestão passa pelas guardas do atendimento. **O painel nunca envia mensagem**: a sugestão é para a equipe copiar |
| Anotar e remarcar | `caso anotar` e `caso proxima`, em um caso ou em até 50 marcados |
| Agenda | `agenda confirmar` (data lançada pela vigia), `agenda avisado --quando 7d\|1d`, `agenda feito` |
| Prazo | `caso conferir`, `caso cumprir [--protocolo]` |
| Google Agenda | `agenda google enviar` (prévia: só mostra o plano); com `--confirmar`, só a advogada. Vai só tipo, apelido e local; nada é apagado |
