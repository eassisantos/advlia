// Automações (Lote C; referencias/automacoes.md): a IA anda até o próximo portão e para. O passo organiza a entrada,
// avança a etapa com a entrega pronta e o portão liberado, e deixa pedidos (documentos, etapa sem entrega, correção
// depois da revisão), sem repetir, respeitando "assumir", o teto de gasto e o tempo para a pasta assentar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarCaso, lerCaso, alterarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { decidirPortao } from '../../ferramentas/lib/escritorio/portoes.mjs';
import { registrarPedido } from '../../ferramentas/lib/escritorio/equipe.mjs';
import { passoDasAutomacoes, configDasAutomacoes, mudarConfig, GATILHOS, LIMITES_AUTOMACAO, ETAPAS_DA_IA, CORRECOES_AUTOMATICAS } from '../../ferramentas/lib/escritorio/automacoes.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const POR = 'Advogada responsável (fictício)';
const LIGADO = { ligado: true, assentar_min: 0 };
function escritorio() {
  const esc = mkdtempSync(join(tmpdir(), 'adv-automacoes-'));
  mkdirSync(join(esc, 'casos'), { recursive: true });
  return esc;
}
function novoCaso(esc, id, etapa, beneficio = 'aposentadoria') {
  const p = join(esc, 'casos', id);
  criarCaso(p, { beneficio, apelido: `${id} (fictício)`, etapa });
  return p;
}
const escrever = (p, rel, t = 'x\n') => { mkdirSync(dirname(join(p, rel)), { recursive: true }); writeFileSync(join(p, rel), t); };
const pedidos = (p) => (lerCaso(p).pedidos || []).filter((x) => x.estado === 'aberto');

test('automações: a lib bate com referencias/automacoes.md (gatilhos, limites, etapas da IA)', () => {
  const ref = readFileSync(join(RAIZ, 'referencias', 'automacoes.md'), 'utf8');
  for (const g of GATILHOS) assert.match(ref, new RegExp(`\`${g.id}\``), `gatilho ${g.id}`);
  for (const [k, v] of Object.entries(LIMITES_AUTOMACAO)) assert.match(ref, new RegExp(`\`${k}\`[^\\n]*\\b${v}\\b`), `limite ${k}`);
  assert.ok(ref.includes(ETAPAS_DA_IA.join(', ')), 'etapas da IA');
  assert.match(ref, new RegExp(`volta ${CORRECOES_AUTOMATICAS === 1 ? 'uma vez' : `${CORRECOES_AUTOMATICAS} vezes`}`));
});

test('automações: desligadas por padrão; config valida gatilhos e tetos', () => {
  assert.equal(configDasAutomacoes({}).ligado, false);
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-001-ana', 'triagem');
    const r = passoDasAutomacoes(esc, {});
    assert.deepEqual([r.ligado, r.feito.length, r.para_rodar.length], [false, 0, 0]);
    assert.equal(pedidos(p).length, 0);
  } finally { rmSync(esc, { recursive: true, force: true }); }
  const c = mudarConfig({}, { ligar: true, gatilhos: 'documentos=nao', tetoDia: '15,5' });
  assert.deepEqual([c.ligado, c.gatilhos.documentos, c.teto_dia_usd], [true, false, 15.5]);
  assert.throws(() => mudarConfig({}, { gatilhos: 'inventado=sim' }), /desconhecido/);
  assert.throws(() => mudarConfig({}, { gatilhos: 'etapas=talvez' }), /sim ou/);
  assert.throws(() => mudarConfig({}, { tetoDia: '-1' }), /entre 0 e 1000/);
  assert.throws(() => mudarConfig({}, { ligar: true, desligar: true }), /não os dois/);
});

test('automações: etapa sem entrega vira pedido do método da etapa, uma vez; com a entrega, avança até o portão e para', () => {
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-002-bia', 'triagem');
    const r1 = passoDasAutomacoes(esc, { config: LIGADO });
    assert.deepEqual(pedidos(p).map((x) => [x.metodo, x.origem]), [['triagem', 'automacao']]);
    assert.equal(r1.para_rodar.length, 1);
    const r2 = passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(pedidos(p).length, 1, 'não repete enquanto o pedido está aberto');
    assert.equal(r2.para_rodar.length, 1, 'o aberto continua na lista para o executor');
    // A sessão fez a triagem e fechou o pedido: avança para a viabilidade e pede o método dela.
    alterarCaso(p, (c) => { c.pedidos[0].estado = 'feito'; });
    escrever(p, 'adv/triagem.md');
    passoDasAutomacoes(esc, { config: LIGADO, agora: Date.now() + 2000 });
    assert.equal(lerCaso(p).etapa, 'viabilidade');
    assert.equal(lerCaso(p).historico.at(-1).por, 'ADV (automação)');
    // Viabilidade pronta: para no portão 1 até a advogada decidir.
    alterarCaso(p, (c) => { for (const x of c.pedidos) x.estado = 'feito'; });
    escrever(p, 'adv/viabilidade.md');
    const r3 = passoDasAutomacoes(esc, { config: LIGADO, agora: Date.now() + 2000 });
    assert.equal(lerCaso(p).etapa, 'viabilidade');
    assert.equal(pedidos(p).length, 0, 'com a entrega pronta e o portão pendente, não pede nada');
    assert.equal(r3.para_rodar.length, 0);
    decidirPortao(p, { portao: 1, decisao: 'aceitar', por: POR });
    passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(lerCaso(p).etapa, 'contratacao', 'a decisão no portão é o gatilho da etapa seguinte');
    // Contratação pronta, mas o cliente ainda não assinou: não avança.
    alterarCaso(p, (c) => { for (const x of c.pedidos || []) x.estado = 'feito'; });
    escrever(p, 'adv/contratacao.md');
    passoDasAutomacoes(esc, { config: LIGADO, agora: Date.now() + 2000 });
    assert.equal(lerCaso(p).etapa, 'contratacao');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('automações: sem mudança na pasta, o mesmo pedido não volta (a IA já tentou e parou)', () => {
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-003-caio', 'calculo');
    passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(pedidos(p)[0].metodo, 'planejamento');
    alterarCaso(p, (c) => { c.pedidos[0].estado = 'feito'; });   // rodou, mas não gravou o cálculo (faltou documento)
    passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(pedidos(p).length, 0);
    escrever(p, 'documentos/02-cnis/cnis.pdf');                   // chegou o que faltava
    // O relógio dos arquivos pode ficar uns milissegundos à frente do Date.now(): sem a folga, o arquivo recém-escrito
    // às vezes ainda não "assentou" e o teste falhava de vez em quando (04/12/2026).
    passoDasAutomacoes(esc, { config: LIGADO, agora: Date.now() + 2000 });
    assert.equal(pedidos(p).length, 1);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('automações: documento recebido só depois de assentar; gatilho desligado não pede', () => {
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-004-dani', 'documentos', 'bpc_loas');
    escrever(p, 'documentos/00-recebidos/foto.jpg');
    passoDasAutomacoes(esc, { config: { ligado: true, assentar_min: 2 } });
    assert.equal(pedidos(p).length, 0, 'chegou agora: espera assentar');
    passoDasAutomacoes(esc, { config: { ...LIGADO, gatilhos: { documentos: false, etapas: false } } });
    assert.equal(pedidos(p).length, 0, 'gatilhos desligados');
    const antes = (Date.now() - 5 * 60_000) / 1000;
    utimesSync(join(p, 'documentos/00-recebidos/foto.jpg'), antes, antes);
    passoDasAutomacoes(esc, { config: { ligado: true, assentar_min: 2 } });
    assert.deepEqual(pedidos(p).map((x) => x.metodo), ['analisar-documentos']);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('automações: etapa assumida pela advogada fica parada; devolução para a IA entra na lista do executor', () => {
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-005-edu', 'estrategia');
    escrever(p, 'adv/estrategia.md', '# Estratégia (fictício)\n');
    decidirPortao(p, { portao: 2, decisao: 'assumir', por: POR });
    const r1 = passoDasAutomacoes(esc, { config: LIGADO });
    assert.deepEqual([pedidos(p).length, r1.para_rodar.length, lerCaso(p).etapa], [0, 0, 'estrategia']);
    decidirPortao(p, { portao: 2, decisao: 'devolver', por: POR, motivo: 'rever a regra de transição' });
    const r2 = passoDasAutomacoes(esc, { config: LIGADO });
    assert.deepEqual(r2.para_rodar.map((x) => [x.agente, x.origem]), [['estrategista', 'devolucao']]);
    const r3 = passoDasAutomacoes(esc, { config: { ...LIGADO, gatilhos: { devolucoes: false } } });
    assert.equal(r3.para_rodar.length, 0, 'com o gatilho desligado, a devolução espera alguém rodar pelo painel');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('automações: etapa assumida — o revisor opina quando a advogada muda o texto, uma vez por conteúdo, sem mexer no portão', () => {
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-008-hel', 'estrategia');
    escrever(p, 'adv/estrategia.md', '# Estratégia (fictício)\n');
    decidirPortao(p, { portao: 2, decisao: 'assumir', por: POR });
    passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(pedidos(p).length, 0, 'acabou de assumir: nada mudou ainda');
    escrever(p, 'adv/estrategia.md', '# Estratégia reescrita pela advogada (fictício)\n');
    const r = passoDasAutomacoes(esc, { config: LIGADO, agora: Date.now() + 2000 });
    assert.deepEqual(pedidos(p).map((x) => [x.agente, x.origem]), [['revisor', 'automacao']]);
    assert.match(pedidos(p)[0].texto, /opiniao-do-revisor\.md/);
    assert.equal(r.para_rodar.length, 1);
    alterarCaso(p, (c) => { c.pedidos[0].estado = 'feito'; });
    passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(pedidos(p).length, 0, 'o mesmo conteúdo não pede de novo');
    assert.equal(lerCaso(p).etapa, 'estrategia', 'assumida: não avança');
    passoDasAutomacoes(esc, { config: { ...LIGADO, gatilhos: { revisao: false } } });
    escrever(p, 'adv/estrategia.md', '# Outra versão (fictício)\n');
    passoDasAutomacoes(esc, { config: { ...LIGADO, gatilhos: { revisao: false } } });
    assert.equal(pedidos(p).length, 0, 'gatilho desligado: sem opinião');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('automações: teto do dia e do caso pausam os pedidos de IA; a pausa fica para o sino', async () => {
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-006-fe', 'triagem');
    registrarPedido(p, { metodo: 'triagem', por: 'ADV (automação)', origem: 'automacao' });
    const pasta = join(esc, '.painel-web', 'execucoes');
    mkdirSync(pasta, { recursive: true });
    const hoje = new Date().toISOString();
    writeFileSync(join(pasta, 'x-000000000001.json'), JSON.stringify({ id: 'x-000000000001', automatico: true, caso: '2026-006-fe', custo_usd: 9, criada_em: hoje }));
    const r1 = passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(r1.para_rodar.length, 0);
    assert.match(r1.pausado, /teto do caso/);
    writeFileSync(join(pasta, 'x-000000000002.json'), JSON.stringify({ id: 'x-000000000002', automatico: true, caso: 'outro', custo_usd: 15, criada_em: hoje }));
    writeFileSync(join(pasta, 'x-000000000003.json'), JSON.stringify({ id: 'x-000000000003', automatico: false, caso: 'outro', custo_usd: 99, criada_em: hoje }));
    const r2 = passoDasAutomacoes(esc, { config: LIGADO });
    assert.match(r2.pausado, /teto do dia/);
    assert.equal(r2.gasto.total_usd, 24, 'só conta o gasto automático');
    // A pausa fica guardada para o sino da advogada (o painel recebe só se a automação está ligada e é de hoje).
    const { lerEstado } = await import('../../ferramentas/lib/escritorio/automacoes.mjs');
    assert.match(lerEstado(esc).pausado.motivo, /teto do dia/);
    const { configDoEscritorio } = await import('../../ferramentas/lib/escritorio/painel-web.mjs');
    assert.match(configDoEscritorio({ automacoes: LIGADO }, esc).automacoes.pausado.motivo, /teto do dia/);
    assert.equal(configDoEscritorio({ automacoes: {} }, esc).automacoes.pausado, null, 'desligada: sem aviso');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('automações: revisão reprovada volta uma vez ao redator; a peça mudou, revisa de novo; reprovou de novo, para', () => {
  const esc = escritorio();
  try {
    const p = novoCaso(esc, '2026-007-gil', 'revisao');
    escrever(p, 'adv/pecas/peticao.md', 'Peça (fictício)\n');
    const antes = (Date.now() - 60_000) / 1000;
    utimesSync(join(p, 'adv/pecas/peticao.md'), antes, antes);
    escrever(p, 'adv/revisao.md', '# Revisão\n\n## Correções\n1. [redator · fatos] data errada\n\nVEREDITO: REPROVADO\n');
    passoDasAutomacoes(esc, { config: LIGADO, agora: Date.now() + 2000 });
    assert.deepEqual(pedidos(p).map((x) => x.agente), ['redator']);
    alterarCaso(p, (c) => { c.pedidos[0].estado = 'feito'; });
    escrever(p, 'adv/pecas/peticao.md', 'Peça corrigida (fictício)\n');   // o redator corrigiu: a peça ficou mais nova
    passoDasAutomacoes(esc, { config: LIGADO });
    assert.deepEqual(pedidos(p).map((x) => x.metodo), ['revisar']);
    alterarCaso(p, (c) => { for (const x of c.pedidos) x.estado = 'feito'; });
    escrever(p, 'adv/revisao.md', '# Revisão\n\n## Correções\n1. [redator · fatos] ainda errada\n\nVEREDITO: REPROVADO\n');
    passoDasAutomacoes(esc, { config: LIGADO });
    assert.equal(pedidos(p).length, 0, 'segunda reprovação: fica para a advogada no portão 3');
    assert.equal(lerCaso(p).etapa, 'revisao');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('automações: pasta de cliente na entrada vira caso; --seco não mexe em nada', () => {
  const esc = escritorio();
  try {
    escrever(esc, '00-entrada/Joana Teste (fictício) - BPC/rg.pdf');
    // `agora` um minuto à frente: o mtime do arquivo pode ficar uns ms adiante do relógio (o assentamento não pode dar negativo).
    const agora = Date.now() + 60_000;
    const s = passoDasAutomacoes(esc, { config: LIGADO, seco: true, agora });
    assert.equal(s.feito[0].tipo, 'organizar');
    assert.equal(readFileSync(join(esc, '00-entrada/Joana Teste (fictício) - BPC/rg.pdf'), 'utf8'), 'x\n');
    const r = passoDasAutomacoes(esc, { config: LIGADO, agora });
    assert.equal(r.feito[0].casos_criados, 1);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('auditoria de 05/12/2026: o teto por caso não passa do teto do dia', async () => {
  const { mudarConfig, configDasAutomacoes } = await import('../../ferramentas/lib/escritorio/automacoes.mjs');
  const atual = configDasAutomacoes({});
  assert.throws(() => mudarConfig(atual, { tetoDia: '1', tetoCaso: '50' }), /não pode passar do teto por dia/);
  assert.throws(() => mudarConfig(atual, { tetoCaso: String(atual.teto_dia_usd + 1) }), /não pode passar/);
  assert.equal(mudarConfig(atual, { tetoDia: '10', tetoCaso: '10' }).teto_caso_dia_usd, 10);
  assert.ok(mudarConfig(atual, { ligar: true }).ligado, 'ligar sem mexer nos tetos continua valendo');
});
