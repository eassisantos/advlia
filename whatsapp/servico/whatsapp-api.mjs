// Envio pelo WhatsApp: suporta Meta Cloud API (oficial) e Evolution API v2 (não oficial).
// Só o servidor/lembretes usa; o plugin nunca envia.
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { provedorWhatsApp } from '../../ferramentas/lib/atendimento/provedor.mjs';

export const VERSAO_PADRAO = 'v23.0';
const baseMeta = (cfg) => `https://graph.facebook.com/${cfg.versao || VERSAO_PADRAO}`;
const soDigitos = (x) => String(x || '').replace(/\D/g, '');
const barraFim = (u) => String(u || '').replace(/\/+$/, '');

/**
 * Ritmo dos envios automáticos (lembretes) na Evolution API (bug 12 do plano dos dois WhatsApps, 06/12/2026): o número
 * não oficial é bloqueado se parecer disparo. Uma pausa sorteada entre um envio e outro e um teto por execução; o que
 * passar do teto vira alerta para a equipe avisar por outro meio. Na Meta, os modelos aprovados não precisam disto.
 */
export const RITMO_EVOLUTION = { pausa_min_s: 8, pausa_max_s: 20, maximo_por_execucao: 40 };
/** Espera antes do próximo envio (0 na Meta e no primeiro). `sortear` e `dormir` vêm por injeção nos testes. */
export function criarRitmo(provedor, { sortear = Math.random, dormir = (ms) => new Promise((ok) => setTimeout(ok, ms)), ritmo = RITMO_EVOLUTION } = {}) {
  let enviados = 0;
  return {
    /** Pode enviar mais um? (false = passou do teto desta execução) */
    async antes() {
      if (provedor !== 'evolution') return true;
      if (enviados >= ritmo.maximo_por_execucao) return false;
      if (enviados > 0) await dormir(Math.round((ritmo.pausa_min_s + sortear() * (ritmo.pausa_max_s - ritmo.pausa_min_s)) * 1000));
      enviados++;
      return true;
    },
  };
}

/** Provedor ativo ('evolution' | 'meta') pela configuração: a mesma regra do `adv servidor` e do painel (provedor.mjs). */
export function provedorDe(cfg = {}) {
  return provedorWhatsApp({ WHATSAPP_PROVEDOR: cfg.provedor, WHATSAPP_TOKEN: cfg.token, WHATSAPP_PHONE_NUMBER_ID: cfg.phoneNumberId,
    EVOLUTION_API_URL: cfg.evolutionUrl, EVOLUTION_API_KEY: cfg.evolutionKey, EVOLUTION_INSTANCE: cfg.evolutionInstance });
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

/** A configuração de envio de um canal (Lote 2): as credenciais do ambiente e o endereço do canal no provedor. */
export function configDoCanal(base, canal) {
  return { ...base, provedor: canal.provedor, phoneNumberId: canal.phone_number_id || base.phoneNumberId, evolutionInstance: canal.instancia || base.evolutionInstance, canal: canal.id };
}

const MODELOS_META = join(dirname(fileURLToPath(import.meta.url)), '..', 'modelos-meta');
/** O corpo do modelo aprovado na Meta (whatsapp/modelos-meta/<nome>.json), ou '' se não houver. */
function corpoDoModelo(nome) {
  if (!/^[a-z0-9_]+$/.test(nome)) return '';
  const arq = join(MODELOS_META, `${nome}.json`);
  if (!existsSync(arq)) return '';
  try { return JSON.parse(readFileSync(arq, 'utf8')).components?.find((c) => c.type === 'BODY')?.text || ''; } catch { return ''; }
}
/**
 * Texto para a Evolution API (que não tem modelos da Meta): o MESMO corpo do modelo aprovado, com {{1}}, {{2}}… trocados
 * pelos parâmetros (bug 9: o aviso de perícia ou audiência saía ilegível). Sem modelo conhecido, os parâmetros juntos.
 */
export function textoDeModelo(nome, parametros = []) {
  const p = parametros.map((x) => String(x ?? '').trim());
  const corpo = corpoDoModelo(nome);
  if (corpo) return corpo.replace(/\{\{(\d+)\}\}/g, (_, n) => p[Number(n) - 1] || '').replace(/[ \t]{2,}/g, ' ').trim();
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
      corpo: { number: /@lid$/.test(String(para)) ? String(para) : soDigitos(para) || String(para), text: String(texto) },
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
