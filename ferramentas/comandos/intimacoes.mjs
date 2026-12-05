// adv intimacoes
import { join, resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { contarPrazo, criarCalendario } from '../lib/escritorio/prazos.mjs';
import { gravarJson } from '../lib/escritorio/caso.mjs';
import { ligarIntimacoes } from '../lib/escritorio/dia.mjs';
import { carregarConfig, lerOab, djenComunicacoes } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';

export default {
  nome: 'intimacoes',
  uso: 'adv intimacoes [--oab 123456/SP] [--processo <CNJ>] [--tribunal TRF1] [--inicio AAAA-MM-DD] [--fim AAAA-MM-DD] [--registrar] [--escritorio <pasta>]',
  faz: 'Busca comunicações no DJEN (diário nacional), gratuito. Com --registrar, grava em <escritorio>/intimacoes/ e liga cada uma ao caso pelo número do processo.',
  detalhes: 'Sem --oab, usa as OAB da configuração (adv config). Sem datas, busca os últimos 3 dias.',
  executar: async ({ op }) => {
    const cfg = carregarConfig();
    const hoje = hojeLocal();
    const inicio = op.inicio || new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
    const fim = op.fim || hoje;
    const oabs = op.oab ? [lerOab(op.oab)] : op.processo || op.tribunal ? [null] : cfg.oabs;
    if (!oabs.length) throw new ErroAdv('Nenhuma OAB: use --oab 123456/SP ou "adv config --oab 123456/SP"');
    const todas = [];
    for (const oab of oabs) todas.push(...(await djenComunicacoes({ oab, numeroProcesso: op.processo, siglaTribunal: op.tribunal, inicio, fim })));
    const unicas = [...new Map(todas.map((c) => [c.id, c])).values()].sort((a, b) => String(a.disponibilizacao).localeCompare(String(b.disponibilizacao)));
    const calendario = criarCalendario({ justica: cfg.justica, feriadosExtras: cfg.feriadosExtras });
    const escritorio = op.escritorio || cfg.escritorio;
    ligarIntimacoes(unicas, escritorio);
    for (const c of unicas) {
      c.intimacao_presumida = contarPrazo({ disponibilizacao: c.disponibilizacao, dias: 1, calendario }).passos[0].split('intimação) em ')[1];
    }
    if (op.registrar) {
      if (!escritorio) throw new ErroAdv('Informe --escritorio ou "adv config --escritorio <pasta>"');
      const arq = join(resolve(escritorio), 'intimacoes', `${fim}.json`);
      gravarJson(arq, { consultado_em: new Date().toISOString(), inicio, fim, itens: unicas });
    }
    json(op, unicas, () => (unicas.length ? unicas.map((c) => `${c.disponibilizacao} ${c.tribunal} ${c.processo} — ${c.tipo}/${c.documento}${c.caso ? ` — caso ${c.caso.split(/[\\/]/).pop()}` : ' — SEM CASO'}\n  intimação presumida: ${c.intimacao_presumida}\n  ${c.texto.slice(0, 240)}${c.texto.length > 240 ? '…' : ''}`).join('\n') : `Nenhuma comunicação de ${inicio} a ${fim}.`));
  },
};
