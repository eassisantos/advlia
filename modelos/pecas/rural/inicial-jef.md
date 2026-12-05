> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: ação no JEF após indeferimento da aposentadoria por idade rural, com pedido subsidiário de híbrida.
> Precisa estar pronto: `rural.json` (`adv rural --gravar`), `provas-rurais.json`, `atrasados.json` (`adv atrasados
> --ajuizamento <data> --gravar`), `estrategia.md` e `pesquisa.md` com os precedentes conferidos.
> Marcadores principais: `rural.*`, `atrasados.valor_da_causa.*`, `processo.nb`, espaços de pesquisa.

EXCELENTÍSSIMO(A) SENHOR(A) JUIZ(A) FEDERAL DO JUIZADO ESPECIAL FEDERAL CÍVEL DA SUBSEÇÃO JUDICIÁRIA DE [lacuna: subseção]

**{{cliente.nome}}**, [lacuna: nacionalidade, estado civil], segurado(a) especial, CPF {{cliente.cpf}}, nascido(a) em
{{cliente.nascimento}}, residente em [lacuna: endereço completo], {{cliente.cidade_uf}}, por seu advogado (procuração —
Doc. 1), propõe

**AÇÃO DE CONCESSÃO DE APOSENTADORIA POR IDADE RURAL**
(com pedido subsidiário de aposentadoria por idade híbrida)

contra o **INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS**, autarquia federal, pelos fatos e fundamentos a seguir.

## 1. Do requerimento administrativo e do interesse de agir

O(a) autor(a) requereu o benefício em {{der}} (NB {{processo.nb}}), indeferido em [lacuna: data] sob o fundamento de
[lacuna: motivo do indeferimento] (Doc. [lacuna: n]). Há, portanto, pretensão resistida.
[[pesquisa: Tema 350/STF — prévio requerimento administrativo]]

## 2. Dos fatos

1. O(a) autor(a) trabalha no campo desde [lacuna: ano], em regime de economia familiar, com [lacuna: membros do grupo],
   no imóvel [lacuna: identificação, área e módulos fiscais], cultivando ou criando [lacuna: atividade] (Doc. [lacuna: n]).
2. [lacuna: fatos relevantes em ordem cronológica — saída temporária do campo, trabalho urbano de curta duração, mudança de imóvel —, cada um com o documento].
3. Completou a idade mínima em [lacuna: data] e continua no campo (último mês rural apurado: {{rural.regras.0.na_der.ultimo_mes_rural}}).

## 3. Do direito

### 3.1 Requisitos

A aposentadoria por idade rural exige 60 anos (homem) ou 55 (mulher) e o exercício de atividade rural, ainda que
descontínua, no período imediatamente anterior ao requerimento, por 180 meses (CF, art. 201 §7º, II; Lei 8.213, art. 48
§§1º e 2º; art. 39, I). Na DER, o(a) autor(a) soma **{{rural.regras.0.na_der.contados}} meses** desde
{{rural.regras.0.na_der.inicio_janela}}.

<!-- SE: implemento da idade antes da DER (direito adquirido) -->
O período imediatamente anterior pode ser aferido na data do implemento da idade, quando os requisitos se reuniram.
[[pesquisa: TNU Súmula 54 — período imediatamente anterior ao requerimento ou ao implemento da idade]]
[[pesquisa: Tema 642/STJ — ressalva do direito adquirido]]
<!-- FIM SE -->

### 3.2 Da prova

Há início de prova material contemporâneo (Lei 8.213, art. 55 §3º; art. 106), a ser complementado por prova testemunhal.
[[pesquisa: STJ Súmula 149 — prova exclusivamente testemunhal não basta]]

| Ano | Documento | Em nome de | Doc. |
|---|---|---|---|
| [lacuna: ano] | [lacuna: documento] | [lacuna: titular] | [lacuna: n] |

Período provado por documentos: {{rural.prova_material.anos_com_prova}} de {{rural.prova_material.anos_total}} anos
({{rural.prova_material.periodo}}); documento mais antigo: {{rural.prova_material.documento_mais_antigo}}. Os anos sem
documento são cobertos pela prova testemunhal e pela continuidade da atividade.
[[pesquisa: TNU Súmula 14 — não se exige prova material de todo o período]]
[[pesquisa: Tema 638/STJ — tempo rural anterior ao documento mais antigo com prova testemunhal]]

<!-- SE: documentos em nome de membro do grupo familiar -->
Os documentos em nome de [lacuna: membro do grupo] servem como início de prova material do trabalho em regime de economia
familiar. [[pesquisa: TNU Súmula 6 — documento do cônjuge]]
<!-- FIM SE -->

<!-- SE: membro do grupo com renda urbana -->
O trabalho urbano de [lacuna: membro] não descaracteriza os demais como segurados especiais; a renda rural continua
indispensável ao grupo [lacuna: provas]. [[pesquisa: Tema 532/STJ — trabalho urbano de um membro]]
<!-- FIM SE -->

### 3.3 Do pedido subsidiário: aposentadoria híbrida

Se não reconhecido o período imediatamente anterior, cabe a aposentadoria por idade híbrida (Lei 8.213, art. 48 §3º), com
as idades da EC 103 (arts. 18 e 19), somando o tempo rural, mesmo remoto e sem contribuição, ao urbano:
{{rural.regras.1.carencia_somada}} meses de carência somada. A última atividade não importa (IN 128, art. 257 §1º).
[[pesquisa: Tema 1007/STJ — híbrida com rural remoto]]

<!-- SE: tutela de urgência -->
## 4. Da tutela de urgência

Há probabilidade do direito (provas acima) e perigo de dano: o(a) autor(a) tem [lacuna: idade] anos e [lacuna: situação de
necessidade documentada] (CPC, art. 300). Requer a implantação imediata do benefício.
<!-- FIM SE -->

## 5. Dos pedidos

1. Citação do INSS.
2. Reconhecimento da atividade rural como segurado(a) especial de [lacuna: início] a [lacuna: fim].
3. Condenação do INSS a conceder a **aposentadoria por idade rural** desde a DER ({{der}}), no valor de 1 salário mínimo.
4. Subsidiariamente, a concessão da **aposentadoria por idade híbrida** desde a DER ou, se o requisito se completar no curso
   do processo, desde a data em que se completar. [[pesquisa: Tema 995/STJ — reafirmação da DER]]
5. Pagamento das parcelas vencidas desde a DER, com correção monetária e juros na forma da lei (EC 113/2021, art. 3º).
6. Gratuidade da justiça (CPC, arts. 98 e 99), conforme declaração anexa.
7. Produção de prova testemunhal (rol abaixo), depoimento pessoal e prova documental.
<!-- SE: tutela de urgência -->
8. Tutela de urgência para implantação imediata do benefício.
<!-- FIM SE -->

## 6. Do valor da causa

{{atrasados.valor_da_causa.total}} (parcelas vencidas {{atrasados.valor_da_causa.vencidas}} + 12 vincendas
{{atrasados.valor_da_causa.vincendas_12}}), dentro do limite do JEF ({{atrasados.valor_da_causa.limite_jef}}).

<!-- SE: valor acima do limite do JEF com opção pelo juizado -->
O(a) autor(a) renuncia expressamente ao valor que exceder 60 salários mínimos na data do ajuizamento, para fins de
competência do JEF (Lei 10.259/01, art. 3º). [conferir: alcance da renúncia definido na estratégia]
<!-- FIM SE -->

## 7. Rol de testemunhas

1. [lacuna: nome, qualificação, endereço — conhece o trabalho desde (ano)]
2. [lacuna: idem]
3. [lacuna: idem]

## 8. Documentos

1. Procuração. 2. Identidade e CPF. 3. Declaração de hipossuficiência. 4. Comprovante de residência. 5. Processo
administrativo e decisão de indeferimento. 6. Autodeclaração. 7. [lacuna: documentos rurais na ordem da tabela]. 8. CNIS.
9. Cálculo do valor da causa.

Termos em que pede deferimento.

{{cliente.cidade_uf}}, {{hoje}}.

{{escritorio.advogado}} — OAB {{escritorio.oab}}
