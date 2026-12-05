# Roteiros do atendimento (WhatsApp, caminho B)

Decisão do dono, 04/12/2026: a inteligência dos agentes do LíderHub (estudo em `conhecendomike/agente-bpc-loas/`) entra
no atendimento do ADV, **reescrita com as regras dele** (`referencias/whatsapp.md`). Fonte única no código:
`ROTEIROS` e `CRITERIOS_PADRAO` em `ferramentas/lib/atendimento/roteiros.mjs` (o teste `roteiros-atendimento` compara as
tabelas desta página com o código).

## Como funciona

- Cada roteiro tem **quando usar**, **dados** que anota, **etapas** (o passo a passo que o modelo segue), critérios de
  **fora do perfil** e a **base** (fatos com fonte, perguntas frequentes e objeções). A base informa; quem decide são as
  etapas.
- O atendente escolhe o roteiro (`registrar_ficha`, campo `roteiro`), grava os dados (`registrar_dados_roteiro`) e, no
  BPC, estima a renda por pessoa com o motor do `adv` (`estimar_renda_bpc`, que usa `analisarBpc`; o resultado não é
  dito à pessoa). Datas entram como DD/MM/AAAA ou MM/AAAA e são gravadas como AAAA-MM-DD ou AAAA-MM (tipo `data`).
- **Fora do perfil** (decisão do dono, 04/12/2026): quando um critério não bate, `marcar_fora_do_perfil` anota o
  critério, põe a conversa na fila com o motivo `fora_do_perfil` e o atendente responde só com uma frase neutra. Nunca
  diz que a pessoa não tem direito; quem decide encerrar é uma pessoa da equipe (motivo de fechamento "Sem direito
  aparente" ou "Fora da área do escritório").
- Preço e honorários continuam só com proposta aprovada pela advogada.
- O que mudou em relação ao LíderHub: sem "desqualificar" automático; renda por pessoa pelo motor do `adv` (o Bolsa
  Família entra desde o Decreto 12.534/2025, e entre 1/4 e 1/2 salário mínimo o atendimento segue, porque a via é
  judicial); sem retorno agendado pelo atendimento (o ADV não manda a primeira mensagem); o fim do roteiro é a consulta
  com a advogada.

## Proposta padrão (lote 2)

Decisão do dono, 04/12/2026. A advogada escreve e aprova **uma vez, por roteiro**, o texto da proposta de honorários
(`<escritorio>/atendimento/propostas-padrao.json`; `lib/atendimento/propostas.mjs`).

- `adv whatsapp proposta-padrao [--roteiro <id>]` mostra a situação; `--texto -` (entrada padrão) ou `--modelo` grava o
  texto como rascunho (`--modelo` parte do que o escritório usava; existe para o BPC); `--aprovar --por <nome> [--hash]`
  aprova; `--retirar` tira a aprovação. No painel: Ajustes › Atendimento › Propostas padrão, só a advogada.
- A aprovação guarda o SHA-256 do texto. **Mudou o texto, a aprovação cai** até ela aprovar de novo. Não se aprova texto
  com marcador (`[lacuna]`, `{{…}}`) nem com o que a guarda de saída barra (promessa de resultado, senha…).
- O atendente apresenta com `apresentar_proposta_padrao`: o sistema manda o **texto exato** depois da introdução do
  modelo e pergunta "Fica bom assim para você?". Depois disso, o valor aprovado pode ser repetido na conversa.
- `registrar_resposta_proposta`: **aceitou** ("sim", "fica bom", "vamos fazer", "o que precisa?"; "entendi" e "hum" não
  são aceite) abre o caso, anota o aceite e o atendente colhe os dados do contrato; **objecao** é respondida uma vez,
  com a base, sem pressão; **recusou** só depois de uma objeção respondida, e vai para a equipe (`fora_do_perfil`).
- Sem proposta padrão aprovada, nada muda: quem pergunta preço vai para a advogada (`honorarios`). Contrato e assinatura
  continuam com ela.

## Critérios do escritório (`atendimento/config.json` › `roteiros`)

| Critério | Padrão | O que faz |
|---|---|---|
| `bpc_idade_minima` | 64 | a partir dessa idade, o BPC do idoso vai direto à renda da casa (a lei pede 65) |
| `bpc_condicao_unica_adulto` | sim | adulto abaixo da idade mínima cuja única condição é autismo, ansiedade ou pânico vai para a equipe |

`roteiros.ativos`: lista dos roteiros ligados. **Vazia = os previdenciários** (`AREAS_PADRAO`: atendimento e
previdenciário); com lista, só os da lista. A triagem fica sempre ligada. Os roteiros de outras áreas (trabalhista,
bancário, consumidor) **só valem se o escritório os listar** (decisão de 04/12/2026, lote 4: escritório previdenciário
não passa a atender trabalhista sem ligar), por exemplo `adv whatsapp config --campo roteiros.ativos` com
`bpc,incapacidade,auxilio_acidente,maternidade,trabalhista,vinculo`. Assunto de roteiro desligado cai na triagem como
`fora_da_area`.

## Roteiros

| Roteiro | Nome | Área |
|---|---|---|
| `triagem` | Triagem | atendimento |
| `bpc` | BPC/LOAS | previdenciario |
| `incapacidade` | Auxílio-doença e aposentadoria por invalidez | previdenciario |
| `auxilio_acidente` | Auxílio-acidente | previdenciario |
| `maternidade` | Salário-maternidade | previdenciario |
| `trabalhista` | Trabalhista | trabalhista |
| `vinculo` | Reconhecimento de vínculo | trabalhista |
| `rescisao_indireta` | Rescisão indireta | trabalhista |
| `acidente_trabalho` | Acidente de trabalho e doença ocupacional | trabalhista |
| `consignado` | Cartão consignado (RMC/RCC) | bancario |
| `conta_suspensa` | Conta suspensa ou invadida | consumidor |
| `apostas` | Ludopatia e apostas (bets) | consumidor |

### Fora do perfil

| Roteiro | Critério |
|---|---|
| `triagem` | `fora_da_area` |
| `bpc` | `ja_recebe_beneficio` |
| `bpc` | `sem_idade_nem_doenca` |
| `bpc` | `condicao_unica_adulto` |
| `bpc` | `fora_da_lista_sem_limitacao` |
| `bpc` | `tratamento_curto` |
| `bpc` | `mei_ativo` |
| `bpc` | `renda_acima` |
| `bpc` | `terceiro_fora_da_familia` |
| `incapacidade` | `ja_aposentado` |
| `incapacidade` | `sem_afastamento` |
| `incapacidade` | `sem_cobertura_inss` |
| `incapacidade` | `doenca_antes_de_contribuir` |
| `incapacidade` | `terceiro_fora_da_familia` |
| `auxilio_acidente` | `categoria_sem_cobertura` |
| `auxilio_acidente` | `ja_aposentado` |
| `auxilio_acidente` | `ja_recebe_auxilio_acidente` |
| `auxilio_acidente` | `sem_sequela` |
| `auxilio_acidente` | `sem_cobertura_inss` |
| `auxilio_acidente` | `terceiro_fora_da_familia` |
| `maternidade` | `ja_recebeu` |
| `maternidade` | `paga_pela_empresa` |
| `maternidade` | `fato_ha_mais_de_5_anos` |
| `maternidade` | `sem_cobertura_inss` |
| `maternidade` | `terceiro_fora_da_familia` |
| `trabalhista` | `prescricao_bienal` |
| `trabalhista` | `terceiro_fora_da_familia` |
| `vinculo` | `prescricao_bienal` |
| `vinculo` | `trabalho_eventual` |
| `vinculo` | `sem_subordinacao` |
| `vinculo` | `terceiro_fora_da_familia` |
| `rescisao_indireta` | `sem_falta_grave` |
| `rescisao_indireta` | `terceiro_fora_da_familia` |
| `acidente_trabalho` | `prescricao_bienal` |
| `acidente_trabalho` | `sem_relacao_com_trabalho` |
| `acidente_trabalho` | `terceiro_fora_da_familia` |
| `consignado` | `contratou_e_usou_cartao` |
| `consignado` | `terceiro_fora_da_familia` |
| `conta_suspensa` | `conta_recuperada` |
| `conta_suspensa` | `terceiro_fora_da_familia` |
| `apostas` | `terceiro_fora_da_familia` |

### Dados do BPC/LOAS

`para_quem`, `nome_beneficiario`, `ja_recebe_beneficio`, `ja_tem_advogado`, `idade_beneficiario`,
`doenca_ou_deficiencia`, `doenca`, `doenca_da_lista`, `tem_limitacao`, `tempo_limitacao`, `pessoas_na_casa`,
`quem_ganha_o_que`, `mei_ou_empresa`, `cadunico`, `renda_por_pessoa`, `tem_laudo`, `vai_pegar_laudo`, `pedido_no_inss`,
`objecao`.

### Dados do Auxílio-doença e aposentadoria por invalidez

`situacao`, `ja_aposentado`, `ja_tem_advogado`, `profissao`, `vinculo`, `doenca`, `desde_quando`,
`afastado_mais_15_dias`, `foi_acidente`, `doenca_grave_lista`, `ultima_contribuicao`, `mais_de_120`, `desempregado`,
`beneficio_ate`, `data_carta_inss`, `pericia_marcada`, `cobertura_inss`, `tem_laudo`, `precisa_de_ajuda_constante`,
`objecao`.

### Dados do Auxílio-acidente

`tipo_acidente`, `data_acidente`, `vinculo_no_acidente`, `ja_aposentado`, `ja_recebe_auxilio_acidente`,
`ja_tem_advogado`, `sequela`, `sequela_atrapalha`, `recebeu_auxilio_doenca`, `beneficio_ate`, `ultima_contribuicao`,
`cobertura_inss`, `tem_cat`, `tem_laudo`, `data_carta_inss`, `objecao`.

### Dados do Salário-maternidade

`fato`, `data_fato`, `ja_recebeu`, `ja_tem_advogado`, `categoria`, `carteira_ativa`, `empresa_pagou`,
`ultima_contribuicao`, `mais_de_120`, `desempregada`, `trabalho_rural`, `idade_mae_no_fato`, `internacao`,
`pedido_no_inss`, `data_carta_inss`, `cobertura_inss`, `prazo_maternidade`, `objecao`.

### Dados do Trabalhista

`ainda_trabalha`, `carteira_assinada`, `funcao`, `tempo_empresa`, `data_saida`, `forma_saida`, `problemas`,
`recebeu_verbas`, `provas`, `ja_tem_advogado`, `prazo_trabalhista`, `objecao`.

### Dados do Reconhecimento de vínculo

`como_contratado`, `ainda_trabalha`, `data_inicio`, `data_saida`, `funcao`, `dias_por_semana`, `horario_fixo`,
`recebia_ordens`, `podia_mandar_outro`, `como_recebia`, `provas`, `ja_tem_advogado`, `prazo_trabalhista`, `objecao`.

### Dados do Rescisão indireta

`ainda_trabalha`, `carteira_assinada`, `funcao`, `tempo_empresa`, `falta_grave`, `desde_quando`, `salario_atrasado`,
`fgts_depositado`, `provas`, `ja_tem_advogado`, `objecao`.

### Dados do Acidente de trabalho e doença ocupacional

`tipo`, `o_que_aconteceu`, `data_acidente`, `carteira_assinada`, `ainda_trabalha`, `teve_cat`, `afastou_mais_15_dias`,
`auxilio_acidentario`, `data_alta`, `demitido_apos_alta`, `data_saida`, `sequela`, `culpa_empresa`, `ja_tem_advogado`,
`prazo_trabalhista`, `objecao`.

### Dados do Cartão consignado (RMC/RCC)

`beneficio_tipo`, `banco`, `tipo_desconto`, `quando_comecou`, `pediu_cartao`, `recebeu_cartao`, `usou_cartao`,
`o_que_achou_que_contratou`, `tem_extrato`, `ja_reclamou`, `ja_tem_advogado`, `objecao`.

### Dados do Conta suspensa ou invadida

`plataforma`, `o_que_aconteceu`, `data`, `usa_para_trabalho`, `prejuizo`, `tentou_recuperar`,
`golpista_pedindo_dinheiro`, `tem_prints`, `boletim_ocorrencia`, `ja_tem_advogado`, `objecao`.

### Dados do Ludopatia e apostas (bets)

`quem_apostou`, `idade_apostador`, `plataformas`, `periodo`, `data_ultima_aposta`, `saldo_nao_devolvido`,
`valor_nao_devolvido`, `depositou_apos_proibicao`, `valor_perdido`, `diagnostico`, `pediu_para_parar`, `tem_extratos`,
`dividas`, `ja_tem_advogado`, `objecao`.

### Fontes da base do BPC/LOAS

Lei 8.742/93, art. 20 (caput, §§4º, 10 e 14) e art. 21; Decreto 6.214/2007, art. 12 §2º (CadÚnico atualizado há no
máximo 24 meses), art. 22 (sem abono anual) e art. 23 (não gera pensão por morte; o resíduo vai aos herdeiros),
conferidos em 04/12/2026 no Planalto; o restante em `referencias/bpc.md` (conferido em 27/11/2026).

### Estimativas dos roteiros previdenciários (lote 3)

- `estimar_cobertura_inss` (incapacidade, auxílio-acidente e maternidade): qualidade de segurado na data do fato pelo
  motor do `adv` (`qualidadeEm`), com o último mês de contribuição, mais de 120 contribuições (art. 15 §1º), desemprego
  (§2º) e, no benefício cortado, a graça contada da cessação (Decreto 3.048, art. 13, II). O resultado não é dito à
  pessoa; `sem_cobertura_inss` só pode ser marcado depois dela e se ela der fora do período de graça.
- `estimar_maternidade`: quem paga, período e o limite de 5 anos para pedir, pelo `analisarMaternidade`.
  `fato_ha_mais_de_5_anos` só depois dela, com a idade da mãe no parto gravada e de 16 anos ou mais (a prescrição não
  corre contra menor de 16).
- Benefício com data para acabar: a prorrogação se pede ao INSS **antes** da data de cessação (Lei 8.213, art. 60 §9º;
  Decreto 3.048, art. 78 §§2º e 4º); a lei e o decreto não fixam um número de dias antes, e o roteiro não diz um. O
  atendimento passa à equipe como prazo correndo.

### Fontes da base dos roteiros do lote 3

Lei 8.213/91, arts. 15 (I, II, §§1º e 2º), 18 §1º, 25 I, 26 I e II, 42 (caput e §2º), 45, 59 (caput e §1º), 60 (§§3º,
8º e 9º), 61, 86 (caput e §§1º a 3º), 124 (I, IV e V) e 151; Decreto 3.048/99, arts. 13 II e 78 (§§1º a 4º),
conferidos no Planalto em 04/12/2026. Salário-maternidade: `referencias/salario-maternidade.md` (conferida em
27/11/2026). A Lei 15.371/2026 (salário-paternidade, vigência em 01/01/2027) também insere um art. 73-A na Lei 8.213,
numeração que a compilação do Planalto mostra com a redação da Lei 15.415/2026 (concessão do salário-maternidade em 30
dias): ver "Normas conferidas em 04/12/2026" abaixo.

### Roteiros de outras áreas (lote 4)

Código em `ferramentas/lib/atendimento/roteiros-outras-areas.mjs` (`ROTEIROS_OUTRAS_AREAS`, somado a `ROTEIROS`).

- `estimar_prazo_trabalhista` (trabalhista, vínculo, acidente de trabalho): 2 anos depois da saída da empresa
  (Constituição, art. 7º, XXIX; CLT, art. 11). Faltando 90 dias ou menos, põe a conversa na fila como prazo correndo,
  urgente. `prescricao_bienal` só depois dela e se os 2 anos já passaram (a advogada confere o aviso prévio).
- Rescisão indireta: o atendimento nunca orienta a pessoa a parar de trabalhar, faltar ou pedir demissão. Quem já
  saiu vai para o roteiro trabalhista.
- Caso sensível (assédio sexual, agressão, discriminação, ameaça): acolhe em uma frase, não pede detalhes e passa à
  equipe (`vulnerabilidade`).
- Consignado e conta suspensa: nunca pedir senha nem código; se a pessoa mandar, dizer para não mandar.
- Percentuais da Lei 10.820/2003, art. 6º §5º (redação da Lei 14.601/2023), só para a equipe: limite de 45% do
  benefício, sendo 35% para empréstimos, 5% para o cartão de crédito consignado (RMC) e 5% para o cartão consignado de
  benefício (RCC); no BPC, 35% (30% + 5% para cartões, §5º-A). A base do roteiro não traz números, porque a guarda de
  saída barra percentual fora da proposta aprovada.
- **Risco à vida** (`RISCO_A_VIDA` em `regras.mjs`, vale em qualquer assunto): fala em se matar, tirar a própria vida
  ou não querer mais viver é detectada antes do modelo, mesmo com uma pessoa no controle. O atendimento manda o CVV
  (188, gratuito, 24 h) e o SAMU (192), passa a conversa à equipe e põe na fila como `vulnerabilidade` urgente.

### Fontes da base dos roteiros do lote 4

Constituição, art. 7º, XXIX; CLT, arts. 2º, 3º, 11 e 483 (alíneas a a g e §3º); Lei 8.213/91, arts. 19, 20 (I, II e
§1º), 21 (I e IV, d), 22 e 118; CDC, arts. 6º VIII, 14, 27 e 42 parágrafo único; Lei 10.820/2003, art. 6º §§5º e 5º-A;
Marco Civil da Internet (Lei 12.965/2014), arts. 7º IV e VI e 19, conferidos no Planalto em 04/12/2026.

### Normas conferidas em 04/12/2026 (Planalto e Congresso)

- **Apostas: MP 1.394, de 25/09/2026.** Proíbe exploração, oferta, intermediação e publicidade das apostas de quota fixa
  (esportivas e jogos on-line) e revoga quase toda a Lei 14.790/2023. Novos depósitos vedados desde a publicação; sites
  fora do ar 10 dias depois; restituição dos valores devidos e das apostas em aberto, prêmios apurados pagos (arts. 7º a
  9º); instituições financeiras têm 7 dias depois de receber os dados. **Em tramitação**, prazo final 04/03/2027:
  convertida, alterada ou caducada, reveja o roteiro `apostas` e o aviso dele. A MP não trata de menores.
- **Consignado: MP 1.355/2026 sem vigência desde 31/08/2026** (Ato Declaratório do Congresso nº 89/2026). Vale o texto
  compilado da Lei 10.820 (os percentuais acima). Contrato assinado entre 04/05 e 31/08/2026 pode seguir a regra da MP:
  a advogada confere. Não foi feita busca completa por norma posterior.
- **Art. 73-A da Lei 8.213: numeração duplicada.** A Lei 15.415/2026 (em vigor) o usa para o prazo de 30 dias do
  salário-maternidade; a Lei 15.371/2026 (vigência 01/01/2027) o usa para o salário-paternidade e também mexe nos arts.
  71-B e 72. Sem nota de retificação nas duas páginas (o DOU não foi aberto). **Revisar em janeiro de 2027** o roteiro
  `maternidade`, `referencias/salario-maternidade.md` e `lib/beneficios/maternidade.mjs`.

## Roteiros no painel e no terminal (lote 5)

- `adv whatsapp roteiros` e Ajustes › Atendimento › Roteiros (só a advogada; `lib/atendimento/visao-roteiros.mjs`, rota
  `/api/roteiros`): ligar e desligar, o que cada um pergunta e quando passa à equipe, critérios do BPC e as conversas
  marcadas fora do perfil (contato, nome, critério e data; o que a pessoa contou fica na conversa).
- Pelo painel gravam-se `roteiros.ativos` (sempre com a triagem), `roteiros.bpc_idade_minima` (18 a 65) e
  `roteiros.bpc_condicao_unica_adulto`. Roteiro com aviso (apostas) pede confirmação para ligar.
- Avaliação: pelo menos um cenário por roteiro; o campo `roteiros` do cenário liga os de outras áreas.
