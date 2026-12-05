// adv referencia — mostra só uma seção de uma referência (ou o sumário), para o agente não ler o arquivo inteiro.
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { secoes, lerSecao } from '../lib/nucleo/referencias.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'referencia',
  uso: 'adv referencia <nome> [--secao "<título>"]',
  faz: 'Mostra uma seção de uma referência (referencias/<nome>.md) ou, sem --secao, o sumário: economiza contexto.',
  detalhes: 'O título casa pelo começo, sem diferença de acento ou maiúscula ("Trilhas" acha "Trilhas: o caminho conforme a complexidade").',
  executar: ({ pos, op }) => {
    const nome = pos[0];
    if (!nome) throw new ErroAdv('Use: adv referencia <nome> [--secao "<título>"]');
    if (op.secao) {
      const s = lerSecao(nome, String(op.secao));
      return json(op, s, () => s.texto);
    }
    const { titulos, linhas } = secoes(nome);
    const palavras = linhas.join(' ').split(/\s+/).filter(Boolean).length;
    return json(op, { nome, palavras, secoes: titulos.map((t) => t.titulo) }, () => [`${nome} (${palavras} palavras). Seções:`, ...titulos.map((t) => `${t.nivel === 3 ? '    ' : '  '}${t.titulo}`), `Leia uma: adv referencia ${nome} --secao "<título>"`].join('\n'));
  },
};
