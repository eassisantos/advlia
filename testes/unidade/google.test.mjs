// Google Agenda: o evento leva só tipo, apelido, local e o id do caso (nada de saúde ou nome completo), é privado e
// tem a chave do compromisso; o plano diz criar, atualizar ou igual; só --confirmar envia (POST e PATCH), procurando
// antes pela chave para não duplicar; nada é apagado. Google simulado (fetch injetado); credenciais fictícias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { eventoDoCompromisso, enviarGoogle, tokenDeAcesso, testarGoogle, assinatura, faltamCredenciais, GOOGLE_TOKEN_URL, GOOGLE_AGENDA_URL, NOMES_COMPROMISSO } from '../../ferramentas/lib/fontes/google.mjs';
import { lerVariaveis } from '../../ferramentas/lib/atendimento/chaves.mjs';
import { TIPOS_AGENDA } from '../../ferramentas/lib/escritorio/caso.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CRED = { GOOGLE_CLIENT_ID: 'id-ficticio', GOOGLE_CLIENT_SECRET: 'segredo-ficticio', GOOGLE_REFRESH_TOKEN: 'refresh-ficticio' };
const CASO = { id: '2026-001-joana', apelido: 'Joana (fictício)' };

/** Google simulado: guarda as chamadas e responde por método e endereço. */
function google({ existentes = {}, recusarToken = false } = {}) {
  const chamadas = [];
  let n = 0;
  const buscar = async (url, init = {}) => {
    chamadas.push({ url, metodo: init.method || 'GET', corpo: init.body ? String(init.body) : '' });
    const resp = (status, obj) => ({ ok: status < 400, status, text: async () => JSON.stringify(obj) });
    if (url === GOOGLE_TOKEN_URL) return recusarToken ? resp(400, { error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }) : resp(200, { access_token: 'acesso-ficticio' });
    if (url.includes('privateExtendedProperty=')) {
      const chave = decodeURIComponent(url.split('privateExtendedProperty=')[1].split('&')[0]).replace('adv_chave=', '');
      return resp(200, { items: existentes[chave] ? [{ id: existentes[chave] }] : [] });
    }
    if (init.method === 'POST') return resp(200, { id: `novo-${++n}` });
    if (init.method === 'PATCH') return resp(200, { id: url.split('/').pop() });
    return resp(200, { summary: 'Agenda da equipe (fictícia)', items: [] });
  };
  return { buscar, chamadas };
}

test('google: o evento leva só tipo, apelido, local e o caso; privado; sem a descrição do compromisso', () => {
  const ev = eventoDoCompromisso({ tipo: 'pericia_medica', data: '2026-12-02', hora: '09:30', local: 'APS Centro', descricao: 'CID M54, dor lombar crônica' }, CASO);
  assert.equal(ev.summary, 'Perícia médica — Joana (fictício)');
  assert.equal(ev.visibility, 'private');
  assert.equal(ev.location, 'APS Centro');
  assert.deepEqual(ev.start, { dateTime: '2026-12-02T09:30:00', timeZone: 'America/Sao_Paulo' });
  assert.deepEqual(ev.end, { dateTime: '2026-12-02T10:30:00', timeZone: 'America/Sao_Paulo' });
  assert.equal(ev.extendedProperties.private.adv_chave, '2026-001-joana|pericia_medica|2026-12-02');
  assert.doesNotMatch(JSON.stringify(ev), /CID|lombar|dor/);
  // sem hora: dia inteiro; a confirmar: no título; 23h30 passa da meia-noite
  const dia = eventoDoCompromisso({ tipo: 'audiencia', data: '2026-12-31', a_confirmar: true }, CASO);
  assert.deepEqual([dia.summary, dia.start, dia.end], ['A CONFIRMAR — Audiência — Joana (fictício)', { date: '2026-12-31' }, { date: '2027-01-01' }]);
  assert.equal(eventoDoCompromisso({ tipo: 'atendimento', data: '2026-12-02', hora: '23:30' }, CASO).end.dateTime, '2026-12-03T00:30:00');
  for (const t of TIPOS_AGENDA) assert.ok(NOMES_COMPROMISSO[t], `tipo de agenda sem nome no Google: ${t}`);
});

test('google: plano (criar, atualizar, igual), passado e realizado ficam fora, e nada sai sem --confirmar', async () => {
  const igual = { tipo: 'audiencia', data: '2026-12-10', hora: '14:00', google_evento: 'ev-1' };
  igual.google_assinatura = assinatura(eventoDoCompromisso(igual, CASO));
  const compromissos = [
    { caso: CASO, evento: { tipo: 'pericia_medica', data: '2026-12-02', hora: '09:30' } },
    { caso: CASO, evento: igual },
    { caso: CASO, evento: { tipo: 'atendimento', data: '2026-12-05', hora: '10:00', google_evento: 'ev-2', google_assinatura: 'velha' } },
    { caso: CASO, evento: { tipo: 'retorno', data: '2026-11-20' } },
    { caso: CASO, evento: { tipo: 'retorno', data: '2026-12-03', realizado: true } },
    { caso: CASO, evento: { tipo: 'retorno', data: '2027-06-01' } },
  ];
  const g = google();
  const r = await enviarGoogle(CRED, compromissos, { hoje: '2026-11-27', buscar: g.buscar });
  assert.equal(r.confirmado, false);
  assert.deepEqual(r.plano.map((p) => [p.acao, p.tipo]), [['criar', 'pericia_medica'], ['igual', 'audiencia'], ['atualizar', 'atendimento']]);
  assert.equal(g.chamadas.length, 0, 'sem --confirmar não chama o Google');
  const c = await enviarGoogle(CRED, compromissos, { hoje: '2026-11-27', confirmar: true, buscar: g.buscar });
  assert.equal(c.confirmado, true);
  const metodos = g.chamadas.map((x) => `${x.metodo} ${x.url.replace(GOOGLE_AGENDA_URL, '').split('?')[0]}`);
  assert.deepEqual(metodos, ['POST https://oauth2.googleapis.com/token', 'GET /calendars/primary/events', 'POST /calendars/primary/events', 'PATCH /calendars/primary/events/ev-2']);
  assert.deepEqual(c.plano.map((p) => p.google_evento), ['novo-1', 'ev-1', 'ev-2']);
  assert.ok(!g.chamadas.some((x) => x.metodo === 'DELETE'), 'nunca apaga');
  assert.ok(!g.chamadas.slice(1).some((x) => x.corpo.includes('segredo-ficticio')), 'o segredo só vai na troca do token');
});

test('google: compromisso já enviado (o caso perdeu o id) é atualizado, não duplicado; agenda escolhida', async () => {
  const g = google({ existentes: { '2026-001-joana|audiencia|2026-12-10': 'ev-antigo' } });
  const r = await enviarGoogle({ ...CRED, GOOGLE_AGENDA_ID: 'equipe@exemplo.invalid' }, [{ caso: CASO, evento: { tipo: 'audiencia', data: '2026-12-10', hora: '14:00' } }], { hoje: '2026-11-27', confirmar: true, buscar: g.buscar });
  assert.deepEqual(r.plano.map((p) => [p.acao, p.google_evento]), [['atualizar', 'ev-antigo']]);
  assert.ok(g.chamadas.some((x) => x.metodo === 'PATCH' && x.url.includes('/calendars/equipe%40exemplo.invalid/events/ev-antigo')));
  assert.ok(!g.chamadas.some((x) => x.metodo === 'POST' && x.url.includes('/events')));
});

test('google: credenciais faltando, token recusado e teste de conexão com mensagens claras', async () => {
  assert.deepEqual(faltamCredenciais({ GOOGLE_CLIENT_ID: 'x' }), ['GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN']);
  await assert.rejects(() => tokenDeAcesso({}), /faltam GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN/);
  await assert.rejects(() => tokenDeAcesso(CRED, { buscar: google({ recusarToken: true }).buscar }), /Google recusou \(400\): Token has been expired or revoked/);
  assert.deepEqual(await testarGoogle(CRED, { buscar: google().buscar }), { agenda: 'Agenda da equipe (fictícia)', eventos: 0 });
});

test('chaves: lerVariaveis usa o ambiente antes do arquivo e só os nomes pedidos', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-google-'));
  try {
    const arq = join(raiz, 'chaves.env');
    writeFileSync(arq, 'GOOGLE_CLIENT_ID=do-arquivo\nGOOGLE_CLIENT_SECRET="com-aspas"\nWHATSAPP_TOKEN=nao-pedido\nGOOGLE_REFRESH_TOKEN=\n');
    const r = lerVariaveis(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'], { arquivo: arq, env: { GOOGLE_CLIENT_ID: 'do-ambiente' } });
    assert.deepEqual(r, { GOOGLE_CLIENT_ID: 'do-ambiente', GOOGLE_CLIENT_SECRET: 'com-aspas' });
    assert.deepEqual(lerVariaveis(['X'], { arquivo: join(raiz, 'nao-existe'), env: {} }), {});
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('google: endpoints em referencias/apis.md (fonte única)', () => {
  const md = readFileSync(join(RAIZ, 'referencias', 'apis.md'), 'utf8');
  for (const u of [GOOGLE_TOKEN_URL, GOOGLE_AGENDA_URL]) assert.ok(md.includes(u), `${u} fora de referencias/apis.md`);
});
