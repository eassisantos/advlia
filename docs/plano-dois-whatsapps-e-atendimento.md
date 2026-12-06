# Dois WhatsApps e o atendimento de ponta a ponta: auditoria e plano

Auditoria de 06/12/2026, sobre a versão 0.128.0, feita só lendo o código e rodando os testes e o simulador offline.

**Visão do dono:**
- **Dois números:** o de **marketing**, pela API oficial da Meta, recebe os leads dos anúncios; o de **atendimento**, pela API não oficial (Evolution), atende os clientes.
- **Até o contrato:** a IA recebe o lead, conversa, orienta, coleta dados e documentos e prepara contrato e procurações até o fechamento. A advogada aprova.
- **Depois do contrato:** a IA responde às dúvidas do cliente com base na pasta do caso.
- **No painel:** todos os passos ficam documentados no painel web.

## 1. Como está

**O que funciona:**
- **Captação e qualificação:** guardas determinísticas antes do modelo (risco à vida, urgência, pedido de pessoa, mídia, consentimento de saúde) e roteiros por assunto, com estimadores.
- **Consulta:** agendar a consulta cria o caso.
- **Documentos:** com consentimento, entram em `documentos/00-recebidos` e são lidos e conferidos.
- **Proposta:** a padrão, aprovada pela advogada, a IA apresenta sozinha; depois coleta os dados do contrato.
- **Assinatura:** o webhook do ZapSign grava o contrato assinado no caso.
- **Testes:** os testes passam e o simulador offline passa nos 3 roteiros.

**O que não existe:**
- **Dois canais ao mesmo tempo.** Um processo atende um provedor só (`whatsapp/servico/servidor.mjs:19-30`, `whatsapp-api.mjs:277-283`). O contato é identificado só pelo número (`estado.mjs:14`), sem o canal. A passagem do marketing para o atendimento não existe.
- **Atendimento a quem já é cliente.** Nenhuma ferramenta do atendente lê a pasta do caso (`ferramentas.mjs:39-149`). As instruções limitam o papel a "até a consulta e os documentos" (`instrucoes.mjs:20`).
- **Contato ligado a caso existente.** Cliente cadastrado pelo painel que escreve no WhatsApp é tratado como lead novo e ganha um **caso duplicado** (`ferramentas.mjs` `garantirCaso`).
- **Avisos do aceite.** `proposta_aceita` e `dados_contrato_completos` só vão para o log (`servidor.mjs:75`). A advogada não fica sabendo que é hora do pacote.
- **Passo a passo no painel.** Não há página com o fluxo inteiro. "Primeiros passos" não fala de WhatsApp, chave do Claude nem ZapSign (`app.js` em `#/escritorio/primeiros-passos`).

## 2. Bugs (conferidos no código)

| # | Onde | Cenário | Gravidade |
|---|---|---|---|
| 1 | `whatsapp/servico/servidor.mjs:124-133` com `:65-69` | A rota da Evolution fica ativa mesmo com o provedor Meta, e a resposta sai pelo `WA` único, ou seja, **pelo outro número** | Alta |
| 2 | `whatsapp/servico/servidor.mjs:79-87`, `atendente.mjs:354-361` | `enviarAprovados` grava um retrato velho do estado: desfaz a ficha e o "pessoa no controle". Se a fila demora mais de 60 s, a proposta sai duas vezes | Alta |
| 3 | `atendente.mjs:111/130` × `comandos/whatsapp.mjs:130-138` | A equipe assume enquanto o modelo responde; a gravação final do atendimento desfaz o "assumido" e a IA continua respondendo | Alta |
| 4 | `ferramentas.mjs:169-209` | Telefone compartilhado: outra pessoa diz o nome e sobrescreve o titular do caso; o CPF dela entra no caso da primeira (LGPD) | Alta |
| 5 | `ferramentas.mjs:199`, `:291` | Dados do contrato coletados antes do aceite; aceite sem nome trava a conversa em `nao_sabe` | Média |
| 6 | `atendente.mjs:230-232` | `urgencia_avisada` nunca volta a falso; qualquer "qual o prazo?" vira urgência | Média |
| 7 | `atendente.mjs:25-26` | Consentimento de saúde por expressão regular: "ok" e "pode ser amanhã?" contam como SIM | Média |
| 8 | `guardas.mjs:50`, `envio.mjs:288` | A janela de 24 h é aplicada também à Evolution (onde ela não existe); a resposta da equipe fica presa | Média |
| 9 | `whatsapp-api.mjs:299-308` | Aviso de perícia ou audiência ilegível na Evolution (`lembrete_compromisso` sem texto equivalente) | Média |
| 10 | `webhook.mjs:75` | O endereço `@lid` da Evolution não é tratado: o contato vira outro e o envio pode falhar | Média |
| 11 | `lib/escritorio/servidor.mjs:23-28` × `whatsapp-api.mjs:277-283` | Duas regras diferentes para escolher o provedor; o painel (`app.js`, cartão do WhatsApp) segue uma terceira | Média |
| 12 | `lembretes.mjs:31-58` | Nenhum ritmo de envio na Evolution: risco de bloqueio do número | Média |
| 13 | `servidor.mjs:98`, `nomes.json` | O motivo `contrato_assinado` aparece cru no painel | Baixa |
| 14 | `simulador.mjs:16` | Sem `--escritorio`, o simulador quebra (o padrão `exemplos/escritorio` não existe) | Baixa |

## 3. Pontos de regra para a advogada decidir

- **API não oficial.** Os termos do WhatsApp não permitem clientes não oficiais. O risco é o **bloqueio do número**, e com ele as conversas dos clientes. O guia do painel já avisa. Mitigar com: número só do escritório, ritmo de envio, nada em lote e cópia de tudo no escritório (já é assim).
- **Passagem do marketing para o atendimento.** Mandar a primeira mensagem pelo número de atendimento a quem só escreveu ao de marketing é contato iniciado pelo escritório. Isso pesa no art. 7º do Código de Ética e no risco de bloqueio do número não oficial. **Recomendação:** o número de marketing entrega o link `wa.me` do atendimento e explica o motivo, e a **pessoa** escreve. A ficha, o consentimento e a origem do anúncio seguem pelo telefone.
- **IA e contrato.** O código já permite que a IA apresente a proposta padrão aprovada, colha os dados e o especialista de contratação prepare o pacote. A **aprovação** do pacote e o envio ao ZapSign continuam com a advogada, com hash: isso é portão, não lacuna. O que falta é o pacote andar sozinho até o portão, pelas automações.
- **Responder pelo caso.** A IA só diz o que a ferramenta devolveu: etapa, próximo passo, prazos **conferidos**, agenda e documentos que faltam. Ela não opina sobre mérito nem chance, e o que fugir disso vai para a equipe.

## 4. Plano em lotes

**Lote 1: bugs que já mordem (P/M).** Feito na 0.130.0 (06/12/2026; teste `whatsapp-lote1`).
- Reler o estado do disco e gravar só o que mudou (bugs 2 e 3).
- Rota da Evolution só com o provedor Evolution, ou com o canal dela (bug 1).
- Uma regra única para escolher o provedor (bug 11).
- Recusar troca de titular no mesmo número (bug 4); aceite antes dos dados (bug 5); urgência e consentimento (6 e 7).
- Janela de 24 h só na Meta (8); texto do compromisso (9); `@lid` (10); ritmo de envio na Evolution (12).
- `contrato_assinado` em `nomes.json` (13) e o escritório padrão do simulador (14).
- Testes HTTP do serviço.

**Lote 2: canal como conceito (G).** Feito na 0.131.0 (06/12/2026; teste `whatsapp-lote2`). Credenciais: as mesmas variáveis (um app da Meta, um servidor da Evolution); o endereço de cada número fica na configuração. Identidade: um contato por telefone, com a janela de 24 h por canal.
- **Registro de canais** em `atendimento/config.json`: id, provedor, função (`marketing|atendimento`) e as credenciais no arquivo das chaves, por canal.
- **Um `WA` por canal:** roteamento pelo `phone_number_id` na Meta e pela instância na Evolution.
- **Canal gravado:** no estado, em cada linha da conversa e nos envios, e a resposta sai sempre pelo canal de entrada.
- **Identidade:** uma pessoa com uma conversa por canal e um caso só.
- **Serviço e campanha:** `adv servidor` e os lembretes com N canais; a campanha de marketing ligada ao canal de função `marketing`.

**Lote 3: ligar ao caso e acompanhar o cliente (G).** Feito na 0.132.0 (`lib/atendimento/cliente.mjs`, teste `whatsapp-lote3`).
- **Contato e caso:** ligar o contato a um caso existente pelo telefone, com confirmação da equipe quando houver mais de um.
- **Ferramenta `situacao_do_caso`:** só leitura, presa ao caso do contato, com etapa, próximo passo, prazos conferidos, agenda futura e documentos pendentes.
- **Instruções da fase `cliente`:** "só diga o que a ferramenta devolveu".
- **Guarda de saída:** barra data que não veio da ferramenta.
- **Simulação:** roteiro "cliente pergunta do processo".

**Lote 4: conduzir até o fechamento (M).** Feito na 0.133.0 (`lib/atendimento/fechamento.mjs`, teste `whatsapp-lote4`).
- **Avisos:** aceite e dados completos viram aviso na fila e no sino, com "Preparar contrato".
- **Pacote:** a automação pede o pacote ao especialista de contratação e para no portão da advogada.
- **Assinatura:** o contrato assinado leva a fase a `cliente`.
- **Dados que se perdem:** os honorários aceitos chegam ao contrato; os documentos recebidos antes do caso migram para ele.
- **Ações no painel:** proposta individual, mudar fase e aprovar contrato.
- **Simulação:** roteiro proposta → contrato → cliente.

**Lote 5: documentação no painel (M).** Feito na 0.134.0 (teste `whatsapp-lote5`).
- **Página "Como funciona o escritório"** (`#/escritorio/como-funciona`): a linha do tempo do anúncio ao acompanhamento. Cada passo diz quem age (IA, equipe ou advogada), onde a IA para, em que tela acontece e que fase corresponde a que etapa.
- **Primeiros passos com os canais:** chave do Claude, WhatsApp de atendimento (QR), WhatsApp oficial, roteiros, proposta padrão, ZapSign no sandbox, executor.
- **Integrações:** um cartão por canal, com o papel do número e o estado real (conectado, QR pendente).
- **Descrição de tela** em Aprovações, Conversas, Funil e Início.
- **Glossário:** "Lia" é só a assistente do painel; "Atendente do WhatsApp (IA)" é o do WhatsApp; "Equipe de IA" são os especialistas; "equipe" são as pessoas.
- **Textos incoerentes a corrigir:**
  - "túnel seguro" com a Evolution;
  - `ADV_EXECUTOR` "com HTTPS";
  - onde ficam os dados de quem contrata;
  - "conta claude";
  - "LíderHub" no guia.
