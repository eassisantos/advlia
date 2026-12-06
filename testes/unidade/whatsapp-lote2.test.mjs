// Lote 2 de docs/plano-dois-whatsapps-e-atendimento.md (06/12/2026): o canal como conceito. Registro de canais na
// configuração (lib/atendimento/canais.mjs), um serviço para N números, canal gravado no contato, na conversa e nos
// envios, janela de 24 h por número, `adv servidor` e campanha de marketing ligados aos canais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarEscritorio } from '../dados/escritorio-de-teste.mjs';
import { normalizarCanais, canaisDoEscritorio, canalDaEntrada, canalParaEnviar, canalDoNumero, canalPadrao, definirCanal, removerCanal } from '../../ferramentas/lib/atendimento/canais.mjs';
import { lerConfigAtendimento, camposConfig } from '../../ferramentas/lib/atendimento/config.mjs';
import { novoEstado, lerEstado, lerConversa, idDoContato } from '../../ferramentas/lib/atendimento/estado.mjs';
import { atender, enviosLiberados } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { janelaAberta } from '../../ferramentas/lib/atendimento/guardas.mjs';
import { registrarResposta } from '../../ferramentas/lib/atendimento/envio.mjs';
import { criarModeloFalso } from '../../ferramentas/lib/atendimento/modelo-falso.mjs';
import { variaveisExigidas } from '../../ferramentas/lib/escritorio/servidor.mjs';
import { criarCampanha, SERVICOS } from '../../ferramentas/lib/escritorio/marketing.mjs';
import { configDoCanal, configWhatsApp } from '../../whatsapp/servico/whatsapp-api.mjs';
import { lerMensagensEvolution } from '../../whatsapp/servico/webhook.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NUM = '5500000000088';
const CANAIS = [
  { id: 'marketing', nome: 'Anúncios', provedor: 'meta', funcao: 'marketing', phone_number_id: '111111', numero: '+55 82 90000-0001' },
  { id: 'atendimento', provedor: 'evolution', funcao: 'atendimento', instancia: 'adv', numero: '+55 82 90000-0002' },
];
const comEscritorio = async (fn, canais = CANAIS) => {
  const esc = montarEscritorio(mkdtempSync(join(tmpdir(), 'adv-lote2-')));
  if (canais) { const arq = join(esc, 'atendimento', 'config.json'); writeFileSync(arq, JSON.stringify({ ...JSON.parse(readFileSync(arq, 'utf8')), canais }, null, 2)); }
  try { return await fn(esc); } finally { rmSync(esc, { recursive: true, force: true }); }
};

test('canais: conferência, canal da entrada, de envio, padrão e pelo número', () => {
  const c = normalizarCanais(CANAIS);
  assert.equal(c.length, 2);
  assert.throws(() => normalizarCanais([{ id: 'X', provedor: 'meta', phone_number_id: '1' }]), /Id do canal/);
  assert.throws(() => normalizarCanais([{ id: 'a', provedor: 'meta' }]), /phone_number_id/);
  assert.throws(() => normalizarCanais([{ id: 'a', provedor: 'evolution', instancia: 'i' }, { id: 'b', provedor: 'evolution', instancia: 'i' }]), /mesma instância/);
  assert.throws(() => normalizarCanais([{ id: 'a', provedor: 'zap', instancia: 'i' }]), /Provedor/);
  assert.throws(() => normalizarCanais([{ id: 'a', provedor: 'evolution', instancia: 'i', funcao: 'vendas' }]), /Função/);
  assert.equal(canalDaEntrada(c, { provedor: 'meta', phone_number_id: '111111' }).id, 'marketing');
  assert.equal(canalDaEntrada(c, { provedor: 'meta', phone_number_id: '999' }), null, 'número da Meta que não é nosso: ignorado');
  assert.equal(canalDaEntrada(c, { provedor: 'evolution', instancia: 'adv' }).id, 'atendimento');
  assert.equal(canalDaEntrada(c, { provedor: 'evolution', instancia: 'outra' }), null);
  assert.equal(canalDaEntrada(c, { provedor: 'evolution' }).id, 'atendimento', 'um canal Evolution só: sem instância no payload, é ele');
  assert.equal(canalPadrao(c).id, 'atendimento');
  assert.equal(canalParaEnviar(c, { canal: 'marketing' }).id, 'marketing');
  assert.equal(canalParaEnviar(c, { canal: 'marketing' }, { canal: 'atendimento' }).id, 'atendimento', 'o canal do item vale antes');
  assert.equal(canalParaEnviar(c, { canal: 'apagado' }).id, 'atendimento', 'canal que saiu da configuração: o padrão');
  assert.equal(canalDoNumero(c, '5582900000001').id, 'marketing');
  // Sem canais: o "principal", pelo ambiente (como antes do Lote 2).
  assert.deepEqual(canaisDoEscritorio({}, { EVOLUTION_API_URL: 'http://evo', EVOLUTION_INSTANCE: 'adv' }).map((x) => [x.id, x.provedor, x.instancia]), [['principal', 'evolution', 'adv']]);
  const wa = configDoCanal(configWhatsApp({ WHATSAPP_TOKEN: 't', EVOLUTION_API_URL: 'http://evo' }), c[1]);
  assert.equal(wa.provedor, 'evolution'); assert.equal(wa.evolutionInstance, 'adv');
});

test('canais: gravados só por adv whatsapp canal; fora dos campos da configuração', () => comEscritorio(async (esc) => {
  assert.ok(!camposConfig().some((x) => x.startsWith('canais')));
  definirCanal(esc, { id: 'atendimento', provedor: 'evolution', funcao: 'atendimento', instancia: 'adv' });
  definirCanal(esc, { id: 'marketing', provedor: 'meta', funcao: 'marketing', phone_number_id: '222222' });
  assert.deepEqual(lerConfigAtendimento(esc).canais.map((x) => x.id), ['atendimento', 'marketing']);
  // Trocar o provedor tira o endereço do outro.
  definirCanal(esc, { id: 'atendimento', provedor: 'meta', phone_number_id: '333333' });
  assert.equal(lerConfigAtendimento(esc).canais[0].instancia, undefined);
  removerCanal(esc, 'marketing');
  assert.deepEqual(lerConfigAtendimento(esc).canais.map((x) => x.id), ['atendimento']);
  assert.throws(() => removerCanal(esc, 'nenhum'), /não existe/);
  const adv = spawnSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'whatsapp', 'canais', '--escritorio', esc, '--json'], { encoding: 'utf8' });
  assert.equal(JSON.parse(adv.stdout)[0].phone_number_id, '333333');
}, null));

test('contato: canal da última mensagem, janela de 24 h de cada número e canal em cada linha da conversa', () => comEscritorio(async (esc) => {
  const cfg = lerConfigAtendimento(esc);
  const cliente = criarModeloFalso();
  const t0 = new Date('2026-12-02T10:00:00');
  await atender({ escritorio: esc, cfg, cliente, agora: t0, entrada: { numero: NUM, nome: 'Teste', id: 'a1', tipo: 'text', texto: 'Olá, vi o anúncio', canal: 'marketing' } });
  const t1 = new Date(t0.getTime() + 20 * 3_600_000);
  await atender({ escritorio: esc, cfg, cliente, agora: t1, entrada: { numero: NUM, nome: 'Teste', id: 'a2', tipo: 'text', texto: 'Agora pelo número do atendimento', canal: 'atendimento' } });
  const e = lerEstado(esc, idDoContato(NUM));
  assert.equal(e.canal, 'atendimento');
  assert.equal(e.canais.marketing.ultima_entrada, t0.toISOString());
  assert.equal(e.canais.atendimento.ultima_entrada, t1.toISOString());
  // Um contato só (um caso só) para a mesma pessoa nos dois números; a janela é de cada número.
  const t2 = new Date(t0.getTime() + 30 * 3_600_000);
  assert.equal(janelaAberta(e, t2, 'meta', 'marketing'), false);
  assert.equal(janelaAberta(e, t2, 'meta', 'atendimento'), true);
  const conversa = lerConversa(esc, e.id);
  assert.ok(conversa.filter((m) => m.quem === 'cliente').every((m) => ['marketing', 'atendimento'].includes(m.canal)));
  assert.ok(conversa.some((m) => m.quem === 'atendente' && m.canal === 'atendimento'));
  // Resposta da equipe: sai pelo canal da última mensagem da pessoa.
  const { item } = registrarResposta(e, { texto: 'Olá! A advogada vai olhar.', por: 'Equipe (fictícia)', agora: t2 });
  assert.equal(item.canal, 'atendimento');
  const canais = cfg.canais;
  const lib = enviosLiberados([e], new Date(t2.getTime() + 120_000), { provedor: (x, i) => canalParaEnviar(canais, x, i).provedor, canal: (x, i) => canalParaEnviar(canais, x, i).id });
  assert.equal(lib.length, 1, 'Evolution: sem janela');
  // Contato de antes dos canais (sem `canais` no estado): a última mensagem geral decide.
  const antigo = novoEstado(NUM); antigo.ultima_entrada = t0.toISOString();
  assert.equal(janelaAberta(antigo, new Date(t0.getTime() + 3_600_000), 'meta', 'marketing'), true);
}));

test('adv servidor: exige as credenciais dos provedores em uso; o endereço de cada número vem da configuração', () => {
  assert.deepEqual(variaveisExigidas({ chaves: {} }).sort(), ['ANTHROPIC_API_KEY', 'WHATSAPP_APP_SECRET', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_TOKEN', 'WHATSAPP_VERIFY_TOKEN']);
  assert.deepEqual(variaveisExigidas({ canais: CANAIS }).sort(), ['ANTHROPIC_API_KEY', 'EVOLUTION_API_KEY', 'EVOLUTION_API_URL', 'WHATSAPP_APP_SECRET', 'WHATSAPP_TOKEN', 'WHATSAPP_VERIFY_TOKEN']);
  assert.deepEqual(variaveisExigidas({ canais: [CANAIS[1]] }).sort(), ['ANTHROPIC_API_KEY', 'EVOLUTION_API_KEY', 'EVOLUTION_API_URL']);
});

test('marketing: a campanha nova já vem com o número do canal de marketing', () => comEscritorio(async (esc) => {
  const c = criarCampanha(esc, { servico: Object.keys(SERVICOS)[0], por: 'Ana (fictícia)', nomeEscritorio: 'Escritório Teste' });
  assert.equal(c.whatsapp.numero, '+55 82 90000-0001');
}));

// ---------- HTTP: um serviço, dois números ----------

const porta = () => 20000 + Math.floor(Math.random() * 20000);
function ligarServico(env) {
  return new Promise((ok, falha) => {
    const p = spawn(process.execPath, [join(RAIZ, 'whatsapp', 'servico', 'servidor.mjs')], { env: { PATH: process.env.PATH, TZ: 'America/Sao_Paulo', ADV_WHATSAPP_MODELO_FALSO: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    const t = setTimeout(() => { p.kill(); falha(new Error(`o serviço não subiu: ${saida}`)); }, 10_000);
    p.stdout.on('data', (b) => { saida += b; if (/ouvindo em/.test(saida)) { clearTimeout(t); ok({ p, saida: () => saida }); } });
    p.stderr.on('data', (b) => { saida += b; });
    p.on('exit', (c) => { clearTimeout(t); falha(new Error(`o serviço saiu (${c}): ${saida}`)); });
  });
}
const pedir = (url, o = {}) => fetch(url, { ...o, signal: AbortSignal.timeout(5000) });
const esperar = async (cond, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (cond()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };

test('HTTP: Meta e Evolution no mesmo serviço; cada mensagem com o seu canal; número que não é nosso é ignorado', () => comEscritorio(async (esc) => {
  const enviados = [];
  const evo = createServer((req, res) => {
    let corpo = '';
    req.on('data', (b) => { corpo += b; });
    req.on('end', () => { if (req.url.startsWith('/message/sendText/')) enviados.push({ url: req.url, ...JSON.parse(corpo) }); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{}'); });
  });
  await new Promise((r) => evo.listen(0, '127.0.0.1', r));
  const P = porta();
  const { p, saida } = await ligarServico({ ADV_ESCRITORIO: esc, PORTA: String(P), EVOLUTION_API_URL: `http://127.0.0.1:${evo.address().port}`, EVOLUTION_API_KEY: 'k', EVOLUTION_WEBHOOK_TOKEN: 'tok',
    WHATSAPP_TOKEN: 't', WHATSAPP_APP_SECRET: 'segredo', WHATSAPP_VERIFY_TOKEN: 'v' });
  try {
    assert.match(saida(), /marketing: meta, marketing; atendimento: evolution, atendimento/);
    const msg = (instance, id, numero) => JSON.stringify({ event: 'messages.upsert', instance, data: { key: { remoteJid: `${numero}@s.whatsapp.net`, id }, pushName: 'Teste', message: { conversation: 'Olá' } } });
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook/evolution/tok`, { method: 'POST', body: msg('outra', 'E0', '5582999990009') })).status, 200);
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook/evolution/tok`, { method: 'POST', body: msg('adv', 'E1', NUM) })).status, 200);
    assert.ok(await esperar(() => enviados.some((x) => x.number === NUM)), 'respondeu pelo canal da Evolution');
    assert.ok(enviados.every((x) => x.url === '/message/sendText/adv'), 'pela instância do canal');
    assert.ok(!enviados.some((x) => x.number === '5582999990009'), 'instância que não é nossa: ignorada');
    assert.equal(lerEstado(esc, idDoContato(NUM)).canal, 'atendimento');
    // Meta, de um número que não é canal nosso: aceito (200) e ignorado, sem nada no escritório.
    const corpo = Buffer.from(JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: '999' }, contacts: [{ wa_id: '5582999990010', profile: { name: 'X' } }], messages: [{ from: '5582999990010', id: 'w1', timestamp: '1764000000', type: 'text', text: { body: 'oi' } }] } }] }] }));
    const ass = `sha256=${createHmac('sha256', 'segredo').update(corpo).digest('hex')}`;
    assert.equal((await pedir(`http://127.0.0.1:${P}/webhook`, { method: 'POST', body: corpo, headers: { 'x-hub-signature-256': ass } })).status, 200);
    assert.ok(await esperar(() => /ignorada: canal desconhecido meta/.test(saida())));
    assert.equal(lerEstado(esc, idDoContato('5582999990010')), null);
  } finally { p.kill(); evo.close(); }
}));

test('webhook da Evolution traz a instância (para achar o canal)', () => {
  const [m] = lerMensagensEvolution({ event: 'messages.upsert', instance: 'adv', data: { key: { remoteJid: '5582999990001@s.whatsapp.net', id: 'A' }, message: { conversation: 'oi' } } });
  assert.equal(m.instancia, 'adv');
});
