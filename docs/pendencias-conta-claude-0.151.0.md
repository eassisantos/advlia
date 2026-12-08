# Conta `claude`: atualizar para 0.151.0 (08/12/2026)

Preparado pela `claude1`. **Substitui o roteiro da 0.150.1**: quem ainda não a instalou vai direto para esta.
Branch `0.151.0-teto-e-isolamento`, commit `8945e86`.
SHA-256 do `adv-0.151.0.zip`: `0c960ffbd81028b4bb96bdb5ab6e5bb56efcf680836e47bed8d4b08b2ed0e8f8`.

**Muda o comportamento:** o WhatsApp passa a ter teto (US$ 10 por dia, 40 respostas por contato), o painel também
(US$ 30 por dia) e, na primeira mensagem depois da troca, cada conversa do modelo recomeça com a ficha.

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.151.0.zip.sha256                       # OK
unzip -Z1 adv-0.151.0.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-antes-0.151.0
mkdir -p ~/plugins/adv && unzip -q adv-0.151.0.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.151.0
```

## 2. Container (com o EMA montado para o marketing)

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.151.0.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.151.0 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.151.0 czf /saida/adv-docker-dados-2026-12-08-antes-0.151.0.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO|EMA_DIR)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-antes-0.151.0
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env -e ADV_EMA_DIR=/ema \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  -v /mnt/dados/projetos/plugin-claude/ema:/ema:ro \
  adv-painel:0.151.0
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker logs adv-painel 2>&1 | grep -E 'IA:|teto do dia'
```

## 3. Login do Claude (se ainda não estiver feito; é o dono, no painel)

Ajustes › Integrações e chaves › **Claude (assinatura)** › Conectar.

## 4. Conferir (com dado fictício)

1. **Atendente com a API real:** `cd ~/plugins/adv/whatsapp/servico && npm ci && node simulador.mjs --escritorio <pasta de teste>`,
   sem `--modelo-falso`. Duas mensagens seguidas, sem erro 400; a segunda lembra a primeira.
2. **Especialista:** num caso de teste, perguntar "o que tem na pasta do caso?".
3. **Pedido à equipe** num caso de teste: termina "concluída"; anotar os comandos recusados (agora o pedido fica preso
   ao caso, então uma recusa indevida aparece aqui).
4. **Marketing:** uma tarefa de texto numa campanha de teste.
5. **Telas** (a `claude1` não conferiu no navegador): Ajustes › Atendimento › Teto de gasto; Gestão › Atendimento (linha do
   gasto); Gestão › Uso de IA ("Hoje: … de um teto de …"); Caso › Conversas ("1ª resposta").
6. **Lia:** responde.

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-antes-0.151.0 adv-painel && docker start adv-painel`.

## Retorno

`docs/resultado-conta-claude-0.151.0.md`: versão do plugin, linha do container, os 6 itens e os comandos recusados.
Sem senhas, chaves, endereço ou código de login.
