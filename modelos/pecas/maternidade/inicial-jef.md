> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: ação de concessão de salário-maternidade no JEF depois de indeferimento ou da demora do INSS.
> Pronto no caso: `adv/maternidade.json` (`adv maternidade --gravar`), `adv/qualidade.json` (`adv qualidade --data <fato> --gravar`), `adv/atrasados.json` (`adv atrasados --rmi
> <valor_mensal> --dib <início> --ate <fim + 1 dia> --ajuizamento <data> --gravar`), `adv/estrategia.md` aprovada,
> `adv/pesquisa.md` com "Pode citar", requerimento com NB e DER.
> Marcadores principais: `{{cliente.*}}`, `{{maternidade.*}}`, `{{atrasados.*}}`, `{{processo.nb}}`, `{{der}}`; blocos SE por categoria.

AO JUÍZO DO JUIZADO ESPECIAL FEDERAL CÍVEL DA SUBSEÇÃO JUDICIÁRIA DE [lacuna: subseção]

**{{cliente.nome}}**, [lacuna: nacionalidade, estado civil, profissão], inscrita no CPF sob o nº {{cliente.cpf}},
residente em [lacuna: endereço completo], {{cliente.cidade_uf}}, por seu(sua) advogado(a) (procuração anexa), vem propor

**AÇÃO DE CONCESSÃO DE SALÁRIO-MATERNIDADE**

contra o **INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS**, autarquia federal, pelos fatos e fundamentos a seguir.

## I. Síntese

A autora, segurada na categoria {{maternidade.categoria}}, teve {{maternidade.fato}} em {{maternidade.data}}. Requereu o
salário-maternidade em {{der}} (NB {{processo.nb}}), [lacuna: indeferido por … / sem decisão até hoje]. Pede o benefício
de {{maternidade.inicio}} a {{maternidade.fim}}.

## II. Fatos

1. Em {{maternidade.data}}, ocorreu o fato gerador ({{maternidade.fato}}) (Doc. [lacuna: n]).
2. Na data do fato, a autora mantinha a qualidade de segurada: última contribuição na competência {{qualidade.ultima_competencia}}, período de graça de {{qualidade.graca_meses}} meses até {{qualidade.fim_graca}}, perda só em {{qualidade.perda}} (Doc. [lacuna: n]).
3. Em {{der}}, requereu o benefício (Doc. [lacuna: n]).
<!-- SE: indeferimento -->
4. Em [lacuna: data], o INSS indeferiu o pedido por [lacuna: motivo] (Doc. [lacuna: n]).
<!-- FIM SE -->
<!-- SE: demora do INSS -->
4. Passados mais de 30 dias do requerimento, o INSS não decidiu nem concedeu o benefício de forma provisória (Doc. [lacuna: n]).
<!-- FIM SE -->
<!-- SE: internação da mãe ou do bebê por mais de 2 semanas -->
5. [lacuna: a mãe / o recém-nascido] ficou internado(a) de [lacuna: data] a [lacuna: data da alta] por complicação do parto (Doc. [lacuna: n]).
<!-- FIM SE -->

## III. Interesse de agir

Houve requerimento administrativo <!-- SE: indeferimento -->e indeferimento expresso<!-- FIM SE --><!-- SE: demora do INSS -->e o
INSS não decidiu no prazo legal de 30 dias (Lei 8.213, art. 73-A, Lei 15.415/2026)<!-- FIM SE -->
[[pesquisa: Tema 350/STF — prévio requerimento administrativo]].

## IV. Direito

### 1. Fato gerador e período

O benefício é devido por 120 dias, com início entre 28 dias antes do parto e a data dele (Lei 8.213, art. 71).
<!-- SE: internação da mãe ou do bebê por mais de 2 semanas -->
Com internação superior a 2 semanas por complicação do parto, o benefício é devido durante a internação e por mais 120
dias após a alta, descontado o tempo recebido antes do parto (art. 71 §3º, Lei 15.222/2025): de {{maternidade.inicio}} a
{{maternidade.fim}} ({{maternidade.dias}} dias).
<!-- FIM SE -->
<!-- SE: adoção ou guarda para fins de adoção -->
Na adoção ou guarda judicial para fins de adoção, o benefício é de 120 dias, pago pelo INSS (art. 71-A).
<!-- FIM SE -->
<!-- SE: aborto não criminoso -->
No aborto não criminoso, o benefício corresponde a duas semanas (Decreto 3.048/99, art. 93 §5º).
<!-- FIM SE -->

### 2. Qualidade de segurada e carência

A autora mantinha a qualidade de segurada na data do fato (Lei 8.213, art. 15): última contribuição na competência {{qualidade.ultima_competencia}}, período de graça de {{qualidade.graca_meses}} meses até {{qualidade.fim_graca}}, perda só em {{qualidade.perda}}. A carência
não é exigida: o INSS a dispensa em todas as categorias (IN PRES/INSS 128/2022, art. 195, VI e art. 200 §4º)
[[pesquisa: ADI 2110/STF — carência inconstitucional]].

<!-- SE: desempregada em período de graça -->
A segurada desempregada em período de graça tem direito ao benefício, pago diretamente pela Previdência Social, ainda que
dispensada sem justa causa (Decreto 3.048/99, art. 97, parágrafo único).
<!-- FIM SE -->

<!-- SE: segurada especial -->
### 3. Segurada especial

A autora exercia atividade rural em regime de economia familiar na data do fato (Doc. [lacuna: n]). O art. 39, parágrafo
único, da Lei 8.213 e o art. 93 §2º do Decreto 3.048/99 ainda mencionam meses de atividade rural anteriores ao benefício,
mas a carência do salário-maternidade da segurada especial foi afastada [[pesquisa: ADI 2110/STF — alcance para a segurada
especial e os 10 meses de atividade rural]]. De todo modo, a atividade rural está provada em [lacuna: meses] dos 10 meses
anteriores ao fato (Doc. [lacuna: n]).
<!-- FIM SE -->

### 4. Valor

<!-- SE: contribuinte individual, facultativa, empregada de MEI ou desempregada -->
1/12 da soma dos 12 últimos salários de contribuição em até 15 meses, com piso de um salário mínimo (art. 73, III):
{{maternidade.valor_mensal}} por mês.
<!-- FIM SE -->
<!-- SE: empregada doméstica -->
Último salário de contribuição (art. 73, I): {{maternidade.valor_mensal}} por mês.
<!-- FIM SE -->
<!-- SE: segurada especial -->
Um salário mínimo (art. 39, parágrafo único): {{maternidade.valor_mensal}} por mês.
<!-- FIM SE -->

## V. Gratuidade da justiça

A autora não tem condições de arcar com as despesas do processo sem prejuízo do próprio sustento, conforme a declaração
anexa (CPC, arts. 98 e 99).

## VI. Pedidos

1. A citação do INSS.
2. A procedência do pedido, com a concessão do salário-maternidade de {{maternidade.inicio}} a {{maternidade.fim}}.
3. O pagamento das parcelas, com correção e juros na forma da lei (EC 113/2021, art. 3º).
<!-- SE: segurada especial -->
4. A produção de prova testemunhal da atividade rural, com o rol anexo.
<!-- FIM SE -->
5. A gratuidade da justiça.

## VII. Valor da causa

Dá-se à causa o valor de {{atrasados.corrigido}} (parcelas do benefício corrigidas — CPC, art. 292 §1º).

## VIII. Documentos

1. Procuração e declaração de hipossuficiência.
2. Documento de identificação, CPF e comprovante de residência.
3. Certidão de nascimento / termo de guarda ou adoção.
4. CNIS e comprovantes de contribuição.
5. Requerimento administrativo e decisão (NB {{processo.nb}}).
<!-- SE: segurada especial -->
6. Documentos da atividade rural.
<!-- FIM SE -->

Termos em que pede deferimento.

[lacuna: cidade], {{hoje}}.

{{escritorio.advogado}}
OAB {{escritorio.oab}}
