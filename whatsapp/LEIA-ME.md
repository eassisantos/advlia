# Atendimento pelo WhatsApp

Dois caminhos com as mesmas regras (`../referencias/whatsapp.md`, fonte no código `../ferramentas/lib/atendimento/regras.mjs`).
Método de uso: `../metodos/whatsapp.md` (atalho `/adv:whatsapp`).

| Pasta / arquivo | O que é |
|---|---|
| `config-exemplo.json` | Dados do escritório para `<escritorio>/atendimento/config.json` |
| `servico/` | **Caminho B**: servidor do webhook, simulador, lembretes e roteiros de avaliação (instalação em `servico/LEIA-ME.md`) |
| `modelos-meta/` | Modelos de mensagem para aprovar na Meta (lembrete de consulta, retomar atendimento, lembrete de compromisso) |
| `adv whatsapp meta` | **Caminho A**: gera a configuração do agente de IA da Meta em `<escritorio>/atendimento/meta/` |

O plugin (`adv whatsapp …`) nunca envia mensagem: só o serviço B, instalado pela conta `claude`, envia, e só para quem
escreveu ao escritório.
