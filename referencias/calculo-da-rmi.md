# Salário de benefício e RMI

Código: `ferramentas/lib/calculo/rmi.mjs` e `ferramentas/lib/nucleo/tabelas.mjs` (`TETO`, `SALARIO_MINIMO`, `ANO_TABELAS`). O `adv rmi`
dá uma **estimativa para planejamento**; o valor oficial é o da carta de concessão.

## Regras aceitas pelo `adv rmi --regra`

`art15_pontos`, `art16_idade_progressiva`, `art18_idade`, `art19_permanente`, `art20_pedagio100`, `art17_pedagio50` (só o
salário de benefício; falta o fator previdenciário), `da_tempo`, `da_idade`. Híbrida: sem regra própria; use `art18_idade`
como aproximação e marque `[conferir no cálculo manual]`. Salário mínimo e teto de uma competência: `adv indices valor`.

## Passos

1. Salários de contribuição desde 07/1994 (`vinculos.json → salarios`), dos períodos do cenário. Concomitantes somam
   (Lei 8.213, art. 32, na redação da Lei 13.846/2019).
2. Cada salário limitado ao teto da competência; depois de 11/2019, salário abaixo do mínimo sai da média (CF, art. 195 §14).
3. Correção pelo INPC (Lei 8.213, art. 29-B): o salário da competência C é multiplicado pela variação do INPC dos meses
   seguintes a C até o mês anterior à DIB. **Convenção do `adv`**: confira contra a portaria mensal de fatores de
   atualização do MPS antes de levar o valor a uma peça; diferença de um mês na correção muda o resultado em décimos.
4. Média de 100% (EC 103, art. 26) ou dos 80% maiores (direito adquirido).
5. Coeficiente da regra (sem limite de 100%) e limites da RMI: nunca abaixo do mínimo nem acima do teto da DIB.
6. Descarte (art. 26 §6º): o `adv` testa descartar os menores salários, um a um, enquanto se mantêm o tempo mínimo da regra
   (inclusive os pontos) e a carência de 180; cada salário descartado tira um mês do tempo e do coeficiente.

## Tabelas

O INPC vem do Banco Central (`adv indices atualizar`, série 188). Teto e mínimo estão em `lib/nucleo/tabelas.mjs`, com o ato de
cada vigência: teto oficial conferido de 2022 a 2026 (2026: R$ 8.475,55, PI MPS/MF 13/2026); antes de 2022, tabela
secundária com os atos indicados (2006, 2010 e 2011 têm valores intermediários a conferir). Salário mínimo pela série 1619
do SGS (2026: R$ 1.621,00). Todo início de ano: atualize `TETO`, `SALARIO_MINIMO` e `ANO_TABELAS`, rode os testes e
registre no `CHANGELOG.md`.

## Não calculado pelo `adv`

Fator previdenciário (precisa da expectativa de sobrevida da tábua do IBGE vigente na DIB), RMI de professor e de PcD,
revisões de benefício já concedido, atrasados com juros e correção (use o manual de cálculos da Justiça Federal).
