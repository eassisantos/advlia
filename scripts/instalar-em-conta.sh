#!/usr/bin/env bash
# Instala (ou atualiza) o plugin ADV numa conta do Claude Code, qualquer uma.
# Uso: scripts/instalar-em-conta.sh [pasta-da-conta ...]
#   Sem argumento: a conta do terminal atual (CLAUDE_CONFIG_DIR, ou ~/.claude).
#   Ex.: scripts/instalar-em-conta.sh ~/.claude ~/.claude1/.claude
# Só mexe no registro de plugins da conta indicada (marketplace adv-local + adv). Não toca em dados nem segredos.
# Rode na conta que PODE alterar a configuração (a `claude`, ou o dono); a `claude1` não altera a própria.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
command -v claude >/dev/null || { echo "claude não está no PATH" >&2; exit 1; }
[ -f "$RAIZ/.claude-plugin/marketplace.json" ] || { echo "marketplace.json não encontrado em $RAIZ" >&2; exit 1; }

contas=("$@")
[ ${#contas[@]} -gt 0 ] || contas=("${CLAUDE_CONFIG_DIR:-$HOME/.claude}")

for conta in "${contas[@]}"; do
  conta="${conta/#\~/$HOME}"
  [ -d "$conta" ] || { echo "pulando $conta: pasta não existe" >&2; continue; }
  echo "== $conta"
  export CLAUDE_CONFIG_DIR="$conta"
  # Marketplace: adiciona na primeira vez; depois só atualiza.
  if claude plugin marketplace list 2>/dev/null | grep -q "adv-local"; then
    claude plugin marketplace update adv-local
  else
    claude plugin marketplace add "$RAIZ"
  fi
  # Plugin: instala ou atualiza.
  if claude plugin list 2>/dev/null | grep -q "adv@adv-local"; then
    claude plugin update adv@adv-local
  else
    claude plugin install adv@adv-local
  fi
done
echo "Pronto. Abra o Claude na conta e rode: ADV, verificar"
