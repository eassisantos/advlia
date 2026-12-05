// Ações em lote (adv lote): a mesma ação em vários casos; a falha de um (etapa pulada sem motivo, sem próxima ação para
// adiar, caso que não existe) não para os outros; anotar, próxima ação, adiar, documentos e resumo. Casos fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { criarCaso, lerCaso, alterarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { executarLote } from '../../ferramentas/lib/escritorio/lote.mjs';

function escritorio() {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-lote-'));
  for (const [id, etapa, proxima] of [['2026-001-a', 'contato', null], ['2026-002-b', 'contato', { descricao: 'ligar', data: '2026-11-28' }], ['2026-003-c', 'triagem', { descricao: 'pedir CNIS', data: '2026-11-30' }]]) {
    const p = join(raiz, 'casos', id);
    criarCaso(p, { beneficio: 'bpc_loas', apelido: `${id} (fictício)` });
    alterarCaso(p, (c) => { c.etapa = etapa; c.proxima_acao = proxima; });
  }
  return raiz;
}
const caso = (raiz, id) => lerCaso(join(raiz, 'casos', id));

test('lote: a mesma ação em vários casos; a falha de um não para os outros', () => {
  const raiz = escritorio();
  try {
    const e = executarLote(raiz, ['2026-001-a', '2026-002-b', '2026-003-c'], 'etapa', { etapa: 'triagem' }, { hoje: '2026-11-28' });
    assert.deepEqual(e.map((x) => [x.caso, x.ok]), [['2026-001-a', true], ['2026-002-b', true], ['2026-003-c', true]]);
    assert.equal(caso(raiz, '2026-002-b').etapa, 'triagem');
    const pulo = executarLote(raiz, ['2026-001-a', '2026-002-b'], 'etapa', { etapa: 'documentos' }, { hoje: '2026-11-28' });
    assert.ok(pulo.every((x) => !x.ok && /pular-motivo|pula/.test(x.texto)), 'pular etapa sem motivo falha em cada um');
    const ad = executarLote(raiz, ['2026-001-a', '2026-002-b', '2026-003-c'], 'adiar', { dias: 7 }, { hoje: '2026-11-28' });
    assert.deepEqual(ad.map((x) => x.ok), [false, true, true]);
    assert.equal(caso(raiz, '2026-002-b').proxima_acao.data, '2026-12-05');
    assert.equal(caso(raiz, '2026-003-c').proxima_acao.data, '2026-12-07');
    executarLote(raiz, ['2026-001-a', '2026-003-c'], 'proxima', { descricao: 'conferir CadÚnico', data: '2026-12-02', responsavel: 'Ana' });
    assert.deepEqual(caso(raiz, '2026-001-a').proxima_acao, { descricao: 'conferir CadÚnico', data: '2026-12-02', responsavel: 'Ana' });
    executarLote(raiz, ['2026-001-a', '2026-002-b'], 'anotar', { texto: 'mutirão do CRAS (fictício)', por: 'Ana' }, { hoje: '2026-11-28' });
    assert.equal(caso(raiz, '2026-002-b').anotacoes.at(-1).texto, 'mutirão do CRAS (fictício)');
    const d = executarLote(raiz, ['2026-001-a'], 'documentos', {}, { hoje: '2026-11-28' });
    assert.match(d[0].texto, /^falta: /);
    assert.ok(caso(raiz, '2026-001-a').documentos_pendentes.length > 0);
    executarLote(raiz, ['2026-001-a', '2026-002-b'], 'resumo', {}, { hoje: '2026-11-28' });
    assert.ok(existsSync(join(raiz, 'casos', '2026-002-b', 'adv', 'resumo.md')));
    assert.throws(() => executarLote(raiz, ['2026-009-nao'], 'anotar', { texto: 'x' }), /Caso não encontrado/);
    assert.throws(() => executarLote(raiz, [], 'anotar', { texto: 'x' }), /Nenhum caso marcado/);
    assert.throws(() => executarLote(raiz, ['2026-001-a'], 'apagar'), /desconhecida/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
