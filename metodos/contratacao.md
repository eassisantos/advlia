# Método: contratação

**Quando usar:** viabilidade com decisão "aceitar" registrada (`adv caso decidir`; aparece em `caso.json → decisao_viabilidade`). **Quando não usar:** sem decisão do
advogado sobre aceitar e sobre os honorários — pergunte antes.

1. `adv caso status`: etapa `viabilidade` concluída e decisão do advogado registrada (portão 1).
2. Ficha do cliente completa (`adv caso cliente`); o que faltar vira pergunta.
3. `adv peca contratacao --caso <pasta>` gera o pacote com os dados do cliente e do escritório já preenchidos (atendimento/config.json › contratado); depois `adv:contratacao` (`produzir`) cuida do que ficou [lacuna]. Ponto de verificação: nenhum `[lacuna]` de dado do cliente; as lacunas de decisão
   vão ao advogado.
4. **Portão do advogado:** mostre a proposta, o contrato e os documentos; siga só com o "ok" (ou o ajuste, em `decisoes.md`). Com o "ok": `adv peca contratacao --caso <pasta> --aprovar --por "<nome>"` (só passa sem [lacuna]).
5. O escritório explica em voz alta, colhe as assinaturas (gov.br ou presencial) e informa a data e o meio.
6. Registre o contrato no `caso.json` (`adv caso contrato --modelo … --honorarios_percentual … --assinado_em … --meio_assinatura …`), os documentos pendentes
   (`adv caso pendente`) e a próxima ação. `adv caso etapa documentos`.
7. Mensagem de boas-vindas pelo `adv:relacionamento`.
