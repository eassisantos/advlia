#!/usr/bin/env bash
# Liga o WhatsApp pela Evolution API (QR Code) no Docker: gera as senhas que faltam, grava no .env (o Compose lê) e no
# arquivo das chaves (o painel e a Lia leem), sobe os containers e diz o que falta. Ler o QR Code é sempre da pessoa.
# Uso: bash scripts/conectar-whatsapp.sh [--seco]
# Nunca mostra o valor de uma chave e nunca troca um valor já preenchido. Não reconstrói a imagem do ADV.
set -euo pipefail
umask 077

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE="${ADV_BASE:-$HOME/adv-escritorio}"
ARQ_ENV="$RAIZ/.env"
TENTATIVAS="${ADV_TENTATIVAS:-60}"   # de 2 em 2 s

say() { printf '\n==> %s\n' "$*"; }
erro() { printf '\nERRO: %s\n' "$*" >&2; exit 1; }

SECO=0
case "${1:-}" in
  '') ;;
  --seco) SECO=1 ;;
  -h|--ajuda|--help) sed -n '2,5p' "${BASH_SOURCE[0]}" | sed 's/^# //'; exit 0 ;;
  *) erro "Opção desconhecida: $1 (use --seco ou nada)." ;;
esac

# Variável exportada no terminal passaria na frente do .env no Compose.
unset ADV_MODO ADV_CHAVES_ARQUIVO WHATSAPP_PROVEDOR EVOLUTION_API_URL EVOLUTION_API_KEY EVOLUTION_INSTANCE \
  EVOLUTION_WEBHOOK_TOKEN EVOLUTION_DB_PASS

# Valor de NOME no arquivo (a última linha vale, como no Compose e no entrypoint). Exemplo não conta como preenchido.
ler() {
  local v=''
  [ -f "$2" ] || return 0
  v="$(sed -n "s/^$1=//p" "$2" | tail -n 1 | tr -d '\r')"
  case "$v" in \"*\") v="${v#\"}"; v="${v%\"}" ;; \'*\') v="${v#\'}"; v="${v%\'}" ;; esac
  case "$v" in defina-*|gere-*|troque-*|evolution_local_pass) v='' ;; esac
  printf '%s' "$v"
}
sortear() { od -An -N24 -tx1 /dev/urandom | tr -d ' \n'; }
compor() { docker compose --profile evolution "$@"; }
cd "$RAIZ"

say "Conferindo o ambiente"
command -v docker >/dev/null 2>&1 || erro "Docker não encontrado."
docker compose version >/dev/null 2>&1 || erro "Falta o plugin 'docker compose'."
docker info >/dev/null 2>&1 || erro "O Docker não responde."
[ -f "$ARQ_ENV" ] || erro "Não há .env. Instale o escritório primeiro (DOCKER.md, \"Uso com escritório real + APIs\")."
[ "$(ler ADV_MODO "$ARQ_ENV")" = "escritorio" ] || erro "O .env precisa de ADV_MODO=escritorio (DOCKER.md, \"Uso com escritório real + APIs\")."

# Um painel criado fora deste projeto do Compose (docker run, ou outra pasta) teria outros volumes: parar antes.
CONFIG="$(compor config)" || erro "O Compose não leu a configuração (mensagem acima)."
PROJETO="$(printf '%s\n' "$CONFIG" | sed -n 's/^name: *//p' | head -n 1)"
PAINEL="$(printf '%s\n' "$CONFIG" | awk '/^  adv:$/{f=1;next} f&&/^  [^ ]/{exit} f&&/^    container_name:/{print $2;exit}')"
PAINEL="${PAINEL:-adv-painel}"
if dono="$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$PAINEL" 2>/dev/null)" && [ "$dono" != "$PROJETO" ]; then
  erro "Já existe o container $PAINEL, que não é do projeto \"$PROJETO\" do Compose (foi criado com docker run ou em outra pasta).
Nada foi gravado. Passe o painel para o Compose antes (DOCKER.md, \"Painel criado com docker run\")."
fi

CHAVES="$(ler ADV_CHAVES_ARQUIVO "$ARQ_ENV")"
CHAVES_NOVO_NO_ENV=0
if [ -z "$CHAVES" ]; then CHAVES="$BASE/segredos/adv_chaves"; CHAVES_NOVO_NO_ENV=1; fi
case "$CHAVES" in
  '~'*) erro "ADV_CHAVES_ARQUIVO no .env começa com ~, que o Compose não abre. Escreva o caminho completo." ;;
  /*) ;;
  *) CHAVES="$RAIZ/${CHAVES#./}" ;;
esac

# Decide cada valor antes de gravar qualquer coisa: com um conflito, nenhum arquivo muda.
FALTA_ENV=()
FALTA_CHAVES=()
# par NOME PADRAO: o valor que os dois arquivos precisam ter igual.
par() {
  local nome="$1" no_env no_chaves valor
  no_env="$(ler "$nome" "$ARQ_ENV")"
  no_chaves="$(ler "$nome" "$CHAVES")"
  if [ -n "$no_env" ] && [ -n "$no_chaves" ] && [ "$no_env" != "$no_chaves" ]; then
    erro "$nome tem um valor no .env e outro no arquivo das chaves. Deixe os dois iguais e rode de novo."
  fi
  valor="${no_env:-$no_chaves}"
  [ -n "$valor" ] || valor="$2"
  [ -n "$no_env" ] || FALTA_ENV+=("$nome=$valor")
  [ -n "$no_chaves" ] || FALTA_CHAVES+=("$nome=$valor")
}

for arq in "$ARQ_ENV" "$CHAVES"; do
  p="$(ler WHATSAPP_PROVEDOR "$arq")"
  [ -z "$p" ] || [ "$p" = "evolution" ] || erro "WHATSAPP_PROVEDOR=$p já está definido em $arq. Este script é só da Evolution: troque à mão se for mudar."
done

par WHATSAPP_PROVEDOR evolution
par EVOLUTION_API_URL http://evolution:8080
par EVOLUTION_INSTANCE adv-escritorio
par EVOLUTION_API_KEY "$(sortear)"
par EVOLUTION_WEBHOOK_TOKEN "$(sortear)"

if [ -z "$(ler EVOLUTION_DB_PASS "$ARQ_ENV")" ]; then
  if [ -n "$PROJETO" ] && docker volume ls -q | grep -qx "${PROJETO}_evolution_postgres"; then
    erro "O banco da Evolution já existe (volume ${PROJETO}_evolution_postgres), mas EVOLUTION_DB_PASS não está no .env. Ponha lá a senha usada antes: uma nova não abre o banco."
  fi
  FALTA_ENV+=("EVOLUTION_DB_PASS=$(sortear)")
fi
[ "$CHAVES_NOVO_NO_ENV" = 0 ] || FALTA_ENV+=("ADV_CHAVES_ARQUIVO=$CHAVES")

nomes() { local x; for x in "$@"; do printf '    %s\n' "${x%%=*}"; done; }
say "O que falta gravar (só os nomes)"
echo "  .env ($ARQ_ENV):"
if [ "${#FALTA_ENV[@]}" -gt 0 ]; then nomes "${FALTA_ENV[@]}"; else echo "    nada"; fi
echo "  arquivo das chaves ($CHAVES):"
if [ "${#FALTA_CHAVES[@]}" -gt 0 ]; then nomes "${FALTA_CHAVES[@]}"; else echo "    nada"; fi

if [ "$SECO" = 1 ]; then
  say "Ensaio (--seco): nada foi gravado e nenhum container mudou."
  exit 0
fi

PASTA_CHAVES="$(dirname "$CHAVES")"
mkdir -p "$PASTA_CHAVES"
[ -f "$CHAVES" ] || : > "$CHAVES"
AGORA="$(date +%Y%m%d-%H%M%S)"
# acrescentar ARQUIVO NOME_DA_COPIA LINHAS...: copia antes (fora do projeto) e só acrescenta no fim.
acrescentar() {
  local arq="$1" copia="$2"; shift 2
  [ "$#" -gt 0 ] || return 0
  if [ -s "$arq" ]; then
    mkdir -p "$BASE/copias"
    cp "$arq" "$BASE/copias/$copia-$AGORA"
    echo "  cópia de antes: $BASE/copias/$copia-$AGORA"
    [ -z "$(tail -c 1 "$arq")" ] || printf '\n' >> "$arq"
  fi
  printf '%s\n' "$@" >> "$arq"
}
acrescentar "$ARQ_ENV" env ${FALTA_ENV[@]+"${FALTA_ENV[@]}"}
acrescentar "$CHAVES" adv_chaves ${FALTA_CHAVES[@]+"${FALTA_CHAVES[@]}"}
chmod 600 "$ARQ_ENV" "$CHAVES"

say "Subindo os containers (na primeira vez a Evolution é baixada)"
compor up -d
# O Compose não percebe mudança no conteúdo do segredo: o ADV é recriado para ler o arquivo das chaves.
compor up -d --force-recreate --no-deps adv

say "Aguardando o painel"
pronto=0
for _ in $(seq 1 "$TENTATIVAS"); do
  id="$(compor ps -q adv 2>/dev/null || true)"
  if [ -n "$id" ] && [ "$(docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null)" = "healthy" ]; then pronto=1; break; fi
  sleep 2
done
[ "$pronto" = 1 ] || erro "O painel não ficou pronto. Veja: docker compose logs adv
Se o log disser que não pode ler /run/secrets/adv_chaves: o container roda como o usuário 1000 e o arquivo das chaves precisa ser dele."

say "Aguardando a Evolution (pela rede interna, como o painel a chama)"
pronta=0
for _ in $(seq 1 "$TENTATIVAS"); do
  if compor exec -T adv node -e "fetch('http://evolution:8080/',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then pronta=1; break; fi
  sleep 2
done
[ "$pronta" = 1 ] || erro "A Evolution não respondeu. Veja: docker compose --profile evolution logs evolution"
echo "Evolution no ar."

say "Conferindo a Lia (quem responde as mensagens)"
# Lê o estado do supervisor (sem chaves): a Lia no ar, ou o motivo de estar desligada.
LER_ESTADO="const f=require('fs');(async()=>{let e;try{e=JSON.parse(f.readFileSync((process.env.ADV_ESCRITORIO||'/dados/escritorio')+'/.painel-web/servidor.json','utf8'))}catch{process.exit(2)}
const fora=(e.fora||[]).find(x=>x.nome==='lia');if(fora){console.log(fora.motivo);process.exit(3)}
const r=await fetch('http://127.0.0.1:'+(process.env.ADV_PORTA_LIA||8788)+'/saude',{signal:AbortSignal.timeout(3000)}).catch(()=>null);process.exit(r&&r.ok?0:2)})()"
lia=2; motivo=''
for _ in $(seq 1 "$TENTATIVAS"); do
  if motivo="$(compor exec -T adv node -e "$LER_ESTADO" 2>/dev/null)"; then lia=0; else lia=$?; fi
  [ "$lia" = 2 ] || break
  sleep 2
done

say "O que falta"
case "$lia" in
  0) echo "- Lia no ar." ;;
  3) echo "- A Lia está desligada: $motivo"
     case "$motivo" in
       *ANTHROPIC_API_KEY*) echo "  Ponha a linha ANTHROPIC_API_KEY=... em $CHAVES (pelo editor, não pelo terminal) e rode este script de novo." ;;
     esac ;;
  *) echo "- A Lia não respondeu. Veja: docker compose logs adv" ;;
esac
echo "- No painel: Ajustes › Integrações › Conectar QR Code; leia com o celular do escritório em WhatsApp › Dispositivos conectados."
