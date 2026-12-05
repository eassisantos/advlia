#!/usr/bin/env bash
# Instala as automações do ADV como timers do systemd do usuário. Rodar NA CONTA QUE TEM OS DADOS REAIS (conta `claude`).
#   bash ferramentas/agendamento/instalar.sh                                  vigia + backup
#   bash ferramentas/agendamento/instalar.sh --whatsapp-env <arquivo.env>     + lembretes pelo WhatsApp
#   bash ferramentas/agendamento/instalar.sh --remover                        desliga e remove tudo
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../.." && pwd)"
ADV="$RAIZ/ferramentas/adv.mjs"
SERVICO="$RAIZ/whatsapp/servico"
NODE="$(command -v node)"
DEST="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
TIMERS=(adv-vigia-intimacoes.timer adv-vigia-movimentos.timer adv-vigia-prazos.timer adv-vigia-direitos.timer adv-backup.timer)
TODOS=("${TIMERS[@]}" adv-lembretes.timer)
SERVICOS=(adv-vigia@.service adv-backup.service adv-lembretes.service adv-web.service) # adv-web: só para remover (painel web saiu na 0.22.1)
if [[ "${1:-}" == "--remover" ]]; then
  systemctl --user disable --now "${TODOS[@]}" adv-web.service 2>/dev/null || true
  for f in "${TODOS[@]}" "${SERVICOS[@]}"; do rm -f "$DEST/$f"; done
  systemctl --user daemon-reload
  echo "Automações do ADV removidas."; exit 0
fi
ENV=""
if [[ "${1:-}" == "--whatsapp-env" ]]; then
  ENV="$(realpath "${2:?informe o arquivo .env do WhatsApp}")"
  [[ -r "$ENV" ]] || { echo "Não consigo ler $ENV"; exit 1; }
  for v in ADV_ESCRITORIO WHATSAPP_TOKEN WHATSAPP_PHONE_NUMBER_ID; do grep -q "^$v=" "$ENV" || { echo "Falta $v em $ENV"; exit 1; }; done
fi
"$NODE" "$ADV" config >/dev/null || { echo "adv não responde"; exit 1; }
"$NODE" "$ADV" config | grep -q "^Backup: —" && echo "Aviso: backup sem destino. Configure: adv config --backup <pasta em outro disco>"
mkdir -p "$DEST"
troca() { sed -e "s#@NODE@#$NODE#g" -e "s#@ADV@#$ADV#g" -e "s#@SERVICO@#$SERVICO#g" -e "s#@ENV@#$ENV#g" "$AQUI/$1" > "$DEST/$1"; }
troca adv-vigia@.service; troca adv-backup.service
for t in "${TIMERS[@]}"; do cp "$AQUI/$t" "$DEST/$t"; done
LIGAR=("${TIMERS[@]}")
if [[ -n "$ENV" ]]; then troca adv-lembretes.service; cp "$AQUI/adv-lembretes.timer" "$DEST/"; LIGAR+=(adv-lembretes.timer); fi
systemctl --user daemon-reload
systemctl --user enable --now "${LIGAR[@]}"
echo "Automações ligadas. Próximas execuções:"; systemctl --user list-timers 'adv-*' --no-pager
echo "Para rodar com o computador sem sessão aberta: loginctl enable-linger \"$USER\" (uma vez)."
