// Lote 0.141.0 do LíderHub (itens 205 a 250, refs 27, 28 e 29): útil/não útil nas respostas da assistente, tipo da
// próxima ação, nota do caso, casos pelo telefone, grupos de mensagens e conferências da tela. Valores fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor, CSP } from '../../painel-web/servidor.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';
import { marcarUtilidade, NOTAS_UTILIDADE } from '../../ferramentas/lib/atendimento/estado.mjs';
import { LIMITES } from '../../ferramentas/lib/atendimento/regras.mjs';
import { TAMANHO_MAXIMO } from '../../ferramentas/lib/atendimento/envio.mjs';
import { TIPOS_ACAO, proximaAcao, definirNotaDoCaso, criarCaso, lerCaso, LIMITE_NOTA_CASO, atualizarCampos } from '../../ferramentas/lib/escritorio/caso.mjs';
import { casosPorTelefone } from '../../ferramentas/lib/atendimento/cliente.mjs';
import { fonteDoServidor } from '../dados/fonte-do-painel.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');
const ctx = {};
vm.runInNewContext(ler('painel-web/publico/util.js'), ctx);
const U = ctx.AdvUtil;
const APP = ler('painel-web/publico/app.js');
const NOMES = JSON.parse(ler('painel-web/publico/nomes.json'));

const TMP = mkdtempSync(join(tmpdir(), 'adv-0141-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
process.env.HOME = join(TMP, 'home');
const SENHA = 'senha-de-teste-123';
let base; let servidor; const sessoes = {}; let n = 0;

test.before(async () => {
  await gravarUsuario(ESC, { login: 'advogada', nome: 'Advogada responsável (fictício)', papel: 'advogada', senha: SENHA });
  await gravarUsuario(ESC, { login: 'recepcao', nome: 'Atendente (fictício)', papel: 'equipe', senha: SENHA });
  servidor = criarServidor({ escritorio: ESC, log: () => {} });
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

const acao = async (login, corpo) => {
  const s = sessoes[login];
  const r = await fetch(`${base}/api/acao`, { method: 'POST', body: JSON.stringify(corpo), headers: { Cookie: s.cookie, Origin: base, 'X-CSRF': s.csrf, 'Idempotency-Key': `t-${Date.now()}-${n++}`, 'Content-Type': 'application/json' } });
  return { status: r.status, corpo: await r.json() };
};
const lerApi = async (login, caminho) => (await (await fetch(`${base}${caminho}`, { headers: { Cookie: sessoes[login].cookie } })).json());
const painel = async () => (await lerApi('advogada', '/api/painel?fresco=1')).dados;

// ---------- Conversas (239 a 250) ----------

test('grupo de mensagens: mesmo remetente seguido forma grupo; dia, sistema, 10 min ou outro autor quebram', () => {
  const m = (tipo, em, extra = {}) => ({ tipo, em: `2026-12-07T${em}:00Z`, ...extra });
  const l = [m('cliente', '10:00'), m('cliente', '10:01'), m('cliente', '10:02'), m('assistente', '10:03'), { tipo: 'dia', texto: 'Hoje' }, m('assistente', '10:04'),
    m('equipe', '10:05', { autor: 'Ana' }), m('equipe', '10:06', { autor: 'Bia' }), m('cliente', '10:07'), m('cliente', '10:30')];
  assert.deepEqual(l.map((_, i) => U.posicaoNoGrupo(l, i)), ['inicio', 'meio', 'fim', 'so', 'so', 'so', 'so', 'so', 'so', 'so']);
});

test('limites da resposta: aviso em 3.500, 1 mensagem = Cloud API, máximo = o do envio', () => {
  assert.equal(U.LIMITES_RESPOSTA.mensagem, LIMITES.whatsapp_texto);
  assert.equal(U.LIMITES_RESPOSTA.maximo, TAMANHO_MAXIMO);
  assert.ok(U.LIMITES_RESPOSTA.aviso < U.LIMITES_RESPOSTA.mensagem);
});

test('útil/não útil: só a marca, uma por mensagem; vazia tira; sem autor ou nota fora da lista é recusada', () => {
  const e = {};
  assert.deepEqual(NOTAS_UTILIDADE, ['util', 'nao_util']);
  assert.throws(() => marcarUtilidade(e, { mensagem: 'm1', nota: 'util' }), /--por/);
  assert.throws(() => marcarUtilidade(e, { mensagem: 'm1', nota: 'otimo', por: 'Ana' }), /--nota/);
  assert.throws(() => marcarUtilidade(e, { nota: 'util', por: 'Ana' }), /--mensagem/);
  marcarUtilidade(e, { mensagem: 'm1', nota: 'util', por: 'Ana' });
  marcarUtilidade(e, { mensagem: 'm1', nota: 'nao_util', por: 'Bia' });
  assert.equal(e.utilidade.length, 1);
  assert.equal(e.utilidade[0].nota, 'nao_util');
  assert.equal(marcarUtilidade(e, { mensagem: 'm1', nota: '', por: 'Ana' }), null);
  assert.equal(e.utilidade.length, 0);
});

test('útil/não útil pelo painel: grava no contato, a tela recebe a marca e o canal; nota fora da lista é recusada', async () => {
  const c = (await painel()).contatos[0];
  assert.equal((await acao('recepcao', { acao: 'whatsapp_utilidade', contato: c.id, mensagem: 'msg-1', nota: 'talvez' })).status, 400);
  const r = await acao('recepcao', { acao: 'whatsapp_utilidade', contato: c.id, mensagem: 'msg-1', nota: 'util' });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const tela = (await painel()).contatos.find((x) => x.id === c.id);
  assert.deepEqual(tela.utilidade.map((u) => [u.mensagem, u.nota]), [['msg-1', 'util']]);
  assert.ok('canal' in tela);
  assert.equal((await acao('recepcao', { acao: 'whatsapp_utilidade', contato: c.id, mensagem: 'msg-1', nota: '' })).status, 200);
  assert.equal((await painel()).contatos.find((x) => x.id === c.id).utilidade.length, 0);
});

// ---------- Caso (205 a 225) ----------

test('tipo da próxima ação: lista fechada = nomes.json; sem tipo fica o de antes se a descrição não mudou', () => {
  assert.deepEqual(Object.keys(NOMES.TIPOS_ACAO), TIPOS_ACAO);
  assert.deepEqual(Object.keys(U.ICONE_TIPO_ACAO).sort(), [...TIPOS_ACAO].sort());
  assert.throws(() => proximaAcao({}, { descricao: 'x', data: '2026-12-10', tipo: 'fax' }), /--tipo/);
  const a = proximaAcao({}, { descricao: 'Ligar para a cliente', data: '2026-12-10', tipo: 'ligar' }, 'Ana');
  assert.deepEqual(a, { descricao: 'Ligar para a cliente', data: '2026-12-10', responsavel: 'Ana', tipo: 'ligar' });
  assert.equal(proximaAcao(a, { descricao: 'Ligar para a cliente', data: '2026-12-11' }).tipo, 'ligar');
  assert.equal(proximaAcao(a, { descricao: 'Conferir PPP', data: '2026-12-11' }).tipo, undefined);
});

test('remarcar pelo painel leva o tipo; tipo fora da lista é recusado', async () => {
  const k = (await painel()).casos.find((x) => x.proxima_acao?.descricao && x.etapa !== 'encerrado');
  assert.equal((await acao('recepcao', { acao: 'remarcar', casos: [k.id], data: '2026-12-20', tipo: 'fax' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'remarcar', casos: [k.id], data: '2026-12-20', tipo: 'reuniao' })).status, 200);
  assert.equal((await painel()).casos.find((x) => x.id === k.id).proxima_acao.tipo, 'reuniao');
});

test('nota do caso: reescreve com de/para; vazia apaga; longa ou sem autor é recusada', () => {
  const pasta = join(TMP, 'caso-nota');
  criarCaso(pasta, { apelido: 'Caso da nota (fictício)' });
  assert.throws(() => definirNotaDoCaso(pasta, 'x', {}), /--por/);
  assert.throws(() => definirNotaDoCaso(pasta, 'x'.repeat(LIMITE_NOTA_CASO + 1), { por: 'Ana' }), /1000/);
  assert.equal(definirNotaDoCaso(pasta, 'Cliente só atende à tarde.', { por: 'Ana' }).mudou, true);
  assert.equal(definirNotaDoCaso(pasta, 'Cliente só atende à tarde.', { por: 'Ana' }).mudou, false);
  definirNotaDoCaso(pasta, '', { por: 'Bia' });
  const c = lerCaso(pasta);
  assert.equal(c.nota, undefined);
  assert.deepEqual(c.alteracoes.filter((a) => a.campo === 'nota').map((a) => [a.de, a.para]), [['', 'Cliente só atende à tarde.'], ['Cliente só atende à tarde.', '']]);
});

test('nota do caso pelo painel: vai na ficha (/api/caso), nunca no /api/painel', async () => {
  const k = (await painel()).casos[0];
  const r = await acao('recepcao', { acao: 'caso_nota', caso: k.id, texto: 'Prefere ligação (fictício).' });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal((await lerApi('recepcao', `/api/caso?id=${encodeURIComponent(k.id)}`)).nota.texto, 'Prefere ligação (fictício).');
  assert.doesNotMatch(JSON.stringify(await painel()), /Prefere ligação/);
  assert.equal((await acao('recepcao', { acao: 'caso_nota', caso: k.id, texto: 'x'.repeat(1001) })).status, 400);
});

test('casos pelo telefone: todos os casos do número, sem devolver o número', () => {
  const esc = join(TMP, 'esc-tel');
  const a = join(esc, 'casos', 'a'); const b = join(esc, 'casos', 'b');
  criarCaso(a, { apelido: 'Pessoa A (fictício)' }); criarCaso(b, { apelido: 'Pessoa A, outro benefício (fictício)', beneficio: 'bpc_loas' });
  for (const p of [a, b]) atualizarCampos(p, 'cliente', { telefone: '(82) 99999-0000' });
  const de = casosPorTelefone(esc);
  assert.deepEqual(de('5582999990000').sort(), ['a', 'b']);
  assert.deepEqual(de('5511000000000'), []);
  assert.deepEqual(de('123@lid'), []);
});

// ---------- Conferências da tela ----------

test('todo campo de data ou hora do painel tem rótulo em português (item 237)', () => {
  const sem = [...APP.matchAll(/el\('input', \{[^}]*type: '(date|time)'[^}]*\}/g)].map((m) => m[0]).filter((t) => !/'aria-label'/.test(t));
  assert.deepEqual(sem, []);
});

test('menus de ordenar usam o rótulo da tela, nunca o nome do campo (item 223)', () => {
  assert.doesNotMatch(APP, /Ordenar por \$\{(id|col|campo|chave)\}/);
});

test('o PDF do caso pode abrir no visor do painel (mesma origem) e em nenhum outro lugar', async () => {
  assert.match(CSP, /frame-src 'self'/);
  assert.match(CSP, /frame-ancestors 'none'/);
  assert.match(fonteDoServidor(), /CSP_PDF_NO_VISOR = "default-src 'none'; frame-ancestors 'self'"/);
});

test('a Agenda guarda visão, período, de quem e o item na URL (item 232)', () => {
  for (const p of ["q.get('visao')", "q.get('de')", "q.get('quem')", "q.get('item')", "q.set('visao'", "q.set('quem'", "q.set('item'"]) assert.ok(APP.includes(p), p);
});

test('PDF do caso aberto no visor: só a mesma origem pode emoldurar; baixar continua anexo', async () => {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const k = (await painel()).casos[0];
  const pasta = join(ESC, 'casos', k.id, 'documentos');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, 'teste-ficticio.pdf'), '%PDF-1.4\n%%EOF\n');
  const url = `${base}/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent('documentos/teste-ficticio.pdf')}`;
  const r = await fetch(url, { headers: { Cookie: sessoes.advogada.cookie } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'self'/);
  assert.match(r.headers.get('content-disposition'), /^inline/);
  const b = await fetch(`${url}&baixar=1`, { headers: { Cookie: sessoes.advogada.cookie } });
  assert.match(b.headers.get('content-disposition'), /^attachment/);
  assert.equal(b.headers.get('x-frame-options'), 'DENY');
});
