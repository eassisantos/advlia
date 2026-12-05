// adv lote — a mesma ação em vários casos (os marcados no painel): etapa, próxima ação, anotação, adiar, conferir
// documentos e gerar o resumo. A falha de um caso não para os outros. Sem IA.
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { executarLote, ACOES_LOTE } from '../lib/escritorio/lote.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'lote',
  uso: 'adv lote <etapa|proxima|anotar|adiar|documentos|resumo> --casos <id1,id2,…> [--etapa <e> --pular-motivo "…"] [--descricao "…" --data AAAA-MM-DD --responsavel "…"] [--texto "…" --por "…"] [--dias 7] [--json]',
  faz: 'A mesma ação em vários casos: mudar a etapa, definir a próxima ação, anotar, adiar, conferir documentos ou gerar o resumo; a falha de um não para os outros.',
  detalhes: `Ações: ${ACOES_LOTE.join(', ')}. Casos pelo id (a pasta em casos/) ou pela pasta. Para pedir à equipe em lote, use o método lote; para o Google Agenda, adv agenda google enviar --casos.`,
  executar: ({ pos, op }) => {
    const config = carregarConfig();
    const escritorio = resolve(op.escritorio || config.escritorio || '');
    if (!op.escritorio && !config.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    const ids = String(op.casos || '').split(',').map((x) => x.trim()).filter(Boolean);
    const r = executarLote(escritorio, ids, pos[0], { etapa: op.etapa, pularMotivo: op['pular-motivo'], nota: op.nota, descricao: op.descricao, data: op.data, responsavel: op.responsavel, texto: op.texto, por: op.por, dias: op.dias }, { hoje: op.hoje || hojeLocal() });
    const ok = r.filter((x) => x.ok).length;
    return json(op, { feitos: ok, falhas: r.length - ok, resultados: r }, () => [`${ok} de ${r.length} caso(s) feito(s):`, ...r.map((x) => `- ${x.ok ? '✔' : '✘'} ${x.caso}: ${x.texto}`)].join('\n'));
  },
};
