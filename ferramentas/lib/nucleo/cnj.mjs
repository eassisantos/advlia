// Número único de processo do CNJ (Resolução CNJ 65/2008): NNNNNNN-DD.AAAA.J.TR.OOOO
import { ErroAdv } from './erro.mjs';

const RE = /^(\d{7})-?(\d{2})\.?(\d{4})\.?(\d)\.?(\d{2})\.?(\d{4})$/;

/** Dígito verificador pelo módulo 97 (ISO 7064). */
function digito(n, a, j, tr, o) {
  const r1 = BigInt(n) % 97n;
  const r2 = BigInt(`${r1}${a}${j}${tr}`) % 97n;
  const r3 = BigInt(`${r2}${o}00`) % 97n;
  return String(98n - r3).padStart(2, '0');
}

/** Siglas dos tribunais estaduais pelo código TR do segmento 8 (Res. CNJ 65/2008, anexo). */
const TJ = {
  '01': 'tjac', '02': 'tjal', '03': 'tjap', '04': 'tjam', '05': 'tjba', '06': 'tjce', '07': 'tjdft', '08': 'tjes',
  '09': 'tjgo', '10': 'tjma', '11': 'tjmt', '12': 'tjms', '13': 'tjmg', '14': 'tjpa', '15': 'tjpb', '16': 'tjpr',
  '17': 'tjpe', '18': 'tjpi', '19': 'tjrj', '20': 'tjrn', '21': 'tjrs', '22': 'tjro', '23': 'tjrr', '24': 'tjsc',
  '25': 'tjse', '26': 'tjsp', '27': 'tjto',
};

/**
 * Lê e valida o número. Devolve { numero (só dígitos), formatado, segmento, tribunal (sigla minúscula) }.
 * Tribunal: justiça federal (J=4) → trf1..trf6; estadual (J=8) → tj<uf>. Outros segmentos não interessam ao ADV.
 */
export function lerNumeroCnj(texto) {
  const limpo = String(texto ?? '').trim().replace(/\s/g, '');
  const r = RE.exec(limpo);
  if (!r) throw new ErroAdv(`Número CNJ inválido: "${texto}" (formato NNNNNNN-DD.AAAA.J.TR.OOOO)`);
  const [, n, dd, a, j, tr, o] = r;
  const esperado = digito(n, a, j, tr, o);
  if (esperado !== dd) throw new ErroAdv(`Dígito verificador não confere em "${texto}" (esperado ${esperado})`);
  let tribunal = null;
  if (j === '4') tribunal = `trf${Number(tr)}`;
  else if (j === '8') tribunal = TJ[tr] || null;
  return {
    numero: `${n}${dd}${a}${j}${tr}${o}`,
    formatado: `${n}-${dd}.${a}.${j}.${tr}.${o}`,
    segmento: { 4: 'federal', 8: 'estadual' }[j] || `segmento ${j}`,
    tribunal,
  };
}

/** Monta um número válido (para testes e exemplos fictícios). */
export function montarNumeroCnj({ n, a, j, tr, o }) {
  const ns = String(n).padStart(7, '0');
  const dd = digito(ns, a, j, tr, o);
  return `${ns}-${dd}.${a}.${j}.${tr}.${o}`;
}
