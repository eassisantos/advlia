// PORTÕES: aprovar, devolver ou assumir (decisão do dono, 03/12/2026; docs/plano-servidor-do-escritorio.md, Lote C;
// regras em referencias/escritorio.md). Registra a decisão (decidirViabilidade no portão 1, aprovarPortao no 2 e no 3,
// com o SHA-256 do que foi lido) e aplica o efeito:
// - devolver: vira pedido para quem refaz. Para a IA, ao especialista que preparou (AGENTE_QUE_REFAZ), com o motivo; a
//   automação roda (com ela ligada) ou alguém roda pelo painel. Para uma pessoa da equipe, pedido para ela.
// - assumir: a etapa fica "com a advogada" (caso.assumido): a automação não mexe nela até a próxima decisão do portão.
// - qualquer outra decisão do mesmo portão encerra o "assumido".
import { ErroAdv } from '../nucleo/erro.mjs';
import { decidirViabilidade, aprovarPortao, alterarCaso, anotar, PORTOES, AGENTE_QUE_REFAZ, DESTINOS_DEVOLUCAO } from './caso.mjs';
import { registrarPedido } from './equipe.mjs';

const MAX_TEXTO_PEDIDO = 400;

/** Etapa do portão `n`. */
export const etapaDoPortao = (n) => Object.keys(PORTOES).find((e) => PORTOES[e] === Number(n));

export function decidirPortao(pasta, { portao, decisao, por, motivo = '', hash = '', para = 'ia', pessoa = '' }) {
  const n = Number(portao);
  if (![1, 2, 3].includes(n)) throw new ErroAdv('Portão: 1 (viabilidade), 2 (estratégia) ou 3 (revisão)');
  if (decisao === 'devolver') {
    if (!DESTINOS_DEVOLUCAO.includes(para)) throw new ErroAdv(`Devolver para: ${DESTINOS_DEVOLUCAO.join(' ou ')}`, { destinos: DESTINOS_DEVOLUCAO });
    if (para === 'pessoa' && !String(pessoa).trim()) throw new ErroAdv('Diga para quem devolver (--pessoa "<nome>")');
  }
  const registro = n === 1 ? decidirViabilidade(pasta, { decisao, por, motivo, hash }) : aprovarPortao(pasta, { portao: n, decisao, por, motivo, hash });
  const etapa = etapaDoPortao(n);
  const quem = String(por).trim();
  let assumido = null;
  alterarCaso(pasta, (c) => {
    if (decisao === 'assumir') c.assumido = assumido = { etapa, portao: n, por: quem, em: new Date().toISOString() };
    else if (c.assumido?.portao === n) delete c.assumido;
  });
  if (decisao === 'assumir') anotar(pasta, { texto: `Portão ${n} (${etapa}): ${quem} assumiu a etapa. A automação não mexe nela até a próxima decisão.`, por: quem });
  let pedido = null;
  if (decisao === 'devolver') {
    const texto = `Devolvido pela advogada no portão ${n} (${etapa}): ${String(motivo).trim()}`.slice(0, MAX_TEXTO_PEDIDO);
    pedido = para === 'pessoa'
      ? registrarPedido(pasta, { pessoa, texto, por: quem, origem: 'devolucao' })
      : registrarPedido(pasta, { agente: AGENTE_QUE_REFAZ[n], texto, por: quem, origem: 'devolucao' });
  }
  return { ...registro, portao: n, etapa, ...(assumido ? { assumido } : {}), ...(pedido ? { pedido } : {}) };
}

/** A etapa atual do caso está com a advogada? (a automação pula) */
export function etapaAssumida(caso) {
  return Boolean(caso?.assumido && caso.assumido.etapa === caso.etapa);
}
