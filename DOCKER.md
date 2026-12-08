# ADV em Docker

Cópia dockerizada do projeto ADV (Painel Web, CLI `adv`, servidor MCP e serviço do WhatsApp/Lia + webhooks) baseada em `node:22-slim`.

## Subida rápida (modo demonstração)

```bash
docker compose up -d --build
docker compose logs -f adv
```

O log imprime o endereço (`http://127.0.0.1:8787`) e a senha temporária do usuário `advogada`.

## Chaves de API (arquivo de segredo)

As chaves ficam num arquivo separado do `.env`, montado no container como segredo. Assim não aparecem no
`docker inspect` nem nas variáveis do container. Formato: `NOME=valor`, uma por linha, sem aspas.

```bash
mkdir -p ~/adv-escritorio/segredos && chmod 700 ~/adv-escritorio/segredos
touch ~/adv-escritorio/segredos/adv_chaves && chmod 600 ~/adv-escritorio/segredos/adv_chaves
# edite o arquivo e cole as chaves, por exemplo:
#   ANTHROPIC_API_KEY=...
#   ZAPSIGN_API_TOKEN=...
```

No `.env`, aponte para ele: `ADV_CHAVES_ARQUIVO=~/adv-escritorio/segredos/adv_chaves` (caminho absoluto). Só os
nomes da lista do entrypoint são aceitos; outros nomes geram aviso e são ignorados. Depois de mudar, recrie o serviço
(`docker compose up -d adv`). Também é possível gravar pelo painel, em `Ajustes › Integrações`, quando o acesso é local.

## Uso com escritório real + APIs

1. Copie `.env.example` para `.env`:
   ```bash
   cp .env.example .env
   ```
2. Defina no `.env` o modo e usuário inicial:
   ```env
   ADV_MODO=escritorio
   ADV_ADMIN_LOGIN=advogada
   ADV_ADMIN_NOME="Dra. Nome"
   ADV_ADMIN_SENHA_ARQUIVO=./segredos/adv_admin_senha
   ```
   Crie o arquivo com a senha (10 ou mais caracteres), sem quebra de linha no fim:
   ```bash
   mkdir -p segredos && chmod 700 segredos
   printf '%s' 'sua-senha-com-10-ou-mais-caracteres' > segredos/adv_admin_senha && chmod 600 segredos/adv_admin_senha
   ```
   O arquivo vira um segredo do container (`/run/secrets/adv_admin_senha`), por isso não aparece em `docker inspect`. Depois do primeiro arranque, pode apagá-lo. A variável `ADV_ADMIN_SENHA` ainda funciona, mas fica no ambiente do container: use só se não puder usar arquivo, e apague a linha depois do primeiro arranque.
3. Preencha as APIs desejadas no **arquivo de chaves** (ver "Chaves de API" abaixo) **ou** diretamente pela tela `Ajustes › Integrações › Chaves das APIs` no painel (apenas em acesso local `http://127.0.0.1` sem HTTPS; no modo `--https`, grave pelo `.env` ou via `docker compose exec adv adv chaves --definir VAR`). Tudo é sincronizado para `/dados/escritorio/chaves/adv.env` com permissão `600`.

### WhatsApp não oficial (Evolution API v2)

A **Evolution API v2** sobe no mesmo Compose (com PostgreSQL e Redis) e conecta o número do escritório por QR Code.
É um caminho não oficial: há risco de o WhatsApp bloquear o número.

Antes: o escritório precisa estar instalado (`ADV_MODO=escritorio` no `.env`, ver "Uso com escritório real + APIs").
Depois, na pasta do projeto:

```bash
bash scripts/conectar-whatsapp.sh --seco   # mostra o que gravaria (só os nomes); não muda nada
bash scripts/conectar-whatsapp.sh
```

O script gera a chave, o token do webhook e a senha do banco, grava no `.env` e no arquivo das chaves, sobe os containers
e diz o que falta. Não mostra valores, não troca o que já estiver preenchido (guarda uma cópia dos arquivos em
`~/adv-escritorio/copias/` antes de acrescentar) e não reconstrói a imagem do ADV. Pode ser rodado de novo.

O que continua com a pessoa:

1. `ANTHROPIC_API_KEY` no arquivo das chaves (a Lia não liga sem ela);
2. a configuração do atendimento (dados do escritório em `Ajustes › Atendimento`);
3. em `Ajustes › Integrações`, **Conectar QR Code** e ler o código com o celular do escritório, em
   WhatsApp › Dispositivos conectados. O botão cria a instância; não é preciso criá-la na Evolution.

Depois de 1 ou 2, rode o script de novo: ele recria o painel para a Lia ligar.

#### Painel criado com `docker run`

O script recusa um `adv-painel` que não seja do Compose. Para passá-lo, na pasta do projeto:

1. `docker tag adv-painel:<versão em uso> adv-painel:latest` (o script não reconstrói a imagem);
2. no `.env`: `COMPOSE_PROJECT_NAME` igual ao prefixo dos volumes (`docker volume ls`; em `adv-docker_adv_dados`, é
   `adv-docker`) e as variáveis `ADV_*` e `TZ` que o container usa (porta, executor, tetos);
3. volume que o `docker run` montava além dos três do ADV (o `/ema` do marketing) vai em `docker-compose.override.yml`:
   ```yaml
   services:
     adv:
       volumes:
         - /caminho/do/plugin/ema:/ema:ro
   ```
4. `docker stop adv-painel && docker rename adv-painel adv-painel-antes-compose` e rode o script.

Voltar: `docker compose --profile evolution down` (sem `-v`: os dados ficam), `docker rename adv-painel-antes-compose
adv-painel` e `docker start adv-painel`.

#### À mão

Os valores vão em **dois lugares, iguais**: o `.env` é lido pelo Compose (containers da Evolution) e o arquivo das chaves
é lido pelo painel e pela Lia. O container do painel não recebe as variáveis do `.env`.

| Variável | `.env` | arquivo das chaves |
|---|---|---|
| `WHATSAPP_PROVEDOR=evolution` | sim | sim |
| `EVOLUTION_API_URL=http://evolution:8080` | sim | sim |
| `EVOLUTION_INSTANCE=adv-escritorio` | sim | sim |
| `EVOLUTION_API_KEY` (`openssl rand -hex 24`) | sim | sim |
| `EVOLUTION_WEBHOOK_TOKEN` (`openssl rand -hex 24`) | sim | sim |
| `EVOLUTION_DB_PASS` (`openssl rand -hex 24`) | sim | não |
| `ADV_CHAVES_ARQUIVO` (caminho completo do arquivo das chaves) | sim | não |

```bash
docker compose --profile evolution up -d
docker compose --profile evolution up -d --force-recreate --no-deps adv
```

O webhook da Evolution já aponta para `http://adv:8788/webhook/evolution/<token>` pela rede interna do Docker, e o Caddy
não publica esse caminho. A porta `8080` fica só em `127.0.0.1`.

> Para usar a **Meta Cloud API oficial**, mantenha `WHATSAPP_PROVEDOR=meta` (sem `--profile evolution`) e preencha `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` e `ANTHROPIC_API_KEY`.

### ZapSign (Sandbox por padrão)

* O ambiente padrão é **Sandbox** (`ZAPSIGN_AMBIENTE=sandbox`, sem validade jurídica).
* Preencha no arquivo de chaves `ZAPSIGN_API_TOKEN` e (opcional) `ZAPSIGN_WEBHOOK_SEGREDO`.
* Quando configurado no ZapSign, o webhook `POST http://<seu-host>:8788/zapsign` (com header `Authorization: Bearer <ZAPSIGN_WEBHOOK_SEGREDO>`) grava o retorno automaticamente no caso.
* Para alternar para produção: use `ZAPSIGN_AMBIENTE=producao` ou `--producao` na CLI.

### Google Agenda, DataJud e fal.ai

* **DataJud:** funciona por padrão com a chave pública do CNJ; `ADV_DATAJUD_CHAVE` permite sobrescrever.
* **Google Agenda:** no arquivo de chaves, preencha `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` (e opcional `GOOGLE_AGENDA_ID`).
* **fal.ai (Marketing):** no arquivo de chaves, preencha `FAL_KEY`.

## IA no painel (Lia e Especialistas) e HTTPS em produção

1. **Quem responde:** com `ADV_EXECUTOR=1`, a **Lia**, as **conversas com especialistas**, o **Rodar agora** dos casos e o
   Marketing chamam **primeiro o Claude CLI** (já vem na imagem) e, **em segundo, a API da Anthropic**.
   - A API só entra se o CLI falhar **antes de responder** (sem login, limite da assinatura, erro ao iniciar) e houver
     `ANTHROPIC_API_KEY`. Se o CLI já usou alguma ferramenta ou já gastou, o pedido não é repetido.
   - Execuções, Uso de IA e a Lia mostram quem respondeu. **A API gasta crédito.** Pela API não há equipe de
     subagentes nem pesquisa na web: um pedido de método sai mais simples que pelo CLI.
   - Limite por pedido: `ADV_ORCAMENTO_USD` (padrão 5), somando as duas tentativas.
   - Teto do dia no painel: `ADV_TETO_DIA_USD` (padrão 30; 0 = sem teto). O do WhatsApp fica em Ajustes › Atendimento.
   - Marketing: monte a pasta do plugin `ema` só para leitura em `/ema` e defina `ADV_EMA_DIR=/ema`.
   - **Login do CLI**, uma vez, pela própria pessoa. **No painel:** Ajustes › Integrações e chaves › Claude (assinatura) ›
     Conectar (a Lia mostra o mesmo botão enquanto falta o login). Abra o endereço, entre na sua conta e cole o código
     inteiro, com o `#`. Só a advogada, e só abrindo o painel por `http://127.0.0.1` ou `localhost` no próprio computador.
     **Ou pelo terminal:**
     ```bash
     docker exec -it adv-painel claude auth login     # abre um endereço; cole o código no terminal
     docker exec adv-painel claude auth status        # "loggedIn": true
     docker restart adv-painel                        # o log mostra "IA: Claude CLI primeiro…"
     ```
     Sair: `docker exec adv-painel claude auth logout`.
   - **Onde fica a credencial:** só no volume `adv_claude` (`/claude` no container). Não passa por `.env`, imagem nem
     pacote, não entra no backup do ADV nem na cópia do volume de dados. **Não copie esse volume** em backup; se perder,
     faça o login de novo. Com `docker run` no lugar do compose, acrescente `-v adv-docker_adv_claude:/claude`.
   - **`ADV_EXECUTOR=1` exige `ADV_HTTPS=1`:** o container sempre escuta em rede (`--rede`) e, sem o HTTPS ligado, o
     servidor recusa subir. Com a porta só em `127.0.0.1`, o login em `http://127.0.0.1` continua funcionando
     (conferido no Chrome). **`ADV_HTTPS=1` não cria HTTPS:** só marca o cookie como seguro. Mantenha as portas em
     `127.0.0.1`; pela rede, ponha um proxy HTTPS na frente (abaixo).
   - Com `ADV_HTTPS=1` o painel não aceita colar chave pela tela. Grave pelo arquivo de chaves ou, sem a chave aparecer:
     `read -rs CHAVE; printf '%s' "$CHAVE" | docker compose exec -T adv adv chaves --definir ANTHROPIC_API_KEY; unset CHAVE`
2. **Proxy reverso HTTPS + Webhooks no mesmo domínio (`--profile https`):**
   - Defina no `.env` o modo e o HTTPS; a chave vai no arquivo de chaves:
     ```env
     ADV_MODO=escritorio
     ADV_HTTPS=1
     ADV_EXECUTOR=1
     ADV_DOMAIN=adv.seudominio.com.br   # ou localhost para TLS local automático
     (chaves: no arquivo de chaves, não no `.env`)
     ```
   - Suba o painel + Caddy (e opcionalmente `--profile evolution`):
     ```bash
     docker compose --profile https --profile evolution up -d --build
     ```
   - O Caddy publica automaticamente sobre HTTPS:
     - `/` → Painel Web (`adv:8787`)
     - `/webhook` (Meta, assinado), `/zapsign`, `/saude` → Serviço WhatsApp & Webhooks (`adv:8788`)
     - `/webhook/evolution` **não** é publicado: a Evolution chama a Lia pela rede interna do Docker

## Endurecimento do container (auditoria de 05/12/2026)

* O `adv` roda com sistema de arquivos só leitura (`read_only`), sem capacidades Linux (`cap_drop: ALL`) e sem ganho de privilégio. Dados ficam nos volumes `adv_dados` e `adv_backups`.
* A detecção de "acesso local" do painel (sem senha de HTTP) só vale com a porta publicada em `127.0.0.1` (`ADV_HOST_BIND` padrão). Com `ADV_HOST_BIND=0.0.0.0`, essa regra fica desligada: a chave de API só se grava pelo terminal (`docker compose exec adv adv chaves --definir VAR`).
* O agente da Lia e das conversas só lê e grava dentro da pasta do escritório: caminhos em `--caso`, `--escritorio`, `--arquivo` e similares fora dela são recusados.
* As imagens-base estão fixadas por digest (`node`, `caddy`, `postgres`, `redis`). Para atualizar, troque o digest deliberadamente.

## Rotinas automáticas e backup no container

No modo `escritorio`, o [agendador do container](docker/agendador.mjs) (`ADV_AGENDADOR=1`, padrão ligado) executa automaticamente em background no fuso `TZ`:
* **Vigia (`adv vigia`):** a cada `6` horas (`ADV_VIGIA_CADA_H`), lendo DJEN, DataJud, prazos e direitos.
* **Lembretes WhatsApp (`adv servidor lembretes`):** 1 vez por dia a partir das `9h` (`ADV_LEMBRETES_HORA`), se Meta ou Evolution API estiverem configuradas.
* **Backup (`adv backup`):** 1 vez por dia a partir das `3h` (`ADV_BACKUP_HORA`), gravando em `ADV_BACKUP` (`/backups` por padrão, no volume separado `adv_backups` fora de `adv_dados`). Para proteção real contra perda do disco ou do host, troque o mount de `/backups` no `docker-compose.yml` para um disco externo/rede ou sincronize `/backups` para fora do servidor.

## Comandos úteis

* Conferir situação das chaves no container:
  ```bash
  docker compose exec adv adv chaves --situacao
  ```
* Rodar testes unitários na imagem:
  ```bash
  docker compose run --rm adv npm run test:unidade
  ```
