> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: requerimento administrativo (anexo ao pedido no Meu INSS) de aposentadoria por idade rural, com pedido
> subsidiário de híbrida. Precisa estar pronto: `adv/vinculos.json` com os períodos rurais, `adv/provas-rurais.json`,
> `adv rural --caso <pasta> --gravar` (gera `rural.json`) e a autodeclaração do segurado especial (até 2022).
> Marcadores principais: `rural.*`, `cliente.*`, espaços de pesquisa, blocos condicionais.

AO INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS
Agência da Previdência Social de [lacuna: agência]

Requerimento de aposentadoria por idade rural (com pedido subsidiário de aposentadoria por idade híbrida)

**{{cliente.nome}}**, CPF {{cliente.cpf}}, nascido(a) em {{cliente.nascimento}}, residente em {{cliente.cidade_uf}}, por seu
advogado ({{escritorio.advogado}}, OAB {{escritorio.oab}}), procuração anexa (Doc. 1), requer a concessão de
**aposentadoria por idade rural**, nos termos a seguir.

## 1. Síntese

O(a) requerente trabalha em regime de economia familiar como segurado(a) especial [lacuna: atividade — lavoura, criação,
pesca artesanal, extrativismo] no imóvel [lacuna: nome e localização do imóvel, área em hectares e módulos fiscais],
desde [lacuna: ano], e completou a idade mínima em [lacuna: data do implemento da idade].

Na data deste requerimento ({{rural.referencia}}), há **{{rural.regras.0.na_der.contados}} meses** de atividade rural no
período imediatamente anterior, desde {{rural.regras.0.na_der.inicio_janela}}, com maior interrupção de
{{rural.regras.0.na_der.maior_lacuna_meses}} meses.

## 2. Requisitos

| Requisito | Exigência | No caso |
|---|---|---|
| Idade | 60 anos (homem) ou 55 (mulher) — CF, art. 201 §7º, II; Lei 8.213, art. 48 §1º | [lacuna: idade na DER] |
| Atividade rural | 180 meses, ainda que descontínuos, no período imediatamente anterior ao requerimento ou ao implemento da idade — Lei 8.213, art. 48 §2º; art. 39, I | {{rural.regras.0.na_der.contados}} meses |
| Qualidade de segurado especial | atividade rural ou período de graça na DER ou no implemento — IN 128, art. 258 | último mês rural: {{rural.regras.0.na_der.ultimo_mes_rural}} |

<!-- SE: direito adquirido pelo implemento da idade -->
### Direito adquirido

Os requisitos de idade e de atividade rural foram preenchidos juntos em [lacuna: data do implemento], quando o(a)
requerente ainda trabalhava no campo. O direito incorporou-se ao patrimônio jurídico nessa data, ainda que o
requerimento seja posterior. [[pesquisa: Tema 642/STJ — atividade rural no implemento da idade e ressalva do direito adquirido]]
<!-- FIM SE -->

## 3. Prova da atividade rural

A atividade é provada por início de prova material contemporâneo, complementado por autodeclaração e, se necessário, por
justificação administrativa (Lei 8.213, art. 55 §3º e art. 106).

Período analisado: {{rural.prova_material.periodo}} — {{rural.prova_material.anos_com_prova}} de
{{rural.prova_material.anos_total}} anos com documento.

| Ano | Documento | Em nome de | Doc. |
|---|---|---|---|
| [lacuna: ano] | [lacuna: documento — certidão, notas de produtor, ITR/CCIR, contrato de parceria, ficha escolar ou de saúde] | [lacuna: titular] | [lacuna: n] |

O início de prova material não precisa cobrir todo o período de carência. [[pesquisa: TNU Súmula 14 — prova material não precisa abranger todo o período]]
Documento em nome do cônjuge ou de membro do grupo familiar que indique a condição de trabalhador rural também serve.
[[pesquisa: TNU Súmula 6 — certidão do cônjuge como início de prova material]]

<!-- SE: autodeclaração (períodos até 31/12/2022) e cadastro (desde 01/01/2023) -->
Até 31/12/2022, a atividade é comprovada pela autodeclaração ratificada por entidades públicas credenciadas (Lei 8.213,
art. 38-B §2º), anexa (Doc. [lacuna: n]). Desde 01/01/2023, pelo cadastro do segurado especial no CNIS (art. 38-B §1º);
havendo divergência, pelos documentos do art. 106 (art. 38-B §4º).
<!-- FIM SE -->

<!-- SE: membro do grupo familiar com renda urbana -->
O trabalho urbano de [lacuna: membro do grupo] não descaracteriza, por si só, a condição de segurado especial dos demais,
porque a atividade rural continua indispensável à subsistência do grupo, como mostram [lacuna: provas].
[[pesquisa: Tema 532/STJ — trabalho urbano de um membro não descaracteriza os demais]]
<!-- FIM SE -->

## 4. Pedido subsidiário: aposentadoria por idade híbrida

Se não reconhecidos os 180 meses de atividade rural no período imediatamente anterior, requer-se a aposentadoria por idade
híbrida (Lei 8.213, art. 48 §3º), somando o tempo rural, ainda que remoto e sem contribuição, ao tempo urbano.

Carência somada: **{{rural.regras.1.carencia_somada}} meses** ({{rural.regras.1.meses_rurais}} rurais e
{{rural.regras.1.meses_urbanos}} urbanos). Exigência: {{rural.regras.1.exigido}}. A regra vale qualquer que seja a última
atividade e sem exigir qualidade de segurado na DER (IN 128, art. 257 §1º). [[pesquisa: Tema 1007/STJ — híbrida com tempo rural remoto]]

## 5. Pedidos

1. Reconhecimento da atividade rural como segurado(a) especial de [lacuna: início] a [lacuna: fim].
2. Concessão da aposentadoria por idade rural desde a DER, no valor de 1 salário mínimo (Lei 8.213, art. 39, I).
3. Subsidiariamente, a aposentadoria por idade híbrida desde a DER.
4. Se houver dúvida sobre algum período, processamento de **justificação administrativa** com as testemunhas indicadas,
   antes de qualquer decisão de indeferimento.

## 6. Documentos

1. Procuração. 2. Documento de identidade e CPF. 3. Autodeclaração do segurado especial. 4. [lacuna: documentos rurais,
um por linha, na ordem da tabela]. 5. CNIS.

{{cliente.cidade_uf}}, {{hoje}}.

{{escritorio.advogado}} — OAB {{escritorio.oab}}
