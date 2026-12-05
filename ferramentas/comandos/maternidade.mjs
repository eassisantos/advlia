// adv maternidade
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { gravarResultado } from '../lib/escritorio/caso.mjs';
import { analisarMaternidade, FATOS, CATEGORIAS } from '../lib/beneficios/maternidade.mjs';
import { pastaCaso, vinculosDo, json, brl } from './_comum.mjs';

export default {
  nome: 'maternidade',
  uso: 'adv maternidade --caso <pasta> --fato <fato> --data AAAA-MM-DD --categoria <categoria> [--inicio AAAA-MM-DD] [--alta AAAA-MM-DD] [--zika] [--remuneracao <valor>] [--der AAAA-MM-DD] [--nascimento-mae AAAA-MM-DD] [--desemprego] [--gravar]',
  faz: 'Salário-maternidade: período (120 dias, internação longa, Zika, aborto), qualidade de segurada, valor por categoria, quem paga, prazo para pedir e prazo de concessão de 30 dias.',
  detalhes: `Fatos: ${FATOS.join(', ')}. Categorias: ${CATEGORIAS.join(', ')}.`,
  executar: ({ op }) => {
    const pasta = op.caso ? pastaCaso(op) : null;
    const v = pasta && existsSync(join(pasta, 'adv', 'vinculos.json')) ? vinculosDo(pasta) : null;
    const r = analisarMaternidade(v, { fato: op.fato, data: op.data, categoria: op.categoria, inicio: op.inicio, alta: op.alta, zika: Boolean(op.zika), remuneracao: op.remuneracao, der: op.der, nascimentoMae: op['nascimento-mae'], desemprego: Boolean(op.desemprego) });
    if (op.gravar && pasta) gravarResultado(join(pasta, 'adv', 'maternidade.json'), r);
    json(op, r, () => [
      `${r.fato} em ${r.data} (${r.categoria}): de ${r.inicio} a ${r.fim} (${r.dias} dias). Paga: ${r.quem_paga}.`,
      `Valor mensal: ${r.valor_mensal != null ? brl(r.valor_mensal) : '—'} — ${r.calculo}.${r.total_estimado != null ? ` Total estimado: ${brl(r.total_estimado)}.` : ''}`,
      `Prazo: ${r.prazo_para_pedir}.`, ...(r.concessao ? [r.concessao] : []),
      ...r.passos.map((x) => `- ${x}`), ...r.avisos.map((a) => `! ${a}`),
    ].join('\n'));
  },
};
