// Envio pelo WhatsApp: suporta Meta Cloud API (oficial) e Evolution API v2 (não oficial).
// Só o servidor/lembretes usa; o plugin nunca envia.
export const VERSAO_PADRAO = 'v23.0';
const baseMeta = (cfg) => `https://graph.facebook.com/${cfg.versao || VERSAO_PADRAO}`;
const soDigitos = (x) => String(x || '').replace(/\D/g, '');
const barraFim = (u) => String(u || '').replace(/\/+$/, '');

/** Detecta o provedor ativo ('evolution' | 'meta') a partir da configuração ou do ambiente. */
export function provedorDe(cfg = {}) {
  const p = String(cfg.provedor || '').trim().toLowerCase();
  if (p === 'evolution') return 'evolution';
  if (p === 'meta') return 'meta';
  if (!cfg.token && cfg.evolutionUrl && cfg.evolutionKey && cfg.evolutionInstance) return 'evolution';
  return 'meta';
}

/** Monta o objeto de configuração a partir das variáveis de ambiente. */
export function configWhatsApp(env = process.env) {
  return {
    provedor: env.WHATSAPP_PROVEDOR || '',
    token: env.WHATSAPP_TOKEN || '',
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID || '',
    versao: env.WHATSAPP_GRAPH_VERSAO,
    evolutionUrl: env.EVOLUTION_API_URL || '',
    evolutionKey: env.EVOLUTION_API_KEY || '',
    evolutionInstance: env.EVOLUTION_INSTANCE || '',
  };
}

/** Texto legível para modelos de lembrete quando o provedor não usa templates da Meta (Evolution API). */
export function textoDeModelo(nome, parametros = []) {
  const p = parametros.map((x) => String(x || '').trim());
  if (nome === 'lembrete_consulta') {
    return `Olá, ${p[0] || 'cliente'}! Lembrete da sua consulta com ${p[1] || 'nossa equipe'} em ${p[2] || ''} às ${p[3] || ''}.`;
  }
  if (nome === 'retomar_atendimento') {
    return `Olá, ${p[0] || 'cliente'}! Continuamos à disposição sobre o seu atendimento (${p.slice(1).filter(Boolean).join(' · ') || 'WhatsApp do escritório'}).`;
  }
  return p.filter(Boolean).join(' · ') || `[${nome}]`;
}

async function pedirMeta(cfg, caminho, { metodo = 'POST', corpo } = {}) {
  const r = await fetch(`${baseMeta(cfg)}/${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${cfg.token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Graph ${r.status}: ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : {};
}

async function pedirEvolution(cfg, caminho, { metodo = 'POST', corpo } = {}) {
  const inst = encodeURIComponent(cfg.evolutionInstance);
  const url = `${barraFim(cfg.evolutionUrl)}/${caminho.replace('{instance}', inst)}`;
  const r = await fetch(url, {
    method: metodo,
    headers: { apikey: cfg.evolutionKey, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Evolution ${r.status}: ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : {};
}

export async function enviarTexto(cfg, para, texto) {
  if (provedorDe(cfg) === 'evolution') {
    return pedirEvolution(cfg, 'message/sendText/{instance}', {
      corpo: { number: soDigitos(para) || String(para), text: String(texto) },
    });
  }
  return pedirMeta(cfg, `${cfg.phoneNumberId}/messages`, {
    corpo: { messaging_product: 'whatsapp', recipient_type: 'individual', to: para, type: 'text', text: { preview_url: false, body: texto } },
  });
}

/** Mensagem de modelo aprovado (Meta) ou texto formatado equivalente (Evolution API). */
export async function enviarModelo(cfg, para, nome, parametros = [], idioma = 'pt_BR') {
  if (provedorDe(cfg) === 'evolution') {
    return enviarTexto(cfg, para, textoDeModelo(nome, parametros));
  }
  return pedirMeta(cfg, `${cfg.phoneNumberId}/messages`, {
    corpo: {
      messaging_product: 'whatsapp', to: para, type: 'template',
      template: { name: nome, language: { code: idioma }, components: parametros.length ? [{ type: 'body', parameters: parametros.map((t) => ({ type: 'text', text: String(t) })) }] : [] },
    },
  });
}

export async function marcarComoLida(cfg, idMensagem, remoteJid = '') {
  if (provedorDe(cfg) === 'evolution') {
    if (!remoteJid || !idMensagem) return {};
    return pedirEvolution(cfg, 'chat/markMessageAsRead/{instance}', {
      corpo: { readMessages: [{ remoteJid, fromMe: false, id: idMensagem }] },
    });
  }
  return pedirMeta(cfg, `${cfg.phoneNumberId}/messages`, {
    corpo: { messaging_product: 'whatsapp', status: 'read', message_id: idMensagem },
  });
}

/** Baixa a mídia (Meta URL temporária ou Evolution getBase64FromMediaMessage). */
export async function baixarMidia(cfg, midia) {
  const limite = 25 * 1024 * 1024;
  if (provedorDe(cfg) === 'evolution') {
    const res = await pedirEvolution(cfg, 'chat/getBase64FromMediaMessage/{instance}', {
      corpo: { message: { key: { id: midia.id, ...(midia.remoteJid ? { remoteJid: midia.remoteJid } : {}) } }, convertToMp4: false },
    });
    const b64 = String(res.base64 || '').replace(/^data:[^;]+;base64,/, '');
    if (!b64) throw new Error('mídia Evolution sem base64');
    const bytes = Buffer.from(b64, 'base64');
    if (bytes.length > limite) throw new Error('arquivo maior que 25 MB');
    return bytes;
  }
  const info = await pedirMeta(cfg, midia.id, { metodo: 'GET' });
  const r = await fetch(info.url, { headers: { Authorization: `Bearer ${cfg.token}` }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`mídia ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length > limite) throw new Error('arquivo maior que 25 MB');
  return bytes;
}
