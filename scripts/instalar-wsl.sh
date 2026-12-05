#!/usr/bin/env bash
# Instala o ADV (painel web em Docker) dentro do WSL2 (Ubuntu/Debian), modo escritório.
# Uso: dentro da pasta descompactada, rode: bash scripts/instalar-wsl.sh
# A senha fica em ~/adv-escritorio/segredos (fora da pasta do projeto). Nada de segredo entra no pacote.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE="${ADV_BASE:-$HOME/adv-escritorio}"
SEGREDOS="$BASE/segredos"
ARQ_SENHA="$SEGREDOS/adv_painel_senha"
PORTA="${ADV_PORTA:-8787}"

say() { printf '\n==> %s\n' "$*"; }
erro() { printf '\nERRO: %s\n' "$*" >&2; exit 1; }

say "Conferindo o ambiente"
grep -qi microsoft /proc/version 2>/dev/null || echo "(aviso: não parece WSL; continuo mesmo assim)"
command -v docker >/dev/null 2>&1 || erro "Docker não encontrado. Instale o Docker Engine no WSL (guia INSTALAR-WSL.md, passo 1) e rode de novo."
docker compose version >/dev/null 2>&1 || erro "Falta o plugin 'docker compose' (guia INSTALAR-WSL.md, passo 1)."
docker info >/dev/null 2>&1 || erro "O daemon do Docker não responde. Rode: sudo service docker start (ou ative o systemd no WSL)."

say "Pasta de dados do escritório: $BASE"
mkdir -p "$SEGREDOS"
chmod 700 "$BASE" "$SEGREDOS"

if [ ! -s "$ARQ_SENHA" ]; then
  say "Definir a senha da advogada (a que você digitar não aparece na tela)"
  read -rs -p "Senha (10 caracteres ou mais): " SENHA; echo
  read -rs -p "Repita a senha: " SENHA2; echo
  [ "$SENHA" = "$SENHA2" ] || erro "As senhas não conferem. Rode o instalador de novo."
  [ "${#SENHA}" -ge 10 ] || erro "A senha precisa ter 10 caracteres ou mais."
  printf '%s' "$SENHA" > "$ARQ_SENHA"
  chmod 600 "$ARQ_SENHA"
  unset SENHA SENHA2
  echo "Senha gravada em $ARQ_SENHA"
else
  echo "Senha já existe em $ARQ_SENHA (mantida)."
fi

say "Gravando a configuração (.env, sem segredos)"
umask 077
ARQ_ENV="$RAIZ/.env"
# Só estas variáveis são geridas pelo instalador; o resto do .env existente é preservado.
GERIDAS='^(ADV_MODO|ADV_PORTA|ADV_PORTA_LIA|ADV_ADMIN_LOGIN|ADV_ADMIN_NOME|ADV_ADMIN_SENHA_ARQUIVO)='
if [ -f "$ARQ_ENV" ]; then
  BACKUP="$ARQ_ENV.bak-$(date +%Y%m%d-%H%M%S)"
  cp -p "$ARQ_ENV" "$BACKUP"
  echo "Configuração anterior guardada em $BACKUP"
  grep -Ev "$GERIDAS" "$ARQ_ENV" > "$ARQ_ENV.tmp" || true
else
  : > "$ARQ_ENV.tmp"
fi
cat >> "$ARQ_ENV.tmp" <<ENV
# Gerado por scripts/instalar-wsl.sh. A senha fica no arquivo indicado abaixo, fora desta pasta.
ADV_MODO=escritorio
ADV_PORTA=$PORTA
ADV_PORTA_LIA=8788
ADV_ADMIN_LOGIN=advogada
ADV_ADMIN_NOME="Advogada responsável"
ADV_ADMIN_SENHA_ARQUIVO=$ARQ_SENHA
ENV
mv "$ARQ_ENV.tmp" "$ARQ_ENV"
chmod 600 "$ARQ_ENV"

say "Construindo e subindo o painel (a primeira vez demora alguns minutos)"
cd "$RAIZ"
docker compose up -d --build adv

say "Aguardando o painel ficar pronto"
for _ in $(seq 1 30); do
  if [ "$(docker inspect -f '{{.State.Health.Status}}' adv-painel 2>/dev/null)" = "healthy" ]; then
    break
  fi
  sleep 2
done
docker inspect -f '{{.State.Health.Status}}' adv-painel 2>/dev/null | grep -q healthy || erro "O painel não ficou pronto. Veja: docker compose logs adv"

say "Pronto"
echo "Abra no navegador do Windows: http://localhost:$PORTA"
echo "Usuário: advogada   Senha: a que você definiu."
echo "Para parar: (cd $RAIZ && docker compose stop)   Para voltar: (cd $RAIZ && docker compose start)"
