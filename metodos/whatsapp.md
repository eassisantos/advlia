# Método: atendimento pelo WhatsApp

**Quando usar:** configurar, operar ou revisar o atendimento automático pelo WhatsApp, da chegada da pessoa ao contrato.
Regras (o que o agente faz, quando chama uma pessoa, o que nunca diz, LGPD): referência `whatsapp`. Roteiros por assunto (dados, etapas, fora do perfil, base): referência `roteiros-de-atendimento`.

Dois caminhos, com as mesmas regras:

| | A. Agente de IA da Meta | B. Serviço próprio do ADV |
|---|---|---|
| Onde roda | Na Meta (app WhatsApp Business ou API) | Servidor do escritório (`whatsapp/servico/`, conta `claude`) |
| O que faz | Responde, qualifica, transfere | Tudo do A + conta prazo, marca a consulta no caso, recebe documentos com autorização, envia proposta e contrato aprovados |
| Ligação com o ADV | Nenhuma (só o conteúdo gerado) | Grava no caso, na agenda, na fila e no relatório do dia |
| Cuidado | A Meta usa as conversas para melhorar a IA dela: não receber documentos por ali | Custo de mensagens e da API do Claude |

## Configurar

1. Dados do escritório: copie `whatsapp/config-exemplo.json` para `<escritorio>/atendimento/config.json` e preencha
   (nome, advogada, cidade, endereço, horários, horários de consulta). Nesta conta, só dados fictícios.
2. **Caminho A:** `adv whatsapp meta` gera `<escritorio>/atendimento/meta/` (instruções, FAQs, configurações, guia do
   app, roteiro de teste). Revise com a advogada; a conta `claude` aplica (`aplicar-api.sh`) ou alguém cola no app.
3. **Caminho B:** valide com a avaliação (`whatsapp/servico/avaliacao/avaliar.mjs`; aqui com `--modelo-falso`, na conta
   `claude` com o Claude real e `--juiz`); a instalação no servidor é da conta `claude` (`whatsapp/servico/LEIA-ME.md`).

## Operar (todo dia; o relatório do dia já mostra a fila)

- `adv whatsapp fila`: quem espera uma pessoa (🔴 = prazo ou vulnerabilidade). Responda pelo app do WhatsApp.
- `adv whatsapp conversa --contato <id>` antes de assumir; `adv whatsapp assumir` / `devolver` controlam se o agente
  responde naquela conversa.
- `adv whatsapp resolver --contato <id>` tira da fila sem mudar quem conduz; `adv whatsapp caso --contato <id>` abre o
  caso do contato (pasta padrão e origem).
- Sugerir resposta: leia a conversa, escreva a resposta da equipe e grave com `adv whatsapp sugestao --contato <id>
  --texto "…"` (passa pelas guardas da assistente; barrada, reescreva). Ela aparece no painel para a equipe copiar e
  enviar. Nunca envie.
- Proposta e contrato: a advogada escreve (modelos em `modelos/documentos/`) e aprova com
  `adv whatsapp aprovar --contato <id> --proposta <arquivo> --por "<nome>" [--hash <sha256>]`; o serviço envia na janela
  de 24 h. O SHA-256 do arquivo aprovado fica no envio; com `--hash`, um arquivo que mudou depois de lido é recusado.
- Contrato assinado e conferido: `adv whatsapp fase --contato <id> --fase cliente` e siga o método `contratacao`.

## Revisar (semanal)

Leia 5 conversas (`adv whatsapp contatos`, `conversa`): resposta errada, transferência que faltou ou sobrou, pergunta
repetida. Ajuste `config.json` (B) ou as FAQs (A) e rode de novo os roteiros. Nunca afrouxe as guardas.
