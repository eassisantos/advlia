// adv tempo
import { calcularTempo } from '../lib/calculo/tempo.mjs';
import { pastaCaso, vinculosDo, json, t } from './_comum.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';

export default {
  nome: 'tempo',
  uso: 'adv tempo --caso <pasta> [--ate AAAA-MM-DD] [--cenario reconhecido|pretendido]',
  faz: 'Tempo de contribuição (com conversão do especial até 13/11/2019), tempo especial e carência.',
  executar: ({ op }) => {
    const v = vinculosDo(pastaCaso(op));
    const ate = op.ate || v.der || hojeLocal();
    const r = calcularTempo(v, { ate, cenario: op.cenario || 'reconhecido' });
    json(op, r, () => [
      `Até ${r.ate} (cenário ${r.cenario}):`,
      `- tempo de contribuição: ${t(r.tempo)} (sem conversão: ${t(r.tempo_sem_conversao)})`,
      ...Object.entries(r.especial).filter(([, x]) => x.anos || x.meses || x.dias).map(([k, x]) => `- especial de ${k} anos: ${t(x)}`),
      `- carência: ${r.carencia} contribuições`,
      `- períodos usados: ${r.periodos_usados.join(', ') || 'nenhum'}${r.periodos_fora.length ? `; fora: ${r.periodos_fora.join(', ')}` : ''}`,
      ...(r.avisos.length ? ['Avisos:', ...r.avisos.map((a) => `- ${a}`)] : []),
    ].join('\n'));
  },
};
