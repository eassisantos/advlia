> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: recurso ordinário à Junta de Recursos do CRPS contra indeferimento do INSS, quando há prova nova ou erro
> claro na análise. Prazo: **30 dias corridos da ciência** (Decreto 3.048/99, art. 305 §1º) — registre com
> `adv caso prazo --justica administrativo`. Precisa estar pronto: a decisão de indeferimento, `estrategia.md` e os
> documentos novos. Marcadores principais: `processo.nb`, blocos condicionais por benefício.

ILUSTRÍSSIMO(A) SENHOR(A) PRESIDENTE DA [lacuna: n]ª JUNTA DE RECURSOS DO CONSELHO DE RECURSOS DA PREVIDÊNCIA SOCIAL

NB {{processo.nb}} — Recorrente: **{{cliente.nome}}**, CPF {{cliente.cpf}} — Recorrido: INSS

**{{cliente.nome}}**, por seu advogado ({{escritorio.advogado}}, OAB {{escritorio.oab}}), procuração anexa, interpõe
**RECURSO ORDINÁRIO** contra a decisão que indeferiu o benefício [lacuna: espécie], pelas razões a seguir.

## 1. Tempestividade

Ciência da decisão em [lacuna: data]. O prazo de 30 dias corridos (Decreto 3.048/99, art. 305 §1º) termina em
[lacuna: data calculada com `adv prazo --tipo recurso_crps`]. O recurso é tempestivo.

## 2. Síntese da decisão recorrida

O INSS indeferiu o pedido porque [lacuna: fundamento exato da decisão, com a página do processo administrativo].

## 3. Razões

Para cada requisito negado, um tópico: o que a decisão disse, por que está errada, a prova (Doc. n).

### 3.1 [lacuna: requisito negado]

[lacuna: razão]

<!-- SE: aposentadoria -->
[lacuna: períodos não computados, com a prova de cada um; tempo e carência com os períodos — {{calculo.pretendido.na_referencia.tempo}} e {{calculo.pretendido.na_referencia.carencia}} contribuições].
<!-- FIM SE -->

<!-- SE: rural -->
[lacuna: atividade rural no período imediatamente anterior — {{rural.regras.0.na_der.contados}} meses —, início de prova
material por ano e pedido de justificação administrativa, se não processada (Lei 8.213, art. 55 §3º e art. 106)].
<!-- FIM SE -->

<!-- SE: BPC -->
[lacuna: grupo familiar segundo a Lei 8.742, art. 20 §1º; renda por pessoa de {{bpc.per_capita_com_deducoes}}; rendas que
não entram no cálculo (art. 20 §§9º e 14); deduções de saúde comprovadas].
<!-- FIM SE -->

<!-- SE: salário-maternidade -->
[lacuna: qualidade de segurada na data do fato — {{maternidade.qualidade.motivo}} —, inexigibilidade de carência e categoria].
<!-- FIM SE -->

<!-- SE: incapacidade -->
[lacuna: divergência entre o laudo da perícia e a documentação médica; pedido de nova perícia, se cabível].
<!-- FIM SE -->

## 4. Documentos novos

| Doc. | Documento | O que prova |
|---|---|---|
| [lacuna: n] | [lacuna] | [lacuna] |

## 5. Pedidos

1. Conhecimento e provimento do recurso, para reformar a decisão e conceder o benefício desde a DER ({{der}}).
2. Subsidiariamente, a conversão em diligência para [lacuna: justificação administrativa / nova perícia / análise dos documentos novos].
3. Intimação do advogado de todos os atos do processo.

{{cliente.cidade_uf}}, {{hoje}}.

{{escritorio.advogado}} — OAB {{escritorio.oab}}
