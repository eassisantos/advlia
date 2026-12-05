// ZapSign (assinatura eletrônica). EXCEÇÃO ao "só leitura": criar documento faz o ZapSign enviar o link de assinatura ao
// cliente, então só com pacote aprovado e `--confirmar` (comando `adv assinatura`). Conferido em docs.zapsign.com.br em
// 2026-12-01: Authorization Bearer; POST /api/v1/docs/ (markdown_text, base64_pdf ou url_pdf); GET /api/v1/docs/{token}/;
// sandbox sem validade jurídica; links original_file e signed_file duram 60 min; webhook sem HMAC (cabeçalho combinado).
// O token vem de ZAPSIGN_API_TOKEN (conta `claude`); o `fetch` é injetado para os testes.
import { timingSafeEqual } from 'node:crypto';
import { ErroAdv } from '../nucleo/erro.mjs';

export const HOSTS = { producao: 'https://api.zapsign.com.br/api/v1', sandbox: 'https://sandbox.api.zapsign.com.br/api/v1' };
export const AUTH_MODES = ['assinaturaTela', 'tokenEmail', 'assinaturaTela-tokenEmail', 'tokenSms', 'assinaturaTela-tokenSms', 'tokenWhatsapp', 'assinaturaTela-tokenWhatsapp', 'certificadoDigital'];

const soDigitos = (x) => String(x || '').replace(/\D/g, '');

/** Telefone brasileiro com DDD (10 ou 11 dígitos, com ou sem 55) → { phone_country, phone_number } ou null. */
export function telefoneBr(texto) {
  let d = soDigitos(texto);
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? { phone_country: '55', phone_number: d } : null;
}

/** Signatário a partir de nome e contato; manda o link por WhatsApp se houver telefone, senão por e-mail. */
export function signatario({ nome, email = '', telefone = '', cpf = '', exigirCpf = false, authMode = 'assinaturaTela' }) {
  if (!String(nome || '').trim()) throw new ErroAdv('Signatário sem nome');
  if (!AUTH_MODES.includes(authMode)) throw new ErroAdv(`auth_mode "${authMode}" inválido`, { validos: AUTH_MODES });
  const tel = telefoneBr(telefone);
  if (!tel && !email) throw new ErroAdv(`Signatário "${nome}" sem telefone nem e-mail: não há como enviar o link`);
  const s = { name: String(nome).trim(), auth_mode: authMode, send_automatic_whatsapp: Boolean(tel), send_automatic_email: !tel && Boolean(email), ...(tel || {}), ...(email ? { email } : {}) };
  if (exigirCpf && cpf) { s.require_cpf = true; s.cpf = soDigitos(cpf); }
  return s;
}

/** Corpo do POST /docs/ a partir de um texto em Markdown. Não faz rede. */
export function corpoDoDocumento({ nome, markdown, signatarios, externalId, lang = 'pt-br', metadata = [] }) {
  if (!String(markdown || '').trim()) throw new ErroAdv('Documento vazio');
  if (/\[lacuna|\{\{/.test(markdown)) throw new ErroAdv('O documento ainda tem [lacuna] ou {{…}}: não vai para assinatura');
  if (!signatarios?.length) throw new ErroAdv('Informe ao menos um signatário');
  return { name: String(nome).slice(0, 255), markdown_text: markdown, lang, signers: signatarios, ...(externalId ? { external_id: externalId } : {}), ...(metadata.length ? { Metadata: metadata } : {}) };
}

async function pedir({ token, sandbox = true, fetchFn = fetch }, metodo, caminho, corpo) {
  if (!token) throw new ErroAdv('Falta ZAPSIGN_API_TOKEN no arquivo das chaves (a advogada grava em Ajustes › Integrações, no próprio computador)');
  const r = await fetchFn(`${sandbox ? HOSTS.sandbox : HOSTS.producao}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const texto = await r.text();
  if (!r.ok) throw new ErroAdv(`ZapSign ${r.status}: ${texto.slice(0, 200)}`);
  return texto ? JSON.parse(texto) : {};
}

export const criarDocumento = (cfg, corpo) => pedir(cfg, 'POST', '/docs/', corpo);
export const detalharDocumento = (cfg, tokenDoc) => pedir(cfg, 'GET', `/docs/${encodeURIComponent(tokenDoc)}/`);

/** Autenticidade do webhook: o ZapSign não assina; confere o cabeçalho combinado (Authorization: Bearer <segredo>). */
export function webhookAutorizado(cabecalho, segredo) {
  if (!cabecalho || !segredo) return false;
  const a = Buffer.from(String(cabecalho));
  const b = Buffer.from(`Bearer ${segredo}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Lê o evento doc_signed: { documento (token), externalId, finalizado, signed_file, quem }. null se for outro evento. */
export function lerEventoAssinado(payload) {
  if (payload?.event_type !== 'doc_signed') return null;
  return {
    documento: payload.token, externalId: payload.external_id || '', sandbox: Boolean(payload.sandbox),
    finalizado: payload.status === 'signed', signed_file: payload.signed_file || null,
    quem: payload.signer_who_signed?.name || '',
  };
}
