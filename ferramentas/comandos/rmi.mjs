// adv rmi
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { iso, emAnos, idade as calcIdade } from '../lib/nucleo/datas.mjs';
import { calcularTempo } from '../lib/calculo/tempo.mjs';
import { planejar, coeficienteArt26, pontosArt15 } from '../lib/calculo/regras.mjs';
import { salariosCorrigidos, rmiComDescarte, media80Maiores } from '../lib/calculo/rmi.mjs';
import { tabelasDesatualizadas, atoDoTeto } from '../lib/nucleo/tabelas.mjs';
import { lerInpc } from '../lib/fontes/apis.mjs';
import { pastaCaso, vinculosDo, json } from './_comum.mjs';

export default {
  nome: 'rmi',
  uso: 'adv rmi --caso <pasta> --regra <id da regra> --dib AAAA-MM-DD [--cenario reconhecido|pretendido]',
  faz: 'Estima o salário de benefício e a RMI de uma regra na DIB, com o descarte do art. 26 §6º quando couber.',
  detalhes: 'Regras: art15_pontos, art16_idade_progressiva, art18_idade, art19_permanente, art20_pedagio100, art17_pedagio50, da_tempo, da_idade.',
  executar: ({ op }) => {
    const pasta = pastaCaso(op);
    const v = vinculosDo(pasta);
    if (!op.regra || !op.dib) throw new ErroAdv('Informe --regra e --dib');
    const dib = iso(op.dib);
    const cenario = op.cenario || 'reconhecido';
    const inpc = lerInpc();
    if (!inpc.ultimo) throw new ErroAdv('INPC não baixado: rode "adv indices atualizar"');
    const tempo = calcularTempo(v, { ate: dib, cenario });
    const usados = new Set(tempo.periodos_usados);
    const salarios = (v.salarios || []).filter((s) => !s.vinculo || usados.has(s.vinculo));
    const { lista, avisos } = salariosCorrigidos(salarios, { dib, inpc: inpc.valores });
    if (!lista.length) throw new ErroAdv('Nenhum salário de contribuição desde 07/1994 em vinculos.json');
    if (tabelasDesatualizadas(dib.slice(0, 7))) avisos.push(`Teto e mínimo conhecidos só até ${atoDoTeto(dib.slice(0, 7))?.[0]}: atualize lib/tabelas.mjs`);
    const sexo = v.segurado.sexo;
    const cheio = sexo === 'M' ? 35 : 30;
    const idadeAnos = emAnos(calcIdade(v.segurado.nascimento, dib));
    const ano = Number(dib.slice(0, 4));
    const tempoMeses = Math.floor(tempo.tempo_dias360 / 30);
    const comCoef = (min) => ({ tempoMinimoMeses: Math.ceil(min * 12), coeficiente: (a) => coeficienteArt26(a, sexo) });
    const mapa = {
      art15_pontos: comCoef(Math.max(cheio, pontosArt15(ano, sexo) - idadeAnos)),
      art16_idade_progressiva: comCoef(cheio),
      art18_idade: comCoef(15),
      art19_permanente: comCoef(sexo === 'M' ? 20 : 15),
      art20_pedagio100: { tempoMinimoMeses: tempoMeses, coeficiente: null },
    };
    let r;
    if (mapa[op.regra]) {
      r = rmiComDescarte({ salarios: lista, tempoMeses, carencia: tempo.carencia, dib, ...mapa[op.regra] });
    } else if (op.regra === 'da_tempo' || op.regra === 'da_idade' || op.regra === 'art17_pedagio50') {
      const sb = op.regra === 'art17_pedagio50' ? Math.round((lista.reduce((a, s) => a + s.corrigido, 0) / lista.length) * 100) / 100 : media80Maiores(lista);
      r = { salario_de_beneficio: sb, observacao: op.regra === 'da_idade' ? 'aplique 70% + 1% por grupo de 12 contribuições (ver planejar)' : 'multiplique pelo fator previdenciário (tábua do IBGE vigente na DIB) — não calculado' };
      if (op.regra !== 'art17_pedagio50') avisos.push('Direito adquirido: a correção e o PBC seguem a data em que o direito foi adquirido; confira a DIB usada.');
    } else throw new ErroAdv(`Regra "${op.regra}" sem cálculo de RMI no adv`, { regras: [...Object.keys(mapa), 'da_tempo', 'da_idade', 'art17_pedagio50'] });
    const saida = { regra: op.regra, dib, cenario, salarios_na_media: lista.length, inpc_ate: inpc.ultimo, ...r, avisos };
    json(op, saida, () => {
      const linhas = [`${op.regra}, DIB ${dib}, ${lista.length} salários na média (INPC até ${inpc.ultimo}).`];
      if (r.sem_descarte) {
        const s = r.sem_descarte;
        linhas.push(`Sem descarte: SB R$ ${s.salario_de_beneficio.toFixed(2)} × ${Math.round(s.coeficiente * 100)}% = RMI R$ ${s.rmi.toFixed(2)}${s.limitada.length ? ` (limitada ao ${s.limitada.join(', ')})` : ''}`);
        if (r.com_descarte) {
          const d = r.com_descarte;
          linhas.push(`Com descarte de ${d.descartados} salário(s): SB R$ ${d.salario_de_beneficio.toFixed(2)} × ${Math.round(d.coeficiente * 100)}% = RMI R$ ${d.rmi.toFixed(2)}`);
        } else linhas.push('Descarte não melhora a RMI.');
        linhas.push(`Teto na DIB R$ ${r.teto_dib?.toFixed(2)}; mínimo R$ ${r.minimo_dib?.toFixed(2)}.`);
      } else linhas.push(`Salário de benefício: R$ ${r.salario_de_beneficio.toFixed(2)} — ${r.observacao}`);
      linhas.push(...avisos.map((a) => `- ${a}`), 'Estimativa para planejamento; o valor oficial é o da carta de concessão.');
      return linhas.join('\n');
    });
  },
};
