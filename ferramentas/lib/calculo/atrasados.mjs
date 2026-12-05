// Atrasados (parcelas vencidas + 13º), correção estimada, honorários contratuais, RPV × precatório e valor da causa.
// ESTIMATIVA para viabilidade e contrato. O cálculo de liquidação segue o Manual de Cálculos da Justiça Federal (CJF).
// Ver referência `financeiro`.
import { ErroAdv } from '../nucleo/erro.mjs';
import { iso, partes, paraDia, somarMeses } from '../nucleo/datas.mjs';
import { minimoEm, tetoEm, ANO_TABELAS } from '../nucleo/tabelas.mjs';

/** Início da SELIC única (EC 113/2021, art. 3º: a partir de 09/12/2021); competências desde 12/2021. */
export const INICIO_SELIC = '2021-12';
/** Limite da RPV e do JEF: 60 salários mínimos (Lei 10.259/01, arts. 3º e 17 §1º). */
export const LIMITE_SALARIOS_MINIMOS = 60;

const comp = (t) => iso(t).slice(0, 7);
const prox = (c) => { let [a, m] = c.split('-').map(Number); m++; if (m > 12) { m = 1; a++; } return `${a}-${String(m).padStart(2, '0')}`; };
const diasNoMes = (c) => { const [a, m] = c.split('-').map(Number); return new Date(Date.UTC(a, m, 0)).getUTCDate(); };
const r2 = (n) => Math.round(n * 100) / 100;

/**
 * Renda mensal de cada competência entre a DIB e `ate`, com reajuste anual: benefício de valor mínimo acompanha o salário
 * mínimo; acima dele, reajuste em janeiro pelo INPC acumulado desde a DIB (1º ano) ou do ano anterior. Limitada ao teto.
 */
export function rendasMensais({ rmi, dib, ate, inpc }) {
  const lista = [];
  const minimoDib = minimoEm(comp(dib));
  const piso = Math.abs(rmi - minimoDib) < 0.01;
  let renda = rmi;
  let acumulado = 1; // INPC desde o último reajuste
  const avisos = [];
  for (let c = comp(dib); c <= comp(ate); c = prox(c)) {
    if (c !== comp(dib) && c.endsWith('-01')) {
      if (piso) renda = minimoEm(c);
      else {
        renda = Math.min(renda * acumulado, tetoEm(c) ?? Infinity);
        if (minimoEm(c) && renda < minimoEm(c)) renda = minimoEm(c);
      }
      acumulado = 1;
    }
    lista.push({ competencia: c, renda: r2(renda) });
    if (!piso) {
      const v = inpc[c];
      if (v == null) { if (c < comp(ate)) avisos.push(`INPC ausente em ${c}`); } else acumulado *= 1 + v / 100;
    }
  }
  return { lista, piso, avisos: [...new Set(avisos)].slice(0, 3) };
}

/**
 * Atrasados de DIB até `ate` (exclusive o mês de `ate`, que se paga administrativamente).
 * Correção: INPC até 11/2021 (Tema 905/STJ — conferir) e SELIC simples acumulada a partir de 12/2021 (EC 113/2021),
 * sem juros de mora anteriores à citação (estimativa conservadora).
 */
export function calcularAtrasados({ rmi, dib, ate, inpc, selic, honorariosPercentual = 0, ajuizamento = null, marcoPrescricao = null }) {
  if (!(rmi > 0)) throw new ErroAdv('Informe a RMI (valor do benefício na DIB)');
  const di = iso(dib);
  const at = iso(ate);
  if (paraDia(at) <= paraDia(di)) throw new ErroAdv('A data final precisa ser depois da DIB');
  const { lista: rendas, piso, avisos } = rendasMensais({ rmi, dib: di, ate: at, inpc });
  const ultimaComp = comp(at);
  const parcelas = [];
  for (const { competencia, renda } of rendas) {
    if (competencia >= ultimaComp) break;
    let valor = renda;
    if (competencia === comp(di)) valor = renda * ((diasNoMes(competencia) - partes(di).d + 1) / diasNoMes(competencia)); // 1º mês proporcional
    parcelas.push({ competencia, tipo: 'mensal', valor: r2(valor) });
    if (competencia.endsWith('-12')) {
      const mesesNoAno = rendas.filter((x) => x.competencia.slice(0, 4) === competencia.slice(0, 4)).length;
      parcelas.push({ competencia, tipo: '13º', valor: r2((renda * Math.min(12, mesesNoAno)) / 12) });
    }
  }
  // 13º proporcional do ano em curso até o mês anterior a `ate`
  const anoAte = ultimaComp.slice(0, 4);
  const mesesAnoAte = parcelas.filter((p) => p.tipo === 'mensal' && p.competencia.startsWith(anoAte)).length;
  if (mesesAnoAte && !ultimaComp.endsWith('-01')) {
    const ultimaMensal = parcelas.filter((p) => p.tipo === 'mensal').at(-1).competencia;
    const ultimaRenda = rendas.find((x) => x.competencia === ultimaMensal)?.renda ?? rmi;
    parcelas.push({ competencia: `${anoAte}-13`, tipo: '13º proporcional', valor: r2((ultimaRenda * mesesAnoAte) / 12) });
  }

  // Prescrição quinquenal (Lei 8.213, art. 103 parágrafo único): saem as parcelas vencidas mais de 5 anos antes do marco
  // (ajuizamento, ou o requerimento administrativo — o processo no INSS suspende a prescrição, Decreto 20.910/32, art. 4º).
  const marco = marcoPrescricao || ajuizamento;
  const prescritas = [];
  if (marco) {
    const corte = comp(somarMeses(iso(marco), -60));
    for (let i = parcelas.length - 1; i >= 0; i--) {
      const base = parcelas[i].competencia.endsWith('-13') ? `${parcelas[i].competencia.slice(0, 4)}-12` : parcelas[i].competencia;
      if (base < corte) prescritas.unshift(...parcelas.splice(i, 1));
    }
  }

  // Fator de correção de cada parcela até o mês anterior a `ate`
  const fator = (c) => {
    const base = c.endsWith('-13') ? `${c.slice(0, 4)}-12` : c;
    let f = 1;
    let selicSoma = 0;
    for (let m = prox(base); m < ultimaComp; m = prox(m)) {
      if (m < INICIO_SELIC) { if (inpc[m] != null) f *= 1 + inpc[m] / 100; } else if (selic[m] != null) selicSoma += selic[m];
    }
    return f * (1 + selicSoma / 100);
  };
  let principal = 0;
  let corrigido = 0;
  for (const p of parcelas) {
    p.fator = Math.round(fator(p.competencia) * 1e6) / 1e6;
    p.corrigido = r2(p.valor * p.fator);
    principal += p.valor;
    corrigido += p.corrigido;
  }
  principal = r2(principal);
  corrigido = r2(corrigido);
  const minimoAte = minimoEm(ultimaComp);
  const limite = minimoAte * LIMITE_SALARIOS_MINIMOS;
  const honorarios = r2((corrigido * honorariosPercentual) / 100);
  const rendaAtual = rendas.at(-1)?.renda ?? rmi;

  let valorDaCausa = null;
  if (ajuizamento) {
    const aj = comp(ajuizamento);
    const vencidas = r2(parcelas.filter((p) => p.competencia.slice(0, 7) < aj || (p.competencia.endsWith('-13') && `${p.competencia.slice(0, 4)}-12` < aj)).reduce((a, p) => a + p.corrigido, 0));
    const vincendas = r2(rendaAtual * 12);
    const limiteJef = minimoEm(aj) * LIMITE_SALARIOS_MINIMOS;
    valorDaCausa = { vencidas, vincendas_12: vincendas, total: r2(vencidas + vincendas), limite_jef: r2(limiteJef), cabe_no_jef: vencidas + vincendas <= limiteJef, fonte: 'CPC, art. 292 §§1º e 2º; Lei 10.259/01, art. 3º' };
  }

  return {
    dib: di, ate: at, rmi, piso_salario_minimo: piso, renda_atual: rendaAtual,
    parcelas: parcelas.length, principal, corrigido,
    prescricao: marco ? { marco: iso(marco), parcelas_prescritas: prescritas.length, valor_prescrito: r2(prescritas.reduce((a, p) => a + p.valor, 0)), desde: prescritas.length ? prescritas[0].competencia : null } : null,
    honorarios_percentual: honorariosPercentual, honorarios,
    liquido_cliente: r2(corrigido - honorarios),
    requisicao: corrigido <= limite ? 'RPV' : 'precatório (ou renúncia ao excedente para receber por RPV)',
    limite_rpv: r2(limite),
    valor_da_causa: valorDaCausa,
    detalhe: parcelas,
    avisos: [
      ...avisos,
      ...(honorariosPercentual ? [] : ['Honorários em 0%: informe --honorarios ou registre o contrato (adv caso contrato --honorarios_percentual).']),
      ...(Number(ultimaComp.slice(0, 4)) > ANO_TABELAS ? [`Tabelas de salário mínimo e teto conhecidas só até ${ANO_TABELAS}: parcelas depois disso ficaram sem reajuste.`] : []),
      'Estimativa: INPC até 11/2021 e SELIC simples desde 12/2021 (EC 113/2021), sem juros anteriores à citação. Liquidação pelo Manual de Cálculos do CJF.',
      marco ? `Prescrição aplicada: parcelas vencidas antes de ${comp(somarMeses(iso(marco), -60))} ficaram de fora (marco ${iso(marco)}). Se houve requerimento administrativo pendente, use --marco-prescricao com a data dele.` : 'Prescrição não aplicada: informe --ajuizamento ou --marco-prescricao (parcelas de mais de 5 anos antes do marco não são devidas).',
    ],
  };
}
