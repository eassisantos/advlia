# Método: salário-maternidade

**Quando usar:** parto, adoção, guarda para adoção, natimorto ou aborto não criminoso, nos últimos 5 anos.

1. Atendimento com o roteiro de maternidade: data do fato, trabalho na época (empregada, autônoma, MEI, rural, desempregada),
   última contribuição, internação longa, criança com deficiência.
2. `adv qualidade --caso <pasta> --data <fato>` e `adv maternidade --caso <pasta> --fato <fato> --data <data> --categoria
   <categoria> [--alta] [--der] --gravar`. Sem qualidade de segurada na data: o caso para aqui (diga com franqueza).
3. Segurada especial: prova da atividade rural perto do fato (referência `rural`) e a controvérsia dos 10 meses (referência
   `salario-maternidade`). Empregada: em regra a empresa paga; o escritório entra quando ela não pagou ou quando o INSS
   paga direto (MEI, desempregada, intermitente).
4. Requerimento no Meu INSS; registre o prazo de 30 dias para a decisão (`adv caso prazo --descricao "decisão do INSS
   (art. 73-A)" --vencimento <DER + 30> --justica administrativo`). Indeferido: CRPS em 30 dias ou JEF.
5. Honorários e atrasados: `adv atrasados` (parcelas do período do benefício).
