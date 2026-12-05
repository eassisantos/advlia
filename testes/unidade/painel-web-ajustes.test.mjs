// Ajustes editáveis do painel (pedido do dono, 02/12/2026; padrão das Configurações do LíderHub): lista fechada de
// campos (servidor/ajustes.mjs), cada um vira `adv config` ou `adv whatsapp config`; só a advogada grava; pasta, chave
// e dado pessoal do contratado ficam de fora.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';
import { argumentoDoEscritorio, valorDoAtendimento, AJUSTES_ESCRITORIO, AJUSTES_ATENDIMENTO } from '../../painel-web/servidor/ajustes.mjs';
import { camposConfig } from '../../ferramentas/lib/atendimento/config.mjs';

const TMP = mkdtempSync(join(tmpdir(), 'adv-painel-ajustes-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
process.env.HOME = join(TMP, 'home');
process.env.ADV_CONFIG = join(TMP, 'config.json');   // nunca o config.json de verdade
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

async function acao(login, corpo) {
  const s = sessoes[login];
  const r = await fetch(`${base}/api/acao`, { method: 'POST', body: JSON.stringify(corpo), headers: { Cookie: s.cookie, Origin: base, 'X-CSRF': s.csrf, 'Idempotency-Key': `aj-${Date.now()}-${n++}`, 'Content-Type': 'application/json' } });
  return { status: r.status, corpo: await r.json() };
}
const painel = async () => (await (await fetch(`${base}/api/painel?fresco=1`, { headers: { Cookie: sessoes.advogada.cookie } })).json()).dados;

test('lista fechada: só campos conhecidos, valores conferidos antes de chamar o adv', () => {
  assert.deepEqual(argumentoDoEscritorio('justica', 'estadual'), ['--justica', 'estadual']);
  assert.deepEqual(argumentoDoEscritorio('relatorio_diario', false), ['--relatorio-diario', 'nao']);
  assert.deepEqual(argumentoDoEscritorio('oab', ['123456/al', '654321/SP']), ['--oab', '123456/AL,654321/SP']);
  assert.deepEqual(argumentoDoEscritorio('meta', { triagem: 3, redacao: null }), ['--meta', 'triagem=3,redacao=sem']);
  assert.deepEqual(argumentoDoEscritorio('bola', { triagem: 'advogada' }), ['--bola', 'triagem=advogada']);
  assert.deepEqual(argumentoDoEscritorio('equipe', []), ['--equipe', 'nenhuma']);
  for (const [k, v] of [['escritorio', '/tmp'], ['backup', '/x'], ['busca_casos', 'a'], ['painel_web', 'x'], ['__proto__', 1],
    ['justica', 'trabalhista'], ['relatorio_diario', 'sim'], ['oab', '12/X'], ['backup_manter', 0], ['meta', { inexistente: 1 }],
    ['meta', { encerrado: 1 }], ['limite', { triagem: -1 }], ['bola', { triagem: 'juiz' }], ['equipe', ['a, b']]]) {
    assert.throws(() => argumentoDoEscritorio(k, v), (e) => e.status === 400, `${k}=${JSON.stringify(v)}`);
  }
  // Nada que mexe em pasta ou chave. Lote B (03/12/2026): os dados do escritório e de quem contrata entram (só a advogada).
  for (const k of ['escritorio', 'backup', 'busca_casos', 'painel_web', 'ditado_modelo']) assert.ok(!(k in AJUSTES_ESCRITORIO));
  for (const k of ['modelo.fallbacks']) assert.ok(!AJUSTES_ATENDIMENTO.includes(k));
  for (const k of ['escritorio.endereco', 'escritorio.email', 'contratado.cpf', 'contratado.endereco']) assert.ok(AJUSTES_ATENDIMENTO.includes(k), k);
  for (const k of AJUSTES_ATENDIMENTO.filter((x) => !x.startsWith('contratado.'))) assert.ok(camposConfig().includes(k), `${k} existe no adv whatsapp config`);
  assert.throws(() => valorDoAtendimento('escritorio.segredo', 'x'), (e) => e.status === 400);
  assert.equal(valorDoAtendimento('horario.dias', [1, 2, 3]), '1,2,3');
  assert.equal(valorDoAtendimento('avaliacao.pedir', true), 'sim');
});

test('a equipe não grava ajustes; a advogada grava e o painel relê', async () => {
  assert.equal((await acao('recepcao', { acao: 'ajuste_escritorio', campos: { justica: 'estadual' } })).status, 403);
  assert.equal((await acao('advogada', { acao: 'ajuste_escritorio', campos: { escritorio: '/tmp' } })).status, 400);
  const r = await acao('advogada', { acao: 'ajuste_escritorio', campos: { justica: 'estadual', relatorio_diario: false, meta: { triagem: 4 }, limite: { triagem: 9 }, bola: { triagem: 'advogada' } } });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const c = JSON.parse(readFileSync(process.env.ADV_CONFIG, 'utf8'));
  assert.equal(c.justica, 'estadual');
  assert.equal(c.relatorio_diario, false);
  const d = await painel();
  assert.equal(d.config.metas.triagem, 4);
  assert.equal(d.config.limites.triagem, 9);
  assert.equal(d.config.bola.triagem, 'advogada');
});

test('atendimento: grava pelo adv whatsapp config; valor inválido é recusado pelo adv', async () => {
  const r = await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'avaliacao.pedir': true, 'horario.dias': [1, 2, 3], 'horario.inicio': '09:00' } });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const arq = join(ESC, 'atendimento', 'config.json');
  assert.ok(existsSync(arq));
  const a = JSON.parse(readFileSync(arq, 'utf8'));
  assert.equal(a.avaliacao.pedir, true);
  assert.deepEqual(a.horario.dias, [1, 2, 3]);
  const d = await painel();
  assert.equal(d.atendimento.avaliacao, true);
  assert.equal(d.atendimento.horario.inicio, '09:00');
  assert.notEqual((await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'modelo.id': 'gpt-5' } })).status, 200);
  assert.equal((await acao('recepcao', { acao: 'ajuste_atendimento', campos: { 'avaliacao.pedir': false } })).status, 403);
});

test('roteiros pelo painel (lote 5): só a advogada lê e grava; a lista só aceita roteiro que existe', async () => {
  const { visaoDosRoteiros } = await import('../../ferramentas/lib/atendimento/visao-roteiros.mjs');
  assert.equal((await acao('recepcao', { acao: 'ajuste_atendimento', campos: { 'roteiros.ativos': ['triagem'] } })).status, 403);
  assert.equal((await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'roteiros.ativos': ['triagem', 'bpc', 'vinculo'] } })).status, 200);
  assert.deepEqual(visaoDosRoteiros(ESC).roteiros.filter((r) => r.ligado).map((r) => r.id), ['triagem', 'bpc', 'vinculo']);
  assert.notEqual((await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'roteiros.ativos': ['inventado'] } })).status, 200);
  assert.notEqual((await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'roteiros.bpc_idade_minima': 5 } })).status, 200);
  assert.equal((await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'roteiros.bpc_idade_minima': 65, 'roteiros.bpc_condicao_unica_adulto': false } })).status, 200);
  const v = visaoDosRoteiros(ESC);
  assert.deepEqual(v.criterios, { bpc_idade_minima: 65, bpc_condicao_unica_adulto: false });
  assert.ok(v.roteiros.every((r) => r.dados.every((d) => !/interno|estimar_/.test(d))), 'campo interno não vai para a tela');
  assert.ok(v.roteiros.find((r) => r.id === 'apostas').aviso);
  assert.doesNotMatch(JSON.stringify(v.roteiros), /estimar_|marcar_fora|registrar_|segurada_especial/, 'sem termo interno na tela');
});
