> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: manifestação sobre a contestação do INSS (CPC, arts. 350 e 351), quando houver preliminar, fato impeditivo
> ou documento novo. Prazo: 15 dias úteis (`adv prazo --tipo replica`) ou o fixado pelo juízo.
> Precisa estar pronto: a contestação lida ponto a ponto e `pesquisa.md` com os precedentes das teses rebatidas.
> Marcadores principais: `processo.numero`, espaços de pesquisa, blocos condicionais.

EXCELENTÍSSIMO(A) SENHOR(A) JUIZ(A) FEDERAL DO JUIZADO ESPECIAL FEDERAL CÍVEL DA SUBSEÇÃO JUDICIÁRIA DE [lacuna: subseção]

Processo {{processo.numero}}

**{{cliente.nome}}**, nos autos da ação contra o INSS, por seu advogado, apresenta **RÉPLICA** à contestação (evento
[lacuna: n]), nos termos a seguir.

## 1. Preliminares

<!-- SE: preliminar de falta de interesse de agir -->
### 1.1 Interesse de agir

Houve requerimento administrativo em {{der}}, indeferido (Doc. [lacuna: n]). [[pesquisa: Tema 350/STF — prévio requerimento]]
<!-- FIM SE -->

<!-- SE: preliminar de incompetência pelo valor -->
### 1.2 Competência

O valor da causa ({{atrasados.valor_da_causa.total}}) está dentro do limite do JEF ({{atrasados.valor_da_causa.limite_jef}}),
calculado com as parcelas vencidas e 12 vincendas (CPC, art. 292 §§1º e 2º).
<!-- FIM SE -->

<!-- SE: prescrição alegada -->
### 1.3 Prescrição

Só estão prescritas as parcelas anteriores a 5 anos do ajuizamento (Lei 8.213, art. 103, parágrafo único); o pedido
alcança apenas as parcelas a partir de [lacuna: data].
<!-- FIM SE -->

## 2. Mérito: resposta a cada argumento da contestação

| Argumento do INSS | Resposta | Prova |
|---|---|---|
| [lacuna: argumento 1, com o trecho da contestação] | [lacuna] | Doc. [lacuna: n] |
| [lacuna: argumento 2] | [lacuna] | [lacuna] |

<!-- SE: documentos juntados pelo INSS -->
## 3. Documentos juntados com a contestação

[lacuna: manifestação sobre cada documento — CNIS, dossiê médico, pesquisa externa, laudo administrativo].
<!-- FIM SE -->

## 4. Provas e pedido

Reitera os pedidos da inicial e requer [lacuna: a designação de audiência com as testemunhas arroladas / a realização de
perícia / a juntada dos documentos anexos].

{{cliente.cidade_uf}}, {{hoje}}.

{{escritorio.advogado}} — OAB {{escritorio.oab}}
