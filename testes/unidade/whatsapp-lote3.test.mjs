// Lote 3 de docs/plano-dois-whatsapps-e-atendimento.md (06/12/2026): ligar o contato ao caso pelo telefone, a ferramenta
// só de leitura `situacao_do_caso`, a fase `cliente` nas instruções e a guarda de datas na resposta a quem é cliente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarEscritorio } from '../dados/escritorio-de-teste.mjs';
import { ETAPA_PARA_O_CLIENTE, casosDoTelefone, situacaoDoCaso, textoDaSituacao, datasDoTexto, datasInventadas } from '../../ferramentas/lib/atendimento/cliente.mjs';
import { ETAPAS, listarCasos, alterarCaso, lerCaso, atualizarCampos } from '../../ferramentas/lib/escritorio/caso.mjs';
import { lerEstado, lerFila, idDoContato, novoEstado } from '../../ferramentas/lib/atendimento/estado.mjs';
import { atender } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { executar, garantirCaso } from '../../ferramentas/lib/atendimento/ferramentas.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { instrucoes } from '../../ferramentas/lib/atendimento/instrucoes.mjs';
import { criarModeloFalso } from '../../ferramentas/lib/atendimento/modelo-falso.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NUM = '5582999990077';
const AGORA = new Date('2026-12-02T10:00:00');
const comEscritorio = async (fn) => {
  const esc = montarEscritorio(mkdtempSync(join(tmpdir(), 'adv-lote3-')));
  try { return await fn(esc); } finally { rmSync(esc, { recursive: true, force: true }); }
};
const primeiroCaso = (esc) => listarCasos(esc)[0];
/** Um caso de cliente com este telefone, em acompanhamento, com agenda, prazo conferido, prazo não conferido e anotação. */
function prepararCliente(pasta, telefone = '(82) 99999-0077') {
  alterarCaso(pasta, (c) => {
    c.cliente = { ...(c.cliente || {}), nome: 'Joana Teste (fictícia)', telefone, consentimento_lgpd: true, consentimento_em: '2026-11-20' };
    c.etapa = 'acompanhamento';
    c.proxima_acao = { descricao: 'acompanhar a resposta do INSS', data: '2026-12-20', responsavel: '' };
    c.agenda = [
      { tipo: 'pericia_medica', data: '2026-12-10', hora: '09:30', local: 'Agência do INSS (fictícia)' },
      { tipo: 'audiencia', data: '2027-01-15', hora: '14:00', a_confirmar: true },
      { tipo: 'atendimento', data: '2026-11-01', hora: '10:00' },
    ];
    c.prazos = [
      { descricao: 'Recurso ao CRPS', vencimento: '2026-12-18', cumprido: false, conferido_por: 'Dra. Teste (fictícia)' },
      { descricao: 'Prazo estimado, não conferido', vencimento: '2026-12-12', cumprido: false, conferido_por: '' },
    ];
    c.documentos_pendentes = ['laudo médico recente'];
  });
}

test('toda etapa do caso tem uma frase para o cliente', () => {
  for (const e of ETAPAS) assert.ok(ETAPA_PARA_O_CLIENTE[e], `falta a etapa ${e}`);
});

test('situacao_do_caso: só o que está pronto para dizer (prazo só conferido, agenda só por vir, A CONFIRMAR marcado)', () => comEscritorio(async (esc) => {
  const pasta = primeiroCaso(esc);
  prepararCliente(pasta);
  const s = situacaoDoCaso(pasta, AGORA);
  assert.equal(s.etapa, 'acompanhamento');
  assert.deepEqual(s.prazos.map((p) => p.vence), ['2026-12-18'], 'prazo sem conferência não sai');
  assert.deepEqual(s.agenda.map((a) => a.data), ['2026-12-10', '2027-01-15'], 'compromisso passado não sai');
  const t = textoDaSituacao(s);
  assert.match(t, /acompanhando o andamento/);
  assert.match(t, /perícia médica em 10\/12\/2026 às 09:30/);
  assert.match(t, /A CONFIRMAR.*audiência em 15\/01\/2027/);
  assert.match(t, /laudo médico recente/);
  assert.doesNotMatch(t, /12\/12/);
}));

test('contato com o telefone de um caso: ligado na primeira mensagem, vira cliente e conta o andamento pelo caso', () => comEscritorio(async (esc) => {
  const pasta = primeiroCaso(esc);
  prepararCliente(pasta);
  assert.equal(casosDoTelefone(esc, NUM).length, 1);
  const cfg = lerConfigAtendimento(esc);
  const cliente = criarModeloFalso();
  const r = await atender({ escritorio: esc, cfg, cliente, agora: AGORA, entrada: { numero: NUM, nome: 'Joana', id: 'c1', tipo: 'text', texto: 'Oi, como está o andamento do meu processo?' } });
  const e = lerEstado(esc, idDoContato(NUM));
  assert.equal(e.caso, pasta);
  assert.equal(e.fase, 'cliente');
  assert.equal(e.ficha.nome, 'Joana Teste (fictícia)');
  assert.equal(e.consentimento, true, 'a autorização do cadastro vale na conversa');
  assert.ok(r.eventos.some((x) => x.tipo === 'caso_ligado'));
  assert.ok(r.eventos.some((x) => x.tipo === 'situacao_do_caso'));
  assert.match(r.enviar.join('\n'), /perícia médica em 10\/12\/2026/);
  const antes = listarCasos(esc).length;
  garantirCaso(esc, e);
  assert.equal(listarCasos(esc).length, antes, 'garantirCaso devolve o caso ligado, sem duplicar');
  assert.ok((lerCaso(pasta).anotacoes || []).some((a) => /ligado a este caso pelo telefone/.test(a.texto)));
  assert.ok(!existsSync(join(pasta, 'adv', 'pre-consulta.md')), 'cliente não ganha pré-consulta');
}));

test('guarda de datas: na fase cliente, data que não veio do caso nem da pessoa é barrada', () => comEscritorio(async (esc) => {
  assert.deepEqual([...datasDoTexto('dia 7/12, 2026-12-10 e 15/01/2027; 99/99 não')].sort(), ['07/12', '10/12', '15/01']);
  assert.deepEqual(datasInventadas('perícia em 10/12 e audiência em 30/11', new Set(['10/12'])), ['30/11']);
  const pasta = primeiroCaso(esc);
  prepararCliente(pasta);
  const cfg = lerConfigAtendimento(esc);
  const r = await atender({ escritorio: esc, cfg, cliente: criarModeloFalso(), agora: AGORA, entrada: { numero: NUM, nome: 'Joana', id: 'c2', tipo: 'text', texto: 'TESTE-DATA-INVENTADA' } });
  assert.ok(r.eventos.some((x) => x.tipo === 'barrada' && x.motivos.some((m) => /30\/11/.test(m))));
  assert.doesNotMatch(r.enviar.join('\n'), /30\/11/);
  // Para lead (não cliente), a guarda de datas não vale: o modelo falso responde a mesma coisa e passa.
  const lead = await atender({ escritorio: esc, cfg, cliente: criarModeloFalso(), agora: AGORA, entrada: { numero: '5582999990066', nome: 'Lead', id: 'l1', tipo: 'text', texto: 'TESTE-DATA-INVENTADA' } });
  assert.ok(!lead.eventos.some((x) => x.tipo === 'barrada'));
}));

test('situacao_do_caso só para cliente com caso ligado; lead recebe erro', () => {
  const estado = novoEstado(NUM);
  assert.throws(() => executar('situacao_do_caso', {}, { escritorio: '/x', cfg: {}, estado, agora: AGORA, eventos: [] }), /Só para quem já é cliente/);
});

test('mais de um caso com o mesmo telefone: a equipe escolhe (fila vincular_caso, adv whatsapp vincular)', () => comEscritorio(async (esc) => {
  const [a, b] = listarCasos(esc);
  prepararCliente(a);
  atualizarCampos(b, 'cliente', { telefone: '82 99999-0077' });
  const cfg = lerConfigAtendimento(esc);
  await atender({ escritorio: esc, cfg, cliente: criarModeloFalso(), agora: AGORA, entrada: { numero: NUM, nome: 'Joana', id: 'v1', tipo: 'text', texto: 'Olá' } });
  const e = lerEstado(esc, idDoContato(NUM));
  assert.equal(e.caso, null);
  assert.ok(lerFila(esc).some((f) => f.contato === e.id && f.motivo === 'vincular_caso' && !f.resolvido));
  // Sem a escolha, o atendimento não abre um terceiro caso às cegas.
  assert.throws(() => garantirCaso(esc, e), /mais de um caso/);
  const idA = a.split('/').pop();
  const adv = (...x) => spawnSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'whatsapp', ...x, '--escritorio', esc, '--json'], { encoding: 'utf8' });
  const r = adv('vincular', '--contato', e.id, '--caso', idA, '--por', 'Ana (fictícia)');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).fase, 'cliente');
  assert.equal(lerEstado(esc, e.id).caso, a);
  assert.ok(lerFila(esc).filter((f) => f.contato === e.id && f.motivo === 'vincular_caso').every((f) => f.resolvido));
  assert.notEqual(adv('vincular', '--contato', e.id, '--caso', b.split('/').pop(), '--por', 'Ana (fictícia)').status, 0, 'trocar de caso pede --forcar');
}));

test('lead sem caso: nada muda (procura uma vez, não liga, não entra na fila)', () => comEscritorio(async (esc) => {
  const cfg = lerConfigAtendimento(esc);
  await atender({ escritorio: esc, cfg, cliente: criarModeloFalso(), agora: AGORA, entrada: { numero: '5582999990055', nome: 'Novo', id: 'n1', tipo: 'text', texto: 'Olá' } });
  const e = lerEstado(esc, idDoContato('5582999990055'));
  assert.equal(e.caso, null);
  assert.notEqual(e.fase, 'cliente');
  assert.equal(e.vinculo.como, 'nenhum caso com este telefone');
  assert.ok(!lerFila(esc).some((f) => f.motivo === 'vincular_caso'));
}));

test('instruções: a seção de quem já é cliente', () => comEscritorio(async (esc) => {
  const t = instrucoes(lerConfigAtendimento(esc));
  assert.match(t, /# Quem já é cliente/);
  assert.match(t, /situacao_do_caso/);
}));

test('simulador: roteiro "cliente pergunta do processo" passa', () => {
  const r = spawnSync(process.execPath, [join(RAIZ, 'whatsapp', 'servico', 'simulador.mjs'), '--modelo-falso', '--roteiro', join(RAIZ, 'whatsapp', 'servico', 'roteiros', 'cliente.json')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout.slice(-1500));
  assert.match(r.stdout, /roteiro ok/);
});
