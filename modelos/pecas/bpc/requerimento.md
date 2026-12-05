> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: pedido administrativo de BPC/LOAS (pessoa idosa ou com deficiência), anexado ao requerimento no Meu INSS.
> Pronto no caso: `adv/familia.json` conferido e `adv bpc --caso <pasta> --gravar` (gera `adv/bpc.json`); CadÚnico, CPF e
> biometria sem pendência (`bpc.pendencias_cadastrais` vazio); estratégia aprovada.
> Marcadores principais: `{{cliente.*}}`, `{{bpc.*}}`, blocos opcionais para pessoa idosa, pessoa com deficiência e gastos de saúde comprovados.

AO INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS
Agência da Previdência Social de [lacuna: agência] / Meu INSS

**Requerente:** {{cliente.nome}}, CPF {{cliente.cpf}}, nascido(a) em {{cliente.nascimento}}, residente em {{cliente.cidade_uf}}.
**Procurador(a):** {{escritorio.advogado}}, OAB {{escritorio.oab}} (procuração anexa).

**Assunto:** requerimento de Benefício de Prestação Continuada da Assistência Social (BPC/LOAS) — Lei 8.742/93, art. 20.

## 1. Pedido

Concessão do BPC a partir da data deste requerimento, por estarem preenchidos o requisito pessoal e o critério de renda
do art. 20 da Lei 8.742/93.

## 2. Requisitos e provas

| Requisito | Situação | Prova |
|---|---|---|
<!-- SE: pessoa idosa -->
| 65 anos de idade (art. 20, caput) | nascido(a) em {{cliente.nascimento}} | documento de identificação (Doc. [lacuna: n]) |
<!-- FIM SE -->
<!-- SE: pessoa com deficiência -->
| Impedimento de longo prazo, mínimo de 2 anos (art. 20 §§2º e 10) | [lacuna: impedimento, natureza e data de início] | laudos e exames (Doc. [lacuna: n]) |
<!-- FIM SE -->
| Família (art. 20 §1º) | {{bpc.pessoas}} pessoa(s) sob o mesmo teto | CadÚnico (Doc. [lacuna: n]) |
| Renda por pessoa igual ou inferior a 1/4 do salário mínimo (art. 20 §3º) | {{bpc.per_capita_com_deducoes}} por pessoa (1/4 = {{bpc.limite_um_quarto}}) | CadÚnico e comprovantes de renda (Doc. [lacuna: n]) |
| CPF e CadÚnico atualizado em até 24 meses (art. 20 §12; Decreto 6.214, art. 12 §2º) | [lacuna: data da última atualização do CadÚnico] | comprovante do CadÚnico (Doc. [lacuna: n]) |
| Biometria (art. 20 §§12-A e 12-B) | [lacuna: documento com biometria] | CIN, título ou CNH (Doc. [lacuna: n]) |

## 3. Fundamentos

1. O grupo familiar é o do art. 20 §1º da Lei 8.742/93: requerente, cônjuge ou companheiro, pais (na ausência de um deles,
   madrasta ou padrasto), irmãos, filhos e enteados solteiros e menores tutelados, sob o mesmo teto. Não integram o grupo:
   {{bpc.fora_texto}}. Integram: {{bpc.grupo_texto}}.
2. A renda computada do grupo é de {{bpc.renda_bruta}}, o que resulta em {{bpc.per_capita}} por pessoa.
3. Não se computam (art. 20 §§9º e 14; Decreto 6.214, art. 4º §2º; PC MDS/INSS 34/2025, art. 8º, I):
   {{bpc.excluidas_texto}}.
<!-- SE: há gastos de saúde comprovados -->
4. Pede-se a dedução dos gastos contínuos com saúde não fornecidos pelo SUS ou pelo SUAS, no valor de
   {{bpc.deducoes_saude}}, comprovados por recibos dos últimos 12 meses (PC MDS/INSS 34/2025, art. 8º §§4º a 7º), o que
   resulta em {{bpc.per_capita_com_deducoes}} por pessoa.
<!-- FIM SE -->
<!-- SE: pessoa com deficiência -->
5. Requer-se a avaliação da deficiência por perícia médica e avaliação social (art. 20 §§2º-A e 6º; art. 40-B), com o
   registro do CID, preservado o sigilo.
<!-- FIM SE -->
6. O requerente não recebe outro benefício da seguridade social (art. 20 §4º). [lacuna: confirmar]

## 4. Documentos

1. Documento de identificação e CPF do requerente e dos membros do grupo familiar.
2. Comprovante de inscrição atualizada no CadÚnico.
3. Comprovantes de renda dos membros do grupo.
4. Comprovante de residência.
<!-- SE: pessoa com deficiência -->
5. Laudos, exames e receitas que descrevem o impedimento e sua duração.
<!-- FIM SE -->
<!-- SE: há gastos de saúde comprovados -->
6. Recibos dos gastos com saúde dos últimos 12 meses.
<!-- FIM SE -->
7. Procuração.

Termos em que pede deferimento.

[lacuna: cidade], {{hoje}}.

{{escritorio.advogado}}
OAB {{escritorio.oab}}
