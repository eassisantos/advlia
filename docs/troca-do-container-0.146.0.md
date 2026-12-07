# Troca do container do painel: 0.140.0 → 0.146.0 (conta `claude`)

Preparado pela conta `claude1` em 07/12/2026. A troca é da conta `claude`: o container roda em `ADV_MODO=escritorio`, o
volume `adv-docker_adv_dados` pode ter casos reais e o backup dele vai para `backups/_sensivel/`.

O que já está pronto nesta máquina:
- imagem `adv-painel:0.146.0` (`032bd0c9a1ba`), montada do pacote `entrega/adv-0.146.0.zip` (SHA-256
  `8a76ae09f14b36783bb05326b5df4f188a5cda50e459a89fb13cf73e1c23e4e6`), sem `.env`;
- prova: a imagem subiu em modo `demo` na porta 8795, `/entrar` respondeu 200 e a versão é 0.146.0.

O container de hoje (`adv-painel`, imagem `adv-painel:0.140.0`) foi criado com `docker run`, não pelo compose:
porta do painel **8790** e da Lia **8788**, só em `127.0.0.1`; volumes `adv-docker_adv_dados:/dados` e
`adv-docker_adv_backups:/backups`; `--init`, `--read-only`, `--tmpfs /tmp`, `--cap-drop ALL`,
`no-new-privileges`, `--restart unless-stopped`. Os passos abaixo repetem tudo isso.

## 1. Backup do volume de dados

```bash
docker run --rm --user 0 --entrypoint tar \
  -v adv-docker_adv_dados:/dados:ro -v /mnt/dados/backups/_sensivel:/saida \
  adv-painel:0.146.0 czf /saida/adv-docker-dados-2026-12-07-antes-0.146.0.tgz -C /dados .
ls -la /mnt/dados/backups/_sensivel/adv-docker-dados-2026-12-07-antes-0.146.0.tgz
```

## 2. Guardar a configuração e parar o antigo (sem apagar)

```bash
docker inspect adv-painel --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(ADV_|TZ=)' \
  | grep -vE '^ADV_(DOCKER|CONFIG|ESCRITORIO)=' > /tmp/adv-painel.env
chmod 600 /tmp/adv-painel.env
docker stop adv-painel
docker rename adv-painel adv-painel-0.140.0
```

## 3. Subir o novo com a mesma configuração

```bash
docker run -d --name adv-painel --restart unless-stopped --init --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges:true --env-file /tmp/adv-painel.env \
  -p 127.0.0.1:8790:8790 -p 127.0.0.1:8788:8788 \
  -v adv-docker_adv_dados:/dados -v adv-docker_adv_backups:/backups \
  adv-painel:0.146.0
rm /tmp/adv-painel.env
```

## 4. Conferir

```bash
docker ps --filter name=adv-painel --format '{{.Names}} {{.Image}} {{.Status}}'   # esperar "(healthy)"
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8790/entrar             # 200
docker exec adv-painel node -e "console.log(require('/app/package.json').version)"  # 0.146.0
```

Depois, no navegador (`http://127.0.0.1:8790`): entrar, abrir um caso, Ajustes › Integrações (um só botão azul) e
Gestão › Rotinas.

## Se algo der errado: voltar

```bash
docker stop adv-painel && docker rm adv-painel
docker rename adv-painel-0.140.0 adv-painel && docker start adv-painel
```

Os volumes não mudam na troca; o backup do passo 1 é a segurança extra.

## Depois de alguns dias funcionando

```bash
docker rm adv-painel-0.140.0
docker tag adv-painel:0.146.0 adv-painel:latest
```
