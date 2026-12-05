# BPC/LOAS

Código: `ferramentas/lib/beneficios/bpc.mjs` (`PARENTESCOS_DO_GRUPO`, `TIPOS_RENDA`, exclusões). Comando: `adv bpc --caso <pasta>`.
Conferido em 2026-11-27 no texto compilado da [Lei 8.742](https://www.planalto.gov.br/ccivil_03/leis/l8742compilado.htm),
do [Decreto 6.214](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6214compilado.htm) (com o
[Decreto 12.534/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12534.htm)) e na
[Portaria Conjunta MDS/INSS 34/2025](https://www.gov.br/inss/pt-br/centrais-de-conteudo/legislacao/portarias-conjuntas/2025/ptcj34mds-inss.pdf).

## Requisitos

| Requisito | Regra | Fonte |
|---|---|---|
| Pessoal | 65 anos, ou deficiência: impedimento de longo prazo (mínimo 2 anos) que, com barreiras, obstrui a participação | art. 20 caput, §§2º e 10 |
| Avaliação da deficiência | médica (perícia médica federal) e social (INSS); CID registrado obrigatoriamente | art. 20 §§2º-A e 6º; art. 40-B (Lei 15.077/2024) |
| Renda | por pessoa **igual ou inferior** a 1/4 do salário mínimo | art. 20 §3º (Lei 14.176/2021) |
| Ampliação até 1/2 | prevista (art. 20 §11-A e art. 20-B), **não regulamentada** — o INSS aplica só 1/4 | Lei 14.176, art. 6º parágrafo único |
| Cadastro | CPF e CadÚnico de todos, atualizado há no máximo 24 meses; biometria (CIN, título ou CNH) do requerente ou do responsável | art. 20 §§12, 12-A, 12-B; Decreto 6.214, art. 12 §2º |
| Não acumula | com outro benefício da seguridade (inclusive seguro-desemprego), salvo assistência médica, pensão indenizatória e transferência de renda | art. 20 §4º; Decreto 6.214, art. 5º |
| Revisão | a cada 2 anos (dispensa de reavaliação médica no impedimento permanente — Lei 15.157/2025) | art. 21 e §5º |

## Família (art. 20 §1º)

Requerente, cônjuge ou companheiro, pais (na ausência de um deles, madrasta ou padrasto), irmãos solteiros, filhos e
enteados solteiros e menores tutelados, **sob o mesmo teto**. Fora do grupo (PC 34, art. 7º §1º): internado em
instituição de longa permanência; irmão, filho ou enteado casado, em união estável, divorciado, separado ou viúvo; tutor
ou curador fora do rol. Avós, netos, tios, genros e noras **não** entram, mesmo morando junto.

## Renda

Soma dos rendimentos mensais dos membros (art. 20 §3º-A, Lei 15.077/2024), do mês do requerimento (PC 34, art. 11).
Renda informal declarada no CadÚnico entra (PC 34, art. 8º §2º).

**Não entram:** estágio e aprendizagem; auxílio por rompimento de barragem (art. 20 §9º); BPC ou benefício previdenciário de
até 1 salário mínimo de **outro** idoso (65+) ou pessoa com deficiência do grupo (art. 20 §14; STF Tema 312) — só um por
membro (PC 34, art. 8º §1º); auxílio-inclusão, nos termos do Decreto 6.214, art. 4º §2º, X.

**Entram desde o Decreto 12.534/2025:** Bolsa Família e outras transferências de renda, benefícios eventuais, pensão
indenizatória, rendas sazonais (incisos revogados do art. 4º §2º). Há decisões judiciais afastando a inclusão do Bolsa
Família — tese a pesquisar em cada caso. Benefício acima de 1 salário mínimo entra inteiro (TNU Tema 369 — conferir).

**Deduções:** gastos contínuos com saúde, fraldas, alimentos especiais e medicamentos não fornecidos pelo SUS, ou serviços
não prestados pelo SUAS, pelo valor médio do Anexo I da PC 34 ou por recibos dos 12 meses (art. 8º §§4º a 7º).

## Na Justiça

Renda acima de 1/4 não impede por si só: o critério é inconstitucional sem pronúncia de nulidade (STF Tema 27, RE 567985)
e é apenas um elemento objetivo (STJ Tema 185, REsp 1.112.557). Prove a vulnerabilidade: laudo social, fotos da moradia,
gastos, CadÚnico. Avaliação social é necessária na deficiência (TNU Súmula 80 — conferir).

## `adv/familia.json`

```json
{
  "referencia": "2026-11-27",
  "membros": [
    { "id": "m1", "parentesco": "requerente", "nascimento": "1960-03-02", "deficiencia": false,
      "inicio_impedimento": null, "impedimento_permanente": false, "rendas": [] },
    { "id": "m2", "parentesco": "filho", "estado_civil": "solteiro", "mora_junto": true, "internado": false,
      "nascimento": "1995-01-20", "rendas": [ { "tipo": "salario", "valor": 1800, "fonte": "CNIS" } ] }
  ],
  "despesas": [ { "descricao": "fraldas", "valor": 120, "comprovada": true } ],
  "cadastro": { "cpf": true, "cadunico_atualizado_em": "2025-06-10", "biometria": true }
}
```

Parentescos: `requerente`, `conjuge`, `companheiro`, `pai`, `mae`, `padrasto`, `madrasta`, `irmao`, `filho`, `enteado`,
`menor_tutelado` (do grupo) e `avo`, `neto`, `tio`, `sobrinho`, `primo`, `genro_nora`, `sogro`, `cunhado`, `outro` (fora).
Rendas: `salario`, `informal`, `beneficio_previdenciario`, `bpc`, `seguro_desemprego`, `pensao_alimenticia`, `bolsa_familia`,
`outro_programa_social`, `estagio`, `aprendiz`, `barragem`, `auxilio_inclusao`, `aluguel`, `outro`.
