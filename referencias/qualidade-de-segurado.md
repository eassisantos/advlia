# Qualidade de segurado

Código: `ferramentas/lib/calculo/qualidade.mjs`. Comando: `adv qualidade --caso <pasta> --data <fato>`.

| Situação | Período de graça | Fonte (Lei 8.213, art. 15) |
|---|---|---|
| Em gozo de benefício | sem limite | I |
| Deixou de contribuir (obrigatório) | 12 meses | II |
| Mais de 120 contribuições sem perda da qualidade | +12 meses | §1º |
| Desemprego comprovado (registro ou outros meios aceitos pela jurisprudência) | +12 meses | §2º |
| Facultativo | 6 meses | VI |
| Perda | dia seguinte ao prazo de recolhimento da contribuição do mês seguinte ao fim da graça (dia 16 do 2º mês) | §4º |

Exemplo: última contribuição em 01/2024 → graça até 01/2025 → perda em 16/03/2025. Segurado especial: a graça conta da
cessação da atividade rural; entre atividades rurícolas não há perda (IN 128, art. 259). Usado em salário-maternidade,
incapacidade, pensão por morte (qualidade do instituidor) e auxílio-reclusão.
