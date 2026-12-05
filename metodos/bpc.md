# Método: BPC/LOAS

**Quando usar:** pessoa idosa (65+) ou com deficiência de baixa renda. **Quando não usar:** quem tem qualidade de segurado e
pode ter benefício previdenciário (aposentadoria por incapacidade, idade) — confira antes, porque o previdenciário é melhor.

1. Atendimento e triagem com o roteiro de BPC (referência `atendimento`): quem mora na casa, renda de cada um, CadÚnico, saúde.
2. `adv:especialista-incapacidade-bpc` grava `adv/familia.json` (contrato na referência `bpc`) a partir do CadÚnico e da
   entrevista, e roda `adv bpc --caso <pasta> --gravar`. Pendência cadastral (CadÚnico com mais de 24 meses, biometria, CPF)
   vira `adv caso pendente` e mensagem ao cliente: sem ela, o INSS considera desistência em 30 dias.
3. Deficiência: prova médica do impedimento de longo prazo (2 anos) e das barreiras; preparo para a perícia e a avaliação social
   (`adv agenda add --tipo pericia_medica` e `--tipo avaliacao_social`).
4. Renda acima de 1/4: o INSS indefere; a estratégia decide entre juntar gastos dedutíveis (PC 34, art. 8º §4º), pedir mesmo
   assim para ter o indeferimento, ou ir à Justiça com prova da vulnerabilidade (STF Tema 27, STJ Tema 185).
5. Siga o `caso-completo` a partir da estratégia. No pós-caso: revisão a cada 2 anos e CadÚnico sempre atualizado.
