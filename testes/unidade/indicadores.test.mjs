// Indicadores de eficácia (prazos) e efetividade (desfecho): calculados de casos fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { criarCaso, alterarCaso, lerCaso, registrarDesfecho, registrarChamadaIa, verificarCaso, DESFECHOS } from '../../ferramentas/lib/escritorio/caso.mjs';
import { medirPrazos, medirDesfechos, medirBola, medirIa, AMOSTRA_MINIMA, BOLA_PADRAO, DONOS } from '../../ferramentas/lib/escritorio/indicadores.mjs';
import { medirProducao, passagens, regrasDaLinha } from '../../ferramentas/lib/escritorio/producao.mjs';
import { spawnSync } from 'node:child_process';
import { producaoEmTexto } from '../../ferramentas/comandos/producao.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA = '2026-12-01';
const DESDE = '2026-09-02'; // 90 dias antes

function novo(esc, id, ajuste, beneficio = 'bpc_loas') {
  const pasta = join(esc, 'casos', id);
  criarCaso(pasta, { beneficio, apelido: `${id} (fictício)` });
  alterarCaso(pasta, ajuste);
  return pasta;
}
const prazo = (descricao, vencimento, interno, extra = {}) => ({ descricao, vencimento, interno, cumprido: false, conferido_por: 'Dra. Teste', ...extra });

test('prazos: no interno, no fatal, perdidos (cumprido tarde e vencido aberto), abertos e sem conferência', () => {
  const casos = [{
    id: 'c1', apelido: 'Caso 1 (fictício)',
    prazos: [
      prazo('A', '2026-11-20', '2026-11-18', { cumprido: true, cumprido_em: '2026-11-17' }),   // no interno
      prazo('B', '2026-11-20', '2026-11-18', { cumprido: true, cumprido_em: '2026-11-20' }),   // no fatal (último dia)
      prazo('C', '2026-11-10', '2026-11-06', { cumprido: true, cumprido_em: '2026-11-11' }),   // cumprido depois do fatal
      prazo('D', '2026-11-15', '2026-11-12'),                                                  // vencido sem cumprir
      prazo('E', '2026-12-10', '2026-12-08', { conferido_por: '' }),                            // aberto, sem conferência
      prazo('F', '2026-12-01', '2026-11-27'),                                                  // vence hoje: ainda aberto
      prazo('G', '2026-10-05', '2026-10-01', { cumprido: true }),                              // cumprido sem data
      prazo('H', '2026-08-01', '2026-07-30', { cumprido: true, cumprido_em: '2026-08-05' }),   // antes da janela: ignorado
    ],
  }];
  const r = medirPrazos(casos, { desde: DESDE, data: DATA });
  assert.deepEqual({ i: r.no_interno, f: r.no_fatal, p: r.perdidos, a: r.abertos, sc: r.sem_conferencia, sd: r.sem_data }, { i: 1, f: 1, p: 2, a: 2, sc: 1, sd: 1 });
  assert.equal(r.n, 4);
  assert.equal(r.taxa_no_prazo, 50);
  assert.equal(r.taxa_no_interno, 25);
  assert.equal(r.meta_perdidos, 0);
  assert.deepEqual(r.perdidos_lista.map((x) => x.descricao).sort(), ['C', 'D']);
});

test('prazos: sem prazo encerrado não inventa taxa', () => {
  const r = medirPrazos([{ id: 'x', prazos: [prazo('A', '2026-12-20', '2026-12-16')] }], { desde: DESDE, data: DATA });
  assert.equal(r.n, 0);
  assert.equal(r.taxa_no_prazo, null);
  assert.equal(r.abertos, 1);
});

test('desfechos: taxa de êxito, neutros fora da base, por benefício, valor e encerrados sem desfecho', () => {
  const d = (resultado, em = '2026-11-10', valor) => ({ etapa: 'encerrado', beneficio_alvo: 'bpc_loas', desfecho: { resultado, em, ...(valor !== undefined ? { valor } : {}) } });
  const casos = [
    d('concedido', '2026-11-10', 10000), d('procedente', '2026-11-11', 5000.5), d('acordo'),
    d('parcial', '2026-11-12', 2000), d('indeferido'), d('improcedente'),
    d('desistencia'), d('arquivado'),
    d('concedido', '2026-05-01', 99999),                                   // fora da janela
    { etapa: 'encerrado', beneficio_alvo: 'salario_maternidade' },        // encerrado sem desfecho
    { etapa: 'redacao', beneficio_alvo: 'bpc_loas' },                      // em andamento: não conta
  ];
  const r = medirDesfechos(casos, { desde: DESDE, data: DATA });
  assert.equal(r.base, 6);
  assert.deepEqual({ f: r.favoraveis, p: r.parciais, d: r.desfavoraveis, n: r.neutros }, { f: 3, p: 1, d: 2, n: 2 });
  assert.equal(r.total, 8);
  assert.equal(r.taxa_exito, 50);
  assert.equal(r.amostra_pequena, true);
  assert.ok(r.base < AMOSTRA_MINIMA);
  assert.equal(r.valor_recuperado, 17000.5);            // favoráveis e parcial com valor; desfavorável não soma
  assert.equal(r.casos_com_valor, 3);
  assert.equal(r.encerrados_sem_desfecho, 1);
  assert.equal(r.por_beneficio[0].beneficio, 'bpc_loas');
  assert.equal(r.por_beneficio[0].base, 6);
});

test('desfechos: sem registro não inventa taxa; amostra grande deixa de ser pequena', () => {
  assert.equal(medirDesfechos([], { desde: DESDE, data: DATA }).taxa_exito, null);
  const muitos = Array.from({ length: AMOSTRA_MINIMA }, () => ({ etapa: 'encerrado', desfecho: { resultado: 'concedido', em: '2026-11-01' } }));
  const r = medirDesfechos(muitos, { desde: DESDE, data: DATA });
  assert.equal(r.taxa_exito, 100);
  assert.equal(r.amostra_pequena, false);
});

test('registrarDesfecho: grava, anota na linha do tempo e recusa resultado ou valor inválido', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-desfecho-'));
  try {
    const pasta = novo(esc, '2026-010-desf', () => {});
    assert.throws(() => registrarDesfecho(pasta, { resultado: 'ganhou' }), /inválido/);
    assert.throws(() => registrarDesfecho(pasta, { resultado: 'concedido', valor: '-5' }), /Valor inválido/);
    assert.throws(() => registrarDesfecho(pasta, { resultado: 'concedido', valor: 'abc' }), /Valor inválido/);
    const d = registrarDesfecho(pasta, { resultado: 'concedido', em: '2026-11-30', valor: '12345,67', nota: 'primeira prestação em 12/2026', por: 'Dra. Teste' });
    assert.deepEqual({ r: d.resultado, em: d.em, v: d.valor }, { r: 'concedido', em: '2026-11-30', v: 12345.67 });
    const c = lerCaso(pasta);
    assert.equal(c.desfecho.resultado, 'concedido');
    assert.ok(c.anotacoes.some((x) => /^Desfecho: concedido \(R\$ 12345,67\)/.test(x.texto)), 'sem anotação do desfecho');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('verificar: caso encerrado sem desfecho gera aviso (não erro)', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-desfecho-'));
  try {
    const pasta = novo(esc, '2026-011-enc', (c) => { c.etapa = 'encerrado'; });
    const v = verificarCaso(pasta, { data: DATA });
    assert.ok(v.avisos.some((a) => /encerrado sem desfecho/.test(a)));
    registrarDesfecho(pasta, { resultado: 'desistencia' });
    assert.ok(!verificarCaso(pasta, { data: DATA }).avisos.some((a) => /encerrado sem desfecho/.test(a)));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('producao: os indicadores entram na medição e no texto', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-ind-'));
  try {
    novo(esc, '2026-020-a', (c) => {
      c.etapa = 'encerrado';
      c.prazos = [prazo('Recurso', '2026-11-20', '2026-11-18', { cumprido: true, cumprido_em: '2026-11-18' }), prazo('Exigência', '2026-11-15', '2026-11-12')];
      c.desfecho = { resultado: 'concedido', em: '2026-11-25', valor: 3000 };
    });
    const m = medirProducao(esc, { data: DATA, janela: 90 });
    assert.equal(m.prazos.perdidos, 1);
    assert.equal(m.prazos.no_interno, 1);
    assert.equal(m.desfechos.favoraveis, 1);
    const txt = producaoEmTexto(m);
    assert.match(txt, /Eficácia \(prazos\): 50% no prazo/);
    assert.match(txt, /perdidos: 1/);
    assert.match(txt, /PERDIDO: .*Exigência/);
    assert.match(txt, /Efetividade \(desfecho\): 100% de êxito .*amostra pequena/);
    assert.match(txt, /R\$ 3000,00/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('documentação: cada resultado de desfecho está descrito em referencias/producao.md', () => {
  const ref = readFileSync(join(RAIZ, 'referencias/producao.md'), 'utf8');
  for (const k of Object.keys(DESFECHOS)) assert.ok(ref.includes(`\`${k}\``), `producao.md não descreve o desfecho ${k}`);
});

const h = (data, de, para) => ({ data, de, para, nota: '' });
const CASOS_BOLA = [
  // 4 d na equipe (contato), 10 d com a advogada (viabilidade), 16 d na equipe (redação, aberta)
  { id: 'c1', apelido: 'C1', etapa: 'redacao', criado_em: '2026-11-01', historico: [h('2026-11-05', 'contato', 'viabilidade'), h('2026-11-15', 'viabilidade', 'redacao')] },
  // protocolo aberto há 11 dias: com a advogada
  { id: 'c2', apelido: 'C2', etapa: 'protocolo', criado_em: '2026-11-20', historico: [] },
  // documentos aberto há 5 dias: com o cliente
  { id: 'c3', apelido: 'C3', etapa: 'documentos', criado_em: '2026-11-26', historico: [] },
  // acompanhamento há 30 dias: terceiros
  { id: 'c4', apelido: 'C4', etapa: 'acompanhamento', criado_em: '2026-11-01', historico: [h('2026-11-01', 'protocolo', 'acompanhamento')] },
  // encerrado: sem dono, fora da conta
  { id: 'c5', apelido: 'C5', etapa: 'encerrado', criado_em: '2026-10-01', historico: [h('2026-10-10', 'contato', 'encerrado')] },
];

test('bola: dias-caso por dono (equipe, advogada, cliente, terceiros) e quem espera a advogada', () => {
  const r = medirBola(CASOS_BOLA, { desde: DESDE, data: DATA, passagens });
  const por = Object.fromEntries(r.por_dono.map((d) => [d.dono, d]));
  assert.deepEqual(DONOS, r.por_dono.map((d) => d.dono));
  assert.equal(por.advogada.dias, 10 + 11);                  // viabilidade de c1 + protocolo de c2
  assert.equal(por.cliente.dias, 5);
  assert.equal(por.terceiros.dias, 30);
  assert.equal(por.equipe.dias, 4 + 16 + 9);                 // c1 contato e redação; c5 contato (9 d) antes de encerrar
  assert.equal(r.total_dias, 21 + 5 + 30 + 29);
  assert.equal(por.advogada.casos, 2);
  assert.equal(por.advogada.pct, Math.round((21 / 85) * 100));
  // só c2 está HOJE numa etapa da advogada; c1 já passou
  assert.deepEqual(r.parados_na_advogada.map((x) => [x.id, x.etapa, x.dias]), [['c2', 'protocolo', 11]]);
});

test('bola: a janela recorta o tempo e a política do escritório muda o dono', () => {
  const recorte = medirBola(CASOS_BOLA, { desde: '2026-11-10', data: DATA, passagens });
  assert.equal(recorte.por_dono.find((d) => d.dono === 'advogada').dias, 5 + 11);   // viabilidade de c1: só de 10 a 15/11
  assert.equal(recorte.por_dono.find((d) => d.dono === 'terceiros').dias, 21);
  const politica = { ...BOLA_PADRAO, documentos: 'equipe', protocolo: 'cliente' };
  const outra = medirBola(CASOS_BOLA, { desde: DESDE, data: DATA, passagens, politica });
  assert.equal(outra.por_dono.find((d) => d.dono === 'cliente').dias, 11);
  assert.deepEqual(outra.parados_na_advogada, []);
  assert.equal(regrasDaLinha({ producao: { bola: { documentos: 'equipe' } } }).bola.documentos, 'equipe');
  assert.equal(regrasDaLinha({}).bola.documentos, 'cliente');
  assert.equal(medirBola([], { desde: DESDE, data: DATA, passagens }).por_dono[0].pct, null);
});

test('IA: chamadas por modelo, agente e etapa na janela; sem registro não inventa percentual', () => {
  const ia = (em, agente, modelo, etapa) => ({ em, agente, modelo, etapa });
  const casos = [
    { id: 'a', ia: [ia('2026-11-10', 'redator', 'opus', 'redacao'), ia('2026-11-11', 'redator', 'opus', 'redacao'), ia('2026-11-12', 'triagem', 'sonnet', 'triagem'), ia('2026-05-01', 'redator', 'opus', 'redacao')] },
    { id: 'b', ia: [ia('2026-11-20', 'relacionamento', 'haiku', 'documentos')] },
    { id: 'c' },
  ];
  const r = medirIa(casos, { desde: DESDE, data: DATA });
  assert.equal(r.total, 4);
  assert.equal(r.casos_com_registro, 2);
  assert.deepEqual(r.por_modelo, { opus: 2, sonnet: 1, haiku: 1 });
  assert.equal(r.pct_opus, 50);
  assert.equal(r.por_agente[0].agente, 'redator');
  assert.deepEqual(r.por_agente[0].modelos, { opus: 2 });
  assert.equal(r.por_etapa.redacao, 2);
  const vazio = medirIa([{ id: 'x' }], { desde: DESDE, data: DATA });
  assert.equal(vazio.total, 0);
  assert.equal(vazio.pct_opus, null);
});

test('registrarChamadaIa: grava no caso, usa a etapa atual e recusa agente, modelo ou etapa inválidos', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-ia-'));
  try {
    const pasta = novo(esc, '2026-030-ia', (c) => { c.etapa = 'redacao'; });
    assert.throws(() => registrarChamadaIa(pasta, { agente: 'Redator!', modelo: 'opus' }), /Agente inválido/);
    assert.throws(() => registrarChamadaIa(pasta, { agente: 'redator', modelo: 'gpt' }), /Modelo "gpt" inválido/);
    assert.throws(() => registrarChamadaIa(pasta, { agente: 'redator', modelo: 'opus', etapa: 'marte' }), /desconhecida/);
    const x = registrarChamadaIa(pasta, { agente: 'redator', modelo: 'opus' });
    assert.deepEqual({ a: x.agente, m: x.modelo, e: x.etapa }, { a: 'redator', m: 'opus', e: 'redacao' });
    for (let i = 0; i < 305; i++) registrarChamadaIa(pasta, { agente: 'triagem', modelo: 'sonnet', etapa: 'triagem' });
    assert.equal(lerCaso(pasta).ia.length, 300);          // guarda só as últimas 300
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('producao: bola e IA entram na medição e no texto; adv config --bola grava e preserva metas e limites', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-bola-'));
  const casa = mkdtempSync(join(tmpdir(), 'adv-home-'));
  try {
    novo(esc, '2026-040-b', (c) => { c.etapa = 'protocolo'; c.criado_em = '2026-11-20'; c.historico = []; c.ia = [{ em: '2026-11-25', agente: 'redator', modelo: 'opus', etapa: 'redacao' }]; });
    const m = medirProducao(esc, { data: DATA, janela: 90 });
    assert.equal(m.bola.parados_na_advogada[0].etapa, 'protocolo');
    assert.equal(m.ia.por_modelo.opus, 1);
    const txt = producaoEmTexto(m);
    assert.match(txt, /Eficiência \(onde os casos esperam, 90 dias, 11 dias-caso\): advogada 100% \(11 dias, 1 caso\(s\)\)/);
    assert.match(txt, /Esperando a advogada: .* \(protocolo, 11 dias\)/);
    assert.match(txt, /Chamadas de IA registradas: 1 em 1 caso\(s\) · opus 1 \(100% opus\)\. Conta chamadas, não custo\./);
    // config: --bola grava ao lado das metas e dos limites, sem apagá-los
    const adv = (...a) => spawnSync(process.execPath, [join(RAIZ, 'ferramentas/adv.mjs'), 'config', ...a], { env: { ...process.env, HOME: casa }, encoding: 'utf8' });
    assert.equal(adv('--meta', 'redacao=4').status, 0);
    assert.equal(adv('--bola', 'documentos=equipe,contratacao=cliente').status, 0);
    const cfg = JSON.parse(readFileSync(join(casa, '.config/adv/config.json'), 'utf8')).producao;
    assert.deepEqual(cfg, { metas: { redacao: 4 }, limites: {}, bola: { documentos: 'equipe', contratacao: 'cliente' } });
    assert.equal(adv('--bola', 'documentos=padrao').status, 0);
    assert.deepEqual(JSON.parse(readFileSync(join(casa, '.config/adv/config.json'), 'utf8')).producao.bola, { contratacao: 'cliente' });
    const ruim = adv('--bola', 'redacao=marte');
    assert.notEqual(ruim.status, 0);
    assert.match(ruim.stderr, /--bola: use/);
  } finally { rmSync(esc, { recursive: true, force: true }); rmSync(casa, { recursive: true, force: true }); }
});

test('documentação: política de bola e modelos citados em referencias/producao.md e roteamento.md', () => {
  const ref = readFileSync(join(RAIZ, 'referencias/producao.md'), 'utf8');
  for (const [etapa, dono] of Object.entries(BOLA_PADRAO)) if (dono) assert.ok(ref.includes(etapa) || etapa === 'encerrado', `producao.md não cita a etapa ${etapa}`);
  for (const d of DONOS) assert.ok(ref.includes(`\`${d}\``), `producao.md não descreve o dono ${d}`);
  assert.ok(readFileSync(join(RAIZ, 'referencias/roteamento.md'), 'utf8').includes('adv caso agente'));
});
