// A equipe no caso (item 101): FRENTES = tabela "Frentes da equipe" de referencias/roteamento.md; métodos existem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRENTES, METODO_DA_ETAPA, METODO_DO_BENEFICIO_NO_CALCULO, equipeDoCaso, metodoParaCaso } from '../../ferramentas/lib/escritorio/equipe.mjs';
import { ETAPAS, criarCaso, lerCaso, registrarChamadaIa } from '../../ferramentas/lib/escritorio/caso.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('equipe: FRENTES repete a tabela "Frentes da equipe" de referencias/roteamento.md (fonte única)', () => {
  const md = readFileSync(join(RAIZ, 'referencias', 'roteamento.md'), 'utf8');
  const bloco = md.split('### Frentes da equipe')[1].split('\n## ')[0];
  const linhas = bloco.split('\n').filter((l) => /^\| [A-ZÀ-Ú]/.test(l) && !l.startsWith('| Frente'));
  assert.equal(linhas.length, FRENTES.length);
  for (const [i, l] of linhas.entries()) {
    const [frente, agentes, entrega] = l.split('|').slice(1, 4).map((x) => x.trim());
    const f = FRENTES[i];
    assert.equal(frente, f.frente);
    for (const a of f.agentes) assert.ok(agentes.includes(a.split('-')[0]), `${f.frente}: ${a} não está na tabela`);
    for (const e of f.entregas) assert.ok(entrega.includes(e.replace(/^adv\//, '')), `${f.frente}: ${e} não está na tabela`);
    for (const et of f.etapas) assert.ok(ETAPAS.includes(et));
    for (const a of f.agentes) assert.ok(existsSync(join(RAIZ, 'agents', `${a}.md`)), `agente ${a} não existe`);
  }
});

test('equipe: cada método sugerido (lib e painel) existe em metodos/ e em skills/', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const doPainel = [...app.split('const METODOS_EQUIPE = [')[1].split('];')[0].matchAll(/\['([a-z-]+)'/g)].map((m) => m[1]);
  for (const m of new Set([...Object.values(METODO_DA_ETAPA), ...Object.values(METODO_DO_BENEFICIO_NO_CALCULO), ...doPainel])) {
    assert.ok(existsSync(join(RAIZ, 'metodos', `${m}.md`)), `metodos/${m}.md`);
    assert.ok(existsSync(join(RAIZ, 'skills', m, 'SKILL.md')), `skills/${m}`);
  }
  for (const e of ETAPAS) assert.ok(METODO_DA_ETAPA[e], `etapa ${e} sem método`);
});

test('equipe: entregas, chamadas e situação por frente; cálculo usa o método do benefício', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-equipe-'));
  try {
    const pasta = join(raiz, '2026-950-eq');
    criarCaso(pasta, { beneficio: 'bpc_loas', etapa: 'calculo' });
    mkdirSync(join(pasta, 'adv'), { recursive: true });
    writeFileSync(join(pasta, 'adv', 'triagem.md'), 'ok');
    registrarChamadaIa(pasta, { agente: 'triagem', modelo: 'sonnet', etapa: 'triagem' });
    const eq = equipeDoCaso(pasta, lerCaso(pasta));
    assert.equal(eq.metodo, 'bpc');
    assert.equal(metodoParaCaso({ etapa: 'calculo', beneficio_alvo: 'aposentadoria' }), 'planejamento');
    const entrada = eq.frentes.find((f) => f.frente === 'Entrada');
    assert.equal(entrada.situacao, 'passou');
    assert.equal(entrada.chamadas, 1);
    assert.equal(entrada.ultima.modelo, 'sonnet');
    assert.deepEqual(entrada.entregas.map((e) => e.existe), [false, true]);
    assert.equal(eq.frentes.find((f) => f.frente === 'Números').situacao, 'agora');
    assert.equal(eq.frentes.find((f) => f.frente === 'Peça').situacao, 'adiante');
    assert.equal(eq.revisao, null);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('pedidos à equipe: registrar, listar abertos com o texto para a sessão, fechar uma vez só; lista igual à do painel web', async () => {
  const { registrarPedido, fecharPedido, pedidosAbertos, METODOS_DA_EQUIPE } = await import('../../ferramentas/lib/escritorio/equipe.mjs');
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const doPainel = [...app.split('const METODOS_EQUIPE = [')[1].split('];')[0].matchAll(/\['([a-z-]+)'/g)].map((m) => m[1]);
  assert.deepEqual(doPainel, METODOS_DA_EQUIPE);
  const esc = mkdtempSync(join(tmpdir(), 'adv-pedidos-'));
  try {
    const pasta = join(esc, 'casos', '2026-951-ped');
    criarCaso(pasta, { beneficio: 'aposentadoria' });
    assert.throws(() => registrarPedido(pasta, { metodo: 'inventado', por: 'Ana' }), /inválido/);
    assert.throws(() => registrarPedido(pasta, { metodo: 'triagem' }), /quem pediu/);
    const x = registrarPedido(pasta, { metodo: 'triagem', texto: '  refazer   a triagem ', por: 'Ana' });
    assert.equal(x.texto, 'refazer a triagem');
    const ab = pedidosAbertos(esc);
    assert.equal(ab.length, 1);
    assert.match(ab[0].para_sessao, new RegExp(`--caso ${pasta} --id ${x.id} --feito`));
    assert.equal(fecharPedido(pasta, { id: x.id, estado: 'feito', por: 'ADV' }).estado, 'feito');
    assert.throws(() => fecharPedido(pasta, { id: x.id, estado: 'cancelado', por: 'Ana' }), /já está feito/);
    assert.equal(pedidosAbertos(esc).length, 0);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('pedidos: a equipe (método) ou um especialista por vez; lista de especialistas igual à do painel web', async () => {
  const { registrarPedido, textoDoPedido, AGENTES_DA_EQUIPE } = await import('../../ferramentas/lib/escritorio/equipe.mjs');
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const doPainel = [...app.split('const AGENTES_EQUIPE = [')[1].split('];')[0].matchAll(/\['([a-z-]+)'/g)].map((m) => m[1]);
  assert.deepEqual(doPainel, AGENTES_DA_EQUIPE);
  for (const a of AGENTES_DA_EQUIPE) assert.ok(existsSync(join(RAIZ, 'agents', `${a}.md`)), `agente ${a}`);
  assert.equal(AGENTES_DA_EQUIPE.length, readdirSync(join(RAIZ, 'agents')).filter((f) => f.endsWith('.md')).length, 'todo agente pode ser chamado sozinho');
  const esc = mkdtempSync(join(tmpdir(), 'adv-pedidos-ag-'));
  try {
    const pasta = join(esc, 'casos', '2026-952-ag');
    criarCaso(pasta, { beneficio: 'aposentadoria' });
    assert.throws(() => registrarPedido(pasta, { agente: 'inventado', por: 'Ana' }), /Especialista "inventado" inválido/);
    assert.throws(() => registrarPedido(pasta, { metodo: 'triagem', agente: 'calculista', por: 'Ana' }), /só um/);
    const x = registrarPedido(pasta, { agente: 'calculista', texto: 'refazer com a DER de hoje', por: 'Ana' });
    assert.equal(x.agente, 'calculista');
    assert.equal(x.metodo, undefined);
    const t = textoDoPedido(x, 'casos/2026-952-ag');
    assert.match(t, /só o especialista adv:calculista \(chame apenas esse agente, sem coordenar a equipe nem chamar outros\) no caso casos\/2026-952-ag: refazer/);
    assert.match(textoDoPedido(registrarPedido(pasta, { metodo: 'triagem', por: 'Ana' }), 'c'), /método triagem no caso c\./);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
