// Testes ao vivo (mocked fetch) das integrações e do pareamento Evolution API (QR Code) pelo servidor do painel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';

const TMP = mkdtempSync(join(tmpdir(), 'adv-painel-int-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
const SENHA = 'senha-de-teste-123';
const SEGREDOS = join(TMP, 'home', 'segredos');
mkdirSync(SEGREDOS, { recursive: true });
process.env.HOME = join(TMP, 'home');
writeFileSync(join(SEGREDOS, 'adv.env'), [
  'ADV_DATAJUD_CHAVE=chave-datajud-teste',
  'ZAPSIGN_API_TOKEN=zap-segredo-999',
  'ZAPSIGN_AMBIENTE=sandbox',
  'GOOGLE_CLIENT_ID=gid-1',
  'GOOGLE_CLIENT_SECRET=gsec-1',
  'GOOGLE_REFRESH_TOKEN=gref-1',
  'EVOLUTION_API_URL=http://evolution.local:8080',
  'EVOLUTION_API_KEY=evo-segredo-123',
  'EVOLUTION_INSTANCE=adv-escritorio',
  'ANTHROPIC_API_KEY=sk-ant-teste-segredo',
].join('\n') + '\n', { mode: 0o600 });

let estadoEvo = '404';
const chamadas = [];
async function fetchMock(url, init = {}) {
  const u = String(url);
  chamadas.push({ metodo: init.method || 'GET', url: u, headers: init.headers || {} });
  const resp = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  if (u.includes('api-publica.datajud.cnj.jus.br')) return resp(200, { hits: { total: { value: 1 }, hits: [] } });
  if (u.includes('oauth2.googleapis.com/token')) return resp(200, { access_token: 'tok-ok' });
  if (u.includes('googleapis.com/calendar/v3')) return resp(200, { summary: 'Agenda Escritório Teste', id: 'primary' });
  if (u.includes('sandbox.api.zapsign.com.br/api/v1/docs/')) return resp(200, { count: 0, results: [] });
  if (u.includes('api.anthropic.com/v1/models')) return resp(200, { data: [{ id: 'claude-sonnet-4-5' }] });
  if (u.includes('127.0.0.1:8788/saude')) return new Response('ok', { status: 200 });

  if (u.endsWith('/instance/connectionState/adv-escritorio')) {
    if (estadoEvo === '404') return resp(404, { error: 'not found' });
    return resp(200, { instance: { state: estadoEvo } });
  }
  if (u.endsWith('/instance/create')) {
    estadoEvo = 'close';
    return resp(201, { instance: { instanceName: 'adv-escritorio' }, qrcode: { base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==', pairingCode: 'ABCD-1234' } });
  }
  if (u.endsWith('/instance/connect/adv-escritorio')) {
    return resp(200, { base64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==', pairingCode: 'EFGH-5678' });
  }
  return resp(500, { error: `URL não mapeada: ${u}` });
}

let servidor;
let base;
const sessoes = {};
let seq = 0;
const key = () => `k-int-${Date.now()}-${seq++}`;

test.before(async () => {
  await gravarUsuario(ESC, { login: 'advogada', nome: 'Advogada Teste', papel: 'advogada', senha: SENHA });
  await gravarUsuario(ESC, { login: 'recepcao', nome: 'Equipe Teste', papel: 'equipe', senha: SENHA });
  servidor = criarServidor({ escritorio: ESC, fetchFn: fetchMock, log: () => {} });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
  for (const login of ['advogada', 'recepcao']) {
    const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario: login, senha: SENHA }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    const p = await (await fetch(`${base}/api/painel`, { headers: { Cookie: cookie } })).json();
    sessoes[login] = { cookie, csrf: p.sessao.csrf };
  }
});
test.after(() => { servidor?.close(); rmSync(TMP, { recursive: true, force: true }); });

async function acao(login, corpo) {
  const s = sessoes[login];
  const r = await fetch(`${base}/api/acao`, {
    method: 'POST',
    body: JSON.stringify(corpo),
    headers: { Cookie: s.cookie, Origin: base, 'X-CSRF': s.csrf, 'Idempotency-Key': key(), 'Content-Type': 'application/json' },
  });
  return { status: r.status, corpo: await r.json() };
}

test('integracao_testar: exige papel advogada e testa DataJud, Google, ZapSign e Evolution sem vazar segredos', async () => {
  assert.equal((await acao('recepcao', { acao: 'integracao_testar', tipo: 'datajud' })).status, 403);
  assert.equal((await acao('advogada', { acao: 'integracao_testar', tipo: 'desconhecida' })).status, 400);

  for (const tipo of ['datajud', 'google', 'zapsign', 'evolution', 'anthropic', 'lia']) {
    const r = await acao('advogada', { acao: 'integracao_testar', tipo });
    assert.equal(r.status, 200, `${tipo}: ${JSON.stringify(r.corpo)}`);
    assert.equal(r.corpo.resultado.ok, true);
    const serial = JSON.stringify(r.corpo);
    assert.ok(!serial.includes('zap-segredo-999') && !serial.includes('evo-segredo-123') && !serial.includes('gsec-1') && !serial.includes('chave-datajud-teste'), 'nenhum token na resposta');
  }
});

test('evolution_conectar: cria instância ausente, retorna QR Code normalizado e detecta estado open', async () => {
  assert.equal((await acao('recepcao', { acao: 'evolution_conectar' })).status, 403);

  // Primeira chamada: 404 -> create -> devolve QR normalizado + pairingCode
  estadoEvo = '404';
  const r1 = await acao('advogada', { acao: 'evolution_conectar' });
  assert.equal(r1.status, 200, JSON.stringify(r1.corpo));
  assert.equal(r1.corpo.resultado.conectado, false);
  assert.match(r1.corpo.resultado.qr_base64, /^data:image\/png;base64,/);
  assert.equal(r1.corpo.resultado.pairingCode, 'ABCD-1234');
  assert.ok(!JSON.stringify(r1.corpo).includes('evo-segredo-123'));

  // Instância existente em estado close -> /instance/connect
  estadoEvo = 'close';
  const r2 = await acao('advogada', { acao: 'evolution_conectar' });
  assert.equal(r2.status, 200);
  assert.equal(r2.corpo.resultado.pairingCode, 'EFGH-5678');

  // Já conectada -> conectado: true, sem QR
  estadoEvo = 'open';
  const r3 = await acao('advogada', { acao: 'evolution_conectar' });
  assert.equal(r3.status, 200);
  assert.equal(r3.corpo.resultado.conectado, true);
  assert.equal(r3.corpo.resultado.qr_base64, '');
});
