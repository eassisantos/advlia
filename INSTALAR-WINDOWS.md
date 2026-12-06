# Instalar o ADV no Windows (instalação nativa do plugin)

> **Atenção (este repositório):** o `adv-docker` roda no Windows **pelo WSL2 com Docker**, em `INSTALAR-WSL.md`.
> Os instaladores `.ps1` abaixo são da **instalação nativa do plugin** e só funcionam a partir do pacote do repositório
> `plugin-claude/adv` (que tem `.claude-plugin/marketplace.json`). Não rode `scripts\instalar-windows.ps1` a partir daqui.


Windows 10 ou 11. Regras e diferenças em `referencias/windows.md`.

## 1. Programas (PowerShell, uma vez)

```powershell
winget install OpenJS.NodeJS.LTS            # Node 22 ou mais novo
winget install Git.Git                      # o Claude Code usa o Git Bash
irm https://claude.ai/install.ps1 | iex     # Claude Code nativo (claude.exe)
winget install oschwartz10612.Poppler       # CNIS em PDF
winget install UB-Mannheim.TesseractOCR     # documento fotografado (recomendado)
```

Feche e abra o PowerShell para o `Path` novo valer.

## 2. Plugin

1. Confira o pacote: `(Get-FileHash adv-<versão>-windows.zip -Algorithm SHA256).Hash` deve ser igual ao do
   `adv-<versão>-windows.zip.sha256`.
2. Descompacte numa pasta própria, sem espaço no caminho, por exemplo `C:\adv\plugin`:
   `Expand-Archive adv-<versão>-windows.zip C:\adv\plugin`
3. Instale (confere os programas, registra o marketplace `adv-local` e instala o plugin; rodar de novo atualiza):
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\adv\plugin\scripts\instalar-windows.ps1
   ```

## 3. Configuração (nada aqui é segredo)

```powershell
node C:\adv\plugin\ferramentas\adv.mjs config --oab <número>/<UF> --advogado "Nome que assina" --escritorio D:\Escritorio
node C:\adv\plugin\ferramentas\adv.mjs config --backup E:\Backup-ADV      # outro disco
node C:\adv\plugin\ferramentas\adv.mjs indices atualizar
node C:\adv\plugin\ferramentas\adv.mjs doutor --local
```

## 4. Automações (vigia e backup)

```powershell
powershell -ExecutionPolicy Bypass -File C:\adv\plugin\ferramentas\agendamento\instalar-windows.ps1
```

Cria as tarefas em `\ADV\` no Agendador de Tarefas (intimações de hora em hora nos dias úteis, movimentos, prazos,
direitos e o backup às 22h30) e a tarefa `servidor`, que liga o servidor do escritório ao entrar no Windows: o painel
web com o executor da equipe fica sempre no ar e volta sozinho se cair (`adv servidor estado` mostra; `adv servidor
parar` desliga). Para tirar tudo: o mesmo comando com `-Remover`.

## 5. Usar

Abra o navegador em `http://127.0.0.1:8787` (o servidor do escritório já deixa o painel no ar), ou digite `/adv` no
Claude Code. No primeiro acesso, o painel pede para a advogada criar a senha. Teste antes com o
escritório fictício: `node C:\adv\plugin\testes\dados\escritorio-de-teste.mjs $env:TEMP\adv-teste`.

O ditado pelo terminal (`adv ditar`) é só do Linux; no Windows, use o microfone do painel.

## 6. WhatsApp (Lia), opcional

A Lia atende o WhatsApp deste computador: o `adv servidor` a liga junto do painel. O WhatsApp (Meta) só chama endereço
`https://` público; o **Tailscale Funnel** faz isso sem abrir porta no roteador e expõe **só** `/webhook`. O painel nunca
fica na internet. Quem faz: a pessoa da conta que guarda as chaves.

1. **Chaves** (o valor é pedido no terminal; nunca em argumento): para cada uma, `node C:\adv\plugin\ferramentas\adv.mjs
   chaves --definir <NOME>` com `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`,
   `WHATSAPP_VERIFY_TOKEN` (um texto que você inventa) e `ANTHROPIC_API_KEY`.
2. **Atendimento**: no painel, Ajustes › Atendimento (nome do escritório, advogada, horário).
3. **Dependência e lembretes**: `powershell -ExecutionPolicy Bypass -File C:\adv\plugin\ferramentas\agendamento\instalar-windows.ps1 -ComLia`.
   Ele instala a dependência da Lia (`npm ci`), agenda os lembretes às 9h e religa o servidor. No fim, mostra se a
   Lia ligou ou o que falta (o mesmo aparece em Ajustes › Atendimento › A Lia no WhatsApp).
4. **Túnel**: `winget install Tailscale.Tailscale`, entre na conta do Tailscale do escritório e rode:

   ```powershell
   tailscale funnel --bg --set-path=/webhook http://127.0.0.1:8788/webhook
   tailscale funnel status
   ```

   O destino repete `/webhook` de propósito: o Funnel corta o caminho antes de repassar. Na primeira vez, o Tailscale
   mostra um link para liberar o HTTPS e o Funnel na conta. O endereço fica `https://<computador>.<tailnet>.ts.net/webhook`.
5. **Prova** (antes de ir à Meta), trocando pelo seu endereço e pelo seu `WHATSAPP_VERIFY_TOKEN`:

   ```powershell
   curl.exe "https://<computador>.<tailnet>.ts.net/webhook?hub.mode=subscribe&hub.verify_token=<o seu>&hub.challenge=123"
   curl.exe -i "https://<computador>.<tailnet>.ts.net/"
   ```

   O primeiro devolve `123`. O segundo **não** pode mostrar o painel (erro ou página vazia). Se o primeiro der 404,
   o caminho chegou errado: confira o destino com `tailscale funnel status`.
6. **Meta**: no app do WhatsApp, Webhook com o endereço acima e o mesmo token de verificação; assine `messages`.

Para tirar a Lia da internet: `tailscale funnel --set-path=/webhook off` (confira com `tailscale funnel status`). A Lia
escuta só em `127.0.0.1`: sem o túnel, nada de fora chega a ela.
