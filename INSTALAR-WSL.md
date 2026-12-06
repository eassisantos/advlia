# Instalar o ADV no Windows com WSL2

O ADV roda como painel web num container Docker dentro do WSL2. Você acessa pelo navegador do Windows em
`http://localhost:8787`. Não precisa do Docker Desktop.

## Instalação automática (recomendada)

Windows 10 (versão 2004 ou mais nova) ou Windows 11, 64 bits, com a virtualização ligada na BIOS/UEFI, 5 GB livres e
internet.

1. Extraia o zip numa pasta (por exemplo `C:\Escritorio\adv`).
2. Clique duas vezes em **`Instalar-ADV.cmd`**.
3. Se o Windows pedir permissão de administrador, aceite (é só para ativar o WSL2). Se pedir para reiniciar, reinicie:
   depois do login, a instalação continua sozinha.
4. Quando pedir, digite a senha da advogada duas vezes (10 caracteres ou mais; não aparece na tela).
5. No fim, a validação mostra `[ok]` em cada item e aparece o atalho **ADV - Painel** na área de trabalho.

O que o instalador faz (`windows/instalar-adv.ps1`):

| Passo | Detalhe |
|---|---|
| Confere o Windows | build, 64 bits, virtualização, memória e espaço em disco |
| WSL2 | atualiza ou ativa (administrador só aqui) e retoma depois do reinício |
| Linux | baixa o **Alpine** mínimo oficial (cerca de 3,5 MB) de `dl-cdn.alpinelinux.org`, confere o SHA-256 e cria a distribuição `ADV` em `%LOCALAPPDATA%\ADV\wsl` |
| Docker | instala o Docker Engine e o compose no Alpine (`windows/preparar-alpine.sh`); o Docker sobe a cada início do WSL (`[boot]` no `/etc/wsl.conf`) |
| Projeto | copia para `/opt/adv-docker` dentro do Linux (`windows/copiar-projeto.sh`), sem tocar no `.env` existente |
| Painel | roda `scripts/instalar-wsl.sh` (senha, `.env`, imagem, painel saudável) |
| Validação | WSL2, distribuição, Docker, compose, projeto, `.env`, painel saudável, painel abrindo no Windows e atalho |
| Atalho | **ADV - Painel**: liga o Linux, o Docker e o painel e abre o navegador (`windows/iniciar-adv.ps1`) |

- **Atualizar:** extraia o zip novo e rode o `Instalar-ADV.cmd` de novo. Os dados, a senha e a porta configurada ficam.
- **Só conferir:** `Instalar-ADV.cmd -SoValidar` (num Prompt de Comando, na pasta do pacote).
- **Outra porta:** `Instalar-ADV.cmd -Porta 8790`.
- **Registro:** cada execução grava `%LOCALAPPDATA%\ADV\instalacao-<data>.log`; o atalho grava `iniciar.log`.
- **Remover tudo (apaga os dados do escritório):** faça o backup antes e rode `wsl --unregister ADV`.

O passo a passo abaixo é a instalação manual, com Ubuntu ou Debian, para quem preferir.

## 1. Preparar o WSL2 (PowerShell como administrador, uma vez)

```powershell
wsl --install -d Ubuntu
```

Reinicie se o Windows pedir, abra o Ubuntu e crie usuário e senha Linux.

## 2. Ativar o systemd e instalar o Docker Engine (dentro do Ubuntu, uma vez)

```bash
sudo tee /etc/wsl.conf >/dev/null <<'CONF'
[boot]
systemd=true
CONF
```

No PowerShell: `wsl --shutdown` e abra o Ubuntu de novo. Depois instale o Docker Engine (repositório oficial):

```bash
sudo apt-get update && sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker $USER
```

Feche e abra o terminal do Ubuntu de novo (para o grupo `docker` valer). Teste: `docker run --rm hello-world`.

> Se o Ubuntu não usar systemd, o Docker não sobe sozinho: rode `sudo service docker start` antes do instalador.

## 3. Descompactar e instalar

No Windows, extraia o zip (por exemplo em `C:\Escritorio\adv`). No Ubuntu, acesse a pasta pelo caminho do Windows:

```bash
cd /mnt/c/Escritorio/adv                # a pasta onde você extraiu o zip (os arquivos ficam na raiz)
bash scripts/instalar-wsl.sh
```

O instalador pede a senha da advogada duas vezes (não aparece na tela), grava a senha em
`~/adv-escritorio/segredos/adv_painel_senha` (permissão 600, fora da pasta do projeto), cria o `.env` sem segredos,
constrói a imagem e sobe o painel. Se já existir um `.env`, ele é guardado em `.env.bak-<data>` antes; só as variáveis do instalador são trocadas. Ao final, abra `http://localhost:8787` no navegador do Windows.

## Rotina

| Ação | Comando (na pasta do projeto, no Ubuntu) |
|---|---|
| Parar | `docker compose stop` |
| Voltar | `docker compose start` |
| Ver o log | `docker compose logs -f adv` |
| Atualizar depois de trocar o código | `docker compose up -d --build adv` |

## Problemas comuns

- **"O daemon do Docker não responde"**: `sudo service docker start`, ou confira o systemd (passo 2).
- **"permission denied" no docker**: rode `sudo usermod -aG docker $USER` e reabra o terminal.
- **Porta 8787 ocupada**: rode `ADV_PORTA=8788 bash scripts/instalar-wsl.sh`.
- **Não abre no Windows**: confirme `docker compose ps` (o `adv-painel` tem que estar `healthy`) e tente `http://127.0.0.1:8787`.

## Dados e backup

Os dados do escritório ficam no volume Docker `adv-docker_adv_dados`; os backups, no volume `adv-docker_adv_backups`.
Eles estão dentro do WSL, não na pasta do Windows. Faça cópia de segurança desses volumes antes de atualizar ou
remover o WSL.

## O que não entra no pacote

`.env`, a pasta `segredos`, chaves de API, backups e dados de clientes não fazem parte do zip. O instalador cria a
configuração na máquina de destino.
