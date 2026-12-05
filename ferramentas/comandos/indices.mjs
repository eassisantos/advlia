// adv indices
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { minimoEm, tetoEm, atoDoTeto } from '../lib/nucleo/tabelas.mjs';
import { ARQ_INPC, lerSerie, atualizarSerie } from '../lib/fontes/apis.mjs';
import { json, brl } from './_comum.mjs';

export default {
  nome: 'indices',
  uso: 'adv indices status | adv indices atualizar | adv indices valor --competencia AAAA-MM',
  faz: 'Baixa (Banco Central, gratuito) ou mostra o INPC (correção dos salários) e a SELIC mensal (atrasados).',
  executar: async ({ pos, op }) => {
    if (pos[0] === 'valor') {
      if (!/^\d{4}-\d{2}$/.test(String(op.competencia || ''))) throw new ErroAdv('Informe --competencia AAAA-MM');
      const c = String(op.competencia);
      const ato = atoDoTeto(c);
      const r = { competencia: c, salario_minimo: minimoEm(c), teto: tetoEm(c), ato_do_teto: ato?.[2] || null, fonte_do_teto: ato?.[3] || null, inpc: lerSerie('inpc').valores?.[c] ?? null, selic: lerSerie('selic').valores?.[c] ?? null };
      return json(op, r, () => `${c}: salário mínimo ${r.salario_minimo != null ? brl(r.salario_minimo) : '—'} · teto ${r.teto != null ? brl(r.teto) : '—'} (${r.ato_do_teto || '—'}, fonte ${r.fonte_do_teto || '—'}) · INPC ${r.inpc ?? '—'}% · SELIC ${r.selic ?? '—'}%`);
    }
    if (pos[0] === 'atualizar') {
      const r = { inpc: await atualizarSerie('inpc'), selic: await atualizarSerie('selic') };
      return json(op, { inpc: r.inpc.ultimo, selic: r.selic.ultimo }, () => `INPC até ${r.inpc.ultimo} e SELIC até ${r.selic.ultimo} salvos em ${ARQ_INPC().replace(/inpc\.json$/, '')}.`);
    }
    const r = { inpc: lerSerie('inpc'), selic: lerSerie('selic') };
    return json(op, { inpc: r.inpc.ultimo, selic: r.selic.ultimo }, () => ['inpc', 'selic'].map((n) => (r[n].ultimo ? `${n.toUpperCase()} até ${r[n].ultimo} (baixado em ${r[n].atualizado_em}).` : `${n.toUpperCase()} não baixado: rode "adv indices atualizar".`)).join('\n'));
  },
};
