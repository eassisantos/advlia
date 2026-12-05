import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { preencher, formatar, semCabecalho, dataPorExtenso, listarModelos, criarPeca, marcadoresPendentes, verModelo } from '../../ferramentas/lib/escritorio/pecas.mjs';
import { criarCaso, conferirPeca, atualizarCampos, verificarCaso, mudarEtapa } from '../../ferramentas/lib/escritorio/caso.mjs';

test('pecas: formatação de reais, datas e listas', () => {
  assert.equal(formatar('bpc.per_capita_com_deducoes', 560), 'R$ 560,00');
  assert.equal(formatar('atrasados.valor_da_causa.total', 86185.9), 'R$ 86.185,90');
  assert.equal(formatar('maternidade.inicio', '2026-05-20'), '20/05/2026');
  assert.equal(formatar('bpc.pessoas', 3), '3');
  assert.equal(formatar('bpc.criterio_objetivo', true), 'sim');
  assert.equal(formatar('x.y', null), null);
  assert.equal(formatar('calculo.pretendido.na_ec.tempo', { anos: 32, meses: 1, dias: 22 }), '32 anos, 1 mês e 22 dias');
  assert.equal(dataPorExtenso('2026-11-27'), '27 de novembro de 2026');
});

test('pecas: textos prontos do BPC', async () => {
  const { textosDoBpc } = await import('../../ferramentas/lib/escritorio/pecas.mjs');
  const t = textosDoBpc({ grupo: [{ id: 'r', parentesco: 'requerente' }, { id: 'c', parentesco: 'conjuge' }, { id: 'f', parentesco: 'filho' }], fora_do_grupo: [{ id: 'n', parentesco: 'neto', motivo: 'fora do rol' }], rendas: [{ membro: 'c', tipo: 'beneficio_previdenciario', valor: 1621, computada: false, motivo: 'art. 20 §14' }] });
  assert.equal(t.grupo_texto, 'o(a) requerente, cônjuge e filho(a)');
  assert.equal(t.fora_texto, 'neto(a) (fora do rol)');
  assert.equal(t.excluidas_texto, 'benefício previdenciário de R$ 1.621,00 recebido por cônjuge — art. 20 §14');
});

test('pecas: preenche campos e transforma o que falta em lacuna', () => {
  const r = preencher('Autora: {{cliente.nome}}, renda {{bpc.per_capita}}; NB {{processo.nb}}.', { cliente: { nome: 'Fulana' }, bpc: { per_capita: 405.25 }, processo: {} });
  assert.equal(r.texto, 'Autora: Fulana, renda R$ 405,25; NB [lacuna: processo.nb].');
  assert.deepEqual(r.lacunas, ['processo.nb']);
  assert.equal(semCabecalho('> instrução\n> mais\n\n# Peça\ntexto'), '# Peça\ntexto');
  assert.equal(semCabecalho('# Modelo: x\n\n> a\n>\n> b {{bpc.*}}\n\n> c\n\n---\n\nEXCELENTÍSSIMO'), 'EXCELENTÍSSIMO');
  assert.equal(semCabecalho('# Peça sem instruções\ntexto'), '# Peça sem instruções\ntexto');
});

test('pecas: verificar reprova marcadores pendentes', () => {
  const p = conferirPeca('Texto {{cliente.nome}} [[pesquisa: Tema 27/STF — x]] <!-- SE: idoso --> a <!-- FIM SE --> [lacuna: n]', []);
  assert.ok(p.some((x) => x.includes('campo')));
  assert.ok(p.some((x) => x.includes('[[pesquisa')));
  assert.ok(p.some((x) => x.includes('bloco')));
  assert.ok(p.some((x) => x.includes('[lacuna]')));
  assert.deepEqual(marcadoresPendentes('limpo, sem nada'), {});
});

test('pecas: cria a peça no caso a partir de um modelo', () => {
  const modelos = listarModelos();
  assert.ok(modelos.length >= 1);
  const raiz = mkdtempSync(join(tmpdir(), 'adv-peca-'));
  try {
    const pasta = join(raiz, 'c');
    criarCaso(pasta, { beneficio: 'bpc_loas' });
    atualizarCampos(pasta, 'cliente', { nome: 'Fulana (fictício)' });
    writeFileSync(join(pasta, 'adv', 'bpc.json'), JSON.stringify({ per_capita_com_deducoes: 560, pessoas: 3 }));
    const r = criarPeca(pasta, modelos[0], { config: { oabs: [{ numero: '1', uf: 'SP' }], advogado: 'Dra. Teste' } });
    assert.ok(existsSync(r.destino));
    const t = readFileSync(r.destino, 'utf8');
    assert.ok(!t.includes('{{'));
    assert.throws(() => criarPeca(pasta, modelos[0]), /Já existe/);
    const d = criarPeca(pasta, 'bpc/requerimento', { data: '2026-12-02' });
    assert.ok(d.destino.endsWith('/adv/pecas/requerimento-2026-12-02.md'));
    assert.ok(readFileSync(d.destino, 'utf8').includes('2 de dezembro de 2026'));
    assert.throws(() => criarPeca(pasta, 'bpc/requerimento', { data: '02/12/2026' }), /Data inválida/);
    assert.throws(() => criarPeca(pasta, 'nao/existe'), /não existe/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('modelos: todo campo existe nas calculadoras, julgado só em [[pesquisa]], blocos SE equilibrados', async (t) => {
  const { readdirSync, statSync } = await import('node:fs');
  const { PASTA_MODELOS } = await import('../../ferramentas/lib/escritorio/pecas.mjs');
  const { analisarBpc } = await import('../../ferramentas/lib/beneficios/bpc.mjs');
  const { analisarRural } = await import('../../ferramentas/lib/beneficios/rural.mjs');
  const { analisarMaternidade } = await import('../../ferramentas/lib/beneficios/maternidade.mjs');
  const { qualidadeEm } = await import('../../ferramentas/lib/calculo/qualidade.mjs');
  const { calcularAtrasados } = await import('../../ferramentas/lib/calculo/atrasados.mjs');
  const { planejar } = await import('../../ferramentas/lib/calculo/regras.mjs');
  const { montarEscritorio } = await import('../dados/escritorio-de-teste.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'adv-modelos-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const ex = join(montarEscritorio(tmp), 'casos');
  const j = (c, f) => JSON.parse(readFileSync(join(ex, c, 'adv', f), 'utf8'));
  const lia = j('2026-004-maternidade-lia', 'vinculos.json');
  const joana = j('2026-001-joana', 'vinculos.json');
  const amostra = {
    bpc: analisarBpc(j('2026-002-bpc-dirce', 'familia.json')),
    rural: analisarRural(j('2026-003-rural-antonio', 'vinculos.json'), { provas: j('2026-003-rural-antonio', 'provas-rurais.json') }),
    maternidade: analisarMaternidade(lia, { fato: 'parto', data: '2026-05-20', categoria: 'contribuinte_individual' }),
    qualidade: qualidadeEm(lia, { data: '2026-05-20' }),
    atrasados: calcularAtrasados({ rmi: 1621, dib: '2025-01-15', ate: '2026-11-27', inpc: {}, selic: {}, ajuizamento: '2026-11-27' }),
    calculo: { reconhecido: planejar(joana, { projetar: false }), pretendido: planejar(joana, { cenario: 'pretendido', projetar: false }) },
    vinculos: joana,
  };
  const caso = JSON.parse(readFileSync(new URL('../../modelos/caso/caso.json', import.meta.url), 'utf8'));
  Object.assign(amostra.bpc, (await import('../../ferramentas/lib/escritorio/pecas.mjs')).textosDoBpc(amostra.bpc));
  const fixo = { cliente: caso.cliente, contrato: caso.contrato, caso: { id: 1, apelido: 1, beneficio_alvo: 1, fase: 1 }, processo: { numero: 1, nb: 1 }, escritorio: { oab: 1, advogado: 1 }, hoje: 1, der: 1 };
  const existe = (p) => { const [r, ...resto] = p.split('.'); let o = fixo[r] ?? amostra[r]; if (o === undefined) return false; for (const k of resto) { if (o == null || !(k in Object(o))) return false; o = o[k]; } return true; };
  const problemas = [];
  const pastas = [...readdirSync(PASTA_MODELOS).map((g) => [g, join(PASTA_MODELOS, g)]), ['documentos', join(PASTA_MODELOS, '..', 'documentos')]];
  for (const [g, d] of pastas) {
    if (!statSync(d).isDirectory()) continue;
    for (const f of readdirSync(d)) {
      const t = readFileSync(join(d, f), 'utf8');
      for (const m of t.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) if (!existe(m[1])) problemas.push(`${g}/${f}: {{${m[1]}}}`);
      const fora = t.replace(/\[\[pesquisa:[^\]]*\]\]/g, '').match(/\b(Tema|Súmula|ADI|REsp|PEDILEF)\s+\d+/g);
      if (fora) problemas.push(`${g}/${f}: julgado fora de [[pesquisa]] (${[...new Set(fora)].join(', ')})`);
      const a = (t.match(/<!--\s*SE:/g) || []).length;
      const b = (t.match(/<!--\s*FIM SE/g) || []).length;
      if (a !== b) problemas.push(`${g}/${f}: ${a} SE × ${b} FIM SE`);
    }
  }
  assert.deepEqual(problemas, []);
});

test('peca modelos --ver: texto sem cabeçalho e os campos {{…}} do modelo; nome fora do padrão é recusado', () => {
  const v = verModelo('documentos/procuracao-inss');
  assert.equal(v.modelo, 'documentos/procuracao-inss');
  assert.ok(v.campos.includes('cliente.nome'));
  assert.doesNotMatch(v.texto, /^---/);
  assert.throws(() => verModelo('../segredos/x'), /inválido/);
  assert.throws(() => verModelo('documentos/nao-existe'), /não existe/);
});
