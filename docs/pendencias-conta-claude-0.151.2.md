# Conta `claude`: atualizar para 0.151.2 (08/12/2026)

Preparado pela `claude1`. **Substitui o roteiro da 0.151.1** (se a 0.151.1 não foi instalada, vá direto para esta).
Branch `0.151.2-conectar-whatsapp`, commit `8b4639d`.
SHA-256 do `adv-0.151.2.zip`: `56628c0eb19fbb7e27f5d3e2eb9c19b28dc571bdd369ca987dce029288baacdb`.

**O que muda:** o `scripts/conectar-whatsapp.sh` (WhatsApp pela Evolution), a Evolution na v2.3.8 (com a v2.2.2 o QR Code
não saía) e a pasta `segredos/` fora do git, da imagem e dos pacotes. Traz também o que era da 0.151.1 (só o painel).

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.151.2.zip.sha256                       # OK
unzip -Z1 adv-0.151.2.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-antes-0.151.2
mkdir -p ~/plugins/adv && unzip -q adv-0.151.2.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.151.2
```

## 2. Container

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.151.2.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.151.2 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.151.2 czf /saida/adv-docker-dados-2026-12-08-antes-0.151.2.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO|EMA_DIR)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-antes-0.151.2
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env -e ADV_EMA_DIR=/ema \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  -v /mnt/dados/projetos/plugin-claude/ema:/ema:ro \
  adv-painel:0.151.2
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
```

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-antes-0.151.2 adv-painel && docker start adv-painel`.

## 3. Conferir no container (da 0.151.1, não gasta com IA)

1. **`#/lia`:** abrir o endereço direto e fechar a Lia: aparece o Hoje.
2. **Caso › Equipe › Histórico** de uma conversa, e **Ver andamento** de um pedido: sem `**` nem crases soltas.
3. **Gestão › Uso de IA:** os valores em US$ inteiros dentro do cartão.

## 4. Ligar o WhatsApp pela Evolution (só com o dono decidido)

Antes, o dono precisa decidir: a Evolution **não é oficial** (o WhatsApp pode bloquear o número) e não serve para anúncio
de clique para o WhatsApp. Se for a Meta, pule esta seção. Precisa da `ANTHROPIC_API_KEY` e do celular do número.

O painel de hoje foi criado com `docker run`; o script exige o Compose. Isto **troca o container do painel**: os dados
ficam nos mesmos volumes, e a cópia do passo 2 da seção 2 já foi feita. Peça a confirmação do dono antes.

```bash
cd /mnt/dados/projetos/adv-docker          # a pasta, na branch acima: dela vem o prefixo adv-docker dos volumes
git status -sb | head -1                   # ## 0.151.2-conectar-whatsapp
docker tag adv-painel:0.151.2 adv-painel:latest

(umask 077
 [ ! -f .env ] || cp .env /mnt/dados/backups/_sensivel/adv-docker-env-antes-compose
 { echo; echo 'COMPOSE_PROJECT_NAME=adv-docker'
   docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
     | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO|BACKUP)='; } >> .env)

printf 'services:\n  adv:\n    volumes:\n      - /mnt/dados/projetos/plugin-claude/ema:/ema:ro\n' > docker-compose.override.yml

docker stop adv-painel && docker rename adv-painel adv-painel-antes-compose
bash scripts/conectar-whatsapp.sh --seco   # só os nomes do que vai gravar
bash scripts/conectar-whatsapp.sh
```

O script diz o que falta. Na ordem:

1. `ANTHROPIC_API_KEY=` no arquivo que ele indicar (`~/adv-escritorio/segredos/adv_chaves`), pelo editor;
2. dados do escritório em **Ajustes › Atendimento**; depois, rode o script de novo: deve dizer "Lia no ar";
3. painel em `http://127.0.0.1:8790`, **Ajustes › Integrações › Conectar QR Code**, e ler com o celular.

Voltar: `docker compose --profile evolution down` (**sem** `-v`), `docker rename adv-painel-antes-compose adv-painel` e
`docker start adv-painel`.

## 5. Conferir o WhatsApp (a `claude1` não pôde testar)

4. **QR lido:** o cartão em Integrações mostra o WhatsApp conectado.
5. **Mensagem de verdade**, de outro celular: a Lia responde, e a conversa aparece no painel. Duas seguidas, a segunda
   lembrando a primeira, sem erro 400.
6. **Gestão:** o atendimento ligado, a linha do gasto e a "1ª resposta" em Caso › Conversas. Teto: US$ 10 por dia e
   40 respostas por contato.
7. **Depois de reiniciar** o computador ou os containers: continua conectado, sem ler o QR de novo.

## Retorno

`docs/resultado-conta-claude-0.151.2.md`: versão do plugin, linha do container, os itens conferidos e o que ficou de fora.
Sem senhas, chaves, número de telefone, endereço ou código de login.
