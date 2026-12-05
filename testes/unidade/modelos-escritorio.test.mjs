// Modelos editáveis (decisão do dono, 03/12/2026; modelos/pecas/LEIA-ME.md, "Modelos do escritório"): a versão do
// escritório vale no lugar da do plugin (que fica intacta), a anterior fica guardada, voltar ao original, criar do zero
// ou a partir de outro, etiquetas, arquivar (não os do pacote) e o arquivado fora do uso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, existsSync, readdirSync, writeFileSync, symlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { verModelo, criarPeca, listarModelos, arquivoDoPlugin, versoesDasPecas } from '../../ferramentas/lib/escritorio/pecas.mjs';
import { salvarModelo, novoModelo, voltarAoOriginal, etiquetarModelo, arquivarModelo, catalogoDeModelos, catalogoDeCampos, camposDoTexto, versoesDoModelo, MODELOS_DO_PACOTE, usoDosModelos } from '../../ferramentas/lib/escritorio/modelos-escritorio.mjs';
import { lerHistorico } from '../../ferramentas/lib/escritorio/historico.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const POR = 'Advogada responsável (fictício)';
const sha = (arq) => createHash('sha256').update(readFileSync(arq)).digest('hex');
function escritorio() {
  const esc = mkdtempSync(join(tmpdir(), 'adv-modelos-'));
  mkdirSync(join(esc, 'casos'), { recursive: true });
  const caso = join(esc, 'casos', '2026-001-ana');
  criarCaso(caso, { beneficio: 'bpc_loas', apelido: 'Ana (fictício)' });
  return { esc, caso };
}

test('editar: a versão do escritório vale no lugar da do plugin, que fica intacta; a peça nova usa a do escritório', () => {
  const { esc, caso } = escritorio();
  const plugin = arquivoDoPlugin('bpc/requerimento');
  const antes = sha(plugin);
  try {
    const original = verModelo('bpc/requerimento', { escritorio: esc });
    assert.equal(original.origem, 'plugin');
    const novo = `${original.texto}\n\nCláusula do escritório (fictício): {{cliente.nome}} e {{campo.inventado}}.\n`;
    const r = salvarModelo(esc, 'bpc/requerimento', novo, { por: POR });
    assert.deepEqual([r.mudou, r.origem, r.desconhecidos], [true, 'alterado', ['campo.inventado']]);
    assert.equal(sha(plugin), antes, 'o modelo do plugin não muda');
    assert.equal(verModelo('bpc/requerimento', { escritorio: esc }).origem, 'alterado');
    const p = criarPeca(caso, 'bpc/requerimento', { data: '2026-12-03' });
    assert.equal(p.origem, 'alterado');
    assert.match(readFileSync(p.destino, 'utf8'), /Cláusula do escritório \(fictício\)/);
    assert.match(readFileSync(p.destino, 'utf8'), /^<!-- modelo: bpc\/requerimento \(versão do escritório, alterado\) · gerado em 2026-12-03/);
    assert.ok(JSON.stringify(versoesDasPecas(caso)).includes('"gerado_em":"2026-12-03"'), 'a leitura das versões continua achando a data');
    // Salvar de novo guarda a anterior; igual não grava.
    assert.equal(salvarModelo(esc, 'bpc/requerimento', novo, { por: POR }).mudou, false);
    salvarModelo(esc, 'bpc/requerimento', `${novo}\nOutra linha (fictício).\n`, { por: POR });
    assert.equal(versoesDoModelo(esc, 'bpc/requerimento').length, 1);
    // Voltar ao original: o do plugin volta a valer; a do escritório fica guardada.
    voltarAoOriginal(esc, 'bpc/requerimento', { por: POR });
    assert.equal(verModelo('bpc/requerimento', { escritorio: esc }).origem, 'plugin');
    assert.equal(versoesDoModelo(esc, 'bpc/requerimento').length, 2);
    assert.throws(() => voltarAoOriginal(esc, 'bpc/requerimento', { por: POR }), /não tem versão do escritório/);
    assert.deepEqual(lerHistorico(esc).map((h) => h.acao).slice(0, 3), ['restaurar', 'editar', 'editar']);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('salvar recusa vazio, campo sem fechar, sem quem e modelo que não existe', () => {
  const { esc } = escritorio();
  try {
    assert.throws(() => salvarModelo(esc, 'bpc/requerimento', '   ', { por: POR }), /vazio/);
    assert.throws(() => salvarModelo(esc, 'bpc/requerimento', 'Texto {{cliente.nome', { por: POR }), /sem fechar/);
    assert.throws(() => salvarModelo(esc, 'bpc/requerimento', 'Texto', { por: '' }), /quem fez/);
    assert.throws(() => salvarModelo(esc, 'bpc/inventado', 'Texto', { por: POR }), /não existe/);
    assert.throws(() => salvarModelo(esc, '../fora', 'Texto', { por: POR }), /inválido/);
    assert.deepEqual(camposDoTexto('{{cliente.nome}} {{bpc.*}} {{xyz.abc}}').desconhecidos, ['xyz.abc']);
    assert.ok(catalogoDeCampos().find((g) => g.grupo === 'cliente').campos.includes('cliente.cpf'));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('novo: do zero ou a partir de outro; nome repetido recusado; entra na lista do escritório', () => {
  const { esc, caso } = escritorio();
  try {
    const z = novoModelo(esc, { nome: 'Termo de Ciência (fictício)', por: POR });
    assert.equal(z.modelo, 'escritorio/termo-de-ciencia-ficticio');
    assert.match(verModelo(z.modelo, { escritorio: esc }).texto, /TÍTULO DO DOCUMENTO/);
    const c = novoModelo(esc, { grupo: 'bpc', nome: 'Requerimento curto', de: 'bpc/requerimento', por: POR });
    assert.equal(verModelo(c.modelo, { escritorio: esc }).texto, verModelo('bpc/requerimento').texto);
    assert.throws(() => novoModelo(esc, { grupo: 'bpc', nome: 'requerimento', por: POR }), /Já existe/);
    assert.ok(listarModelos(esc).includes(z.modelo));
    assert.ok(!listarModelos().includes(z.modelo), 'sem o escritório, só os do plugin');
    assert.equal(catalogoDeModelos(esc).find((m) => m.id === z.modelo).origem, 'escritorio');
    assert.throws(() => voltarAoOriginal(esc, z.modelo, { por: POR }), /é do escritório/);
    assert.ok(existsSync(criarPeca(caso, z.modelo, { data: '2026-12-03' }).destino));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('organizar: etiquetas; arquivar tira do uso e restaurar devolve; os do pacote de contratação não se arquivam', () => {
  const { esc, caso } = escritorio();
  try {
    assert.deepEqual(etiquetarModelo(esc, 'bpc/requerimento', [' BPC ', 'administrativo', 'BPC'], { por: POR }).etiquetas, ['BPC', 'administrativo']);
    assert.throws(() => etiquetarModelo(esc, 'bpc/requerimento', Array.from({ length: 9 }, (_, i) => `e${i}`), { por: POR }), /No máximo/);
    assert.deepEqual(catalogoDeModelos(esc).find((m) => m.id === 'bpc/requerimento').etiquetas, ['BPC', 'administrativo']);
    for (const m of MODELOS_DO_PACOTE) assert.throws(() => arquivarModelo(esc, m, { por: POR }), /pacote de contratação/);
    arquivarModelo(esc, 'bpc/requerimento', { por: POR });
    assert.equal(catalogoDeModelos(esc).find((m) => m.id === 'bpc/requerimento').arquivado, true);
    assert.throws(() => criarPeca(caso, 'bpc/requerimento', { data: '2026-12-03' }), /arquivado/);
    arquivarModelo(esc, 'bpc/requerimento', { por: POR, restaurar: true });
    assert.ok(existsSync(criarPeca(caso, 'bpc/requerimento', { data: '2026-12-03' }).destino));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('adv peca modelo salvar: o texto pela entrada padrão (sem limite de argumento do Windows)', () => {
  const { esc } = escritorio();
  try {
    const grande = `# Requerimento (fictício)\n\n${'Linha longa do modelo do escritório. '.repeat(1500)}\n{{cliente.nome}}\n`;
    const r = spawnSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'peca', 'modelo', 'salvar', '--modelo', 'bpc/requerimento', '--por', POR, '--escritorio', esc, '--json'], { input: grande, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout).mudou, true);
    assert.ok(grande.length > 32_000);
    assert.equal(verModelo('bpc/requerimento', { escritorio: esc }).texto.trim(), grande.trim());
    const d = JSON.parse(spawnSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'peca', 'modelos', '--detalhe', '--escritorio', esc, '--json'], { encoding: 'utf8' }).stdout);
    assert.equal(d.modelos.find((m) => m.id === 'bpc/requerimento').origem, 'alterado');
    assert.ok(d.campos.length >= 5);
    assert.deepEqual(readdirSync(join(esc, 'modelos', 'bpc')), ['requerimento.md']);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('uso dos modelos (item 198): conta as peças e documentos gerados pela 1ª linha; não conta link nem arquivo sem cabeçalho', () => {
  const { esc, caso } = escritorio();
  try {
    assert.equal(catalogoDeModelos(esc).find((m) => m.id === 'bpc/requerimento').usos, 0, 'Ainda não usado');
    criarPeca(caso, 'bpc/requerimento', { data: '2026-12-03' });
    criarPeca(caso, 'bpc/requerimento', { data: '2026-12-04' });
    criarPeca(caso, 'documentos/termo-lgpd', { data: '2026-12-04' });
    // a versão do escritório também conta para o mesmo modelo
    salvarModelo(esc, 'bpc/requerimento', `${verModelo('bpc/requerimento', { escritorio: esc }).texto}\nCláusula (fictício).\n`, { por: POR });
    criarPeca(caso, 'bpc/requerimento', { data: '2026-12-05' });
    // sem cabeçalho e link simbólico não contam
    writeFileSync(join(caso, 'adv', 'pecas', 'anotacao-solta.md'), 'texto sem cabeçalho\n');
    symlinkSync(join(caso, 'adv', 'pecas', 'requerimento-2026-12-03.md'), join(caso, 'adv', 'pecas', 'atalho.md'));
    assert.deepEqual(usoDosModelos(esc), { 'bpc/requerimento': 3, 'documentos/termo-lgpd': 1 });
    const cat = catalogoDeModelos(esc);
    assert.equal(cat.find((m) => m.id === 'bpc/requerimento').usos, 3);
    assert.equal(cat.find((m) => m.id === 'documentos/termo-lgpd').usos, 1);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
