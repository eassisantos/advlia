// adv lixeira — o que foi excluído (caso, documento, anotação, prazo, compromisso), para restaurar ou apagar de vez.
// Lote B (decisão do dono, 03/12/2026; regras em referencias/caso.md, "Editar, excluir e a lixeira"). Apagar de vez só a
// advogada (no painel; aqui, com a palavra APAGAR). O histórico do escritório fica em historico.jsonl.
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { listarLixeira, restaurarDaLixeira, apagarDaLixeira, PALAVRA_APAGAR } from '../lib/escritorio/lixeira.mjs';
import { lerHistorico } from '../lib/escritorio/historico.mjs';
import { NOMES_LISTA } from '../lib/escritorio/edicao.mjs';
import { json } from './_comum.mjs';

const descrever = (x) => (x.tipo === 'caso' ? `caso ${x.caso} (${x.apelido})` : x.tipo === 'documento' ? `documento ${x.rel} do caso ${x.caso}` : `${NOMES_LISTA[x.lista] || x.lista} do caso ${x.caso}`);

export default {
  nome: 'lixeira',
  uso: 'adv lixeira [restaurar --id <id> --por "<nome>" | apagar --id <id> --confirmar APAGAR --por "<nome>" | historico] [--escritorio <pasta>] [--json]',
  faz: 'Lixeira do escritório: o que foi excluído (caso, documento, anotação, prazo, compromisso), para restaurar ou apagar de vez.',
  detalhes: `Excluir não apaga: vai para <escritório>/lixeira/ (entra no backup). "restaurar" devolve ao lugar; "apagar" tira de vez (sem volta; só a advogada; confirme com ${PALAVRA_APAGAR}). "historico" mostra o histórico do escritório (exclusões, restaurações, apagamentos).`,
  executar: ({ pos, op }) => {
    const e = op.escritorio || carregarConfig().escritorio;
    if (!e) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    const esc = resolve(String(e));
    const sub = pos[0];
    if (sub === 'restaurar') { const r = restaurarDaLixeira(esc, String(op.id || ''), { por: op.por }); return json(op, r, () => `Restaurado: ${descrever(r)}.`); }
    if (sub === 'apagar') { const r = apagarDaLixeira(esc, String(op.id || ''), { por: op.por, confirmar: op.confirmar === true ? '' : op.confirmar }); return json(op, r, () => `Apagado de vez: ${r.tipo} do caso ${r.caso}.`); }
    if (sub === 'historico') { const h = lerHistorico(esc, { limite: Number(op.limite) || 100 }); return json(op, h, () => (h.length ? h.map((x) => `${x.em.slice(0, 16).replace('T', ' ')} ${x.por}: ${x.acao} ${x.alvo}`).join('\n') : 'Sem registros.')); }
    if (sub) throw new ErroAdv(`Subcomando "${sub}" desconhecido. Use: adv lixeira [restaurar|apagar|historico]`);
    const l = listarLixeira(esc);
    return json(op, l, () => (l.length ? l.map((x) => `${x.id}  ${x.em.slice(0, 10).split('-').reverse().join('/')}  ${descrever(x)} · por ${x.por}${x.motivo ? ` (${x.motivo})` : ''}`).join('\n') : 'A lixeira está vazia.'));
  },
};
