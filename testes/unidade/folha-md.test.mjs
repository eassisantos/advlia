// Folha do editor de modelos (06/12/2026; painel-web/publico/folha-md.js): o Markdown dos modelos vira blocos que a
// tela desenha como papel e volta sem perda. Regra: o que ninguém mexeu sai igual, byte a byte; o bloco editado sai
// canônico, sem perder campo, lacuna, precedente nem condição.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

vm.runInThisContext(readFileSync(join(RAIZ, "painel-web/publico/folha-md.js"), "utf8"));
const F = globalThis.FolhaMd;

const modelos = [];
const andar = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) andar(p); else if (f.endsWith('.md') && f !== 'LEIA-ME.md') modelos.push(p); } };
andar(join(RAIZ, 'modelos'));
/** Como se cada bloco tivesse sido editado: sem as linhas originais, tudo sai no formato canônico. */
const tudoEditado = (md) => {
  const doc = F.analisar(md);
  const z = (bs) => bs.forEach((b) => { delete b.bruto; delete b.abre; delete b.fecha; delete b.canonico; if (b.filhos) z(b.filhos); });
  z(doc.blocos);
  return F.serializar(doc);
};

test('todos os modelos do plugin: ida e volta sem mexer sai igual, byte a byte', () => {
  assert.ok(modelos.length >= 30, `achei só ${modelos.length} modelos`);
  for (const f of modelos) {
    const md = readFileSync(f, 'utf8');
    assert.equal(F.serializar(F.analisar(md)), md, f);
  }
});

test('todos os modelos: o canônico não perde campo, lacuna, precedente nem condição, e é estável', () => {
  for (const f of modelos) {
    const md = readFileSync(f, 'utf8');
    const c = tudoEditado(md);
    assert.deepEqual({ ...F.contarMarcas(c) }, { ...F.contarMarcas(md) }, f);
    assert.equal(tudoEditado(c), c, `${f}: canônico instável`);
  }
});

test('blocos: título, lista com continuação, nota, tabela e condicional', () => {
  const md = '> Nota do modelo\n> segunda linha\n\n# TÍTULO\n\n1. um\n   continua\n2. dois\n\n| a | b |\n|---|---|\n| {{cliente.nome}} | [lacuna: x] |\n\n<!-- SE: tutela -->\n## Da tutela\n\nTexto.\n<!-- FIM SE -->\n';
  const { blocos } = F.analisar(md);
  assert.deepEqual(blocos.map((b) => b.tipo), ['nota', 'titulo', 'lista', 'tabela', 'condicional']);
  assert.equal(blocos[2].itens[0].texto, 'um\ncontinua');
  assert.equal(blocos[4].condicao, 'tutela');
  assert.deepEqual(blocos[4].filhos.map((b) => b.tipo), ['titulo', 'paragrafo']);
  assert.equal(F.serializar(F.analisar(md)), md);
});

test('só o bloco editado muda; o vizinho sai com as linhas originais', () => {
  const md = 'Linha um\nquebrada à mão.\n\nOutro   parágrafo.\n';
  const doc = F.analisar(md);
  doc.blocos[1].texto = 'Outro parágrafo, editado.';
  assert.equal(F.serializar(doc), 'Linha um\nquebrada à mão.\n\nOutro parágrafo, editado.\n');
});

test('texto: negrito, itálico, campo, lacuna, precedente e condição no meio da linha', () => {
  const segs = F.analisarTexto('**{{cliente.nome}}**, *em* [lacuna: endereço] <!-- SE: rural -->e [[pesquisa: Tema 350/STF]]<!-- FIM SE -->');
  assert.deepEqual(segs.map((s) => s.t), ['campo', 'texto', 'texto', 'texto', 'lacuna', 'texto', 'se', 'texto', 'pesquisa', 'fimse']);
  assert.equal(segs[0].b, true);
  assert.equal(segs[2].i, true);
  assert.equal(F.textoParaMd(segs), '**{{cliente.nome}}**, *em* [lacuna: endereço] <!-- SE: rural -->e [[pesquisa: Tema 350/STF]]<!-- FIM SE -->');
});

test('asterisco solto não vira itálico; o de texto sai escapado', () => {
  assert.equal(tudoEditado('2 * 3 = 6 e 2*3\n'), '2 \\* 3 = 6 e 2\\*3\n');
  assert.equal(tudoEditado('a **b** c *d*\n'), 'a **b** c *d*\n');
  assert.equal(tudoEditado('x \\*y\\* z\n'), 'x \\*y\\* z\n');
});

test('bloco novo (vindo da folha, sem `antes`) ganha uma linha em branco antes', () => {
  const doc = F.analisar('# T\n');
  doc.blocos.push({ tipo: 'paragrafo', texto: 'Novo com {{der}}.' });
  doc.blocos.push({ tipo: 'lista', itens: [{ marcador: '1.', texto: 'a' }, { marcador: '1.', texto: 'b' }] });
  assert.equal(F.serializar(doc), '# T\n\nNovo com {{der}}.\n\n1. a\n2. b\n');
});

test('quebra de página e assinatura: blocos próprios, ida e volta igual e canônico estável', () => {
  const md = 'Cidade, {{hoje}}.\n\n______________________________ CONTRATANTE\n______________________________ CONTRATADO(A)\n\n<!-- QUEBRA DE PÁGINA -->\n\n# ANEXO\n';
  const doc = F.analisar(md);
  assert.deepEqual(doc.blocos.map((b) => b.tipo), ['paragrafo', 'assinatura', 'assinatura', 'quebra', 'titulo']);
  assert.equal(doc.blocos[2].rotulo, 'CONTRATADO(A)');
  assert.equal(F.serializar(doc), md);
  assert.equal(tudoEditado(md), md);
  // Linha só de "_" (sem quem assina) continua sendo a linha horizontal.
  assert.equal(F.analisar('________\n').blocos[0].tipo, 'linha');
  // Assinatura nova (vinda da folha) sai com a linha padrão.
  const novo = F.analisar('Texto.\n'); novo.blocos.push({ tipo: 'assinatura', rotulo: 'TESTEMUNHA' }, { tipo: 'quebra' });
  assert.equal(F.serializar(novo), 'Texto.\n\n______________________________ TESTEMUNHA\n\n<!-- QUEBRA DE PÁGINA -->\n');
});
