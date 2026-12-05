// adv doutor
import { existsSync } from 'node:fs';
import { carregarConfig, datajudProcesso, djenComunicacoes, lerInpc, lerSerie } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { conferirInstalacao } from '../lib/escritorio/instalacao.mjs';

export default {
  nome: 'doutor',
  uso: 'adv doutor [--offline] [--local] [--json]',
  faz: 'Confere a instalação: Node, configuração, INPC, as APIs (DataJud, DJEN, Banco Central), voz, leitura de documentos, backup e automações.',
  detalhes: '--local: só o que é desta máquina (voz, pdftotext e tesseract, backup, timers). Só confere; não instala nada.',
  executar: async ({ op }) => {
    if (op.local) {
      const locais = conferirInstalacao({ config: carregarConfig() });
      const sim = { ok: '✔', aviso: '!', erro: '✘', nao: '·' };
      return json(op, locais, () => locais.map((i) => `${sim[i.estado]} ${i.nome}: ${i.nota}`).join('\n'));
    }
    const itens = [];
    const ok = (nome, bom, nota) => itens.push({ nome, bom, nota });
    ok('Node ≥ 22', Number(process.versions.node.split('.')[0]) >= 22, process.versions.node);
    const c = carregarConfig();
    ok('OAB configurada', c.oabs.length > 0, c.oabs.length ? c.oabs.map((o) => `${o.numero}/${o.uf}`).join(', ') : 'adv config --oab 123456/SP');
    ok('Pasta do escritório', Boolean(c.escritorio && existsSync(c.escritorio)), c.escritorio || 'adv config --escritorio <pasta>');
    const inpc = lerInpc();
    const selic = lerSerie('selic');
    ok('INPC e SELIC baixados', Boolean(inpc.ultimo && selic.ultimo), inpc.ultimo && selic.ultimo ? `INPC até ${inpc.ultimo}, SELIC até ${selic.ultimo}` : 'adv indices atualizar');
    if (!op.offline) {
      const teste = async (nome, fn) => { try { await fn(); ok(nome, true, 'respondeu'); } catch (e) { ok(nome, false, e.message); } };
      await teste('DataJud (CNJ)', () => datajudProcesso('0000832-35.2018.4.01.3202', { tribunal: 'trf1', maxMovimentos: 1 }));
      await teste('DJEN (Comunica PJe)', () => djenComunicacoes({ siglaTribunal: 'TRF1', inicio: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10), fim: hojeLocal(), itensPorPagina: 5, maxPaginas: 1 }));
      await teste('Banco Central (SGS)', async () => { const r = await fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.188/dados/ultimos/1?formato=json', { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); });
    }
    // Voz, documentos, backup e automações: falta opcional é "!" e não impede o "Tudo pronto"; só "✘" impede.
    for (const i of conferirInstalacao({ config: c })) itens.push({ nome: i.nome, bom: i.estado !== 'erro', nota: i.nota, estado: i.estado });
    const simbolo = (i) => (i.estado === 'aviso' ? '!' : i.bom ? '✔' : '✘');
    json(op, itens, () => itens.map((i) => `${simbolo(i)} ${i.nome}: ${i.nota}`).join('\n') + `\n${itens.every((i) => i.bom) ? 'Tudo pronto.' : 'Resolva os itens com ✘.'}`);
  },
};
