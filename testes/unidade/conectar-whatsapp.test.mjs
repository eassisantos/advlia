// scripts/conectar-whatsapp.sh com um `docker` de mentira: o que ele grava, o que recusa e o que nunca mostra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'conectar-whatsapp.sh');
const opcoes = { skip: process.platform === 'win32' && 'script de Linux' };
const FALSO = `#!/bin/sh
echo "$*" >> "$REGISTRO"
case "$*" in
  *com.docker.compose.project*) [ -n "$DONO" ] || exit 1; [ "$DONO" = nenhum ] || echo "$DONO" ;;
  *" config") echo "name: proj" ;;
  "volume ls -q") printf '%s\\n' $VOLUMES ;;
  *" ps -q adv") echo abc ;;
  inspect*) echo healthy ;;
esac
exit 0
`;

function montar(t, env = 'ADV_MODO=escritorio\n') {
  const dir = mkdtempSync(join(tmpdir(), 'adv-wa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const p of ['proj/scripts', 'bin', 'base']) mkdirSync(join(dir, p), { recursive: true });
  copyFileSync(SCRIPT, join(dir, 'proj/scripts/conectar-whatsapp.sh'));
  writeFileSync(join(dir, 'proj/.env'), env);
  writeFileSync(join(dir, 'bin/docker'), FALSO);
  chmodSync(join(dir, 'bin/docker'), 0o755);
  const ler = (rel) => (existsSync(join(dir, rel)) ? readFileSync(join(dir, rel), 'utf8') : '');
  const rodar = (args = [], extra = {}) => spawnSync('bash', [join(dir, 'proj/scripts/conectar-whatsapp.sh'), ...args], {
    encoding: 'utf8',
    env: { PATH: `${join(dir, 'bin')}${delimiter}${process.env.PATH}`, HOME: dir, ADV_BASE: join(dir, 'base'), ADV_TENTATIVAS: '1', REGISTRO: join(dir, 'docker.log'), ...extra },
  });
  return { dir, rodar, ler };
}
const valores = (texto) => Object.fromEntries(texto.split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

test('grava os mesmos valores nos dois arquivos, sem mostrar nenhum segredo; repetir não muda nada', opcoes, (t) => {
  const { rodar, ler } = montar(t);
  const r = rodar();
  assert.equal(r.status, 0, r.stderr);
  const env = valores(ler('proj/.env'));
  const chaves = valores(ler('base/segredos/adv_chaves'));
  for (const n of ['WHATSAPP_PROVEDOR', 'EVOLUTION_API_URL', 'EVOLUTION_INSTANCE', 'EVOLUTION_API_KEY', 'EVOLUTION_WEBHOOK_TOKEN']) assert.equal(env[n], chaves[n], n);
  assert.match(env.EVOLUTION_API_KEY, /^[0-9a-f]{48}$/);
  assert.equal(chaves.EVOLUTION_DB_PASS, undefined);
  for (const s of [env.EVOLUTION_API_KEY, env.EVOLUTION_WEBHOOK_TOKEN, env.EVOLUTION_DB_PASS]) assert.ok(!`${r.stdout}${r.stderr}${ler('docker.log')}`.includes(s));
  assert.match(ler('docker.log'), /up -d --force-recreate --no-deps adv/);
  assert.doesNotMatch(ler('docker.log'), /--build/);
  const antes = [ler('proj/.env'), ler('base/segredos/adv_chaves')];
  assert.equal(rodar().status, 0);
  assert.deepEqual([ler('proj/.env'), ler('base/segredos/adv_chaves')], antes);
});

test('--seco não grava nem sobe nada', opcoes, (t) => {
  const { rodar, ler } = montar(t);
  assert.equal(rodar(['--seco']).status, 0);
  assert.equal(ler('proj/.env'), 'ADV_MODO=escritorio\n');
  assert.equal(ler('base/segredos/adv_chaves'), '');
  assert.doesNotMatch(ler('docker.log'), / up /);
});

test('aproveita o valor já preenchido, ignora o de exemplo e guarda cópia antes de acrescentar', opcoes, (t) => {
  const original = 'ADV_MODO=escritorio\nEVOLUTION_API_KEY=ja-existia\nEVOLUTION_WEBHOOK_TOKEN=defina-um-segredo-webhook-aqui';
  const { rodar, ler, dir } = montar(t, original);
  assert.equal(rodar().status, 0);
  assert.equal(valores(ler('base/segredos/adv_chaves')).EVOLUTION_API_KEY, 'ja-existia');
  assert.match(valores(ler('proj/.env')).EVOLUTION_WEBHOOK_TOKEN, /^[0-9a-f]{48}$/);
  assert.ok(ler('proj/.env').startsWith(`${original}\n`)); // só acrescenta, sem emendar na última linha
  assert.equal(spawnSync('sh', ['-c', `cat "${dir}"/base/copias/env-*`], { encoding: 'utf8' }).stdout, original);
});

test('painel do próprio projeto segue; de docker run ou de outro projeto é recusado sem gravar', opcoes, (t) => {
  for (const DONO of ['nenhum', 'outro']) {
    const { rodar, ler } = montar(t);
    const r = rodar([], { DONO });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /não é do projeto "proj"/);
    assert.equal(ler('proj/.env'), 'ADV_MODO=escritorio\n');
    assert.doesNotMatch(ler('docker.log'), / up /);
  }
  assert.equal(montar(t).rodar([], { DONO: 'proj' }).status, 0);
});

for (const [nome, env, chaves, volumes, motivo] of [
  ['modo demonstração', 'ADV_MODO=demo\n', '', '', /ADV_MODO=escritorio/],
  ['provedor Meta', 'ADV_MODO=escritorio\nWHATSAPP_PROVEDOR=meta\n', '', '', /WHATSAPP_PROVEDOR=meta/],
  ['valores diferentes', 'ADV_MODO=escritorio\nEVOLUTION_API_KEY=um\n', 'EVOLUTION_API_KEY=outro\n', '', /EVOLUTION_API_KEY tem um valor/],
  ['banco sem senha no .env', 'ADV_MODO=escritorio\n', '', 'proj_evolution_postgres', /EVOLUTION_DB_PASS/],
]) {
  test(`recusa sem gravar: ${nome}`, opcoes, (t) => {
    const m = montar(t, env);
    if (chaves) { mkdirSync(join(m.dir, 'base/segredos')); writeFileSync(join(m.dir, 'base/segredos/adv_chaves'), chaves); }
    const r = m.rodar([], { VOLUMES: volumes });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, motivo);
    assert.equal(m.ler('proj/.env'), env);
    assert.equal(m.ler('base/segredos/adv_chaves'), chaves);
  });
}
