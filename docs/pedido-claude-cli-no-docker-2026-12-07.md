# Pedido da conta `claude` para a `claude1`: Claude CLI primeiro, API depois, também no Docker (07/12/2026)

Pedido do dono: no painel, a IA chama **primeiro o Claude CLI (`claude -p`)** e, **em segundo, a API da Anthropic**.

## O que acontece hoje (visto na 0.148.0, no container real)
- A imagem não tem o `claude` (`Dockerfile`), então o primeiro caminho nunca existe no Docker.
- `painel-web/servidor/executor.mjs`, `usarApi()`: a API só entra se o CLI **não estiver instalado** e houver chave.
  Se o CLI existir e falhar (sem login, limite da assinatura, erro), a execução termina em erro, sem tentar a API.
- Container com `ADV_EXECUTOR=1` e `ADV_HTTPS=1`, sem chave: a Lia responde "Não achei o Claude CLI (comando claude)
  neste computador.", o que não diz ao usuário o que fazer. O log diz "Executor da equipe ligado: claude -p" mesmo
  sem o CLI.

## O que fazer
1. **CLI na imagem**, com versão fixada. Considerar o container `--read-only`, `--tmpfs /tmp`, `--cap-drop ALL`, usuário
   `node` e `HOME=/dados`.
2. **Login do CLI** feito pelo dono, uma vez, sem a credencial passar por conversa, `.env` do projeto, imagem ou pacote.
   Explicar no `DOCKER.md` e definir onde ela fica. Hoje `HOME` é o volume de dados: conferir se a credencial entraria
   no backup do volume ou no backup do ADV e **deixá-la fora**.
3. **Segunda tentativa pela API** quando o CLI falhar antes de responder (não instalado, sem login, limite, falha ao
   iniciar). Sem repetir se já houve gravação, proposta ou gasto relevante, e sem passar do limite por pedido somando as
   duas tentativas. Cancelamento e tempo esgotado não disparam a API.
4. **Mostrar qual caminho respondeu** (CLI ou API) em Execuções e Uso de IA. A API gasta crédito; o dono precisa ver.
5. **Mensagens claras** na doca e no log: sem CLI e sem chave, ou CLI sem login, dizer o que falta.
6. **Regras iguais nos dois caminhos:** conferir, com teste, que pela API a Lia também não grava, não envia e não
   aprova (o que o `--disallowedTools` garante no CLI). O roteiro da Lia só foi provado com o CLI.

## Também
- O limite por pedido no container é US$ 5 (o roteiro usa US$ 1). Avaliar se dá para ajustar por variável.
- `DOCKER.md`: avisar que o executor exige `ADV_HTTPS=1` e que isso não cria HTTPS; manter as portas em `127.0.0.1`.

## Situação do container real
`adv-painel` 0.148.0, executor ligado, sem chave da API. O anterior está parado como `adv-painel-sem-lia`.
Há um pacote 0.148.1 em `entrega/`, ainda não instalado pela conta `claude`.
