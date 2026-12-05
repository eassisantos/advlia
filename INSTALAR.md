# Instalar o ADV

Pacote do plugin ADV (advocacia previdenciária) para o Claude Code. Conteúdo: 15 agentes, 22 métodos, 40 referências,
19 modelos de peça + 6 documentos de contratação, calculadora `adv` (41 comandos), servidor MCP `adv-dados` (13 ferramentas)
e o painel web do escritório (`/adv`, em qualquer diretório, abre http://127.0.0.1:8787). Node ≥ 22, sem dependências.
Este guia é o do Linux; no Windows, o pacote próprio (`npm run pacote:windows`) traz o `INSTALAR-WINDOWS.md`.

## Quem instala

Instalar muda a configuração da conta do Claude. Pela regra das contas desta máquina, a conta `claude1` não altera a própria
configuração: **a instalação é da conta `claude` (casos reais) ou do dono pelo `/config`**. A conta `claude` é também a
que opera casos reais, porque só ela acessa `/home/mrson/dados-clientes/`.

## Em qualquer conta (atalho)

O plugin não depende de conta: configuração e cache ficam em `~/.config/adv` e `~/.cache/adv` (as mesmas para todas as
contas da máquina) e o caminho do plugin vem de `CLAUDE_PLUGIN_ROOT`. O que é por conta é só o **registro** do plugin.
Quem pode alterar a configuração (a conta `claude` ou o dono) instala em uma ou mais contas de uma vez:

```
scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude   # contas citadas
scripts/instalar-em-conta.sh                                # a conta do terminal atual
```

Rodar de novo atualiza. Instalar numa conta não dá acesso a dados reais: isso continua sendo decidido pela permissão
das pastas (`dados-clientes/`), não pelo plugin.

## Passos

1. Confira o pacote: `sha256sum -c adv-<versão>.zip.sha256`.
2. Descompacte numa pasta própria (ex.: `~/plugins/adv/`): `unzip adv-<versão>.zip -d ~/plugins/adv`.
3. No terminal da conta que vai usar:
   ```
   claude plugin marketplace add ~/plugins/adv
   claude plugin install adv@adv-local
   ```
   Não há mais painel ao lado da conversa (`/adv-painel`); o painel do escritório é o painel web (`/adv`). Se o plugin
   `adv-painel` separado ainda estiver instalado de uma versão antiga: `claude plugin uninstall adv-painel@adv-local`.
4. Pré-requisito do CNIS em PDF: `sudo apt install poppler-utils` (o `pdftotext`). Para o ditado local (`adv ditar`):
   `alsa-utils` (o `arecord`) e o whisper.cpp (`whisper-cli`) com o modelo `ggml-base.bin` em
   `~/.local/share/whisper.cpp/models/` (ou `adv config --ditado-modelo <arquivo>`).
5. Configuração (nada aqui é segredo):
   ```
   node ~/plugins/adv/ferramentas/adv.mjs config --oab <número>/<UF> --advogado "Nome que assina" --escritorio /home/mrson/dados-clientes/escritorio
   node ~/plugins/adv/ferramentas/adv.mjs indices atualizar
   node ~/plugins/adv/ferramentas/adv.mjs doutor
   ```
   O primeiro usuário do painel web é a advogada (as outras pessoas ela cadastra pelo próprio painel):
   ```
   node ~/plugins/adv/painel-web/servidor.mjs usuario novo advogada --nome "Nome" --papel advogada --escritorio /home/mrson/dados-clientes/escritorio
   ```
6. Teste no Claude: "ADV, verificar"; depois gere o escritório de teste (`node ~/plugins/adv/testes/dados/escritorio-de-teste.mjs /tmp/adv-teste`)
   e peça "ADV, faz o planejamento do caso `/tmp/adv-teste/casos/2026-001-joana`". Apague `/tmp/adv-teste` no fim.

## Painel web (`/adv`)

Digitar `/adv` sozinho liga o painel web do plugin (`painel-web/`, sem instalar nada além do Node), se ainda não estiver
no ar, e abre http://127.0.0.1:8787 no navegador, sem chamar o modelo; `/adv <pedido>` chama a equipe. O painel é o do
escritório de `adv config --escritorio` e precisa do primeiro usuário (passo 5). Abrir o Claude Code não liga painel
nenhum. O painel antigo em Next.js (porta 3333, `adv config --painel-web`) não é mais usado.

O painel que o `/adv` liga **já vem com o executor da equipe** (o [Rodar agora] da aba Equipe) e com o motor das
automações, como o `adv servidor`. O computador precisa do `claude` com login feito; só a advogada roda, um pedido por
vez, com teto de gasto e tempo, e as automações em si ficam desligadas até ela ligar. Para o `/adv` ligar sem o
executor: `adv config --painel-executor nao`. Se o painel já estava no ar sem o
executor, o `/adv` avisa: feche esse painel e digite `/adv` de novo (quem estiver no painel precisa entrar outra vez).

No computador do escritório, o painel pode ficar sempre no ar com `adv servidor --fundo` (painel com o executor e, com o
WhatsApp pronto, a Lia; religa o que cair). `adv servidor estado` mostra o que está no ar; `adv servidor parar` desliga.

## Ao ligar o Claude Code: organizar a pasta casos/ (opcional)

**Vem desligado** (move arquivos): ligue com `adv config --organizar-ao-ligar sim`. Ligado, ao abrir o Claude Code na
pasta do escritório (ou numa subpasta), o gancho `ao-ligar` do plugin organiza o escritório sem IA (`adv organizar`):
a pasta `00-entrada/` é onde se solta tudo o que chega sem dono; pasta de cliente com o benefício no nome ("Joana Silva -
BPC") vira caso, arquivo solto na pasta de um caso vai para `documentos/00-recebidos/`, arquivo solto em `casos/` vai para
`00-entrada/`. Só move, nada é apagado; relatório em `relatorios/organizacao-AAAA-MM-DD.md`. Os documentos que esperam
classificação vão para a conversa, e o Claude oferece o Organizador documental.
Ver o plano sem mexer: `adv organizar --seco`; para organizar uma vez, `adv organizar`.

## Rotina automática (opcional, na conta `claude`)

Vigia (intimações do DJEN, movimentos do DataJud, prazos em risco) e backup como timers do systemd do usuário:
`bash ~/plugins/adv/ferramentas/agendamento/instalar.sh` (`--remover` tira). Horários e opções em
`ferramentas/agendamento/LEIA-ME.md`.

Abertura do dia nos dias úteis às 7h (intimações do DJEN → prazos → agenda → relatório do dia):

```
0 7 * * 1-5  cd /home/mrson/dados-clientes/escritorio && claude -p "/adv:rotina-do-escritorio" --permission-mode acceptEdits >> rotinas.log 2>&1
```

Só leitura e contas, sem o Claude: `node ~/plugins/adv/ferramentas/adv.mjs intimacoes --registrar && node ~/plugins/adv/ferramentas/adv.mjs dia --gravar`.

## Atualizar

Gere o pacote novo na pasta do projeto (`npm run pacote`), descompacte por cima e rode `claude plugin marketplace update
adv-local` e `claude plugin update adv@adv-local`. Todo janeiro: teto, salário mínimo e `ANO_TABELAS`
(`ferramentas/lib/nucleo/tabelas.mjs`), e `adv indices atualizar` todo mês.

## Segurança

Nenhum segredo no pacote. A chave do DataJud é a pública do CNJ (troque por `ADV_DATAJUD_CHAVE` se o CNJ mudar). Casos
reais nunca entram na pasta do plugin; os exemplos são fictícios.
