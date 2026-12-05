// adv qualidade
import { join } from 'node:path';
import { gravarResultado } from '../lib/escritorio/caso.mjs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { qualidadeEm } from '../lib/calculo/qualidade.mjs';
import { pastaCaso, vinculosDo, json } from './_comum.mjs';

export default {
  nome: 'qualidade',
  uso: 'adv qualidade --caso <pasta> --data AAAA-MM-DD [--desemprego] [--cenario reconhecido|pretendido] [--gravar]',
  faz: 'Qualidade de segurado numa data: última contribuição, período de graça (com os acréscimos) e data da perda (Lei 8.213, art. 15).',
  executar: ({ op }) => {
    const v = vinculosDo(pastaCaso(op));
    if (!op.data) throw new ErroAdv('Informe --data (data do fato: parto, início da incapacidade, óbito, requerimento)');
    const r = qualidadeEm(v, { data: op.data, cenario: op.cenario || 'reconhecido', desempregoRegistrado: Boolean(op.desemprego) });
    if (op.gravar) gravarResultado(join(pastaCaso(op), 'adv', 'qualidade.json'), r);
    json(op, r, () => [`Em ${r.data}: ${r.segurado ? 'TEM' : 'NÃO TEM'} qualidade de segurado — ${r.motivo}.`, ...r.passos.map((x) => `- ${x}`), ...(r.avisos || []).map((x) => `! ${x}`)].join('\n'));
  },
};
