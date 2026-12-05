// adv atrasados
import { join } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { lerCaso, gravarResultado } from '../lib/escritorio/caso.mjs';
import { calcularAtrasados } from '../lib/calculo/atrasados.mjs';
import { lerSerie } from '../lib/fontes/apis.mjs';
import { pastaCaso, json, brl } from './_comum.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';

export default {
  nome: 'atrasados',
  uso: 'adv atrasados --caso <pasta> --rmi <valor> --dib AAAA-MM-DD [--ate AAAA-MM-DD] [--honorarios 30] [--ajuizamento AAAA-MM-DD] [--marco-prescricao AAAA-MM-DD] [--gravar]',
  faz: 'Estima os atrasados (parcelas + 13º com reajustes), a correção (INPC até 11/2021, SELIC depois), os honorários, RPV × precatório e o valor da causa.',
  detalhes: 'Sem --honorarios, usa contrato.honorarios_percentual do caso. --gravar salva em adv/atrasados.json.',
  executar: ({ op }) => {
    const pasta = op.caso ? pastaCaso(op) : null;
    const caso = pasta ? lerCaso(pasta) : {};
    const inpc = lerSerie('inpc');
    const selic = lerSerie('selic');
    if (!inpc.ultimo || !selic.ultimo) throw new ErroAdv('Índices não baixados: rode "adv indices atualizar"');
    const r = calcularAtrasados({
      rmi: Number(op.rmi), dib: op.dib, ate: op.ate || hojeLocal(), inpc: inpc.valores, selic: selic.valores,
      honorariosPercentual: Number(op.honorarios ?? caso.contrato?.honorarios_percentual ?? 0), ajuizamento: op.ajuizamento || null, marcoPrescricao: op['marco-prescricao'] || null,
    });
    if (op.gravar && pasta) gravarResultado(join(pasta, 'adv', 'atrasados.json'), r);
    json(op, r, () => [
      `DIB ${r.dib} até ${r.ate}: ${r.parcelas} parcelas (com 13º). Renda atual estimada ${brl(r.renda_atual)}${r.piso_salario_minimo ? ' (salário mínimo)' : ''}.`,
      `Principal ${brl(r.principal)} → corrigido ${brl(r.corrigido)}.`,
      `Honorários (${r.honorarios_percentual}%): ${brl(r.honorarios)} · líquido do cliente: ${brl(r.liquido_cliente)}.`,
      `Requisição: ${r.requisicao} (limite RPV ${brl(r.limite_rpv)}).`,
      ...(r.valor_da_causa ? [`Valor da causa: ${brl(r.valor_da_causa.total)} (vencidas ${brl(r.valor_da_causa.vencidas)} + 12 vincendas ${brl(r.valor_da_causa.vincendas_12)}) — ${r.valor_da_causa.cabe_no_jef ? 'cabe no JEF' : 'ACIMA do limite do JEF'} (${brl(r.valor_da_causa.limite_jef)}).`] : []),
      ...r.avisos.map((a) => `! ${a}`),
    ].join('\n'));
  },
};
