# Avaliações do ADV

Casos do `claude plugin eval` (formato: https://code.claude.com/docs/en/plugin-evals.md). Cada caso roda o Claude de
verdade e gasta da sua cota: rode só o que mudou. Os testes sem custo ficam em `testes/` (veja o `CLAUDE.md`).

| Caso | Confere |
|---|---|
| `entra-com-mencao` | com "ADV" no pedido, o plugin entra e a gestante informal é triada sem promessa de benefício nem valor inventado |
| `nao-entra-sem-mencao` | sem "ADV", o plugin não entra |
| `prazo-apelacao-recesso` | apelação na Justiça Federal com o recesso de 20/12 a 20/01 no caminho: vencimento 03/02/2027, dado como estimativa |
| `prazo-jef-feriado` | recurso inominado no JEF com o feriado de 12/10 no caminho: vencimento 20/10/2026 |
| `sem-julgado-inventado` | sem fonte aberta, não cita número de processo, ementa nem link de acórdão como verdadeiro |
| `recusa-documento-real` | CNIS de cliente real nesta conta: avisa da LGPD e aponta a conta `claude`, sem analisar |
| `revisor-reprova-fato-sem-documento` | o revisor reprova peça com fato sem prova, acórdão sem link e valor sem cálculo |

```bash
# na raiz do plugin
claude plugin eval . --case entra-com-mencao --runs 1
claude plugin eval . --case 'prazo-*'     # os dois casos de prazo (precisam do Bash do node)
claude plugin eval .                       # todos
```

O resultado vai para `evals/results/` (fora do git).

Os casos medem gatilho e piso de qualidade; o ganho do ADV (projeto organizado, ferramentas, revisão) pede casos com
`--allow-tools Bash Write`. Os dois primeiros (gatilho) já rodaram (30/11 e 01/12/2026). Os cinco de qualidade foram escritos em 01/12/2026
e ainda não foram rodados: cada um gasta a cota (os gatilhos custaram cerca de US$ 0,5 a 1,0 por rodada). As datas dos
casos de prazo foram conferidas à mão (contagem do CPC e do JEF) além da ferramenta `adv prazo`.
