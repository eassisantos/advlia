// Garantias de segurança da camada Docker (leitura dos arquivos; não sobe containers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (rel) => readFileSync(join(RAIZ, rel), 'utf8');

test('Caddy: /webhook/evolution não é publicado na internet', () => {
  const caddy = ler('docker/Caddyfile');
  assert.match(caddy, /handle \/webhook \{\s*reverse_proxy adv:8788/);
  assert.match(caddy, /handle \/webhook\/evolution\* \{\s*respond 404/);
  assert.doesNotMatch(caddy, /handle \/webhook\*/);
});

test('compose: senha do administrador por arquivo de segredo, sem valor no ambiente', () => {
  const compose = ler('docker-compose.yml');
  assert.match(compose, /secrets:\s*\n\s*- adv_admin_senha/);
  assert.match(compose, /adv_admin_senha:\s*\n\s*file: \$\{ADV_ADMIN_SENHA_ARQUIVO:-\/dev\/null\}/);
  assert.doesNotMatch(compose, /ADV_ADMIN_SENHA[:=]/);
});

test('compose: Evolution sem senhas de exemplo e com porta só em 127.0.0.1 por padrão', () => {
  const compose = ler('docker-compose.yml');
  // Os valores de exemplo só aparecem como guardas (recusa), nunca como padrão de atribuição.
  assert.doesNotMatch(compose, /:-(troque-esta-chave-evolution|evolution_local_pass)\}/);
  assert.match(compose, /= "troque-esta-chave-evolution"/);
  assert.match(compose, /EVOLUTION_HOST_BIND:-127\.0\.0\.1/);
});

test('entrypoint: prefere o arquivo de segredo à variável de ambiente', () => {
  const sh = ler('docker/entrypoint.sh');
  assert.match(sh, /\/run\/secrets\/adv_admin_senha/);
  assert.match(sh, /SENHA_ADMIN=""/);
  assert.doesNotMatch(sh, /ADV_ADMIN_SENHA:-/);
});

test('entrypoint: recusa a chave da Evolution vazia ou de exemplo', () => {
  const sh = ler('docker/entrypoint.sh');
  assert.match(sh, /EVOLUTION_API_KEY:-\}" = "troque-esta-chave-evolution"/);
});

test('.env.example: a senha de administrador vem comentada e com alerta', () => {
  const env = ler('.env.example');
  assert.match(env, /^# ADV_ADMIN_SENHA_ARQUIVO=/m);
  assert.doesNotMatch(env, /^ADV_ADMIN_SENHA=/m);
});

test('compose: endurecimento do adv (somente leitura, sem capacidades, bind local para acesso local)', () => {
  const compose = ler('docker-compose.yml');
  assert.match(compose, /read_only: true/);
  assert.match(compose, /cap_drop:\s*\n\s*- ALL/);
  assert.match(compose, /no-new-privileges:true/);
  assert.match(compose, /ADV_BIND_LOCAL: \$\{ADV_HOST_BIND:-127\.0\.0\.1\}/);
});

test('compose: webhook da Evolution com token no caminho, sem valor padrão', () => {
  const compose = ler('docker-compose.yml');
  assert.match(compose, /WEBHOOK_GLOBAL_URL: http:\/\/adv:\$\{ADV_PORTA_LIA:-8788\}\/webhook\/evolution\/\$\{EVOLUTION_WEBHOOK_TOKEN:-\}/);
});

test('imagens-base fixadas por digest (sem tag flutuante)', () => {
  const compose = ler('docker-compose.yml');
  assert.match(compose, /image: caddy:2-alpine@sha256:[0-9a-f]{64}/);
  assert.match(compose, /image: postgres:15-alpine@sha256:[0-9a-f]{64}/);
  assert.match(compose, /image: redis:7-alpine@sha256:[0-9a-f]{64}/);
  assert.match(compose, /image: evoapicloud\/evolution-api:v2\.3\.8@sha256:[0-9a-f]{64}/); // a v2.2.2 não gerava o QR Code
  assert.match(ler('Dockerfile'), /^FROM node:22-slim@sha256:[0-9a-f]{64}$/m);
});

test('entrypoint: exige EVOLUTION_WEBHOOK_TOKEN quando a Evolution está ativa', () => {
  assert.match(ler('docker/entrypoint.sh'), /EVOLUTION_WEBHOOK_TOKEN:-\}" \]/);
});

test('compose: sem env_file (chaves não viram variável de ambiente do container)', () => {
  const compose = ler('docker-compose.yml');
  assert.doesNotMatch(compose, /^\s*env_file:/m); // o comentário pode citar a palavra; o bloco não pode existir
  assert.match(compose, /adv_chaves/);
  assert.match(compose, /adv_chaves:\s*\n\s*file: \$\{ADV_CHAVES_ARQUIVO:-\/dev\/null\}/);
});

test('entrypoint: chaves só por lista permitida e sem ADV_ADMIN_SENHA por variável', () => {
  const sh = ler('docker/entrypoint.sh');
  assert.match(sh, /\/run\/secrets\/adv_chaves/);
  assert.match(sh, /ANTHROPIC_API_KEY\|/);
  assert.doesNotMatch(sh, /SENHA_ADMIN="\$\{ADV_ADMIN_SENHA/);
});

test('instalar-wsl.sh: preserva o .env existente com backup e troca só as variáveis geridas', () => {
  const inst = ler('scripts/instalar-wsl.sh');
  assert.match(inst, /cp -p "\$ARQ_ENV" "\$BACKUP"/);
  assert.match(inst, /grep -Ev "\$GERIDAS"/);
});

test('a pasta segredos/ fica fora do git, da imagem e dos pacotes', () => {
  assert.match(ler('.gitignore'), /^segredos\/$/m);
  assert.match(ler('.dockerignore'), /^\*\*\/segredos$/m);
  for (const f of ['ferramentas/manutencao/pacote.mjs', 'scripts/pacote-wsl.sh']) assert.match(ler(f), /'\*\/segredos\/\*'/);
});
