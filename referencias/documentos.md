# Documentos do caso: subpastas, tipos, nome padrão e checklist

Fonte única com `ferramentas/lib/escritorio/documentos.mjs` (o teste `documentos` compara). Quem classifica é o agente
`organizador-documental`; quem move, nomeia, acha duplicados e confere é o `adv documentos`. Nada é apagado: o inventário
(`adv/documentos.json`) guarda o nome original de cada arquivo. Validade e checklist são **política do escritório**
(ajuste aqui e no código), salvo o CadÚnico: 24 meses, Decreto 6.214/07, art. 12, § 2º (redação do Decreto 12.534/2025),
conferido em 27/11/2026.

## Subpastas de `documentos/`

| Pasta | O que entra |
|---|---|
| `00-recebidos` | como chegou (WhatsApp, e-mail, pendrive, anexo juntado pelo painel com `adv documentos receber`), antes de organizar; a antiga `recebidos/` também conta |
| `01-identificacao` | RG, CPF, CNH, certidões de nascimento, casamento e óbito, união estável |
| `02-residencia` | contas de consumo, declaração de residência |
| `03-renda-e-familia` | CadÚnico, contracheques, extratos, declarações de renda e despesas do grupo familiar |
| `04-previdencia` | CNIS, CTPS, PPP, LTCAT, cartas e processo do INSS, guias de contribuição |
| `05-saude` | laudos, exames, receitas, atestados (**dado sensível**, LGPD art. 11: só quem trabalha no caso) |
| `06-rural` | provas rurais por ano, autodeclaração |
| `07-contrato-e-procuracao` | contrato, procurações, termo LGPD, hipossuficiência |
| `99-a-conferir` | o que o Organizador não teve certeza; `duplicados/` para arquivos repetidos |

## De onde veio cada arquivo

`origemDoArquivo` (em `adv documentos conferir` e na lista do que falta organizar; o painel mostra no detalhe do
arquivo) diz de onde o arquivo veio e quando chegou, sem gravar nada novo:

| Origem | Como se sabe | Quando chegou |
|---|---|---|
| `painel` | anotação "Documento recebido pelo painel" (envio pelo painel ou anexo da Lia juntado) | data da anotação, com quem |
| `whatsapp` | nome dado pelo atendimento (`AAAA-MM-DD-nome-<6 do id>.ext` em `00-recebidos`) ou detalhe `whatsapp` no inventário | data do nome |
| `pasta` | o resto: posto à mão ou trazido pelo SINCRONIZAR | data do arquivo |

Nenhum arquivo tem link público: fica só na pasta do caso.

## Nome padrão

`AAAA-MM-DD_tipo_titular_detalhe.ext`, em minúsculas e sem acento. A data é a **do documento** (emissão, exame, conta);
sem ela, a do recebimento. Ex.: `2026-11-03_laudo_requerente_ortopedista.pdf`, `2026-10-15_comprovante_residencia_requerente_conta-de-luz.jpg`,
`1988-04-02_certidao_casamento_requerente.pdf`. Frente e verso: `detalhe` = `frente` e `verso`.

## Titulares

`requerente` e os parentescos do BPC (`conjuge`, `companheiro`, `pai`, `mae`, `padrasto`, `madrasta`, `irmao`, `filho`,
`enteado`, `menor_tutelado`, `avo`, `neto`, `tio`, `sobrinho`, `primo`, `genro_nora`, `sogro`, `cunhado`, `outro`) e
`instituidor` (o falecido, na pensão por morte). No BPC, a renda é do grupo: o titular de cada contracheque importa.

## Tipos

| Tipo | Nome | Subpasta | Validade (dias) |
|---|---|---|---|
| `rg` | RG | `01-identificacao` | — |
| `cpf` | CPF | `01-identificacao` | — |
| `cnh` | CNH | `01-identificacao` | — |
| `certidao_nascimento` | certidão de nascimento | `01-identificacao` | — |
| `certidao_casamento` | certidão de casamento | `01-identificacao` | — |
| `certidao_obito` | certidão de óbito | `01-identificacao` | — |
| `declaracao_uniao` | declaração ou escritura de união estável | `01-identificacao` | — |
| `comprovante_residencia` | comprovante de residência | `02-residencia` | 90 |
| `declaracao_residencia` | declaração de residência | `02-residencia` | 90 |
| `cadunico` | folha resumo do CadÚnico | `03-renda-e-familia` | 730 |
| `contracheque` | contracheque | `03-renda-e-familia` | — |
| `extrato_bancario` | extrato bancário | `03-renda-e-familia` | — |
| `extrato_beneficio` | extrato de benefício | `03-renda-e-familia` | — |
| `declaracao_renda` | declaração de renda | `03-renda-e-familia` | — |
| `comprovante_despesa` | comprovante de despesa | `03-renda-e-familia` | — |
| `cnis` | CNIS | `04-previdencia` | — |
| `ctps` | CTPS | `04-previdencia` | — |
| `ppp` | PPP | `04-previdencia` | — |
| `ltcat` | LTCAT | `04-previdencia` | — |
| `carta_inss` | carta do INSS | `04-previdencia` | — |
| `processo_administrativo` | processo administrativo | `04-previdencia` | — |
| `carne_contribuicao` | guia ou carnê de contribuição | `04-previdencia` | — |
| `laudo` | laudo médico | `05-saude` | 180 |
| `exame` | exame | `05-saude` | — |
| `receita` | receita | `05-saude` | — |
| `atestado` | atestado | `05-saude` | — |
| `prova_rural` | prova rural | `06-rural` | — |
| `autodeclaracao_rural` | autodeclaração rural | `06-rural` | — |
| `contrato` | contrato de honorários | `07-contrato-e-procuracao` | — |
| `procuracao` | procuração | `07-contrato-e-procuracao` | — |
| `termo_lgpd` | termo LGPD | `07-contrato-e-procuracao` | — |
| `declaracao_hipossuficiencia` | declaração de hipossuficiência | `07-contrato-e-procuracao` | — |
| `outro` | documento a conferir | `99-a-conferir` | — |

## Checklist por benefício

| Benefício | Precisa ter (do requerente; "ou" = basta um) |
|---|---|
| `aposentadoria` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `cnis` · `ctps` |
| `aposentadoria_especial` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `cnis` · `ctps` · `ppp` |
| `aposentadoria_rural` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `cnis` · `autodeclaracao_rural` · `prova_rural` |
| `bpc_loas` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `cadunico` |
| `incapacidade` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `cnis` · `laudo` |
| `pensao_por_morte` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `certidao_obito` · `cnis` |
| `salario_maternidade` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `certidao_nascimento` · `cnis` |
| `auxilio_acidente` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `cnis` · `laudo` |
| `revisao` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `carta_inss` · `cnis` |
| `planejamento` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` · `cnis` |
| `outro` | `rg` ou `cnh` · `comprovante_residencia` ou `declaracao_residencia` |

O laudo do BPC por deficiência e as provas de cada caso concreto o especialista acrescenta às pendências: o checklist é o
mínimo para abrir o requerimento.

## Classificação (o que o Organizador grava em `adv/classificacao-documentos.json`)

```json
[{ "arquivo": "00-recebidos/IMG-20261120-WA0003.jpg", "tipo": "rg", "titular": "requerente", "data": "2015-06-10", "detalhe": "frente", "legivel": true }]
```

`arquivo` como o `adv documentos listar` mostra; `data` AAAA-MM-DD ou vazia; `legivel: false` vira pedido de reenvio.

## Painel: seção Documentos

A seção Documentos do painel web (decisão do dono, 03/12/2026) usa `adv documentos todos` (inventário e o que chegou
sem organizar, de todos os casos, sem conteúdo) e a contagem do que chegou (`documento_novo` no `adv painel --web`).
A organizar, Faltando, Todos os documentos, Modelos de peças e Contratos. O painel não envia pedido ao cliente: abre a
conversa ou copia o texto.
