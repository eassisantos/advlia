// Servidor do escritório (adv servidor; Lote A de docs/plano-servidor-do-escritorio.md): o que liga, o que fica de fora
// e por quê, chave só no ambiente da Lia, religar com espera crescente, parar sem religar, e o comando de verdade
// num escritório de demonstração (fictício).
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planoDoServidor, criarSupervisor, esperaDoReinicio, lerEstado, PORTA_LIA, PORTA_PAINEL, ESTAVEL_MS } from '../../ferramentas/lib/escritorio/servidor.mjs';
import { TAREFA_SERVIDOR_WINDOWS } from '../../ferramentas/lib/escritorio/instalacao.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHAVES = { WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '1', WHATSAPP_APP_SECRET: 's', WHATSAPP_VERIFY_TOKEN: 'v', ANTHROPIC_API_KEY: 'k' };
const tudo = () => true;

test('servidor: plano com o painel e o executor; a Lia só com dependência, chaves e configuração', () => {
  const sem = planoDoServidor({ escritorio: '/esc', chaves: {}, existe: (p) => !p.includes('node_modules') });
  assert.deepEqual(sem.partes.map((p) => p.nome), ['painel']);
  assert.ok(sem.partes[0].argv.includes('--executor'));
  assert.equal(sem.partes[0].porta, PORTA_PAINEL);
  assert.match(sem.fora[0].motivo, /npm ci/);
  assert.match(planoDoServidor({ escritorio: '/esc', chaves: { WHATSAPP_TOKEN: 't' }, existe: tudo }).fora[0].motivo, /WHATSAPP_PHONE_NUMBER_ID/);
  assert.match(planoDoServidor({ escritorio: '/esc', chaves: CHAVES, existe: (p) => !p.endsWith('config.json') }).fora[0].motivo, /whatsapp config/);
  const com = planoDoServidor({ escritorio: '/esc', chaves: CHAVES, ambiente: { PATH: '/bin' }, existe: tudo });
  assert.deepEqual(com.partes.map((p) => p.nome), ['painel', 'lia']);
  const lia = com.partes[1];
  assert.equal(lia.env.PORTA, String(PORTA_LIA));
  assert.equal(lia.env.ANTHROPIC_API_KEY, 'k');
  assert.equal(lia.env.PATH, '/bin');
  for (const v of Object.keys(CHAVES)) assert.equal(com.partes[0].env[v], undefined, `${v} não pode chegar ao painel`);
  assert.deepEqual(planoDoServidor({ escritorio: '/esc', lia: 'nao', chaves: CHAVES, existe: tudo }).partes.map((p) => p.nome), ['painel']);
});

test('servidor: recusas — sem escritório, Lia exigida sem chaves, portas iguais, executor na rede sem HTTPS', () => {
  assert.throws(() => planoDoServidor({ escritorio: '' }), /não configurado/);
  assert.throws(() => planoDoServidor({ escritorio: '/esc', existe: () => false }), /sem casos/);
  assert.throws(() => planoDoServidor({ escritorio: '/esc', lia: 'sim', chaves: {}, existe: tudo }), /Lia não pode ligar: faltam/);
  assert.throws(() => planoDoServidor({ escritorio: '/esc', porta: 9000, portaLia: 9000, existe: tudo }), /mesma porta/);
  assert.throws(() => planoDoServidor({ escritorio: '/esc', rede: true, existe: tudo }), /--https/);
  assert.ok(planoDoServidor({ escritorio: '/esc', rede: true, executor: false, existe: tudo }).partes[0].argv.includes('--rede'));
});

test('servidor: espera para religar cresce até 60 s', () => {
  assert.deepEqual([1, 2, 3, 4, 7, 20].map(esperaDoReinicio), [1000, 2000, 4000, 8000, 60_000, 60_000]);
});

function relogio() {
  let t = Date.parse('2026-12-03T12:00:00Z');
  const fila = [];
  return {
    agora: () => t,
    agendar: (fn, ms) => { const x = { fn, em: t + ms }; fila.push(x); return x; },
    cancelar: (x) => { const i = fila.indexOf(x); if (i >= 0) fila.splice(i, 1); },
    andar(ms) { t += ms; for (const x of fila.filter((y) => y.em <= t)) { fila.splice(fila.indexOf(x), 1); x.fn(); } },
    pendentes: () => fila.length,
  };
}
function processos() {
  const lista = [];
  let pid = 100;
  const iniciar = (parte) => { const p = Object.assign(new EventEmitter(), { pid: pid++, parte: parte.nome, morto: false, kill() { this.morto = true; this.emit('exit', null, 'SIGTERM'); } }); lista.push(p); return p; };
  return { lista, iniciar };
}

test('servidor: parte que cai é religada (1 s, 2 s…); de pé 5 min zera; parar não religa', () => {
  const r = relogio(); const pr = processos(); const estados = [];
  const plano = planoDoServidor({ escritorio: '/esc', lia: 'nao', existe: tudo });
  const sup = criarSupervisor({ plano, iniciar: pr.iniciar, aoMudar: (e) => estados.push(e), ...r });
  sup.ligar();
  assert.equal(pr.lista.length, 1);
  assert.equal(sup.estado().partes[0].no_ar, true);
  pr.lista[0].emit('exit', 1, null);
  assert.equal(sup.estado().partes[0].no_ar, false);
  r.andar(999); assert.equal(pr.lista.length, 1);
  r.andar(1); assert.equal(pr.lista.length, 2, 'religou em 1 s');
  pr.lista[1].emit('exit', 1, null);
  r.andar(1999); assert.equal(pr.lista.length, 2);
  r.andar(1); assert.equal(pr.lista.length, 3, 'segunda queda seguida: 2 s');
  r.andar(ESTAVEL_MS);
  pr.lista[2].emit('exit', 1, null);
  r.andar(1000); assert.equal(pr.lista.length, 4, 'ficou de pé 5 min: volta a 1 s');
  assert.equal(sup.estado().partes[0].religadas, 3);
  pr.lista[3].emit('exit', 1, null);
  sup.parar();
  r.andar(120_000);
  assert.equal(pr.lista.length, 4, 'parado: nada religa');
  assert.equal(r.pendentes(), 0);
  assert.equal(estados.at(-1).ligado, false);
});

test('servidor: parar encerra os processos no ar; erro ao iniciar também religa', () => {
  const r = relogio(); const pr = processos();
  let falhar = true;
  const plano = planoDoServidor({ escritorio: '/esc', chaves: CHAVES, existe: tudo });
  const sup = criarSupervisor({ plano, iniciar: (p) => { if (p.nome === 'lia' && falhar) throw new Error('spawn falhou'); return pr.iniciar(p); }, ...r });
  sup.ligar();
  assert.deepEqual(pr.lista.map((p) => p.parte), ['painel']);
  assert.equal(sup.estado().partes[1].ultima_saida.erro, 'spawn falhou');
  falhar = false; r.andar(1000);
  assert.deepEqual(pr.lista.map((p) => p.parte), ['painel', 'lia']);
  sup.parar();
  assert.ok(pr.lista.every((p) => p.morto));
  assert.equal(r.pendentes(), 0);
});

test('Windows: o instalador liga o servidor ao entrar (tarefa ou atalho) e o -Remover desliga', () => {
  const ps = readFileSync(join(RAIZ, 'ferramentas/agendamento/instalar-windows.ps1'), 'utf8');
  assert.ok(ps.includes(`-TaskName '${TAREFA_SERVIDOR_WINDOWS}'`));
  assert.match(ps, /-AtLogOn/);
  assert.match(ps, /servidor --fundo/);
  assert.match(ps, /'lembretes' \+ 'servidor'/);
  assert.match(ps, /servidor parar/);
});

test('adv servidor: liga o painel num escritório de demonstração, religa o que cai e para', { timeout: 60_000 }, async () => {
  const { montarDemonstracao, configDaDemonstracao } = await import('../../painel-web/demonstracao.mjs');
  const { gravarUsuario } = await import('../../painel-web/servidor/acesso.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'adv-servidor-'));
  const esc = montarDemonstracao(join(tmp, 'escritorio'));
  await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: 'senha-de-teste-123' });
  const env = { ...process.env, ADV_CONFIG: configDaDemonstracao(esc), ADV_CACHE: join(tmp, 'cache') };
  const porta = String(20000 + Math.floor(Math.random() * 20000));
  const adv = (...a) => execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), ...a], { env, encoding: 'utf8' });
  const esperar = async (cond, ms = 15_000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await cond()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
  const responde = async () => { try { return (await fetch(`http://127.0.0.1:${porta}/entrar`)).ok; } catch { return false; } };
  assert.match(adv('servidor', '--seco', '--escritorio', esc, '--porta', porta), /painel: porta \d+, com o executor[\s\S]*lia: fica desligada/);
  const sup = spawn(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'servidor', '--escritorio', esc, '--porta', porta, '--sem-executor'], { env, stdio: 'ignore' });
  try {
    assert.ok(await esperar(responde), 'o painel respondeu');
    const e1 = lerEstado(esc);
    assert.equal(e1.no_ar, true);
    assert.equal(e1.pid, sup.pid);
    assert.match(adv('servidor', 'estado', '--escritorio', esc), /no ar[\s\S]*painel: no ar/);
    assert.throws(() => adv('servidor', '--escritorio', esc, '--porta', porta), /já está no ar/);
    const pid1 = e1.partes[0].pid;
    process.kill(pid1);
    assert.ok(await esperar(() => { const e = lerEstado(esc); return e.partes[0].pid && e.partes[0].pid !== pid1; }), 'religou o painel');
    assert.ok(await esperar(responde), 'o painel voltou a responder');
    assert.match(adv('servidor', 'parar', '--escritorio', esc), /parado/);
    assert.ok(await esperar(async () => !(await responde())), 'o painel saiu do ar');
    assert.equal(lerEstado(esc).no_ar, false);
  } finally {
    try { process.kill(sup.pid); } catch { /* já saiu */ }
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Lote D: lembretes com o ambiente do arquivo das chaves (só o que precisam); sem dependência ou chave, diz o que falta', async () => {
  const { planoDosLembretes } = await import('../../ferramentas/lib/escritorio/servidor.mjs');
  assert.throws(() => planoDosLembretes({ escritorio: '/esc', existe: () => false }), /npm ci/);
  assert.throws(() => planoDosLembretes({ escritorio: '/esc', chaves: { WHATSAPP_TOKEN: 't' }, existe: tudo }), /WHATSAPP_PHONE_NUMBER_ID/);
  const seco = planoDosLembretes({ escritorio: '/esc', seco: true, existe: tudo });
  assert.ok(seco.argv.at(-1) === '--seco' && seco.argv[0].endsWith('lembretes.mjs'), 'seco não precisa das chaves');
  const p = planoDosLembretes({ escritorio: '/esc', chaves: CHAVES, ambiente: { PATH: '/bin' }, existe: tudo });
  assert.deepEqual([p.env.WHATSAPP_TOKEN, p.env.ADV_ESCRITORIO, p.env.PATH], ['t', '/esc', '/bin']);
  for (const v of ['ANTHROPIC_API_KEY', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN']) assert.equal(p.env[v], undefined, `${v} não vai para os lembretes`);
});

test('Lote D: a Lia escuta só no próprio computador por padrão; o instalador do Windows tem -ComLia (npm ci e lembretes às 9h)', () => {
  const lia = readFileSync(join(RAIZ, 'whatsapp/servico/servidor.mjs'), 'utf8');
  assert.match(lia, /const HOST = process\.env\.LIA_HOST \|\| '127\.0\.0\.1';/);
  assert.match(lia, /servidor\.listen\(PORTA, HOST,/);
  const ps = readFileSync(join(RAIZ, 'ferramentas/agendamento/instalar-windows.ps1'), 'utf8');
  assert.match(ps, /param\(\[switch\]\$Remover, \[switch\]\$ComLia\)/);
  assert.match(ps, /ci --omit=dev/);
  assert.match(ps, /-TaskName 'lembretes' -Action \(Acao 'servidor lembretes'\)[^\r\n]*-At '09:00'/);
  const guia = readFileSync(join(RAIZ, 'INSTALAR-WINDOWS.md'), 'utf8');
  assert.match(guia, /tailscale funnel --bg --set-path=\/webhook http:\/\/127\.0\.0\.1:8788\/webhook/, 'o destino repete /webhook (o Funnel corta o caminho)');
});

test('Lote D: o painel recebe a situação do servidor e da Lia, sem pid nem chave', async () => {
  const { configDoEscritorio } = await import('../../ferramentas/lib/escritorio/painel-web.mjs');
  const { gravarEstado } = await import('../../ferramentas/lib/escritorio/servidor.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'adv-servidor-painel-'));
  try {
    assert.deepEqual(configDoEscritorio({}, tmp).servidor, { no_ar: false, ligado_alguma_vez: false, partes: [], fora: [] });
    gravarEstado(tmp, { pid: process.pid, ligado: true, desde: '2026-12-03T12:00:00Z', partes: [{ nome: 'painel', porta: 8787, pid: 1, no_ar: true, religadas: 0 }], fora: [{ nome: 'lia', motivo: 'faltam no arquivo das chaves: WHATSAPP_TOKEN' }] });
    const s = configDoEscritorio({}, tmp).servidor;
    assert.equal(s.no_ar, true);
    assert.deepEqual(s.fora, [{ nome: 'lia', motivo: 'faltam no arquivo das chaves: WHATSAPP_TOKEN' }]);
    assert.doesNotMatch(JSON.stringify(s), /"pid"/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('Onda 3: planoDosLembretes aceita Evolution API além da Meta Cloud API', async () => {
  const { planoDosLembretes } = await import('../../ferramentas/lib/escritorio/servidor.mjs');
  const p = planoDosLembretes({
    escritorio: '/esc',
    chaves: { EVOLUTION_API_URL: 'http://evo:8080', EVOLUTION_API_KEY: 'k', EVOLUTION_INSTANCE: 'inst1', ANTHROPIC_API_KEY: 'segredo' },
    existe: tudo,
  });
  assert.equal(p.env.EVOLUTION_API_URL, 'http://evo:8080');
  assert.equal(p.env.EVOLUTION_INSTANCE, 'inst1');
  assert.equal(p.env.ANTHROPIC_API_KEY, undefined);
});
