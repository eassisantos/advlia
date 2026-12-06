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
     'dados/*' 'backups/*' '.env' 'segredos/*' '*/segredos/*' '*.log' '*.key' '*.pem' '*.p12' '*.pfx' \
     'chaves/*' '*/chaves/*' '.painel-web/*' '*.zip' '*/__pycache__/*' \
     '*.ps1' 'INSTALAR-WINDOWS.md'
# Fora do pacote WSL: os .ps1 e o INSTALAR-WINDOWS.md são da instalação nativa do plugin (repositório plugin-claude/adv).
# Este pacote é o build Docker; no Windows ele roda pelo WSL2 (INSTALAR-WSL.md). Sem os .ps1, o pacote não promete um
# instalador que não funciona aqui (o marketplace adv-local só existe no repositório do plugin).
echo "Pacote: $SAIDA ($(du -h "$SAIDA" | cut -f1))"
