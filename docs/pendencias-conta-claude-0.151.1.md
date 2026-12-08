# Conta `claude`: atualizar para 0.151.1 (08/12/2026)

Preparado pela `claude1`. **Substitui o roteiro da 0.151.0** (já instalada; ficaram as conferências).
Branch `0.151.1-lia-tela-cheia`, commit `6837e58`.
SHA-256 do `adv-0.151.1.zip`: `9c5d2daeb18c6f6a22acc6405b4a9ef99c55b993ba8f690b32e993be77f4b64f`.

**O que muda:** só o painel. A tela atrás da Lia em tela cheia, as respostas da IA formatadas (conversa com especialista e
andamento do pedido) e os valores em US$ do Uso de IA sem corte. Dados, tetos e conversas ficam como estão.

Se um `adv-0.151.1.zip` anterior chegou a ser copiado, use este: o SHA-256 mudou.

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.151.1.zip.sha256                       # OK
unzip -Z1 adv-0.151.1.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-antes-0.151.1
mkdir -p ~/plugins/adv && unzip -q adv-0.151.1.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.151.1
```

## 2. Container

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.151.1.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.151.1 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.151.1 czf /saida/adv-docker-dados-2026-12-08-antes-0.151.1.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO|EMA_DIR)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-antes-0.151.1
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env -e ADV_EMA_DIR=/ema \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  -v /mnt/dados/projetos/plugin-claude/ema:/ema:ro \
  adv-painel:0.151.1
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
```

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-antes-0.151.1 adv-painel && docker start adv-painel`.

## 3. Conferir no container

Especialista, pedido à equipe, marketing, tetos e Lia do painel já passaram na 0.151.0: não precisa repetir. Só o que
mudou, com o que já existe lá (não gasta com IA):

1. **`#/lia`:** abrir o endereço direto e fechar a Lia: aparece o Hoje.
2. **Caso › Equipe › Histórico** de uma conversa, e **Ver andamento** de um pedido: sem `**` nem crases soltas.
3. **Gestão › Uso de IA:** os valores em US$ inteiros dentro do cartão.

## 4. Atendente do WhatsApp (desligado desde a 0.150.0)

Depende do dono: as chaves do WhatsApp e a `ANTHROPIC_API_KEY` no arquivo das chaves do container. Com elas:

4. **API real:** `cd ~/plugins/adv/whatsapp/servico && npm ci && node simulador.mjs --escritorio <pasta de teste>`, sem
   `--modelo-falso`. Duas mensagens seguidas, sem erro 400; a segunda lembra a primeira.
5. **Atendente no ar:** Gestão mostra ligado e ele responde. O teto é de US$ 10 por dia e 40 respostas por contato.
6. **Com a primeira conversa:** a linha do gasto em Gestão › Atendimento e a "1ª resposta" em Caso › Conversas.

## Retorno

`docs/resultado-conta-claude-0.151.1.md`: versão do plugin, linha do container, os itens conferidos e o que ficou de fora.
Sem senhas, chaves, endereço ou código de login.
