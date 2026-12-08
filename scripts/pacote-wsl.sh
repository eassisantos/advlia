#!/usr/bin/env bash
# Gera entrega/adv-docker-wsl-<versão>.zip para instalar no WSL com scripts/instalar-wsl.sh.
# Exclui segredos, .env, dados, backups, chaves e tudo que o .dockerignore já exclui.
set -euo pipefail
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSAO="$(grep -o '"version": *"[^"]*"' "$RAIZ/plugin.json" | head -1 | grep -o '[0-9][^"]*')"
SAIDA="$RAIZ/entrega/adv-docker-wsl-$VERSAO.zip"
mkdir -p "$RAIZ/entrega"
rm -f "$SAIDA"
cd "$RAIZ"
zip -qr "$SAIDA" . \
  -x '.git/*' 'node_modules/*' '*/node_modules/*' 'entrega/*' '.playwright-mcp/*' \
     'dados/*' 'backups/*' '.env' '.env.bak*' '*/.env.bak*' 'docker-compose.override.yml' 'segredos/*' '*/segredos/*' '*.log' '*.key' '*.pem' '*.p12' '*.pfx' \
     'chaves/*' '*/chaves/*' '.painel-web/*' '*.zip' '*/__pycache__/*' \
     'scripts/instalar-windows.ps1' 'ferramentas/agendamento/instalar-windows.ps1' 'INSTALAR-WINDOWS.md'
# Fora do pacote WSL: os .ps1 da instalação NATIVA do plugin e o INSTALAR-WINDOWS.md (repositório plugin-claude/adv;
# o marketplace adv-local só existe lá). Ficam no pacote o Instalar-ADV.cmd e a pasta windows/ (instalação automática
# pelo WSL2 + Alpine + Docker, INSTALAR-WSL.md).
echo "Pacote: $SAIDA ($(du -h "$SAIDA" | cut -f1))"
