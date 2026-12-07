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
  # Marketplace: adiciona na primeira vez; depois só atualiza. Se o adv-local aponta para outra pasta (ex.: o pacote
  # novo foi descompactado em outro lugar), troca para esta: o "update" só relê a pasta antiga (07/12/2026).
  atual="$(claude plugin marketplace list --json 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const m=JSON.parse(s).find((x)=>x.name==='adv-local');process.stdout.write(m?.path||'')}catch{}})")"
  if [ -n "$atual" ] && [ "$(cd "$atual" 2>/dev/null && pwd -P)" = "$RAIZ" ]; then
    claude plugin marketplace update adv-local
  else
    [ -n "$atual" ] && { echo "adv-local apontava para $atual; passa a apontar para $RAIZ"; claude plugin marketplace remove adv-local; }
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
