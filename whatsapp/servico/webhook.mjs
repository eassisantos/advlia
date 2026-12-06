// Webhook do WhatsApp: Meta Cloud API (verificação GET, HMAC SHA-256) e Evolution API v2 (messages.upsert).
// Sem dependências; testado em testes/unidade/whatsapp-servico.test.mjs.
import { createHmac, timingSafeEqual } from 'node:crypto';

/** GET de verificação da Meta: devolve o challenge se o token confere, senão null. */
export function responderVerificacao(params, tokenVerificacao) {
  if (params.get('hub.mode') === 'subscribe' && tokenVerificacao && params.get('hub.verify_token') === tokenVerificacao) return params.get('hub.challenge');
  return null;
}

/** Confere a assinatura HMAC-SHA256 do corpo cru com o App Secret (Meta Cloud API). */
export function assinaturaValida(corpoCru, cabecalho, segredoDoApp) {
  if (!cabecalho || !segredoDoApp || !cabecalho.startsWith('sha256=')) return false;
  const esperado = createHmac('sha256', segredoDoApp).update(corpoCru).digest();
  const recebido = Buffer.from(cabecalho.slice(7), 'hex');
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

/** Confere o token opcional do webhook da Evolution API (headers apikey / x-webhook-token / Authorization: Bearer). */
export function webhookEvolutionAutorizado(headers = {}, segredo = '') {
  // Fecha por padrão: sem segredo configurado, ninguém entra (antes aceitava qualquer POST).
  if (!segredo) return false;
  const recebido = headers.apikey || headers['x-webhook-token']
    || (String(headers.authorization || '').startsWith('Bearer ') ? String(headers.authorization).slice(7) : '');
  const a = Buffer.from(String(recebido || ''));
  const b = Buffer.from(String(segredo));
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Mensagens recebidas no payload da Meta Cloud API, no formato do atendente:
 * { numero, nome, id, tipo, texto, midia, phone_number_id, timestamp }. Status de entrega são ignorados.
 */
export function lerMensagens(payload) {
  const r = [];
  if (payload?.object !== 'whatsapp_business_account') return r;
  for (const entrada of payload.entry || []) {
    for (const mudanca of entrada.changes || []) {
      if (mudanca.field !== 'messages') continue;
      const v = mudanca.value || {};
      const nomes = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
      for (const m of v.messages || []) {
        const base = { numero: m.from, nome: nomes[m.from] || '', id: m.id, phone_number_id: v.metadata?.phone_number_id, timestamp: Number(m.timestamp) * 1000 };
        // Veio de anúncio ou publicação "clique para o WhatsApp": a Meta manda o referral (origem do contato; sem o texto do anúncio).
        if (m.referral) base.referral = { tipo: m.referral.source_type || '', id: m.referral.source_id || '', url: m.referral.source_url || '', titulo: m.referral.headline || '' };
        switch (m.type) {
          case 'text': r.push({ ...base, tipo: 'text', texto: m.text?.body || '' }); break;
          case 'interactive': r.push({ ...base, tipo: 'interactive', texto: m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '' }); break;
          case 'button': r.push({ ...base, tipo: 'interactive', texto: m.button?.text || '' }); break;
          case 'document': r.push({ ...base, tipo: 'document', texto: m.document?.caption || '', midia: { id: m.document?.id, mime_type: m.document?.mime_type, filename: m.document?.filename } }); break;
          case 'image': r.push({ ...base, tipo: 'image', texto: m.image?.caption || '', midia: { id: m.image?.id, mime_type: m.image?.mime_type, filename: 'imagem' } }); break;
          case 'audio': r.push({ ...base, tipo: 'audio', texto: '', midia: { id: m.audio?.id, mime_type: m.audio?.mime_type } }); break;
          default: r.push({ ...base, tipo: m.type || 'outro', texto: '' });
        }
      }
    }
  }
  return r;
}

/**
 * Número de quem escreveu na Evolution. O WhatsApp pode mandar o endereço oculto `<id>@lid` no lugar do telefone (bug 10
 * do plano dos dois WhatsApps): o telefone vem então em `key.senderPn`, `key.remoteJidAlt` ou `data.senderPn`. Sem
 * nenhum deles, o contato fica com o próprio `<id>@lid`, e o envio vai para ele (nunca para os dígitos soltos).
 */
export function numeroEvolution(d = {}, jid = '') {
  const key = d.key || {};
  if (!jid.endsWith('@lid')) return jid.split('@')[0].replace(/\D/g, '');
  const alt = [key.senderPn, key.remoteJidAlt, d.senderPn, key.participantPn].map((x) => String(x || '')).find((x) => /^\d{8,15}(@s\.whatsapp\.net)?$/.test(x));
  if (alt) return alt.split('@')[0];
  return /^\d+@lid$/.test(jid) ? jid : '';
}

/**
 * Mensagens recebidas no payload da Evolution API v2 (evento messages.upsert), normalizadas para o mesmo formato do atendente.
 * Ignora mensagens enviadas por nós (fromMe) e grupos (@g.us / @broadcast).
 */
export function lerMensagensEvolution(payload, { instanciaEsperada = '' } = {}) {
  const evento = String(payload?.event || '').toLowerCase();
  if (evento !== 'messages.upsert' && evento !== 'messages_upsert') return [];
  if (instanciaEsperada && payload.instance && payload.instance !== instanciaEsperada) return [];
  const lista = Array.isArray(payload.data) ? payload.data : (payload.data ? [payload.data] : []);
  const out = [];
  for (const d of lista) {
    const key = d?.key || {};
    const jid = String(key.remoteJid || '');
    if (key.fromMe || !jid || jid.endsWith('@g.us') || jid.endsWith('@broadcast') || jid === 'status@broadcast') continue;
    const numero = numeroEvolution(d, jid);
    if (!numero) continue;
    const msg = d.message || {};
    const ts = Number(d.messageTimestamp || 0);
    const base = {
      numero,
      remoteJid: jid,
      instancia: String(payload.instance || ''),
      nome: d.pushName || '',
      id: key.id || '',
      timestamp: ts ? (ts < 1e12 ? ts * 1000 : ts) : Date.now(),
    };
    if (typeof msg.conversation === 'string') out.push({ ...base, tipo: 'text', texto: msg.conversation });
    else if (msg.extendedTextMessage?.text != null) out.push({ ...base, tipo: 'text', texto: msg.extendedTextMessage.text });
    else if (msg.buttonsResponseMessage) out.push({ ...base, tipo: 'interactive', texto: msg.buttonsResponseMessage.selectedDisplayText || '' });
    else if (msg.listResponseMessage) out.push({ ...base, tipo: 'interactive', texto: msg.listResponseMessage.title || '' });
    else if (msg.documentMessage) out.push({ ...base, tipo: 'document', texto: msg.documentMessage.caption || '', midia: { id: key.id, remoteJid: jid, mime_type: msg.documentMessage.mimetype, filename: msg.documentMessage.fileName } });
    else if (msg.documentWithCaptionMessage?.message?.documentMessage) {
      const dm = msg.documentWithCaptionMessage.message.documentMessage;
      out.push({ ...base, tipo: 'document', texto: dm.caption || '', midia: { id: key.id, remoteJid: jid, mime_type: dm.mimetype, filename: dm.fileName } });
    }
    else if (msg.imageMessage) out.push({ ...base, tipo: 'image', texto: msg.imageMessage.caption || '', midia: { id: key.id, remoteJid: jid, mime_type: msg.imageMessage.mimetype, filename: 'imagem' } });
    else if (msg.audioMessage) out.push({ ...base, tipo: 'audio', texto: '', midia: { id: key.id, remoteJid: jid, mime_type: msg.audioMessage.mimetype } });
    else out.push({ ...base, tipo: String(d.messageType || 'outro'), texto: '' });
  }
  return out;
}

/**
 * Token no caminho (/webhook/evolution/<token>): a Evolution v2 não envia cabeçalho customizado no webhook global,
 * então o token vai na URL configurada no compose (rede interna do Docker; o Caddy não publica esse caminho).
 */
export function segredoNoCaminhoAutorizado(segmento = '', segredo = '') {
  if (!segredo || !segmento) return false;
  const a = Buffer.from(String(segmento));
  const b = Buffer.from(String(segredo));
  return a.length === b.length && timingSafeEqual(a, b);
}
