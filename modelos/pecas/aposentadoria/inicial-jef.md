> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: ação no JEF após indeferimento de aposentadoria, para reconhecer períodos controversos e conceder o melhor
> benefício. Precisa estar pronto: `calculo.json` (`adv planejar --gravar`, nos dois cenários), `atrasados.json`
> (`adv atrasados --ajuizamento <data> --gravar`), `estrategia.md`, `pesquisa.md`.
> Marcadores principais: `calculo.*`, `atrasados.valor_da_causa.*`, `processo.nb`, blocos condicionais.

EXCELENTÍSSIMO(A) SENHOR(A) JUIZ(A) FEDERAL DO JUIZADO ESPECIAL FEDERAL CÍVEL DA SUBSEÇÃO JUDICIÁRIA DE [lacuna: subseção]

**{{cliente.nome}}**, [lacuna: nacionalidade, estado civil, profissão], CPF {{cliente.cpf}}, nascido(a) em
{{cliente.nascimento}}, residente em [lacuna: endereço completo], {{cliente.cidade_uf}}, por seu advogado (procuração —
Doc. 1), propõe

**AÇÃO DE CONCESSÃO DE APOSENTADORIA**
(com reconhecimento de tempo [lacuna: especial / rural / comum])

contra o **INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS**, pelos fatos e fundamentos a seguir.

## 1. Do requerimento administrativo

Requerimento em {{der}} (NB {{processo.nb}}), indeferido em [lacuna: data] porque [lacuna: motivo] (Doc. [lacuna: n]).
O INSS reconheceu {{calculo.reconhecido.na_referencia.tempo}} de contribuição; deixou de computar os períodos abaixo.
[[pesquisa: Tema 350/STF — prévio requerimento administrativo]]

## 2. Dos períodos controversos

| Período | Empresa ou atividade | O que se pede | Por que o INSS negou | Prova |
|---|---|---|---|---|
| [lacuna] | [lacuna] | [lacuna: especial / rural / vínculo / remunerações] | [lacuna] | Doc. [lacuna: n] |

<!-- SE: tempo especial -->
### 2.1 Do tempo especial

[lacuna: para cada período — função, setor, agente nocivo, intensidade, limite de tolerância da época, PPP e responsável
técnico]. O enquadramento segue a legislação da época da prestação do serviço; até 28/04/1995, também por categoria
profissional (Lei 9.032/95). A conversão em comum vale para o trabalhado até 13/11/2019 (Decreto 3.048/99, art. 70; EC 103,
art. 25 §2º). [[pesquisa: Tema 555/STF — EPI e ruído]] [[pesquisa: Tema 694/STJ — limite de ruído por época]]
<!-- FIM SE -->

<!-- SE: tempo rural -->
### 2.2 Do tempo rural

Trabalho em regime de economia familiar de [lacuna] a [lacuna], anterior a 11/1991, computável sem contribuição, exceto para
carência (Lei 8.213, art. 55 §2º), com início de prova material (art. 55 §3º; art. 106) e prova testemunhal.
[[pesquisa: STJ Súmula 149 — prova só testemunhal não basta]]
<!-- FIM SE -->

## 3. Do direito ao benefício

Com os períodos reconhecidos, o(a) autor(a) soma {{calculo.pretendido.na_referencia.tempo}} de contribuição,
{{calculo.pretendido.na_referencia.pontos}} pontos e {{calculo.pretendido.na_referencia.carencia}} contribuições na DER
(em 13/11/2019: {{calculo.pretendido.na_ec.tempo}}).

[lacuna: regra principal da estratégia e por que é a mais vantajosa — copie de `planejamento.md`].

<!-- SE: direito adquirido -->
Os requisitos estavam completos em 13/11/2019: direito adquirido às regras anteriores à EC 103, com cálculo sem fator
previdenciário se atingida a pontuação do art. 29-C da Lei 8.213.
<!-- FIM SE -->

<!-- SE: requisito completo no curso do processo -->
Se o requisito se completar durante o processo, cabe a reafirmação da DER. [[pesquisa: Tema 995/STJ — reafirmação da DER]]
<!-- FIM SE -->

<!-- SE: tutela de urgência -->
## 4. Da tutela de urgência

Probabilidade do direito (períodos documentados) e perigo de dano ([lacuna: situação documentada]) — CPC, art. 300.
<!-- FIM SE -->

## 5. Dos pedidos

1. Citação do INSS.
2. Reconhecimento dos períodos da tabela do item 2, com a conversão do especial em comum até 13/11/2019.
3. Concessão da aposentadoria [lacuna: regra principal] desde a DER ({{der}}), pela regra mais vantajosa entre as cumpridas.
4. Subsidiariamente: (a) a concessão por outra regra cumprida; (b) a reafirmação da DER para a data em que os requisitos se
   completarem.
5. Pagamento das parcelas vencidas, com correção e juros na forma da lei (EC 113/2021, art. 3º).
6. Gratuidade da justiça (CPC, arts. 98 e 99).
7. Provas: documental, testemunhal (rol abaixo) <!-- SE: perícia por similaridade -->e pericial técnica, inclusive por
   similaridade na empresa [lacuna: empresa paradigma], porque a empresa original [lacuna: encerrou as atividades]<!-- FIM SE -->.
<!-- SE: tutela de urgência -->
8. Tutela de urgência para implantação imediata.
<!-- FIM SE -->

## 6. Do valor da causa

{{atrasados.valor_da_causa.total}} (vencidas {{atrasados.valor_da_causa.vencidas}} + 12 vincendas
{{atrasados.valor_da_causa.vincendas_12}}); limite do JEF: {{atrasados.valor_da_causa.limite_jef}}.

<!-- SE: renúncia ao excedente -->
O(a) autor(a) renuncia ao valor que exceder 60 salários mínimos no ajuizamento, para fins de competência (Lei 10.259/01,
art. 3º). [conferir: alcance da renúncia definido na estratégia]
<!-- FIM SE -->

## 7. Rol de testemunhas

<!-- SE: prova testemunhal -->
1. [lacuna: nome, qualificação, endereço]
2. [lacuna]
3. [lacuna]
<!-- FIM SE -->

## 8. Documentos

1. Procuração. 2. Identidade e CPF. 3. Declaração de hipossuficiência. 4. Comprovante de residência. 5. Processo
administrativo integral. 6. CNIS e CTPS. 7. [lacuna: PPP, LTCAT, documentos rurais]. 8. Contagem de tempo e cálculo do valor da causa.

Termos em que pede deferimento.

{{cliente.cidade_uf}}, {{hoje}}.

{{escritorio.advogado}} — OAB {{escritorio.oab}}
