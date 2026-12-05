// Editar, excluir e a lixeira (Lote B; referencias/caso.md, "Editar, excluir e a lixeira"): itens do caso pela posição e
// impressão (mudou depois de mostrado, recusa), prazo com data nova perde a conferência, documento renomeia, muda de
// caso e vai para a lixeira, caso inteiro vai e volta, apagar de vez só com APAGAR, e tudo no histórico.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarCaso, lerCaso, anotar, registrarPrazo, agendar, atualizarCampos, alterarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { editarItem, excluirItem, renomearDocumento, moverDocumento, chaveDoItem, LISTAS_EDITAVEIS } from '../../ferramentas/lib/escritorio/edicao.mjs';
import { documentoParaLixeira, listarLixeira, restaurarDaLixeira, apagarDaLixeira, casoParaLixeira, TIPOS_LIXEIRA, PALAVRA_APAGAR } from '../../ferramentas/lib/escritorio/lixeira.mjs';
import { lerHistorico } from '../../ferramentas/lib/escritorio/historico.mjs';
import { organizarCasos } from '../../ferramentas/lib/escritorio/organizar-casos.mjs';
import { FORA_DO_BACKUP } from '../../ferramentas/lib/escritorio/backup.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const POR = 'Advogada responsável (fictício)';
function escritorio() {
  const esc = mkdtempSync(join(tmpdir(), 'adv-edicao-'));
  mkdirSync(join(esc, 'casos'), { recursive: true });
  return esc;
}
const novo = (esc, id) => { const p = join(esc, 'casos', id); criarCaso(p, { beneficio: 'bpc_loas', apelido: `${id} (fictício)` }); return p; };

test('edição: a lib bate com referencias/caso.md (listas, lixeira, APAGAR) e a lixeira entra no backup', () => {
  const ref = readFileSync(join(RAIZ, 'referencias', 'caso.md'), 'utf8');
  const secao = ref.split('## Editar, excluir e a lixeira')[1] || '';
  assert.ok(secao, 'referencias/caso.md sem a seção "Editar, excluir e a lixeira"');
  for (const [k, v] of Object.entries(LISTAS_EDITAVEIS)) { assert.ok(secao.includes(`\`${k}\``), k); for (const c of Object.keys(v.campos)) assert.ok(secao.includes(c), `${k}.${c}`); }
  for (const t of TIPOS_LIXEIRA) assert.ok(secao.includes(t), t);
  assert.ok(secao.includes(PALAVRA_APAGAR));
  assert.ok(!FORA_DO_BACKUP.some((f) => f.startsWith('lixeira')), 'a lixeira vai no backup');
});

test('itens: editar pela posição e impressão; mudou depois de mostrado recusa; prazo com data nova perde a conferência', () => {
  const esc = escritorio();
  try {
    const p = novo(esc, '2026-001-ana');
    anotar(p, { texto: 'Ligou pedindo notícias (fictício)', por: 'Equipe' });
    registrarPrazo(p, { descricao: 'Recurso (fictício)', vencimento: '2026-10-20', origem: 'intimação' });
    alterarCaso(p, (c) => { c.prazos[0].conferido_por = 'Dra.'; });
    agendar(p, { tipo: 'pericia_medica', data: '2026-12-15', hora: '09:00' });
    alterarCaso(p, (c) => { c.agenda[0].avisado_7d = true; });
    const c = lerCaso(p);
    // Anotação
    assert.throws(() => editarItem(p, { lista: 'anotacoes', indice: 0, chave: 'errada', campos: { texto: 'x' }, por: POR }), /mudou depois de mostrada/);
    const ra = editarItem(p, { lista: 'anotacoes', indice: 0, chave: chaveDoItem(c.anotacoes[0]), campos: { texto: 'Ligou de novo (fictício)' }, por: POR });
    assert.deepEqual(ra.mudou, ['texto']);
    assert.throws(() => editarItem(p, { lista: 'anotacoes', indice: 0, chave: chaveDoItem(lerCaso(p).anotacoes[0]), campos: { por: 'outro' }, por: POR }), /não se edita/);
    assert.throws(() => editarItem(p, { lista: 'caso', indice: 0, chave: 'x', campos: { a: 1 }, por: POR }), /não se edita/);
    // Prazo: data nova → interno recalculado e conferência cai
    const pz = lerCaso(p).prazos[0];
    const rp = editarItem(p, { lista: 'prazos', indice: 0, chave: chaveDoItem(pz), campos: { vencimento: '2026-11-20' }, por: POR });
    assert.equal(rp.depois.conferido_por, '');
    assert.notEqual(rp.depois.interno, pz.interno);
    assert.throws(() => editarItem(p, { lista: 'prazos', indice: 0, chave: chaveDoItem(lerCaso(p).prazos[0]), campos: { vencimento: '15/01/2027' }, por: POR }), /formato/);
    // Compromisso: hora nova → avisos ao cliente zeram
    const ag = lerCaso(p).agenda[0];
    const rg = editarItem(p, { lista: 'agenda', indice: 0, chave: chaveDoItem(ag), campos: { hora: '14:30' }, por: POR });
    assert.equal(rg.depois.avisado_7d, false);
    // Histórico com de/para
    const h = lerHistorico(p);
    assert.deepEqual(h.map((x) => x.campo).slice(0, 3), ['hora', 'vencimento', 'texto']);
    assert.equal(h.find((x) => x.campo === 'vencimento').de, '2026-10-20');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('itens: excluir manda para a lixeira; restaurar devolve; apagar de vez só com APAGAR', () => {
  const esc = escritorio();
  try {
    const p = novo(esc, '2026-002-bia');
    anotar(p, { texto: 'Nota para excluir (fictício)', por: 'Equipe' });
    const item = lerCaso(p).anotacoes[0];
    const l = excluirItem(p, { lista: 'anotacoes', indice: 0, chave: chaveDoItem(item), por: POR, motivo: 'escrita no caso errado' });
    assert.equal((lerCaso(p).anotacoes || []).length, 0);
    assert.deepEqual(listarLixeira(esc).map((x) => [x.id, x.tipo, x.lista]), [[l.id, 'item', 'anotacoes']]);
    restaurarDaLixeira(esc, l.id, { por: POR });
    assert.deepEqual(lerCaso(p).anotacoes, [item]);
    assert.equal(listarLixeira(esc).length, 0);
    const l2 = excluirItem(p, { lista: 'anotacoes', indice: 0, chave: chaveDoItem(item), por: POR });
    assert.throws(() => apagarDaLixeira(esc, l2.id, { por: POR, confirmar: 'apagar' }), /APAGAR/);
    assert.equal(apagarDaLixeira(esc, l2.id, { por: POR, confirmar: 'APAGAR' }).apagado, true);
    assert.throws(() => restaurarDaLixeira(esc, l2.id, { por: POR }), /Não está na lixeira/);
    assert.throws(() => restaurarDaLixeira(esc, '../../etc', { por: POR }), /inválido/);
    const he = lerHistorico(esc);
    assert.deepEqual(he.map((x) => x.acao).slice(0, 2), ['apagar', 'restaurar']);
    assert.ok(!JSON.stringify(he[0]).includes('Nota para excluir'), 'o histórico do escritório não guarda o conteúdo apagado');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('documentos: renomear mantém a extensão; mover vai para 00-recebidos do outro caso; excluir e restaurar; nada fora de documentos/', () => {
  const esc = escritorio();
  try {
    const a = novo(esc, '2026-003-caio');
    const b = novo(esc, '2026-004-dani');
    mkdirSync(join(a, 'documentos', '01-pessoais'), { recursive: true });
    writeFileSync(join(a, 'documentos', '01-pessoais', 'rg.pdf'), 'RG fictício');
    assert.throws(() => renomearDocumento(a, '../caso.json', { nome: 'x', por: POR }), /fora de documentos/);
    assert.throws(() => renomearDocumento(a, 'documentos/01-pessoais/rg.pdf', { nome: 'a/b', por: POR }), /Nome inválido/);
    const r = renomearDocumento(a, 'documentos/01-pessoais/rg.pdf', { nome: '2026-12-01_rg_caio', por: POR });
    assert.equal(r.para, 'documentos/01-pessoais/2026-12-01_rg_caio.pdf');
    const m = moverDocumento(a, r.para, { paraCaso: '2026-004-dani', por: POR });
    assert.equal(m.para, 'documentos/00-recebidos/2026-12-01_rg_caio.pdf');
    assert.ok(existsSync(join(b, m.para)));
    assert.throws(() => moverDocumento(b, m.para, { paraCaso: '../../fora', por: POR }), /não encontrado/);
    const l = documentoParaLixeira(b, m.para, { por: POR });
    assert.equal(existsSync(join(b, m.para)), false);
    restaurarDaLixeira(esc, l.id, { por: POR });
    assert.equal(readFileSync(join(b, m.para), 'utf8'), 'RG fictício');
    assert.deepEqual(lerHistorico(b).map((x) => x.acao), ['restaurar', 'excluir', 'mover']);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('caso inteiro: vai para a lixeira com o histórico e volta; restaurar por cima de outro caso recusa', () => {
  const esc = escritorio();
  try {
    const p = novo(esc, '2026-005-edu');
    atualizarCampos(p, 'cliente', { cpf: '123.456.789-09' }, { por: POR });
    const h = lerHistorico(p);
    assert.equal(h[0].para, '•••09', 'CPF só com os 2 últimos dígitos no histórico');
    const l = casoParaLixeira(p, { por: POR, motivo: 'duplicado' });
    assert.equal(existsSync(p), false);
    novo(esc, '2026-005-edu');
    assert.throws(() => restaurarDaLixeira(esc, l.id, { por: POR }), /Já existe/);
    rmSync(p, { recursive: true, force: true });
    restaurarDaLixeira(esc, l.id, { por: POR });
    assert.equal(lerCaso(p).cliente.cpf, '123.456.789-09');
    assert.deepEqual(lerHistorico(p).map((x) => x.acao).slice(0, 2), ['restaurar', 'excluir']);
    // O organizador não trata o historico.jsonl como documento solto.
    organizarCasos(esc, { seco: false });
    assert.ok(existsSync(join(p, 'historico.jsonl')));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
