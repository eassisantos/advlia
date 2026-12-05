# Ecossistema ADV — equipe inteligente de advocacia previdenciária

Consolidação das decisões até 2026-11-27. **Documento histórico de projeto:** as seções de estado (7 e 9) descrevem
a versão 0.3.0. O estado atual está no `README.md` (funções e comandos) e no `CHANGELOG.md` (o que mudou em cada versão).

## 1. A ideia

Uma equipe de agentes com o conhecimento de um escritório previdenciário, organizada como linha de produção: cada
caso passa pelas mesmas fases, cada fase tem um responsável, um checklist e um critério de aceite. **A equipe prepara
e confere; o advogado decide, assina e protocola.**

Princípios que valem para todos os agentes:

1. **Nenhum número de cabeça.** Tempo, carência, pontos, valor do benefício e prazos saem da calculadora do plugin, com o comando citado.
2. **Nenhum julgado sem fonte aberta.** Só entra o que foi conferido em fonte oficial, com link e data. O verificador reprova citação sem fonte e julgado na peça que não está na pesquisa.
3. **Fato com documento.** O que não tem prova vira lacuna perguntada, nunca suposição escrita como fato.
4. **Chance e risco ditos com franqueza** (alta, média, baixa, com o motivo), sem prometer resultado.
5. **Prazo primeiro.** Qualquer prazo correndo é registrado e avisado antes de qualquer outra coisa.
6. **Rigor por função.** Cada agente cumpre o checklist item por item; o que não se aplica recebe "n/a — motivo"; o que não foi feito recebe "pendente — o que falta".
7. **Revisão independente.** O revisor não conhece a opinião de quem fez e dá APROVADO ou REPROVADO.

## 2. Segurança e contas

| Conta | Papel no ADV |
|---|---|
| `claude1` (produção) | Constrói o plugin, os agentes, a calculadora e os modelos de peça; testa só com casos fictícios ou anonimizados |
| `claude` (acessos sensíveis) | Opera casos reais, com documentos de clientes em `/home/mrson/dados-clientes/`, e as rotinas sobre eles |

Dados de saúde são sensíveis pela LGPD (art. 11): o tratamento se limita ao necessário, com consentimento registrado no
caso. Nada de dado de cliente no plugin, no git, em Downloads ou em memória do Claude.

## 3. Funções de um escritório profissional

| Função | O que faz | No ADV |
|---|---|---|
| Advogado responsável | aceita o caso, define a estratégia, assina, faz audiências | humano (portões de aprovação) |
| Advogado associado | peças, acompanhamento, audiências | Redator + humano |
| Atendimento / recepção | primeiro contato, pré-triagem, agendamento, lista de documentos | **a construir** |
| Comercial / contratação | consulta, proposta de honorários, contrato | **a construir** |
| Analista previdenciário / calculista | CNIS, contagem de tempo, cálculos, viabilidade | Analista documental + Calculista |
| Especialistas | tempo especial, rural, incapacidade, BPC | 2 especialistas (aprofundamento em andamento) |
| Assistente administrativo | protocolo no Meu INSS, exigências, documentos | humano (Meu INSS sem API) |
| Controladoria de prazos | publicações diárias, prazos, agenda, dupla conferência | intimações do dia + prazos + painel (**ampliar**) |
| Pesquisa jurídica | teses, temas, súmulas | Pesquisador de jurisprudência |
| Revisão | qualidade antes de sair | Revisor independente |
| Financeiro | honorários, RPV e precatório, repasse | **a construir** |
| Relacionamento | atualização do cliente, avisos de perícia e audiência | **a construir** |
| Marketing | conteúdo e anúncios dentro do Provimento 205/2021 | plugin EMA (a ligar ao ADV) |
| Parceiros externos | assistente técnico médico, assistente social, correspondente | humano |

## 4. O processo, da captação ao arquivo

| Fase | O que acontece | Pontos críticos |
|---|---|---|
| A. Captação | conteúdo, anúncios, Google, indicações de parceiros | sem promessa de resultado, sem pagar indicação, sem abordar fila do INSS, sem captador |
| B. Primeiro contato | resposta em minutos, 5 perguntas, urgência, agendamento, lista de documentos, ajuda com o gov.br | indeferimento recente = 30 dias para recorrer |
| C. Consulta (entrevista) | história laboral, saúde, família, renda, pedidos anteriores; análise preliminar | linguagem simples; caso inviável dito com franqueza |
| D. Viabilidade | contagem, cálculo, valor e atrasados estimados; parecer | decisão do advogado: aceitar, recusar ou planejar |
| E. Contratação | proposta de honorários (em geral 20–30% dos atrasados, conforme a tabela da seccional), contrato, procurações (judicial e INSS), hipossuficiência, termo LGPD | assinatura gov.br gratuita; explicar o contrato em voz alta |
| F. Cadastro | ficha, pasta, documentos nomeados, responsável, próxima ação | nunca guardar a senha gov.br do cliente |
| G. Via administrativa | requerimento bem instruído, acompanhamento, exigências (30 dias), perícia e avaliação social, justificação rural | exigência perdida = indeferimento |
| H. Via judicial | inicial (em geral JEF), perícia com quesitos, audiência com testemunhas, sentença, recursos, RPV ou precatório | honorários destacados na RPV (EOAB, art. 22 §4º) |
| I. Controladoria | leitura diária do DJEN e dos sistemas, prazo fatal + prazo interno (D-2), dupla conferência, agenda | prazo perdido: tolerância zero |
| J. Comunicação | atualização a cada movimento ou, no mínimo, mensal | silêncio vira reclamação |
| K. Financeiro e encerramento | recebimento, repasse com recibo, nota, devolução de documentos, arquivo | guarda e descarte conforme a LGPD |
| L. Pós-caso | revisão do BPC a cada 2 anos, cessação de incapacidade, planejamento de familiares | fonte de casos recorrentes |

Indicadores: tempo de resposta ao primeiro contato, taxa consulta → contrato, concessões administrativas (%), tempo até
o primeiro pagamento, prazos perdidos (zero), casos parados há mais de 30 dias.

## 5. A equipe do ADV (versão 0.1.0)

| Agente | Lê | Entrega | Checklist (resumo) |
|---|---|---|---|
| Triagem | relato do cliente | `triagem.md` | dados do segurado, linha do tempo, especial, rural, saúde, benefícios anteriores, prazos correndo, qualidade de segurado, renda familiar, benefícios a investigar, documentos com o porquê, riscos, consentimento LGPD |
| Analista documental | CNIS, CTPS, carnês, PPP, processo administrativo | `vinculos.json` + `analise-documental.md` | tabela de períodos com fonte, divergências CNIS × CTPS, indicadores, recolhimentos abaixo do mínimo, atrasos de contribuinte individual, benefícios intercalados, especial e rural possíveis, tempo e carência nos dois cenários |
| Especialista em tempo especial e rural | análise, PPP, LTCAT, documentos rurais | `especial-rural.md` | enquadramento por época, agente e limite, EPI, falhas do PPP, força da prova; rural por ano |
| Especialista em incapacidade e BPC | laudos, CadÚnico, renda | `incapacidade-bpc.md` | DID e DII, qualidade de segurado, carência ou isenção, prova médica, perícia; grupo familiar, renda, exclusões |
| Calculista | `vinculos.json` | `calculo.json` + `planejamento.md` | situação na EC 103 e hoje, tabela de regras com data provável, melhor regra agora × esperando, descarte, contribuições abaixo do mínimo, o que fica fora do cálculo |
| Estrategista | tudo acima | `estrategia.md` | via, interesse de agir, competência, valor da causa, DER e reafirmação, pedidos principal e subsidiários, provas, riscos, prazos, teses a pesquisar, advogado do diabo, recomendação |
| Pesquisador de jurisprudência | teses da estratégia | `pesquisa.md` | cada tese respondida ou "sem precedente localizado", link oficial + data, situação do tema, divergências, lista "pode citar" |
| Redator | estratégia, pesquisa, cálculo | `pecas/<tipo>-<data>.md` | fatos com prova, números do cálculo, só citações conferidas, pedidos na ordem, valor da causa, rol de documentos, parecer ao cliente |
| Revisor | a pasta inteira | `revisao.md` | verificador sem erro, cálculos refeitos, fatos e links conferidos, prazos refeitos, ética e LGPD; nota pela rubrica de 8 critérios e veredito |

Fluxo: `triagem → documentos → cálculo → estratégia → [aprovação 1 do advogado] → pesquisa → redação → revisão → [aprovação 2 do advogado] → protocolo → acompanhamento → encerrado`.

Métodos (como chamar): caso completo, triagem, planejamento, analisar documentos, peça, intimações do dia, acompanhar,
painel, revisar, verificar. Gatilho: citar "ADV" no pedido, ou `/adv:<método>`.

## 6. Integrações

### Em uso (gratuitas, sem cadastro, testadas com chamadas reais)

| Fonte | O que traz | Observação |
|---|---|---|
| DJEN (Comunica PJe) | intimações por OAB, processo ou tribunal, com inteiro teor | base dos prazos; ~20 consultas por janela |
| DataJud (CNJ) | capa e movimentos dos processos | sem partes; atraso de semanas; chave pública do CNJ |
| Banco Central (SGS) | INPC mensal (série 188) e salário mínimo (1619) | correção dos salários no cálculo |
| `pdftotext` (local) | texto do CNIS em PDF | rascunho conferido pelo analista |

### Sem API gratuita (fica com o humano)

Meu INSS (CNIS, requerimento, processo administrativo); peticionamento no PJe/eproc (exige certificado digital).

### Próximas, gratuitas ou já conectadas

Assinatura gov.br (contratos e procurações), Notion ou Google Drive (painel, agenda, ficha do cliente), Google Agenda
(perícias e audiências).

### Possíveis, pagas ou com cadastro (só com autorização)

WhatsApp Business API (mensagens automáticas), ZapSign/Clicksign/D4Sign (assinatura por API), Escavador/Judit/Codilo
(monitoramento de processos), softwares de gestão (ADVBOX, Astrea, Projuris).

## 7. Autonomia e gestão

- **Calculadora `adv`** (linha de comando usada pelos agentes): caso, verificar, cnis, tempo, planejar, rmi, prazo,
  indices, processo, intimacoes, painel, config, doutor.
- **Servidor MCP `adv-dados`** com 7 ferramentas: processo, intimações, prazo, número CNJ, planejar, painel, INPC.
- **Painel do escritório** (substitui o software de gestão): casos por etapa, prazos dos próximos dias e vencidos,
  pendências do verificador.
- **Rotina automática**: intimações e painel todo dia útil às 7h, por cron (em casos reais, na conta `claude`).
- **O que nunca é automático**: escolha da tese, assinatura da peça, protocolo, mensagem ao cliente, ao INSS ou ao Judiciário.

## 8. Regras confirmadas em fonte oficial (2026-11-27)

| Item | Valor |
|---|---|
| Art. 15 EC 103 (pontos) 2026 | 103 (H) / 93 (M); teto 105 (H, 2028) e 100 (M, 2033) |
| Art. 16 (idade mínima) 2026 | 64,5 (H) / 59,5 (M); até 65 (2027) e 62 (2031) |
| Art. 17 (pedágio 50%) | **mais de** 33/28 anos em 13/11/2019 |
| Art. 18 (idade) | 65 (H); mulher 62 desde 2023; 15 anos de contribuição |
| Coeficiente (art. 26) | 60% + 2% por ano acima de 20 (H) / 15 (M), **sem limite de 100%**; o limite é o teto |
| Teto 2026 | R$ 8.475,55 (PI MPS/MF 13/2026) |
| Salário mínimo 2026 | R$ 1.621,00 |
| Recurso ao CRPS | 30 dias corridos (desde 15/07/2023) |
| JEF | dias úteis; INSS sem prazo em dobro (Lei 10.259, art. 9º) |
| Revisão da vida toda | superada (ADIs 2110 e 2111, 2024); sem devolução do recebido até 05/04/2024 |
| Carência do salário-maternidade | inconstitucional para CI, facultativa e segurada especial (ADI 2110) |

O teto anterior a 2022 vem de fonte secundária e está marcado assim no código.

## 9. Estado atual (versão 0.3.0)

- **Roteamento entre modelos:** opus (estrategista, revisor, pesquisador, redator), sonnet (analistas, especialistas,
  atendimento, calculista, triagem, contratação, financeiro), haiku (relacionamento); o que um comando resolve não passa
  por agente. Tabela única em `referencias/roteamento.md`.
- **Código modular:** `lib/` por domínio, um arquivo por comando, MCP em módulos com 13 ferramentas.


- **Equipe:** 15 agentes — atendimento, triagem, organizador documental, analista documental, calculista, especialista em tempo especial e rural,
  especialista em incapacidade e BPC, especialista em salário-maternidade, estrategista (com viabilidade), pesquisador,
  redator, revisor, contratação, relacionamento, financeiro.
- **Processo:** etapas contato → triagem → viabilidade → contratação → documentos → cálculo → estratégia → pesquisa →
  redação → revisão → protocolo → acompanhamento → pagamento → encerrado, com portões do advogado e motivo obrigatório
  para pular etapa.
- **Gestão:** ficha do cliente, contrato, documentos pendentes, próxima ação, agenda com avisos de 7 e 1 dia, prazo
  interno 2 dias úteis antes do fatal, dupla conferência, painel; rotina do escritório agendável.
- **Calculadoras:** aposentadoria (EC 103, RMI com descarte), BPC, rural e híbrida, salário-maternidade, qualidade de
  segurado, atrasados com honorários, RPV e valor da causa, prazos.
- **Modelos:** contrato de honorários, procurações (judicial e INSS), hipossuficiência, termo LGPD, recibo de repasse e
  mensagens ao cliente.
- **Testes:** 38 de unidade (inclui CNIS em PDF fictício no layout real) + fumaça de ponta a ponta; validação aprovada.
- **Não testado ainda:** a equipe inteira num caso (gasta cota) e um CNIS real de cliente.

## 10. Próximos passos e decisões pendentes

1. Testar a equipe num caso fictício completo (consome cota) e com um CNIS real anonimizado.
2. Ligar o EMA (captação) ao ADV: o contato qualificado vira caso.
3. Pontos jurídicos em aberto, tratados como tese: 10 meses de atividade rural da segurada especial no salário-maternidade;
   Bolsa Família na renda do BPC (Decreto 12.534/2025); fim da prorrogação da autodeclaração rural.
4. Notion como painel (opcional) e licença do plugin (só para publicar no diretório oficial).
5. Todo janeiro: teto, salário mínimo e `ANO_TABELAS`.
