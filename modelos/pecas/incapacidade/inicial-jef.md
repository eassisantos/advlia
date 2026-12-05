> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: ação de concessão ou restabelecimento de auxílio por incapacidade temporária, com pedido subsidiário de
> aposentadoria por incapacidade permanente.
> Pronto no caso: `adv/vinculos.json`, `adv/qualidade.json` (`adv qualidade --caso <pasta> --data <DII> --gravar`), `adv/incapacidade-bpc.md` (DID, DII,
> prova médica), `adv/atrasados.json`, `adv/estrategia.md` aprovada, `adv/pesquisa.md` com "Pode citar".
> Marcadores principais: `{{cliente.*}}`, `{{atrasados.*}}`, `{{processo.nb}}`, `{{der}}`; blocos SE para restabelecimento,
> isenção de carência, acréscimo de 25%, tutela e acidente do trabalho.

AO JUÍZO DO JUIZADO ESPECIAL FEDERAL CÍVEL DA SUBSEÇÃO JUDICIÁRIA DE [lacuna: subseção]

**{{cliente.nome}}**, [lacuna: nacionalidade, estado civil, profissão], inscrito(a) no CPF sob o nº {{cliente.cpf}},
residente em [lacuna: endereço completo], {{cliente.cidade_uf}}, por seu(sua) advogado(a) (procuração anexa), vem propor

**AÇÃO DE <!-- SE: concessão -->CONCESSÃO<!-- FIM SE --><!-- SE: restabelecimento -->RESTABELECIMENTO<!-- FIM SE --> DE AUXÍLIO POR
INCAPACIDADE TEMPORÁRIA, COM PEDIDO SUBSIDIÁRIO DE APOSENTADORIA POR INCAPACIDADE PERMANENTE**

contra o **INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS**, autarquia federal, pelos fatos e fundamentos a seguir.

<!-- SE: acidente do trabalho -->
> Atenção (retirar antes de protocolar): incapacidade decorrente de acidente do trabalho ou doença ocupacional é de
> competência da Justiça Estadual (referência `estrategia`). Confirme a competência antes de usar este modelo no JEF.
<!-- FIM SE -->

## I. Síntese

O(A) autor(a), [lacuna: profissão habitual], está incapaz para o trabalho desde [lacuna: DII] em razão de
[lacuna: condição de saúde, sem detalhe além do necessário]. <!-- SE: concessão -->Requereu o benefício em {{der}} (NB
{{processo.nb}}), indeferido por [lacuna: motivo].<!-- FIM SE --><!-- SE: restabelecimento -->Recebeu o benefício (NB
{{processo.nb}}) até [lacuna: data da cessação], quando foi cessado sem melhora do quadro.<!-- FIM SE -->

## II. Fatos

1. O(A) autor(a) trabalha como [lacuna: atividade habitual] (Doc. [lacuna: n]).
2. Desde [lacuna: DID], apresenta [lacuna: condição], com incapacidade desde [lacuna: DII] (Doc. [lacuna: n]).
3. Na DII, mantinha a qualidade de segurado(a): última contribuição na competência {{qualidade.ultima_competencia}}, período de graça de {{qualidade.graca_meses}} meses até {{qualidade.fim_graca}}, perda só em {{qualidade.perda}} (Doc. [lacuna: n]).
<!-- SE: concessão -->
4. Em {{der}}, requereu o benefício, indeferido em [lacuna: data] por [lacuna: motivo] (Doc. [lacuna: n]).
<!-- FIM SE -->
<!-- SE: restabelecimento -->
4. O benefício foi cessado em [lacuna: data] [lacuna: após perícia / pedido de prorrogação negado], embora os documentos
   posteriores mostrem a permanência da incapacidade (Doc. [lacuna: n]).
<!-- FIM SE -->

## III. Interesse de agir

Houve requerimento administrativo e decisão desfavorável (Doc. [lacuna: n])
[[pesquisa: Tema 350/STF — prévio requerimento administrativo]].

## IV. Direito

### 1. Qualidade de segurado

Na DII, o(a) autor(a) mantinha a qualidade de segurado(a) (Lei 8.213, art. 15): última contribuição na competência {{qualidade.ultima_competencia}}, período de graça de {{qualidade.graca_meses}} meses até {{qualidade.fim_graca}}, perda só em {{qualidade.perda}}.

### 2. Carência

<!-- SE: carência cumprida -->
O(A) autor(a) tem [lacuna: n] contribuições antes da DII, acima das 12 exigidas (Lei 8.213, art. 25, I).
<!-- FIM SE -->
<!-- SE: isenção de carência -->
A carência não é exigida em caso de acidente de qualquer natureza ou das doenças da lista do art. 151 da Lei 8.213 e da
portaria vigente (art. 26, II) [conferir: Lei 8.213, art. 151 e portaria interministerial vigente].
<!-- FIM SE -->

### 3. Incapacidade

O auxílio por incapacidade temporária é devido a quem fica incapaz para o trabalho ou para a atividade habitual por mais
de 15 dias consecutivos [conferir: Lei 8.213, art. 59]. A aposentadoria por incapacidade permanente é devida a quem é
considerado incapaz e insuscetível de reabilitação para atividade que lhe garanta a subsistência [conferir: Lei 8.213,
art. 42]. A incapacidade está demonstrada pelos documentos (Doc. [lacuna: n]) e será confirmada pela perícia.

<!-- SE: necessidade de assistência permanente de terceiro -->
### 4. Acréscimo de 25%

O(A) autor(a) necessita da assistência permanente de outra pessoa, o que gera o acréscimo de 25% na aposentadoria por
incapacidade permanente (Lei 8.213, art. 45).
<!-- FIM SE -->

<!-- SE: tutela de urgência -->
## V. Tutela de urgência

A probabilidade do direito está nos documentos médicos e no CNIS (CPC, art. 300). O perigo de dano é concreto: o(a) autor(a)
está sem renda e sem condições de trabalhar [lacuna: situação documentada]. Requer-se a implantação imediata do auxílio por
incapacidade temporária.
<!-- FIM SE -->

## VI. Gratuidade da justiça

O(A) autor(a) não tem condições de arcar com as despesas do processo sem prejuízo do próprio sustento, conforme a
declaração anexa (CPC, arts. 98 e 99).

## VII. Pedidos

1. A citação do INSS.
<!-- SE: tutela de urgência -->
2. A tutela de urgência, com a implantação imediata do auxílio por incapacidade temporária.
<!-- FIM SE -->
3. A <!-- SE: concessão -->concessão do auxílio por incapacidade temporária desde a DER ({{der}})<!-- FIM SE --><!-- SE: restabelecimento -->restabelecimento do auxílio por incapacidade temporária desde a cessação ([lacuna: data])<!-- FIM SE -->,
   mantido até a recuperação comprovada por nova perícia.
4. Subsidiariamente, a concessão da aposentadoria por incapacidade permanente desde [lacuna: DER, cessação ou data da perícia],
   <!-- SE: necessidade de assistência permanente de terceiro -->com o acréscimo de 25% (art. 45),<!-- FIM SE --> se constatada
   incapacidade total e permanente.
5. O pagamento das parcelas vencidas, com correção e juros na forma da lei (EC 113/2021, art. 3º).
6. A realização de perícia médica, com os quesitos anexos, na especialidade [lacuna: especialidade].
7. A gratuidade da justiça.

## VIII. Valor da causa

Dá-se à causa o valor de {{atrasados.valor_da_causa.total}} (vencidas de {{atrasados.valor_da_causa.vencidas}} e 12
vincendas de {{atrasados.valor_da_causa.vincendas_12}} — CPC, art. 292 §§1º e 2º).
<!-- SE: valor acima do limite do JEF -->
O(A) autor(a) renuncia ao valor que exceder 60 salários mínimos no ajuizamento (Lei 10.259/01, art. 3º).
<!-- FIM SE -->

## IX. Documentos

1. Procuração e declaração de hipossuficiência.
2. Documento de identificação, CPF e comprovante de residência.
3. CNIS e CTPS.
4. Requerimento e decisão do INSS (NB {{processo.nb}}).
5. Laudos, exames e receitas.
6. Quesitos.

Termos em que pede deferimento.

[lacuna: cidade], {{hoje}}.

{{escritorio.advogado}}
OAB {{escritorio.oab}}
