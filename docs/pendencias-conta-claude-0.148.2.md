# Conta `claude`: atualizar para 0.148.2 (07/12/2026)

Preparado pela `claude1`. **Correção de segurança** (substitui o roteiro da 0.148.1, que não precisa ser instalada).
Branch `0.148.2-seguranca-da-api`, commit `757331b`. Inclui os ajustes de desenho da 0.148.1.
SHA-256 do `adv-0.148.2.zip`: `12b55f5949f4d096a0d6856d744b9623d7288cf9b041368be64f989159d82ec2`.

**Não grave a chave da API em container anterior à 0.148.2:** a IA pela API conseguia ler o arquivo das chaves e o dos
usuários do painel. Se alguma chave já foi gravada e a IA rodou, confira Execuções e troque a chave se ela aparecer.

O pedido `pedido-claude-cli-no-docker-2026-12-07.md` (CLI primeiro, API depois) **ainda não está nesta versão**. No
Docker, a Lia continua só pela API.

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.148.2.zip.sha256                       # OK
unzip -Z1 adv-0.148.2.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-0.148.0                    # guarda a versão de hoje
mkdir -p ~/plugins/adv && unzip -q adv-0.148.2.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.148.2
```

Voltar: `rm -rf ~/plugins/adv && mv ~/plugins/adv-0.148.0 ~/plugins/adv` e rodar o `instalar-em-conta.sh` de novo.

## 2. Container (0.148.0 → 0.148.2)

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.148.2.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.148.2 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.148.2 czf /saida/adv-docker-dados-2026-12-07-antes-0.148.2.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env)
```

**Só se o dono quiser a Lia do painel ligada** (gasta crédito da API da Anthropic):

```bash
sed -i '/^ADV_\(EXECUTOR\|HTTPS\)=/d' /tmp/adv-painel.env
printf 'ADV_EXECUTOR=1\nADV_HTTPS=1\n' >> /tmp/adv-painel.env
```

Depois:

```bash
docker stop adv-painel && docker rename adv-painel adv-painel-0.148.0
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups \
  adv-painel:0.148.2
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker exec adv-painel node -e "console.log(require('/app/package.json').version)"   # 0.148.2
```

**Só depois de o container mostrar 0.148.2**, com a Lia ligada e sem chave gravada (o dono cola e aperta Enter; não aparece na tela):

```bash
read -rs CHAVE; printf '%s' "$CHAVE" | docker exec -i adv-painel adv chaves --definir ANTHROPIC_API_KEY; unset CHAVE
```

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-0.148.0 adv-painel && docker start adv-painel`.

## 3. Conferir no painel

Em tela de celular ou janela estreita: Ajustes › Atendimento › Roteiros (botões com texto) e Ajustes › Integrações e
chaves › Chaves (nomes na horizontal).

## Retorno

`docs/resultado-conta-claude-0.148.2.md`: versão do plugin nas duas contas, a linha do container, se a Lia ficou ligada
e se precisou voltar. Sem senhas nem chaves.
