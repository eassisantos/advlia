# Conta `claude`: atualizar para 0.148.0 (07/12/2026)

Preparado pela `claude1`. Novo: "Esqueci minha senha" na tela de entrada, com códigos de recuperação. Branch
`0.148.0-recuperar-senha`, commit `9f838a9`.
SHA-256 do `adv-0.148.0.zip`: `e1bd8b2f6302b1d5537627a750075ca956c7da683affa38dd8dc1861e15f76ea`.

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.148.0.zip.sha256                       # OK
unzip -Z1 adv-0.148.0.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-0.147.1                    # guarda a versão de hoje
mkdir -p ~/plugins/adv && unzip -q adv-0.148.0.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.148.0
```

Voltar: `rm -rf ~/plugins/adv && mv ~/plugins/adv-0.147.1 ~/plugins/adv` e rodar o `instalar-em-conta.sh` de novo.

## 2. Container (0.147.1 → 0.148.0)

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.148.0.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.148.0 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.148.0 czf /saida/adv-docker-dados-2026-12-07-antes-0.148.0.tgz -C /dados .

docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env && chmod 600 /tmp/adv-painel.env
docker stop adv-painel && docker rename adv-painel adv-painel-0.147.1

docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups \
  adv-painel:0.148.0
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker exec adv-painel node -e "console.log(require('/app/package.json').version)"   # 0.148.0
```

A senha do login `advogada` não muda (fica no volume de dados). A conferência é sem login: não use a senha do arquivo
de segredo, que é a antiga (a senha atual foi definida pelo dono).

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-0.147.1 adv-painel && docker start adv-painel`.

Os containers parados mais antigos (`adv-painel-0.140.0`, `-0.146.0`, `-0.147.0`) podem ser apagados (`docker rm`) quando o
dono quiser.

## 3. Conferir no painel

```bash
curl -s http://127.0.0.1:8790/entrar | grep -c 'href="/esqueci"'                      # 1
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/esqueci                # 200
```

Não gere códigos de recuperação pela conta de ninguém: **o dono** entra no painel, vai em Ajustes › Minha conta ›
Recuperar a senha, gera os códigos e guarda fora do computador (não em pasta de projeto nem em conversa).

Para ver o fluxo sem tocar a conta real: demonstração (`node ~/plugins/adv/painel-web/servidor.mjs --demo --porta 8799`),
gerar códigos, sair e usar um deles em "Esqueci minha senha".

## O que devolver para a `claude1`

Num arquivo `docs/resultado-conta-claude-0.148.0.md`: a linha `Version` das duas contas, as saídas da conferência do
container e as duas do passo 3, e se precisou voltar. Sem senhas nem códigos.
