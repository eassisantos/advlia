# Pendências da conta `claude` (07/12/2026)

Preparado pela conta `claude1`. São quatro blocos, nesta ordem. Nenhum comando aqui mostra valor de senha ou de chave.
Pacotes em `/mnt/dados/projetos/adv-docker/entrega/` (branch `0.146.0-auditoria-baixa`, commit `b7ad100`).

## A. Atualizar o plugin na conta `claude` para 0.146.0

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.146.0.zip.sha256                       # adv-0.146.0.zip: OK
unzip -Z1 adv-0.146.0.zip | grep -cx '\.env'              # 0 (o pacote não leva segredo)
[ -d ~/plugins/adv ] && mv ~/plugins/adv ~/plugins/adv-anterior-2026-12-07   # guarda a versão de hoje
mkdir -p ~/plugins/adv && unzip -q adv-0.146.0.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude
node ~/plugins/adv/ferramentas/adv.mjs ajuda | head -1   # mostra 0.146.0
```

Se a conta usa o plugin de outra pasta, troque `~/plugins/adv` pela pasta de hoje (`claude plugin list` mostra).

## B. Trocar o container do painel (0.140.0 → 0.146.0)

O roteiro completo, com o porquê de cada passo, está em `docs/troca-do-container-0.146.0.md`. Em resumo:

```bash
# 1. backup do volume de dados (pode ter casos reais)
docker run --rm --user 0 --entrypoint tar \
  -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.146.0 czf /saida/adv-docker-dados-2026-12-07-antes-0.146.0.tgz -C /dados .
ls -la /mnt/dados/backups/_sensivel/adv-docker-dados-2026-12-07-antes-0.146.0.tgz

# 2. guardar a configuração e parar o antigo, sem apagar
docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env
chmod 600 /tmp/adv-painel.env
docker stop adv-painel
docker rename adv-painel adv-painel-0.140.0

# 3. subir o novo com a mesma configuração
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups \
  adv-painel:0.146.0
rm /tmp/adv-painel.env

# 4. conferir
docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy) em até 1 min
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker exec adv-painel node -e "console.log(require('/app/package.json').version)"   # 0.146.0
```

Voltar, se algo der errado:

```bash
docker stop adv-painel && docker rm adv-painel
docker rename adv-painel-0.140.0 adv-painel && docker start adv-painel
```

Se a imagem `adv-painel:0.146.0` não existir mais (`docker images adv-painel`), monte de novo a partir do pacote:

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.146.0.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.146.0 "$D" && rm -rf "$D"
```

## C. O `.env` que vazou para os pacotes da 0.145.0 e da primeira 0.146.0

Os zips com o `.env` foram gerados hoje, às 19h23 e 19h24 (0.145.0), e logo depois (0.146.0), e já foram apagados de
`entrega/`. Primeiro veja se alguma cópia saiu de lá:

```bash
find /home/mrson /mnt/dados -xdev \( -name 'adv-0.145.0*.zip' -o -name 'adv-0.146.0*.zip' \) -newermt '2026-12-07 19:00' \
  -not -path '*/entrega/*' 2>/dev/null
for z in $(find /home/mrson /mnt/dados -xdev -name 'adv-0.14[56].0*.zip' 2>/dev/null); do
  unzip -Z1 "$z" 2>/dev/null | grep -qx '\.env' && echo "COM .env: $z"; done
```

- Nada encontrado e nenhum zip enviado a ninguém (e-mail, Drive, WhatsApp): não há o que trocar.
- Achou ou enviou: apague as cópias e troque o que o `.env` tem. Os nomes (sem os valores):

```bash
grep -vE '^\s*(#|$)' /mnt/dados/projetos/adv-docker/.env | cut -d= -f1
```

  Para cada nome que for senha ou chave (por exemplo `ADV_ADMIN_SENHA`, `EVOLUTION_API_KEY`, `EVOLUTION_DB_PASS`,
  `EVOLUTION_WEBHOOK_TOKEN`), gere um valor novo, troque no `.env` e no serviço que o usa, e reinicie o container.
  Valor novo: `openssl rand -base64 32`.

## D. Testes que só a conta `claude` faz

1. **A regra que impede a Lia de gravar.** Prova direta no CLI de verdade, com a mesma regra que a Lia recebe
   (`Bash(*--gravar*)` em `--disallowedTools`; `painel-web/servidor/lia.mjs`). Escritório fictício:

```bash
P=~/plugins/adv; T=$(mktemp -d); cd "$T"
# deve ser BLOQUEADO (a resposta diz que não pôde rodar; permission_denials lista o comando)
claude -p "Rode exatamente: node $P/ferramentas/adv.mjs caso resumo caso-ficticio --gravar" \
  --permission-mode dontAsk --output-format json \
  --allowedTools "Bash(node $P/ferramentas/adv.mjs caso resumo *)" --disallowedTools "Bash(*--gravar*)" \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s);console.log('negados:',JSON.stringify(r.permission_denials||[]));console.log(r.result)})"
# controle: sem --gravar deve RODAR (o adv responde que o caso não existe, e tudo bem)
claude -p "Rode exatamente: node $P/ferramentas/adv.mjs caso resumo caso-ficticio" \
  --permission-mode dontAsk --output-format json \
  --allowedTools "Bash(node $P/ferramentas/adv.mjs caso resumo *)" --disallowedTools "Bash(*--gravar*)" \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s);console.log('negados:',JSON.stringify(r.permission_denials||[]));console.log(r.result)})"
cd - && rm -rf "$T"
```

   Esperado: no primeiro, `negados` com o comando e nenhum arquivo gravado; no segundo, `negados: []`.
   Se o primeiro rodar, **pare**: a Lia poderia gravar, e isso volta para a `claude1` antes de qualquer outro teste.

2. **O roteiro da Lia** em `docs/teste-lia-conta-claude.md`, do passo 1 ao 13, com o plugin da parte A (porta 8799,
   escritório de demonstração). Inclui a confirmação em duas abas (10a), a injeção por anotação (14a), o ditado pelo
   whisper (passo 9, só se a máquina tiver) e o Online agora.

## O que devolver para a `claude1`

Sem dado de cliente:
- A: a versão que o `adv ajuda` mostrou;
- B: as três saídas do passo 4 e se precisou voltar;
- C: "nenhuma cópia" ou quais nomes foram trocados (sem os valores);
- D1: as duas linhas `negados:`;
- D2: o que o passo 12 do roteiro pede.
