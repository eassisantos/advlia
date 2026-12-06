// Lote 4 de docs/plano-dois-whatsapps-e-atendimento.md (06/12/2026): conduzir até o fechamento. O aceite e os honorários
// vão ao caso; dados completos viram o aviso "Preparar contrato"; a automação pede o pacote e para; os documentos de antes
// do caso migram; o contrato assinado leva a conversa à fase cliente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, mkdirSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarEscritorio, CASOS } from '../dados/escritorio-de-teste.mjs';
import { percentualDaProposta, levarAceiteAoCaso, avisarPreparoDoContrato, migrarDocumentosDoContato, sincronizarFase, aoContratoAssinado } from '../../ferramentas/lib/atendimento/fechamento.mjs';
import { lerCaso, alterarCaso, atualizarCampos } from '../../ferramentas/lib/escritorio/caso.mjs';
import { novoEstado, gravarEstado, lerEstado, lerFila, pastaDoContato } from '../../ferramentas/lib/atendimento/estado.mjs';
import { ligarAoCaso } from '../../ferramentas/lib/atendimento/cliente.mjs';
import { passoDasAutomacoes } from '../../ferramentas/lib/escritorio/automacoes.mjs';
import { gerarPacote } from '../../ferramentas/lib/escritorio/contratacao.mjs';
import { sha256 } from '../../ferramentas/lib/nucleo/hash.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NUM = '5582999990044';
const PROPOSTA = 'Você não paga nada para começar. Honorários: 30% dos atrasados, só se o benefício sair.';
const comEscritorio = async (fn) => {
  const esc = montarEscritorio(mkdtempSync(join(tmpdir(), 'adv-lote4-')));
  try { return await fn(esc); } finally { rmSync(esc, { recursive: true, force: true }); }
};
const dirce = (esc) => join(esc, 'casos', CASOS.dirce);
const DADOS = { nome: 'Dirce Teste (fictícia)', cpf: '529.982.247-25', rg: '1234567 SSP/AL', nascimento: '1960-03-02', nacionalidade: 'brasileira', estado_civil: 'casada', profissao: 'do lar', endereco: 'Rua Fictícia, 100', cidade_uf: 'Maceió/AL', email: 'dirce.ficticia@example.com' };
function aceito(esc, pasta) {
  const e = novoEstado(NUM);
  e.ficha.nome = DADOS.nome;
  e.caso = pasta;
  e.proposta = { texto: PROPOSTA, sha256: sha256(Buffer.from(PROPOSTA)), aprovado_por: 'Dra. Teste (fictícia)', origem: 'individual', aceita_em: '2026-12-02T10:00:00.000Z', aceite_detalhe: 'aceito' };
  return e;
}

test('percentual da proposta: só quando há exatamente um', () => {
  assert.equal(percentualDaProposta('30% dos atrasados'), 30);
  assert.equal(percentualDaProposta('30% dos atrasados e 30 % do resto'), 30);
  assert.equal(percentualDaProposta('30% dos atrasados e 20% depois'), null);
  assert.equal(percentualDaProposta('quatro parcelas do benefício'), null);
});

test('aceite ao caso: texto e hash no contrato, percentual só se o campo estava vazio; uma vez por proposta', () => comEscritorio(async (esc) => {
  const pasta = dirce(esc);
  const e = aceito(esc, pasta);
  const r = levarAceiteAoCaso(pasta, e.proposta);
  assert.equal(r.percentual, 30);
  const c = lerCaso(pasta).contrato;
  assert.equal(c.proposta_aceita.texto, PROPOSTA);
  assert.equal(c.proposta_aceita.sha256, e.proposta.sha256);
  assert.equal(c.honorarios_percentual, 30);
  assert.equal(levarAceiteAoCaso(pasta, e.proposta), null, 'mesma proposta: não repete');
  // A advogada já registrou outro percentual: a proposta não sobrescreve.
  alterarCaso(pasta, (x) => { x.contrato.honorarios_percentual = 25; });
  const outra = { ...e.proposta, texto: 'Honorários: 35% dos atrasados.', sha256: 'b'.repeat(64) };
  levarAceiteAoCaso(pasta, outra);
  assert.equal(lerCaso(pasta).contrato.honorarios_percentual, 25);
  // O pacote mostra a proposta aceita para a advogada conferir.
  const p = gerarPacote(pasta, {});
  assert.match(readFileSync(join(pasta, p.pacote), 'utf8'), /Proposta aceita pelo cliente no WhatsApp/);
}));

test('dados completos: aviso "Preparar contrato" na fila e no caso, uma vez; com dado faltando, não', () => comEscritorio(async (esc) => {
  const pasta = dirce(esc);
  const e = aceito(esc, pasta);
  assert.equal(avisarPreparoDoContrato(esc, e), false, 'faltam dados');
  atualizarCampos(pasta, 'cliente', DADOS);
  assert.equal(avisarPreparoDoContrato(esc, e), true);
  assert.equal(avisarPreparoDoContrato(esc, e), false, 'uma vez por proposta');
  assert.equal(lerFila(esc).filter((f) => f.motivo === 'preparar_contrato' && !f.resolvido).length, 1);
  assert.ok((lerCaso(pasta).anotacoes || []).some((a) => /preparar o pacote/.test(a.texto)));
}));

test('automação: aceite + dados completos sem pacote → pedido ao especialista de contratação; com pacote, não', () => comEscritorio(async (esc) => {
  const pasta = dirce(esc);
  const e = aceito(esc, pasta);
  atualizarCampos(pasta, 'cliente', DADOS);
  levarAceiteAoCaso(pasta, e.proposta);
  const r = passoDasAutomacoes(esc, { config: { ligado: true }, seco: true });
  assert.ok(r.feito.some((f) => f.tipo === 'pedido' && f.caso === CASOS.dirce && f.agente === 'contratacao'), JSON.stringify(r.feito));
  gerarPacote(pasta, {});
  const r2 = passoDasAutomacoes(esc, { config: { ligado: true }, seco: true });
  assert.ok(!r2.feito.some((f) => f.caso === CASOS.dirce && f.agente === 'contratacao'), 'pacote já gerado: espera a advogada');
}));

test('documentos de antes do caso migram para 00-recebidos quando o contato é ligado ao caso', () => comEscritorio(async (esc) => {
  const e = novoEstado(NUM);
  gravarEstado(esc, e);
  const dir = join(pastaDoContato(esc, e.id), 'documentos');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '2026-12-01-rg-abc123.pdf'), 'rg fictício');
  const pasta = dirce(esc);
  mkdirSync(join(pasta, 'documentos', '00-recebidos'), { recursive: true });
  writeFileSync(join(pasta, 'documentos', '00-recebidos', '2026-12-01-rg-abc123.pdf'), 'outro');
  ligarAoCaso(esc, e, pasta);
  const rec = readdirSync(join(pasta, 'documentos', '00-recebidos'));
  assert.ok(rec.includes('2026-12-01-rg-abc123.pdf') && rec.includes('2026-12-01-rg-abc123-2.pdf'), rec.join(','));
  assert.equal(existsSync(dir), false);
  assert.deepEqual(migrarDocumentosDoContato(esc, e), []);
}));

test('contrato assinado: ZapSign fora do sandbox ou assinado_em no caso levam a conversa à fase cliente', () => comEscritorio(async (esc) => {
  const pasta = dirce(esc);
  const e = aceito(esc, pasta);
  e.fase = 'contrato';
  gravarEstado(esc, e);
  assert.deepEqual(aoContratoAssinado(esc, pasta, { documento: 'contrato-honorarios', finalizado: true, sandbox: true }), [], 'sandbox não vale');
  assert.deepEqual(aoContratoAssinado(esc, pasta, { documento: 'procuracao-inss', finalizado: true }), []);
  assert.deepEqual(aoContratoAssinado(esc, pasta, { documento: 'contrato-honorarios', finalizado: false }), []);
  assert.deepEqual(aoContratoAssinado(esc, pasta, { documento: 'contrato-honorarios', finalizado: true }), [e.id]);
  assert.equal(lerEstado(esc, e.id).fase, 'cliente');
  const outro = aceito(esc, pasta);
  outro.fase = 'contrato';
  assert.equal(sincronizarFase(outro), false);
  alterarCaso(pasta, (c) => { c.contrato = { ...(c.contrato || {}), assinado_em: '2026-12-03' }; });
  assert.equal(sincronizarFase(outro), true);
  assert.equal(outro.fase, 'cliente');
}));

test('adv whatsapp aprovar --proposta - lê o texto da entrada padrão e confere o hash', () => comEscritorio(async (esc) => {
  const e = novoEstado(NUM);
  gravarEstado(esc, e);
  const adv = (entrada, ...x) => spawnSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'whatsapp', 'aprovar', '--contato', e.id, ...x, '--escritorio', esc, '--json'], { encoding: 'utf8', input: entrada });
  assert.notEqual(adv(PROPOSTA, '--proposta', '-', '--por', 'Dra. Teste (fictícia)', '--hash', 'a'.repeat(64)).status, 0);
  const r = adv(`${PROPOSTA}\n`, '--proposta', '-', '--por', 'Dra. Teste (fictícia)', '--hash', sha256(Buffer.from(PROPOSTA)));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(lerEstado(esc, e.id).proposta.texto, PROPOSTA);
}));

test('simulador: roteiro proposta → contrato → cliente passa', () => {
  const r = spawnSync(process.execPath, [join(RAIZ, 'whatsapp', 'servico', 'simulador.mjs'), '--modelo-falso', '--roteiro', join(RAIZ, 'whatsapp', 'servico', 'roteiros', 'fechamento.json')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout.slice(-1500));
  assert.match(r.stdout, /roteiro ok/);
});
