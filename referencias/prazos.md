# Prazos

Código: `ferramentas/lib/escritorio/prazos.mjs` (`PRAZOS_COMUNS`, `criarCalendario`, `contarPrazo`). Todo prazo do caso sai do
`adv prazo` e vai para `caso.json` com `adv caso prazo`. O resultado é estimativa: confira feriado local, portaria de
suspensão e indisponibilidade do sistema no tribunal, e registre a conferência.

## Regras de contagem

| Onde | Contagem | Fonte |
|---|---|---|
| Processo judicial (CPC) | dias úteis; exclui o dia do começo e inclui o do vencimento | CPC, arts. 219 e 224 |
| JEF | dias úteis (Lei 9.099, art. 12-A); **INSS sem prazo em dobro** | Lei 10.259/01, art. 9º |
| Fora do JEF, INSS (Fazenda) | prazo em dobro para o INSS (`--dobro`) | CPC, art. 183 |
| Suspensão de fim de ano | 20/12 a 20/01 | CPC, art. 220 |
| Justiça Federal | além dos nacionais: segunda e terça de Carnaval, quarta e quinta santas, 11/08, 01/11, 08/12 | Lei 5.010/66, art. 62 |
| Intimação pelo DJEN | 1º dia útil após a disponibilização; prazo começa no dia útil seguinte | Lei 11.419/06, art. 4º §§3º e 4º |
| Recurso ao CRPS | 30 dias **corridos** da ciência (desde 15/07/2023) | Decreto 3.048/99, art. 305 §1º; IN CRPS 1/2022, art. 103; Regimento Interno do CRPS: Portaria MPS 125/2026 (revogou a Portaria MTP 4.061/2022) — conferir artigos |
| Recurso contra decisão da Perícia Médica Federal | 30 dias | Decreto 3.048/99, art. 78 §7º |

Corpus Christi e feriados estaduais e municipais não entram sozinhos: informe em `feriados_extras` na configuração.

## Prazos de direito material

| Prazo | Regra | Fonte |
|---|---|---|
| Decadência para revisar o ato de concessão | 10 anos do 1º dia do mês seguinte ao do 1º pagamento (ou da ciência do indeferimento definitivo) | Lei 8.213, art. 103 |
| Prescrição das parcelas | 5 anos antes do ajuizamento (ou do requerimento) | Lei 8.213, art. 103, parágrafo único |
| Qualidade de segurado | 12 meses após a última contribuição (+12 com mais de 120 contribuições sem perda; +12 com desemprego registrado); facultativo 6 meses; perde no dia 16 do 2º mês seguinte | Lei 8.213, art. 15 |

Antes de usar a tabela acima numa peça, o Pesquisador confere a redação vigente (há alterações recentes no art. 103).
