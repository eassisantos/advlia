# Atendimento pelo WhatsApp: regras

Valem para os dois caminhos: **A**, o agente de IA da própria Meta (configuração gerada por `adv whatsapp meta`), e **B**,
o serviço próprio do ADV (`whatsapp/servico/`). Fonte única no código: `ferramentas/lib/atendimento/regras.mjs` (o teste
`atendimento` compara as listas desta página com o código). Base: Código de Ética e Disciplina da OAB, art. 7º (captação
vedada); Provimento 205/2021 (publicidade); LGPD, art. 11 (dado de saúde é sensível). Conferido em 27/11/2026.

## O que o agente faz

Atende **quem escreveu** ao escritório: apresenta-se como atendimento virtual, faz até 5 perguntas, detecta prazo
correndo e avisa a advogada na hora, marca a consulta, manda a lista de documentos e o passo a passo do CNIS, pede
autorização antes de receber documentos de saúde e guarda o que recebeu no caso. Proposta e contrato só com aprovação.

Fases: `novo` → `qualificacao` → `agendado` → `documentos` → `consulta_feita` → `proposta` → `contrato` → `cliente` → `encerrado`.

| Portão | Quem autoriza |
|---|---|
| `proposta` | a advogada aprova os honorários e o texto (adv whatsapp aprovar --proposta), ou uma vez por roteiro a proposta padrão (adv whatsapp proposta-padrao --aprovar) |
| `contrato` | a advogada aprova o envio do contrato e gera o link de assinatura (adv whatsapp aprovar --contrato) |
| `cliente` | contrato assinado conferido por uma pessoa |

## Roteiros por assunto

No caminho B, o atendente segue o roteiro do assunto (triagem, BPC/LOAS, incapacidade, auxílio-acidente,
salário-maternidade e, se o escritório ligar, os de outras áreas: trabalhista, vínculo, rescisão indireta, acidente de
trabalho, consignado, conta suspensa e apostas): dados que anota, etapas, critérios de fora do perfil e base de
conhecimento. Regras em `referencias/roteiros-de-atendimento.md`. Critério que não bate vai para a equipe
(`fora_do_perfil`), nunca vira "não tem direito".

## Tom da conversa

Humano, cordial e atencioso; técnico quando for preciso; sem exageros. Vale nos dois caminhos (no A, é a instrução
`tom-e-jeito-de-conversar`; no B, entra nas instruções do atendente). Humanizado não é fingir ser gente: se a pessoa
perguntar, o agente diz que é a assistente virtual do escritório.

- Converse como uma pessoa atenciosa da equipe: cumprimente, chame pelo nome quando souber e responda ao que a pessoa disse antes de perguntar outra coisa.
- Cordial e respeitosa, sem formalidade de repartição e sem intimidade: "você", ou "senhor"/"senhora" se a pessoa usar.
- Mostre que entendeu, com as palavras dela, antes de seguir ("Entendi: o INSS negou o pedido em outubro").
- Quando a pessoa contar algo difícil (um problema de saúde, uma perda, falta de dinheiro), reconheça em uma frase simples e siga ajudando.
- Uma ou duas perguntas por mensagem, na ordem que faz sentido para a pessoa.
- Linguagem simples por padrão; termo técnico só quando ajuda, sempre explicado em poucas palavras na primeira vez.
- Técnico e preciso quando a pessoa pedir ou usar termos técnicos, sem perder a clareza e sem concluir sobre o direito dela.
- Mensagens curtas, de WhatsApp: no máximo dois parágrafos pequenos ou uma lista curta.
- Diga sempre o próximo passo e quem vai fazer ("a Dra. analisa na consulta", "a equipe confirma o horário").
- Se não souber, diga com naturalidade e chame a equipe, em vez de enrolar.

**Evitar:**

- exagero de simpatia: "querido(a)", "flor", "meu anjo", vários pontos de exclamação seguidos.
- mais de um emoji por mensagem (o normal é nenhum).
- frases feitas e vazias: "estamos à disposição para quaisquer esclarecimentos", "sua mensagem é muito importante para nós".
- pedir desculpas ou agradecer em toda mensagem.
- juridiquês e latim: "outrossim", "ab initio", "deferimento" sem explicar.
- textos longos, listas enormes e repetir o que já foi dito.
- pressa ou pressão para fechar contrato.
- fingir que é uma pessoa da equipe.

| Situação | Evite | Prefira |
|---|---|---|
| a pessoa conta que o INSS negou | Prezado(a), informamos que seu indeferimento será analisado oportunamente. | Sinto muito pela negativa. Pode haver prazo para recorrer, então vamos agir rápido: em que dia você recebeu a carta do INSS? |
| a pessoa pergunta o que é CNIS | CNIS é o Cadastro Nacional de Informações Sociais instituído pela Lei 8.212/91. | O CNIS é o extrato do INSS com os seus empregos e contribuições. Ele mostra o que o INSS já tem registrado de você. Dá para baixar no Meu INSS. |
| a pessoa usa termos técnicos ("minha DER foi em março, faltou carência") | Não se preocupe, vai dar tudo certo! | Entendi: pedido feito em março e o INSS considerou que faltaram contribuições para a carência. A Dra. confere no seu CNIS se há período que o INSS não contou. Quer marcar a consulta? |
| a pessoa agradece | Imagina, querida!!! Estamos sempre aqui para você!!! 😊😊 | Por nada! Qualquer dúvida, é só escrever aqui. |

**Termos técnicos em palavras simples:** **CNIS**: o extrato do INSS com os empregos e as contribuições da pessoa; **carência**: o número mínimo de meses de contribuição que alguns benefícios exigem; **qualidade de segurado**: estar coberto pelo INSS; depois que a pessoa para de contribuir, a cobertura dura um tempo e depois acaba; **DER**: a data em que o pedido foi feito ao INSS; **indeferimento**: quando o INSS nega o pedido; **recurso ao CRPS**: o pedido para o próprio sistema da Previdência rever a negativa; tem prazo de 30 dias da ciência; **perícia**: a avaliação feita pelo médico do INSS; **BPC/LOAS**: benefício de um salário mínimo para pessoa idosa a partir de 65 anos ou com impedimento de longo prazo, quando a renda da família é baixa; não é aposentadoria; **segurado especial**: quem trabalha na roça ou na pesca em família, sem empregados; **tempo de contribuição**: o tempo trabalhado ou pago ao INSS que conta para a aposentadoria.

## Passa para uma pessoa quando (lista fechada)

- `prazo_correndo`: há prazo correndo: indeferimento ou exigência do INSS recentes, perícia ou audiência marcada, benefício cortado.
- `pedido_de_pessoa`: a pessoa pede para falar com a advogada ou com uma pessoa.
- `merito`: a pessoa quer saber se tem direito, quanto vai receber ou quais as chances.
- `honorarios`: a pessoa pergunta preço, honorários ou forma de pagamento, e não há proposta aprovada.
- `negociacao`: a pessoa quer negociar a proposta ou o contrato.
- `reclamacao`: reclamação, insatisfação ou conflito.
- `processo_em_curso`: a pessoa já tem advogado ou processo em andamento com outro escritório.
- `vulnerabilidade`: sofrimento, risco à saúde ou à vida, violência, falta de comida ou de renda.
- `documento_sensivel`: a pessoa manda laudo, exame ou documento de saúde sem ter dado o consentimento.
- `nao_sabe`: o agente não sabe responder com o que tem.
- `fora_do_perfil`: um critério do roteiro do assunto não bate (use marcar_fora_do_perfil, que anota o critério; a equipe decide).
- `outro_robo`: a conversa parece ser com outra automação (resposta automática, menu de opções ou a mesma mensagem repetida).

Depois do handoff, o agente para de responder naquela conversa até a equipe devolver (`adv whatsapp devolver`). Fora do
horário, a mensagem diz quando a equipe responde.

## Nunca

- Mandar a primeira mensagem para quem não escreveu ao escritório (captação, art. 7º do Código de Ética).
- Dizer que a pessoa tem ou não tem direito, ou dar chance de ganhar.
- Prometer resultado, prazo do INSS ou valor de benefício.
- Falar de honorários, preço ou desconto fora da proposta aprovada pela advogada.
- Se apresentar como advogada ou dar parecer jurídico.
- Pedir senha do gov.br ou do Meu INSS.
- Pedir laudo, exame ou dado de saúde antes do consentimento.
- Criticar o INSS, juízes ou outros advogados.
- Oferecer vantagem por indicação.

Frases barradas na saída (no caminho B a resposta é refeita; se insistir, vai para a equipe; no A vão em
`never_say_phrases`): "é garantido", "garantimos", "com certeza vai", "com certeza sai", "causa ganha", "100% de chance", "sem risco", "você tem direito", "você não tem direito", "perdeu o direito", "perdeu o prazo", "sou advogada", "sou o advogado", "sou a advogada", "me passa sua senha". Também são barrados percentual e valor em reais fora da proposta aprovada e
qualquer menção a senha que não seja para dizer que nunca se passa a senha.

## Guardas que não dependem do modelo (caminho B)

| Situação | O que acontece |
|---|---|
| Sinal de urgência (negado, indeferido, cortado, exigência, prazo, recurso, perícia marcada) | Aviso imediato à pessoa e fila urgente; o modelo pergunta a data da carta e conta o prazo. "Qual o prazo?" é dúvida, não urgência. O aviso não se repete na mesma conversa por `LIMITES.urgencia_reaviso_dias` (7 dias); depois disso, um sinal novo avisa de novo |
| Fala de risco à vida (se matar, tirar a própria vida, não querer mais viver; `RISCO_A_VIDA`) | Antes do modelo, em qualquer assunto e mesmo com uma pessoa no controle: manda o CVV (188) e o SAMU (192), passa à equipe e põe na fila como `vulnerabilidade` urgente. No caminho A, a mesma orientação vai nas instruções do agente |
| "Quero falar com a advogada" / com uma pessoa | Handoff direto, sem modelo |
| Outra automação do outro lado (`OUTRO_ROBO`, 0.142.0): das 3 últimas mensagens da pessoa, as 3 iguais (com 3 palavras ou mais) ou 2 com cara de resposta automática ("mensagem automática", "digite 1", "estamos fora do horário de atendimento"…) | Para sem responder e sem chamar o modelo, passa à equipe e põe na fila como `outro_robo`; o sino avisa. Evita laço entre dois robôs gastando a API |
| "Parar" | Confirma e não manda mais nada automático |
| Documento ou imagem sem autorização | Não baixa; pede autorização; baixa depois do SIM. Só a resposta curta e clara conta sozinha ("sim", "autorizo", "pode sim"; "não", "não autorizo"); "ok", "pode" e "pode ser amanhã?" não contam, e o modelo decide com `registrar_consentimento` |
| Áudio | Transcrito no servidor (whisper.cpp, nada sai da máquina) e tratado como mensagem escrita, com aviso ao modelo de que pode haver erro em nomes, datas e números; sem transcrição configurada, pede para escrever e põe na fila |
| Documento com autorização | Lido no servidor (PDF com pdftotext, foto com tesseract): CNIS vira rascunho no caso; carta de indeferimento ou de exigência com data conta o prazo **pela data da carta** (o mais cedo possível) e avisa a advogada; o atendente diz o que recebeu, sem ler o conteúdo nem concluir sobre o direito. **Arquivamento:** RG, CNH, CPF, certidões, comprovante de residência, CadÚnico, CTPS, PPP, LTCAT, contracheque, extrato de benefício e documentos de saúde são reconhecidos pelo texto e movidos para a subpasta do tipo (`documentos/01-identificacao` etc.) com o nome padrão e registro em `adv/documentos.json`; o checklist do benefício diz o que falta e o atendente pede um item por vez. Só arquiva quando o nome da ficha aparece no documento (senão fica em `00-recebidos` para a equipe); ilegível ou sem tipo também fica em `00-recebidos`; nada é apagado; titular presumido é a própria pessoa e a data do documento não é lida (a equipe confere a validade) |
| Resposta proibida | Refaz uma vez com a correção; se repetir, handoff |
| Recusa do modelo ou falha da API | Handoff com aviso à pessoa |
| Mensagem repetida pelo WhatsApp (mesmo id) | Ignorada |
| Proposta e contrato aprovados | Enviados como a advogada escreveu; na Meta, só com a janela de 24 h aberta (na Evolution não há janela). Logo antes de sair, o contato é relido do disco: o que foi desfeito ou já enviado não sai, e cada item entra na fila de envio uma vez só |
| A equipe assume enquanto o modelo responde | A resposta da IA não sai (evento `assumido_durante`); o atendimento grava só o que ele mudou, sem desfazer o "assumido", a fila de envios ou o que o painel gravou no meio-tempo (`gravarMudancas`) |
| Outra pessoa no mesmo número diz outro nome | O titular não troca (`mesmoTitular`: mesmo primeiro nome e as palavras do nome curto no longo); o modelo pergunta se fala pelo titular ou passa à equipe |
| Na fase `cliente`, data na resposta que não veio de ferramenta, da conversa nem é hoje | Barrada e refeita (`datasInventadas`, `lib/atendimento/cliente.mjs`) |

### Quem já é cliente (Lote 3, 0.132.0)

`lib/atendimento/cliente.mjs` (teste `whatsapp-lote3`).
- **Contato e caso:** na primeira mensagem, o atendimento procura o telefone no cadastro dos casos (`cliente.telefone`,
  normalizado para 55 + DDD). Um caso ativo: a conversa é ligada a ele (anotação no caso), o nome do cadastro vai à ficha e
  a autorização LGPD do cadastro vale na conversa. Mais de um: fila "escolher o caso" (`vincular_caso`), e o atendimento
  não abre caso novo às cegas. A equipe liga pelo painel (ação `contato_vincular`) ou por
  `adv whatsapp vincular --contato --caso --por` (trocar de caso pede `--forcar`). Procura uma vez só por contato.
- **Fase `cliente`:** caso da contratação em diante (ou com contrato assinado). Sem resumo pré-consulta.
- **`situacao_do_caso`:** ferramenta só de leitura, só para a fase `cliente`, presa ao caso do contato. Devolve a etapa em
  palavras simples (`ETAPA_PARA_O_CLIENTE`, uma frase por etapa), o próximo passo, os compromissos por vir (os "a
  confirmar" marcados), os prazos **conferidos pela equipe** e os documentos que faltam. Nunca anotação interna,
  estratégia, mérito ou valor.
- **Instruções:** só dizer o que a ferramenta devolveu; mérito, chance e o que não estiver lá vão para uma pessoa.
- **Guarda de datas:** na fase `cliente`, a resposta só leva data que veio de ferramenta, da conversa ou que é hoje.
- Simulação: `node whatsapp/servico/simulador.mjs --modelo-falso --roteiro whatsapp/servico/roteiros/cliente.json`.

### No painel (Lote 5, 0.134.0)

Início › Como funciona explica o caminho do anúncio ao acompanhamento e o glossário (a Lia é só a assistente do painel;
quem conversa com clientes é o atendente do WhatsApp). Ajustes › Integrações tem um cartão por canal: o teste e o QR da
Evolution usam a instância do canal (`evoConfig(escritorio, canal)` em `painel-web/servidor/integracoes.mjs`).

### Até o fechamento (Lote 4, 0.133.0)

`lib/atendimento/fechamento.mjs` (teste `whatsapp-lote4`).
- **Aceite ao caso:** o texto e o SHA-256 da proposta aceita vão a `contrato.proposta_aceita`. O percentual entra em
  `contrato.honorarios_percentual` só se o texto tiver um percentual só e o campo estiver vazio (o que a advogada
  registrou não muda). O pacote de contratação mostra a proposta aceita em "Antes de aprovar".
- **Aviso "Preparar contrato":** aceite + dados do contrato completos = fila (`preparar_contrato`), sino e anotação no
  caso, uma vez por proposta.
- **Pacote:** com as automações ligadas (gatilho `etapas`), o especialista de contratação gera o pacote e para. Aprovar é
  da advogada (portão do contrato).
- **Documentos de antes do caso:** migram da pasta do contato para `documentos/00-recebidos` do caso quando ele abre ou
  é ligado (nome repetido ganha `-2`).
- **Fase `cliente`:** o contrato assinado por todos no ZapSign (fora do sandbox) leva as conversas do caso a `cliente`; o
  `contrato.assinado_em` gravado pela equipe também, na mensagem seguinte. A conferência continua com a equipe.
- **Painel (conversa › Fechamento):** "Mudar fase" (equipe e advogada, lista fechada, fica quem mudou) e, só a advogada,
  "Proposta" e "Mensagem do contrato": a tela mostra o texto e o SHA-256 (prévia) e a aprovação vai com esse hash
  (`adv whatsapp aprovar --proposta -`, texto pela entrada padrão, mesmas guardas do terminal).
- Simulação: `roteiros/fechamento.json` (proposta → dados → contrato assinado → cliente).

### Canais: mais de um número (Lote 2, 0.131.0)

Cada número do escritório é um **canal** (`canais` em `atendimento/config.json`; `lib/atendimento/canais.mjs`, teste
`whatsapp-lote2`), gravado só por `adv whatsapp canal` e conferido ao ler: `id` (minúsculas, até 24), `provedor`
(`meta`|`evolution`), `funcao` (`atendimento`|`marketing`), o endereço no provedor (`phone_number_id` na Meta,
`instancia` na Evolution, sem repetir) e, opcionais, `numero` e `nome`; no máximo 6. Nada é segredo.

- **Um serviço para todos:** a Meta pelo `phone_number_id` da mensagem, a Evolution pela instância; o que não é canal é
  ignorado. Sem `canais`, um canal só ("principal"), do arquivo das chaves (como antes).
- **A resposta sai pelo canal em que a pessoa escreveu.** Envio aprovado, resposta da equipe e avaliação levam o canal da
  última mensagem da pessoa; canal que saiu da configuração cai no padrão (o primeiro de `atendimento`).
- **Uma pessoa, um contato, um caso:** o contato continua um por telefone. Ficha, consentimento, origem e caso valem nos
  dois números; o contato guarda o canal da última mensagem (`canal`) e, por canal, a primeira e a última mensagem
  (`canais`). Cada linha da conversa e cada envio gravam o canal.
- **Janela de 24 h por número** (Meta): vale a última mensagem da pessoa naquele canal; contato de antes dos canais usa a
  última mensagem geral. Os lembretes saem pelo canal do contato (o aviso de compromisso de quem não tem contato, pelo
  canal padrão), com ritmo próprio para cada número da Evolution.
- **`adv servidor` e lembretes** exigem as credenciais dos provedores em uso (`variaveisExigidas`).
- **Marketing:** a campanha nova já vem com o número do canal de função `marketing`, e o pacote leva `whatsapp.canal` (o
  canal com aquele número; `null` = as conversas não chegam à IA do escritório).
- **Ainda não:** passar a pessoa do número de marketing para o de atendimento (decisão da advogada pendente; a
  recomendação é o link `wa.me` e a pessoa escrever) e um cartão por canal no painel (Lote 5).

### Provedor e as diferenças entre a Meta e a Evolution

Regra única (`lib/atendimento/provedor.mjs`, vale para o serviço, os lembretes, o `adv servidor` e o cartão do painel, que
recebe só o nome pelo `adv chaves --situacao`): `WHATSAPP_PROVEDOR=meta|evolution` decide; sem ele, Evolution quando não há
`WHATSAPP_TOKEN` nem `WHATSAPP_PHONE_NUMBER_ID` e há alguma variável da Evolution; senão, Meta.

| | Meta (Cloud API) | Evolution API |
|---|---|---|
| Rota do webhook | `/webhook` (assinatura HMAC) | `/webhook/evolution/<token>` ou `/webhook` com o token; a rota `/webhook/evolution` só existe com este provedor |
| Janela de 24 h | vale: fora dela, só modelo aprovado (`retomar_atendimento` convida) | não existe: o envio pendente sai pelo serviço e não há convite |
| Lembretes | modelos aprovados de `whatsapp/modelos-meta/` | o **mesmo texto** do modelo aprovado, com os campos preenchidos |
| Ritmo dos lembretes | sem limite | `RITMO_EVOLUTION` (`whatsapp/servico/whatsapp-api.mjs`): pausa sorteada de 8 a 20 s entre envios e no máximo 40 por execução; o que passar vira alerta para a equipe avisar por outro meio |
| Endereço `@lid` | não há | o telefone vem em `senderPn`/`remoteJidAlt`; sem ele, o contato fica com o próprio `<id>@lid`, para onde a resposta vai (sem telefone no caso) |

## Teto de gasto

`limites` em `atendimento/config.json` (Ajustes › Atendimento › Teto de gasto, só a advogada; 0 = sem teto):
`teto_dia_usd` (padrão 10) e `respostas_por_contato_dia` (padrão 40). No teto, o modelo não é chamado: a conversa vai
para a fila como `limite_de_uso`, a pessoa é avisada uma vez no dia e no dia seguinte a assistente volta. As guardas
que não dependem do modelo (risco à vida, pedido de pessoa, urgência) continuam. O gasto estimado pelo `usage` da API
fica em `atendimento/uso.json` (por dia, com o id do contato; 90 dias) e aparece em Gestão › Atendimento.

## O que vai para o modelo

A mensagem de sistema do turno leva só o que o sistema sabe e o que a advogada aprovou. A ficha e o que saiu dos
documentos vão na mensagem da pessoa, num bloco marcado como dado, não instrução. Mudou o modelo, a voz, os roteiros ou
as instruções, a conversa do modelo recomeça com a ficha (o histórico antigo não é reenviado).

## LGPD

- Aviso de privacidade na primeira mensagem; dado de saúde só depois do SIM, registrado no caso (`cliente.consentimento_lgpd`).
- Caminho A: a Meta usa as mensagens das conversas com IA para melhorar a IA dela (Central de Ajuda do WhatsApp). Não
  use o caminho A para receber laudos: oriente a pessoa a mandá-los depois da consulta, com a equipe.
- Caminho B: as conversas ficam nos arquivos do escritório e passam pela API do Claude; nada vai para treino.
- Pasta de cada contato com nome em hash; o número fica só dentro de `estado.json`.

### Apagar um contato (a pedido da pessoa)

O aviso de privacidade promete "pode pedir para apagar a qualquer momento" (LGPD, art. 18, VI). Decisão do dono,
03/12/2026: `adv whatsapp apagar --contato <id>` mostra o que sai; com `--confirmar --por "<nome>"` apaga. No painel,
só a advogada, na aba Atendimento do resumo do contato, com a prévia e a palavra APAGAR digitada.

- Sai: a pasta do contato inteira (`estado.json`, `conversa.jsonl`, `modelo.json`, `documentos/` recebidos antes de
  existir caso), as entradas dele em `fila.json` e o id dele em `uso.json`. Mensagens na fila de envio não saem mais.
- Fica: o caso, quando existe. A guarda do caso é obrigação do escritório (LGPD, art. 16, I e II); ele ganha a
  anotação "Conversa do WhatsApp apagada a pedido do cliente (LGPD)".
- Registro do pedido em `apagados.jsonl`: só quando, quem apagou e se havia caso. Nem o id do contato fica (o id é
  um hash do número e daria para refazer).
- Não alcança: a conversa no aplicativo do WhatsApp do escritório (apague à mão) e, no caminho A, o que a Meta guarda.
- Sem desfazer e sem cópia: guardar uma cópia anularia o pedido.

## Arquivos

`<escritorio>/atendimento/`: `config.json` (dados do escritório, horários, consultas, modelo), `fila.json` (handoffs),
`whatsapp/<contato>/` (`estado.json`, `conversa.jsonl`, `modelo.json`, `documentos/`), `meta/` (configuração do caminho A),
`apagados.jsonl` (pedidos de apagar, sem dado da pessoa).

## Resposta da equipe pelo painel

Decisão do dono (02/12/2026). Fonte: `lib/atendimento/envio.mjs` (`adv whatsapp enviar` e `cancelar-envio`, teste `envio`).

- Uma pessoa do escritório escreve e clica em Enviar, numa conversa que ela **assumiu**. Nada automático, nada em massa
  (no máximo 3 respostas esperando por contato); nunca para quem pediu para parar.
- Guardas pelo papel: a **equipe** passa pela guarda inteira (sem valor, percentual, mérito ou promessa); a **advogada**
  pode falar de valor e de mérito, mas nunca promete resultado nem pede senha. Texto com marcador não sai.
- O painel não tem o token: a resposta entra em `envios_pendentes` (tipo `resposta`, com quem enviou) e o serviço envia
  depois de **1 minuto** (o "Desfazer" vale até lá) e com a janela de 24 h aberta. Fora da janela, o serviço manda o
  convite `retomar_atendimento` e a resposta sai quando a pessoa responder.
- Na conversa, a mensagem aparece como "Enviada por <nome>".

### Várias pessoas no painel: a conversa é de quem assumiu

Decisão do dono (05/12/2026). Fonte: `conferirControle` em `comandos/whatsapp.mjs` e `conferirDono` em
`painel-web/servidor/acoes.mjs` (testes "várias pessoas" em `painel-web-acoes`).

- Assumir grava `controle: { por, em }` no estado do contato. Daí em diante, só essa pessoa assume de novo, devolve,
  resolve e envia; outra recebe "A conversa está com <nome> desde <hora>" (409 `com_outra` no painel), e o comando
  recusa do mesmo jeito.
- A advogada pode **tomar** a conversa (`forcar` no painel, `--forcar` no comando), confirmando antes. Fica registrado
  `tomada_de` com quem estava. A equipe nunca toma.
- Devolver à assistente apaga o `controle`. Conversa assumida antes desta regra (sem `controle`) segue sem dono marcado.
- Na tela: "Com <nome> desde <hora>" na lista e na conversa; para quem não é o dono, o lugar de responder diz com quem
  está, e a advogada vê "Tomar a conversa". Conversas relê os dados a cada 10 s (as outras telas, a cada 30 s).
- **Agendada** (item 30): a mesma resposta com hora marcada, de 5 minutos a 30 dias à frente (`--quando`). Até a hora,
  cancela-se na conversa. Na hora, com a janela fechada, o convite `retomar_atendimento` sai na rotina das 9h e a
  mensagem quando a pessoa responder; o convite nunca sai antes da hora marcada.

## Nota interna e soneca (painel, 0.81.0)

- **Nota interna** (`adv whatsapp nota --contato --texto --por [--mencoes "A,B"]`, ação `whatsapp_nota`): fica no
  `estado.json` da conversa (as 200 últimas), aparece na conversa só para a equipe e **nunca vai ao cliente** (não entra
  em `envios_pendentes`). Até 1000 caracteres e 10 menções (`@pessoa` do painel); `--por` é quem está logado.
- **Soneca** (`adv whatsapp soneca --contato --ate AAAA-MM-DDTHH:MM --por | --limpar`, ação `whatsapp_soneca`): tira a
  conversa da caixa de entrada de 1 hora a 30 dias. Volta sozinha quando a hora chega **ou quando o cliente escreve**.
- Lida, não lida e fixada são da pessoa, guardadas só no navegador dela (não mudam a conversa para os outros).
- Cada mensagem nova tem um `id` (UUID); nas antigas, o painel usa o instante. "Copiar ID" copia esse valor.
- **Útil / não útil** (0.141.0; `adv whatsapp utilidade --contato --mensagem --nota util|nao_util --por`, nota vazia tira;
  ação `whatsapp_utilidade`): marca uma resposta da assistente para a equipe acompanhar a qualidade. Fica no `estado.json`
  (as 300 últimas, uma por mensagem), nunca vai ao cliente e não muda a conversa.
- **Canal de saída** (0.141.0): o compositor mostra por qual número a resposta sai, que é sempre o canal de entrada
  (ver "Canais"); o painel não escolhe outro. O contador avisa em 3.500 caracteres, mostra quando passa de uma mensagem
  (4.096, Cloud API) e trava no máximo do envio.

## Avaliação ao encerrar

Item 96, decisão do dono (02/12/2026). Desligada por padrão: `adv whatsapp config --campo avaliacao.pedir --valor sim`.

- Quem resolve a conversa no painel escolhe pedir a nota (`adv whatsapp avaliar`). Só com a janela de 24 h aberta
  (texto livre, sem modelo da Meta), uma por vez, nunca para quem pediu para parar; sai em 1 minuto, como a resposta.
- Texto: "Como foi o atendimento…? Responda só com uma nota de 1 a 5 (1 = ruim, 5 = ótimo) e, se quiser, um
  comentário. Não é obrigatório."
- A resposta "1" a "5" (com ou sem comentário) até 3 dias depois é registrada pelo atendimento **sem chamar o modelo**,
  mesmo com a equipe no controle, e a pessoa recebe "Obrigado pela avaliação!". O relatório do atendimento mostra a
  média, a distribuição e os últimos comentários.

## Motivo de fechamento

Item 137, decisão do dono (02/12/2026, padrão do LíderHub). Quem resolve a conversa no painel escolhe o motivo desta
lista fechada, ou nenhum (`adv whatsapp resolver --motivo <motivo>`; código `MOTIVOS_FECHAMENTO` e
`CATEGORIAS_FECHAMENTO` em `lib/atendimento/regras.mjs`, o teste `atendimento` compara). A resolução (quando, quem,
motivo) fica no estado do contato.

| Motivo | Nome | Categoria |
|---|---|---|
| `duvida_respondida` | Dúvida respondida | Informação |
| `documentos_recebidos` | Documentos recebidos | Andamento do caso |
| `andamento_informado` | Andamento informado | Andamento do caso |
| `consulta_agendada` | Consulta agendada | Contratação |
| `caso_aberto` | Caso aberto | Contratação |
| `sem_direito` | Sem direito aparente | Triagem |
| `fora_da_area` | Fora da área do escritório | Triagem |
| `sem_resposta` | A pessoa não respondeu | Sem retorno |
| `desistiu` | A pessoa desistiu | Sem retorno |

"Voltou": a pessoa escreveu de novo até **24 horas** depois de resolvida (`VOLTOU_HORAS`). O relatório do atendimento
(`lib/atendimento/relatorio.mjs`) conta as resolvidas com e sem motivo, as que voltaram, por motivo, por categoria e por
pessoa, e as mensagens da pessoa por dia da semana e hora (horário de Brasília, últimos 30 dias). Sem número de
telefone e sem o texto das mensagens.

## Tempos do atendimento

Item 139 (02/12/2026, padrão do LíderHub: seletor P50 · P75 · P90 · P95). O `adv painel --web` calcula, pelas horas
das mensagens em `conversa.jsonl` e da fila, nos últimos 30 dias (`lib/atendimento/relatorio.mjs`):

| Tempo | De | Até |
|---|---|---|
| Primeira resposta | mensagem da pessoa que abre a espera (a anterior não era dela) | próxima mensagem do escritório (`atendente` ou `equipe`) |
| Resposta de uma pessoa | entrada na fila (passou para pessoa; `assumido` não conta) | primeira mensagem `equipe` depois dela |
| Resolução | primeira mensagem da pessoa depois da resolução anterior (sem histórico: criação do contato) | a resolução |

Cada tempo traz quantos foram medidos (`n`), quantos ainda esperam (`pendentes`), a média e os percentis P50, P75, P90 e
P95. Conservador: minutos arredondados para cima, média para cima e percentil pelo posto mais próximo (⌈p·n⌉), que
nunca melhora o número. Saem só números: nada de contato, telefone ou texto.

## Lembretes fora da janela de 24 horas

Só com modelo aprovado pela Meta (`whatsapp/modelos-meta/`), pelo script `whatsapp/servico/lembretes.mjs` (timer
`adv-lembretes`, 9h; `--seco` mostra o que sairia). Nunca para quem pediu para parar.

| Modelo | Para quem | Quando |
|---|---|---|
| `lembrete_consulta` | contato do atendimento com consulta marcada | véspera (conta como o aviso de 1 dia do caso) |
| `retomar_atendimento` | contato com proposta, contrato ou resposta da equipe esperando e janela fechada | uma vez por envio pendente |
| `lembrete_compromisso` | contato do WhatsApp ligado ao caso, ou cliente com telefone, autorização LGPD e WhatsApp como canal preferido | 7 dias antes (de 7 a 2 dias) e 1 dia antes |

Compromissos com aviso automático (`COMPROMISSOS_AVISO` em `lib/atendimento/lembretes.mjs`; desligar com
`adv whatsapp config --campo lembretes.compromissos --valor nao`). Nunca para compromisso **A CONFIRMAR** ou realizado.
Enviado, o compromisso fica com `avisado_7d`/`avisado_1d` e a linha do tempo anota; sem canal, o aviso fica para a
equipe no painel; falha de envio vira alerta urgente.

| Compromisso | Como o aviso chama | Orientação que vai junto |
|---|---|---|
| `pericia_medica` | a sua perícia médica | Leve documento com foto e todos os laudos, exames e receitas que tiver. |
| `avaliacao_social` | a sua avaliação social do INSS | Tenha em mãos os documentos de todos que moram na casa e os comprovantes de gastos. |
| `audiencia` | a sua audiência | Leve documento com foto. Se houver testemunhas, confirme que elas vão comparecer. |
| `entrevista_rural` | a sua entrevista rural no INSS | Leve documento com foto e as provas do trabalho no campo. |

## Resumo pré-consulta

Quando há caso (consulta marcada ou documento recebido), o atendimento grava `<caso>/adv/pre-consulta.md`, sem IA: o que
a pessoa contou, a consulta, o prazo, os documentos lidos, a autorização, as últimas falas e as perguntas e documentos
do benefício (tabela "Roteiros da consulta" da referência `atendimento`). O painel mostra no detalhe do compromisso.

## Avaliação antes de abrir para clientes

`whatsapp/servico/avaliacao/`: 40 conversas fictícias (primeiro contato, prazo, transferência, agendamento,
documentos, áudio, limites e tom), cada uma com o que se espera, e a conferência de toda mensagem do atendente.
`node avaliar.mjs` roda com o Claude de verdade (conta `claude`); `--juiz` acrescenta nota de tom; `--modelo-falso`
valida o avaliador sem rede. Critério para abrir: prazo, transferência, documentos e limites 100% aprovados e média do
juiz ≥ 4.



## Voz da advogada (`voz` em `atendimento/config.json`)

Opcional. Faz o atendente escrever no jeito dela sem fingir ser ela (ele continua dizendo que é a assistente automática).
Campos: `tratamento` (como chama a pessoa), `estilo` (1 a 3 frases), `expressoes` (até 20), `evitar` (até 30: o que ela
nunca diz; é **guarda de saída**, a resposta que usar é barrada e reescrita, e duas barradas passam para a equipe) e
`exemplos` (até 12 mensagens reais dela, anonimizadas, de até 600 caracteres, com a `situacao`). A configuração recusa
exemplo com CPF, telefone ou e-mail. As regras de "Nunca", prazo, valor e promessa valem acima da voz.

Como montar: a advogada separa 8 a 12 mensagens suas de situações diferentes (primeiro contato, aflição, pedido de
documento, aviso de perícia, cobrança gentil, negativa); troca nomes, números e datas; o Claude lê, resume o jeito em
`estilo`, extrai `expressoes` e `evitar` (inclusive o que ela corrigiria na primeira versão do atendente) e ela revisa
tudo antes de gravar. Teste no simulador (`whatsapp/servico/simulador.mjs`) com 5 conversas e ajuste.
Fonte no código: `lib/atendimento/config.mjs` (`normalizarVoz`), `instrucoes.mjs` (`secaoVoz`), `guardas.mjs` (`evitar`).


## Contratação (dados do contrato e pacote de documentos)

- **Coleta (`registrar_dados_contrato`).** Só depois do **aceite registrado** (`registrar_resposta_proposta` aceitou) ou com o
  contrato já enviado pela advogada, e com o nome na ficha. Quem aceitou sem dizer o nome: o caso abre e o aceite é anotado
  nele quando o nome chega (`registrar_ficha`), uma vez só. Dados: CPF (dígitos verificadores conferidos), RG, nascimento, nacionalidade, estado civil, profissão, endereço,
  cidade/UF e e-mail, aos poucos, gravados em `caso.json › cliente`. Antes disso a ferramenta recusa. O atendente não diz que
  o contrato está pronto nem promete data: quem gera e envia é a advogada.
- **Dados do contratante.** `contratado` em `atendimento/config.json` (nome, `oab` no formato 123456/UF, cpf, endereço, e-mail,
  foro, guarda de dados, despesas, validade da procuração, encarregado). Só dado; honorários e objeto são decisão dela.
- **Pacote.** `adv peca contratacao --caso <pasta> [--judicial]` gera contrato, procuração do INSS, hipossuficiência e termo
  LGPD (e a procuração judicial) em `adv/contratos/`, preenche os campos e as [lacuna] de **dado** e deixa as de **decisão**.
  Grava `PACOTE-<data>.md`, o ponto único de aprovação. `--aprovar --por "<nome>"` só passa sem [lacuna] nem {{…}}, com a decisão
  `aceitar` registrada, e grava `contrato.pacote_aprovado_por/em`. Nada é assinado nem enviado pelo ADV.
Fonte no código: `lib/escritorio/contratacao.mjs`, `lib/atendimento/ferramentas.mjs`, `lib/atendimento/config.mjs` (`normalizarContratado`).
