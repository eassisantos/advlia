// Constantes e funções de topo do servidor do painel (modularização, 0.145.0): limites, tipos, CSP, sprite,
// origem local, cookies. Eram o começo do painel-web/servidor.mjs; ele as importa e reexporta o que já exportava.
import { readFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOMES } from '../modelo.mjs';

export const AQUI = join(dirname(fileURLToPath(import.meta.url)), '..', '..'); // painel-web/
export const PUBLICO = join(AQUI, 'publico');
/** Versão do plugin, para Ajustes › Sobre (package.json do próprio plugin). */
export const VERSAO = (() => { try { return JSON.parse(readFileSync(join(AQUI, '..', 'package.json'), 'utf8')).version || ''; } catch { return ''; } })();
/**
 * Item 312 (0.143.0): a versão dos arquivos agora (a tela é servida do disco a cada pedido). Diferente da VERSAO lida na
 * partida, o plugin foi atualizado com o servidor ligado: a tela pede para religar.
 */
export const versaoNoDisco = () => { try { return JSON.parse(readFileSync(join(AQUI, '..', 'package.json'), 'utf8')).version || ''; } catch { return VERSAO; } };
/** Fichas da Equipe de IA: arquivos do plugin (não do escritório); lidas uma vez por processo. */
export const RAIZ_PLUGIN = join(AQUI, '..');
export const PORTA_PADRAO = 8787;
export const LIMITE_CORPO = 8 * 1024;
/** Ações do marketing levam os textos dos anúncios (até 10 × 1.200 caracteres): limite próprio. */
export const LIMITE_CORPO_ACAO = 64 * 1024;
export const LIMITE_CORPO_MODELO = 256 * 1024;
/** Mídia de anúncio enviada pelo painel (o adv confere de novo o tipo pelo conteúdo e o limite de cada tipo). */
export const LIMITE_MIDIA = 20 * 1024 * 1024;
export const TIPOS_DE_ENVIO = ['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime'];
export const LIMITE_DOC_CASO = 15 * 1024 * 1024;
export const LIMITE_TIMBRADO = 5 * 1024 * 1024;
export const DOCS_MIME = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8' };
export function conferenciaDocUpload(nome, bytes) {
  const ext = extname(String(nome || '')).toLowerCase();
  if (!Object.hasOwn(DOCS_MIME, ext)) return 'Aceito apenas PDF, PNG, JPG, WebP, TXT, MD ou CSV.';
  if (!bytes.length) return 'O arquivo está vazio.';
  if (ext === '.pdf' && bytes.subarray(0, 5).toString('latin1') !== '%PDF-') return 'O arquivo .pdf não tem assinatura de PDF válida.';
  if (ext === '.png' && !bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'O arquivo .png não é PNG válido.';
  if ((ext === '.jpg' || ext === '.jpeg') && (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)) return 'O arquivo JPG não é JPEG válido.';
  if (ext === '.webp' && (bytes.subarray(0, 4).toString('latin1') !== 'RIFF' || bytes.subarray(8, 12).toString('latin1') !== 'WEBP')) return 'O arquivo WebP não é válido.';
  if (['.txt', '.md', '.csv'].includes(ext) && bytes.includes(0)) return 'O arquivo de texto contém bytes inválidos.';
  return null;
}
/** Ditado da Lia: WAV de 16 kHz mono gravado no navegador, até 2 min (~3,9 MB). */
export const LIMITE_DITADO = 4 * 1024 * 1024;
export const CHAVE_IDEMPOTENCIA = /^[A-Za-z0-9_-]{8,80}$/;
export const VALIDADE_IDEMPOTENCIA_MS = 10 * 60 * 1000;

export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
/** Item 219: o PDF do caso abre no visor do painel (moldura da mesma origem); nenhuma outra página pode emoldurá-lo. */
export const CSP_PDF_NO_VISOR = "default-src 'none'; frame-ancestors 'self'";
export const CABECALHOS = {
  'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=()',
};
export const TIPOS = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8' };
export const ESTATICOS = ['/app.js', '/folha-md.js', '/util.js', '/estilo.css', '/tokens.css', '/tema.js', '/entrar.css', '/entrar.js', '/favicon.svg'];

/** Sprite só com os ícones do catálogo local (o mesmo do protótipo). */
export function sprite() {
  const icones = JSON.parse(readFileSync(join(PUBLICO, 'icones.json'), 'utf8'));
  return '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">'
    + Object.entries(icones).map(([k, s]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${s}</symbol>`).join('') + '</svg>';
}
/**
 * Pedido feito no próprio computador do servidor (localhost, sem proxy na frente)? Só aí o painel aceita colar uma chave:
 * pela rede do escritório o painel é HTTP simples e a chave viajaria aberta.
 */
export const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
export function ipPrivadoDocker(addr) {
  const ip = String(addr || '').replace(/^::ffff:/i, '');
  if (LOOPBACK.has(ip)) return true;
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(ip);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}
export function pedidoLocal(req, { https = false } = {}) {
  if (https) return false;
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  const semProxy = !req.headers['x-forwarded-for'] && !req.headers.forwarded;
  const hostLocal = ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (LOOPBACK.has(req.socket?.remoteAddress) && hostLocal && semProxy) return true;
  // Docker: só com a porta publicada em 127.0.0.1 (ADV_BIND_LOCAL vem do compose). Se o bind for LAN, a regra fica desligada,
  // porque o cabeçalho Host é forjável e qualquer cliente da rede passaria por local.
  if (process.env.ADV_DOCKER === '1' && process.env.ADV_BIND_LOCAL === '127.0.0.1' && semProxy && hostLocal && ipPrivadoDocker(req.socket?.remoteAddress)) return true;
  return false;
}
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p.length === 2));

/** Monta o servidor (os testes usam sem escutar porta). */
// Resumo de um item da lixeira (anotação, prazo ou compromisso), sem dado pessoal além do que o item já mostra.
export const dataBR = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
export const resumoDoItem = (lista, i) => String(lista === 'anotacoes' ? i.texto || ''
  : lista === 'prazos' ? `${i.descricao || 'prazo'}${i.vencimento ? `, fatal ${dataBR(i.vencimento)}` : ''}`
    : `${NOMES.COMPROMISSOS?.[i.tipo] || i.tipo || 'compromisso'}${i.data ? ` em ${dataBR(i.data)}` : ''}${i.hora ? ` às ${i.hora}` : ''}`).slice(0, 160);
