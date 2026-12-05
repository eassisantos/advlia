# Método: primeiro contato

**Quando usar:** chegou uma mensagem, ligação ou formulário de alguém que ainda não é cliente. **Quando não usar:**
cliente já com caso aberto (use o método do assunto).

1. Sem caso: `adv caso novo <escritorio>/casos/<AAAA-NNN-apelido> --beneficio <provável> --apelido "<apelido>"` (etapa `contato`).
2. `adv:atendimento` (`produzir`) com o texto do contato. Ponto de verificação: urgência com data? Se sim, o prazo já
   está em `caso.json` (`adv caso prazo`) e o usuário é avisado **antes** de qualquer outra coisa.
3. Mostre ao usuário a mensagem pronta para enviar e a lista de documentos; ele envia e confirma.
4. Consulta marcada: `adv agenda add --tipo atendimento`. Próxima ação: `adv caso proxima`.
5. `adv caso etapa triagem` quando a consulta acontecer (método `triagem`).
