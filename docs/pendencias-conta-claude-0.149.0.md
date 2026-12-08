# Conta `claude`: atualizar para 0.149.0 (07/12/2026)

Preparado pela `claude1`. Responde ao `pedido-claude-cli-no-docker-2026-12-07.md`.
Branch `0.149.0-cli-no-docker`, commit `185c571`.
SHA-256 do `adv-0.149.0.zip`: `be26131bc85d14641e72a0994d89a70eb3607c510c2df83a5acbf8277ad2ea6a`.

**Muda o comportamento:** um pedido à equipe não decide nem aprova portão, não cumpre nem confere prazo, não marca
assinatura e não edita o `caso.json` direto. Isso fica com uma pessoa, no painel.

## 1. Plugin nas duas contas (ainda na 0.148.0)

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.149.0.zip.sha256                       # OK
unzip -Z1 adv-0.149.0.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-0.148.0                    # guarda a versão de hoje
mkdir -p ~/plugins/adv && unzip -q adv-0.149.0.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.149.0
```

## 2. Container (0.148.2 → 0.149.0)

A construção baixa o Claude CLI do npm.

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.149.0.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.149.0 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.149.0 czf /saida/adv-docker-dados-2026-12-07-antes-0.149.0.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-0.148.2
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  adv-painel:0.149.0
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker logs adv-painel 2>&1 | grep 'IA:'                                             # ATENÇÃO: não está logado
```

## 3. Login do Claude CLI (é o dono quem faz)

```bash
docker exec -it adv-painel claude auth login     # abre o endereço no navegador; cola o código no terminal
docker exec adv-painel claude auth status        # "loggedIn": true
docker restart adv-painel && sleep 15 && docker logs --since 1m adv-painel 2>&1 | grep 'IA:'   # Claude CLI primeiro
```

O endereço e o código não vão para conversa nenhuma. A credencial fica só no volume `adv-docker_adv_claude`, que **não
entra em backup**. A chave da API é opcional (reserva); como gravar está no `DOCKER.md`.

## 4. Conferir no painel (com dado fictício)

- Perguntar algo à Lia: responde, sem "pela API" no gasto.
- Gestão › Uso de IA: cartão "Quem respondeu" conta 1 em Claude CLI.
- Rodar um pedido à equipe num caso de teste e ver no passo a passo se algum comando foi recusado. Se um método
  precisar de um comando que ficou de fora, anotar qual.

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-0.148.2 adv-painel && docker start adv-painel`.

## Retorno

`docs/resultado-conta-claude-0.149.0.md`: versão do plugin, linha do container, linha "IA:" do log, quem respondeu à Lia
e comandos recusados no pedido de teste. Sem senhas, chaves, endereço ou código de login.
