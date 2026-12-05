// Aposentadoria rural por idade (CF, art. 201 §7º, II; Lei 8.213, arts. 39, I, 48 §§1º e 2º, 142) e híbrida
// (art. 48 §3º com as idades da EC 103; STJ Tema 1007; IN 128, art. 257). Conferido em 2026-11-27. Ver referência `rural`.
import { ErroAdv } from '../nucleo/erro.mjs';
import { iso, paraDia, somarAnos, competenciasEntre, hojeLocal } from '../nucleo/datas.mjs';
import { normalizarPeriodo, calcularTempo, DATA_EC103 } from '../calculo/tempo.mjs';
import { idadeArt18 } from '../calculo/regras.mjs';
import { coberturaRural } from './provas.mjs';
import { difComp } from '../calculo/qualidade.mjs';

export const IDADE_RURAL = { M: 60, F: 55 };
/** Tabela de transição do art. 142 (inscritos até 24/07/1991): meses exigidos pelo ano em que se completou a idade. */
export const TABELA_ART142 = {
  1991: 60, 1992: 60, 1993: 66, 1994: 72, 1995: 78, 1996: 90, 1997: 96, 1998: 102, 1999: 108, 2000: 114, 2001: 120,
  2002: 126, 2003: 132, 2004: 138, 2005: 144, 2006: 150, 2007: 156, 2008: 162, 2009: 168, 2010: 174,
};
export const CARENCIA = 180;
/** Maior interrupção aceita dentro do "período imediatamente anterior" pelo `adv` (descontinuidade): configurável. */
export const LACUNA_MAXIMA_MESES = 36;

const ehRural = (p) => p.tipo === 'segurado_especial' || p.rural === true;
const comp = (t) => iso(t).slice(0, 7);

function mesesRurais(periodos) {
  const s = new Set();
  for (const p of periodos.filter(ehRural)) for (const c of competenciasEntre(p.inicio, p.fim)) s.add(c);
  return [...s].sort();
}

/** Conta, de `ref` para trás, os meses rurais até a carência, tolerando interrupções de até `lacunaMax` meses. */
export function janelaImediatamenteAnterior(meses, ref, exigidos, lacunaMax = LACUNA_MAXIMA_MESES) {
  const ate = meses.filter((c) => c <= comp(ref)).reverse();
  let contados = 0;
  let anterior = null;
  let maiorLacuna = 0;
  let inicio = null;
  let quebra = null;
  for (const c of ate) {
    if (anterior) {
      const lacuna = difComp(c, anterior) - 1;
      if (lacuna > lacunaMax) { quebra = `interrupção de ${lacuna} meses antes de ${anterior}`; break; }
      maiorLacuna = Math.max(maiorLacuna, lacuna);
    }
    contados++;
    inicio = c;
    anterior = c;
    if (contados >= exigidos) break;
  }
  const ultimoRural = ate[0] || null;
  const distancia = ultimoRural ? difComp(ultimoRural, comp(ref)) : null;
  return {
    referencia: iso(ref), exigidos, contados, cumpre: contados >= exigidos, inicio_janela: inicio, maior_lacuna_meses: maiorLacuna,
    quebra, ultimo_mes_rural: ultimoRural,
    em_atividade_ou_graca: distancia !== null && distancia <= 12,
  };
}

/**
 * @param {object} vinculos adv/vinculos.json
 * @param {object} [provas] adv/provas-rurais.json { documentos: [...] }
 */
export function analisarRural(vinculos, { der, provas = null, cenario = 'pretendido', lacunaMax = LACUNA_MAXIMA_MESES } = {}) {
  const sexo = vinculos?.segurado?.sexo;
  const nasc = vinculos?.segurado?.nascimento;
  if (!['M', 'F'].includes(sexo) || !nasc) throw new ErroAdv('vinculos.json precisa de segurado.sexo e segurado.nascimento');
  const ref = iso(der || vinculos.der || hojeLocal());
  const todos = (vinculos.periodos || []).map(normalizarPeriodo);
  const periodos = todos.filter((p) => cenario === 'pretendido' || p.situacao === 'reconhecido').filter((p) => paraDia(p.inicio) <= paraDia(ref))
    .map((p) => (paraDia(p.fim) > paraDia(ref) ? { ...p, fim: ref } : p));
  const rurais = periodos.filter(ehRural);
  const meses = mesesRurais(periodos);
  const avisos = [];
  if (!rurais.length) avisos.push('Nenhum período rural (tipo segurado_especial ou rural: true) no cenário.');

  // --- Rural por idade
  const dataIdade = somarAnos(nasc, IDADE_RURAL[sexo]);
  const anoIdade = Number(dataIdade.slice(0, 4));
  const inscritoAte1991 = todos.some((p) => paraDia(p.inicio) <= paraDia('1991-07-24'));
  const exigidosIdade = inscritoAte1991 && TABELA_ART142[anoIdade] ? TABELA_ART142[anoIdade] : CARENCIA;
  const naDer = janelaImediatamenteAnterior(meses, ref, CARENCIA, lacunaMax);
  const noImplemento = paraDia(dataIdade) <= paraDia(ref) ? janelaImediatamenteAnterior(meses, dataIdade, exigidosIdade, lacunaMax) : null;
  const temIdade = paraDia(ref) >= paraDia(dataIdade);
  const okDer = temIdade && naDer.cumpre && naDer.em_atividade_ou_graca;
  const okImplemento = noImplemento && noImplemento.cumpre && noImplemento.em_atividade_ou_graca;
  const faltamRural = [];
  if (!temIdade) faltamRural.push(`idade: ${IDADE_RURAL[sexo]} anos em ${dataIdade}`);
  if (!naDer.cumpre && !okImplemento) faltamRural.push(`atividade rural no período imediatamente anterior: ${naDer.contados} de ${CARENCIA} meses${naDer.quebra ? ` (${naDer.quebra})` : ''}`);
  if (!naDer.em_atividade_ou_graca && !okImplemento) faltamRural.push(`sem atividade rural na DER (último mês rural: ${naDer.ultimo_mes_rural || '—'}) — STJ Tema 642: precisa estar no campo ao completar a idade, salvo direito adquirido`);
  const rural = {
    regra: 'rural_idade', nome: 'Aposentadoria por idade rural (CF, art. 201 §7º, II; Lei 8.213, art. 48 §§1º e 2º)',
    exigido: `${IDADE_RURAL[sexo]} anos e ${CARENCIA} meses de atividade rural no período imediatamente anterior à DER ou ao implemento da idade (TNU, Súmula 54)${exigidosIdade !== CARENCIA ? `; tabela do art. 142: ${exigidosIdade} meses no implemento em ${anoIdade}` : ''}`,
    cumpre: Boolean(okDer || okImplemento),
    pela: okDer ? 'DER' : okImplemento ? `implemento da idade (${dataIdade}) — direito adquirido` : null,
    na_der: naDer, no_implemento: noImplemento, faltam: okDer || okImplemento ? [] : faltamRural,
    valor: '1 salário mínimo para o segurado especial sem contribuição (art. 39, I)',
  };
  if (!rural.cumpre && temIdade && naDer.contados < CARENCIA && naDer.em_atividade_ou_graca) {
    rural.previsao = `se continuar no campo, completa ${CARENCIA} meses em cerca de ${CARENCIA - naDer.contados} meses`;
  }

  // --- Híbrida (rural sem contribuição + urbano), idades da EC 103
  const primeiro = todos.length ? Math.min(...todos.map((p) => paraDia(p.inicio))) : paraDia(ref);
  const antesEc = primeiro <= paraDia(DATA_EC103);
  const anoRef = Number(ref.slice(0, 4));
  const idadeHibrida = antesEc ? idadeArt18(anoRef, sexo) : sexo === 'M' ? 65 : 62;
  const tempoMinimo = antesEc ? 15 : sexo === 'M' ? 20 : 15;
  const urbanos = calcularTempo({ ...vinculos, periodos: periodos.filter((p) => !ehRural(p)) }, { ate: ref, cenario: 'pretendido' });
  const mesesTodos = new Set([...meses, ...urbanos.competencias_carencia]);
  const carenciaHibrida = mesesTodos.size;
  const tempoTotal = calcularTempo({ ...vinculos, periodos: periodos.map((p) => (ehRural(p) ? { ...p, conta_tempo: true } : p)) }, { ate: ref, cenario: 'pretendido' });
  const dataIdadeHibrida = somarAnos(nasc, idadeHibrida);
  const faltamH = [];
  if (paraDia(ref) < paraDia(dataIdadeHibrida)) faltamH.push(`idade: ${idadeHibrida} anos em ${dataIdadeHibrida}`);
  if (carenciaHibrida < CARENCIA) faltamH.push(`carência (rural + urbana): ${carenciaHibrida} de ${CARENCIA}`);
  if (tempoTotal.tempo_dias360 / 360 < tempoMinimo) faltamH.push(`tempo de contribuição: ${tempoMinimo} anos`);
  const hibrida = {
    regra: 'hibrida', nome: 'Aposentadoria por idade híbrida (Lei 8.213, art. 48 §3º; EC 103, arts. 18/19; STJ Tema 1007)',
    exigido: `${idadeHibrida} anos, ${tempoMinimo} anos de tempo e ${CARENCIA} meses somando rural (mesmo remoto e sem contribuição) e urbano`,
    cumpre: !faltamH.length, faltam: faltamH, carencia_somada: carenciaHibrida, meses_rurais: meses.length, meses_urbanos: urbanos.carencia,
    tempo_total: tempoTotal.tempo,
    observacao: 'Não importa a última atividade nem a qualidade de segurado (IN 128, art. 257 §1º, DER desde 10/07/2025). Valor: média dos salários, com o rural pelo salário mínimo (art. 48 §4º) — calcule com adv rmi.',
  };

  // --- Prova material da janela usada
  let prova = null;
  if (provas?.documentos) {
    const janela = rural.pela?.startsWith('implemento') ? noImplemento : naDer;
    if (janela?.inicio_janela) prova = coberturaRural({ inicio: `${janela.inicio_janela}-01`, fim: janela.referencia }, provas.documentos);
  } else avisos.push('Sem adv/provas-rurais.json: não dá para medir a prova material por ano.');
  for (const p of rurais) if (p.situacao !== 'reconhecido') avisos.push(`${p.id}: período rural ${p.situacao} — depende de prova (autodeclaração ratificada antes de 2023; cadastro do segurado especial depois — art. 38-B)`);

  return {
    referencia: ref, cenario, sexo, nascimento: nasc, meses_rurais_total: meses.length, inscrito_ate_1991: inscritoAte1991,
    regras: [rural, hibrida], prova_material: prova, avisos,
    lacuna_maxima_considerada: lacunaMax,
  };
}
