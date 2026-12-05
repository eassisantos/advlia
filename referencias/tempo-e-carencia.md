# Tempo de contribuição e carência

Código: `ferramentas/lib/calculo/tempo.mjs` (`TIPOS`, `FATORES_CONVERSAO`, `calcularTempo`). O `adv tempo` é a única fonte de
números de tempo e carência do caso.

## Como o `adv` conta

1. Junta os períodos do cenário (`reconhecido` ou `pretendido`) até a data de referência.
2. Concomitância conta uma vez; no trecho sobreposto vale o enquadramento mais favorável (especial de 15 > 20 > 25 > comum).
3. Cada trecho é contado em anos, meses e dias incluindo o primeiro e o último dia, e somado no ano comercial (mês de 30 dias).
4. Especial até 13/11/2019 é convertido em comum pelo fator; depois da EC 103 conta como especial, mas não converte (art. 25 §2º).
5. Carência = número de competências (meses) distintas com contribuição que conta para carência.

## Fatores de conversão (Decreto 3.048/99, art. 70)

| Especial de | Homem | Mulher |
|---|---|---|
| 15 anos | 2,33 | 2,00 |
| 20 anos | 1,75 | 1,50 |
| 25 anos | 1,40 | 1,20 |

## O que conta para tempo e carência

| Situação | Tempo | Carência | Fonte |
|---|---|---|---|
| Empregado, doméstico, avulso | sim | sim (presume-se o recolhimento) | Lei 8.213, art. 27, I; art. 34 |
| Contribuinte individual e facultativo | sim | sim, a partir do 1º recolhimento em dia; os em atraso antes dele não contam | art. 27, II |
| Recolhimento abaixo do mínimo depois de 13/11/2019 | não, sem complementar ou agrupar | não | CF, art. 195 §14 (EC 103) |
| Benefício por incapacidade intercalado com contribuição | sim | sim | Lei 8.213, art. 55, II; STF Tema 1125 |
| Benefício não intercalado | não | não | — |
| Rural (segurado especial) antes de 11/1991 | sim, para benefício urbano | não | art. 55 §2º |
| Rural depois de 10/1991 | só com contribuição | — | art. 55 §2º; art. 39, II |
| Tempo de RPPS com CTC | sim (contagem recíproca) | sim | art. 94 |
| Militar | sim | sim | art. 55, I |

## Carências

| Benefício | Carência | Fonte |
|---|---|---|
| Aposentadorias programadas e especial | 180 contribuições | Lei 8.213, art. 25, II |
| Auxílio por incapacidade temporária e permanente | 12 (isenta em acidente e nas doenças da lista do art. 151) | art. 25, I; art. 26, II |
| Salário-maternidade (CI, facultativa, especial) | inexigível desde a ADI 2110 (2024) | STF, ADI 2110 |
| Pensão por morte, auxílio-acidente, auxílio-reclusão | sem carência (reclusão: 24, Lei 13.846/19) | art. 26 |

Na peça, cite o dispositivo conferido pelo Pesquisador, não esta tabela.
