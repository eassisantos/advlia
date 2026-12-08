# Conta `claude`: atualizar para 0.151.5 (08/12/2026)

Preparado pela `claude1`, depois do retorno da 0.151.4. **Substitui o roteiro da 0.151.4.**
Branch `0.151.5-sino`, commit `220335f`.
SHA-256 do `adv-0.151.5.zip`: `7aa27a8ccfba690a9467a12581d918647f2845c6d996af32f77bb3a88abeae2e`.

**O que muda:** só o ícone do sino no topo: sempre o sino simples; o aviso novo segue marcado pelo número vermelho.
Dados, chaves e o WhatsApp ficam como estão.

## 1. Plugin nas duas contas

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.151.5.zip.sha256                       # OK
unzip -Z1 adv-0.151.5.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-antes-0.151.5
mkdir -p ~/plugins/adv && unzip -q adv-0.151.5.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.151.5
```

## 2. Container

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.151.5.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.151.5 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.151.5 czf /saida/adv-docker-dados-2026-12-08-antes-0.151.5.tgz -C /dados .

(umask 077; docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO|EMA_DIR)=' > /tmp/adv-painel.env)

docker stop adv-painel && docker rename adv-painel adv-painel-antes-0.151.5
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env -e ADV_EMA_DIR=/ema \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups -v adv-docker_adv_claude:/claude \
  -v /mnt/dados/projetos/plugin-claude/ema:/ema:ro \
  adv-painel:0.151.5
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
```

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-antes-0.151.5 adv-painel && docker start adv-painel`.

## 3. Conferir no container (não gasta com IA)

A troca do container encerra a sessão: **o login é do dono**. Entre e confira de uma vez (de 1 a 6 estão
pendentes desde as versões anteriores):

1. **`#/lia`:** abrir o endereço direto e fechar a Lia: aparece o Hoje.
2. **Caso › Equipe › Histórico** de uma conversa, e **Ver andamento** de um pedido: sem `**` nem crases soltas.
3. **Gestão › Uso de IA:** os valores em US$ inteiros dentro do cartão.
4. **Aba do navegador:** quadrado azul com "ADV" (se não aparecer, recarregue com Ctrl+F5).
5. **Celular ou janela estreita, Hoje:** o botão diz "Ver mais N" (só aparece com mais de 5 itens em "Faça agora").
6. **Hoje, no fim da tela:** a Ajuda na largura toda, abaixo das duas colunas.
7. **Sino no topo:** o sino simples, com o número vermelho quando há aviso.

## 4. Ligar o WhatsApp pela Evolution (só com o dono decidido)

Antes, o dono precisa decidir: a Evolution **não é oficial** (o WhatsApp pode bloquear o número) e não serve para anúncio
de clique para o WhatsApp. Se for a Meta, pule esta seção. Precisa da `ANTHROPIC_API_KEY` e do celular do número.

O painel de hoje foi criado com `docker run`; o script exige o Compose. Isto **troca o container do painel**: os dados
ficam nos mesmos volumes, e a cópia do passo 2 da seção 2 já foi feita. Peça a confirmação do dono antes.

```bash
cd /mnt/dados/projetos/adv-docker          # a pasta, na branch acima: dela vem o prefixo adv-docker dos volumes
git status -sb | head -1                   # ## 0.151.5-sino
docker tag adv-painel:0.151.5 adv-painel:latest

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

`docs/resultado-conta-claude-0.151.5.md`: versão do plugin, linha do container, os itens conferidos e o que ficou de fora.
Sem senhas, chaves, número de telefone, endereço ou código de login.
