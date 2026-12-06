// Lote 1 de docs/plano-dois-whatsapps-e-atendimento.md (06/12/2026): os 14 bugs conferidos no código e os testes HTTP
// do serviço do WhatsApp (whatsapp/servico/servidor.mjs, com o modelo falso e uma Evolution API falsa local).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarEscritorio } from '../dados/escritorio-de-teste.mjs';
import { provedorWhatsApp } from '../../ferramentas/lib/atendimento/provedor.mjs';
import { provedorDe, textoDeModelo, criarRitmo, RITMO_EVOLUTION } from '../../whatsapp/servico/whatsapp-api.mjs';
import { lerMensagensEvolution, numeroEvolution } from '../../whatsapp/servico/webhook.mjs';
import { novoEstado, gravarEstado, lerEstado, gravarMudancas, idDoContato } from '../../ferramentas/lib/atendimento/estado.mjs';
import { atender, enviosLiberados, confirmarEnvio, envioAindaPendente, SIM, NAO, urgenciaRecente } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { executar, mesmoTitular } from '../../ferramentas/lib/atendimento/ferramentas.mjs';
import { analisarEntrada, janelaAberta } from '../../ferramentas/lib/atendimento/guardas.mjs';
import { registrarResposta } from '../../ferramentas/lib/atendimento/envio.mjs';
import { lembretesDevidos } from '../../ferramentas/lib/atendimento/lembretes.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { criarModeloFalso } from '../../ferramentas/lib/atendimento/modelo-falso.mjs';
import { lerCaso } from '../../ferramentas/lib/escritorio/caso.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NUM = '5500000000077';
const AGORA = new Date('2026-12-02T10:00:00');
const comEscritorio = async (fn) => {
  const esc = montarEscritorio(mkdtempSync(join(tmpdir(), 'adv-lote1-')));
  try { return await fn(esc); } finally { rmSync(esc, { recursive: true, force: true }); }
};

test('bug 11: uma regra só para o provedor (serviço, adv servidor e painel)', () => {
  assert.equal(provedorWhatsApp({ WHATSAPP_PROVEDOR: 'Evolution', WHATSAPP_TOKEN: 't' }), 'evolution');
  assert.equal(provedorWhatsApp({ EVOLUTION_API_URL: 'http://evo' }), 'evolution');
  assert.equal(provedorWhatsApp({ EVOLUTION_API_URL: 'http://evo', WHATSAPP_PHONE_NUMBER_ID: '1' }), 'meta');
  assert.equal(provedorWhatsApp({}), 'meta');
  // O serviço chega ao mesmo resultado pela configuração (antes, exigia as 3 variáveis da Evolution).
  assert.equal(provedorDe({ evolutionUrl: 'http://evo' }), 'evolution');
  assert.equal(provedorDe({ phoneNumberId: '1', evolutionUrl: 'http://evo' }), 'meta');
});

test('bugs 2 e 3: grava só o que mudou; a equipe que assume no meio do atendimento não é desfeita', () => comEscritorio(async (esc) => {
  const cfg = lerConfigAtendimento(esc);
  const falso = criarModeloFalso();
  // Enquanto o modelo "pensa", a equipe assume a conversa pelo painel (adv whatsapp assumir).
  const cliente = { beta: { messages: { create: async (p) => {
    const e = lerEstado(esc, idDoContato(NUM));
    if (e && !e.controle) { e.pessoa_no_controle = true; e.controle = { por: 'Equipe (fictícia)', em: AGORA.toISOString() }; gravarEstado(esc, e); }
    return falso.beta.messages.create(p);
  } } } };
  const ir = (texto, id) => atender({ escritorio: esc, cfg, cliente: falso, entrada: { numero: NUM, nome: 'Teste', id, tipo: 'text', texto }, agora: AGORA });
  await ir('Olá, quero saber da aposentadoria', 'm1');
  const r = await atender({ escritorio: esc, cfg, cliente, entrada: { numero: NUM, nome: 'Teste', id: 'm2', tipo: 'text', texto: 'trabalhei na roça' }, agora: AGORA });
  assert.deepEqual(r.enviar, [], 'a resposta da IA não sai depois que a equipe assumiu');
  assert.ok(r.eventos.some((x) => x.tipo === 'assumido_durante'));
  const disco = lerEstado(esc, idDoContato(NUM));
  assert.equal(disco.pessoa_no_controle, true);
  assert.equal(disco.controle.por, 'Equipe (fictícia)');
  assert.ok(disco.mensagens_processadas.includes('m2'), 'o que o atendimento mudou também foi gravado');

  // gravarMudancas direto: campo que só o outro mexeu fica como o outro deixou.
  const antes = structuredClone(disco);
  const meu = structuredClone(disco);
  meu.ficha = { ...meu.ficha, cidade_uf: 'Cidade Exemplo/AL' };
  const outro = lerEstado(esc, disco.id); outro.envios_pendentes = [{ id: 'x1', tipo: 'resposta', texto: 'oi' }]; gravarEstado(esc, outro);
  const g = gravarMudancas(esc, meu, antes);
  assert.equal(g.estado.ficha.cidade_uf, 'Cidade Exemplo/AL');
  assert.equal(lerEstado(esc, disco.id).envios_pendentes[0].id, 'x1');
}));

test('bug 2: envio aprovado relê o disco (sem retrato velho, sem enviar duas vezes, respeita o desfazer)', () => comEscritorio(async (esc) => {
  const e = novoEstado(NUM, 'Teste'); e.ultima_entrada = AGORA.toISOString();
  const { item } = registrarResposta(e, { texto: 'Olá! A advogada vai olhar seu caso.', por: 'Equipe (fictícia)', agora: AGORA });
  gravarEstado(esc, e);
  const depois = new Date(AGORA.getTime() + 120_000);
  const [lib] = enviosLiberados([lerEstado(esc, e.id)], depois);
  // No meio-tempo a advogada assume e a ficha ganha o nome.
  const d = lerEstado(esc, e.id); d.pessoa_no_controle = true; d.ficha.nome = 'Maria Teste (fictícia)'; gravarEstado(esc, d);
  assert.ok(envioAindaPendente(esc, e.id, item.id));
  confirmarEnvio(esc, lib.estado, lib.item, depois);
  const f = lerEstado(esc, e.id);
  assert.equal(f.pessoa_no_controle, true, 'o retrato velho não desfaz o assumir');
  assert.equal(f.ficha.nome, 'Maria Teste (fictícia)');
  assert.ok(f.envios_pendentes[0].enviado_em);
  assert.equal(envioAindaPendente(esc, e.id, item.id), null, 'já saiu: não sai de novo');
  const enviadoEm = f.envios_pendentes[0].enviado_em;
  confirmarEnvio(esc, lib.estado, lib.item, new Date(depois.getTime() + 60_000));
  assert.equal(lerEstado(esc, e.id).envios_pendentes[0].enviado_em, enviadoEm, 'confirmar duas vezes não muda nada');
  // Desfeito pelo painel depois de liberado: não sai.
  const g = lerEstado(esc, e.id); const r2 = registrarResposta(g, { texto: 'Outra mensagem.', por: 'Equipe (fictícia)', agora: AGORA }); gravarEstado(esc, g);
  const h = lerEstado(esc, e.id); h.envios_pendentes = h.envios_pendentes.filter((x) => x.id !== r2.item.id); gravarEstado(esc, h);
  assert.equal(envioAindaPendente(esc, e.id, r2.item.id), null);
}));

test('bug 4: outra pessoa no mesmo número não troca o titular', () => {
  assert.equal(mesmoTitular('Maria', 'Maria da Silva'), true);
  assert.equal(mesmoTitular('Maria da Silva', 'maria silva'), true);
  assert.equal(mesmoTitular('Maria Souza', 'José Souza'), false);
  assert.equal(mesmoTitular('João Pereira', 'João Carlos'), false);
  const estado = novoEstado(NUM); estado.ficha.nome = 'Maria Souza (fictícia)';
  const ctx = { escritorio: '/nao-usado', cfg: {}, estado, agora: AGORA, eventos: [] };
  assert.throws(() => executar('registrar_ficha', { nome: 'José Souza', resumo: 'x' }, ctx), /já está com Maria Souza/);
  assert.equal(estado.ficha.nome, 'Maria Souza (fictícia)');
  executar('registrar_ficha', { nome: 'Maria Souza Lima (fictícia)', resumo: 'x' }, ctx);
  assert.equal(estado.ficha.nome, 'Maria Souza Lima (fictícia)');
});

test('bug 5: dados do contrato só depois do aceite; aceite sem nome abre o caso quando o nome chega', () => comEscritorio(async (esc) => {
  const cfg = lerConfigAtendimento(esc);
  const estado = novoEstado(NUM);
  estado.ficha.roteiro = 'bpc';
  estado.proposta = { texto: 'Honorários de 30% (proposta fictícia).', aprovado_por: 'Dra. Teste (fictícia)', origem: 'padrao', roteiro: 'bpc', objecoes: 0 };
  estado.fase = 'proposta';
  const ctx = { escritorio: esc, cfg, estado, agora: AGORA, eventos: [] };
  const dados = { cpf: null, rg: null, nascimento: null, nacionalidade: 'brasileira', estado_civil: null, profissao: null, endereco: null, cidade_uf: null, email: null };
  assert.throws(() => executar('registrar_dados_contrato', dados, ctx), /depois de a pessoa aceitar/);
  assert.match(executar('registrar_resposta_proposta', { resposta: 'aceitou', detalhe: 'fica bom' }, ctx), /nome completo/);
  assert.equal(estado.caso, null);
  assert.throws(() => executar('registrar_dados_contrato', dados, ctx), /nome completo/);
  assert.match(executar('registrar_ficha', { nome: 'Joana Teste (fictícia)', resumo: 'BPC' }, ctx), /aceite registrado no caso/);
  assert.ok(estado.caso);
  assert.ok((lerCaso(estado.caso).anotacoes || []).some((a) => /Aceitou pelo WhatsApp/.test(a.texto)));
  assert.match(executar('registrar_dados_contrato', dados, ctx), /Gravado|completos/);
  // A segunda vez não anota de novo.
  executar('registrar_ficha', { nome: 'Joana Teste (fictícia)', resumo: 'BPC' }, ctx);
  assert.equal((lerCaso(estado.caso).anotacoes || []).filter((a) => /Aceitou pelo WhatsApp/.test(a.texto)).length, 1);
}));

test('bugs 6 e 7: "qual o prazo?" não é urgência; o aviso volta depois de 7 dias; só SIM claro autoriza', () => {
  assert.equal(analisarEntrada('qual o prazo?').urgente, false);
  assert.equal(analisarEntrada('Qual é o prazo para sair?').urgente, false);
  assert.equal(analisarEntrada('tenho um prazo do INSS até sexta').urgente, true);
  assert.equal(analisarEntrada('o INSS negou meu pedido').urgente, true);
  const e = { urgencia_avisada: true, urgencia_avisada_em: AGORA.toISOString() };
  assert.equal(urgenciaRecente(e, new Date(AGORA.getTime() + 86_400_000)), true);
  assert.equal(urgenciaRecente(e, new Date(AGORA.getTime() + 8 * 86_400_000)), false);
  assert.equal(urgenciaRecente({ urgencia_avisada: true }, AGORA), false, 'estado antigo, sem data: avisa de novo');
  for (const t of ['sim', 'Sim, autorizo!', 'autorizo', 'pode sim']) assert.ok(SIM.test(t), t);
  for (const t of ['ok', 'pode', 'pode ser amanhã?', 'sim, mas antes quero saber', 'claro, mas e o preço?']) assert.ok(!SIM.test(t), t);
  for (const t of ['não', 'Não autorizo', 'nao, prefiro na consulta']) assert.ok(NAO.test(t), t);
  for (const t of ['não sei', 'nossa', 'não entendi']) assert.ok(!NAO.test(t), t);
});

test('bug 8: a janela de 24 h é só da Meta', () => {
  const e = novoEstado(NUM); e.ultima_entrada = '2026-12-01T10:00:00Z';
  const tarde = new Date('2026-12-03T10:00:00Z');
  assert.equal(janelaAberta(e, tarde), false);
  assert.equal(janelaAberta(e, tarde, 'evolution'), true);
  const { item, janela_aberta } = registrarResposta(e, { texto: 'Olá! Temos novidades.', por: 'Equipe (fictícia)', agora: tarde, provedor: 'evolution' });
  assert.equal(janela_aberta, true);
  const depois = new Date(tarde.getTime() + 120_000);
  assert.equal(enviosLiberados([e], depois).length, 0, 'Meta: espera a pessoa responder ao convite');
  assert.equal(enviosLiberados([e], depois, { provedor: 'evolution' })[0].item.id, item.id);
  const cfg = { escritorio: { nome: 'Escritório Teste (fictício)', advogada: 'Dra. Teste' } };
  assert.equal(lembretesDevidos([e], cfg, depois).filter((l) => l.modelo === 'retomar_atendimento').length, 1);
  assert.equal(lembretesDevidos([e], cfg, depois, { provedor: 'evolution' }).length, 0, 'Evolution: sem convite');
});

test('bug 9: na Evolution o aviso de compromisso sai com o texto do modelo aprovado', () => {
  const t = textoDeModelo('lembrete_compromisso', ['Maria', 'a sua perícia médica', 'amanhã, segunda-feira, 07/12/2026', '09:30', 'Rua Exemplo, 100', 'Leve documento com foto.']);
  assert.match(t, /^Olá, Maria! .*a sua perícia médica está marcada para amanhã, segunda-feira, 07\/12\/2026, às 09:30, em Rua Exemplo, 100\. Leve documento com foto\./);
  assert.doesNotMatch(t, /\{\{|·/);
  assert.match(textoDeModelo('retomar_atendimento', ['Ana', 'Escritório Teste']), /Ana.*Escritório Teste/);
});

test('bug 10: endereço @lid da Evolution usa o telefone quando vem, senão o próprio endereço', () => {
  assert.equal(numeroEvolution({ key: { senderPn: '5582999990001@s.whatsapp.net' } }, '1234567890@lid'), '5582999990001');
  assert.equal(numeroEvolution({ key: {}, senderPn: '5582999990002' }, '1234567890@lid'), '5582999990002');
  assert.equal(numeroEvolution({ key: {} }, '1234567890@lid'), '1234567890@lid');
  assert.equal(numeroEvolution({}, '5582999990003@s.whatsapp.net'), '5582999990003');
  const [m] = lerMensagensEvolution({ event: 'messages.upsert', data: { key: { remoteJid: '999@lid', id: 'A1' }, message: { conversation: 'oi' } } });
  assert.equal(m.numero, '999@lid');
  assert.equal(novoEstado('999@lid').numero, '999@lid', 'o endereço fica como veio: é para onde a resposta vai');
});

test('bug 12: na Evolution há pausa entre envios e teto por execução', async () => {
  const pausas = [];
  const r = criarRitmo('evolution', { sortear: () => 0.5, dormir: async (ms) => { pausas.push(ms); }, ritmo: { ...RITMO_EVOLUTION, maximo_por_execucao: 3 } });
  assert.deepEqual([await r.antes(), await r.antes(), await r.antes(), await r.antes()], [true, true, true, false]);
  assert.deepEqual(pausas, [14_000, 14_000], 'sem pausa antes do primeiro');
  const meta = criarRitmo('meta', { dormir: async () => { throw new Error('não pausa'); } });
  for (let i = 0; i < 50; i++) assert.equal(await meta.antes(), true);
});

// ---------- Testes HTTP do serviço (bug 1 e o caminho inteiro da Evolution, com o modelo falso) ----------

const porta = () => 20000 + Math.floor(Math.random() * 20000);
function ligarServico(env) {
  return new Promise((ok, falha) => {
    const p = spawn(process.execPath, [join(RAIZ, 'whatsapp', 'servico', 'servidor.mjs')], { env: { PATH: process.env.PATH, TZ: 'America/Sao_Paulo', ADV_WHATSAPP_MODELO_FALSO: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    const t = setTimeout(() => { p.kill(); falha(new Error(`o serviço não subiu: ${saida}`)); }, 10_000);
    const ver = (b) => { saida += b; if (/ouvindo em/.test(saida)) { clearTimeout(t); ok(p); } };
    p.stdout.on('data', ver); p.stderr.on('data', (b) => { saida += b; });
    p.on('exit', (c) => { clearTimeout(t); falha(new Error(`o serviço saiu (${c}): ${saida}`)); });
  });
}
const pedir = (url, opcoes = {}) => fetch(url, { ...opcoes, signal: AbortSignal.timeout(5000) });
const esperar = async (cond, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (cond()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };

test('HTTP (Meta): /saude no ar, rota da Evolution não existe, webhook sem assinatura recusado', () => comEscritorio(async (esc) => {
  const P = porta();
  const p = await ligarServico({ ADV_ESCRITORIO: esc, PORTA: String(P), WHATSAPP_PROVEDOR: 'meta', WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: 'PN1', WHATSAPP_APP_SECRET: 's', WHATSAPP_VERIFY_TOKEN: 'v', EVOLUTION_WEBHOOK_TOKEN: 'tok' });
  try {
    assert.equal((await pedir(`http://127.0.0.1:${P}/saude`)).status, 200);
    const evo = { event: 'messages.upsert', data: { key: { remoteJid: '5582999990001@s.whatsapp.net', id: 'E1' }, message: { conversation: 'oi' } } };
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook/evolution/tok`, { method: 'POST', body: JSON.stringify(evo) })).status, 404, 'bug 1: com a Meta, a rota da Evolution não existe');
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook`, { method: 'POST', body: '{}' })).status, 401);
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook?hub.mode=subscribe&hub.verify_token=v&hub.challenge=42`)).status, 200);
  } finally { p.kill(); }
}));

test('HTTP (Evolution): token exigido; a resposta sai pela Evolution, para o telefone do @lid ou para o próprio @lid', () => comEscritorio(async (esc) => {
  const enviados = [];
  const evo = createServer((req, res) => {
    let corpo = '';
    req.on('data', (b) => { corpo += b; });
    req.on('end', () => { if (req.url.startsWith('/message/sendText/')) enviados.push(JSON.parse(corpo)); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{}'); });
  });
  await new Promise((r) => evo.listen(0, '127.0.0.1', r));
  const P = porta();
  const p = await ligarServico({ ADV_ESCRITORIO: esc, PORTA: String(P), WHATSAPP_PROVEDOR: 'evolution', EVOLUTION_API_URL: `http://127.0.0.1:${evo.address().port}`, EVOLUTION_API_KEY: 'k', EVOLUTION_INSTANCE: 'adv', EVOLUTION_WEBHOOK_TOKEN: 'tok' });
  try {
    const msg = (key, texto) => JSON.stringify({ event: 'messages.upsert', instance: 'adv', data: { key, pushName: 'Teste', message: { conversation: texto } } });
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook/evolution`, { method: 'POST', body: msg({ remoteJid: '5582999990001@s.whatsapp.net', id: 'E0' }, 'oi') })).status, 401, 'sem token, recusado');
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook/evolution/tok`, { method: 'POST', body: msg({ remoteJid: '111222333@lid', senderPn: '5582999990001@s.whatsapp.net', id: 'E1' }, 'Olá, quero saber da aposentadoria') })).status, 200);
    assert.ok(await esperar(() => enviados.some((x) => x.number === '5582999990001')), 'respondeu ao telefone que veio com o @lid');
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook/evolution/tok`, { method: 'POST', body: msg({ remoteJid: '444555666@lid', id: 'E2' }, 'Olá') })).status, 200);
    assert.ok(await esperar(() => enviados.some((x) => x.number === '444555666@lid')), 'sem telefone, responde ao próprio @lid');
    assert.ok(enviados.every((x) => /^\d+(@lid)?$/.test(x.number)));
  } finally { p.kill(); evo.close(); }
}));
