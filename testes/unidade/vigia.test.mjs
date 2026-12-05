// Vigia automática: intimações (prazo provisório), movimentos (linha de base e relevantes) e prazos em risco.
// Tudo com dados fictícios e sem rede (DJEN e DataJud simulados).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { criarCaso, lerCaso, registrarPrazo, alterarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { contarPrazo, criarCalendario, PRAZOS_COMUNS } from '../../ferramentas/lib/escritorio/prazos.mjs';
import { ligarIntimacoes } from '../../ferramentas/lib/escritorio/dia.mjs';
import { montarNumeroCnj } from '../../ferramentas/lib/nucleo/cnj.mjs';
import { vigiarIntimacoes, ligarIntimacao, intimacoesLigadas, vigiarMovimentos, vigiarPrazos, lerAlertas, classificarMovimento, MOVIMENTOS_RELEVANTES, PRAZO_PROVISORIO, ALERTAS_DE_PRAZO, ATOS_AGENDA } from '../../ferramentas/lib/escritorio/vigia.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NUM = montarNumeroCnj({ n: 4321, a: '2026', j: '4', tr: '05', o: '8300' }); // TRF5, fictício

function escritorio() {
  const esc = mkdtempSync(join(tmpdir(), 'adv-vigia-'));
  const pasta = join(esc, 'casos', '2026-950-vigia');
  criarCaso(pasta, { beneficio: 'bpc_loas', apelido: 'Vigia (fictício)', fase: 'judicial' });
  alterarCaso(pasta, (c) => { c.processos = [{ numero: NUM, tipo: 'judicial', tribunal: 'trf5' }]; });
  return { esc, pasta };
}

test('vigia: intimação nova ligada ao caso abre prazo PROVISÓRIO (o genérico mais curto), sem repetir', () => {
  const { esc, pasta } = escritorio();
  try {
    const itens = ligarIntimacoes([
      { id: 901, processo: NUM, tribunal: 'TRF5', tipo: 'Intimação', disponibilizacao: '2026-11-27', texto: 'fictício' },
      { id: 902, processo: montarNumeroCnj({ n: 99, a: '2026', j: '4', tr: '05', o: '8300' }), tribunal: 'TRF5', tipo: 'Intimação', disponibilizacao: '2026-11-27', texto: 'fictício' },
    ], esc);
    const r = vigiarIntimacoes(esc, itens, { config: { justica: 'federal' } });
    assert.equal(r.novos.length, 2);
    assert.match(r.novos.find((a) => !a.caso).texto, /SEM CASO/);
    const regra = PRAZOS_COMUNS[PRAZO_PROVISORIO];
    const esperado = contarPrazo({ disponibilizacao: '2026-11-27', dias: regra.dias, contagem: regra.contagem, calendario: criarCalendario({ justica: 'federal' }) }).vencimento;
    const p = lerCaso(pasta).prazos.find((x) => x.provisorio);
    assert.equal(p.vencimento, esperado);
    assert.equal(p.conferido_por, '');
    assert.equal(p.intimacao_id, '901');
    assert.ok(lerCaso(pasta).anotacoes.some((a) => a.tipo === 'intimacao' && a.por === 'vigia'));
    // segunda passada: nada novo, nenhum prazo duplicado
    assert.equal(vigiarIntimacoes(esc, itens).novos.length, 0);
    assert.equal(lerCaso(pasta).prazos.filter((x) => x.provisorio).length, 1);
    assert.equal(lerAlertas(esc).length, 2);
    // linha de base: --so-marcar registra como vista sem prazo nem alerta
    const outra = ligarIntimacoes([{ id: 903, processo: NUM, tribunal: 'TRF5', tipo: 'Intimação', disponibilizacao: '2026-11-26' }], esc);
    assert.equal(vigiarIntimacoes(esc, outra, { soMarcar: true }).novos.length, 0);
    assert.equal(vigiarIntimacoes(esc, outra).novos.length, 0);
    assert.equal(lerCaso(pasta).prazos.filter((x) => x.provisorio).length, 1);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('vigia: movimentos — primeira consulta é só linha de base; depois, só os relevantes viram alerta', async () => {
  const { esc, pasta } = escritorio();
  try {
    const movs = [{ data: '2026-11-01', codigo: 26, nome: 'Distribuído por sorteio', complementos: [] }];
    const consultar = async () => ({ encontrado: true, instancias: [{ grau: 'JE', movimentos: [...movs] }] });
    const a = await vigiarMovimentos(esc, { consultar });
    assert.equal(a.processos, 1);
    assert.equal(a.novos.length, 0);
    assert.ok(existsSync(join(pasta, 'adv', 'movimentos.json')));
    movs.push({ data: '2026-11-25', codigo: 85, nome: 'Petição', complementos: [] });
    movs.push({ data: '2026-11-26', codigo: 970, nome: 'Designada Perícia', complementos: ['médica'] });
    const b = await vigiarMovimentos(esc, { consultar });
    assert.equal(b.novos.length, 1);
    assert.match(b.novos[0].texto, /PERÍCIA em 26\/11\/2026/);
    assert.ok(lerCaso(pasta).anotacoes.some((x) => x.tipo === 'movimento' && /Perícia/.test(x.texto)));
    assert.equal((await vigiarMovimentos(esc, { consultar })).novos.length, 0);
    // erro de rede num processo não derruba a vigia
    const c = await vigiarMovimentos(esc, { consultar: async () => { throw new Error('fora do ar'); } });
    assert.match(c.erros[0], /fora do ar/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('vigia: classifica sentença, trânsito, RPV e ignora movimentos de rotina', () => {
  assert.equal(classificarMovimento({ nome: 'Julgado procedente o pedido' })?.id, 'sentenca');
  assert.equal(classificarMovimento({ nome: 'Transitado em Julgado' })?.id, 'transito');
  assert.equal(classificarMovimento({ nome: 'Expedição de Requisição de Pequeno Valor' })?.id, 'pagamento');
  assert.equal(classificarMovimento({ nome: 'Conclusos para despacho' }), null);
  assert.equal(classificarMovimento({ nome: 'Remessa' }), null);
});

test('vigia: prazos — interno sem conferência, último dia útil, vencido em aberto; um alerta por dia', () => {
  const { esc, pasta } = escritorio();
  try {
    registrarPrazo(pasta, { descricao: 'Réplica', vencimento: '2026-12-01', interno: '2026-11-26' }); // ter; hoje sex 27/11
    registrarPrazo(pasta, { descricao: 'Recurso inominado', vencimento: '2026-11-30' }); // seg = último dia útil
    registrarPrazo(pasta, { descricao: 'Manifestação', vencimento: '2026-11-20' }); // passou
    registrarPrazo(pasta, { descricao: 'Apelação', vencimento: '2026-12-18', conferido_por: 'Dra. X' }); // folgado
    const r = vigiarPrazos(esc, { data: '2026-11-27' });
    const textos = r.novos.map((a) => a.texto).join('\n');
    assert.match(textos, /Réplica — prazo interno \(26\/11\/2026\) chegou SEM dupla conferência/);
    assert.match(textos, /Recurso inominado — último dia útil antes do fatal \(30\/11\/2026\)/);
    assert.match(textos, /Manifestação — fatal 20\/11\/2026 PASSOU/);
    assert.doesNotMatch(textos, /Apelação/);
    assert.equal(vigiarPrazos(esc, { data: '2026-11-27' }).novos.length, 0);
    assert.ok(vigiarPrazos(esc, { data: '2026-11-30' }).novos.some((a) => /Recurso inominado — o fatal é HOJE/.test(a.texto)));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('vigia: referencias/vigia.md repete as regras do código (fonte única)', () => {
  const md = readFileSync(join(RAIZ, 'referencias', 'vigia.md'), 'utf8');
  for (const m of MOVIMENTOS_RELEVANTES) assert.ok(md.includes(`| ${m.rotulo} |`), `falta ${m.rotulo} na referência`);
  for (const k of Object.keys(ALERTAS_DE_PRAZO)) assert.ok(md.includes(`\`${k}\``), `falta ${k} na referência`);
  assert.ok(md.includes(`\`${PRAZO_PROVISORIO}\``));
  for (const a of ATOS_AGENDA) assert.ok(md.includes(`| ${a.rotulo} | \`${a.tipo}\` |`), `falta ${a.rotulo} na referência`);
});

test('vigia: intimação SEM CASO guarda a comunicação e "ligar" abre o mesmo prazo provisório no caso, uma vez só', async () => {
  const { esc } = escritorio();
  const { intimacoesDoEscritorio } = await import('../../ferramentas/lib/escritorio/painel-web.mjs');
  const outro = join(esc, 'casos', '2026-951-outro');
  criarCaso(outro, { beneficio: 'bpc_loas', apelido: 'Outro (fictício)', fase: 'judicial' });
  const NUM2 = montarNumeroCnj({ n: 77, a: '2026', j: '4', tr: '05', o: '8300' });
  try {
    const itens = ligarIntimacoes([{ id: 960, processo: NUM2, tribunal: 'TRF5', tipo: 'Intimação', disponibilizacao: '2026-11-27', texto: 'fictício' }], esc);
    const aviso = vigiarIntimacoes(esc, itens, { config: { justica: 'federal' } }).novos[0];
    assert.equal(aviso.caso, null);
    assert.equal(aviso.intimacao.processo, NUM2);
    assert.doesNotMatch(aviso.texto, /adv caso processo/, 'o aviso não manda ao terminal');
    assert.equal(intimacoesDoEscritorio(esc, { data: '2026-11-28' }).avisos.find((a) => a.sem_caso).intimacao_id, '960');
    const r = ligarIntimacao(esc, { id: '960', caso: '2026-951-outro', por: 'Equipe (fictício)', config: { justica: 'federal' } });
    const regra = PRAZOS_COMUNS[PRAZO_PROVISORIO];
    const esperado = contarPrazo({ disponibilizacao: '2026-11-27', dias: regra.dias, contagem: regra.contagem, calendario: criarCalendario({ justica: 'federal' }) }).vencimento;
    assert.equal(r.prazo.vencimento, esperado);
    const k = lerCaso(outro);
    assert.deepEqual(k.processos.map((p) => p.numero), [NUM2], 'o processo fica vinculado: as próximas chegam ligadas');
    assert.equal(k.prazos.filter((p) => p.intimacao_id === '960' && p.provisorio).length, 1);
    assert.ok(k.anotacoes.some((a) => a.tipo === 'intimacao' && a.por === 'Equipe (fictício)'));
    assert.ok(intimacoesLigadas(esc).has('960'));
    const im = intimacoesDoEscritorio(esc, { data: '2026-11-28' });
    assert.equal(im.avisos.filter((a) => a.sem_caso).length, 0, 'a ligada sai da lista de sem caso');
    assert.ok(im.avisos.some((a) => a.caso === '2026-951-outro'));
    assert.ok(im.avisos.every((a) => !('intimacao' in a)), 'o texto da comunicação não vai para a tela');
    assert.throws(() => ligarIntimacao(esc, { id: '960', caso: '2026-951-outro' }), /já foi ligada/);
    assert.throws(() => ligarIntimacao(esc, { id: '999', caso: '2026-951-outro' }), /não encontrada/);
    assert.equal(ligarIntimacoes([{ id: 961, processo: NUM2 }], esc)[0].caso, outro, 'a próxima do mesmo processo já vem ligada');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
