// adv revisao preconferir — a parte mecânica da revisão, antes do Revisor: verificar, peça × cálculo, links da pesquisa,
// prazos e etapas puladas, por critério da rubrica. Com --gravar, adv/pre-revisao.md (o Revisor lê primeiro).
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { preconferir, preconferenciaEmMarkdown } from '../lib/escritorio/preconferencia.mjs';
import { pastaCaso, json } from './_comum.mjs';

export default {
  nome: 'revisao',
  uso: 'adv revisao preconferir --caso <pasta> [--sem-rede] [--gravar] [--json]',
  faz: 'Pré-conferência da revisão: adv verificar, peça anterior ao último cálculo, links da pesquisa abertos, prazos e etapas puladas, por critério da rubrica.',
  detalhes: 'Erro é bloqueante; aviso o Revisor confere. --gravar salva adv/pre-revisao.md. --sem-rede não abre os links. Não substitui a revisão: o Revisor refaz as contas e confere fatos por amostra.',
  executar: async ({ pos, op }) => {
    if (pos[0] !== 'preconferir') throw new ErroAdv('Use: adv revisao preconferir --caso <pasta>');
    const pasta = pastaCaso(op);
    const r = await preconferir(pasta, { hoje: op.data || hojeLocal(), rede: !op['sem-rede'] });
    const md = preconferenciaEmMarkdown(r);
    if (op.gravar) writeFileSync(join(pasta, 'adv', 'pre-revisao.md'), md);
    return json(op, r, () => `${md}${op.gravar ? '\n(gravado em adv/pre-revisao.md)' : ''}`);
  },
};
