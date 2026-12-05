# ADV no Windows

O ADV roda no Windows 10 e 11 (pedido do dono, 03/12/2026; pacote `adv-<versão>-windows.zip`, guia
`INSTALAR-WINDOWS.md`). Código das diferenças: `painel-web/servidor/plataforma.mjs`, `lib/nucleo/notificar.mjs` e os
ramos `plataforma === 'win32'` de `lib/escritorio/instalacao.mjs` e `configuracao.mjs`. Teste `windows`.

## O que precisa

| Programa | Para quê | Como instalar |
|---|---|---|
| Node 22 ou mais novo | tudo | `winget install OpenJS.NodeJS.LTS` |
| Claude Code nativo (`claude.exe`) | a equipe e o executor do painel | `irm https://claude.ai/install.ps1 \| iex` |
| Git para Windows | o Claude Code roda os comandos no Git Bash | `winget install Git.Git` |
| Poppler (`pdftotext`) | CNIS em PDF (essencial) | `winget install oschwartz10612.Poppler` |
| Tesseract | documento fotografado (recomendado) | `winget install UB-Mannheim.TesseractOCR` |
| whisper.cpp (`whisper-cli.exe`) | ditado (opcional) | versão para Windows, pasta no `Path`; modelo `ggml-base.bin` em `%USERPROFILE%\.local\share\whisper.cpp\models\` |

## O que muda

- **Pastas**: configuração em `%USERPROFILE%\.config\adv`, cache em `%USERPROFILE%\.cache\adv` (as mesmas regras do
  Linux, a partir da pasta do usuário).
- **Executor do painel**: chama o `claude.exe` direto, sem shell (`resolverClaude`). O `claude.cmd` do npm só roda
  por shell, e o pedido da pessoa passaria por ele: o painel recusa e diz como instalar o nativo ou apontar
  `ADV_CLAUDE_BIN`.
- **Regras de permissão** (executor, conversa, Lia, marketing): caminho absoluto em forma POSIX com `//`
  (`C:\Users\x\adv` vira `//c/Users/x/adv/**`). O adv vai no comando com barras normais (`C:/…/adv.mjs`), e as regras
  de Bash liberam só as formas em que ele aparece (`C:/…`, `/c/…`, com e sem aspas). Continua valendo: só o adv, nunca
  outro programa.
- **Caminhos guardados** (inventário de documentos, pacote da contratação, relatório da organização) ficam sempre
  com `/`, para o hash e as comparações serem os mesmos nos dois sistemas.
- **Abrir o painel**: pelo `rundll32 url.dll,FileProtocolHandler` (o `start` do cmd quebraria um endereço com `&`).
  O servidor do painel recebe só as variáveis de que o Windows precisa (`SystemRoot`, `Path`, `TEMP`, `USERPROFILE`,
  `APPDATA`…), nunca chave, token ou senha.
- **Automações**: tarefas do Agendador de Tarefas na pasta `\ADV\`, nos mesmos horários dos timers do Linux
  (`ferramentas/agendamento/instalar-windows.ps1`; `-Remover` tira). O `adv doutor --local` confere pelo `schtasks`.
- **Servidor do escritório** (`adv servidor`, decisão do dono de 03/12/2026): a tarefa `\ADV\servidor` roda
  `adv servidor --fundo` ao entrar no Windows (sem a tarefa, um atalho na pasta Inicializar). Ele liga o painel web com
  o executor e o religa se cair; matar o pai não leva os filhos no Windows, então o `adv servidor parar` encerra cada
  parte pelo próprio pid.
- **Aviso na área de trabalho** (`--notificar`): notificação do Windows pelo PowerShell; o texto vai por variável de
  ambiente, nunca dentro do comando.
- **Ditado**: o `adv ditar` pelo terminal grava com o `arecord`, que só existe no Linux. No Windows, o ditado é pelo
  microfone do painel web (grava no navegador e transcreve com o `whisper-cli`).
- **Backup**: o `tar` que vem no Windows 10 e 11 (`C:\Windows\System32\tar.exe`) faz o `.tar.gz` e respeita o
  `--exclude`.

## O que fica de fora no Windows

- Nada do atendimento: desde o Lote D (0.87.0), a Lia roda no computador do escritório. `instalar-windows.ps1 -ComLia`
  instala a dependência (`npm ci` em `whatsapp\servico`) e agenda os lembretes às 9h (`adv servidor lembretes`, que
  monta o ambiente a partir do arquivo das chaves, no lugar do EnvironmentFile do systemd). O `adv servidor` liga a
  Lia na porta 8788, só em `127.0.0.1`; o HTTPS público é o Tailscale Funnel, só para `/webhook`
  (`tailscale funnel --bg --set-path=/webhook http://127.0.0.1:8788/webhook`: o destino repete o caminho porque o
  Funnel o corta). Guia: `INSTALAR-WINDOWS.md`, "WhatsApp (Lia)".
- Os portais com login (`consultar-portais`) seguem as mesmas regras, pelo navegador.
