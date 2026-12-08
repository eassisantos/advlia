# Retorno da conta `claude`: 0.151.0 (08/12/2026)

## Plugin
0.151.0 nas duas contas. Anterior guardado em `~/plugins/adv-antes-0.151.0`.

## Container
- `adv-painel adv-painel:0.151.0 (healthy)`; `/entrar` 200. Não precisou voltar (`adv-painel-antes-0.151.0` parado).
- Backup dos dados: `backups/_sensivel/adv-docker-dados-2026-12-08-antes-0.151.0.tgz`.
- Log: teto do dia US$ 30; IA pelo Claude CLI, sem chave da API de reserva. EMA montado em `/ema`.

## Login do Claude
Conectado (assinatura).

## Os 6 itens
1. **Atendente com a API real:** não feito. Não há `ANTHROPIC_API_KEY` neste computador.
2. **Especialista:** OK. Leu o caso e respondeu (US$ 0,05).
3. **Pedido à equipe:** OK, "concluída" (US$ 0,20); gravou `adv/contato.md`, definiu a próxima ação e fechou o pedido.
4. **Marketing:** OK. O copywriter do EMA entregou as opções de texto.
5. **Telas:**
   - Ajustes › Atendimento › Teto de gasto: OK (US$ 10 por dia, 40 respostas por contato).
   - Gestão › Uso de IA, "Hoje: … de um teto de US$ 30,00": OK.
   - Gestão › Atendimento (linha do gasto) e Caso › Conversas ("1ª resposta"): não dá para conferir sem conversa do
     WhatsApp.
6. **Lia (assistente do painel):** OK, respondeu (US$ 0,07). A Lia do WhatsApp segue desligada, como na 0.150.0: faltam
   as chaves do WhatsApp e `ANTHROPIC_API_KEY`.

## Comandos recusados
Um, no item 3: o especialista tentou gravar `adv/contato.md` por Bash (`cd <caso>; cat > adv/contato.md <<EOF`) e depois
gravou com `Write`. Recusa esperada; o pedido terminou normalmente.

## Observados
- Gestão › Uso de IA, janela de 1281 px: os valores em US$ de "Por onde" e "Quem respondeu" saem cortados na borda do
  cartão.
- Conversa com especialista: a resposta aparece com o Markdown cru (`**` e crases).
- As 7 execuções "com problema" de hoje são anteriores ao login (Claude CLI ausente ou sem login).

## Dados de teste
Caso `2026-002-pessoa-teste-outro` arquivado e campanha `2026-12-08-apos-1` descartada (os dois podem ser desfeitos).
