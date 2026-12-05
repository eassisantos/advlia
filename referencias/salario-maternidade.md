# Salário-maternidade

Código: `ferramentas/lib/beneficios/maternidade.mjs` (`FATOS`, `CATEGORIAS`). Comando: `adv maternidade`. Conferido em 2026-11-27
na [Lei 8.213 compilada](https://www.planalto.gov.br/ccivil_03/leis/l8213compilado.htm), no
[Decreto 3.048](https://www.planalto.gov.br/ccivil_03/decreto/d3048compilado.htm), na IN 128 (com a IN 188/2025) e na
Portaria DIRBEN 1.301/2025.

## Duração

| Fato | Período | Fonte |
|---|---|---|
| Parto (inclusive natimorto) | 120 dias, início entre 28 dias antes e a data do parto | art. 71; IN 128, art. 358 |
| Internação da mãe ou do bebê por mais de 2 semanas | internação + 120 dias após a alta, descontado o recebido antes do parto | art. 71 §3º ([Lei 15.222/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15222.htm)) |
| Síndrome congênita do Zika | +60 dias | art. 71 §2º (Lei 15.156/2025) |
| Adoção ou guarda para adoção (até 12 anos) | 120 dias, pago pelo INSS | art. 71-A; Decreto, art. 93-A |
| Aborto não criminoso | 2 semanas | Decreto, art. 93 §5º |
| Morte da segurada | ao cônjuge sobrevivente, pelo restante | art. 71-B |

## Carência e qualidade

**Sem carência para todas as categorias** desde a ADI 2110 (STF, 21/03/2024): IN 128, art. 195, VI e art. 200 §4º (IN 188/2025),
para requerimentos desde 05/04/2024 e os pendentes, qualquer que seja a data do fato. Exige **qualidade de segurada** na data
do fato (`adv qualidade`); a desempregada em período de graça tem direito, inclusive se dispensada sem justa causa (Decreto,
art. 97 parágrafo único).

**Controvérsia — segurada especial:** a lei ainda fala em 12/10 meses de atividade rural antes do benefício (art. 39 parágrafo
único; Decreto, art. 93 §2º). O INSS dispensa a "carência" (Portaria DIRBEN 1.301/2025, art. 464-A), mas a condição de
segurada especial no fato precisa ser provada. O `adv` mostra quantos dos 10 meses anteriores têm atividade rural; trate a
exigência como tese.

## Valor e quem paga

| Categoria | Valor | Paga |
|---|---|---|
| Empregada | remuneração integral (variável: média de 6 meses) | empresa, que compensa (art. 72 §1º); INSS para empregada de MEI, intermitente (média de 12 meses) e parcial abaixo do mínimo |
| Avulsa | remuneração integral | INSS |
| Doméstica | último salário de contribuição | INSS |
| Contribuinte individual, facultativa, desempregada | 1/12 da soma dos 12 últimos salários de contribuição em até 15 meses; piso de 1 salário mínimo | INSS (art. 73, III) |
| Segurada especial | 1 salário mínimo (se contribui: 1/12 da última contribuição anual) | INSS |

## Prazos

- Pedir em até **5 anos do fato** (IN 128, art. 357 §5º; prescrição das parcelas, Lei 8.213, art. 103 parágrafo único).
  Não há decadência para a concessão. Mãe menor de 16 anos: a prescrição não corre (conferir).
- O INSS deve conceder em até **30 dias** do requerimento; depois, concessão provisória e automática, sem devolução salvo
  má-fé (art. 73-A, [Lei 15.415/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15415.htm)).

## Teses frequentes (conferir)

STJ Súmula 657 (indígena menor de 16 anos segurada especial); IN 128, art. 5º-A (trabalho abaixo da idade mínima conta);
STJ Tema 532 e TNU Súmula 41 (companheiro com trabalho urbano não descaracteriza a segurada especial por si só).
