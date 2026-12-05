// Google Agenda (API Calendar v3): leva à agenda da equipe as perícias, audiências, avaliações e consultas que o ADV já
// conhece. Exceção à regra "só leitura" (CLAUDE.md), com as guardas: só compromissos do escritório; só com --confirmar
// (decisão da advogada; sem ele, só o plano); título com o tipo e o apelido, nunca nome completo, CPF, CID ou saúde;
// eventos privados; nunca apaga nada no Google. Endpoints conferidos em 2026-11-27 (referencias/apis.md, seção Google).
// Credenciais OAuth (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN) vêm do arquivo das chaves; nunca são
// impressas. `buscar` (fetch) é injetável nos testes.
import { ErroAdv } from '../nucleo/erro.mjs';

export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_AGENDA_URL = 'https://www.googleapis.com/calendar/v3';
/** Só eventos (não lê nem mexe nas configurações da agenda). */
export const GOOGLE_ESCOPO = 'https://www.googleapis.com/auth/calendar.events';
export const VARIAVEIS_GOOGLE = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'GOOGLE_AGENDA_ID'];
export const FUSO_PADRAO = 'America/Sao_Paulo';
export const DURACAO_MINUTOS = 60;
export const DIAS_PADRAO = 90;

/** Nome do compromisso no título do evento (os tipos de TIPOS_AGENDA). */
export const NOMES_COMPROMISSO = {
  atendimento: 'Atendimento', retorno: 'Retorno', pericia_medica: 'Perícia médica', avaliacao_social: 'Avaliação social',
  audiencia: 'Audiência', entrevista_rural: 'Entrevista rural', outro: 'Compromisso',
};

const ESPERA_MS = 20_000;

async function chamar(buscar, url, init = {}) {
  let r;
  try {
    r = await buscar(url, { ...init, signal: AbortSignal.timeout(ESPERA_MS) });
  } catch (e) {
    throw new ErroAdv(`Google sem resposta: ${e.message}`);
  }
  const texto = await r.text();
  let corpo = null;
  try { corpo = texto ? JSON.parse(texto) : null; } catch { /* não é JSON */ }
  if (!r.ok) {
    const motivo = corpo?.error_description || corpo?.error?.message || (typeof corpo?.error === 'string' ? corpo.error : '') || `HTTP ${r.status}`;
    throw new ErroAdv(`Google recusou (${r.status}): ${motivo}`, { status: r.status });
  }
  return corpo;
}

/** Credenciais completas? Devolve a lista do que falta (nomes, nunca valores). */
export function faltamCredenciais(cred = {}) {
  return ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'].filter((k) => !String(cred[k] || '').trim());
}

/** Troca o refresh token por um token de acesso (vale cerca de 1 h). */
export async function tokenDeAcesso(cred, { buscar = fetch } = {}) {
  const faltam = faltamCredenciais(cred);
  if (faltam.length) throw new ErroAdv(`Google Agenda não configurada: faltam ${faltam.join(', ')} no arquivo das chaves (adv chaves)`);
  const corpo = new URLSearchParams({ client_id: cred.GOOGLE_CLIENT_ID, client_secret: cred.GOOGLE_CLIENT_SECRET, refresh_token: cred.GOOGLE_REFRESH_TOKEN, grant_type: 'refresh_token' });
  const r = await chamar(buscar, GOOGLE_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo.toString() });
  if (!r?.access_token) throw new ErroAdv('Google não devolveu o token de acesso');
  return r.access_token;
}

const idAgenda = (cred) => encodeURIComponent(String(cred.GOOGLE_AGENDA_ID || '').trim() || 'primary');

/** Chave do compromisso no Google (propriedade privada do evento): evita duplicar ao enviar de novo. */
export const chaveDoCompromisso = (casoId, e) => `${casoId}|${e.tipo}|${e.data}`;

function somarMinutos(data, hora, minutos) {
  const [a, m, d] = data.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d, h, mi + minutos));
  return { data: t.toISOString().slice(0, 10), hora: t.toISOString().slice(11, 16) };
}
const diaSeguinte = (data) => new Date(Date.UTC(...data.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0))) + 86_400_000).toISOString().slice(0, 10);

/**
 * O evento do Google para um compromisso do caso. Só tipo, apelido, local e o id do caso: a descrição do compromisso
 * (que pode falar do cliente ou da saúde) não vai.
 */
export function eventoDoCompromisso(e, caso, { fuso = FUSO_PADRAO, duracao = DURACAO_MINUTOS } = {}) {
  const nome = NOMES_COMPROMISSO[e.tipo] || NOMES_COMPROMISSO.outro;
  const titulo = `${e.a_confirmar ? 'A CONFIRMAR — ' : ''}${nome} — ${caso.apelido || caso.id}`;
  const evento = {
    summary: titulo,
    description: `Caso ${caso.id}. Gerado pelo ADV (adv agenda google enviar): detalhes na ficha do caso.`,
    visibility: 'private',
    extendedProperties: { private: { adv_chave: chaveDoCompromisso(caso.id, e) } },
  };
  if (e.local) evento.location = String(e.local);
  if (/^\d{2}:\d{2}$/.test(e.hora || '')) {
    const fim = somarMinutos(e.data, e.hora, duracao);
    evento.start = { dateTime: `${e.data}T${e.hora}:00`, timeZone: fuso };
    evento.end = { dateTime: `${fim.data}T${fim.hora}:00`, timeZone: fuso };
  } else {
    evento.start = { date: e.data };
    evento.end = { date: diaSeguinte(e.data) };
  }
  return evento;
}

/** Assinatura do que importa no evento: mudou, o ADV atualiza no Google. */
export const assinatura = (ev) => JSON.stringify([ev.summary, ev.location || '', ev.start, ev.end]);

/** Testa a conexão: token e uma leitura de um evento. Devolve { agenda, eventos }. */
export async function testarGoogle(cred, { buscar = fetch } = {}) {
  const token = await tokenDeAcesso(cred, { buscar });
  const r = await chamar(buscar, `${GOOGLE_AGENDA_URL}/calendars/${idAgenda(cred)}/events?maxResults=1&singleEvents=true`, { headers: { Authorization: `Bearer ${token}` } });
  return { agenda: r?.summary || decodeURIComponent(idAgenda(cred)), eventos: (r?.items || []).length };
}

/** Próximos eventos da agenda do Google (para ver conflitos). Devolve [{ titulo, inicio, fim, do_adv }]. */
export async function listarGoogle(cred, { de, ate, buscar = fetch, maximo = 50 } = {}) {
  const token = await tokenDeAcesso(cred, { buscar });
  const q = new URLSearchParams({ timeMin: `${de}T00:00:00Z`, timeMax: `${ate}T23:59:59Z`, singleEvents: 'true', orderBy: 'startTime', maxResults: String(maximo) });
  const r = await chamar(buscar, `${GOOGLE_AGENDA_URL}/calendars/${idAgenda(cred)}/events?${q}`, { headers: { Authorization: `Bearer ${token}` } });
  return (r?.items || []).map((x) => ({ titulo: x.summary || '(sem título)', inicio: x.start?.dateTime || x.start?.date || '', fim: x.end?.dateTime || x.end?.date || '', do_adv: Boolean(x.extendedProperties?.private?.adv_chave) }));
}

/**
 * Plano de envio: para cada compromisso futuro (até `dias`), criar, atualizar ou igual. Com `confirmar`, executa e
 * devolve, por compromisso, o id do evento e a assinatura, que o chamador grava no caso (`google_evento`, `google_assinatura`).
 * `compromissos`: [{ caso: { id, apelido }, evento: <item da agenda do caso> }].
 */
export async function enviarGoogle(cred, compromissos, { hoje, dias = DIAS_PADRAO, confirmar = false, fuso = FUSO_PADRAO, buscar = fetch } = {}) {
  const ate = new Date(Date.parse(`${hoje}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
  const plano = [];
  for (const { caso, evento: e } of compromissos) {
    if (!e?.data || e.data < hoje || e.data > ate || e.realizado) continue;
    const ev = eventoDoCompromisso(e, caso, { fuso });
    const ass = assinatura(ev);
    const acao = !e.google_evento ? 'criar' : e.google_assinatura === ass ? 'igual' : 'atualizar';
    plano.push({ acao, caso: caso.id, tipo: e.tipo, data: e.data, hora: e.hora || '', titulo: ev.summary, evento: ev, assinatura: ass, google_evento: e.google_evento || '' });
  }
  if (!confirmar || !plano.some((p) => p.acao !== 'igual')) return { confirmado: false, ate, plano: plano.map(({ evento, assinatura: _a, ...p }) => p) };
  const token = await tokenDeAcesso(cred, { buscar });
  const cab = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const base = `${GOOGLE_AGENDA_URL}/calendars/${idAgenda(cred)}/events`;
  for (const p of plano) {
    if (p.acao === 'igual') continue;
    let id = p.google_evento;
    if (!id) {
      // Já enviado antes, mas o caso perdeu o id? Procura pela chave privada antes de criar outro.
      const achado = await chamar(buscar, `${base}?privateExtendedProperty=${encodeURIComponent(`adv_chave=${p.evento.extendedProperties.private.adv_chave}`)}&maxResults=1`, { headers: cab });
      id = achado?.items?.[0]?.id || '';
      if (id) p.acao = 'atualizar';
    }
    const r = id
      ? await chamar(buscar, `${base}/${encodeURIComponent(id)}`, { method: 'PATCH', headers: cab, body: JSON.stringify(p.evento) })
      : await chamar(buscar, base, { method: 'POST', headers: cab, body: JSON.stringify(p.evento) });
    p.google_evento = r?.id || id;
  }
  return { confirmado: true, ate, plano: plano.map(({ evento, ...p }) => p) };
}
