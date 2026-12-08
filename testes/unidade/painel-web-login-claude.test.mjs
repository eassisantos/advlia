// 0.150.0: login do Claude CLI pelo painel. O "claude" é de mentira; nada de conta real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { criarLoginClaude } from '../../painel-web/servidor/login-claude.mjs';
import { pedidoLocal } from '../../painel-web/servidor/rotas/comum.mjs';

const TMP = mkdtempSync(join(tmpdir(), 'adv-login-'));
const LOGADO = join(TMP, 'logado');
test.after(() => rmSync(TMP, { recursive: true, force: true }));

const FALSO = join(TMP, 'claude-falso.mjs');
writeFileSync(FALSO, `
import { existsSync, writeFileSync, rmSync } from 'node:fs';
const arq = ${JSON.stringify(LOGADO)};
const [, acao] = process.argv.slice(2);
if (acao === 'status') console.log(JSON.stringify(existsSync(arq) ? { loggedIn: true, email: 'ficticia@exemplo.test' } : { loggedIn: false }));
if (acao === 'logout') rmSync(arq, { force: true });
if (acao === 'login') {
  process.stdout.write('Opening browser...\\nIf the browser did not open, visit:\\n' + (process.env.RUIM ? 'https://golpe.example/entrar' : 'https://claude.ai/oauth/authorize?code=true&state=abc') + '\\nPaste code here > ');
  process.stdin.on('data', (d) => {
    if (!String(d).includes('#')) return process.stderr.write("That doesn't look like the full code. Copy all of it, including the # in the middle.\\n");
    if (String(d).trim() === 'codigo-certo#abc') { writeFileSync(arq, '1'); process.exit(0); }
    process.exit(1);
  });
}
`);
const novo = (extra = {}) => criarLoginClaude({ bin: process.execPath, binArgs: [FALSO], ambiente: { ...process.env }, ...extra });

test('login: dá o endereço, recusa código errado, aceita o certo e sai', async () => {
  const l = novo();
  assert.deepEqual(await l.estado(), { instalado: true, logado: false, conta: '' });
  await assert.rejects(l.concluir('codigo-certo#abc'), /venceu/);
  assert.equal((await l.entrar()).endereco, 'https://claude.ai/oauth/authorize?code=true&state=abc');
  await assert.rejects(l.concluir('curto'), /código inteiro/);
  await assert.rejects(l.concluir('com espaço no meio'), /código inteiro/);
  // Sem o "#", o CLI continua esperando: a mesma tentativa aceita o código inteiro depois.
  await assert.rejects(l.concluir('codigo-pela-metade'), (e) => e.code === 'incompleto' && /inclusive o #/.test(e.message));
  await assert.rejects(l.concluir('codigo-errado#abc'), /não aceitou/);
  assert.ok(!existsSync(LOGADO));
  await l.entrar();
  assert.deepEqual(await l.concluir('  codigo-certo#abc \n'), { instalado: true, logado: true, conta: 'ficticia@exemplo.test' });
  assert.equal((await l.sair()).logado, false);
});

test('login: tentativa vence, cancelar derruba e endereço de fora do Claude não vira link', async () => {
  const l = novo({ esperaMs: 1500 });
  await l.entrar();
  await new Promise((ok) => setTimeout(ok, 1800));
  await assert.rejects(l.concluir('codigo-certo#abc'), /venceu/);
  const c = novo();
  await c.entrar();
  c.cancelar();
  await assert.rejects(c.concluir('codigo-certo#abc'), /venceu/);
  const ruim = criarLoginClaude({ bin: process.execPath, binArgs: [FALSO], ambiente: { ...process.env, RUIM: '1' } });
  const pedido = ruim.entrar();
  setTimeout(() => ruim.cancelar(), 500);
  await assert.rejects(pedido, /Não consegui começar/);
  await assert.rejects(novo({ disponivel: () => false }).entrar(), /Não há Claude CLI/);
});

test('login: rotas só para a advogada e no próprio computador; o código não é gravado nem registrado', () => {
  const rota = readFileSync(new URL('../../painel-web/servidor/rotas/escrita.mjs', import.meta.url), 'utf8');
  const bloco = rota.slice(rota.indexOf('const ROTAS_CLAUDE'), rota.indexOf('const ROTAS_LIA'));
  for (const trava of ["sessao.papel !== 'advogada'", 'pedidoLocal(req, { https: false })', "req.headers['x-csrf']", 'executor.ligado']) assert.ok(bloco.includes(trava), trava);
  const modulo = readFileSync(new URL('../../painel-web/servidor/login-claude.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(modulo, /console\.|writeFile|log\(/);
  // Pelo nome da máquina ou pela rede, não é "o próprio computador".
  const req = (host, ip) => ({ headers: { host }, socket: { remoteAddress: ip } });
  assert.ok(pedidoLocal(req('127.0.0.1:8790', '127.0.0.1'), { https: false }));
  assert.ok(!pedidoLocal(req('escritorio.exemplo.test', '127.0.0.1'), { https: false }));
  assert.ok(!pedidoLocal(req('localhost', '203.0.113.9'), { https: false }));
});
