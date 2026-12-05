// Verificação em duas etapas do painel (pedido do dono, 03/12/2026: opcional para todos; backlog item 93). Código de 6
// dígitos de um aplicativo autenticador (TOTP, RFC 6238: HMAC-SHA1, passo de 30 s), sem dependência e sem serviço de
// fora: o ADV não manda e-mail nem mensagem. Códigos de recuperação de uso único para quem perder o celular.
// Regras em docs/painel-web-stack.md, seção 4 (Segurança). Teste `duas-etapas` (inclui os vetores da RFC 6238).
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const DIGITOS = 6;
export const PASSO_S = 30;
/** Aceita o código do passo anterior e do seguinte (relógio do celular um pouco adiantado ou atrasado). */
export const JANELA = 1;
export const CODIGOS_RECUPERACAO = 8;
export const EMISSOR = 'ADV';
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32(buf) {
  let bits = 0; let valor = 0; let out = '';
  for (const b of buf) { valor = (valor << 8) | b; bits += 8; while (bits >= 5) { out += B32[(valor >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(valor << (5 - bits)) & 31];
  return out;
}
export function deBase32(texto) {
  const t = String(texto || '').toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0; let valor = 0; const out = [];
  for (const ch of t) { const i = B32.indexOf(ch); if (i < 0) throw new Error('chave inválida'); valor = (valor << 5) | i; bits += 5; if (bits >= 8) { out.push((valor >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}

/** Código do passo `passo` (HOTP com o contador = passo), com `digitos` dígitos. */
export function codigoDoPasso(segredo, passo, digitos = DIGITOS) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const h = createHmac('sha1', deBase32(segredo)).update(contador).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 10 ** digitos).padStart(digitos, '0');
}
export const passoDe = (ms) => Math.floor(ms / 1000 / PASSO_S);

/**
 * Confere o código. Devolve o passo que bateu (para guardar e não aceitar o mesmo código de novo) ou null.
 * `ultimoPasso`: o último passo já usado por essa pessoa (código repetido é recusado).
 */
export function conferirCodigo(segredo, codigo, { agora = Date.now(), ultimoPasso = -1 } = {}) {
  const c = String(codigo || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return null;
  const p = passoDe(agora);
  for (let d = -JANELA; d <= JANELA; d++) {
    const passo = p + d;
    if (passo <= ultimoPasso) continue;
    if (timingSafeEqual(Buffer.from(codigoDoPasso(segredo, passo)), Buffer.from(c))) return passo;
  }
  return null;
}

/** Segredo novo (160 bits, como a RFC recomenda) em base32. */
export const novoSegredo = () => base32(randomBytes(20));
/** A chave como o aplicativo pede ("Inserir chave de configuração"): em blocos de 4. */
export const chaveLegivel = (segredo) => segredo.match(/.{1,4}/g).join(' ');
/** O endereço otpauth:// (para quem cola num gerenciador de senhas ou gera o QR por fora). */
export const enderecoOtpauth = (login, segredo, rotulo = EMISSOR) =>
  `otpauth://totp/${encodeURIComponent(`${rotulo}:${login}`)}?secret=${segredo}&issuer=${encodeURIComponent(rotulo)}&digits=${DIGITOS}&period=${PASSO_S}&algorithm=SHA1`;

const hashRecuperacao = (sal, codigo) => createHash('sha256').update(`${sal}:${String(codigo).toUpperCase().replace(/[\s-]/g, '')}`).digest('hex');
/** Códigos de recuperação: mostrados uma vez; guardados só como hash. Formato XXXXX-XXXXX. */
export function novosCodigosDeRecuperacao(n = CODIGOS_RECUPERACAO) {
  const codigos = Array.from({ length: n }, () => { const t = base32(randomBytes(7)).slice(0, 10); return `${t.slice(0, 5)}-${t.slice(5)}`; });
  const guardados = codigos.map((c) => { const sal = randomBytes(8).toString('hex'); return { sal, hash: hashRecuperacao(sal, c) }; });
  return { codigos, guardados };
}
/** Posição do código de recuperação que bate (para tirar da lista), ou -1. */
export function conferirRecuperacao(guardados, codigo) {
  const c = String(codigo || '').toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z2-7]{10}$/.test(c)) return -1;
  return (guardados || []).findIndex((g) => timingSafeEqual(Buffer.from(g.hash, 'hex'), Buffer.from(hashRecuperacao(g.sal, c), 'hex')));
}
