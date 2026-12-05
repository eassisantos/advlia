// Itens 153–191 do backlog (0.81.0): nota interna e soneca na conversa (nunca vão ao cliente), ids das mensagens,
// execuções das rotinas (7 dias), versões das peças com a aprovada pelo hash, modelos dos agentes e as rotas novas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';
import { anotarConversa, sonecaConversa, registrar, lerConversa } from '../../ferramentas/lib/atendimento/estado.mjs';
import { alertar } from '../../ferramentas/lib/escritorio/vigia.mjs';
import { rotinasDoEscritorio } from '../../ferramentas/lib/escritorio/painel-web.mjs';
import { versoesDasPecas } from '../../ferramentas/lib/escritorio/pecas.mjs';
import { modelosDosAgentes } from '../../painel-web/servidor/executor.mjs';
import { sha256 } from '../../ferramentas/lib/nucleo/hash.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-0810-'));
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
const ler = async (login, caminho) => { const r = await fetch(`${base}${caminho}`, { headers: { Cookie: sessoes[login].cookie } }); return { status: r.status, corpo: await r.json() }; };
const painel = async () => (await ler('advogada', '/api/painel?fresco=1')).corpo.dados;

test('nota interna: vazia, longa ou sem autor é recusada; @ guarda até 10 nomes', () => {
  const e = {};
  assert.throws(() => anotarConversa(e, { texto: ' ', por: 'Ana' }), /vazia/);
  assert.throws(() => anotarConversa(e, { texto: 'x'.repeat(1001), por: 'Ana' }), /1000/);
  assert.throws(() => anotarConversa(e, { texto: 'ok' }), /--por/);
  const nota = anotarConversa(e, { texto: 'Ligar à tarde', por: 'Ana', mencoes: 'Bia, Bia,Caio' });
  assert.deepEqual(nota.mencoes, ['Bia', 'Caio']);
  assert.equal(e.notas.length, 1);
});

test('soneca: de 1 hora a 30 dias; vazio tira', () => {
  const e = {}; const agora = Date.parse('2026-12-03T12:00:00Z');
  assert.throws(() => sonecaConversa(e, { ate: '2026-12-03T12:10:00Z', agora }), /1 hora a 30 dias/);
  assert.throws(() => sonecaConversa(e, { ate: '2027-02-01T12:00:00Z', agora }), /1 hora a 30 dias/);
  assert.throws(() => sonecaConversa(e, { ate: 'amanhã', agora }), /inválida/);
  assert.equal(sonecaConversa(e, { ate: '2026-12-04T08:00:00Z', por: 'Ana', agora }).ate, '2026-12-04T08:00:00.000Z');
  assert.equal(sonecaConversa(e, { ate: '' }), null);
  assert.equal(e.soneca, undefined);
});

test('mensagem nova tem id (Copiar ID); a tela recebe o id ou, nas antigas, o instante', async () => {
  const { contatos } = await painel();
  const c = contatos[0];
  registrar(ESC, c.id, 'cliente', 'Olá (fictício)');
  assert.match(lerConversa(ESC, c.id).at(-1).id, /^[0-9a-f-]{36}$/);
  const r = await ler('recepcao', `/api/conversa?contato=${c.id}`);
  const msgs = r.corpo.mensagens.filter((m) => m.tipo !== 'dia' && m.tipo !== 'sistema');
  assert.ok(msgs.every((m) => m.id && m.em));
});

test('painel: nota com @ e soneca pela equipe; nada vai para a fila de envio', async () => {
  const { contatos } = await painel();
  const c = contatos.find((x) => x.nome.startsWith('Contato novo'));
  const estado = () => JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', c.id, 'estado.json'), 'utf8'));
  const pend = (estado().envios_pendentes || []).length;
  assert.equal((await acao('recepcao', { acao: 'whatsapp_nota', contato: c.id, texto: '' })).status, 400);
  const r = await acao('recepcao', { acao: 'whatsapp_nota', contato: c.id, texto: 'Ver prazo com @Advogada responsável (fictício)', mencoes: ['Advogada responsável (fictício)'] });
  assert.equal(r.status, 200);
  assert.equal(estado().notas.at(-1).por, 'Atendente (fictício)', 'quem escreveu é quem está logado');
  assert.deepEqual(estado().notas.at(-1).mencoes, ['Advogada responsável (fictício)']);
  assert.equal((estado().envios_pendentes || []).length, pend, 'nota não vira envio');
  const tela = (await painel()).contatos.find((x) => x.id === c.id);
  assert.equal(tela.notas.at(-1).texto, 'Ver prazo com @Advogada responsável (fictício)');
  assert.equal((await acao('recepcao', { acao: 'whatsapp_soneca', contato: c.id, ate: 'amanhã' })).status, 400);
  const d = new Date(Date.now() + 2 * 86_400_000); const ate = new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  assert.equal((await acao('recepcao', { acao: 'whatsapp_soneca', contato: c.id, ate })).status, 200);
  assert.ok((await painel()).contatos.find((x) => x.id === c.id).soneca);
  assert.equal((await acao('recepcao', { acao: 'whatsapp_soneca', contato: c.id, ate: '' })).status, 200);
  assert.equal((await painel()).contatos.find((x) => x.id === c.id).soneca, null);
});

test('rotinas: cada execução fica guardada (60) e conta nos 7 dias', () => {
  const agora = Date.now();
  alertar(ESC, [], { agora: agora - 10 * 86_400_000, ultima: 'backup' });
  alertar(ESC, [], { agora: agora - 2 * 86_400_000, ultima: 'backup' });
  alertar(ESC, [], { agora, ultima: 'backup' });
  const r = rotinasDoEscritorio(ESC);
  assert.equal(r.em_7_dias.backup, 2);
  assert.equal(r.execucoes.filter((x) => x.rotina === 'backup').length, 3);
  assert.equal(r.execucoes[0].em, new Date(agora).toISOString());
});

test('versões das peças: agrupa por peça, numera e marca a aprovada pelo hash', () => {
  const pasta = join(TMP, 'caso-versoes');
  mkdirSync(join(pasta, 'adv', 'pecas'), { recursive: true });
  const v1 = '<!-- modelo: comum/requerimento · gerado em 2026-11-20 -->\n\nv1';
  writeFileSync(join(pasta, 'adv', 'pecas', 'requerimento-2026-11-20.md'), v1);
  writeFileSync(join(pasta, 'adv', 'pecas', 'requerimento-2026-11-28.md'), 'v2');
  writeFileSync(join(pasta, 'adv', 'pecas', 'notas-redator.md'), 'nota');
  const caso = { aprovacoes: [{ portao: 3, por: 'Advogada (fictício)', em: '2026-11-21T10:00:00Z', arquivos: [{ nome: 'adv/pecas/requerimento-2026-11-20.md', sha256: sha256(v1) }] }] };
  const [p] = versoesDasPecas(pasta, caso);
  assert.equal(p.peca, 'requerimento');
  assert.equal(p.versoes.length, 2, 'nota do redator não é versão');
  const aprovada = p.versoes.find((v) => v.aprovada);
  assert.equal(aprovada.arquivo, 'adv/pecas/requerimento-2026-11-20.md');
  assert.equal(aprovada.modelo, 'comum/requerimento');
  assert.equal(aprovada.aprovada.tipo, 'portão 3');
});

test('modelos dos agentes: opus nos de julgamento jurídico (roteamento)', () => {
  const m = modelosDosAgentes(RAIZ);
  for (const a of ['estrategista', 'revisor', 'pesquisador-jurisprudencia', 'redator']) assert.equal(m[a], 'opus', a);
  assert.equal(m.calculista, 'sonnet');
});

test('rotas: execuções de todo o escritório; avaliações da Lia só a advogada', async () => {
  const t = await ler('recepcao', '/api/execucoes/todas');
  assert.equal(t.status, 200);
  assert.ok(Array.isArray(t.corpo.execucoes));
  assert.equal(t.corpo.executor.modelos.redator, 'opus');
  assert.equal((await ler('recepcao', '/api/lia/avaliacoes')).status, 403);
  const a = await ler('advogada', '/api/lia/avaliacoes');
  assert.equal(a.status, 200);
  assert.deepEqual(a.corpo.avaliacoes, []);
});
