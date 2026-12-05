// Linha de produção: casos por etapa x limite, tempo na etapa x meta, tempo médio, vazão, retrabalho e gargalo,
// calculados do histórico dos casos (fictícios). Metas e limites: fonte única com referencias/producao.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { criarCaso, alterarCaso, ETAPAS } from '../../ferramentas/lib/escritorio/caso.mjs';
import { medirProducao, casosDaEtapa, regrasDaLinha, entradaNaEtapa, METAS_PADRAO, LIMITES_PADRAO } from '../../ferramentas/lib/escritorio/producao.mjs';
import { percentil } from '../../ferramentas/lib/escritorio/producao.mjs';
import { relatorioDoDia, relatorioEmMarkdown } from '../../ferramentas/lib/escritorio/dia.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Caso fictício com a etapa atual e o histórico de passagens [data, de, para]. */
function caso(esc, id, etapa, historico, criado = '2026-10-01') {
  const pasta = join(esc, 'casos', id);
  criarCaso(pasta, { beneficio: 'bpc_loas', apelido: `${id} (fictício)` });
  alterarCaso(pasta, (c) => { c.etapa = etapa; c.criado_em = criado; c.historico = historico.map(([data, de, para]) => ({ data, de, para, nota: '' })); });
  return pasta;
}

test('produção: meta, limite, tempo médio, vazão, retrabalho na revisão e gargalo', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-producao-'));
  try {
    // 6 casos em redação (limite 5): fila acima do limite; dois deles há mais de 5 dias (meta)
    for (let i = 1; i <= 6; i++) caso(esc, `2026-10${i}-red`, 'redacao', [['2026-11-01', 'contato', 'redacao'], [i <= 2 ? '2026-11-20' : '2026-11-26', 'redacao', 'revisao'], [i <= 2 ? '2026-11-20' : '2026-11-26', 'revisao', 'redacao']]);
    // um caso protocolado depois de uma reprovação e uma aprovação
    caso(esc, '2026-200-prot', 'protocolo', [['2026-11-10', 'redacao', 'revisao'], ['2026-11-11', 'revisao', 'redacao'], ['2026-11-13', 'redacao', 'revisao'], ['2026-11-14', 'revisao', 'protocolo']]);
    // em acompanhamento há meses: sem meta, não conta como atrasado
    caso(esc, '2026-300-acomp', 'acompanhamento', [['2026-06-01', 'protocolo', 'acompanhamento']], '2026-05-01');
    const m = medirProducao(esc, { data: '2026-11-28', janela: 90 });
    const red = m.etapas.find((e) => e.etapa === 'redacao');
    assert.equal(red.em_andamento, 6);
    assert.equal(red.acima_do_limite, true);
    assert.equal(red.acima_da_meta, 2);            // entraram de novo em 20/11: 8 dias > meta 5
    assert.equal(red.maior_idade, 8);
    assert.equal(m.gargalo.etapa, 'redacao');
    assert.equal(m.atrasados.some((a) => a.etapa === 'acompanhamento'), false);
    assert.equal(m.vazao.protocolados, 1);
    // revisões: 6 voltaram + (1 voltou, 1 aprovada) → 8 saídas da revisão, 7 reprovadas
    assert.equal(m.retrabalho.revisoes, 8);
    assert.equal(m.retrabalho.reprovadas, 7);
    assert.equal(m.retrabalho.taxa, 88);
    assert.ok(m.etapas.find((e) => e.etapa === 'revisao').tempo_medio != null);
    const rev = m.etapas.find((e) => e.etapa === 'revisao');
    assert.ok(rev.tempo_p50 != null && rev.tempo_p90 >= rev.tempo_p50);
    // lote: casos da etapa do mais antigo nela para o mais novo
    const lote = casosDaEtapa(esc, 'redacao', { data: '2026-11-28' });
    assert.equal(lote.length, 6);
    assert.ok(lote[0].dias >= lote.at(-1).dias);
    // política do escritório ajustável pela configuração
    const r = regrasDaLinha({ producao: { metas: { redacao: 10 }, limites: { redacao: null } } });
    const m2 = medirProducao(esc, { data: '2026-11-28', config: { producao: { metas: { redacao: 10 }, limites: { redacao: null } } } });
    assert.equal(r.metas.redacao, 10);
    assert.equal(m2.etapas.find((e) => e.etapa === 'redacao').acima_do_limite, false);
    assert.equal(m2.etapas.find((e) => e.etapa === 'redacao').acima_da_meta, 0);
    // relatório do dia: seção da linha de produção, com o gargalo e o lote sugerido
    const md = relatorioEmMarkdown(relatorioDoDia(esc, { data: '2026-11-28' }));
    assert.match(md, /## 5\. Linha de produção/);
    assert.match(md, /Fila acima do limite\*\* em redacao: 6 caso\(s\) para 5/);
    assert.match(md, /ADV, lote de redacao/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('produção: entrada na etapa é a última passagem para ela (ou a criação do caso)', () => {
  assert.equal(entradaNaEtapa({ etapa: 'redacao', criado_em: '2026-10-01', historico: [{ data: '2026-11-01', para: 'redacao' }, { data: '2026-11-05', para: 'revisao' }, { data: '2026-11-06', para: 'redacao' }] }), '2026-11-06');
  assert.equal(entradaNaEtapa({ etapa: 'contato', criado_em: '2026-10-01T10:00:00Z', historico: [] }), '2026-10-01');
});

test('produção: referencias/producao.md repete METAS_PADRAO e LIMITES_PADRAO (fonte única)', () => {
  const md = readFileSync(join(RAIZ, 'referencias', 'producao.md'), 'utf8');
  for (const e of ETAPAS) {
    assert.ok(e in METAS_PADRAO && e in LIMITES_PADRAO, `etapa ${e} sem meta/limite no código`);
    assert.ok(md.includes(`| \`${e}\` | ${METAS_PADRAO[e] ?? '—'} | ${LIMITES_PADRAO[e] ?? '—'} |`), `linha de ${e} diferente na referência`);
  }
});

test('retrabalho por agente: marcas da revisão guardadas na volta e somadas na produção', async () => {
  const { writeFileSync } = await import('node:fs');
  const { mudarEtapa, lerCorrecoes, verificarCaso, aprovarPortao } = await import('../../ferramentas/lib/escritorio/caso.mjs');
  const esc = mkdtempSync(join(tmpdir(), 'adv-retrabalho-'));
  try {
    const pasta = caso(esc, '2026-300-rev', 'revisao', [['2026-11-20', 'redacao', 'revisao']]);
    const rev = (corpo, v) => writeFileSync(join(pasta, 'adv', 'revisao.md'), `# Revisão — teste\nNota final: 6,0\n## Correções\n${corpo}\nChecklist: 8/8\n## Para a equipe\nSem pontos.\nVEREDITO: ${v}\n`);
    rev('1. [redator · citacoes] pecas/x.md §2: a → b\n2. [redator · clareza] §5: a → b\n3. [calculista · calculo] planejamento.md: a → b\n4. Para o Redator — sem marca', 'REPROVADO');
    assert.deepEqual(lerCorrecoes(readFileSync(join(pasta, 'adv', 'revisao.md'), 'utf8')).map((c) => `${c.agente}/${c.criterio}`),
      ['redator/citacoes', 'redator/clareza', 'calculista/calculo', 'nao_informado/nao_informado']);
    assert.ok(verificarCaso(pasta).avisos.some((a) => /correção 4 sem/.test(a)));
    const c = mudarEtapa(pasta, 'redacao');
    assert.equal(c.historico.at(-1).reprovacao.length, 4);
    // segunda revisão aprovada: nada é guardado
    mudarEtapa(pasta, 'revisao');
    rev('', 'APROVADO');
    aprovarPortao(pasta, { portao: 3, decisao: 'assinar', por: 'Advogada' });
    assert.equal(mudarEtapa(pasta, 'protocolo').historico.at(-1).reprovacao, undefined);
    // reprovação antiga, sem marcas no histórico
    caso(esc, '2026-301-antigo', 'redacao', [['2026-11-21', 'redacao', 'revisao'], ['2026-11-22', 'revisao', 'redacao']]);
    const m = medirProducao(esc, { data: new Date().toISOString().slice(0, 10) });
    assert.equal(m.retrabalho.reprovadas, 2);
    assert.equal(m.retrabalho.sem_registro, 1);
    assert.deepEqual(m.retrabalho.por_agente.map((a) => [a.agente, a.correcoes, a.reprovacoes]), [['redator', 2, 1], ['calculista', 1, 1], ['nao_informado', 1, 1]]);
    assert.deepEqual(m.retrabalho.por_criterio, { citacoes: 1, clareza: 1, calculo: 1, nao_informado: 1 });
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('retrabalho: referencias/revisao.md repete AGENTES_REVISADOS e CRITERIOS_REVISAO (fonte única)', async () => {
  const { AGENTES_REVISADOS, CRITERIOS_REVISAO } = await import('../../ferramentas/lib/escritorio/caso.mjs');
  const md = readFileSync(join(RAIZ, 'referencias', 'revisao.md'), 'utf8');
  const tabela = [...md.matchAll(/^\| \d \| [^|]+ \| `([a-z]+)` \|/gm)].map((x) => x[1]);
  assert.deepEqual(tabela, CRITERIOS_REVISAO);
  const quem = md.split('**Quem corrige:**')[1].split('\n\n')[0];
  assert.deepEqual([...quem.matchAll(/`([a-z-]+)`/g)].map((x) => x[1]).filter((n) => !CRITERIOS_REVISAO.includes(n) && n !== 'adv'), AGENTES_REVISADOS);
  for (const a of AGENTES_REVISADOS) assert.ok(readFileSync(join(RAIZ, 'agents', `${a}.md`), 'utf8').length, `agents/${a}.md existe`);
});

test('producao: percentil pelo posto mais próximo (P50 e P90), sem interpolar', () => {
  assert.equal(percentil([], 50), null);
  assert.equal(percentil([5], 90), 5);
  assert.equal(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50), 5);
  assert.equal(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90), 9);
  assert.equal(percentil([10, 1, 3], 50), 3);
});
