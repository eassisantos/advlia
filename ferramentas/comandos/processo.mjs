// adv processo
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { datajudProcesso } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'processo',
  uso: 'adv processo <número CNJ> [--tribunal trf1] [--movimentos 30]',
  faz: 'Consulta capa e movimentos de um processo no DataJud (CNJ), gratuito.',
  executar: async ({ pos, op }) => {
    if (!pos[0]) throw new ErroAdv('Informe o número do processo');
    const r = await datajudProcesso(pos[0], { tribunal: op.tribunal, maxMovimentos: Number(op.movimentos || 30) });
    json(op, r, () => {
      if (!r.encontrado) return `${r.numero}: não encontrado no DataJud (${r.tribunal}). Processos recentes ou sigilosos podem não aparecer.`;
      return r.instancias.map((i) => [`${r.numero} — ${i.grau} — ${i.classe} — ${i.orgao}`, `Assuntos: ${i.assuntos.join('; ')}`, `Base atualizada em ${i.atualizado_na_base}; ${i.total_movimentos} movimentos. Últimos:`, ...i.movimentos.slice(0, 10).map((m) => `  ${m.data}  ${m.nome}${m.complementos.length ? ` (${m.complementos.join(', ')})` : ''}`)].join('\n')).join('\n\n') + `\n${r.aviso}`;
    });
  },
};
