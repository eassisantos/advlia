# Método: campanha de anúncio do escritório

**Quando usar:** a advogada quer anunciar no Facebook e no Instagram, com a conversa no WhatsApp ("ADV, monta uma
campanha de BPC"). Leia a referência `marketing` e a seção "Captação" da `etica-e-lgpd`.

1. **No painel** (Marketing › Anúncios) é o caminho principal: os 6 passos, a prévia e o pacote. Pelo terminal, o mesmo
   pelo `adv marketing` (`nova`, `editar`, `anuncio`, `midia`, `pacote`), sempre com a `--versao` que acabou de ler.
2. **Texto:** informa o direito, sem oferecer o serviço (Provimento 205/2021, Anexo Único); sem promessa, valor,
   gratuidade nem expressão persuasiva. Rode os alertas (`adv marketing ver <id>` mostra `alertas`) e reescreva o que
   aparecer. Na dúvida sobre a regra vigente, o `adv:pesquisador-jurisprudencia` confere na fonte oficial.
3. **Pacote:** só a advogada, depois da conferência (`--conferi`). Entregue o caminho do `pacote/PUBLICAR.md`: quem
   publica é a conta `claude`, pausado. Esta conta não publica nem acessa o Meta.
4. **Equipe do EMA:** no painel (com `--executor`), a advogada pede o texto, a peça ou a auditoria; o agente grava em
   `equipe/` e a pessoa escolhe. Pelo terminal, `adv marketing equipe <id>` mostra o que foi entregue e `--pedido` o
   pedido pronto para o agente `ema:<nome>`. Gerar a imagem por IA (pago, fal): `adv marketing gerar <id> --anuncio <código>` mostra o preço e o
   teto; só com `--confirmar` (no painel, só a advogada) ela é gerada e posta no anúncio.
