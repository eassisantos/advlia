// adv configuracao — o que falta para o ADV funcionar inteiro, por importância, com o comando ou o guia de cada item.
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { sugestaoDeConfiguracao, NIVEIS } from '../lib/escritorio/configuracao.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'configuracao',
  uso: 'adv configuracao [--json]',
  faz: 'Configuração sugerida: o que falta para o ADV funcionar inteiro (essencial, recomendado, opcional), com o comando ou o guia de cada item.',
  detalhes: 'Só confere; nada é gravado. Das chaves, só se estão preenchidas (nunca o valor). O ADV também avisa no chat, ao abrir a sessão no escritório, o que falta de essencial e recomendado.',
  executar: ({ op }) => {
    const itens = sugestaoDeConfiguracao({ config: carregarConfig() });
    return json(op, itens, () => {
      const l = [];
      for (const n of NIVEIS) {
        const falta = itens.filter((i) => i.nivel === n && !i.ok);
        if (!falta.length) continue;
        l.push(`Falta (${n}):`, '', '| Item | Situação | Como resolver |', '|---|---|---|', ...falta.map((i) => `| ${i.nome} | ${i.nota} | ${i.como} |`), '');
      }
      const prontos = itens.filter((i) => i.ok);
      l.push(`Pronto (${prontos.length}): ${prontos.map((i) => i.nome).join(' · ') || '—'}`);
      if (!itens.some((i) => !i.ok && i.nivel !== 'opcional')) l.unshift('Tudo o que é essencial e recomendado está configurado.', '');
      return l.join('\n');
    });
  },
};
