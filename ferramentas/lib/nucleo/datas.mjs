// Datas civis (sem fuso): tudo em 'AAAA-MM-DD', contas em UTC para não sofrer com horário de verão.
import { ErroAdv } from './erro.mjs';

const DIA_MS = 86_400_000;
const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 'AAAA-MM-DD' ou 'DD/MM/AAAA' → número de dias desde 1970-01-01. */
export function paraDia(texto) {
  if (typeof texto === 'number') return texto;
  const s = String(texto ?? '').trim();
  let a, m, d;
  let r = RE_ISO.exec(s);
  if (r) [a, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s))) [d, m, a] = [+r[1], +r[2], +r[3]];
  else throw new ErroAdv(`Data inválida: "${s}" (use AAAA-MM-DD ou DD/MM/AAAA)`);
  const t = Date.UTC(a, m - 1, d);
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new ErroAdv(`Data inexistente: "${s}"`);
  }
  return Math.round(t / DIA_MS);
}

/** Número de dias → 'AAAA-MM-DD'. */
export function paraIso(dia) {
  return new Date(dia * DIA_MS).toISOString().slice(0, 10);
}

export const iso = (texto) => paraIso(paraDia(texto));
export const somarDias = (texto, n) => paraIso(paraDia(texto) + n);
export const diaDaSemana = (texto) => new Date(paraDia(texto) * DIA_MS).getUTCDay(); // 0 = domingo

/** Partes de uma data. */
export function partes(texto) {
  const [a, m, d] = iso(texto).split('-').map(Number);
  return { a, m, d };
}

/** Soma anos e meses respeitando o fim do mês (29/02 + 1 ano = 28/02). */
export function somarMeses(texto, meses) {
  const { a, m, d } = partes(texto);
  const total = a * 12 + (m - 1) + meses;
  const na = Math.floor(total / 12);
  const nm = total - na * 12;
  const ultimo = new Date(Date.UTC(na, nm + 1, 0)).getUTCDate();
  return paraIso(Math.round(Date.UTC(na, nm, Math.min(d, ultimo)) / DIA_MS));
}

/** Data em que se completa `anos` (aceita fração em meses inteiros: 61.5 = 61 anos e 6 meses). */
export function somarAnos(texto, anos) {
  return somarMeses(texto, Math.round(anos * 12));
}

/**
 * Diferença em anos, meses e dias entre início e fim, **incluindo os dois dias** (contagem do INSS:
 * 01/01/2000 a 31/12/2000 = 1 ano). Devolve { anos, meses, dias }.
 */
export function diferencaInclusiva(inicio, fim) {
  const di = paraDia(inicio);
  const df = paraDia(fim);
  if (df < di) throw new ErroAdv(`Período invertido: ${iso(inicio)} a ${iso(fim)}`);
  const p = partes(paraIso(di));
  const q = partes(paraIso(df + 1)); // dia seguinte ao fim: diferença "meia-aberta"
  let anos = q.a - p.a;
  let meses = q.m - p.m;
  let dias = q.d - p.d;
  if (dias < 0) {
    meses -= 1;
    dias += new Date(Date.UTC(q.a, q.m - 1, 0)).getUTCDate(); // dias do mês anterior ao de q
  }
  if (meses < 0) {
    anos -= 1;
    meses += 12;
  }
  return { anos, meses, dias };
}

/** Normaliza {anos, meses, dias} com mês de 30 dias e ano de 12 meses. */
export function normalizar({ anos = 0, meses = 0, dias = 0 }) {
  let total = Math.round(anos * 360 + meses * 30 + dias);
  const sinal = total < 0 ? -1 : 1;
  total = Math.abs(total);
  return {
    anos: sinal * Math.floor(total / 360),
    meses: sinal * Math.floor((total % 360) / 30),
    dias: sinal * (total % 30),
  };
}

/** {anos, meses, dias} → dias no ano comercial (360). */
export const emDias360 = ({ anos = 0, meses = 0, dias = 0 }) => anos * 360 + meses * 30 + dias;
/** {anos, meses, dias} → anos com fração (para pontos). */
export const emAnos = (t) => emDias360(t) / 360;

export function textoTempo({ anos, meses, dias }) {
  const p = (n, s, pl) => `${n} ${n === 1 ? s : pl}`;
  return `${p(anos, 'ano', 'anos')}, ${p(meses, 'mês', 'meses')} e ${p(dias, 'dia', 'dias')}`;
}

/** Idade em anos completos e a diferença exata. */
export function idade(nascimento, em) {
  if (paraDia(em) < paraDia(nascimento)) throw new ErroAdv('Data anterior ao nascimento');
  // idade = diferença meia-aberta (não inclui o dia final)
  const t = diferencaInclusiva(nascimento, somarDias(em, -1));
  return t;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return paraIso(Math.round(Date.UTC(ano, mes - 1, dia) / DIA_MS));
}

/** Competência 'AAAA-MM' de uma data. */
export const competencia = (texto) => iso(texto).slice(0, 7);

/** Lista de competências 'AAAA-MM' tocadas pelo período [inicio, fim]. */
export function competenciasEntre(inicio, fim) {
  const lista = [];
  let { a, m } = partes(inicio);
  const f = partes(fim);
  while (a < f.a || (a === f.a && m <= f.m)) {
    lista.push(`${a}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      a += 1;
    }
  }
  return lista;
}

export function formatarBr(texto) {
  const { a, m, d } = partes(texto);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
}

/**
 * Data de hoje no fuso da máquina (AAAA-MM-DD). Use sempre esta, nunca `toISOString().slice(0, 10)`, que é UTC: depois
 * das 21h em Brasília já daria o dia seguinte (relatório do dia, prazo conferido, cumprido etc. com a data errada).
 */
export const hojeLocal = (agora = Date.now()) => new Date(agora).toLocaleDateString('sv');
