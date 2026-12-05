// Serviço B (webhook, sem SDK) e caminho A (configuração da Meta) e lembretes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { responderVerificacao, assinaturaValida, lerMensagens, webhookEvolutionAutorizado, lerMensagensEvolution, segredoNoCaminhoAutorizado } from '../../whatsapp/servico/webhook.mjs';
import { provedorDe, textoDeModelo } from '../../whatsapp/servico/whatsapp-api.mjs';
import { montarMeta, gravarMeta } from '../../ferramentas/lib/atendimento/meta.mjs';
import { lembretesDevidos } from '../../ferramentas/lib/atendimento/lembretes.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { novoEstado } from '../../ferramentas/lib/atendimento/estado.mjs';
import { criarCaso, agendar } from '../../ferramentas/lib/escritorio/caso.mjs';
import { FRASES_PROIBIDAS } from '../../ferramentas/lib/atendimento/regras.mjs';

const CFG_EXEMPLO = JSON.parse(readFileSync(new URL('../../whatsapp/config-exemplo.json', import.meta.url), 'utf8'));
const escritorio = () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-was-'));
  mkdirSync(join(raiz, 'atendimento'), { recursive: true });
  writeFileSync(join(raiz, 'atendimento', 'config.json'), JSON.stringify(CFG_EXEMPLO));
  return raiz;
};

test('webhook: verificação, assinatura e leitura das mensagens', () => {
  const q = new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.verify_token': 'combinado', 'hub.challenge': '123' });
  assert.equal(responderVerificacao(q, 'combinado'), '123');
  assert.equal(responderVerificacao(q, 'outro'), null);
  const corpo = Buffer.from('{"a":1}');
  const assinatura = `sha256=${createHmac('sha256', 'segredo').update(corpo).digest('hex')}`;
  assert.equal(assinaturaValida(corpo, assinatura, 'segredo'), true);
  assert.equal(assinaturaValida(corpo, assinatura, 'errado'), false);
  assert.equal(assinaturaValida(corpo, undefined, 'segredo'), false);
  const payload = {
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: 'PN1' }, contacts: [{ wa_id: '5582999990000', profile: { name: 'Fulana' } }],
      messages: [
        { from: '5582999990000', id: 'wamid.1', timestamp: '1764000000', type: 'text', text: { body: 'Olá' } },
        { from: '5582999990000', id: 'wamid.2', timestamp: '1764000001', type: 'document', document: { id: 'MED1', mime_type: 'application/pdf', filename: 'cnis.pdf', caption: 'meu CNIS' } },
        { from: '5582999990000', id: 'wamid.3', timestamp: '1764000002', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: 'b1', title: 'Sim' } } },
        { from: '5582999990000', id: 'wamid.4', timestamp: '1764000003', type: 'sticker', sticker: {} },
      ],
      statuses: [{ id: 'wamid.0', status: 'delivered' }],
    } }] }],
  };
  const m = lerMensagens(payload);
  assert.equal(m.length, 4);
  assert.deepEqual([m[0].tipo, m[0].texto, m[0].nome, m[0].phone_number_id], ['text', 'Olá', 'Fulana', 'PN1']);
  assert.deepEqual([m[1].tipo, m[1].midia.filename, m[1].texto], ['document', 'cnis.pdf', 'meu CNIS']);
  assert.equal(m[2].texto, 'Sim');
  assert.equal(m[3].tipo, 'sticker');
  assert.deepEqual(lerMensagens({ object: 'page' }), []);
});

test('caminho A: limites da Meta, frases proibidas e agente desligado até o teste', () => {
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const m = montarMeta(cfg);
    assert.deepEqual(m.problemas, []);
    assert.equal(m.settings.ai_audience, 'ALLOWLISTED_ONLY');
    assert.equal(m.settings.rollout.enabled, false);
    assert.deepEqual(m.settings.never_say_phrases, FRASES_PROIBIDAS);
    assert.ok(m.skills.every((s) => s.title.length <= 64 && /^[a-z0-9-]+$/.test(s.title) && s.description.length <= 1024));
    assert.ok(m.faq.every((f) => f.question.endsWith('?')));
    assert.equal(m.skills[0].title, 'tom-e-jeito-de-conversar');
    assert.ok(m.skills.slice(1).every((s) => !/sem exageros/.test(s.skill)), 'o tom fica numa instrução só (sem conflito)');
    assert.ok(!JSON.stringify([m.skills, m.faq, m.business_info]).match(/garantimos|você tem direito/i));
    const r = gravarMeta(esc, cfg);
    for (const f of ['api/skills.json', 'api/faq.json', 'api/business_info.json', 'api/settings.json', 'aplicar-api.sh', 'guia-app.md', 'roteiro-de-teste.md']) assert.ok(existsSync(join(r.dir, f)), f);
    assert.match(readFileSync(join(r.dir, 'guia-app.md'), 'utf8'), /LGPD/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('lembretes: consulta de amanhã, retomada fora da janela e nunca para quem parou', () => {
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const pasta = join(esc, 'casos', '2026-001-maria');
    criarCaso(pasta, { beneficio: 'aposentadoria' });
    agendar(pasta, { tipo: 'atendimento', data: '2026-12-03', hora: '09:00' });
    const e = { ...novoEstado('5582999990000', 'Maria'), caso: pasta, ultima_entrada: '2026-11-30T10:00:00Z', envios_pendentes: [{ id: 'p1', tipo: 'proposta', texto: 'x' }] };
    const agora = new Date('2026-12-02T12:00:00Z');
    const l = lembretesDevidos([e], cfg, agora);
    assert.deepEqual(l.map((x) => x.modelo).sort(), ['lembrete_consulta', 'retomar_atendimento']);
    assert.deepEqual(l.find((x) => x.modelo === 'lembrete_consulta').parametros, ['Maria', 'Dra. Maria Exemplo (fictícia)', '03/12/2026', '09:00']);
    e.lembretes = Object.fromEntries(l.map((x) => [x.marca, 'feito']));
    assert.equal(lembretesDevidos([e], cfg, agora).length, 0, 'não repete');
    assert.equal(lembretesDevidos([{ ...e, lembretes: {}, parou: true }], cfg, agora).length, 0, 'quem parou não recebe');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('evolution: detecta provedor, valida webhook e normaliza messages.upsert', () => {
  assert.equal(provedorDe({ evolutionUrl: 'http://evolution:8080', evolutionKey: 'k', evolutionInstance: 'adv' }), 'evolution');
  assert.equal(provedorDe({ token: 'meta-tok', evolutionUrl: 'http://evolution:8080' }), 'meta');
  assert.equal(provedorDe({ provedor: 'evolution', token: 'meta-tok' }), 'evolution');

  assert.equal(webhookEvolutionAutorizado({ apikey: 'seg' }, 'seg'), true);
  assert.equal(webhookEvolutionAutorizado({ authorization: 'Bearer seg' }, 'seg'), true);
  assert.equal(webhookEvolutionAutorizado({ apikey: 'errado' }, 'seg'), false);
  assert.equal(webhookEvolutionAutorizado({}, ''), false); // sem segredo, recusa (fail-closed)
  assert.equal(webhookEvolutionAutorizado({ apikey: 'seg' }, ''), false);

  assert.match(textoDeModelo('lembrete_consulta', ['Maria', 'Dra. Ana', '06/12/2026', '09:00']), /Maria.*06\/12\/2026.*09:00/);

  const msgs = lerMensagensEvolution({
    event: 'messages.upsert',
    instance: 'adv-escritorio',
    data: [
      { key: { remoteJid: '5582999991111@s.whatsapp.net', fromMe: false, id: 'EVO1' }, pushName: 'Carlos', messageTimestamp: 1764000000, message: { conversation: 'Bom dia' } },
      { key: { remoteJid: '120363000000@g.us', fromMe: false, id: 'GRP1' }, pushName: 'Grupo', message: { conversation: 'ignorar grupo' } },
      { key: { remoteJid: '5582999991111@s.whatsapp.net', fromMe: true, id: 'ME1' }, message: { conversation: 'ignorar propria' } },
      { key: { remoteJid: '5582999992222@s.whatsapp.net', fromMe: false, id: 'EVO2' }, pushName: 'Ana', messageTimestamp: 1764000005, message: { documentMessage: { mimetype: 'application/pdf', fileName: 'rg.pdf', caption: 'RG' } } },
    ],
  }, { instanciaEsperada: 'adv-escritorio' });
  assert.equal(msgs.length, 2);
  assert.deepEqual([msgs[0].numero, msgs[0].nome, msgs[0].tipo, msgs[0].texto], ['5582999991111', 'Carlos', 'text', 'Bom dia']);
  assert.deepEqual([msgs[1].numero, msgs[1].tipo, msgs[1].midia.filename, msgs[1].texto], ['5582999992222', 'document', 'rg.pdf', 'RG']);
});

test('modelos da Meta: parâmetros dos lembretes batem com os modelos', () => {
  for (const [nome, n] of [['lembrete_consulta', 4], ['retomar_atendimento', 2]]) {
    const m = JSON.parse(readFileSync(new URL(`../../whatsapp/modelos-meta/${nome}.json`, import.meta.url), 'utf8'));
    assert.equal(m.name, nome);
    assert.equal(m.category, 'UTILITY');
    const corpo = m.components.find((c) => c.type === 'BODY');
    assert.equal((corpo.text.match(/\{\{\d\}\}/g) || []).length, n);
    assert.equal(corpo.example.body_text[0].length, n);
  }
});

test('Evolution: token no caminho autoriza só com o segredo exato; vazio recusa', () => {
  assert.equal(segredoNoCaminhoAutorizado('seg-123', 'seg-123'), true);
  assert.equal(segredoNoCaminhoAutorizado('seg-124', 'seg-123'), false);
  assert.equal(segredoNoCaminhoAutorizado('', 'seg-123'), false);
  assert.equal(segredoNoCaminhoAutorizado('seg-123', ''), false);
});
