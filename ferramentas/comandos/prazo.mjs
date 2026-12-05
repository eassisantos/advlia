// adv prazo
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { contarPrazo, criarCalendario, PRAZOS_COMUNS } from '../lib/escritorio/prazos.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'prazo',
  uso: 'adv prazo --tipos | adv prazo (--intimacao AAAA-MM-DD | --disponibilizacao AAAA-MM-DD) (--dias N | --tipo <prazo comum>) [--contagem uteis|corridos] [--justica federal|estadual|administrativo] [--dobro]',
  faz: 'Conta um prazo processual ou administrativo e mostra os dias não úteis no caminho.',
  detalhes: `Prazos comuns (--tipo): ${Object.entries(PRAZOS_COMUNS).map(([k, x]) => `${k} (${x.dias} ${x.contagem}, ${x.fonte})`).join('; ')}`,
  executar: ({ op }) => {
    if (op.tipos) return json(op, Object.entries(PRAZOS_COMUNS).map(([tipo, x]) => ({ tipo, ...x })), () => Object.entries(PRAZOS_COMUNS).map(([k, x]) => `${k}: ${x.dias} dias ${x.contagem} (${x.justica}; ${x.fonte})`).join('\n'));
    const cfg = carregarConfig();
    const comum = op.tipo ? PRAZOS_COMUNS[op.tipo] : null;
    if (op.tipo && !comum) throw new ErroAdv(`Tipo de prazo "${op.tipo}" desconhecido`, { tipos: Object.keys(PRAZOS_COMUNS) });
    const justica = op.justica || comum?.justica || cfg.justica;
    const r = contarPrazo({
      intimacao: op.intimacao, disponibilizacao: op.disponibilizacao,
      dias: Number(op.dias || comum?.dias), contagem: op.contagem || comum?.contagem || 'uteis', dobro: Boolean(op.dobro),
      calendario: criarCalendario({ justica, feriadosExtras: cfg.feriadosExtras }),
    });
    json(op, { ...r, fonte: comum?.fonte }, () => [`Vencimento: ${r.vencimento} (${r.dias} dias ${r.contagem}, justiça ${r.justica}${comum ? `; ${comum.fonte}` : ''})`, ...r.passos.map((p) => `- ${p}`), ...(r.dias_nao_uteis_no_caminho.length ? [`Não úteis no caminho: ${r.dias_nao_uteis_no_caminho.join(', ')}`] : []), r.alerta].join('\n'));
  },
};
