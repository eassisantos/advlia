// Tempo de contribuição e carência a partir dos períodos de `adv/vinculos.json`.
// Regras de fonte: Lei 8.213/91 (arts. 24, 25, 27, 55, 57), EC 103/2019 (arts. 25 e 195 §14). Ver referência `tempo-e-carencia`.
import { ErroAdv } from '../nucleo/erro.mjs';
import {
  paraDia, paraIso, iso, diferencaInclusiva, normalizar, emDias360, competenciasEntre,
} from '../nucleo/datas.mjs';

/** Data da EC 103/2019: conversão de especial em comum só até a véspera (13/11/2019 inclusive). */
export const DATA_EC103 = '2019-11-13';

/** Fatores de conversão de especial para comum (Decreto 3.048/99, art. 70). Chave: anos exigidos. */
export const FATORES_CONVERSAO = {
  15: { M: 2.33, F: 2.0 },
  20: { M: 1.75, F: 1.5 },
  25: { M: 1.4, F: 1.2 },
};

/** Tipos aceitos e o que contam por padrão (o período pode sobrescrever com conta_tempo / conta_carencia). */
export const TIPOS = {
  empregado: { tempo: true, carencia: true },
  domestico: { tempo: true, carencia: true },
  avulso: { tempo: true, carencia: true },
  contribuinte_individual: { tempo: true, carencia: true },
  facultativo: { tempo: true, carencia: true },
  segurado_especial: { tempo: true, carencia: false },
  beneficio_incapacidade: { tempo: false, carencia: false },
  beneficio_outro: { tempo: false, carencia: false },
  militar: { tempo: true, carencia: true },
  rpps_ctc: { tempo: true, carencia: true },
  outro: { tempo: true, carencia: true },
};

export const SITUACOES = ['reconhecido', 'controverso', 'a_comprovar'];

/** Valida e completa um período. Lança ErroAdv com o id do período. */
export function normalizarPeriodo(p, i = 0) {
  const id = p.id || `p${i + 1}`;
  if (!TIPOS[p.tipo]) throw new ErroAdv(`Período ${id}: tipo "${p.tipo}" desconhecido`, { tipos: Object.keys(TIPOS) });
  if (!p.inicio || !p.fim) throw new ErroAdv(`Período ${id}: falta início ou fim`);
  const inicio = iso(p.inicio);
  const fim = iso(p.fim);
  if (paraDia(fim) < paraDia(inicio)) throw new ErroAdv(`Período ${id}: fim antes do início`);
  const situacao = p.situacao || 'reconhecido';
  if (!SITUACOES.includes(situacao)) throw new ErroAdv(`Período ${id}: situação "${situacao}" inválida`);
  const especial = p.especial == null || p.especial === false ? null : Number(p.especial);
  if (especial !== null && !FATORES_CONVERSAO[especial]) {
    throw new ErroAdv(`Período ${id}: especial deve ser 15, 20 ou 25`);
  }
  const padrao = TIPOS[p.tipo];
  let contaTempo = p.conta_tempo ?? padrao.tempo;
  let contaCarencia = p.conta_carencia ?? padrao.carencia;
  // Benefício por incapacidade intercalado com contribuição conta tempo e carência (STF Tema 1125; art. 55, II).
  if (p.tipo === 'beneficio_incapacidade' && p.intercalado === true) {
    contaTempo = p.conta_tempo ?? true;
    contaCarencia = p.conta_carencia ?? true;
  }
  return {
    ...p, id, inicio, fim, situacao, especial,
    conta_tempo: Boolean(contaTempo), conta_carencia: Boolean(contaCarencia),
  };
}

/** Avisos de conferência por período (não mudam a conta; vão para o analista e o revisor). */
export function avisosDoPeriodo(p) {
  const avisos = [];
  const ind = (p.indicadores || []).map((x) => String(x).toUpperCase());
  if (ind.includes('PEXT')) avisos.push(`${p.id}: PEXT — vínculo com informação extemporânea: exige prova do vínculo`);
  if (ind.some((x) => x.startsWith('PREM'))) avisos.push(`${p.id}: ${ind.filter((x) => x.startsWith('PREM')).join(', ')} — remuneração com pendência (fora do prazo ou bloqueada): provar a remuneração`);
  if (ind.some((x) => /MENOR-MIN|MEN-SM/.test(x))) avisos.push(`${p.id}: recolhimento abaixo do mínimo — após 13/11/2019 não conta sem complementar ou agrupar (CF, art. 195 §14)`);
  if (ind.some((x) => x.startsWith('AEXT'))) avisos.push(`${p.id}: ${ind.filter((x) => x.startsWith('AEXT')).join(', ')} — acerto de extemporaneidade: conferir se deferido`);
  if (ind.some((x) => x.startsWith('PREC-FBR'))) avisos.push(`${p.id}: facultativo de baixa renda não validado (${ind.filter((x) => x.startsWith('PREC-FBR')).join(', ')}) — CadÚnico e renda; complementar para 11% se preciso`);
  if (ind.some((x) => x === 'IREC-LC123' || x === 'IREC-MEI')) avisos.push(`${p.id}: plano simplificado ou MEI (alíquota reduzida) — não conta para aposentadoria por tempo sem complementar a 20%`);
  if (ind.some((x) => x.startsWith('PREC') && !x.startsWith('PREC-FBR') && !/MENOR-MIN/.test(x))) avisos.push(`${p.id}: recolhimento com pendência (${ind.filter((x) => x.startsWith('PREC')).join(', ')}) — conferir no CNIS`);
  if (ind.includes('IEAN')) avisos.push(`${p.id}: IEAN — empregador informou exposição a agente nocivo: indício de tempo especial, pedir PPP`);
  if (ind.includes('ISE-CVU')) avisos.push(`${p.id}: ISE-CVU — segurado especial concomitante com vínculo urbano: conferir descaracterização`);
  if (ind.includes('PADM-EMPR')) avisos.push(`${p.id}: PADM-EMPR — data de admissão divergente: conferir com a CTPS`);
  if (ind.includes('SEM-DATA-FIM')) avisos.push(`${p.id}: vínculo sem data de saída no CNIS — confirmar na CTPS`);
  if (p.tipo === 'beneficio_incapacidade' && p.intercalado !== true) {
    avisos.push(`${p.id}: benefício por incapacidade não marcado como intercalado — não contou; se houver contribuição antes e depois, marque intercalado: true`);
  }
  if (p.tipo === 'segurado_especial') {
    avisos.push(`${p.id}: rural como segurado especial — conta tempo sem carência para benefício urbano (art. 55 §2); após 10/1991 só com contribuição. Confira conta_tempo.`);
  }
  if (p.tipo === 'contribuinte_individual' && p.conta_carencia !== false) {
    avisos.push(`${p.id}: contribuinte individual — recolhimentos em atraso anteriores ao primeiro em dia não contam carência (art. 27, II)`);
  }
  if (p.especial && paraDia(p.fim) > paraDia(DATA_EC103)) {
    avisos.push(`${p.id}: especial após 13/11/2019 conta como especial, mas não pode ser convertido em comum (EC 103, art. 25 §2)`);
  }
  if (p.situacao !== 'reconhecido') avisos.push(`${p.id}: ${p.situacao} — entra só no cenário pretendido`);
  return avisos;
}

/**
 * Divide a linha do tempo em segmentos elementares e escolhe, para cada um, o melhor enquadramento entre os
 * períodos que o cobrem (concomitância conta uma vez; especial vence comum; especial 15 > 20 > 25).
 */
function segmentos(periodos) {
  const limites = new Set();
  for (const p of periodos) {
    limites.add(paraDia(p.inicio));
    limites.add(paraDia(p.fim) + 1);
  }
  const corte = paraDia(DATA_EC103) + 1; // corte na EC: conversão muda
  limites.add(corte);
  const pontos = [...limites].sort((a, b) => a - b);
  const lista = [];
  for (let i = 0; i < pontos.length - 1; i++) {
    const ini = pontos[i];
    const fim = pontos[i + 1] - 1;
    const cobrem = periodos.filter((p) => paraDia(p.inicio) <= ini && paraDia(p.fim) >= fim);
    if (!cobrem.length) continue;
    const especiais = cobrem.filter((p) => p.especial).map((p) => p.especial);
    const especial = especiais.length ? Math.min(...especiais) : null;
    lista.push({ inicio: ini, fim, especial, ids: cobrem.map((p) => p.id) });
  }
  // junta segmentos contíguos com o mesmo enquadramento e do mesmo lado da EC
  const juntos = [];
  for (const s of lista) {
    const u = juntos[juntos.length - 1];
    const mesmoLado = u && (u.fim < corte) === (s.inicio < corte);
    if (u && u.fim + 1 === s.inicio && u.especial === s.especial && mesmoLado) {
      u.fim = s.fim;
      u.ids = [...new Set([...u.ids, ...s.ids])];
    } else juntos.push({ ...s });
  }
  return juntos;
}

/**
 * Calcula tempo e carência até a data de referência (DER).
 * @param {{segurado:{sexo:'M'|'F'}, periodos:object[]}} vinculos
 * @param {{ate:string, cenario?:'reconhecido'|'pretendido'}} opcoes
 */
export function calcularTempo(vinculos, { ate, cenario = 'reconhecido' }) {
  const sexo = vinculos?.segurado?.sexo;
  if (sexo !== 'M' && sexo !== 'F') throw new ErroAdv('segurado.sexo deve ser "M" ou "F"');
  const limite = paraDia(ate);
  const todos = (vinculos.periodos || []).map(normalizarPeriodo);
  const usados = todos
    .filter((p) => cenario === 'pretendido' || p.situacao === 'reconhecido')
    .filter((p) => paraDia(p.inicio) <= limite)
    .map((p) => (paraDia(p.fim) > limite ? { ...p, fim: paraIso(limite) } : p));

  const paraTempo = usados.filter((p) => p.conta_tempo);
  const segs = segmentos(paraTempo);
  const corte = paraDia(DATA_EC103);
  let comum360 = 0; // tempo de contribuição com conversão até a EC
  let simples360 = 0; // tempo sem conversão
  const especial360 = { 15: 0, 20: 0, 25: 0 }; // tempo especial efetivo (sem conversão)
  for (const s of segs) {
    const t = emDias360(diferencaInclusiva(paraIso(s.inicio), paraIso(s.fim)));
    simples360 += t;
    if (s.especial) {
      especial360[s.especial] += t;
      const converte = s.fim <= corte;
      comum360 += converte ? t * FATORES_CONVERSAO[s.especial][sexo] : t;
    } else comum360 += t;
  }

  const meses = new Set();
  for (const p of usados.filter((x) => x.conta_carencia)) {
    for (const c of competenciasEntre(p.inicio, p.fim)) meses.add(c);
  }

  const avisos = todos.flatMap(avisosDoPeriodo);
  return {
    ate: paraIso(limite),
    cenario,
    sexo,
    tempo: normalizar({ dias: Math.floor(comum360) }),
    tempo_dias360: Math.floor(comum360),
    tempo_sem_conversao: normalizar({ dias: simples360 }),
    especial: Object.fromEntries(Object.entries(especial360).map(([k, v]) => [k, normalizar({ dias: v })])),
    especial_dias360: especial360,
    carencia: meses.size,
    competencias_carencia: [...meses].sort(),
    periodos_usados: usados.map((p) => p.id),
    periodos_fora: todos.filter((p) => !usados.some((u) => u.id === p.id)).map((p) => p.id),
    segmentos: segs.map((s) => ({ inicio: paraIso(s.inicio), fim: paraIso(s.fim), especial: s.especial, periodos: s.ids })),
    avisos,
  };
}
