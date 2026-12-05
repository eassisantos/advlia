// adv planejar
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { planejar } from '../lib/calculo/regras.mjs';
import { lerJson, gravarJson } from '../lib/escritorio/caso.mjs';
import { pastaCaso, vinculosDo, json, t } from './_comum.mjs';
import { CARIMBO } from '../lib/nucleo/versao.mjs';

export default {
  nome: 'planejar',
  uso: 'adv planejar --caso <pasta> [--der AAAA-MM-DD] [--cenario reconhecido|pretendido] [--sem-projecao] [--horizonte 20] [--gravar]',
  faz: 'Avalia todas as regras de aposentadoria (direito adquirido e EC 103) e acha a data provável de cada uma.',
  detalhes: '--gravar salva o resultado em adv/calculo.json (chave = cenário).',
  executar: ({ op }) => {
    const pasta = pastaCaso(op);
    const v = vinculosDo(pasta);
    const r = planejar(v, { der: op.der, cenario: op.cenario || 'reconhecido', projetar: !op['sem-projecao'], horizonteAnos: Number(op.horizonte || 20) });
    if (op.gravar) {
      const arq = join(pasta, 'adv', 'calculo.json');
      const atual = existsSync(arq) ? lerJson(arq) : {};
      gravarJson(arq, { ...atual, gerado_por: CARIMBO, [r.cenario]: r });
    }
    json(op, r, () => [
      `Referência ${r.referencia}, cenário ${r.cenario}, ${r.projecao}.`,
      `Em 13/11/2019: ${t(r.na_ec.tempo)}, ${r.na_ec.pontos} pontos, carência ${r.na_ec.carencia}.`,
      `Na referência: ${t(r.na_referencia.tempo)}, idade ${t(r.na_referencia.idade)}, ${r.na_referencia.pontos} pontos, carência ${r.na_referencia.carencia}.`,
      '',
      ...r.regras.map((x) => `${x.cumpre ? '✔' : x.inaplicavel ? '–' : '✘'} ${x.nome}\n    exige: ${x.exigido}\n    ${x.cumpre ? x.quando : x.quando ? `data provável: ${x.quando}` : `falta: ${x.faltam.join('; ')}`}${x.coeficiente != null ? `\n    coeficiente: ${Math.round(x.coeficiente * 100)}%` : ''}`),
      '',
      `Fora do escopo do cálculo: ${r.fora_do_escopo.join(', ')}.`,
      ...(r.avisos.length ? ['Avisos:', ...r.avisos.map((a) => `- ${a}`)] : []),
      op.gravar ? `Gravado em ${join(pasta, 'adv', 'calculo.json')}` : '',
    ].join('\n'));
  },
};
