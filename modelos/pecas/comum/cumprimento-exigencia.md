> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: resposta a exigência do INSS no processo administrativo. Prazo indicado na própria exigência (em geral 30
> dias corridos) — registre com `adv caso prazo --justica administrativo`. Perder a exigência leva ao indeferimento.
> Marcadores principais: `processo.nb`, lacunas item a item.

AO INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS
Requerimento NB {{processo.nb}} — Exigência de [lacuna: data]

**{{cliente.nome}}**, CPF {{cliente.cpf}}, por seu advogado ({{escritorio.advogado}}, OAB {{escritorio.oab}}), em
cumprimento à exigência de [lacuna: data], apresenta:

| Item da exigência | Atendimento | Doc. |
|---|---|---|
| [lacuna: texto do item 1] | [lacuna: documento juntado ou explicação] | [lacuna: n] |
| [lacuna: texto do item 2] | [lacuna] | [lacuna: n] |

<!-- SE: item impossível de cumprir no prazo -->
O item [lacuna] depende de [lacuna: terceiro — empresa, cartório, sindicato], já solicitado em [lacuna: data] (Doc. [lacuna]).
Requer prorrogação do prazo por [lacuna: dias] para a juntada, sem prejuízo da análise dos demais itens.
<!-- FIM SE -->

<!-- SE: exigência indevida -->
O item [lacuna] não é exigível porque [lacuna: fundamento legal da referência do plugin]. Requer a análise com os
documentos já existentes no processo.
<!-- FIM SE -->

Requer a continuidade da análise e a concessão do benefício desde a DER ({{der}}).

{{cliente.cidade_uf}}, {{hoje}}.

{{escritorio.advogado}} — OAB {{escritorio.oab}}
