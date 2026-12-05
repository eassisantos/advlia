// adv sincronizar — procura casos fora do escritório nas pastas escolhidas (adv config --busca-casos) e, um a um,
// traz para o escritório. Só lista por padrão; importar é decisão da advogada. Nada é apagado.
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { procurarCasos, importarAchado, lerNomeDaPasta } from '../lib/escritorio/sincronizar.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'sincronizar',
  uso: 'adv sincronizar [--pastas "<p1>,<p2>"] [--escritorio <pasta>] [--json]\n' +
    'adv sincronizar importar --pasta <pasta encontrada> [--nome "Nome"] [--beneficio bpc_loas] [--detalhe "..."] [--escritorio <pasta>]',
  faz: 'Procura casos fora do escritório nas pastas escolhidas: casos do ADV e pastas de cliente (nome + benefício); importar traz um por vez, com a pasta padrão.',
  detalhes: 'Pastas: adv config --busca-casos (ou --pastas). Pula pastas ocultas, segredos, backups, chaves, .git e node_modules; até 4 níveis. Importar move (nada é apagado): o caso do ADV vai inteiro para casos/; a pasta de cliente vira caso novo com os arquivos em documentos/00-recebidos/.',
  executar: ({ pos, op }) => {
    const config = carregarConfig();
    const escritorio = resolve(op.escritorio || config.escritorio || '');
    if (!op.escritorio && !config.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    const pastas = op.pastas ? String(op.pastas).split(',').map((x) => resolve(x.trim())).filter(Boolean) : config.buscaCasos || [];
    if (pos[0] === 'importar') {
      if (!op.pasta) throw new ErroAdv('Informe --pasta <pasta encontrada>');
      const p = resolve(String(op.pasta));
      const achado = procurarCasos({ escritorio, pastas: [p], profundidade: 0 })[0] || { tipo: 'pasta_cliente', pasta: p, ...(lerNomeDaPasta(p.split(/[\\/]/).pop()) || {}) };
      if (achado.tipo === 'pasta_cliente' && !(op.nome || achado.nome)) throw new ErroAdv('Não deu para ler o nome do beneficiário na pasta: informe --nome "Nome"');
      const r = importarAchado(escritorio, achado, { nome: op.nome, beneficio: op.beneficio, detalhe: op.detalhe, hoje: op.data || hojeLocal() });
      return json(op, r, () => `Trazido para o escritório: ${r.pasta}${r.movidos.length ? ` (${r.movidos.length} arquivo(s) em documentos/00-recebidos/; organize com o Organizador documental)` : ''}`);
    }
    if (!pastas.length) {
      return json(op, { pastas: [], achados: [] }, () => 'Nenhuma pasta para procurar: escolha onde a advogada guarda clientes (adv config --busca-casos "<pasta1>,<pasta2>" ou Configurações › ADV no painel).');
    }
    const achados = procurarCasos({ escritorio, pastas });
    return json(op, { pastas, achados }, () => (achados.length ? [
      `${achados.length} encontrado(s) fora do escritório (em ${pastas.join(', ')}):`, '',
      '| Tipo | Pasta | Cliente | Benefício | Documentos |', '|---|---|---|---|---|',
      ...achados.map((a) => `| ${a.tipo === 'caso_adv' ? 'caso do ADV' : 'pasta de cliente'} | ${a.pasta} | ${a.apelido || a.nome} | ${a.etapa ? `etapa ${a.etapa}` : `${a.beneficio}${a.detalhe ? ` (${a.detalhe})` : ''}`} | ${a.documentos ?? '—'} |`),
      '', 'Para trazer um: adv sincronizar importar --pasta "<pasta>" [--nome --beneficio --detalhe].',
    ].join('\n') : `Nada fora do escritório em ${pastas.join(', ')}.`));
  },
};
