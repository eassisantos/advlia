> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: ação de concessão de BPC/LOAS no JEF depois do indeferimento administrativo.
> Pronto no caso: `adv/bpc.json` (`adv bpc --gravar`), `adv/atrasados.json` (`adv atrasados --rmi <salário mínimo> --dib <DER>
> --ajuizamento <data> --gravar`), `adv/estrategia.md` aprovada, `adv/pesquisa.md` com a lista "Pode citar", carta de
> indeferimento com NB e DER.
> Marcadores principais: `{{cliente.*}}`, `{{bpc.*}}`, `{{atrasados.valor_da_causa.*}}`, `{{processo.nb}}`, `{{der}}`;
> blocos SE para pessoa idosa, pessoa com deficiência, renda acima de 1/4, Bolsa Família computado, tutela e renúncia.

AO JUÍZO DO JUIZADO ESPECIAL FEDERAL CÍVEL DA SUBSEÇÃO JUDICIÁRIA DE [lacuna: subseção]

**{{cliente.nome}}**, [lacuna: nacionalidade, estado civil, profissão], inscrito(a) no CPF sob o nº {{cliente.cpf}},
nascido(a) em {{cliente.nascimento}}, residente em [lacuna: endereço completo], {{cliente.cidade_uf}}, por seu(sua)
advogado(a) (procuração anexa), vem propor

**AÇÃO DE CONCESSÃO DE BENEFÍCIO DE PRESTAÇÃO CONTINUADA (BPC/LOAS)**

contra o **INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS**, autarquia federal, pelos fatos e fundamentos a seguir.

## I. Síntese

<!-- SE: pessoa idosa -->
O(A) autor(a) tem mais de 65 anos e vive com renda familiar por pessoa de {{bpc.per_capita_com_deducoes}}.
<!-- FIM SE -->
<!-- SE: pessoa com deficiência -->
O(A) autor(a) tem impedimento de longo prazo de natureza [lacuna: física / mental / intelectual / sensorial] e vive com
renda familiar por pessoa de {{bpc.per_capita_com_deducoes}}.
<!-- FIM SE -->
Requereu o BPC em {{der}} (NB {{processo.nb}}), indeferido por [lacuna: motivo da carta de indeferimento]. Pede a concessão
desde a DER.

## II. Fatos

1. Em {{der}}, o(a) autor(a) requereu o benefício (NB {{processo.nb}}) (Doc. [lacuna: n]).
2. Em [lacuna: data], o INSS indeferiu o pedido por [lacuna: motivo] (Doc. [lacuna: n]).
3. O(A) autor(a) vive com {{bpc.pessoas}} pessoa(s) que integram o grupo familiar do art. 20 §1º da Lei 8.742/93
   (CadÚnico atualizado em [lacuna: data] — Doc. [lacuna: n]).
4. A renda computada do grupo é de {{bpc.renda_bruta}} (Doc. [lacuna: n]).
<!-- SE: pessoa com deficiência -->
5. O impedimento existe desde [lacuna: data] e tem prognóstico de duração superior a 2 anos (Doc. [lacuna: n]).
<!-- FIM SE -->
<!-- SE: há gastos de saúde comprovados -->
6. A família gasta {{bpc.deducoes_saude}} por mês com [lacuna: medicamentos, fraldas, alimentação especial] não
   fornecidos pelo SUS (Doc. [lacuna: n]).
<!-- FIM SE -->

## III. Interesse de agir

Houve requerimento administrativo e indeferimento expresso (Doc. [lacuna: n]), o que configura o interesse de agir
[[pesquisa: Tema 350/STF — prévio requerimento administrativo]].

## IV. Direito

### 1. Requisito pessoal

<!-- SE: pessoa idosa -->
O(A) autor(a) tem mais de 65 anos (Lei 8.742/93, art. 20, caput).
<!-- FIM SE -->
<!-- SE: pessoa com deficiência -->
O art. 20 §2º da Lei 8.742/93 considera pessoa com deficiência quem tem impedimento de longo prazo de natureza física,
mental, intelectual ou sensorial que, em interação com barreiras, pode obstruir sua participação plena e efetiva na
sociedade. Longo prazo é o impedimento que produz efeitos por no mínimo 2 anos (§10). A avaliação é médica e social
(§§2º-A e 6º; art. 40-B), e por isso se requerem as duas perícias.
[[pesquisa: TNU Súmula 80 — avaliação social na deficiência]]
<!-- FIM SE -->

### 2. Família e renda

O grupo familiar é o do art. 20 §1º. Integram o grupo: {{bpc.grupo_texto}}. Não integram:
{{bpc.fora_texto}}.

A renda computada é de {{bpc.renda_bruta}}, e a renda por pessoa é de {{bpc.per_capita_com_deducoes}}, para um limite de
{{bpc.limite_um_quarto}} (1/4 do salário mínimo de {{bpc.salario_minimo}} — art. 20 §3º, que exige renda "igual ou
inferior" a esse valor).

Não se computam (art. 20 §§9º e 14; Decreto 6.214/2007, art. 4º §2º): {{bpc.excluidas_texto}}.
[[pesquisa: Tema 312/STF — exclusão de benefício de 1 salário mínimo de idoso ou pessoa com deficiência]]

<!-- SE: renda por pessoa acima de 1/4 -->
### 3. Vulnerabilidade além do critério de 1/4

A renda por pessoa supera 1/4 do salário mínimo, mas o critério não é absoluto: é apenas um elemento objetivo, e a
miserabilidade pode ser provada por outros meios [[pesquisa: Tema 27/STF — inconstitucionalidade do critério de 1/4]]
[[pesquisa: Tema 185/STJ — renda per capita não é o único meio de prova]]. No caso, a vulnerabilidade se prova por:
[lacuna: gastos com saúde, condições da moradia, dependência de terceiros, ausência de outros meios] (Doc. [lacuna: n]),
a ser confirmada pela avaliação social.
<!-- FIM SE -->

<!-- SE: Bolsa Família computado pelo INSS -->
### 4. Bolsa Família

O INSS computou o Bolsa Família na renda familiar com base no Decreto 12.534/2025, que revogou a exclusão antes prevista
no Decreto 6.214/2007, art. 4º §2º, II. A Lei 8.742/93 veda deduções não previstas em lei (art. 20 §3º-A), mas também
permite expressamente o acúmulo do BPC com transferências de renda (art. 20 §4º), o que indica que essas transferências
não descaracterizam a vulnerabilidade. [[pesquisa: Bolsa Família fora da renda — Decreto 12.534/2025 afastado]]
<!-- FIM SE -->

<!-- SE: tutela de urgência -->
## V. Tutela de urgência

A probabilidade do direito está nos documentos que comprovam o requisito pessoal e a renda (CPC, art. 300). O perigo de
dano é concreto: o benefício tem natureza alimentar e a família vive com {{bpc.per_capita_com_deducoes}} por pessoa
[lacuna: situação de risco documentada]. Requer-se a implantação imediata do benefício.
<!-- FIM SE -->

## VI. Gratuidade da justiça

O(A) autor(a) não tem condições de arcar com as despesas do processo sem prejuízo do próprio sustento, conforme a
declaração anexa (CPC, arts. 98 e 99).

## VII. Pedidos

1. A citação do INSS.
<!-- SE: tutela de urgência -->
2. A concessão da tutela de urgência, com a implantação imediata do BPC.
<!-- FIM SE -->
3. A procedência do pedido, com a concessão do BPC desde a DER ({{der}}).
4. O pagamento das parcelas vencidas desde a DER, com correção e juros na forma da lei (EC 113/2021, art. 3º).
<!-- SE: pessoa com deficiência -->
5. A realização de perícia médica e de avaliação social, com os quesitos anexos.
<!-- FIM SE -->
<!-- SE: pessoa idosa -->
5. A realização de avaliação social (estudo socioeconômico), com os quesitos anexos.
<!-- FIM SE -->
6. A gratuidade da justiça.
7. A produção de todas as provas admitidas, em especial [lacuna: documental, testemunhal].

## VIII. Valor da causa

Dá-se à causa o valor de {{atrasados.valor_da_causa.total}} (parcelas vencidas de {{atrasados.valor_da_causa.vencidas}} e
12 vincendas de {{atrasados.valor_da_causa.vincendas_12}} — CPC, art. 292 §§1º e 2º).
<!-- SE: valor acima do limite do JEF -->
O(A) autor(a) renuncia ao valor que exceder 60 salários mínimos no ajuizamento, para fins de competência do JEF
(Lei 10.259/01, art. 3º).
<!-- FIM SE -->

## IX. Documentos

1. Procuração e declaração de hipossuficiência.
2. Documento de identificação, CPF e comprovante de residência.
3. Requerimento e carta de indeferimento (NB {{processo.nb}}).
4. CadÚnico atualizado.
5. Comprovantes de renda do grupo familiar.
<!-- SE: pessoa com deficiência -->
6. Laudos, exames e receitas.
<!-- FIM SE -->
7. Quesitos.

Termos em que pede deferimento.

[lacuna: cidade], {{hoje}}.

{{escritorio.advogado}}
OAB {{escritorio.oab}}
