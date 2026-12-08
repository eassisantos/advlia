# Conta `claude`: atualizar para 0.153.0 e ligar os dois WhatsApps (08/12/2026)

Preparado pela `claude1`. **Substitui o roteiro da 0.152.0** (o que ficou pendente dele está aqui).
Branch `0.153.0-ux`, commit do código `1faf012`.
SHA-256 do `adv-0.153.0.zip`: `0e0c4c928b4373ef4801ae20baa21352826d7183cce4228a40f43d7c9892474d`.

**O que muda:** prazo sempre com a data, número do processo na ficha, telas em linguagem de escritório e a vista Semana
corrigida. Agendar o mesmo tipo no mesmo dia em outra hora não apaga mais o compromisso anterior.

**Decisão do dono (08/12/2026):** WhatsApp pela API oficial da Meta **e** pela não oficial (Evolution).

| Canal | Provedor | Função | Número |
|---|---|---|---|
| `marketing` | Meta (Cloud API) | anúncios de clique para o WhatsApp | o dono informa |
| `atendimento` | Evolution (QR Code) | dia a dia (é o canal padrão) | o dono informa, **outro** número |

A mesma assistente atende os dois; a resposta sai pelo número em que a pessoa escreveu. Nada passa a pessoa de um número
para o outro sozinho.

## 0. Antes de tudo: o disco

Em 08/12, por volta das 17:30, `/mnt/dados` deu erro de leitura e voltou depois de reiniciar. É o disco do projeto e dos
backups.

```bash
sudo smartctl -a /dev/sda | grep -iE 'health|result|reallocat|pending|uncorrect|crc|wear|life|error'
```

Com resultado ruim: **pare**, copie `/mnt/dados/backups` para outro disco e avise o dono. Não ligue o WhatsApp de produção
neste computador antes disso.

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.153.0.zip.sha256                       # SUCESSO
unzip -Z1 adv-0.153.0.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-antes-0.153.0
mkdir -p ~/plugins/adv && unzip -q adv-0.153.0.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.153.0
```

## 2. Container

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.153.0.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.153.0 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.153.0 czf /saida/adv-docker-dados-2026-12-08-antes-0.153.0.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO|EMA_DIR)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-antes-0.153.0
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env -e ADV_EMA_DIR=/ema \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  -v /mnt/dados/projetos/plugin-claude/ema:/ema:ro \
  adv-painel:0.153.0
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
```

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-antes-0.153.0 adv-painel && docker start adv-painel`.

## 3. Conferir o painel (não gasta com IA)

**O login é do dono.** Recarregue com Ctrl+F5 e confira, no computador e no celular:

1. **Hoje e Casos:** todo prazo com a data; o estimado escrito "(estimado)".
2. **Ficha de um caso com processo:** o número com o botão de copiar; "Próxima ação e prazo" uma vez só.
3. **Prazos › Semana:** os prazos legíveis na faixa "dia inteiro"; dois compromissos no mesmo horário lado a lado.
4. **Aprovações:** o documento aparece pelo nome ("Estratégia"), não pelo arquivo.
5. **Da 0.152.0, ainda sem conferência:** recolher a lista de Conversas vira faixa de avatares; Ajustes e Gestão na
   largura toda; Documentos › Contratos acende a linha inteira; `#/lia` aberto e fechado mostra o Hoje; Caso › Equipe ›
   Histórico sem `**` soltos; valores de Uso de IA dentro do cartão.

## 4. Antes do WhatsApp: o que o dono precisa ter

| Para | O quê |
|---|---|
| os dois | `ANTHROPIC_API_KEY`; dados do escritório em **Ajustes › Atendimento** |
| Meta | app em developers.facebook.com com o produto WhatsApp; número na **WhatsApp Business Platform** (não pode estar no app do celular); usuário do sistema com token permanente (`whatsapp_business_messaging` e `whatsapp_business_management`); forma de pagamento; conta do Tailscale |
| Evolution | o celular do segundo número |

A Evolution **não é oficial**: o WhatsApp pode bloquear o número. O dono já escolheu usar; não ponha nela o número
principal sem ele saber disso.

Peça a confirmação do dono antes das seções 5 a 7: trocam o container do painel e abrem um endereço público.

## 5. Evolution (canal `atendimento`)

O painel foi criado com `docker run`; o script exige o Compose. Os dados ficam nos mesmos volumes.

```bash
cd /mnt/dados/projetos/adv-docker          # dela vem o prefixo adv-docker dos volumes
git status -sb | head -1                   # ## 0.153.0-ux
docker tag adv-painel:0.153.0 adv-painel:latest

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

Se o script pedir, ponha `ANTHROPIC_API_KEY=` em `~/adv-escritorio/segredos/adv_chaves` (pelo editor) e rode de novo, até
"Lia no ar". Não leia o QR ainda: primeiro os canais (seção 7).

Voltar: `docker compose --profile evolution down` (**sem** `-v`), `docker rename adv-painel-antes-compose adv-painel` e
`docker start adv-painel`.

## 6. Meta (canal `marketing`): chaves e endereço público

**Chaves:** acrescente em `~/adv-escritorio/segredos/adv_chaves`, pelo editor: `WHATSAPP_TOKEN=`, `WHATSAPP_APP_SECRET=` e
`WHATSAPP_VERIFY_TOKEN=` (um texto longo inventado). Não precisa de `WHATSAPP_PHONE_NUMBER_ID`: vai no canal.
Deixe `WHATSAPP_PROVEDOR=evolution` como está: com os canais, o provedor de cada número vem da configuração.

**Endereço:** só `/webhook` vai para a internet. **Não use `--profile https`** (o Caddy publica o painel junto).

```bash
tailscale funnel status          # e: tailscale serve status
```

O Funnel abre a porta 443 inteira. Se já houver **qualquer** coisa servida nela (o painel, por exemplo), **pare** e mostre
ao dono. Sem nada:

```bash
sudo tailscale funnel --bg --set-path=/webhook http://127.0.0.1:8788/webhook   # o destino repete /webhook
tailscale funnel status
```

## 7. Os dois canais

Dentro de `/mnt/dados/projetos/adv-docker`, trocando o que está entre `< >`. Cadastre **os dois** antes de reiniciar: com
canais na configuração, número fora da lista é ignorado.

```bash
adv() { docker compose exec -T adv node /app/ferramentas/adv.mjs "$@" --escritorio /dados/escritorio; }

adv whatsapp canal --id atendimento --provedor evolution --funcao atendimento \
  --instancia adv-escritorio --numero "<+55 …>" --nome "Atendimento"
adv whatsapp canal --id marketing --provedor meta --funcao marketing \
  --phone-number-id <id do número, no Gerenciador do WhatsApp> --numero "<+55 …>" --nome "Anúncios"
adv whatsapp canais

docker compose --profile evolution up -d --force-recreate --no-deps adv
```

Depois:

1. **Prova do endereço**, antes de ir à Meta:
   ```bash
   read -rsp 'token de verificação: ' T; echo
   curl -s "https://<computador>.<tailnet>.ts.net/webhook?hub.mode=subscribe&hub.verify_token=$T&hub.challenge=123"; echo   # 123
   curl -s -i "https://<computador>.<tailnet>.ts.net/" | head -1     # NÃO pode ser o painel
   unset T
   ```
2. **Meta:** WhatsApp › Configuração › Webhook com esse endereço e o mesmo token; assine **messages**.
3. **Modelos:** envie para aprovação os três JSON de `whatsapp/modelos-meta/` (categoria Utilidade).
4. **QR:** painel em `http://127.0.0.1:8790`, **Ajustes › Integrações**, cartão "Atendimento" › Conectar QR Code.

Tirar da internet: `sudo tailscale funnel --set-path=/webhook off`.

## 8. Conferir (a `claude1` só testou com o simulador; gasta com IA)

1. **Integrações:** um cartão por número, o da Evolution conectado.
2. **Mensagem de outro celular para cada número:** a assistente responde pelo mesmo número e a conversa aparece no painel.
   Duas seguidas, a segunda lembrando a primeira, sem erro 400.
3. **A mesma pessoa nos dois números:** um contato só.
4. **Gestão:** a linha do gasto e a "1ª resposta". Teto: US$ 10 por dia e 40 respostas por contato.
5. **Depois de reiniciar** o computador: continua conectado, sem ler o QR de novo, e `tailscale funnel status` igual.

## Retorno

`docs/resultado-conta-claude-0.153.0.md`: o resultado do disco (só bom ou ruim), a versão, a linha do container, os itens
conferidos e o que ficou de fora. Sem senhas, chaves, números de telefone, ids, endereço ou código de login.
