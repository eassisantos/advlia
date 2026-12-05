// Salário-maternidade (Lei 8.213, arts. 71 a 73-A; Decreto 3.048, arts. 93 a 103; IN 128, arts. 240 e 357 a 361).
// Conferido em 2026-11-27: sem carência para todas as categorias (STF ADIs 2110/2111; IN 188/2025); internação longa
// (Lei 15.222/2025); concessão em 30 dias (Lei 15.415/2026). Ver referência `salario-maternidade`.
import { ErroAdv } from '../nucleo/erro.mjs';
import { iso, paraDia, somarDias, somarMeses, idade, emAnos, competenciasEntre, hojeLocal } from '../nucleo/datas.mjs';
import { minimoEm } from '../nucleo/tabelas.mjs';
import { qualidadeEm, somarComp } from '../calculo/qualidade.mjs';
import { normalizarPeriodo } from '../calculo/tempo.mjs';

export const FATOS = ['parto', 'natimorto', 'adocao', 'guarda', 'aborto'];
export const CATEGORIAS = ['empregada', 'domestica', 'avulsa', 'contribuinte_individual', 'facultativa', 'segurada_especial', 'desempregada', 'empregada_mei', 'intermitente'];
const DURACAO = { parto: 120, natimorto: 120, adocao: 120, guarda: 120, aborto: 14 };
const PAGA_EMPRESA = new Set(['empregada']);

/**
 * @param {object} vinculos adv/vinculos.json (para qualidade de segurada e salários)
 * @param {{fato, data, categoria, inicio?, alta?, zika?, remuneracao?, der?, nascimentoMae?}} p
 */
export function analisarMaternidade(vinculos, p) {
  if (!FATOS.includes(p.fato)) throw new ErroAdv(`Fato "${p.fato}" desconhecido`, { fatos: FATOS });
  if (!CATEGORIAS.includes(p.categoria)) throw new ErroAdv(`Categoria "${p.categoria}" desconhecida`, { categorias: CATEGORIAS });
  const fato = iso(p.data);
  const minimo = minimoEm(fato.slice(0, 7));
  const avisos = [];
  const passos = [];

  // Início e duração
  let inicio = p.inicio ? iso(p.inicio) : fato;
  if (['parto', 'natimorto'].includes(p.fato) && p.inicio) {
    const ant = paraDia(fato) - paraDia(inicio);
    if (ant < 0 || ant > 28) throw new ErroAdv('Início deve ficar entre 28 dias antes do parto e a data do parto (art. 71)');
  }
  let dias = DURACAO[p.fato];
  passos.push(`${p.fato}: ${dias} dias (${p.fato === 'aborto' ? 'aborto não criminoso, Decreto 3.048, art. 93 §5º' : p.fato === 'adocao' || p.fato === 'guarda' ? 'art. 71-A' : 'art. 71'})`);
  let fim = somarDias(inicio, dias - 1);
  if (p.alta && ['parto', 'natimorto'].includes(p.fato)) {
    const alta = iso(p.alta);
    const internacao = paraDia(alta) - paraDia(fato);
    if (internacao > 14) {
      const antesDoParto = paraDia(fato) - paraDia(inicio);
      const novoFim = somarDias(alta, 120 - antesDoParto);
      passos.push(`internação de ${internacao} dias (> 2 semanas): benefício durante a internação e por 120 dias após a alta, descontados ${antesDoParto} dias antes do parto (art. 71 §3º, Lei 15.222/2025)`);
      if (paraDia(novoFim) > paraDia(fim)) fim = novoFim;
    }
  }
  if (p.zika) { fim = somarDias(fim, 60); passos.push('+60 dias: criança com deficiência permanente por síndrome congênita do Zika (art. 71 §2º, Lei 15.156/2025)'); }
  dias = paraDia(fim) - paraDia(inicio) + 1;

  // Qualidade de segurada
  let qualidade = null;
  if (vinculos?.periodos?.length) {
    qualidade = qualidadeEm(vinculos, { data: fato, cenario: 'pretendido', desempregoRegistrado: Boolean(p.desemprego) });
    passos.push(`qualidade de segurada em ${fato}: ${qualidade.segurado ? 'sim' : 'NÃO'} — ${qualidade.motivo}`);
  } else avisos.push('Sem vinculos.json: qualidade de segurada não conferida.');
  if (p.categoria === 'desempregada') passos.push('desempregada em período de graça: direito mesmo com dispensa sem justa causa; pago pelo INSS (Decreto 3.048, art. 97 parágrafo único)');

  // Carência
  passos.push('carência: não exigida (STF, ADIs 2110/2111; IN 128, arts. 195, VI e 200 §4º, para requerimentos desde 05/04/2024 e pendentes)');
  if (p.categoria === 'segurada_especial') {
    const periodos = (vinculos?.periodos || []).map(normalizarPeriodo).filter((x) => x.tipo === 'segurado_especial' || x.rural === true);
    const meses = new Set(periodos.flatMap((x) => competenciasEntre(x.inicio, x.fim)));
    const ultimos10 = Array.from({ length: 10 }, (_, i) => somarComp(fato.slice(0, 7), -1 - i));
    const nos10 = ultimos10.filter((c) => meses.has(c)).length;
    avisos.push(`Segurada especial: prove a condição na data do fato. Atividade rural nos 10 meses anteriores: ${nos10}/10. A exigência dos 10 meses (art. 39 parágrafo único; Decreto 3.048, art. 93 §2º) depois da ADI 2110 é controvertida — o INSS dispensa a "carência" (Portaria DIRBEN 1.301/2025, art. 464-A); trate como tese.`);
  }

  // Valor
  let valor = null;
  let calculo = '';
  const salarios = (vinculos?.salarios || []).filter((s) => s.competencia < fato.slice(0, 7)).sort((a, b) => a.competencia.localeCompare(b.competencia));
  if (p.categoria === 'segurada_especial') { valor = minimo; calculo = '1 salário mínimo (art. 39 parágrafo único; Decreto, art. 101, II); se contribui, 1/12 da última contribuição anual (art. 73, II)'; }
  else if (['empregada', 'avulsa'].includes(p.categoria)) {
    valor = p.remuneracao ? Number(p.remuneracao) : null;
    calculo = 'remuneração integral (art. 72); salário variável: média dos 6 últimos (IN 128, art. 240, I)';
    if (!valor) avisos.push('Informe --remuneracao (último salário) para estimar.');
  } else if (p.categoria === 'domestica') {
    valor = p.remuneracao ? Number(p.remuneracao) : salarios.at(-1)?.valor ?? null;
    calculo = 'último salário de contribuição (art. 73, I)';
  } else if (p.categoria === 'intermitente') {
    const ult = salarios.slice(-12);
    valor = ult.length ? ult.reduce((a, s) => a + s.valor, 0) / 12 : null;
    calculo = 'média dos 12 últimos meses (Decreto, art. 100-B)';
  } else {
    // CI, facultativa, desempregada, empregada de MEI: 1/12 da soma dos 12 últimos SC em até 15 meses (art. 73, III)
    const limite = somarComp(fato.slice(0, 7), -15);
    const ult = salarios.filter((s) => s.competencia >= limite).slice(-12);
    const soma = ult.reduce((a, s) => a + s.valor, 0);
    valor = Math.max(minimo, soma / 12);
    calculo = `1/12 da soma dos ${ult.length} último(s) salário(s) de contribuição em até 15 meses (art. 73, III), piso de 1 salário mínimo`;
    if (p.categoria === 'empregada_mei') calculo = `empregada de MEI: pago pelo INSS (art. 72 §3º); ${calculo} — conferir se vale a remuneração integral`;
  }
  if (valor != null) valor = Math.round(Math.max(valor, minimo) * 100) / 100;
  const meses = dias / 30;
  const total = valor != null ? Math.round(valor * meses * 100) / 100 : null;

  // Prazo para pedir e prescrição
  const limitePedido = somarMeses(fato, 60);
  let prescricao = `pedir até ${limitePedido} (5 anos do fato gerador, IN 128, art. 357 §5º; prescrição das parcelas, Lei 8.213, art. 103 parágrafo único)`;
  if (p.nascimentoMae && emAnos(idade(p.nascimentoMae, fato)) < 16) {
    prescricao = 'mãe menor de 16 anos no fato: a prescrição não corre contra absolutamente incapaz (art. 103 parágrafo único, ressalva) — conferir';
    avisos.push('Mãe menor de 16 anos: STJ Súmula 657 (indígena) e IN 128, art. 5º-A (trabalho abaixo da idade mínima conta) — teses a conferir.');
  }
  const hoje = hojeLocal();
  if (paraDia(hoje) > paraDia(limitePedido) && !p.nascimentoMae) avisos.push('Mais de 5 anos do fato: parcelas prescritas.');
  let concessao = null;
  if (p.der && !PAGA_EMPRESA.has(p.categoria)) {
    const d30 = somarDias(iso(p.der), 30);
    concessao = `INSS deve decidir até ${d30}; depois, concessão provisória e automática (art. 73-A, Lei 15.415/2026)`;
  }

  return {
    fato: p.fato, data: fato, categoria: p.categoria, inicio, fim, dias,
    quem_paga: PAGA_EMPRESA.has(p.categoria) && !['adocao', 'guarda'].includes(p.fato) ? 'empresa (compensa com o INSS — art. 72 §1º)' : 'INSS',
    qualidade, valor_mensal: valor, calculo, total_estimado: total, prazo_para_pedir: prescricao, concessao,
    passos, avisos,
  };
}
