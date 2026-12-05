// Proposta padrão por roteiro (lote 2 dos roteiros, decisão do dono de 04/12/2026): a advogada escreve e aprova uma vez,
// por assunto, o texto da proposta de honorários; o atendimento pode apresentá-lo sem esperar caso a caso. A aprovação
// guarda o SHA-256 do texto: mudou o texto, a aprovação antiga deixa de valer até ela aprovar de novo. Arquivo:
// <escritorio>/atendimento/propostas-padrao.json. Regras em referencias/roteiros-de-atendimento.md ("Proposta padrão").
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { sha256, conferirHash } from '../nucleo/hash.mjs';
import { conferirSaida } from './guardas.mjs';
import { ROTEIROS, roteirosAtivos } from './roteiros.mjs';
import { lerConfigAtendimento } from './config.mjs';

export const LIMITE_PROPOSTA = 2000;   // caracteres: cabe numa mensagem do WhatsApp com folga
const MARCADOR = /\[lacuna|\{\{|\[\[/;

/**
 * Rascunhos de partida (`adv whatsapp proposta-padrao --roteiro bpc --modelo`): o que o escritório usava no agente do
 * LíderHub, reescrito. Nunca valem sem a aprovação da advogada; ela muda percentual, parcelas e forma como quiser.
 */
export const MODELOS_PROPOSTA = {
  bpc: [
    'Como funciona com o escritório: você não paga nada para começar. O escritório faz o pedido ao INSS, orienta a perícia e a avaliação social e acompanha até o fim, inclusive recurso se precisar.',
    '',
    'Os honorários só são pagos se o benefício sair: 30% dos valores atrasados que o INSS pagar e mais 4 parcelas do benefício. Se os atrasados não bastarem, o restante pode ser dividido em até 10 vezes sem juros depois que o benefício começar.',
    '',
    'O contrato é digital, assinado pelo celular.',
  ].join('\n'),
};

export const arquivoPropostas = (esc) => join(esc, 'atendimento', 'propostas-padrao.json');
export function lerPropostas(esc) {
  const arq = arquivoPropostas(esc);
  if (!existsSync(arq)) return {};
  try { return JSON.parse(readFileSync(arq, 'utf8')); } catch (e) { throw new ErroAdv(`propostas-padrao.json inválido: ${e.message}`); }
}
function gravar(esc, dados) {
  const arq = arquivoPropostas(esc);
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(arq, JSON.stringify(dados, null, 2) + '\n');
}
function roteiroValido(roteiro) {
  if (!ROTEIROS[roteiro] || roteiro === 'triagem') throw new ErroAdv(`Roteiro "${roteiro}" sem proposta padrão`, { roteiros: Object.keys(ROTEIROS).filter((r) => r !== 'triagem') });
}
const evento = (p, tipo, por, extra = {}) => { p.historico = [...(p.historico || []), { tipo, por, em: new Date().toISOString(), ...extra }].slice(-50); };

/** Situação de cada roteiro, para a tela e o terminal. */
export function situacaoDasPropostas(esc) {
  const d = lerPropostas(esc);
  // Só os roteiros ligados no escritório, mais os desligados que já têm texto (para não sumir uma proposta escrita).
  const ligados = roteirosAtivos(lerConfigAtendimento(esc, { exigir: false }));
  return Object.entries(ROTEIROS).filter(([id]) => id !== 'triagem' && (ligados.includes(id) || d[id]?.texto)).map(([id, r]) => {
    const p = d[id];
    const vigente = Boolean(p?.aprovada && p.aprovada.sha256 === p.sha256);
    return {
      roteiro: id, nome: r.nome, tem_texto: Boolean(p?.texto), texto: p?.texto || '', sha256: p?.sha256 || '',
      atualizado_por: p?.atualizado_por || '', atualizado_em: p?.atualizado_em || '',
      aprovada: vigente ? p.aprovada : null, mudou_depois: Boolean(p?.aprovada && !vigente),
      estado: vigente ? 'aprovada' : p?.texto ? 'rascunho' : 'sem_texto', tem_modelo: Boolean(MODELOS_PROPOSTA[id]),
    };
  });
}

/** Grava o texto (rascunho). Mudou o texto: a aprovação anterior deixa de valer. */
export function definirProposta(esc, roteiro, texto, { por }) {
  roteiroValido(roteiro);
  if (!por) throw new ErroAdv('Informe --por <nome>');
  const t = String(texto ?? '').replace(/\r\n/g, '\n').trim();
  if (!t) throw new ErroAdv('Texto vazio');
  if (t.length > LIMITE_PROPOSTA) throw new ErroAdv(`A proposta passa de ${LIMITE_PROPOSTA} caracteres (tem ${t.length})`);
  const d = lerPropostas(esc);
  const p = d[roteiro] || {};
  const h = sha256(t);
  if (p.sha256 === h) return { roteiro, mudou: false, sha256: h, estado: p.aprovada?.sha256 === h ? 'aprovada' : 'rascunho' };
  const perdeu = Boolean(p.aprovada);
  Object.assign(p, { texto: t, sha256: h, atualizado_por: String(por), atualizado_em: new Date().toISOString() });
  evento(p, 'texto', String(por), { sha256: h });
  d[roteiro] = p;
  gravar(esc, d);
  return { roteiro, mudou: true, sha256: h, estado: 'rascunho', aprovacao_anterior_perdida: perdeu };
}

/** A advogada aprova o texto que viu (`hash`). Sem marcador e sem o que a guarda de saída barra (promessa, senha…). */
export function aprovarProposta(esc, roteiro, { por, hash }) {
  roteiroValido(roteiro);
  if (!por) throw new ErroAdv('Informe --por <nome de quem aprovou> (a aprovação é da advogada)');
  const d = lerPropostas(esc);
  const p = d[roteiro];
  if (!p?.texto) throw new ErroAdv('Não há texto para aprovar: grave o texto antes');
  conferirHash(hash, p.sha256);
  if (MARCADOR.test(p.texto)) throw new ErroAdv('O texto ainda tem marcador ([lacuna], {{…}} ou [[…]])');
  const c = conferirSaida(p.texto, { permitidos: [p.texto] });
  if (!c.ok) throw new ErroAdv(`O texto tem o que o atendimento não pode dizer: ${c.motivos.join('; ')}`);
  p.aprovada = { por: String(por), em: new Date().toISOString(), sha256: p.sha256 };
  evento(p, 'aprovada', String(por), { sha256: p.sha256 });
  gravar(esc, d);
  return { roteiro, ...p.aprovada };
}

/** Tira a aprovação (o atendimento volta a passar à advogada quem pergunta preço). */
export function retirarProposta(esc, roteiro, { por }) {
  roteiroValido(roteiro);
  if (!por) throw new ErroAdv('Informe --por <nome>');
  const d = lerPropostas(esc);
  const p = d[roteiro];
  if (!p?.aprovada) return { roteiro, mudou: false };
  p.aprovada = null;
  evento(p, 'retirada', String(por));
  gravar(esc, d);
  return { roteiro, mudou: true };
}

/** A proposta que o atendimento pode apresentar agora (aprovada e com o mesmo hash do texto), ou null. */
export function propostaVigente(esc, roteiro) {
  if (!roteiro || roteiro === 'triagem') return null;
  const p = lerPropostas(esc)[roteiro];
  if (!p?.aprovada || p.aprovada.sha256 !== p.sha256 || sha256(p.texto) !== p.sha256) return null;
  return { roteiro, texto: p.texto, sha256: p.sha256, aprovado_por: p.aprovada.por, aprovado_em: p.aprovada.em };
}
