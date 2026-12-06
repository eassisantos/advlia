#!/bin/sh
# Prepara o Alpine (WSL2) para rodar o ADV em Docker. Roda como root, dentro da distribuição "ADV", chamado pelo
# windows/instalar-adv.ps1. Pode rodar de novo sem estragar nada (atualiza os pacotes e reescreve a configuração).
#
# O Alpine não tem systemd: o Docker sobe pelo próprio WSL a cada início da distribuição ([boot] command no
# /etc/wsl.conf), pelo /usr/local/sbin/adv-iniciar-docker. Sem senha, sem chave e sem dado de cliente aqui.
#
# ADV_SEM_DOCKERD=1 pula a partida do dockerd (usado no teste em container, onde não há WSL).
set -eu

say() { printf '\n==> %s\n' "$*"; }
erro() { printf '\nERRO: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || erro "Rode como root (o instalador do Windows já chama com -u root)."
[ -f /etc/alpine-release ] || erro "Este script é para o Alpine (a distribuição ADV do instalador)."

say "Atualizando o Alpine $(cat /etc/alpine-release)"
apk update >/dev/null
apk upgrade --no-cache >/dev/null

say "Instalando Docker, compose, bash e utilitários"
# bash: o instalador do ADV (scripts/instalar-wsl.sh) usa bash. curl: validação do painel por dentro.
apk add --no-cache docker docker-cli-compose bash curl ca-certificates tzdata iptables ip6tables >/dev/null
docker --version
docker compose version

say "Fuso horário: America/Sao_Paulo"
cp /usr/share/zoneinfo/America/Sao_Paulo /etc/localtime
echo "America/Sao_Paulo" > /etc/timezone

say "Partida do Docker a cada início do WSL"
mkdir -p /usr/local/sbin   # não existe no Alpine mínimo (minirootfs)
cat > /usr/local/sbin/adv-iniciar-docker <<'SH'
#!/bin/sh
# Sobe o dockerd se ainda não estiver rodando. Chamado pelo [boot] do /etc/wsl.conf e pelo atalho do ADV.
if ! pgrep -x dockerd >/dev/null 2>&1; then
  mkdir -p /var/log
  # O WSL já monta o cgroup2; o dockerd sobe o próprio containerd.
  nohup dockerd >/var/log/dockerd.log 2>&1 &
fi
# Espera o daemon responder (até 30 s).
i=0
while [ $i -lt 30 ]; do
  docker info >/dev/null 2>&1 && exit 0
  i=$((i + 1)); sleep 1
done
echo "dockerd não respondeu em 30 s; veja /var/log/dockerd.log" >&2
exit 1
SH
chmod 0755 /usr/local/sbin/adv-iniciar-docker

# wsl.conf: sobe o Docker no boot, usuário padrão root (a distribuição é só do ADV), sem PATH do Windows
# (evita lentidão e comandos do Windows com o mesmo nome).
cat > /etc/wsl.conf <<'CONF'
# Gerado por windows/preparar-alpine.sh (ADV). A distribuição ADV existe só para o painel em Docker.
[boot]
command = "/usr/local/sbin/adv-iniciar-docker"

[user]
default = root

[interop]
appendWindowsPath = false

[automount]
options = "metadata"
CONF

if [ "${ADV_SEM_DOCKERD:-0}" != 1 ]; then
  say "Ligando o Docker agora"
  /usr/local/sbin/adv-iniciar-docker || erro "O Docker não subiu. Veja: cat /var/log/dockerd.log"
  docker info --format 'Docker {{.ServerVersion}} pronto (cgroup {{.CgroupVersion}}, {{.Driver}})'
fi

say "Alpine pronto"
