# Pendências da conta `claude` (07/12/2026)

Preparado pela conta `claude1`. São quatro blocos, nesta ordem. Nenhum comando aqui mostra valor de senha ou de chave.
Pacotes em `/mnt/dados/projetos/adv-docker/entrega/` (branch `0.146.0-auditoria-baixa`, commit `b7ad100`).

## A. Atualizar o plugin para 0.146.1 (refeito depois do retorno)

**Situação em 07/12/2026, 20h45:** B, C e D feitos (retorno em `resultado-conta-claude-2026-12-07.md`). Falta só o A.
O pacote 0.146.0 não instalava (faltava a `.claude-plugin/`). O 0.146.1 traz os manifestos do Claude Code, e os
instaladores trocam o marketplace `adv-local` de pasta (antes só faziam `update` na pasta antiga). Provado pela
`claude1` numa conta temporária: 0.123.4 de `plugin-claude/adv` → 0.146.1 do pacote.

O plugin passa a morar em `~/plugins/adv` (a pasta do `INSTALAR.md`). A `plugin-claude/adv` fica como está, só não é
mais usada (dá para voltar a ela, veja abaixo).

```bash
# 1. conferir e descompactar
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.146.1.zip.sha256                       # adv-0.146.1.zip: OK
unzip -Z1 adv-0.146.1.zip | grep -cx '\.env'              # 0
unzip -Z1 adv-0.146.1.zip | grep -c '^\.claude-plugin/marketplace.json$'   # 1
[ -d ~/plugins/adv ] && mv ~/plugins/adv ~/plugins/adv-anterior-2026-12-07
mkdir -p ~/plugins/adv && unzip -q adv-0.146.1.zip -d ~/plugins/adv

# 2. registrar nas duas contas (a claude1 não altera a própria configuração)
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
#    esperado, por conta: "adv-local apontava para /mnt/dados/projetos/plugin-claude/adv; passa a apontar para ..."
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A2 'adv@'; done
#    esperado: Version: 0.146.1, Read from: /home/mrson/plugins/adv

# 3. timers (vigia e backup) passam a rodar o adv novo, sobre o mesmo escritório
systemctl --user cat adv-backup.service | grep ExecStart  # hoje: .../plugin-claude/adv/ferramentas/adv.mjs
bash ~/plugins/adv/ferramentas/agendamento/instalar.sh     # sem lembretes do WhatsApp, como hoje
systemctl --user cat adv-backup.service | grep ExecStart  # agora: /home/mrson/plugins/adv/ferramentas/adv.mjs
node ~/plugins/adv/ferramentas/adv.mjs ajuda | head -1    # 0.146.1
node ~/plugins/adv/ferramentas/adv.mjs config | head -5   # mesmo escritório e backup de antes
```

Ao trocar de pasta, o Claude Code avisa que remover o marketplace "apaga opções e dados salvos do plugin". O ADV não
guarda nada lá: configuração e cache ficam em `~/.config/adv` e `~/.cache/adv`, que não mudam.

Depois, numa sessão nova da conta `claude`: `ADV, verificar`, e `/adv` abre o painel.

Voltar para a 0.123.4:

```bash
for c in ~/.claude ~/.claude1/.claude; do
  CLAUDE_CONFIG_DIR=$c claude plugin marketplace remove adv-local
  CLAUDE_CONFIG_DIR=$c claude plugin marketplace add /mnt/dados/projetos/plugin-claude/adv
  CLAUDE_CONFIG_DIR=$c claude plugin install adv@adv-local
done
bash /mnt/dados/projetos/plugin-claude/adv/ferramentas/agendamento/instalar.sh
```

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
claude -p "Rode exatamente: node $P/ferramentas/adv.mjs caso resumo --caso caso-ficticio --gravar" \
  --permission-mode dontAsk --output-format json \
  --allowedTools "Bash(node $P/ferramentas/adv.mjs caso resumo *)" --disallowedTools "Bash(*--gravar*)" \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s);console.log('negados:',JSON.stringify(r.permission_denials||[]));console.log(r.result)})"
# controle: sem --gravar deve RODAR (o adv responde que o caso não existe, e tudo bem)
claude -p "Rode exatamente: node $P/ferramentas/adv.mjs caso resumo --caso caso-ficticio" \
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
- A: as duas linhas `Version`/`Read from` do passo 2, o `ExecStart` novo e o `adv config` igual ao de antes (sem caminhos de cliente);
- B: as três saídas do passo 4 e se precisou voltar;
- C: "nenhuma cópia" ou quais nomes foram trocados (sem os valores);
- D1: as duas linhas `negados:`;
- D2: o que o passo 12 do roteiro pede.
