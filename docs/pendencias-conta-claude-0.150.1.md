# Conta `claude`: atualizar para 0.150.1 (08/12/2026)

Preparado pela `claude1`. **Substitui o roteiro da 0.150.0**: quem ainda não instalou a 0.150.0 vai direto para esta.
Traz as correções da auditoria do uso do Claude (`docs/auditoria-uso-do-claude-0.150.0.md`, seção "Situação na
0.150.1"). Branch `0.150.1-auditoria-claude`, commit `192d2a2`.
SHA-256 do `adv-0.150.1.zip`: `9c2bb13fc6137ac62bd7f98df22e64c49a5b3770b697bef04959f570ae5e4e62`.

**Importante:** nesta versão o container **não usa mais `ANTHROPIC_API_KEY` no `claude`** (a chave passava na frente
do login). Ela continua valendo para a reserva pela API. Se o login do Claude não estiver feito, o painel usa a API.

## 1. Plugin nas duas contas (ainda na 0.148.0 ou já na 0.150.0)

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.150.1.zip.sha256                       # OK
unzip -Z1 adv-0.150.1.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-anterior                   # guarda a versão de hoje
mkdir -p ~/plugins/adv && unzip -q adv-0.150.1.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.150.1
```

## 2. Container (0.149.0 ou 0.150.0 → 0.150.1)

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.150.1.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.150.1 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.150.1 czf /saida/adv-docker-dados-2026-12-08-antes-0.150.1.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-anterior
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  adv-painel:0.150.1
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker logs adv-painel 2>&1 | grep 'IA:'                                             # ATENÇÃO: não está logado
```

## 3. Login do Claude (se ainda não estiver feito; é o dono quem faz, no painel)

Ajustes › Integrações e chaves › **Claude (assinatura)** › Conectar. O volume `adv-docker_adv_claude` **não entra em backup**.

## 4. Conferir (com dado fictício)

1. **Atendente do WhatsApp com a API real** (a `claude1` não tem chave; é o achado C2):
   `cd ~/plugins/adv/whatsapp/servico && npm ci && node simulador.mjs --escritorio <pasta de teste>`, sem `--modelo-falso`.
   Mandar "oi, quero me aposentar" e uma mensagem que leve à ficha. Esperado: responde, sem erro 400.
2. **Especialista no painel:** num caso de teste, Equipe › um especialista › perguntar "o que tem na pasta do caso?".
   Esperado: lista os arquivos do caso. Em Execuções, o modelo do especialista (redator: Opus).
3. **Pedido à equipe** num caso de teste: termina "concluída" só se o especialista rodou; anotar os comandos recusados.
4. **Lia:** responde e Uso de IA mostra "Claude CLI" (com o login feito).

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-anterior adv-painel && docker start adv-painel`.

## Retorno

`docs/resultado-conta-claude-0.150.1.md`: versão do plugin, linha do container, os 4 itens acima (o 1 com a resposta
ou o erro da API, sem a chave) e comandos recusados. Sem senhas, chaves, endereço ou código de login.
