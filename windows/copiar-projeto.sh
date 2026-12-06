#!/bin/sh
# Copia o projeto (pasta atual, o zip extraído no Windows) para dentro do Linux do WSL, onde o Docker lê os arquivos
# bem mais rápido que em /mnt/c. Chamado pelo windows/instalar-adv.ps1 com: sh windows/copiar-projeto.sh /opt/adv-docker
# Atualizar = copiar por cima: o .env e os segredos da máquina ficam (o pacote não traz .env), os dados ficam no Docker.
set -eu

DESTINO="${1:?informe a pasta de destino}"
[ -f docker-compose.yml ] && [ -f Dockerfile ] || { echo "ERRO: rode a partir da pasta do pacote do ADV" >&2; exit 1; }

mkdir -p "$DESTINO"
# Copia tudo, menos um .env que por acaso esteja na pasta do Windows (o da máquina fica no destino).
for item in ./* ./.[!.]*; do
  [ -e "$item" ] || continue
  case "$(basename "$item")" in
    .env|.git|node_modules|entrega|dados|backups|.playwright-mcp) continue ;;
  esac
  cp -a "$item" "$DESTINO/"
done

# Quebras de linha do Windows (CRLF) quebram scripts de shell: normaliza os que o Docker e o instalador executam.
find "$DESTINO" -type f \( -name '*.sh' -o -name 'Dockerfile' -o -name '*.yml' -o -name 'Caddyfile' \) \
  -not -path '*/node_modules/*' | while IFS= read -r arq; do
  if grep -q "$(printf '\r')" "$arq" 2>/dev/null; then
    sed -i "s/$(printf '\r')\$//" "$arq"
    echo "  quebras de linha corrigidas: ${arq#"$DESTINO"/}"
  fi
done
chmod +x "$DESTINO"/scripts/*.sh "$DESTINO"/docker/*.sh 2>/dev/null || true
echo "Projeto em $DESTINO"
