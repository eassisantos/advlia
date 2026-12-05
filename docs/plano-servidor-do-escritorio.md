# Plano: servidor do escritório (painel editável, IA automática, Lia no WhatsApp)

Decisões do dono (03/12/2026):

1. **Onde roda:** no computador do escritório (os dados ficam no escritório), ligado o tempo todo.
2. **IA automática:** prepara tudo sozinha; nada sai sem a aprovação da advogada. Com teto de gasto.
3. **Edição:** tudo editável pelo painel, por papel (advogada: tudo; equipe: o operacional), com histórico
   (quem, quando, de/para) e lixeira com restauração.

O painel é a tela de todos. A IA trabalha por trás (provocada pelo pedido ou disparada pelo que chega) e entrega
para a advogada aprovar. A Lia atende no WhatsApp quando ele está conectado.

## Arquitetura

Um processo só, `adv servidor`, liga as quatro partes. O mesmo comando roda nativo (Windows: tarefa ao entrar;
Linux: systemd) ou dentro do Docker. O Docker é uma das formas de instalar, não a única: no Windows, o pacote
nativo (0.83.0) continua sendo o caminho mais simples.

| Parte | Hoje | No servidor |
|---|---|---|
| Painel web + executor | `painel-web/servidor.mjs --executor`, porta 8787 | igual, sempre ligado |
| Relógio das rotinas | systemd timers / Agendador de Tarefas | relógio interno (vigia, backup, lembretes), mesmos horários de `ferramentas/agendamento/` |
| Observador | não existe | novo (Lote C) |
| Lia no WhatsApp | `whatsapp/servico/servidor.mjs`, **porta padrão 8787 (a mesma do painel)** | porta própria (8788) |

### Docker (para quem preferir)

- `compose.yaml` com um serviço (`adv servidor`) e a pasta do escritório montada do computador (*bind mount*):
  a advogada continua vendo e soltando arquivos na pasta pelo Explorador. Sem volume anônimo para dados de cliente.
- Imagem: Node 22 + Claude Code + o plugin; a dependência do WhatsApp (SDK da Anthropic) só nessa parte.
- Login do Claude para o executor: token (`claude setup-token`) como *secret* do Docker, nunca na imagem nem no
  compose versionado.
- Portas publicadas só em `127.0.0.1`; o acesso da equipe na rede local é pelo `--rede --https` do painel.
- **WhatsApp:** o webhook precisa de HTTPS público. Um túnel (ex.: Cloudflare Tunnel) expõe **só** `/webhook` do
  serviço da Lia; o painel nunca fica exposto na internet.
- **Cuidados conhecidos:**
  - No Windows (Docker Desktop/WSL2), mudança de arquivo feita pelo Explorador numa pasta montada não chega ao
    contêiner como evento: o observador usa varredura periódica (ex.: a cada 30 s), não `fs.watch`.
  - Colar chave pelo painel exige acesso pelo próprio computador (`pedidoLocal`). Dentro do Docker, o acesso chega
    pelo endereço da ponte, então a tela recusa. Chave entra por `docker compose exec adv adv chaves --definir`
    (pela entrada padrão, como hoje). A regra não é afrouxada.

## Lotes

### Lote A: `adv servidor` — feito na 0.84.0

O computador do escritório é Windows (dono, 03/12/2026): o caminho é o nativo; o Docker fica para depois, se um dia
houver um servidor Linux. Feito: `adv servidor` (painel + executor + Lia quando pronta; religa com espera de 1 s a
60 s; estado em `.painel-web/servidor.json`; `estado`, `parar`, `--fundo`, `--seco`), Lia na porta 8788, tarefa
`\ADV\servidor` ao entrar no Windows (ou atalho na pasta Inicializar), `adv doutor --local` confere. O relógio interno
das rotinas não entrou: no Windows elas já estão no Agendador de Tarefas.

Previsto antes (fica para um servidor Linux):


- Comando `adv servidor` que sobe painel + executor + relógio (+ Lia, se configurada), com saúde em
  `/saude` e reinício de cada parte que cair.
- Porta padrão da Lia muda para 8788 (conflito com o painel).
- `Dockerfile`, `compose.yaml`, `docs/servidor-docker.md`; teste com o escritório de demonstração (fictício).
- Instalação no computador real, token e túnel: conta `claude` / dono.

### Lote B: edição completa por papel, com histórico e lixeira — feito na 0.86.0

Feito: dados pessoais na ficha para a advogada, dados do escritório e do contratado em Ajustes (rota só dela), editar e
excluir anotação, prazo, compromisso e documento (renomear, mover), excluir caso para a lixeira, `adv lixeira`
(restaurar; apagar de vez só a advogada) e o `historico.jsonl` do caso e do escritório. Não há CNPJ no cadastro do
escritório hoje; o contato do WhatsApp continua com o apagar de antes (palavra APAGAR).


Muda regras atuais (ver `CLAUDE.md`, "Cadastro pelo painel" e "Ajustes editáveis"):

- Advogada vê e edita os campos pessoais na tela (hoje só "preenchido" ou 2 últimos dígitos). Equipe continua sem
  ver os pessoais.
- Dados do escritório (CNPJ, endereço, e-mail) vão para os Ajustes, só a advogada. Pasta e chaves continuam fora da
  tela (chave: colar sim, ver nunca).
- Editar e excluir anotação, prazo, compromisso, documento (renomear, mover de caso), contato e caso.
- Histórico único (`historico.jsonl` do caso e do escritório): quem, quando, o quê, de/para. O que é aprovado com
  hash continua caindo se o conteúdo mudar.
- Excluir vai para `.lixeira/` com restauração; apagar de vez só a advogada, na lixeira (pedido de eliminação de
  dados, LGPD). A lixeira entra no backup.
- Continua passando tudo pelo `adv` (lista de ações do painel), para valer o mesmo histórico no terminal.

### Lote C: IA automática (observador) — feito na 0.85.0

Feito: `adv automacoes` (`lib/escritorio/automacoes.mjs`, regras em `referencias/automacoes.md`), laço no servidor do
painel (`painel-web/servidor/automacoes.mjs`, ligado pelo `adv servidor`), execução automática no executor, portões com
aprovar/devolver/assumir (`lib/escritorio/portoes.mjs`) e, no painel, Ajustes › Automações, Assumir e Devolver com
destino. Desligado por padrão: a advogada liga.


Regra de ouro: **a IA anda até o próximo portão e para.** A decisão da advogada no portão é o gatilho da etapa
seguinte.

| Chega | A IA faz sozinha | Para em |
|---|---|---|
| Pasta de cliente em `00-entrada/` ou `casos/` | `adv organizar` (vira caso), triagem | Portão 1 (viabilidade) |
| Arquivo em `documentos/00-recebidos/` | organizador documental (tipo, titular, data, legibilidade) e analista documental (`vinculos.json`) | o que falta vira pedido de documento |
| `vinculos.json` novo ou mudado | calculista (regras, data provável, RMI), revisor | Portão 1 / 2 |
| Portão aprovado | estrategista → contrato (contratação) → redator (parecer, peça) → revisor | Portão seguinte / aprovação do pacote |

- Mesma fila do executor, um por vez; o pedido de uma pessoa passa na frente do automático.
- Espera o caso "assentar" (ex.: 2 min sem arquivo novo) antes de disparar.
- Não refaz o que já foi feito com as mesmas entradas (hash das entradas).
- Teto de gasto por dia e por caso; passou, o automático pausa e avisa no sino.
- Liga e desliga por gatilho na tela (Ajustes > Automações), só a advogada. Tudo aparece em Execuções.
- Revisor REPROVADO volta uma vez para quem fez; reprovou de novo, vai para a advogada com o motivo.
- Nada protocola, assina, aprova portão nem manda mensagem ao cliente, ao INSS ou à Justiça.

#### Portões: aprovar, devolver ou assumir (decisão do dono, 03/12/2026)

Hoje o portão 1 só aceita aceitar/recusar/planejar, e o "devolver" dos portões 2 e 3 só registra a decisão: nada
volta de fato para ninguém. No Lote C, os três portões passam a ter as mesmas três saídas (mais recusar e planejar,
só no portão 1):

| Saída | O que acontece |
|---|---|
| Aprovar (aceitar no 1, assinar no 3) | o caso segue; a IA começa a etapa seguinte |
| Devolver, com motivo | a advogada escolhe na hora: **refazer pela IA** (vira pedido automático para o especialista que preparou, com o motivo; o revisor confere de novo antes de voltar ao portão) ou **passar para uma pessoa da equipe** (pedido para ela, com aviso no sino) |
| Assumir | a advogada pega a etapa: a IA para de mexer **só naquela etapa** do caso (o resto segue: vigia, prazos, outras etapas); o painel mostra "com a advogada". Ao terminar, ela **aprova direto** (com o SHA-256 do que ela escreveu) ou **devolve à equipe** (a IA volta dali em diante) |

- Sobre o que ela mesma escreveu, o revisor roda, mas **não bloqueia**: ela vê o parecer e decide.
- Toda saída vai para `aprovacoes[]` com quem, quando, o motivo e o SHA-256, como hoje; a fonte única continua sendo
  `PORTOES`/`DECISOES_PORTAO` (`lib/escritorio/caso.mjs` = `referencias/escritorio.md`, teste `aprovacoes`).

### Lote D: Lia no servidor — feito na 0.87.0

Feito: `instalar-windows.ps1 -ComLia` (dependência e lembretes às 9h), `adv servidor lembretes`, a Lia só em
`127.0.0.1`, o túnel pelo Tailscale Funnel só para `/webhook` (decisão do dono, 03/12/2026) com a prova pela
verificação da Meta, e a situação da Lia em Ajustes › Atendimento. Falta, no computador real (conta `claude`): as
chaves, o túnel e o cadastro do webhook na Meta.


- Lia sobe junto do `adv servidor` quando o WhatsApp está configurado; túnel só para `/webhook`.
- Documento que o cliente manda pela conversa cai em `00-recebidos/` do caso e entra no Lote C.

## Ordem sugerida

A → C → B → D. O A é a base de tudo; o C depende do executor ligado o tempo todo; o B é independente e pode
andar em paralelo; o D depende do A.
