#!/usr/bin/env sh
set -eu

if [ "$#" -gt 0 ]; then
  exec "$@"
fi

PORTA="${ADV_PORTA:-8787}"
PORTA_LIA="${ADV_PORTA_LIA:-8788}"
MODO="${ADV_MODO:-demo}"
ESC="${ADV_ESCRITORIO:-/dados/escritorio}"

HTTPS_FLAG=""
if [ "${ADV_HTTPS:-0}" = "1" ]; then
  HTTPS_FLAG="--https"
fi

if [ "$MODO" = "demo" ]; then
  # shellcheck disable=SC2086
  exec node /app/painel-web/servidor.mjs --demo --rede --porta "$PORTA" $HTTPS_FLAG
fi

if [ "$MODO" = "escritorio" ]; then
  mkdir -p "$ESC/casos"

  if [ ! -f "${ADV_CONFIG:-/dados/config.json}" ]; then
    node /app/ferramentas/adv.mjs config --escritorio "$ESC" >/dev/null
  fi
  if [ -n "${ADV_BACKUP:-}" ]; then
    node /app/ferramentas/adv.mjs config --backup "$ADV_BACKUP" >/dev/null || true
  fi

  # Chaves de API: arquivo de segredo /run/secrets/adv_chaves (NOME=valor por linha). Só nomes da lista abaixo;
  # o valor entra no ambiente deste processo, nunca no docker inspect. Linhas com # e vazias são ignoradas.
  if [ -s /run/secrets/adv_chaves ]; then
    while IFS= read -r LINHA || [ -n "$LINHA" ]; do
      case "$LINHA" in ''|\#*) continue ;; esac
      NOME="${LINHA%%=*}"
      VALOR="${LINHA#*=}"
      case "$NOME" in
        ADV_DATAJUD_CHAVE|ANTHROPIC_API_KEY|FAL_KEY|PORTAL_TRANSPARENCIA_CHAVE|WHISPER_MODELO|WHATSAPP_PROVEDOR|WHATSAPP_TOKEN|WHATSAPP_PHONE_NUMBER_ID|WHATSAPP_APP_SECRET|WHATSAPP_VERIFY_TOKEN|WHATSAPP_GRAPH_VERSAO|EVOLUTION_API_URL|EVOLUTION_API_KEY|EVOLUTION_INSTANCE|EVOLUTION_WEBHOOK_TOKEN|ZAPSIGN_API_TOKEN|ZAPSIGN_WEBHOOK_SEGREDO|ZAPSIGN_AMBIENTE|GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET|GOOGLE_REFRESH_TOKEN|GOOGLE_AGENDA_ID)
          export "$NOME=$VALOR" ;;
        *) echo "Aviso: chave desconhecida ignorada no arquivo de segredo: $NOME" >&2 ;;
      esac
    done < /run/secrets/adv_chaves
  fi

  # Gera adv.env (permissão 600) se ainda não existir e sincroniza variáveis preenchidas no ambiente Docker.
  CHAVES_ARQ="$ESC/chaves/adv.env"
  if [ ! -f "$CHAVES_ARQ" ]; then
    node /app/ferramentas/adv.mjs chaves --gerar --escritorio "$ESC" >/dev/null || true
  fi
  for VAR in \
    ADV_DATAJUD_CHAVE \
    WHATSAPP_PROVEDOR \
    WHATSAPP_TOKEN WHATSAPP_PHONE_NUMBER_ID WHATSAPP_APP_SECRET WHATSAPP_VERIFY_TOKEN WHATSAPP_GRAPH_VERSAO \
    EVOLUTION_API_URL EVOLUTION_API_KEY EVOLUTION_INSTANCE EVOLUTION_WEBHOOK_TOKEN \
    ANTHROPIC_API_KEY \
    ZAPSIGN_API_TOKEN ZAPSIGN_WEBHOOK_SEGREDO ZAPSIGN_AMBIENTE \
    GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET GOOGLE_REFRESH_TOKEN GOOGLE_AGENDA_ID \
    FAL_KEY PORTAL_TRANSPARENCIA_CHAVE WHISPER_MODELO
  do
    VAL="$(printenv "$VAR" 2>/dev/null || true)"
    if [ -n "$VAL" ]; then
      printf '%s\n' "$VAL" | node /app/ferramentas/adv.mjs chaves --definir "$VAR" --escritorio "$ESC" >/dev/null || true
    fi
  done

  # Senha do administrador inicial: arquivo de segredo (/run/secrets/adv_admin_senha) tem prioridade sobre a variável.
  # Só pelo arquivo de segredo: a variável ADV_ADMIN_SENHA não é mais repassada ao container.
  SENHA_ADMIN=""
  if [ -s /run/secrets/adv_admin_senha ]; then
    SENHA_ADMIN="$(cat /run/secrets/adv_admin_senha)"
  fi

  USUARIOS="$(node /app/painel-web/servidor.mjs usuario listar --escritorio "$ESC" 2>/dev/null || true)"
  if [ -z "$USUARIOS" ]; then
    if [ -n "$SENHA_ADMIN" ]; then
      printf '%s\n' "$SENHA_ADMIN" | node /app/painel-web/servidor.mjs usuario novo \
        "${ADV_ADMIN_LOGIN:-advogada}" \
        --escritorio "$ESC" \
        --nome "${ADV_ADMIN_NOME:-Advogada Responsavel}" \
        --papel advogada
    else
      echo "Erro: nenhum usuário em $ESC. Defina ADV_ADMIN_SENHA_ARQUIVO (arquivo com a senha) ou crie com:" >&2
      echo "  docker compose run --rm adv node /app/painel-web/servidor.mjs usuario novo advogada --escritorio $ESC --nome \"Advogada\" --papel advogada" >&2
      exit 1
    fi
  fi

  if [ "${WHATSAPP_PROVEDOR:-}" = "evolution" ]; then
    if [ -z "${EVOLUTION_API_KEY:-}" ] || [ "${EVOLUTION_API_KEY:-}" = "troque-esta-chave-evolution" ]; then
      echo "Erro: defina EVOLUTION_API_KEY no .env (nao use o valor de exemplo)." >&2
      exit 1
    fi
    # Sem token no caminho do webhook, a Lia recusa todas as mensagens da Evolution (fail-closed). Avisa antes.
    if [ -z "${EVOLUTION_WEBHOOK_TOKEN:-}" ]; then
      echo "Erro: defina EVOLUTION_WEBHOOK_TOKEN no .env (ex.: openssl rand -hex 24). Sem ele, o webhook da Evolution fica recusado." >&2
      exit 1
    fi
  fi

  EXECUTOR_FLAG="--sem-executor"
  if [ "${ADV_EXECUTOR:-0}" = "1" ]; then
    EXECUTOR_FLAG=""
  fi

  # Em container o PID costuma repetir (ex.: PID 1); limpa estado órfão antes de iniciar o supervisor.
  rm -f "$ESC/.painel-web/servidor.json"

  if [ "${ADV_AGENDADOR:-1}" != "1" ]; then
    # shellcheck disable=SC2086
    exec node /app/ferramentas/adv.mjs servidor \
      --escritorio "$ESC" \
      --porta "$PORTA" \
      --porta-lia "$PORTA_LIA" \
      --rede \
      $HTTPS_FLAG \
      $EXECUTOR_FLAG
  fi

  # Agendador automático em background (vigia DJEN/DataJud/prazos, lembretes WhatsApp e backup)
  node /app/docker/agendador.mjs &
  AGENDADOR_PID="$!"

  # shellcheck disable=SC2086
  node /app/ferramentas/adv.mjs servidor \
    --escritorio "$ESC" \
    --porta "$PORTA" \
    --porta-lia "$PORTA_LIA" \
    --rede \
    $HTTPS_FLAG \
    $EXECUTOR_FLAG &
  SRV_PID="$!"

  parar_gracioso() {
    kill -TERM "$SRV_PID" "$AGENDADOR_PID" 2>/dev/null || true
    wait "$SRV_PID" 2>/dev/null || true
    wait "$AGENDADOR_PID" 2>/dev/null || true
    exit 0
  }
  trap 'parar_gracioso' INT TERM
  trap 'kill -TERM "$AGENDADOR_PID" 2>/dev/null || true' EXIT

  wait "$SRV_PID"
  STATUS="$?"
  kill -TERM "$AGENDADOR_PID" 2>/dev/null || true
  wait "$AGENDADOR_PID" 2>/dev/null || true
  exit "$STATUS"
fi

echo "ADV_MODO inválido: '$MODO' (use 'demo' ou 'escritorio')." >&2
exit 1
