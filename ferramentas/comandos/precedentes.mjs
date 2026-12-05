// adv precedentes — temas repetitivos do STJ (dados abertos, o Temas.csv mais recente): candidatos para a pesquisa.
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { temasStj, buscarTemas } from '../lib/fontes/abertos.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'precedentes',
  uso: 'adv precedentes [--busca "termos"] [--tema 642] [--previdenciario] [--limite 10] [--atualizar] [--json]',
  faz: 'Temas repetitivos do STJ (dados abertos): busca por termos ou número, com situação, tese e link oficial. Só candidatos: confira no link.',
  detalhes: 'Baixa o Temas.csv mais recente do portal de dados abertos do STJ (cache de 24 h; --atualizar força). O Pesquisador abre o link oficial e marca "conferido em" na pesquisa: sem isso, a peça não usa.',
  executar: async ({ op }) => {
    if (!op.busca && !op.tema && !op.previdenciario) throw new ErroAdv('Use --busca "termos", --tema <n> ou --previdenciario');
    const { temas, atualizado_em } = await temasStj({ atualizar: Boolean(op.atualizar) });
    const r = buscarTemas(temas, { tema: op.tema, termo: op.busca || '', previdenciario: Boolean(op.previdenciario), limite: Number(op.limite || 10) });
    return json(op, { atualizado_em, total: temas.length, resultados: r }, () => (r.length ? [
      `${r.length} tema(s) do STJ (dados abertos de ${atualizado_em.split('-').reverse().join('/')}; candidatos, confira no link):`,
      ...r.map((t) => `- Tema ${t.tema}/STJ — ${t.situacao}${t.julgado_em ? `, julgado em ${t.julgado_em.split('-').reverse().join('/')}` : ''}\n  ${(t.tese || t.questao).replace(/\s+/g, ' ').slice(0, 300)}\n  ${t.link}`),
    ].join('\n') : 'Nenhum tema encontrado.'));
  },
};
