// Gancho do /adv (ferramentas/ganchos/abrir-painel-web.mjs): liga o painel web próprio (painel-web/servidor.mjs) só com
// escritório e usuário, e o servidor que sobrevive à sessão recebe só o ambiente necessário (nada de chave ou segredo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { ambienteMinimo, argumentosDoPainel, motivoParaNaoLigar, painelSemExecutor, quemResponde } from '../../ferramentas/ganchos/abrir-painel-web.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';

test('ambienteMinimo: mantém o necessário e descarta chaves e segredos', () => {
  const e = ambienteMinimo({
    PATH: '/usr/bin', HOME: '/home/x', LANG: 'pt_BR.UTF-8', CLAUDE_CONFIG_DIR: '/c', ADV_CONFIG: '/a.json',
    ANTHROPIC_API_KEY: 'k', ADV_DATAJUD_CHAVE: 'k2', ADV_ZAPSIGN_TOKEN: 't', AWS_SECRET_ACCESS_KEY: 's', GITHUB_TOKEN: 'g', OUTRA: '1',
  });
  assert.deepEqual(Object.keys(e).sort(), ['ADV_CONFIG', 'CLAUDE_CONFIG_DIR', 'HOME', 'LANG', 'PATH']);
});

test('motivoParaNaoLigar: pede escritório, casos/ e o primeiro usuário, nessa ordem', async () => {
  assert.match(await motivoParaNaoLigar(''), /adv config --escritorio/);
  const esc = join(mkdtempSync(join(tmpdir(), 'adv-gancho-')), 'escritorio');
  mkdirSync(esc, { recursive: true });
  assert.match(await motivoParaNaoLigar(esc), /falta casos\//);
  mkdirSync(join(esc, 'casos'));
  assert.match(await motivoParaNaoLigar(esc), /usuario novo advogada .*--escritorio/);
  await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: 'senha-de-teste-123' });
  assert.equal(await motivoParaNaoLigar(esc), '');
});

test('quemResponde: reconhece o painel do ADV e não confunde com outro programa na porta', async () => {
  const ouvir = (s) => new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(s.address().port)));
  const esc = join(mkdtempSync(join(tmpdir(), 'adv-gancho-')), 'escritorio');
  mkdirSync(join(esc, 'casos'), { recursive: true });
  const adv = criarServidor({ escritorio: esc, log: () => {} });
  const outro = createServer((_, r) => r.end('<title>Outro</title>'));
  const [pa, po] = [await ouvir(adv), await ouvir(outro)];
  try {
    assert.equal(await quemResponde(pa), 'adv');
    assert.equal(await quemResponde(po), 'outro');
    adv.close();
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(await quemResponde(pa), '');
  } finally { adv.close(); outro.close(); }
});

test('o /adv liga o painel-web/ do plugin, não o painel antigo (Next.js)', () => {
  const g = readFileSync(new URL('../../ferramentas/ganchos/abrir-painel-web.mjs', import.meta.url), 'utf8');
  assert.match(g, /'painel-web', 'servidor\.mjs'/);
  assert.doesNotMatch(g, /next|painelWeb/);
});

test('/adv com o executor (padrão; --painel-executor nao tira): os mesmos argumentos do adv servidor, nunca sem a opção', () => {
  const sem = argumentosDoPainel('/esc', { porta: 8787 });
  assert.ok(!sem.includes('--executor') && !sem.includes('--automacoes'));
  const com = argumentosDoPainel('/esc', { executor: true, porta: 8787 });
  assert.deepEqual(com.slice(1), ['--escritorio', '/esc', '--porta', '8787', '--executor', '--automacoes']);
  assert.ok(!com.includes('--rede'), 'o /adv liga só em 127.0.0.1');
});

test('painelSemExecutor: só avisa do painel que o /adv ligou sem o executor e que ainda está vivo', () => {
  const d = mkdtempSync(join(tmpdir(), 'adv-gancho-'));
  const arq = join(d, 'painel-web.json');
  assert.equal(painelSemExecutor(arq), 0, 'sem arquivo');
  writeFileSync(arq, JSON.stringify({ pid: process.pid, executor: false }));
  assert.equal(painelSemExecutor(arq), process.pid);
  writeFileSync(arq, JSON.stringify({ pid: process.pid, executor: true }));
  assert.equal(painelSemExecutor(arq), 0, 'já tem o executor');
  writeFileSync(arq, JSON.stringify({ pid: 2 ** 22 + 12345, executor: false }));
  assert.equal(painelSemExecutor(arq), 0, 'processo que não existe mais');
});

