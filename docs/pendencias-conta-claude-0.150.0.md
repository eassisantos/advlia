# Conta `claude`: atualizar para 0.150.0 (07/12/2026)

Preparado pela `claude1`. **Substitui o roteiro da 0.149.0** nos passos que faltam. Traz o login do Claude pelo painel.
Branch `0.150.0-login-pelo-painel`, commit `7f61bef`.
SHA-256 do `adv-0.150.0.zip`: `88855c3262958eadca55b84d08a0b766be8678dfe98949627602ed0afa390bc5`.

O login já feito (se houver) continua: o volume `adv-docker_adv_claude` é o mesmo.

## 1. Plugin nas duas contas (ainda na 0.148.0)

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.150.0.zip.sha256                       # OK
unzip -Z1 adv-0.150.0.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-0.148.0                    # guarda a versão de hoje
mkdir -p ~/plugins/adv && unzip -q adv-0.150.0.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.150.0
```

## 2. Container (0.149.0 → 0.150.0)

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.150.0.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.150.0 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.150.0 czf /saida/adv-docker-dados-2026-12-07-antes-0.150.0.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-0.149.0
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  adv-painel:0.150.0
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker logs adv-painel 2>&1 | grep 'IA:'                                             # ATENÇÃO: não está logado
```

## 3. Login do Claude (é o dono quem faz, no painel)

Abrir **http://127.0.0.1:8790** no próprio computador › Ajustes › Integrações e chaves › **Claude (assinatura)** ›
Conectar. Entrar na conta no site do Claude e colar o código inteiro, com o `#`. O código não vai para conversa nenhuma.
O volume `adv-docker_adv_claude` **não entra em backup**.

## 4. Conferir no painel (com dado fictício)

- O cartão mostra "conectado".
- Perguntar algo à Lia: responde, sem "pela API" no gasto.
- Gestão › Uso de IA: "Quem respondeu" conta 1 em Claude CLI.
- Rodar um pedido à equipe num caso de teste e anotar os comandos recusados, se houver.

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-0.149.0 adv-painel && docker start adv-painel`.

## Retorno

`docs/resultado-conta-claude-0.150.0.md`: versão do plugin, linha do container, se o login funcionou pelo painel, quem
respondeu à Lia e comandos recusados. Sem senhas, chaves, endereço ou código de login.

**À parte:** o serviço do Docker desta máquina reiniciou às 23:28 de 07/12 (o `adv-painel` voltou sozinho). A `claude1`
não achou a causa; vale olhar `journalctl -u docker`.
