// Qualidade de segurado e período de graça — Lei 8.213/91, art. 15; perda pelo §4º (dia seguinte ao fim do prazo de
// recolhimento da contribuição do mês seguinte ao fim do período de graça, isto é, dia 16 do 2º mês seguinte).
// Ver referência `qualidade-de-segurado`.
import { paraDia, iso } from '../nucleo/datas.mjs';
import { normalizarPeriodo } from './tempo.mjs';

const comp = (texto) => iso(texto).slice(0, 7);
const somarComp = (c, n) => {
  const [a, m] = c.split('-').map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
const difComp = (a, b) => {
  const [y1, m1] = a.split('-').map(Number);
  const [y2, m2] = b.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
};

/** Data da perda da qualidade para um fim de período de graça na competência `fimGraca` (dia 16 do 2º mês seguinte). */
export function dataDaPerda(fimGraca) {
  const c = somarComp(fimGraca, 2);
  return `${c}-16`;
}

/**
 * Competências com contribuição ou atividade que mantém a filiação (todo período que conta tempo, inclusive o rural
 * de segurado especial e o benefício por incapacidade — art. 15, I: quem está em gozo de benefício mantém a qualidade).
 */
function competenciasDeFiliacao(periodos) {
  const meses = new Map(); // comp → tipo
  for (const p of periodos) {
    let c = comp(p.inicio);
    const f = comp(p.fim);
    while (c <= f) {
      if (!meses.has(c) || p.tipo !== 'facultativo') meses.set(c, p.tipo);
      c = somarComp(c, 1);
    }
  }
  return meses;
}

/**
 * Situação de segurado numa data.
 * @param {{periodos:object[]}} vinculos
 * @param {{data:string, cenario?:string, desempregoRegistrado?:boolean}} opcoes
 */
export function qualidadeEm(vinculos, { data, cenario = 'reconhecido', desempregoRegistrado = false }) {
  const alvo = comp(data);
  const todos = (vinculos.periodos || []).map(normalizarPeriodo);
  const fora = todos.filter((p) => cenario !== 'pretendido' && p.situacao !== 'reconhecido' && paraDia(p.inicio) <= paraDia(data));
  const avisoFora = fora.length ? [`${fora.length} período(s) ${fora.map((p) => `${p.id} (${p.situacao}${p.tipo === 'segurado_especial' ? ', rural' : ''})`).join(', ')} fora do cenário reconhecido: com eles, rode --cenario pretendido`] : [];
  const periodos = todos
    .filter((p) => cenario === 'pretendido' || p.situacao === 'reconhecido')
    .filter((p) => paraDia(p.inicio) <= paraDia(data));
  if (!periodos.length) return { data: iso(data), segurado: false, motivo: 'nenhum período até a data no cenário', passos: [], avisos: avisoFora };
  const meses = competenciasDeFiliacao(periodos.map((p) => (paraDia(p.fim) > paraDia(data) ? { ...p, fim: iso(data) } : p)));
  const lista = [...meses.keys()].sort();

  // Sequência mais longa de contribuições sem perda da qualidade (para o acréscimo de 12 meses do §1º).
  let maiorSemPerda = 0;
  let atual = 0;
  let anterior = null;
  for (const c of lista) {
    if (anterior) {
      const lacuna = difComp(anterior, c) - 1; // meses sem contribuição entre as duas
      const limite = (meses.get(anterior) === 'facultativo' ? 6 : 12) + (maiorSemPerda > 120 ? 12 : 0);
      if (lacuna > limite) atual = 0; // perdeu: a competência seguinte ao fim da graça não foi recolhida a tempo
    }
    atual += 1;
    maiorSemPerda = Math.max(maiorSemPerda, atual);
    anterior = c;
  }

  const ultima = lista.filter((c) => c <= alvo).at(-1);
  const passos = [];
  if (ultima === alvo) {
    return { data: iso(data), segurado: true, motivo: `há contribuição ou atividade na competência ${alvo}`, ultima_competencia: ultima, passos, avisos: avisoFora };
  }
  const tipoUltima = meses.get(ultima);
  let graca = tipoUltima === 'facultativo' ? 6 : 12;
  passos.push(`última competência com filiação: ${ultima} (${tipoUltima}); período de graça base: ${graca} meses (art. 15, ${tipoUltima === 'facultativo' ? 'VI' : 'II'})`);
  if (tipoUltima !== 'facultativo' && maiorSemPerda > 120) {
    graca += 12;
    passos.push(`+12 meses: mais de 120 contribuições sem perda da qualidade (${maiorSemPerda}) — art. 15 §1º`);
  }
  if (tipoUltima !== 'facultativo' && desempregoRegistrado) {
    graca += 12;
    passos.push('+12 meses: desemprego comprovado — art. 15 §2º (prova: registro no órgão próprio ou outros meios aceitos pela jurisprudência)');
  }
  const fimGraca = somarComp(ultima, graca);
  const perda = dataDaPerda(fimGraca);
  passos.push(`período de graça até a competência ${fimGraca}; perda da qualidade em ${perda} (art. 15 §4º)`);
  const segurado = paraDia(data) < paraDia(perda);
  return {
    data: iso(data), segurado, ultima_competencia: ultima, graca_meses: graca, fim_graca: fimGraca, perda,
    maior_sequencia_sem_perda: maiorSemPerda,
    motivo: segurado ? `em período de graça até ${perda}` : `perdeu a qualidade em ${perda}`,
    passos,
    avisos: [
      ...avisoFora,
      'Confira se houve recolhimento em atraso que não deveria contar para manter a qualidade.',
      ...(tipoUltima === 'segurado_especial' ? ['Segurado especial: a qualidade depende da atividade rural; a graça conta da cessação da atividade.'] : []),
    ],
  };
}

export { somarComp, difComp };
