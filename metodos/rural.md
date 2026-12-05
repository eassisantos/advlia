# Método: aposentadoria rural e híbrida

**Quando usar:** trabalho no campo (segurado especial ou empregado rural), com ou sem trabalho urbano. **Quando não usar:**
só trabalho urbano (`planejamento`).

1. Triagem com o roteiro rural (referência `atendimento`): onde, com quem, o que plantava ou criava, até quando, área, renda
   urbana de alguém da família.
2. `adv:analista-documental` grava os períodos rurais em `vinculos.json` (`tipo: segurado_especial`, `situacao: a_comprovar`);
   `adv:especialista-tempo-especial-rural` grava `adv/provas-rurais.json` (cada documento com o ano) e roda
   `adv rural --caso <pasta> --gravar`.
3. Ponto de verificação: o mapa de provas por ano. Ano sem documento na janela de 180 meses → buscar documento do grupo
   familiar, de terceiros ou preparar testemunhas (2 ou 3, que conheçam o trabalho em épocas diferentes).
4. Se a rural por idade falhar por Tema 642 (saiu do campo antes da idade) ou por falta de meses, verifique a **híbrida**: o
   rural remoto conta (Tema 1007) e a última atividade não importa.
5. Via: requerimento com autodeclaração (até 2022) e documentos; justificação administrativa ou audiência com testemunhas
   (`adv agenda add --tipo entrevista_rural` ou `--tipo audiencia`). Siga o `caso-completo` a partir da estratégia.
