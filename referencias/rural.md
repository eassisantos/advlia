# Aposentadoria rural por idade e híbrida

Código: `ferramentas/lib/beneficios/rural.mjs` (`IDADE_RURAL`, `TABELA_ART142`, `CARENCIA`, `LACUNA_MAXIMA_MESES`) e
`lib/beneficios/provas.mjs`. Comando: `adv rural --caso <pasta>`. Conferido em 2026-11-27 na
[Lei 8.213 compilada](https://www.planalto.gov.br/ccivil_03/leis/l8213compilado.htm), na CF e na IN 128 (com a IN 188/2025).

## Rural por idade

| Requisito | Regra | Fonte |
|---|---|---|
| Idade | 60 (H) / 55 (M) — a EC 103 não mudou | CF, art. 201 §7º, II; Lei 8.213, art. 48 §1º |
| Atividade rural | 180 meses, ainda que descontínuos, no período imediatamente anterior ao requerimento **ou ao implemento da idade** | art. 48 §2º; art. 39, I; TNU Súmula 54 |
| Tabela de transição | inscritos até 24/07/1991: meses do art. 142 pelo ano do implemento (1991: 60 … 2010: 174; 2011+: 180) | art. 142 |
| Atividade no implemento | precisa estar no campo ao completar a idade, salvo direito adquirido (idade e carência juntos no passado) | [STJ Tema 642](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=642&cod_tema_final=642); IN 128, art. 258 |
| Valor | 1 salário mínimo (segurado especial sem contribuição) | art. 39, I |

O `adv` conta os meses rurais de trás para frente a partir da DER e do implemento, aceitando interrupções de até
`LACUNA_MAXIMA_MESES` (36, ajustável com `--lacuna-max`) e exigindo atividade ou período de graça na data. A tolerância
de interrupção é critério de análise, não regra legal: o Especialista justifica a lacuna no caso concreto.

## Híbrida

| Requisito | Regra | Fonte |
|---|---|---|
| Idade | filiado até 13/11/2019: 65 (H) e a da mulher do art. 18 (62 desde 2023); depois: 65/62 | EC 103, arts. 18 e 19; IN 128, art. 257 |
| Tempo | 15 anos (filiado até a EC; mulher depois) / 20 (homem filiado depois) | idem |
| Carência | 180 meses somando rural (mesmo remoto, anterior a 1991 e sem contribuição) e urbano | art. 48 §3º; [STJ Tema 1007](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=1007&cod_tema_final=1007) |
| Última atividade e qualidade | não importam (DER desde 10/07/2025) | IN 128, art. 257 §1º (IN 188/2025) |
| Valor | média dos salários; o rural entra pelo salário mínimo | art. 48 §4º |

## Prova (art. 55 §3º; art. 106; arts. 38-A e 38-B)

- Início de prova material **contemporâneo**, complementado por testemunhas; só testemunhal não basta (STJ Súmula 149).
- Não precisa cobrir todo o período (TNU Súmula 14); vale para antes do documento mais antigo com testemunhas convincentes
  ([STJ Tema 638](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=638&cod_tema_final=638); Súmula 577).
- Documento do cônjuge como lavrador serve (TNU Súmula 6). Trabalho de 12 a 14 anos antes da Lei 8.213 pode contar (TNU
  Súmula 5); abaixo da idade mínima, IN 128, art. 5º-A.
- Até 31/12/2022: autodeclaração ratificada por entidades públicas; desde 01/01/2023: cadastro do segurado especial no
  CNIS, com prorrogação enquanto a cobertura for menor que 50% (IN 128, art. 117 §1º — conferir se já encerrou). A versão
  compilada atual da IN 128 não tem página oficial estável (o link do gov.br leva ao DOU de 2022; compilações em sites
  privados servem só para achar o artigo): sem a redação vigente conferida, não cite o art. 117 como vigente.
- Rol do art. 106: contrato de arrendamento, parceria ou comodato; DAP/CAF; bloco de notas do produtor; notas de entrada;
  entrega a cooperativa; contribuição sobre a comercialização; IR com receita rural; licença do Incra.

## Segurado especial: o que não descaracteriza (art. 11 §§8º e 9º)

Área de até 4 módulos fiscais; até 120 dias/ano de atividade remunerada ou de turismo rural; benefício de pensão,
auxílio-acidente ou reclusão até o menor benefício; dirigente sindical; vereador do município; artesanato e atividade
artística até o menor benefício; cooperativa (exceto de trabalho). Trabalho urbano de um membro não descaracteriza os
demais por si só ([STJ Tema 532](https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=532&cod_tema_final=532); TNU Súmula 41). BPC descaracteriza só o beneficiário (IN 128, art. 110 §3º).

## `vinculos.json` e `provas-rurais.json`

Período rural: `"tipo": "segurado_especial"` (ou `"rural": true` em empregado rural), com `situacao` `a_comprovar` até a
prova. Provas: `{ "documentos": [ { "id", "descricao", "ano", "tipo", "em_nome_de", "arquivo" } ] }` — tipos `certidao`,
`nota_produtor`, `itr_ccir`, `sindicato`, `contrato_terra`, `escolar`, `saude`, `cadastro_publico`, `autodeclaracao`
(não é prova material sozinha), `outro`; titulares `requerente`, `conjuge`, `companheiro`, `pai`, `mae`, `outro_familiar`,
`terceiro`.
