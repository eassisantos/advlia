// adv verificar
import { verificarCaso } from '../lib/escritorio/caso.mjs';
import { pastaCaso, json } from './_comum.mjs';

export default {
  nome: 'verificar',
  uso: 'adv verificar --caso <pasta>',
  faz: 'Confere o caso: arquivos das etapas, JSON, citações conferidas, peças, veredito e prazos. Sai com código 1 se houver erro.',
  executar: ({ op }) => {
    const r = verificarCaso(pastaCaso(op));
    json(op, r, () => [
      `${r.resumo.id}: etapa ${r.resumo.etapa}, veredito ${r.resumo.veredito || '—'}`,
      ...r.erros.map((e) => `ERRO  ${e}`),
      ...r.avisos.map((a) => `AVISO ${a}`),
      r.erros.length ? `${r.erros.length} erro(s).` : 'Sem erros.',
    ].join('\n'));
    if (r.erros.length) process.exitCode = 1;
  },
};
