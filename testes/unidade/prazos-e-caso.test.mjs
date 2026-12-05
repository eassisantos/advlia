import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { contarPrazo, criarCalendario } from '../../ferramentas/lib/escritorio/prazos.mjs';
import { lerNumeroCnj, montarNumeroCnj } from '../../ferramentas/lib/nucleo/cnj.mjs';
import { CARIMBO } from '../../ferramentas/lib/nucleo/versao.mjs';
import { criarCaso, verificarCaso, mudarEtapa, alterarCaso, decidirViabilidade, aprovarPortao, portaoPendente, registrarPrazo, anotar, lerCaso, conferirPesquisa, conferirPeca, lerVeredito, montarPainel } from '../../ferramentas/lib/escritorio/caso.mjs';
import { lerCnis } from '../../ferramentas/lib/fontes/cnis.mjs';
import { resumirComunicacao } from '../../ferramentas/lib/fontes/apis.mjs';

test('prazo: 15 dias úteis na Justiça Federal pulam 08/12 e a suspensão de fim de ano', () => {
  const r = contarPrazo({ intimacao: '2026-11-27', dias: 15 });
  assert.equal(r.vencimento, '2027-01-21');
});

test('prazo: DJEN — intimação no 1º dia útil após a disponibilização', () => {
  const r = contarPrazo({ disponibilizacao: '2026-11-27', dias: 5 }); // sexta → intimação segunda 30/11
  assert.ok(r.passos[0].includes('2026-11-30'));
  assert.equal(r.vencimento, '2026-12-07');
});

test('prazo: corridos administrativo com vencimento no domingo vai para segunda', () => {
  const r = contarPrazo({ intimacao: '2026-11-27', dias: 30, contagem: 'corridos', calendario: criarCalendario({ justica: 'administrativo' }) });
  assert.equal(r.vencimento, '2026-12-28');
});

test('prazo: Carnaval e semana santa na federal, não na estadual', () => {
  const fed = criarCalendario({ justica: 'federal' });
  const est = criarCalendario({ justica: 'estadual' });
  assert.equal(fed.util('2026-02-16'), false); // segunda de Carnaval
  assert.equal(est.util('2026-02-16'), true);
  assert.equal(fed.util('2026-04-01'), false); // quarta santa
  assert.equal(est.util('2026-04-03'), false); // sexta da Paixão (nacional)
  assert.equal(fed.util('2026-11-20'), false); // Consciência Negra
});

test('CNJ: valida dígito e acha o tribunal', () => {
  const n = lerNumeroCnj('0000832-35.2018.4.01.3202');
  assert.equal(n.tribunal, 'trf1');
  assert.equal(n.numero, '00008323520184013202');
  assert.throws(() => lerNumeroCnj('0000832-36.2018.4.01.3202'), /Dígito/);
  const m = montarNumeroCnj({ n: 1234, a: '2026', j: '8', tr: '26', o: '0100' });
  assert.equal(lerNumeroCnj(m).tribunal, 'tjsp');
});

test('pesquisa: todas as citações da linha, tribunal e número completo', () => {
  const p = conferirPesquisa([
    '- **Tema 642/STJ** — tese — fonte: https://processo.stj.jus.br/x — conferido em 2026-12-01',
    '- **Tema 350/STF** (RE 631240) — tese — https://portal.stf.jus.br/x — conferido em 2026-12-01',
    '- TNU Súmula 6 — fonte: https://www2.cjf.jus.br/y — conferido em 2026-12-01',
    '| C1 | Tema 642/STJ | resumo sem link |',
    '- REsp 1.354.908/SP — https://a — conferido em 2026-12-01; ver também REsp 1.112.557',
    '- Tema 1124/STJ — https://b — não conferido na fonte oficial (bloqueio) — conferido em 2026-12-01',
  ].join('\n'));
  assert.ok(p.problemas.some((x) => x.includes('1.112.557'))); // citado de passagem, sem linha própria
  assert.ok(p.problemas.some((x) => x.includes('Tema 1124'))); // marcado como não conferido
  assert.ok(!p.problemas.some((x) => x.includes('linha 4'))); // tabela de resumo pode repetir
  assert.ok(!p.problemas.some((x) => x.includes('631240'))); // paradigma entre parênteses
  const peca = conferirPeca('Tema 642 do STJ; Súmula 6 da TNU; Súmula 6 do STJ; REsp 1.354.908; REsp 1.354.909.', p.citacoes);
  assert.ok(peca.some((x) => x.includes('Súmula 6 do STJ')));
  assert.ok(peca.some((x) => x.includes('1.354.909')));
  assert.ok(!peca.some((x) => x.includes('Tema 642')));
  assert.ok(!peca.some((x) => x.includes('Súmula 6 da TNU')));
});

test('pesquisa e peça: citação sem link reprova; julgado fora da pesquisa reprova', () => {
  const ok = '- **Tema 995/STJ** — tese: "…" — fonte: https://processo.stj.jus.br/x — conferido em 2026-11-27 — favorece: sim';
  const ruim = '- Tema 1125/STF diz que conta';
  const r = conferirPesquisa(`${ok}\n${ruim}`);
  assert.equal(r.citacoes.length, 1);
  assert.ok(r.problemas.some((p) => p.includes('linha 2')));
  const p = conferirPeca('Conforme o Tema 995 do STJ e o Tema 350 do STF. [lacuna: RG]', ['Tema 995']);
  assert.ok(p.some((x) => x.includes('Tema 350')));
  assert.ok(!p.some((x) => x.includes('Tema 995')));
  assert.ok(p.some((x) => x.includes('pendente')));
  assert.equal(lerVeredito('…\n\nVEREDITO: APROVADO\n'), 'APROVADO');
  assert.equal(lerVeredito('VEREDITO: APROVADO\nmais texto'), null);
});

test('caso: criar, etapas, prazos, verificar e painel', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-'));
  try {
    const pasta = join(raiz, 'casos', '2026-900-teste');
    criarCaso(pasta, { beneficio: 'aposentadoria' });
    assert.equal(verificarCaso(pasta).erros.length, 0);
    assert.throws(() => mudarEtapa(pasta, 'calculo', '', { pularMotivo: 'teste' }), /pula o portão 1/);
    assert.throws(() => mudarEtapa(pasta, 'viabilidade'), /pular-motivo/);
    mudarEtapa(pasta, 'viabilidade', '', { pularMotivo: 'teste' });
    const v = verificarCaso(pasta);
    assert.ok(v.erros.some((e) => e.includes('adv/contato.md')));
    assert.ok(!v.erros.some((e) => e.includes('adv/triagem.md'))); // pulada com motivo
    writeFileSync(join(pasta, 'adv', 'contato.md'), 'ok');
    assert.equal(verificarCaso(pasta).erros.length, 0);
    // notas do Redator não são peça: citação sem conferência nelas não reprova
    mkdirSync(join(pasta, 'adv', 'pecas'), { recursive: true });
    writeFileSync(join(pasta, 'adv', 'pecas', 'notas-inicial.md'), 'Ver o Tema 999 do STJ [lacuna: x]');
    assert.equal(verificarCaso(pasta).erros.length, 0);
    // resultado gravado por versão anterior gera aviso
    writeFileSync(join(pasta, 'adv', 'rural.json'), JSON.stringify({ gerado_por: 'adv 0.0.1' }));
    assert.ok(verificarCaso(pasta).avisos.some((a) => a.includes('rural.json') && a.includes('0.0.1')));
    writeFileSync(join(pasta, 'adv', 'rural.json'), JSON.stringify({ gerado_por: CARIMBO }));
    assert.ok(!verificarCaso(pasta).avisos.some((a) => a.includes('rural.json')));
    const c = registrarPrazo(pasta, { descricao: 'réplica', vencimento: '2026-11-20' });
    assert.equal(c.prazos[0].interno, '2026-11-18'); // 2 dias úteis antes (19/11 e 18/11; 20/11 é feriado mas é o fatal)
    assert.ok(verificarCaso(pasta, { data: '2026-11-27' }).erros.some((e) => e.includes('VENCIDO')));
    alterarCaso(pasta, (k) => { k.etapa = 'protocolo'; }); // caso que chegou ao protocolo por fora (edição manual)
    assert.ok(verificarCaso(pasta).erros.some((e) => e.includes('revisão APROVADA')));
    const painel = montarPainel(raiz, { data: '2026-11-27' });
    assert.equal(painel.total, 1);
    assert.equal(painel.prazos[0].faltam, -7);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('cnis: rascunho a partir do texto', () => {
  const texto = [
    'Seq.   NIT              Código Emp.     Origem do Vínculo',
    '1      123.45678.90-1   12.345.678/0001-90  EMPRESA FICTICIA LTDA   Empregado   01/02/1988   28/04/1995   PEXT',
    'Competência  Remuneração',
    '07/1994   180,00     08/1994   1.180,50',
    '2      123.45678.90-1   CONTRIBUINTE INDIVIDUAL   01/01/2014',
  ].join('\n');
  const r = lerCnis(texto, { emissao: '2026-11-20' });
  assert.equal(r.periodos.length, 2);
  assert.equal(r.periodos[0].inicio, '1988-02-01');
  assert.deepEqual(r.periodos[0].indicadores, ['PEXT']);
  assert.equal(r.periodos[1].tipo, 'contribuinte_individual');
  assert.equal(r.periodos[1].fim, '2026-11-20');
  assert.deepEqual(r.salarios.map((s) => s.valor), [180, 1180.5]);
});

test('djen: resumo de comunicação tira HTML', () => {
  const c = resumirComunicacao({ id: 1, hash: 'h', data_disponibilizacao: '2026-11-25', siglaTribunal: 'TRF1', texto: '<p>Intime-se   a parte</p>', destinatarios: [{ nome: 'X', polo: 'A' }], destinatarioadvogados: [{ advogado: { nome: 'Y', numero_oab: '1', uf_oab: 'SP' } }] });
  assert.equal(c.texto, 'Intime-se a parte');
  assert.equal(c.advogados[0], 'Y OAB 1/SP');
});

test('cnis: PDF fictício no layout real (vínculo, benefício, recolhimento, indicadores por competência)', async () => {
  const { textoDoPdf } = await import('../../ferramentas/lib/fontes/cnis.mjs');
  const pdf = new URL('../fixtures/cnis-ficticio.pdf', import.meta.url).pathname;
  const r = lerCnis(textoDoPdf(pdf), { emissao: '2026-11-20' });
  assert.deepEqual(r.periodos.map((p) => p.tipo), ['empregado', 'beneficio_incapacidade', 'empregado', 'contribuinte_individual', 'outro']);
  assert.equal(r.periodos[2].fim, '2026-11-20'); // sem data de saída
  const s = Object.fromEntries(r.salarios.map((x) => [x.competencia, x]));
  assert.equal(s['2014-01'].valor, 1310); // salário de contribuição, não a contribuição
  assert.equal(s['2014-02'].em_atraso, true);
  assert.deepEqual(s['1994-11'].indicadores, ['PREM-EXT']);
  assert.equal(s['1994-12'].indicadores, undefined);
  assert.deepEqual(s['2019-12'].indicadores, ['PSC-MEN-SM-EC103']);
  assert.equal(r.salarios.length, 13);
});

test('caso: anotações (nota, documento recebido, prazo cumprido com protocolo) pelo comando', async () => {
  const { spawnSync } = await import('node:child_process');
  const raiz = mkdtempSync(join(tmpdir(), 'adv-anot-'));
  try {
    const pasta = join(raiz, '2026-900-anot');
    criarCaso(pasta, { beneficio: 'bpc_loas', apelido: 'Teste (fictício)' });
    const adv = (...a) => spawnSync(process.execPath, ['ferramentas/adv.mjs', ...a], { encoding: 'utf8' });
    assert.throws(() => anotar(pasta, { texto: '  ' }), /texto/);
    assert.equal(adv('caso', 'anotar', '--caso', pasta, '--texto', 'Cliente ligou (fictício)', '--por', 'Dra. X').status, 0);
    assert.equal(adv('caso', 'pendente', '--caso', pasta, '--documento', 'CadÚnico').status, 0);
    assert.notEqual(adv('caso', 'pendente', '--caso', pasta, '--documento', 'RG', '--remover', '--recebido').status, 0);
    assert.equal(adv('caso', 'pendente', '--caso', pasta, '--documento', 'CadÚnico', '--remover', '--recebido', '--por', 'Dra. X').status, 0);
    assert.equal(adv('caso', 'prazo', '--caso', pasta, '--descricao', 'Recurso ao CRPS', '--vencimento', '2026-12-28', '--justica', 'administrativo', '--por', 'Dra. X').status, 0);
    assert.equal(adv('caso', 'cumprir', '--caso', pasta, '--descricao', 'Recurso ao CRPS', '--protocolo', '123 (fictício)', '--por', 'Dra. X').status, 0);
    const c = lerCaso(pasta);
    assert.deepEqual(c.documentos_pendentes, []);
    assert.deepEqual(c.anotacoes.map((a) => a.tipo), ['nota', 'documento', 'prazo', 'prazo']);
    assert.match(c.anotacoes[3].texto, /Prazo cumprido: Recurso ao CRPS \(protocolo 123/);
    const p = c.prazos[0];
    assert.equal(p.cumprido, true); assert.equal(p.protocolo, '123 (fictício)'); assert.equal(p.cumprido_por, 'Dra. X');
    assert.ok(c.anotacoes.every((a) => a.por === 'Dra. X'));
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('portões: sair para a frente só com a decisão da advogada; arquivo mudado pede nova decisão; voltar e encerrar livres', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-portao-'));
  try {
    const pasta = join(raiz, 'casos', '2026-901-portao');
    criarCaso(pasta, { beneficio: 'aposentadoria', etapa: 'viabilidade' });
    mkdirSync(join(pasta, 'adv'), { recursive: true });
    writeFileSync(join(pasta, 'adv', 'viabilidade.md'), 'viável');
    assert.throws(() => mudarEtapa(pasta, 'contratacao'), /não decidiu a viabilidade/);
    assert.equal(mudarEtapa(pasta, 'triagem', 'faltou dado', { por: 'Equipe' }).historico.at(-1).por, 'Equipe'); // voltar é livre
    mudarEtapa(pasta, 'viabilidade');
    decidirViabilidade(pasta, { decisao: 'aceitar', por: 'Advogada' });
    mudarEtapa(pasta, 'contratacao');
    alterarCaso(pasta, (k) => { k.etapa = 'estrategia'; });
    writeFileSync(join(pasta, 'adv', 'estrategia.md'), 'v1');
    assert.match(portaoPendente(pasta, lerCaso(pasta), 'estrategia'), /não aprovou a estratégia/);
    aprovarPortao(pasta, { portao: 2, decisao: 'aprovar', por: 'Advogada' });
    assert.equal(portaoPendente(pasta, lerCaso(pasta), 'estrategia'), null);
    writeFileSync(join(pasta, 'adv', 'estrategia.md'), 'v2 mudada depois');
    assert.throws(() => mudarEtapa(pasta, 'pesquisa'), /mudou depois da decisão/);
    aprovarPortao(pasta, { portao: 2, decisao: 'aprovar', por: 'Advogada' });
    mudarEtapa(pasta, 'pesquisa');
    assert.throws(() => mudarEtapa(pasta, 'protocolo', '', { pularMotivo: 'x' }), /pula o portão 3/);
    assert.equal(mudarEtapa(pasta, 'encerrado', 'desistência', { pularMotivo: 'cliente desistiu' }).etapa, 'encerrado'); // encerrar não passa por portão
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
