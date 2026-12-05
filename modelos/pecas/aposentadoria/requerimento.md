> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: requerimento administrativo fundamentado de aposentadoria (anexo ao pedido no Meu INSS), com
> reconhecimento de períodos (comum, especial, rural) e a regra mais vantajosa. Precisa estar pronto: `vinculos.json`
> conferido, `adv planejar --gravar` (gera `calculo.json`), `planejamento.md`, `estrategia.md` e, se houver especial, os PPP.
> Marcadores principais: `calculo.reconhecido.*`, `calculo.pretendido.*`, blocos condicionais por regra.

AO INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS
Agência da Previdência Social de [lacuna: agência]

Requerimento de aposentadoria — reconhecimento de períodos e concessão do melhor benefício

**{{cliente.nome}}**, CPF {{cliente.cpf}}, nascido(a) em {{cliente.nascimento}}, por seu advogado ({{escritorio.advogado}},
OAB {{escritorio.oab}}), procuração anexa (Doc. 1), requer o reconhecimento dos períodos abaixo e a concessão da
aposentadoria pela regra mais vantajosa.

## 1. Situação contributiva

| Marco | Tempo de contribuição | Pontos | Carência |
|---|---|---|---|
| 13/11/2019 (EC 103) — com os períodos pedidos | {{calculo.pretendido.na_ec.tempo}} | {{calculo.pretendido.na_ec.pontos}} | {{calculo.pretendido.na_ec.carencia}} |
| DER ({{calculo.pretendido.referencia}}) — com os períodos pedidos | {{calculo.pretendido.na_referencia.tempo}} | {{calculo.pretendido.na_referencia.pontos}} | {{calculo.pretendido.na_referencia.carencia}} |
| DER — só o já reconhecido no CNIS | {{calculo.reconhecido.na_referencia.tempo}} | {{calculo.reconhecido.na_referencia.pontos}} | {{calculo.reconhecido.na_referencia.carencia}} |

## 2. Períodos a reconhecer

| Período | Empresa ou atividade | Pedido | Prova |
|---|---|---|---|
| [lacuna: início a fim] | [lacuna] | [lacuna: vínculo não registrado no CNIS / acerto de remunerações / especial / rural] | Doc. [lacuna: n] |

<!-- SE: período especial -->
### Atividade especial

No período de [lacuna], o(a) requerente esteve exposto(a) a [lacuna: agente nocivo e intensidade], acima do limite de
tolerância da época, conforme PPP (Doc. [lacuna: n]) [e LTCAT (Doc. [lacuna: n])]. Requer o enquadramento como especial e a
conversão em tempo comum do trabalhado até 13/11/2019, pelo fator do Decreto 3.048/99, art. 70 ([lacuna: 1,40 homem / 1,20
mulher para 25 anos]); depois dessa data, o período conta como especial, sem conversão (EC 103, art. 25 §2º).
[[pesquisa: Tema 555/STF — EPI e ruído]]
<!-- FIM SE -->

<!-- SE: período rural anterior a 11/1991 -->
### Atividade rural

O trabalho rural em regime de economia familiar de [lacuna] a [lacuna], anterior à Lei 8.213/91, conta como tempo de
contribuição independentemente de recolhimento, exceto para carência (Lei 8.213, art. 55 §2º). Prova: [lacuna: documentos por ano].
<!-- FIM SE -->

## 3. Regra pretendida

<!-- SE: direito adquirido até 13/11/2019 -->
Em 13/11/2019, o(a) requerente já tinha {{calculo.pretendido.na_ec.tempo}} de contribuição e
{{calculo.pretendido.na_ec.carencia}} contribuições: direito adquirido à aposentadoria por tempo de contribuição pelas regras
anteriores à EC 103 (EC 103, art. 3º [conferir: dispositivo do direito adquirido]). Com {{calculo.pretendido.na_ec.pontos}}
pontos, requer o cálculo sem fator previdenciário, se atingidos 96 (homem) ou 86 (mulher) pontos (Lei 8.213, art. 29-C).
<!-- FIM SE -->

<!-- SE: transição por pontos (EC 103, art. 15) -->
Cumpre a transição por pontos (EC 103, art. 15): 35 anos (homem) ou 30 (mulher) de contribuição e a pontuação do ano da DER.
<!-- FIM SE -->

<!-- SE: idade mínima progressiva (EC 103, art. 16) -->
Cumpre a transição por idade mínima progressiva (EC 103, art. 16): 35/30 anos de contribuição e a idade mínima do ano da DER.
<!-- FIM SE -->

<!-- SE: pedágio de 50% (EC 103, art. 17) -->
Tinha mais de 33 anos (homem) ou 28 (mulher) de contribuição em 13/11/2019 e cumpriu o tempo com o pedágio de 50%
(EC 103, art. 17), com cálculo pela média multiplicada pelo fator previdenciário.
<!-- FIM SE -->

<!-- SE: aposentadoria por idade (EC 103, art. 18) -->
Cumpre a transição da aposentadoria por idade (EC 103, art. 18): idade do ano da DER e 15 anos de contribuição.
<!-- FIM SE -->

<!-- SE: pedágio de 100% (EC 103, art. 20) -->
Cumpre a transição com pedágio de 100% (EC 103, art. 20): 60 anos (homem) ou 57 (mulher) e o tempo que faltava em
13/11/2019 em dobro, com benefício de 100% da média.
<!-- FIM SE -->

## 4. Pedidos

1. Reconhecimento dos períodos da tabela do item 2.
2. Concessão da aposentadoria pela regra mais vantajosa entre as cumpridas, com a comparação dos valores.
3. Se algum requisito se completar durante o processo administrativo, a reafirmação da DER para a data em que se completar.
4. Aplicação do descarte das contribuições que reduzam a média, mantidos os requisitos (EC 103, art. 26 §6º).
5. Expedição de exigência, antes de qualquer indeferimento, para qualquer documento que se entenda faltante.

## 5. Documentos

1. Procuração. 2. Identidade e CPF. 3. CNIS. 4. CTPS. 5. [lacuna: PPP, LTCAT, documentos rurais, carnês]. 6. Contagem de tempo.

{{cliente.cidade_uf}}, {{hoje}}.

{{escritorio.advogado}} — OAB {{escritorio.oab}}
