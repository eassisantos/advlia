// Salário de benefício e renda mensal inicial (RMI) estimados — EC 103, art. 26.
// Estimativa para planejamento: o valor oficial sai da carta de concessão. Ver referência `calculo-da-rmi`.
import { ErroAdv } from '../nucleo/erro.mjs';
import { tetoEm, minimoEm } from '../nucleo/tabelas.mjs';
import { DATA_EC103 } from './tempo.mjs';

const COMPETENCIA_INICIAL = '1994-07'; // Lei 9.876/99, art. 3º; EC 103, art. 26
const RE_COMP = /^\d{4}-(0[1-9]|1[0-2])$/;

const proximaCompetencia = (c) => {
  let [a, m] = c.split('-').map(Number);
  m += 1;
  if (m > 12) { m = 1; a += 1; }
  return `${a}-${String(m).padStart(2, '0')}`;
};

/**
 * Fator de atualização de cada competência até o mês anterior ao início do benefício, pelo INPC (Lei 8.213, art. 29-B).
 * Convenção: o salário da competência C é multiplicado pela variação do INPC dos meses seguintes a C até o mês anterior
 * à DIB. Confira contra a portaria mensal de fatores do MPS antes de usar em peça (ver referência).
 * @param {Record<string, number>} inpc variação mensal em % por competência 'AAAA-MM'
 */
export function fatoresDeAtualizacao(competencias, dib, inpc) {
  const mesDib = dib.slice(0, 7);
  const fatores = {};
  const faltam = new Set();
  for (const c of competencias) {
    let f = 1;
    for (let m = proximaCompetencia(c); m < mesDib; m = proximaCompetencia(m)) {
      if (inpc[m] == null) { faltam.add(m); continue; }
      f *= 1 + inpc[m] / 100;
    }
    fatores[c] = f;
  }
  return { fatores, faltam: [...faltam].sort() };
}

/**
 * Média dos salários de contribuição corrigidos desde 07/1994, com teto da competência e, após a EC 103,
 * sem os salários abaixo do mínimo (art. 195 §14 da CF).
 * @param {{competencia:string, valor:number}[]} salarios
 */
export function salariosCorrigidos(salarios, { dib, inpc }) {
  const avisos = [];
  const porComp = new Map();
  for (const s of salarios || []) {
    if (!RE_COMP.test(s.competencia)) throw new ErroAdv(`Competência inválida: "${s.competencia}" (use AAAA-MM)`);
    if (!(s.valor > 0)) continue;
    if (s.competencia < COMPETENCIA_INICIAL || s.competencia >= dib.slice(0, 7)) continue;
    porComp.set(s.competencia, (porComp.get(s.competencia) || 0) + Number(s.valor)); // concomitantes somam (Lei 13.846/19)
  }
  const lista = [];
  const comps = [...porComp.keys()].sort();
  const { fatores, faltam } = fatoresDeAtualizacao(comps, dib, inpc);
  if (faltam.length) avisos.push(`INPC ausente em ${faltam.length} competência(s) (${faltam.slice(0, 3).join(', ')}…): rode "adv indices atualizar"`);
  const ecComp = DATA_EC103.slice(0, 7);
  for (const c of comps) {
    let v = porComp.get(c);
    const teto = tetoEm(c);
    const minimo = minimoEm(c);
    if (teto != null && v > teto) { v = teto; }
    if (minimo != null && c > ecComp && v < minimo) {
      avisos.push(`${c}: salário ${v.toFixed(2)} abaixo do mínimo após a EC 103 — fora da média (complementar ou agrupar)`);
      continue;
    }
    lista.push({ competencia: c, valor: v, fator: fatores[c], corrigido: v * fatores[c] });
  }
  return { lista, avisos };
}

const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * RMI por regra de coeficiente (art. 26), com o descarte opcional dos menores salários (art. 26 §6º): cada salário
 * descartado sai também do tempo e da carência, por isso o descarte só vale enquanto o requisito continua cumprido.
 * @param {object} p
 * @param {{corrigido:number}[]} p.salarios corrigidos
 * @param {number} p.tempoMeses tempo de contribuição em meses na DIB
 * @param {number} p.carencia contribuições para carência
 * @param {number} p.tempoMinimoMeses requisito de tempo da regra
 * @param {(tempoAnos:number)=>number|null} p.coeficiente função do coeficiente; null = 100%
 * @param {string} p.dib
 */
export function rmiComDescarte({ salarios, tempoMeses, carencia, tempoMinimoMeses, coeficiente, dib, carenciaMinima = 180 }) {
  const ordenados = [...salarios].sort((a, b) => a.corrigido - b.corrigido);
  const teto = tetoEm(dib.slice(0, 7));
  const minimo = minimoEm(dib.slice(0, 7));
  const resultado = (k) => {
    const usados = ordenados.slice(k).map((s) => s.corrigido);
    const sb = media(usados);
    const tAnos = (tempoMeses - k) / 12;
    const coef = coeficiente ? coeficiente(tAnos) : 1;
    let rmi = sb * coef;
    const limitada = [];
    if (teto != null && rmi > teto) { rmi = teto; limitada.push('teto'); }
    if (minimo != null && rmi < minimo) { rmi = minimo; limitada.push('mínimo'); }
    return { descartados: k, salario_de_beneficio: round2(sb), coeficiente: coef, rmi: round2(rmi), limitada, tempo_restante_meses: tempoMeses - k };
  };
  const sem = resultado(0);
  let melhor = sem;
  const max = Math.min(ordenados.length - 1, tempoMeses - tempoMinimoMeses, carencia - carenciaMinima);
  for (let k = 1; k <= max; k++) {
    const r = resultado(k);
    if (r.rmi > melhor.rmi + 0.004) melhor = r;
  }
  return { sem_descarte: sem, com_descarte: melhor.descartados ? { ...melhor, descartadas: ordenados.slice(0, melhor.descartados).map((s) => s.competencia) } : null, teto_dib: teto, minimo_dib: minimo };
}

const round2 = (n) => Math.round(n * 100) / 100;

/** Média dos 80% maiores salários (regra anterior à EC 103, art. 29 I/II da Lei 8.213 na redação da Lei 9.876). */
export function media80Maiores(salarios) {
  const ord = [...salarios].map((s) => s.corrigido).sort((a, b) => b - a);
  const n = Math.max(1, Math.floor(ord.length * 0.8));
  return round2(media(ord.slice(0, n)));
}
