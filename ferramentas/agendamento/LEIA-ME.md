# Agendamento das automações do ADV

A vigia (`adv vigia`) busca intimações no DJEN, movimentos no DataJud e prazos em risco, e grava os alertas em
`<escritorio>/vigia/`. O painel e o relatório do dia mostram os alertas; com `--notificar`, o sistema avisa também
(`notify-send`), mesmo com o Claude Code fechado. Regras: `referencias/vigia.md`.

**Quem instala:** a conta `claude`, que tem os dados reais (escritório e OAB configurados em `adv config`). A conta de
produção só prepara e testa com dados fictícios.

## Windows

No Windows as mesmas automações viram tarefas do Agendador de Tarefas (pasta `\ADV\`, mesmos horários da tabela
abaixo): `powershell -ExecutionPolicy Bypass -File ferramentas\agendamento\instalar-windows.ps1` (`-Remover` tira).
Conferir: `adv doutor --local`. O mesmo instalador põe a tarefa `servidor`, que liga o servidor do escritório
(`adv servidor --fundo`: painel web com o executor e, com o WhatsApp pronto, a Lia) ao entrar no Windows; se o Windows
recusar a tarefa sem administrador, fica um atalho na pasta Inicializar. Os lembretes do WhatsApp ficam no servidor
do atendimento. Referência `windows`.

## Instalar (systemd do usuário, Linux)

```bash
adv config --escritorio <pasta do escritório> --oab 123456/UF   # se ainda não estiver
adv config --backup <pasta em OUTRO disco>                       # destino do backup (cifrado, de confiança)
bash ferramentas/agendamento/instalar.sh                         # vigia (3 timers) + backup
bash ferramentas/agendamento/instalar.sh --whatsapp-env <arquivo.env>   # + lembretes pelo WhatsApp
loginctl enable-linger "$USER"                                   # roda mesmo sem sessão aberta (uma vez)
```

O arquivo `.env` dos lembretes fica com os segredos da conta (nunca no projeto) e tem `ADV_ESCRITORIO`,
`WHATSAPP_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`. Antes, aprove na Meta o modelo `whatsapp/modelos-meta/lembrete_compromisso.json`
(categoria Utilidade) e confira com `ADV_ESCRITORIO=<pasta> node whatsapp/servico/lembretes.mjs --seco`.

Conferir: `systemctl --user list-timers 'adv-*'` e `journalctl --user -u 'adv-*' -n 50`.
Rodar agora: `systemctl --user start adv-vigia@intimacoes`. Remover: `bash ferramentas/agendamento/instalar.sh --remover`.

| Timer | Quando |
|---|---|
| `adv-vigia-intimacoes` | dias úteis, de hora em hora, 7h05 a 20h05 |
| `adv-vigia-movimentos` | todo dia, 6h40 |
| `adv-vigia-prazos` | dias úteis, 8h, 12h e 16h (avisa também backup atrasado há mais de 36 h) |
| `adv-vigia-direitos` | dias úteis, 7h10: aposentadoria que chega, decadência, prescrição, cessação, revisão do BPC, CadÚnico, procuração |
| `adv-backup` | todo dia, 22h30: `adv backup` (conferido, 14 mais novos) |
| `adv-lembretes` | todo dia, 9h: avisos de consulta, perícia, avaliação social, audiência e entrevista rural (7 e 1 dia antes) |

## Sem systemd (cron)

```cron
5 7-20 * * 1-5  node /caminho/do/adv/ferramentas/adv.mjs vigia intimacoes --notificar
40 6 * * *      node /caminho/do/adv/ferramentas/adv.mjs vigia movimentos --notificar
0 8,12,16 * * 1-5 node /caminho/do/adv/ferramentas/adv.mjs vigia prazos --notificar
30 22 * * *     node /caminho/do/adv/ferramentas/adv.mjs backup --notificar
0 9 * * *       cd /caminho/do/adv/whatsapp/servico && set -a && . /caminho/dos/segredos/adv.env && node lembretes.mjs
```

## Primeira vez

1. `adv vigia movimentos` uma vez à mão: grava a linha de base dos processos (sem alertas).
2. `adv vigia intimacoes --dias 10 --so-marcar`: registra as comunicações já conhecidas como vistas, sem abrir prazo
   provisório nem alerta (as já tratadas pelo escritório). Daí em diante, só as novas.
3. `adv vigia alertas` mostra o que foi avisado nas últimas 24 horas.
4. `adv backup` uma vez à mão e `adv backup verificar <arquivo>`; para restaurar, `tar -xzf <arquivo> -C <pasta>`.
