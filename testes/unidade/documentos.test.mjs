// Documentos do caso (adv documentos): subpastas por tipo, nome padrão, inventário com o nome original, duplicados,
// "outro" a conferir, checklist do benefício, validade e pendências (as da equipe ficam). Pasta padrão do caso novo.
// Tudo em pastas temporárias, com arquivos fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { criarCaso, lerCaso, alterarCaso, pastaPadrao, BENEFICIOS } from '../../ferramentas/lib/escritorio/caso.mjs';
import { listarParaOrganizar, contarParaOrganizar, documentosDoEscritorio, organizarDocumentos, conferirDocumentos, lerInventario, nomeDoArquivo, TIPOS_DOCUMENTO, CHECKLIST, PASTAS_DOCUMENTOS } from '../../ferramentas/lib/escritorio/documentos.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function caso(beneficio = 'bpc_loas') {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-docs-'));
  const pasta = join(raiz, 'casos', '2026-001-joana-silva-bpc');
  criarCaso(pasta, { beneficio, apelido: 'Joana (fictícia)' });
  const rec = join(pasta, 'documentos', '00-recebidos');
  mkdirSync(rec, { recursive: true });
  const f = (nome, conteudo) => writeFileSync(join(rec, nome), conteudo);
  f('IMG-20261120-WA0001.jpg', 'rg frente');
  f('IMG-20261120-WA0002.jpg', 'rg verso');
  f('WhatsApp Image 2026-11-20.jpeg', 'conta de luz');
  f('IMG-20261120-WA0001 (1).jpg', 'rg frente'); // repetido
  f('documento.pdf', 'laudo');
  f('foto.jpg', 'não sei o que é');
  return { raiz, pasta };
}

test('documentos: organiza por tipo com nome padrão, guarda o original, separa duplicado e o que não se sabe', () => {
  const { raiz, pasta } = caso();
  try {
    const lista = listarParaOrganizar(pasta);
    assert.equal(lista.length, 6);
    const par = lista.filter((x) => x.arquivo.includes('WA0001'));
    assert.equal(par.filter((x) => x.duplicado_de).length, 1, 'um dos dois aparece como repetido do outro');
    const cls = [
      { arquivo: '00-recebidos/IMG-20261120-WA0001.jpg', tipo: 'rg', titular: 'requerente', data: '2015-06-10', detalhe: 'frente', legivel: true },
      { arquivo: '00-recebidos/IMG-20261120-WA0002.jpg', tipo: 'rg', titular: 'requerente', data: '2015-06-10', detalhe: 'verso', legivel: true },
      { arquivo: '00-recebidos/WhatsApp Image 2026-11-20.jpeg', tipo: 'comprovante_residencia', titular: 'requerente', data: '2026-06-01', detalhe: 'Conta de luz', legivel: true },
      { arquivo: '00-recebidos/IMG-20261120-WA0001 (1).jpg', tipo: 'rg', titular: 'requerente', data: '2015-06-10', detalhe: 'frente' },
      { arquivo: '00-recebidos/documento.pdf', tipo: 'laudo', titular: 'requerente', data: '2026-11-03', detalhe: 'ortopedista', legivel: false },
      { arquivo: '00-recebidos/foto.jpg', tipo: 'outro', titular: 'outro', data: '', detalhe: '' },
    ];
    const seco = organizarDocumentos(pasta, cls, { hoje: '2026-11-27', seco: true });
    assert.ok(existsSync(join(pasta, 'documentos', '00-recebidos', 'foto.jpg')), '--seco não move');
    assert.equal(seco.plano[0].destino, '01-identificacao/2015-06-10_rg_requerente_frente.jpg');
    const r = organizarDocumentos(pasta, cls, { hoje: '2026-11-27' });
    assert.deepEqual(r.plano.map((p) => [p.acao, p.destino]), [
      ['mover', '01-identificacao/2015-06-10_rg_requerente_frente.jpg'],
      ['mover', '01-identificacao/2015-06-10_rg_requerente_verso.jpg'],
      ['mover', '02-residencia/2026-06-01_comprovante_residencia_requerente_conta-de-luz.jpeg'],
      ['duplicado', '99-a-conferir/duplicados/2015-06-10_rg_requerente_frente.jpg'],
      ['mover', '05-saude/2026-11-03_laudo_requerente_ortopedista.pdf'],
      ['mover', '99-a-conferir/2026-11-27_outro_outro.jpg'],
    ]);
    for (const p of r.plano) assert.ok(existsSync(join(pasta, 'documentos', p.destino)), p.destino);
    const inv = lerInventario(pasta);
    assert.equal(inv.documentos.length, 6);
    assert.equal(inv.documentos[0].original, '00-recebidos/IMG-20261120-WA0001.jpg');
    assert.equal(inv.documentos.find((d) => d.tipo === 'laudo').sensivel, true);
    assert.deepEqual(listarParaOrganizar(pasta), [], 'tudo organizado');
    // o mesmo arquivo de novo, depois: duplicado do já organizado; nada é apagado
    writeFileSync(join(pasta, 'documentos', '00-recebidos', 'de-novo.jpg'), 'rg verso');
    assert.equal(listarParaOrganizar(pasta)[0].duplicado_de, '01-identificacao/2015-06-10_rg_requerente_verso.jpg');
    assert.throws(() => organizarDocumentos(pasta, [{ arquivo: '00-recebidos/de-novo.jpg', tipo: 'passaporte' }], { hoje: '2026-11-27' }), /Tipo de documento "passaporte"/);
    assert.throws(() => organizarDocumentos(pasta, [{ arquivo: '00-recebidos/de-novo.jpg', tipo: 'rg', titular: 'vizinho' }], { hoje: '2026-11-27' }), /Titular "vizinho"/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('documentos: checklist do benefício, vencidos, ilegíveis; pendências da equipe ficam ao gravar', () => {
  const { raiz, pasta } = caso();
  try {
    organizarDocumentos(pasta, [
      { arquivo: '00-recebidos/IMG-20261120-WA0001.jpg', tipo: 'rg', titular: 'requerente', data: '2015-06-10', detalhe: 'frente' },
      { arquivo: '00-recebidos/WhatsApp Image 2026-11-20.jpeg', tipo: 'comprovante_residencia', titular: 'requerente', data: '2026-06-01' },
      { arquivo: '00-recebidos/documento.pdf', tipo: 'laudo', titular: 'requerente', data: '2026-11-03', legivel: false },
    ], { hoje: '2026-11-27' });
    alterarCaso(pasta, (c) => { c.documentos_pendentes = ['procuração assinada (equipe)']; });
    const r = conferirDocumentos(pasta, { hoje: '2026-11-27', gravar: true });
    assert.deepEqual(r.faltam, ['folha resumo do CadÚnico']);
    assert.deepEqual(r.vencidos.map((v) => [v.tipo, v.idade, v.limite]), [['comprovante_residencia', 179, 90]]);
    assert.deepEqual(r.ilegiveis.map((i) => i.nome), ['laudo médico']);
    const pend = lerCaso(pasta).documentos_pendentes;
    assert.deepEqual(pend, ['procuração assinada (equipe)', 'folha resumo do CadÚnico', 'comprovante de residência atualizado (o de 01/06/2026 passou de 90 dias)', 'laudo médico legível (reenviar)']);
    // chegou o CadÚnico: some das pendências o que o ADV tinha posto; a da equipe fica
    writeFileSync(join(pasta, 'documentos', '00-recebidos', 'cad.pdf'), 'cadunico');
    organizarDocumentos(pasta, [{ arquivo: '00-recebidos/cad.pdf', tipo: 'cadunico', titular: 'requerente', data: '2026-02-10' }], { hoje: '2026-11-27' });
    conferirDocumentos(pasta, { hoje: '2026-11-27', gravar: true });
    assert.ok(!lerCaso(pasta).documentos_pendentes.includes('folha resumo do CadÚnico'));
    assert.ok(lerCaso(pasta).documentos_pendentes.includes('procuração assinada (equipe)'));
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('documentos: pasta padrão do caso novo (número, nome, benefício, detalhe)', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-pasta-'));
  try {
    mkdirSync(join(raiz, 'casos', '2026-007-outro'), { recursive: true });
    writeFileSync(join(raiz, 'casos', '2026-007-outro', 'caso.json'), JSON.stringify({ id: '2026-007-outro' }));
    assert.equal(pastaPadrao(raiz, { nome: 'Joana Maria da Silva (fictícia)', beneficio: 'bpc_loas', detalhe: 'Deficiência', ano: 2026 }), join(raiz, 'casos', '2026-008-joana-silva-bpc-deficiencia'));
    assert.equal(pastaPadrao(raiz, { nome: 'Lia', beneficio: 'salario_maternidade', ano: 2027 }), join(raiz, 'casos', '2027-001-lia-maternidade'));
    assert.throws(() => pastaPadrao(raiz, { nome: 'X', beneficio: 'loas' }), /Benefício "loas"/);
    assert.equal(nomeDoArquivo({ data: '2026-01-02', tipo: 'rg', titular: 'requerente', detalhe: 'Frente e Verso', ext: '.JPG' }), '2026-01-02_rg_requerente_frente-e-verso.jpg');
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('documentos: referencias/documentos.md repete tipos, validade, subpastas e checklist (fonte única)', () => {
  const md = readFileSync(join(RAIZ, 'referencias', 'documentos.md'), 'utf8');
  for (const [t, [g, nome, dias]] of Object.entries(TIPOS_DOCUMENTO)) assert.ok(md.includes(`| \`${t}\` | ${nome} | \`${PASTAS_DOCUMENTOS[g]}\` | ${dias ?? '—'} |`), `tipo ${t}`);
  for (const p of Object.values(PASTAS_DOCUMENTOS)) assert.ok(md.includes(`| \`${p}\` |`), `pasta ${p}`);
  for (const b of BENEFICIOS) {
    assert.ok(CHECKLIST[b], `benefício ${b} sem checklist`);
    assert.ok(md.includes(`| \`${b}\` | ${CHECKLIST[b].map((a) => a.map((x) => `\`${x}\``).join(' ou ')).join(' · ')} |`), `checklist ${b}`);
  }
});

test('seção Documentos: conta o que chegou sem ler o conteúdo e lista os de todos os casos, organizados e a organizar', () => {
  const { raiz, pasta } = caso();
  try {
    assert.equal(contarParaOrganizar(pasta), 6);
    organizarDocumentos(pasta, [
      { arquivo: '00-recebidos/IMG-20261120-WA0001.jpg', tipo: 'rg', titular: 'requerente', data: '2015-06-10', detalhe: 'frente', legivel: true },
      { arquivo: '00-recebidos/documento.pdf', tipo: 'laudo', titular: 'requerente', data: '2020-01-03', detalhe: 'ortopedista', legivel: false },
    ], { hoje: '2026-11-27' });
    assert.equal(contarParaOrganizar(pasta), 4, 'os organizados saem da conta');
    const l = documentosDoEscritorio([{ id: '2026-001-joana-silva-bpc', pasta, apelido: 'Joana (fictícia)' }], { hoje: '2026-11-27' });
    assert.equal(l.length, 6);
    assert.equal(l.filter((d) => !d.organizado).length, 4);
    const laudo = l.find((d) => d.tipo === 'laudo');
    assert.deepEqual([laudo.caso, laudo.legivel, laudo.titular], ['2026-001-joana-silva-bpc', false, 'requerente']);
    assert.ok(l.every((d) => !('conteudo' in d)), 'sem conteúdo');
    assert.equal(contarParaOrganizar(join(raiz, 'casos', 'nao-existe')), 0);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
