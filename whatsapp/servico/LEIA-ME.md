# Serviço B: atendimento pelo WhatsApp (instalação)

Recebe as mensagens do WhatsApp (Cloud API da Meta), atende com o Claude seguindo as regras do ADV
(`referencias/whatsapp.md`) e grava tudo na pasta do escritório: caso, agenda, fila, documentos. **Quem instala e opera é
a conta `claude`** (servidor, tokens e dados reais). A conta `claude1` só desenvolve e testa com o simulador.

## O que é preciso

| Item | Onde | Observação |
|---|---|---|
| Servidor com Node ≥ 22 e HTTPS público | VPS do escritório | A Meta só chama `https://`. Um proxy (Caddy ou Nginx) na frente da porta 8788 |
| App da Meta com o produto WhatsApp | developers.facebook.com | Número **na WhatsApp Business Platform** (não no app comum); o mesmo número não pode estar no app |
| Usuário do sistema e token permanente | Meta Business Suite | Permissões `whatsapp_business_messaging` e `whatsapp_business_management` |
| Forma de pagamento na conta do WhatsApp | Billing Hub | Cobrança por mensagem; mensagens de serviço (resposta a quem escreveu) têm cota grátis mensal |
| Chave da API do Claude | console.anthropic.com | Uso pago por token; o modelo padrão é o `claude-sonnet-5-5` (o mesmo do Atendimento no plugin) |
| Pasta do escritório | `/home/mrson/dados-clientes/<escritório>/` | Com `atendimento/config.json` preenchido (modelo em `../config-exemplo.json`) |

## No computador do escritório (Windows)

Desde o Lote D (0.87.0), a Lia pode rodar no computador do escritório: o `adv servidor` a liga com o painel, as chaves
vêm do arquivo das chaves e o HTTPS vem do Tailscale Funnel (só `/webhook`). Passo a passo: `INSTALAR-WINDOWS.md`,
seção "WhatsApp (Lia)". Os lembretes rodam pela tarefa das 9h (`adv servidor lembretes`).

A Lia escuta só em `127.0.0.1` (o túnel ou o proxy na mesma máquina chegam por ele). Proxy em outra máquina:
`LIA_HOST=0.0.0.0`.

## Instalar

```bash
cd <adv>/whatsapp/servico && npm install --omit=dev
# variáveis: no arquivo das chaves, ~/segredos/adv.env; se não existir, `adv chaves --gerar` cria o modelo com todas as APIs
# (sem valores, permissão 600) em <escritório>/chaves/adv.env, fora do backup. O painel aponta para o que existir.
ADV_ESCRITORIO=/home/mrson/dados-clientes/<escritório>
WHATSAPP_TOKEN=…            WHATSAPP_PHONE_NUMBER_ID=…
WHATSAPP_APP_SECRET=…       WHATSAPP_VERIFY_TOKEN=<texto que você inventa>
ANTHROPIC_API_KEY=…         TZ=America/Maceio      PORTA=8788
# WHATSAPP_GRAPH_VERSAO=v23.0   (confira a versão vigente no changelog da Graph API)
# WHISPER_MODELO=/opt/whisper/ggml-small.bin   (áudio; ou ADV_TRANSCRICAO com outro comando)
```

Serviço do systemd (`/etc/systemd/system/adv-whatsapp.service`):

```ini
[Unit]
Description=ADV atendimento WhatsApp
After=network-online.target
[Service]
EnvironmentFile=<o caminho que adv chaves mostra>
WorkingDirectory=<adv>/whatsapp/servico
ExecStart=/usr/bin/node servidor.mjs
Restart=on-failure
User=<usuário sem privilégios>
[Install]
WantedBy=multi-user.target
```

Na Meta: **WhatsApp > Configuração > Webhook**: URL `https://<domínio>/webhook`, token de verificação =
`WHATSAPP_VERIFY_TOKEN`; assine o campo **messages**. Confira `https://<domínio>/saude`.

Modelos de mensagem (para lembretes e para retomar fora da janela de 24 h): envie para aprovação os JSON de
`../modelos-meta/` (categoria Utilidade). Lembretes (consulta, retomar e, com `lembrete_compromisso`, perícia/avaliação/audiência 7 e 1 dia antes):
`node lembretes.mjs --seco` para ver, depois o timer `adv-lembretes` (`ferramentas/agendamento/`) ou cron diário.

## Dois números (canais)

Desde a 0.131.0 (Lote 2 do plano dos dois WhatsApps), um serviço atende vários números. Cada número é um **canal** em
`atendimento/config.json`, gravado por `adv whatsapp canal` (lista: `adv whatsapp canais`):

```bash
adv whatsapp canal --id marketing --provedor meta --funcao marketing --phone-number-id <id do número na Meta> --numero "+55 …"
adv whatsapp canal --id atendimento --provedor evolution --funcao atendimento --instancia <instância da Evolution> --numero "+55 …"
```

- **Credenciais:** as mesmas variáveis de sempre. Um app da Meta (`WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET`,
  `WHATSAPP_VERIFY_TOKEN`) para os números oficiais e um servidor da Evolution (`EVOLUTION_API_URL`, `EVOLUTION_API_KEY`,
  `EVOLUTION_WEBHOOK_TOKEN`) para os não oficiais. Com canais, `WHATSAPP_PHONE_NUMBER_ID` e `EVOLUTION_INSTANCE` saem do
  arquivo das chaves: cada número tem o seu na configuração.
- **Webhooks:** a Meta chama `/webhook` (o mesmo para todos os números do app; o canal sai do `phone_number_id`) e a
  Evolution chama `/webhook/evolution/<EVOLUTION_WEBHOOK_TOKEN>` em cada instância (o canal sai da instância). Mensagem de
  número ou instância que não é canal é ignorada.
- **Sem canais**, o serviço funciona como antes: um número só ("principal"), pelo arquivo das chaves.
- Mudou um canal: reinicie o serviço (ou o `adv servidor`).

## Áudio e documentos

- **Áudio:** instale `ffmpeg` e o whisper.cpp (`whisper-cli`) e um modelo multilíngue (`ggml-small.bin` é um bom
  equilíbrio; o `base` serve para testar) e defina `WHISPER_MODELO`. O áudio é transcrito no servidor e apagado.
- **Documentos:** `pdftotext` (poppler-utils) e `tesseract` com o idioma `por` (`tesseract-ocr-por`). Sem eles, o
  documento é guardado e a equipe lê.

## Antes de abrir para todos

1. **Avaliação:** `cd avaliacao && node avaliar.mjs --juiz --relatorio resultados/avaliacao.md` com o modelo real. Prazo,
   transferência, documentos e limites precisam passar 100%, e a média do juiz ser ≥ 4. Corrija e rode de novo.
   Inclui os cenários por tipo de cliente (categoria `persona`: qualificado, manda tudo de uma vez, foto escura,
   sem direito aparente, medo de golpe, outra área, já é cliente).
2. **A IA faz o cliente:** `node avaliar.mjs --cliente-ia --relatorio resultados/cliente-ia.md`. Um segundo modelo
   (`claude-haiku-5-5`), no papel de cada persona de `personas.json`, conversa com a Lia e manda os anexos fictícios
   (foto do RG, CNH, comprovante, CNIS; `testes/fixtures/gerar-anexos.mjs`). Todas as personas precisam passar.
   Sem rede, `--modelo-falso` valida só o laço (teste `ensaio-lia`).
3. Converse do celular da equipe: primeiro contato, prazo, pedido de pessoa, documento antes e depois da autorização,
   áudio, "parar".
4. Combine quem olha a fila (`adv whatsapp fila`, e o relatório do dia) e em quanto tempo.

## Como funciona por dentro

`servidor.mjs` confere a assinatura, responde 200 na hora, enfileira por número e chama `atender()`
(`ferramentas/lib/atendimento/atendente.mjs`): guardas determinísticas → Claude com ferramentas (ficha, prazo, horários,
agendamento, documentos, autorização, chamar pessoa) → conferência da resposta → envio. A cada minuto, envia proposta e
contrato aprovados (`adv whatsapp aprovar`) e as respostas da equipe pelo painel web (`adv whatsapp enviar`, depois do
minuto de desfazer) se a janela de 24 h estiver aberta. Chave trocada no arquivo (pelo painel local ou à mão) só vale
aqui depois de reiniciar o serviço. Os logs não guardam o texto das
mensagens; o texto fica só em `atendimento/whatsapp/<contato>/` na pasta do escritório.

Por que Messages API e não Managed Agents: as ferramentas mexem nos arquivos do escritório, no servidor do escritório, e
o histórico com dado de saúde fica só ali (LGPD), sem sessão guardada fora.
