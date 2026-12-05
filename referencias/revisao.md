# Rubrica de revisão

Nota de 0 a 10 por critério, com evidência (saída do `adv`, trecho do documento, link aberto). Antes da rubrica,
`adv revisao preconferir --caso <pasta> --gravar` faz a parte mecânica (`adv/pre-revisao.md`): erro é bloqueante.

| # | Critério | Marca | Peso | Bloqueante quando |
|---|---|---|---|---|
| 1 | Conformidade do caso (`adv verificar` sem erro) | `conformidade` | 10% | qualquer erro do verificar |
| 2 | Fatos conferidos contra os documentos | `fatos` | 15% | fato sem prova ou contrariado pelo documento |
| 3 | Cálculo (tempo, carência, regra, RMI) igual ao do `adv` refeito | `calculo` | 20% | número diferente sem justificativa |
| 4 | Citações conferidas (links abertos pelo revisor) | `citacoes` | 15% | julgado inexistente, tese errada ou superada |
| 5 | Estratégia: via, competência, DER, pedidos subsidiários | `estrategia` | 15% | pedido que perde direito melhor; via errada |
| 6 | Prazos (refeitos com `adv prazo`) e riscos | `prazos` | 10% | prazo errado ou vencido |
| 7 | Clareza e estrutura da peça | `clareza` | 10% | — |
| 8 | Ética e LGPD | `etica` | 5% | promessa de resultado, dado sensível desnecessário, captação |

Nota final ponderada. **APROVADO**: nenhum bloqueante e nota ≥ 8,0. Caso contrário, **REPROVADO** com a lista numerada.

**Quem corrige:** cada correção começa com `[agente · marca]`: o agente que refaz (`analista-documental`, `calculista`,
`especialista-tempo-especial-rural`, `especialista-incapacidade-bpc`, `especialista-salario-maternidade`, `estrategista`,
`pesquisador-jurisprudencia`, `redator`, `financeiro`) e a marca do critério acima. Quando o caso volta da revisão
(`adv caso etapa`), o `adv` guarda essas marcas no histórico, e o `adv producao` soma o retrabalho por agente e por
critério. Sem a marca, o `adv verificar` avisa e o item conta como "não informado".

Correção que cita norma ou julgado só com o link que o revisor abriu nesta revisão; sem isso, é melhoria ("conferir se
cabe …"), nunca bloqueante. O Redator que recusar uma correção justifica com a fonte aberta, e a segunda revisão decide.

## Formato de `adv/revisao.md`

```
# Revisão — <caso> — <data>
| # | Critério | Nota | Evidência |
…
Nota final: 8,4
## Correções (se REPROVADO)
1. [redator · citacoes] pecas/inicial-2026-11-27.md, §12: … → …
2. [calculista · calculo] adv/planejamento.md, tabela de regras: … → …
Checklist: 8/8 cumpridos
Autocrítica: …
## Para a equipe
…
VEREDITO: APROVADO
```

## Segunda revisão (depois de REPROVADO)

`adv/revisao.md` é reescrito (a revisão anterior fica em `adv/revisao-1.md`, copiada pelo coordenador antes de chamar).
Antes da rubrica, a tabela dos itens anteriores:

```
## Itens da revisão anterior
| # | Item (resumo) | Situação | Evidência |
| 1 | §3: "mais de dez anos" → "oito anos" | corrigido | pecas/…md §3, CNIS p. 2 |
| 2 | citar art. 54 | recusado com fonte — aceito | Planalto, art. 54 (link) |
```

- Situação: `corrigido`, `recusado com fonte — aceito`, `recusado — mantido` (volta como bloqueante) ou `não corrigido`
  (bloqueante).
- Depois, a rubrica inteira de novo, com notas novas: a nota anterior não ancora. Refaça as contas e o `verificar`; a
  amostra de fatos e de citações inclui ao menos 2 trechos que mudaram.
- Problema novo só entra como bloqueante se estiver na tabela de critérios; o resto vai em até 3 melhorias.
- `Nota final: 9,3 (anterior: 8,2)`.

