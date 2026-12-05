# Regras de aposentadoria do RGPS (urbana)

Código: `ferramentas/lib/calculo/regras.mjs` (`pontosArt15`, `idadeArt16`, `idadeArt18`, `coeficienteArt26`, `planejar`). Fonte:
[EC 103/2019](https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc103.htm), conferida em 2026-11-27. Mudou a
tabela aqui, mude o código e o teste `regras.test.mjs`.

## Direito adquirido até 13/11/2019

| Regra | Requisitos até 13/11/2019 | Cálculo |
|---|---|---|
| Tempo de contribuição | 35 anos (H) / 30 (M) + 180 contribuições | média dos 80% maiores desde 07/1994 × fator previdenciário; sem fator com 96/86 pontos (Lei 8.213, art. 29-C) |
| Idade | 65 (H) / 60 (M) + 180 contribuições | 70% + 1% por grupo de 12 contribuições (até 100%) da média dos 80% maiores; fator só se favorável |
| Especial | 15, 20 ou 25 anos de atividade especial | 100% da média dos 80% maiores, sem fator |

## Transições (filiados até 13/11/2019)

| Artigo | Requisitos | Coeficiente |
|---|---|---|
| Art. 15 — pontos | 35/30 anos + pontos (idade + tempo): 96/86 em 2019, +1 por ano até 105 (H, 2028) e 100 (M, 2033) | art. 26 |
| Art. 16 — idade mínima | 35/30 anos + idade 61/56 em 2019, +6 meses por ano até 65 (H, 2027) e 62 (M, 2031) | art. 26 |
| Art. 17 — pedágio 50% | **mais de** 33/28 anos em 13/11/2019; 35/30 + 50% do que faltava | média × fator previdenciário |
| Art. 18 — idade | 65 (H); mulher 60 em 2019, +6 meses por ano até 62 (2023); 15 anos de contribuição | art. 26 |
| Art. 20 — pedágio 100% | idade 60/57; 35/30 + 100% do que faltava em 13/11/2019 | 100% da média |
| Art. 21 — especial | idade + tempo de contribuição = 66/76/86 pontos, com 15/20/25 anos de efetiva exposição | art. 26 (§5º para o de 15) |

Tabela do art. 15: 2026 = 103 (H) / 93 (M); 2027 = 104/94; 2028 = 105/95 … 2033 = 105/100.
Tabela do art. 16: 2026 = 64,5 (H) / 59,5 (M); 2027 = 65/60; 2028 = 65/60,5 … 2031 = 65/62.

## Permanentes (filiados depois de 13/11/2019) — art. 19

Idade 65 (H) / 62 (M) + 20 (H) / 15 (M) anos de contribuição. Especial: 55, 58 ou 60 anos de idade com 15, 20 ou 25 anos de
atividade especial.

## Coeficiente (art. 26 §§2º e 5º)

60% + 2% por ano inteiro acima de 20 anos de contribuição (homem; especial de 20 e 25) ou 15 anos (mulher; especial de 15).
**Não há limite de 100%**: o limite é o teto. Média de 100% dos salários desde 07/1994 (art. 26, caput); descarte das
contribuições que reduzam a média, desde que mantidos os requisitos, e elas saem de todo cômputo (art. 26 §6º).

## Como o `adv planejar` decide

- Requisito de idade se confere pela data de aniversário (calendário); pontos somam idade e tempo em anos com fração
  (ano comercial de 360 dias), como no cálculo do INSS.
- A data provável supõe **contribuição contínua** a partir da referência. Se o cliente parou de contribuir, diga no
  planejamento e calcule também `--sem-projecao`.
- Fora do escopo (o Calculista marca `[conferir no cálculo manual]`): professor (arts. 15 §3º, 16 §2º, 19 §1º, II),
  pessoa com deficiência (LC 142/2013), rural e híbrida por idade (Lei 8.213, art. 48), RPPS, fator previdenciário (tábua
  do IBGE vigente na DIB).

## Situação de teses (conferir na pesquisa antes de citar)

- Revisão da vida toda: o STF julgou o art. 3º da Lei 9.876/99 obrigatório (ADIs 2110 e 2111, 21/03/2024), superando o
  Tema 1102; embargos de 10/04/2025 dispensaram a devolução do que foi recebido por decisões até 05/04/2024.
- Carência do salário-maternidade para contribuinte individual, facultativa e segurada especial: declarada
  inconstitucional na ADI 2110 (21/03/2024).
