// Arquivo das chaves do atendimento: procura (escolhido, ~/segredos, escritório), gera o modelo no escritório quando
// não existe (todas as APIs do catálogo, só nomes, permissão 600, nunca sobrescreve) e fica fora do backup.
// Tudo em pastas temporárias; nenhum valor de chave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acharChaves, modeloDasChaves, VARIAVEIS_CHAVES, PASTA_CHAVES, APIS_DO_ARQUIVO, APIS_SEM_CHAVE, APIS_SEM_VARIAVEL } from '../../ferramentas/lib/atendimento/chaves.mjs';
import { fazerBackup } from '../../ferramentas/lib/escritorio/backup.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function pastas() {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-chaves-'));
  const home = join(raiz, 'home');
  const esc = join(raiz, 'escritorio');
  mkdirSync(join(esc, 'casos'), { recursive: true });
  mkdirSync(home, { recursive: true });
  return { raiz, home, esc };
}

test('chaves: sem arquivo, gera o modelo no escritório (só nomes, 600, pasta 700) e nunca sobrescreve', () => {
  const { raiz, home, esc } = pastas();
  try {
    const sem = acharChaves({ escritorio: esc, home });
    assert.equal(sem.existe, false);
    assert.equal(sem.procurado, join(home, 'segredos', 'adv.env'));
    const r = acharChaves({ escritorio: esc, home, gerar: true });
    assert.deepEqual([r.existe, r.gerado, r.origem], [true, true, 'escritorio']);
    assert.equal(r.caminho, join(esc, PASTA_CHAVES, 'adv.env'));
    assert.equal(statSync(r.caminho).mode & 0o777, 0o600);
    assert.equal(statSync(join(esc, PASTA_CHAVES)).mode & 0o777, 0o700);
    const texto = readFileSync(r.caminho, 'utf8');
    for (const v of VARIAVEIS_CHAVES) assert.match(texto, new RegExp(`^${v}=`, 'm'));
    assert.doesNotMatch(texto, /^(WHATSAPP_TOKEN|WHATSAPP_APP_SECRET|WHATSAPP_PHONE_NUMBER_ID|WHATSAPP_VERIFY_TOKEN|ANTHROPIC_API_KEY)=\S/m);
    // preenchido pela pessoa: a segunda chamada acha e não mexe
    writeFileSync(r.caminho, 'WHATSAPP_TOKEN=valor-ficticio\n');
    const de2 = acharChaves({ escritorio: esc, home, gerar: true });
    assert.deepEqual([de2.existe, de2.gerado], [true, false]);
    assert.equal(readFileSync(r.caminho, 'utf8'), 'WHATSAPP_TOKEN=valor-ficticio\n');
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('chaves: o escolhido e o de ~/segredos vêm antes do escritório; sem escritório, erro claro', () => {
  const { raiz, home, esc } = pastas();
  try {
    mkdirSync(join(home, 'segredos'));
    writeFileSync(join(home, 'segredos', 'adv.env'), '');
    assert.deepEqual(acharChaves({ escritorio: esc, home, gerar: true }), { caminho: join(home, 'segredos', 'adv.env'), existe: true, gerado: false, origem: 'segredos', procurado: join(home, 'segredos', 'adv.env') });
    writeFileSync(join(raiz, 'outro.env'), '');
    assert.equal(acharChaves({ arquivo: join(raiz, 'outro.env'), escritorio: esc, home }).origem, 'escolhido');
    assert.equal(acharChaves({ arquivo: '~/segredos/adv.env', home }).caminho, join(home, 'segredos', 'adv.env'));
    assert.throws(() => acharChaves({ arquivo: join(raiz, 'nao-existe.env'), home }), /escritório não está configurado/);
    assert.throws(() => acharChaves({ arquivo: join(raiz, 'nao-existe.env'), escritorio: raiz, home }), /sem casos/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('chaves: o backup do escritório deixa a pasta chaves/ de fora', async () => {
  const { raiz, home, esc } = pastas();
  try {
    writeFileSync(join(esc, 'casos', 'LEIA-ME.md'), 'caso fictício\n');
    acharChaves({ escritorio: esc, home, gerar: true });
    await fazerBackup(esc, join(raiz, 'backup'), { data: '2026-11-27' });
    const lista = spawnSync('tar', ['-tzf', join(raiz, 'backup', 'adv-backup-2026-11-27.tar.gz')], { encoding: 'utf8' }).stdout;
    assert.match(lista, /escritorio\/casos\/LEIA-ME\.md/);
    assert.doesNotMatch(lista, /chaves/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('chaves: o modelo traz todas as APIs com chave do catálogo, cada uma com onde conseguir, e nenhum valor', () => {
  const catalogo = readFileSync(join(RAIZ, 'referencias', 'catalogo-de-apis.md'), 'utf8');
  // toda API do arquivo que cita o catálogo existe nele com o mesmo nome
  for (const a of APIS_DO_ARQUIVO.filter((x) => x.fonte)) assert.ok(catalogo.includes(a.fonte), `${a.fonte} não está no catálogo`);
  // toda API do catálogo marcada com chave (🔑) ou paga com token tem lugar no arquivo, ou está entre as sem variável
  const linhas = catalogo.split('\n').filter((l) => /^\| (⭐)?(🔑|💲)/.test(l));
  const nomes = linhas.map((l) => l.split('|')[1].replace(/[⭐🔑💲✅]/gu, '').trim());
  const cobertos = [...APIS_DO_ARQUIVO.map((a) => a.fonte || a.api), ...APIS_SEM_VARIAVEL];
  assert.deepEqual(nomes.filter((n) => !cobertos.some((c) => c.startsWith(n.split(' (')[0]) || n.startsWith(c.split(' (')[0]) || c.startsWith(n.split(' ')[0]))), []);
  for (const n of APIS_SEM_CHAVE) assert.ok(catalogo.includes(n), `${n} (sem chave) não está no catálogo`);
  const texto = modeloDasChaves('/escritorio');
  for (const a of APIS_DO_ARQUIVO) {
    assert.match(texto, new RegExp(`^# ${a.api.replace(/[()]/g, '\\$&')} \\[${a.situacao}\\] — `, 'm'));
    for (const v of a.variaveis) assert.match(texto, new RegExp(`^${v}=`, 'm'));
  }
  // nenhum valor, salvo os não secretos (pasta, fuso, porta)
  const comValor = texto.split('\n').filter((l) => /^[A-Z_]+=\S/.test(l)).map((l) => l.split('=')[0]);
  assert.deepEqual(comValor, ['ADV_ESCRITORIO', 'TZ', 'PORTA']);
  assert.equal(new Set(VARIAVEIS_CHAVES).size, VARIAVEIS_CHAVES.length, 'variável repetida');
});

test('chaves: o nome antigo (adv-whatsapp.env) ainda é achado, em ~/segredos e no escritório; sem nenhum, gera adv.env', () => {
  const { raiz, home, esc } = pastas();
  try {
    mkdirSync(join(home, 'segredos'));
    writeFileSync(join(home, 'segredos', 'adv-whatsapp.env'), '');
    const s = acharChaves({ escritorio: esc, home });
    assert.deepEqual([s.caminho, s.nome_antigo], [join(home, 'segredos', 'adv-whatsapp.env'), true]);
    rmSync(join(home, 'segredos', 'adv-whatsapp.env'));
    mkdirSync(join(esc, 'chaves'));
    writeFileSync(join(esc, 'chaves', 'adv-whatsapp.env'), '');
    assert.equal(acharChaves({ escritorio: esc, home, gerar: true }).caminho, join(esc, 'chaves', 'adv-whatsapp.env'));
    rmSync(join(esc, 'chaves'), { recursive: true });
    assert.equal(acharChaves({ escritorio: esc, home, gerar: true }).caminho, join(esc, 'chaves', 'adv.env'));
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('auditoria de APIs (05/12/2026): o ADV lê do arquivo das chaves o que o painel grava; o ambiente vale antes', async () => {
  const { lerDasChaves, situacaoDasChaves, gravarChave, acharChaves, VARIAVEIS_DO_SERVICO, APIS_DO_ARQUIVO } = await import('../../ferramentas/lib/atendimento/chaves.mjs');
  const { mkdtempSync, mkdirSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const home = mkdtempSync(join(tmpdir(), 'adv-home-'));
  const esc = join(home, 'esc'); mkdirSync(join(esc, 'casos'), { recursive: true });
  try {
    assert.deepEqual(lerDasChaves(['ZAPSIGN_API_TOKEN'], { escritorio: '', env: {}, home }), {}, 'sem arquivo e sem escritório: vazio, sem erro');
    const r = acharChaves({ escritorio: esc, home, gerar: true });
    gravarChave(r.caminho, 'ZAPSIGN_API_TOKEN', 'token-ficticio');
    assert.equal(lerDasChaves(['ZAPSIGN_API_TOKEN'], { escritorio: esc, env: {}, home }).ZAPSIGN_API_TOKEN, 'token-ficticio');
    assert.equal(lerDasChaves(['ZAPSIGN_API_TOKEN'], { escritorio: esc, env: { ZAPSIGN_API_TOKEN: 'do-ambiente' }, home }).ZAPSIGN_API_TOKEN, 'do-ambiente');
    const sit = situacaoDasChaves(r.caminho, { env: { FAL_KEY: 'x' } }).flatMap((a) => a.variaveis);
    assert.equal(sit.find((v) => v.nome === 'ZAPSIGN_API_TOKEN').origem, 'arquivo');
    assert.equal(sit.find((v) => v.nome === 'FAL_KEY').origem, 'ambiente');
    assert.equal(sit.find((v) => v.nome === 'GOOGLE_CLIENT_ID').preenchida, false);
    assert.equal(APIS_DO_ARQUIVO.find((a) => a.fonte === 'ZapSign').situacao, 'opcional', 'o adv assinatura já usa o ZapSign');
    assert.ok(VARIAVEIS_DO_SERVICO.has('WHATSAPP_TOKEN') && !VARIAVEIS_DO_SERVICO.has('FAL_KEY'));
  } finally { rmSync(home, { recursive: true, force: true }); }
});
