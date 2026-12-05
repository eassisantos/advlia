// Regras de aposentadoria do RGPS (urbana, sem professor e sem PcD) antes e depois da EC 103/2019.
// Tabelas e textos com fonte em `referencias/regras-de-aposentadoria.md`. Mudou aqui, mude lá e o teste.
import { ErroAdv } from '../nucleo/erro.mjs';
import { paraDia, paraIso, iso, partes, idade as calcIdade, emDias360, emAnos, normalizar, somarDias, somarAnos, hojeLocal } from '../nucleo/datas.mjs';
import { calcularTempo, DATA_EC103 } from './tempo.mjs';

export const CARENCIA_APOSENTADORIA = 180; // Lei 8.213, art. 25, II

/** Pontos exigidos pelo art. 15 da EC 103 (idade + tempo), por ano civil. */
export function pontosArt15(ano, sexo) {
  if (ano <= 2019) return sexo === 'M' ? 96 : 86;
  const base = sexo === 'M' ? 96 : 86;
  const teto = sexo === 'M' ? 105 : 100;
  return Math.min(teto, base + (ano - 2019));
}

/** Idade mínima do art. 16 da EC 103, por ano civil (+6 meses por ano a partir de 2020). */
export function idadeArt16(ano, sexo) {
  const base = sexo === 'M' ? 61 : 56;
  const teto = sexo === 'M' ? 65 : 62;
  if (ano <= 2019) return base;
  return Math.min(teto, base + 0.5 * (ano - 2019));
}

/** Idade da mulher no art. 18 da EC 103 (60 anos em 2019, +6 meses por ano até 62); homem 65. */
export function idadeArt18(ano, sexo) {
  if (sexo === 'M') return 65;
  if (ano <= 2019) return 60;
  return Math.min(62, 60 + 0.5 * (ano - 2019));
}

const TEMPO_CHEIO = { M: 35, F: 30 };
const TEMPO_MINIMO_IDADE = 15; // art. 18, II
const TEMPO_PERMANENTE = { M: 20, F: 15 }; // art. 19
const IDADE_PERMANENTE = { M: 65, F: 62 };
const PONTOS_ESPECIAL = { 15: 66, 20: 76, 25: 86 }; // art. 21
const IDADE_ESPECIAL_PERMANENTE = { 15: 55, 20: 58, 25: 60 }; // art. 19 §1º, I

/** Coeficiente do art. 26: 60% + 2% por ano inteiro acima de 20 anos (homem) ou 15 (mulher e especial de 15). */
export function coeficienteArt26(tempoAnos, sexo, { especial = null } = {}) {
  const limiar = especial === 15 || (sexo === 'F' && !especial) ? 15 : 20;
  const extra = Math.max(0, Math.floor(tempoAnos) - limiar);
  return Math.round((0.6 + 0.02 * extra) * 100) / 100; // sem limite de 100%: o limite é o teto (art. 26 §2º)
}

function situacaoEm(vinculos, data, cenario, projecao) {
  const v = projecao ? { ...vinculos, periodos: [...vinculos.periodos, projecao(data)].filter(Boolean) } : vinculos;
  const t = calcularTempo(v, { ate: data, cenario });
  const id = calcIdade(vinculos.segurado.nascimento, data);
  const idadeAnos = emAnos(id);
  const tempoAnos = t.tempo_dias360 / 360;
  // idade exigida se confere pelo calendário (aniversário), não pelo ano comercial
  const temIdade = (anos) => paraDia(data) >= paraDia(somarAnos(vinculos.segurado.nascimento, anos));
  return { data, t, idade: id, idadeAnos, tempoAnos, pontos: idadeAnos + tempoAnos, temIdade };
}

const fmt = (n) => Math.round(n * 100) / 100;

/** Último dia do mês de uma data. */
function fimDoMes(texto) {
  const { a, m } = partes(texto);
  return paraIso(Math.round(Date.UTC(a, m, 0) / 86_400_000));
}

/** Avalia cada regra numa situação. Devolve [{regra, cumpre, faltam[], coeficiente, base}] */
function avaliar(s, sexo, ec, filiadoAntesDaEc) {
  const ano = partes(s.data).a;
  const car = s.t.carencia >= CARENCIA_APOSENTADORIA;
  const faltaCar = car ? [] : [`carência: ${CARENCIA_APOSENTADORIA - s.t.carencia} contribuições`];
  const r = [];
  const cheio = TEMPO_CHEIO[sexo];
  const falta = (nome, atual, exigido, un = 'anos') => (atual >= exigido ? [] : [`${nome}: ${fmt(exigido - atual)} ${un}`]);
  const faltaIdade = (exigida) => (s.temIdade(exigida) ? [] : [`idade: ${fmt(Math.max(0.01, exigida - s.idadeAnos))} anos`]);

  if (filiadoAntesDaEc) {
    // art. 15 — pontos
    const p15 = pontosArt15(ano, sexo);
    const f15 = [...falta('tempo', s.tempoAnos, cheio), ...falta('pontos', s.pontos, p15, 'pontos'), ...faltaCar];
    r.push({ regra: 'art15_pontos', nome: 'Transição por pontos (EC 103, art. 15)', cumpre: !f15.length, faltam: f15,
      exigido: `${cheio} anos de contribuição e ${p15} pontos em ${ano}`, coeficiente: coeficienteArt26(s.tempoAnos, sexo), calculo: 'média de 100% dos salários × coeficiente do art. 26' });

    // art. 16 — idade mínima progressiva
    const i16 = idadeArt16(ano, sexo);
    const f16 = [...falta('tempo', s.tempoAnos, cheio), ...faltaIdade(i16), ...faltaCar];
    r.push({ regra: 'art16_idade_progressiva', nome: 'Transição por idade mínima progressiva (EC 103, art. 16)', cumpre: !f16.length, faltam: f16,
      exigido: `${cheio} anos de contribuição e ${i16} anos de idade em ${ano}`, coeficiente: coeficienteArt26(s.tempoAnos, sexo), calculo: 'média de 100% × coeficiente do art. 26' });

    // art. 17 — pedágio de 50% (só quem estava a até 2 anos do tempo cheio na EC)
    const faltavaEc = Math.max(0, cheio - ec.tempoAnos);
    if (ec.tempoAnos > cheio - 2 && ec.tempoAnos < cheio) { // "mais de 28/33 anos" na data da EC
      const exig = cheio + faltavaEc * 1.5;
      const f17 = [...falta('tempo com pedágio', s.tempoAnos, exig), ...faltaCar];
      r.push({ regra: 'art17_pedagio50', nome: 'Transição com pedágio de 50% (EC 103, art. 17)', cumpre: !f17.length, faltam: f17,
        exigido: `${fmt(exig)} anos de contribuição (faltavam ${fmt(faltavaEc)} na EC)`, coeficiente: null, calculo: 'média de 100% × fator previdenciário (informe a expectativa de sobrevida)' });
    } else {
      r.push({ regra: 'art17_pedagio50', nome: 'Transição com pedágio de 50% (EC 103, art. 17)', cumpre: false, inaplicavel: true,
        faltam: [ec.tempoAnos >= cheio ? 'já tinha o tempo cheio na EC (direito adquirido)' : `na EC tinha ${fmt(ec.tempoAnos)} anos; exige mais de ${cheio - 2}`], exigido: `mais de ${cheio - 2} anos de contribuição em 13/11/2019`, coeficiente: null });
    }

    // art. 18 — idade
    const i18 = idadeArt18(ano, sexo);
    const f18 = [...faltaIdade(i18), ...falta('tempo', s.tempoAnos, TEMPO_MINIMO_IDADE), ...faltaCar];
    r.push({ regra: 'art18_idade', nome: 'Transição da aposentadoria por idade (EC 103, art. 18)', cumpre: !f18.length, faltam: f18,
      exigido: `${i18} anos de idade e ${TEMPO_MINIMO_IDADE} anos de contribuição`, coeficiente: coeficienteArt26(s.tempoAnos, sexo), calculo: 'média de 100% × coeficiente do art. 26' });

    // art. 20 — pedágio de 100%
    const i20 = sexo === 'M' ? 60 : 57;
    const exig20 = cheio + Math.max(0, cheio - ec.tempoAnos);
    const f20 = [...faltaIdade(i20), ...falta('tempo com pedágio', s.tempoAnos, exig20), ...faltaCar];
    r.push({ regra: 'art20_pedagio100', nome: 'Transição com pedágio de 100% (EC 103, art. 20)', cumpre: !f20.length, faltam: f20,
      exigido: `${i20} anos de idade e ${fmt(exig20)} anos de contribuição`, coeficiente: 1, calculo: 'média de 100% × 100%' });
  } else {
    const f19 = [...faltaIdade(IDADE_PERMANENTE[sexo]), ...falta('tempo', s.tempoAnos, TEMPO_PERMANENTE[sexo]), ...faltaCar];
    r.push({ regra: 'art19_permanente', nome: 'Regra permanente (EC 103, art. 19)', cumpre: !f19.length, faltam: f19,
      exigido: `${IDADE_PERMANENTE[sexo]} anos de idade e ${TEMPO_PERMANENTE[sexo]} anos de contribuição`, coeficiente: coeficienteArt26(s.tempoAnos, sexo), calculo: 'média de 100% × coeficiente do art. 26' });
  }

  // Especial: transição por pontos (art. 21) ou permanente (art. 19 §1º, I)
  for (const anos of [15, 20, 25]) {
    const efetivo = s.t.especial_dias360[anos] / 360;
    if (efetivo <= 0) continue;
    if (filiadoAntesDaEc) {
      const pts = PONTOS_ESPECIAL[anos];
      const f = [...falta(`tempo especial de ${anos}`, efetivo, anos), ...falta('pontos', s.pontos, pts, 'pontos'), ...faltaCar];
      r.push({ regra: `art21_especial${anos}`, nome: `Especial de ${anos} anos — transição por pontos (EC 103, art. 21)`, cumpre: !f.length, faltam: f,
        exigido: `${anos} anos de atividade especial e ${pts} pontos`, coeficiente: coeficienteArt26(efetivo, sexo, { especial: anos }), calculo: 'média de 100% × coeficiente do art. 26 §5º' });
    } else {
      const ida = IDADE_ESPECIAL_PERMANENTE[anos];
      const f = [...falta(`tempo especial de ${anos}`, efetivo, anos), ...faltaIdade(ida), ...faltaCar];
      r.push({ regra: `art19_especial${anos}`, nome: `Especial de ${anos} anos — regra permanente (EC 103, art. 19 §1º)`, cumpre: !f.length, faltam: f,
        exigido: `${anos} anos de atividade especial e ${ida} anos de idade`, coeficiente: coeficienteArt26(efetivo, sexo, { especial: anos }) });
    }
  }
  return r;
}

/** Direito adquirido até 13/11/2019 (regras anteriores à EC 103). */
function direitoAdquirido(ec, sexo, filiadoAntesDaEc) {
  if (!filiadoAntesDaEc) return [];
  const r = [];
  const cheio = TEMPO_CHEIO[sexo];
  const car = ec.t.carencia >= CARENCIA_APOSENTADORIA;
  const pts = sexo === 'M' ? 96 : 86; // Lei 8.213, art. 29-C (pontos vigentes de 31/12/2018 a 30/12/2020)
  const ftempo = [];
  if (ec.tempoAnos < cheio) ftempo.push(`tempo em 13/11/2019: faltavam ${fmt(cheio - ec.tempoAnos)} anos`);
  if (!car) ftempo.push(`carência em 13/11/2019: ${ec.t.carencia} de ${CARENCIA_APOSENTADORIA}`);
  r.push({ regra: 'da_tempo', nome: 'Direito adquirido — tempo de contribuição (regra anterior à EC 103)', cumpre: !ftempo.length, faltam: ftempo,
    exigido: `${cheio} anos de contribuição e ${CARENCIA_APOSENTADORIA} contribuições até 13/11/2019`,
    sem_fator: ec.pontos >= pts, pontos_na_ec: fmt(ec.pontos),
    calculo: ec.pontos >= pts ? `média dos 80% maiores salários desde 07/1994, sem fator previdenciário (${fmt(ec.pontos)} ≥ ${pts} pontos, art. 29-C)` : 'média dos 80% maiores × fator previdenciário', coeficiente: 1 });
  const fidade = [];
  const idadeDa = sexo === 'M' ? 65 : 60;
  if (!ec.temIdade(idadeDa)) fidade.push(`idade em 13/11/2019: faltavam ${fmt(idadeDa - ec.idadeAnos)} anos`);
  if (!car) fidade.push(`carência em 13/11/2019: ${ec.t.carencia} de ${CARENCIA_APOSENTADORIA}`);
  r.push({ regra: 'da_idade', nome: 'Direito adquirido — idade (regra anterior à EC 103)', cumpre: !fidade.length, faltam: fidade,
    exigido: `${idadeDa} anos de idade e ${CARENCIA_APOSENTADORIA} contribuições até 13/11/2019`,
    coeficiente: Math.min(1, 0.7 + 0.01 * Math.floor(ec.t.carencia / 12)), calculo: 'média dos 80% maiores × (70% + 1% por grupo de 12 contribuições); fator só se favorável' });
  for (const anos of [15, 20, 25]) {
    const efetivo = ec.t.especial_dias360[anos] / 360;
    if (efetivo <= 0) continue;
    const f = efetivo >= anos ? [] : [`tempo especial de ${anos} em 13/11/2019: faltavam ${fmt(anos - efetivo)} anos`];
    r.push({ regra: `da_especial${anos}`, nome: `Direito adquirido — especial de ${anos} anos`, cumpre: !f.length, faltam: f,
      exigido: `${anos} anos de atividade especial até 13/11/2019`, coeficiente: 1, calculo: 'média dos 80% maiores × 100%, sem fator' });
  }
  return r;
}

/**
 * Planejamento: avalia todas as regras na data de referência e acha a primeira data em que cada uma se cumpre,
 * supondo contribuição contínua a partir da data de referência (quando `projetar`).
 */
export function planejar(vinculos, { der, cenario = 'reconhecido', projetar = true, horizonteAnos = 20 } = {}) {
  const sexo = vinculos?.segurado?.sexo;
  if (!vinculos?.segurado?.nascimento) throw new ErroAdv('segurado.nascimento é obrigatório');
  const ref = iso(der || vinculos.der || hojeLocal());
  const periodos = vinculos.periodos || [];
  if (!periodos.length) throw new ErroAdv('Nenhum período em vinculos.json');
  const primeiro = Math.min(...periodos.map((p) => paraDia(p.inicio)));
  const filiadoAntesDaEc = primeiro <= paraDia(DATA_EC103);

  // projeção: contribuição contínua a partir do dia seguinte à data de referência (ou ao fim do último período, se posterior)
  const fimUltimo = Math.max(...periodos.map((p) => paraDia(p.fim)));
  const inicioProj = Math.max(paraDia(ref), fimUltimo) + 1;
  const projecao = projetar
    ? (data) => (paraDia(data) >= inicioProj ? { id: 'projecao', tipo: 'contribuinte_individual', inicio: paraIso(inicioProj), fim: data, situacao: 'reconhecido', projecao: true } : null)
    : null;

  const ec = situacaoEm(vinculos, DATA_EC103, cenario, null);
  const naDer = situacaoEm(vinculos, ref, cenario, null);
  const regrasDer = avaliar(naDer, sexo, ec, filiadoAntesDaEc);
  const da = direitoAdquirido(ec, sexo, filiadoAntesDaEc);

  const previsao = {};
  if (projetar) {
    // Amostragem pelo último dia de cada mês e refinamento dia a dia no mês em que a regra passa a ser cumprida.
    // Não perde janelas: as exigências só sobem em 1º de janeiro, e toda janela que termina aí contém o 31/12 anterior.
    const pendentes = new Set(regrasDer.filter((r) => !r.cumpre && !r.inaplicavel).map((r) => r.regra));
    const fim = paraDia(ref) + Math.round(horizonteAnos * 365.25);
    const avaliarDia = (d) => {
      const s = situacaoEm(vinculos, paraIso(d), cenario, projecao);
      return { s, regras: avaliar(s, sexo, ec, filiadoAntesDaEc) };
    };
    let anterior = paraDia(ref);
    for (let d = paraDia(fimDoMes(paraIso(anterior + 1))); anterior < fim && pendentes.size; d = paraDia(fimDoMes(paraIso(d + 1)))) {
      const amostra = avaliarDia(Math.min(d, fim));
      const novas = amostra.regras.filter((r) => pendentes.has(r.regra) && r.cumpre).map((r) => r.regra);
      if (novas.length) {
        const faltam = new Set(novas);
        for (let x = anterior + 1; x <= Math.min(d, fim) && faltam.size; x++) {
          const { s, regras } = avaliarDia(x);
          for (const r of regras) {
            if (faltam.has(r.regra) && r.cumpre) {
              previsao[r.regra] = { data: paraIso(x), idade: normalizar({ dias: emDias360(s.idade) }), tempo: s.t.tempo, coeficiente: r.coeficiente };
              faltam.delete(r.regra);
              pendentes.delete(r.regra);
            }
          }
        }
      }
      anterior = Math.min(d, fim);
    }
  }

  const regras = [...da.map((r) => ({ ...r, quando: r.cumpre ? 'direito adquirido em 13/11/2019' : null })),
    ...regrasDer.map((r) => ({ ...r, quando: r.cumpre ? `já cumpre em ${ref}` : previsao[r.regra] ? previsao[r.regra].data : null, previsao: previsao[r.regra] || null }))];

  return {
    referencia: ref,
    cenario,
    projecao: projetar ? `contribuição contínua a partir de ${paraIso(inicioProj)}` : 'sem projeção',
    sexo,
    filiado_antes_da_ec: filiadoAntesDaEc,
    na_ec: { tempo: ec.t.tempo, idade: normalizar({ dias: emDias360(ec.idade) }), pontos: fmt(ec.pontos), carencia: ec.t.carencia },
    na_referencia: { tempo: naDer.t.tempo, idade: normalizar({ dias: emDias360(naDer.idade) }), pontos: fmt(naDer.pontos), carencia: naDer.t.carencia, especial: naDer.t.especial },
    regras,
    avisos: [
      ...naDer.t.avisos,
      ...(periodos.some((p) => p.tipo === 'segurado_especial') ? ['Há período rural de segurado especial: a projeção supõe contribuição como contribuinte individual. Para aposentadoria rural ou híbrida, use adv rural.'] : []),
    ],
    fora_do_escopo: ['professor', 'pessoa com deficiência (LC 142/2013)', 'rural por idade (art. 48 §1º)', 'servidor (RPPS)', 'fator previdenciário (precisa da tábua do IBGE)'],
  };
}

export { somarDias };
