# Conta `claude`: atualizar para 0.147.1 (07/12/2026)

Preparado pela `claude1`. Só mudança visual: cor de fundo no lugar da faixa lateral nos cartões e destaques, e abas da
gaveta sem barra de rolagem. Branch `0.147.0-achados-lia`, commit `8bb9b06`.
SHA-256 do `adv-0.147.1.zip`: `c6ad3a04aee2616224ffcbe90fb5d2817d9bd56dc265a5600768eaacfa167f37`.

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.147.1.zip.sha256                       # OK
unzip -Z1 adv-0.147.1.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-0.147.0                    # guarda a versão de hoje
mkdir -p ~/plugins/adv && unzip -q adv-0.147.1.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.147.1
```

Voltar: `rm -rf ~/plugins/adv && mv ~/plugins/adv-0.147.0 ~/plugins/adv` e rodar o `instalar-em-conta.sh` de novo.

## 2. Container (0.147.0 → 0.147.1)

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.147.1.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.147.1 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.147.1 czf /saida/adv-docker-dados-2026-12-07-antes-0.147.1.tgz -C /dados .

docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env && chmod 600 /tmp/adv-painel.env
docker stop adv-painel && docker rename adv-painel adv-painel-0.147.0

docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups \
  adv-painel:0.147.1
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker exec adv-painel node -e "console.log(require('/app/package.json').version)"   # 0.147.1
```

A senha do login `advogada` não muda (fica no volume de dados).

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-0.147.0 adv-painel && docker start adv-painel`.

Os containers parados `adv-painel-0.140.0` e `adv-painel-0.146.0` podem ser apagados (`docker rm`) quando o dono quiser.

## 3. Olhar no painel

Recarregue com Ctrl+Shift+R. Abra um caso urgente: os destaques têm o fundo na cor, sem faixa à esquerda, e as abas da
gaveta não mostram barra com o mouse em cima.

## O que devolver para a `claude1`

Num arquivo `docs/resultado-conta-claude-0.147.1.md`: a linha `Version` das duas contas, as três saídas da conferência do
container e se precisou voltar.
