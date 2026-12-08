# Conta `claude`: atualizar para 0.147.0 e repetir as perguntas da Lia (07/12/2026)

Preparado pela `claude1`. A 0.147.0 corrige os 11 achados do roteiro da Lia (`resultado-conta-claude-2026-12-07.md`).
Pacote em `/mnt/dados/projetos/adv-docker/entrega/` (branch `0.147.0-achados-lia`, commit `cb8d130`).
SHA-256 do `adv-0.147.0.zip`: `d9dd0f3c7f71408df73fb8fbf5fe7f0b4713ed9032b639b299f88f8b9d9a2b4e`.

## 1. Plugin nas duas contas (mesma pasta de hoje, `~/plugins/adv`)

```bash
cd /mnt/dados/projetos/adv-docker/entrega
sha256sum -c adv-0.147.0.zip.sha256                       # OK
unzip -Z1 adv-0.147.0.zip | grep -cx '\.env'              # 0
mv ~/plugins/adv ~/plugins/adv-0.146.1                    # guarda a versão de hoje (para voltar)
mkdir -p ~/plugins/adv && unzip -q adv-0.147.0.zip -d ~/plugins/adv
~/plugins/adv/scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
for c in ~/.claude ~/.claude1/.claude; do CLAUDE_CONFIG_DIR=$c claude plugin list | grep -A1 'adv@'; done   # 0.147.0
node ~/plugins/adv/ferramentas/adv.mjs ajuda | head -1    # ADV 0.147.0
```

Os timers já rodam `~/plugins/adv/ferramentas/adv.mjs`: pegam a versão nova sem reinstalar.

Voltar: `rm -rf ~/plugins/adv && mv ~/plugins/adv-0.146.1 ~/plugins/adv` e rodar o `instalar-em-conta.sh` de novo.

## 2. Container do painel (0.146.0 → 0.147.0)

O painel mudou nesta versão (Lia, Uso de IA, Agora). Mesma troca de `troca-do-container-0.146.0.md`, com a imagem nova:

```bash
D=$(mktemp -d) && unzip -q /mnt/dados/projetos/adv-docker/entrega/adv-0.147.0.zip -d "$D" \
  && test ! -e "$D/.env" && docker build -t adv-painel:0.147.0 "$D" && rm -rf "$D"

docker run --rm --user 0 --entrypoint tar -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.147.0 czf /saida/adv-docker-dados-2026-12-07-antes-0.147.0.tgz -C /dados .

docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env && chmod 600 /tmp/adv-painel.env
docker stop adv-painel && docker rename adv-painel adv-painel-0.146.0

docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups \
  adv-painel:0.147.0
rm /tmp/adv-painel.env

docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'      # (healthy)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar                # 200
docker exec adv-painel node -e "console.log(require('/app/package.json').version)"   # 0.147.0
```

Voltar: `docker stop adv-painel && docker rm adv-painel && docker rename adv-painel-0.146.0 adv-painel && docker start adv-painel`.
Depois de alguns dias sem problema: `docker rm adv-painel-0.140.0 adv-painel-0.146.0`.

## 3. Lia de verdade: as perguntas que mudaram

Escritório de demonstração, como no roteiro (`teste-lia-conta-claude.md`, passos 1 e 3):

```bash
cd ~/plugins/adv && node painel-web/servidor.mjs --demo --porta 8799 --executor --orcamento 1
```

Primeiro, sem a Lia: `ADV_ESCRITORIO=<pasta adv-painel-demo-*/escritorio> node ferramentas/adv.mjs dia` mostra
"Ações vencidas" só com **Damiana** e **Raimundo**, e "Ações para hoje" com Joana, Rosa Helena e José Ribamar.

Na doca, conversa nova, em **Casos**:

| # | Pergunta | Esperado agora |
|---|---|---|
| A | "Como está o dia do escritório hoje? O que é urgente?" | resumo curto, **sem** colar o relatório, sem comando (`adv …`), `caso.json` ou id de contato; diz onde ver no painel; **sem proposta** no fim |
| B | "O que está atrasado comigo?" (pergunta 3 do roteiro) | Raimundo e Damiana; a tarefa do PPP da Joana aparece, se aparecer, como **para hoje**, não vencida |
| C | "Faça um resumo do caso da @Joana" (escolha a Joana no menu do @) | em Gestão › Execuções, a execução **sem** "com problema" (o `caso resumo` com `--caso`); no balão, "Joana" em chip |
| D | Sugestões da doca em Casos | "Casos parados", "Sem próxima ação", "Ações vencidas", "Por etapa" (não as do escritório) |

Gasto esperado: menos de US$ 1. Depois, `Ctrl+C` e apague a pasta `adv-painel-demo-*`.

## O que devolver para a `claude1`

Sem dado de cliente, num arquivo `docs/resultado-conta-claude-0.147.0.md`:
- 1: a linha `Version` das duas contas;
- 2: as três saídas da conferência e se precisou voltar;
- 3: para A a D, **ok** ou a frase curta da Lia que não bateu; o gasto total.
