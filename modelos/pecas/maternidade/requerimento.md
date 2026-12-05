> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: pedido administrativo de salário-maternidade pago pelo INSS (contribuinte individual, facultativa, MEI e
> sua empregada, doméstica, avulsa, desempregada em período de graça, segurada especial, adoção ou guarda).
> Pronto no caso: `adv/vinculos.json`, `adv qualidade --caso <pasta> --data <fato>` e
> `adv maternidade --caso <pasta> --fato <fato> --data <data> --categoria <categoria> --gravar` (gera `adv/maternidade.json`).
> Marcadores principais: `{{cliente.*}}`, `{{maternidade.*}}`; um bloco SE por categoria.

AO INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS
Agência da Previdência Social de [lacuna: agência] / Meu INSS

**Requerente:** {{cliente.nome}}, CPF {{cliente.cpf}}, residente em {{cliente.cidade_uf}}.
**Procurador(a):** {{escritorio.advogado}}, OAB {{escritorio.oab}} (procuração anexa).

**Assunto:** requerimento de salário-maternidade — Lei 8.213/91, arts. 71 a 73-A.

## 1. Pedido

Concessão do salário-maternidade pelo fato gerador {{maternidade.fato}} ocorrido em {{maternidade.data}}, no período de
{{maternidade.inicio}} a {{maternidade.fim}} ({{maternidade.dias}} dias), com renda mensal de {{maternidade.valor_mensal}}.

## 2. Requisitos e provas

| Requisito | Situação | Prova |
|---|---|---|
| Fato gerador (art. 71; art. 71-A na adoção ou guarda) | {{maternidade.fato}} em {{maternidade.data}} | certidão de nascimento / termo de guarda ou adoção (Doc. [lacuna: n]) |
| Qualidade de segurada na data do fato (Lei 8.213, art. 15) | última contribuição na competência {{qualidade.ultima_competencia}}, período de graça de {{qualidade.graca_meses}} meses até {{qualidade.fim_graca}}, perda só em {{qualidade.perda}} | CNIS (Doc. [lacuna: n]) |
| Carência | não exigida (IN PRES/INSS 128/2022, art. 195, VI e art. 200 §4º) | — |
| Categoria | {{maternidade.categoria}} | [lacuna: CNIS, carnês, CTPS, documentos rurais] (Doc. [lacuna: n]) |

## 3. Fundamentos

1. O salário-maternidade é devido por 120 dias, com início entre 28 dias antes do parto e a data dele (Lei 8.213, art. 71).
<!-- SE: internação da mãe ou do bebê por mais de 2 semanas -->
2. Houve internação de [lacuna: mãe / recém-nascido] de [lacuna: data] a [lacuna: data da alta] por complicação do parto.
   O benefício é devido durante a internação e por mais 120 dias após a alta, descontado o período recebido antes do parto
   (art. 71 §3º, Lei 15.222/2025), até {{maternidade.fim}} (Doc. [lacuna: n]).
<!-- FIM SE -->
<!-- SE: adoção ou guarda para fins de adoção -->
2. Na adoção ou guarda judicial para fins de adoção, o benefício é de 120 dias e pago pelo INSS (art. 71-A).
<!-- FIM SE -->
3. A carência não é exigida em nenhuma categoria, conforme a IN PRES/INSS 128/2022, art. 200 §4º, que aplica a isenção aos
   requerimentos feitos desde 05/04/2024 [[pesquisa: ADI 2110/STF — carência inconstitucional]].
<!-- SE: contribuinte individual, facultativa, empregada de MEI ou desempregada -->
4. A renda mensal é de 1/12 da soma dos 12 últimos salários de contribuição, apurados em período não superior a 15 meses,
   com piso de um salário mínimo (art. 73, III). {{maternidade.calculo}}.
<!-- FIM SE -->
<!-- SE: desempregada em período de graça -->
5. A requerente estava em período de graça na data do fato (art. 15). A segurada desempregada tem direito ao benefício,
   pago diretamente pela Previdência Social (Decreto 3.048/99, art. 97, parágrafo único), com o valor do art. 73, III
   (art. 73, parágrafo único).
<!-- FIM SE -->
<!-- SE: empregada doméstica -->
4. A renda mensal corresponde ao último salário de contribuição (art. 73, I).
<!-- FIM SE -->
<!-- SE: segurada especial -->
4. A requerente é segurada especial e comprova a atividade rural na data do fato (Doc. [lacuna: n]). A renda é de um
   salário mínimo (art. 39, parágrafo único; Decreto 3.048/99, art. 101, II).
<!-- FIM SE -->
6. Requer-se a decisão no prazo de 30 dias do requerimento. Ultrapassado esse prazo, o benefício deve ser concedido de
   forma provisória e automática (art. 73-A, Lei 15.415/2026).

## 4. Documentos

1. Documento de identificação e CPF.
2. Certidão de nascimento / natimorto / termo de guarda ou adoção.
3. CNIS e comprovantes de contribuição.
<!-- SE: internação da mãe ou do bebê por mais de 2 semanas -->
4. Relatório de internação e alta hospitalar.
<!-- FIM SE -->
<!-- SE: segurada especial -->
5. Autodeclaração do segurado especial e documentos da atividade rural ([lacuna: lista por ano]).
<!-- FIM SE -->
6. Procuração.

Termos em que pede deferimento.

[lacuna: cidade], {{hoje}}.

{{escritorio.advogado}}
OAB {{escritorio.oab}}
