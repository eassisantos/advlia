// Cadastro do caso (decisão do dono, 03/12/2026): caso parecido, registro de alterações (CPF e RG mascarados), pacote
// de contratação que cai quando um campo dele muda, arquivar (reversível) e excluir só o criado por engano.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { criarCaso, atualizarCampos, alterarCaso, lerCaso, registrarPrazo, casosParecidos, arquivarCaso, excluirCaso, montarPainel, pastaPadrao, CAMPOS_DO_PACOTE, CAMPOS_CLIENTE, CAMPOS_CONTRATO } from '../../ferramentas/lib/escritorio/caso.mjs';

const ADV = join(import.meta.dirname, '..', '..', 'ferramentas', 'adv.mjs');
const novoEscritorio = () => mkdtempSync(join(tmpdir(), 'adv-cadastro-'));
const novo = (esc, nome, extra = {}) => {
  const p = pastaPadrao(esc, { nome, beneficio: 'bpc_loas' });
  criarCaso(p, { beneficio: 'bpc_loas', apelido: nome.split(' ')[0] });
  atualizarCampos(p, 'cliente', { nome, ...extra }, { por: 'Ana (fictícia)' });
  return p;
};

test('campos do pacote estão nas listas da lib', () => {
  for (const k of CAMPOS_DO_PACOTE.cliente) assert.ok(CAMPOS_CLIENTE.includes(k), k);
  for (const k of CAMPOS_DO_PACOTE.contrato) assert.ok(CAMPOS_CONTRATO.includes(k), k);
});

test('caso parecido: mesmo nome sem acento ou mesmos 8 últimos dígitos do telefone; o adv caso novo recusa sem --mesmo-assim', () => {
  const esc = novoEscritorio();
  try {
    novo(esc, 'Joana Teste (fictícia)', { telefone: '+55 82 99999-1234' });
    assert.equal(casosParecidos(esc, { nome: 'JOANA teste (fictícia)' })[0].motivo, 'mesmo nome');
    assert.equal(casosParecidos(esc, { telefone: '(82) 9 9999-1234' })[0].motivo, 'mesmo telefone');
    assert.deepEqual(casosParecidos(esc, { nome: 'Outra Pessoa (fictícia)', telefone: '1234' }), []);
    const rodar = (...a) => execFileSync(process.execPath, [ADV, 'caso', 'novo', ...a, '--escritorio', esc, '--json'], { encoding: 'utf8', stdio: 'pipe' });
    assert.throws(() => rodar('--nome', 'Joana Teste (fictícia)', '--beneficio', 'bpc_loas'), /parecido/);
    const r = JSON.parse(rodar('--nome', 'Joana Teste (fictícia)', '--beneficio', 'revisao', '--mesmo-assim', '--por', 'Ana (fictícia)'));
    assert.equal(r.criado_por, 'Ana (fictícia)');
    assert.equal(r.parecidos.length, 1);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('alterações: de/para com quem e quando, CPF mascarado; sem mudança, nada é registrado', () => {
  const esc = novoEscritorio();
  try {
    const p = novo(esc, 'Rita Teste (fictícia)');
    atualizarCampos(p, 'cliente', { cpf: '123.456.789-01', profissao: 'costureira' }, { por: 'Ana (fictícia)' });
    atualizarCampos(p, 'cliente', { profissao: 'costureira' }, { por: 'Ana (fictícia)' });
    const alt = lerCaso(p).alteracoes;
    const cpf = alt.find((a) => a.campo === 'cpf');
    assert.equal(cpf.para, '•••01');
    assert.ok(!JSON.stringify(alt).includes('123.456'));
    assert.equal(alt.filter((a) => a.campo === 'profissao').length, 1);
    assert.equal(cpf.por, 'Ana (fictícia)');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('pacote aprovado: mudar um campo dele antes da assinatura derruba a aprovação; depois de assinado, honorários não mudam', () => {
  const esc = novoEscritorio();
  try {
    const p = novo(esc, 'Lúcia Teste (fictícia)');
    alterarCaso(p, (c) => { c.contrato = { ...(c.contrato || {}), honorarios_percentual: 30, pacote_aprovado_por: 'Dra. (fictícia)', pacote_aprovado_em: '2026-12-01', pacote_hash: 'a'.repeat(64) }; });
    atualizarCampos(p, 'cliente', { cidade_uf: 'Cidade Exemplo/UF' });
    assert.equal(lerCaso(p).contrato.pacote_aprovado_por, 'Dra. (fictícia)', 'campo fora do pacote não derruba');
    atualizarCampos(p, 'cliente', { estado_civil: 'casada' }, { por: 'Ana (fictícia)' });
    const ct = lerCaso(p).contrato;
    assert.equal(ct.pacote_aprovado_por, undefined);
    assert.equal(ct.pacote_desatualizado, true);
    assert.match(ct.pacote_anterior.motivo, /cliente\.estado_civil/);
    atualizarCampos(p, 'contrato', { assinado_em: '2026-12-02' });
    assert.throws(() => atualizarCampos(p, 'contrato', { honorarios_percentual: 20 }), /aditivo/);
    assert.equal(lerCaso(p).contrato.honorarios_percentual, 30);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('arquivar: recusa com prazo aberto; sai do painel e vai para arquivados; desarquivar volta; anotação de cada vez', () => {
  const esc = novoEscritorio();
  try {
    const p = novo(esc, 'Maria Teste (fictícia)');
    registrarPrazo(p, { descricao: 'recurso (fictício)', vencimento: '2026-12-20' });
    assert.throws(() => arquivarCaso(p, { por: 'Dra. (fictícia)' }), /prazo/);
    alterarCaso(p, (c) => { c.prazos[0].cumprido = true; });
    assert.throws(() => arquivarCaso(p, {}), /--por/);
    arquivarCaso(p, { por: 'Dra. (fictícia)', motivo: 'desistiu', data: '2026-12-03' });
    const pa = montarPainel(esc, { data: '2026-12-03' });
    assert.equal(pa.casos.length, 0);
    assert.equal(pa.arquivados[0].motivo, 'desistiu');
    assert.throws(() => arquivarCaso(p, { por: 'Dra. (fictícia)' }), /já está arquivado/);
    arquivarCaso(p, { por: 'Dra. (fictícia)', desfazer: true });
    assert.equal(montarPainel(esc, { data: '2026-12-03' }).casos.length, 1);
    assert.equal(lerCaso(p).anotacoes.filter((a) => /arquivado/.test(a.texto)).length, 2);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('excluir (Lote B): qualquer caso, com o apelido digitado, vai para a lixeira; o que antes impedia agora avisa', () => {
  const esc = novoEscritorio();
  try {
    const p = novo(esc, 'Engano Teste (fictício)');
    assert.equal(excluirCaso(p).pode, true);
    assert.deepEqual(excluirCaso(p, { outros: ['tem contato do WhatsApp ligado'] }).avisos, ['tem contato do WhatsApp ligado']);
    assert.throws(() => excluirCaso(p, { confirmar: 'outro', por: 'Dra. (fictícia)' }), /apelido/);
    const comNota = novo(esc, 'Nota Teste (fictício)');
    writeFileSync(join(comNota, 'laudo.pdf'), 'x');
    assert.match(excluirCaso(comNota).avisos.join(), /arquivo/);
    const r = excluirCaso(comNota, { confirmar: 'Nota', por: 'Dra. (fictícia)' });
    assert.equal(r.excluido, true);
    assert.match(r.lixeira, /^l-[0-9a-f]{10}$/);
    assert.equal(existsSync(comNota), false);
    assert.ok(existsSync(join(esc, 'lixeira', r.lixeira, 'caso', 'laudo.pdf')), 'vai inteiro, com os arquivos');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('item 196: de onde veio cada arquivo (painel com quem e quando, WhatsApp pelo nome, pasta pela data); sem link', async () => {
  const { origemDoArquivo, receberDocumento, listarParaOrganizar } = await import('../../ferramentas/lib/escritorio/documentos.mjs');
  const { mkdirSync } = await import('node:fs');
  const esc = novoEscritorio();
  try {
    const p = novo(esc, 'Origem Teste (fictícia)');
    const tmp = join(esc, 'rg.pdf'); writeFileSync(tmp, '%PDF-1.4 teste');
    receberDocumento(p, tmp, { nome: 'rg.pdf', por: 'Ana (fictícia)', hoje: '2026-12-02' });
    mkdirSync(join(p, 'documentos', '00-recebidos'), { recursive: true });
    writeFileSync(join(p, 'documentos', '00-recebidos', '2026-12-01-laudo-abc123.pdf'), '%PDF-1.4 zap');
    writeFileSync(join(p, 'documentos', '00-recebidos', 'solto.pdf'), '%PDF-1.4 solto');
    const l = Object.fromEntries(listarParaOrganizar(p).map((d) => [d.arquivo.split('/').pop(), d]));
    assert.deepEqual([l['rg.pdf'].origem, l['rg.pdf'].por, l['rg.pdf'].em], ['painel', 'Ana (fictícia)', '2026-12-02']);
    assert.deepEqual([l['2026-12-01-laudo-abc123.pdf'].origem, l['2026-12-01-laudo-abc123.pdf'].em], ['whatsapp', '2026-12-01']);
    assert.equal(l['solto.pdf'].origem, 'pasta');
    assert.match(l['solto.pdf'].em, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(origemDoArquivo(p, '01-identificacao/x.pdf', { detalhe: 'whatsapp' }).origem, 'whatsapp');
    assert.ok(!JSON.stringify(l).includes('http'));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('item 192: o painel recebe por onde o caso passou e o que pulou (funil pelas passagens)', async () => {
  const { extrasDoPainelWeb } = await import('../../ferramentas/lib/escritorio/painel-web.mjs');
  const { mudarEtapa } = await import('../../ferramentas/lib/escritorio/caso.mjs');
  const esc = novoEscritorio();
  try {
    const p = novo(esc, 'Funil Teste (fictício)');
    mudarEtapa(p, 'triagem', { nota: 'teste' });
    const p2 = pastaPadrao(esc, { nome: 'Pulou Teste (fictício)', beneficio: 'revisao' });
    criarCaso(p2, { beneficio: 'revisao', etapa: 'contratacao' });
    const x = extrasDoPainelWeb(esc).casos;
    const a = x[lerCaso(p).id]; const b = x[lerCaso(p2).id];
    assert.deepEqual(a.passou, ['contato', 'triagem']);
    assert.deepEqual(a.puladas, []);
    assert.deepEqual(b.passou, ['contratacao']);
    assert.deepEqual(b.puladas, ['contato', 'triagem', 'viabilidade']);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
