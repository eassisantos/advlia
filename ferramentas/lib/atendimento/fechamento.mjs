// Conduzir até o fechamento (Lote 4 de docs/plano-dois-whatsapps-e-atendimento.md, 06/12/2026).
//   - O aceite da proposta vai ao caso com o texto e o SHA-256 (`contrato.proposta_aceita`); o percentual entra em
//     `contrato.honorarios_percentual` só se o texto tiver UM percentual e o campo estiver vazio (a advogada confere no pacote).
//   - Aceite + dados do contrato completos: aviso "Preparar contrato" na fila (motivo `preparar_contrato`) e no sino; com as
//     automações ligadas, a IA pede o pacote ao especialista de contratação e para no portão da advogada (automacoes.mjs).
//   - Documentos que a pessoa mandou antes de existir caso migram para o caso quando ele abre ou é ligado.
//   - Contrato assinado (ZapSign, fora do sandbox, ou `contrato.assinado_em` gravado pela equipe): a conversa vai à fase `cliente`.
// Regras: referencias/whatsapp.md, "Até o fechamento".
import { existsSync, readdirSync, renameSync, mkdirSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { lerCaso, alterarCaso, anotar } from '../escritorio/caso.mjs';
import { faltaDoCliente } from '../escritorio/contratacao.mjs';
import { pastaDoContato, entrarNaFila, listarContatos, gravarEstado } from './estado.mjs';

const POR = 'atendimento do WhatsApp';
const br = (iso) => String(iso).slice(0, 10).split('-').reverse().join('/');

/** O percentual dos honorários na proposta, se houver exatamente um (senão null: a advogada preenche). */
export function percentualDaProposta(texto) {
  const achados = [...new Set([...String(texto || '').matchAll(/(\d{1,2}(?:[.,]\d{1,2})?)\s?%/g)].map((m) => Number(m[1].replace(',', '.'))))];
  return achados.length === 1 && achados[0] > 0 && achados[0] < 100 ? achados[0] : null;
}

/** Leva o aceite ao caso (uma vez por proposta: o SHA-256 decide). Devolve o que gravou. */
export function levarAceiteAoCaso(pasta, proposta) {
  if (!proposta?.aceita_em || !existsSync(join(pasta, 'caso.json'))) return null;
  const caso = lerCaso(pasta);
  if (caso.contrato?.proposta_aceita?.sha256 && caso.contrato.proposta_aceita.sha256 === proposta.sha256) return null;
  const pct = percentualDaProposta(proposta.texto);
  const vazio = caso.contrato?.honorarios_percentual == null || caso.contrato.honorarios_percentual === '';
  const aceita = { texto: proposta.texto, sha256: proposta.sha256 || '', origem: proposta.origem || 'individual', roteiro: proposta.roteiro || '', aprovado_por: proposta.aprovado_por || '', aceita_em: proposta.aceita_em, detalhe: proposta.aceite_detalhe || '' };
  alterarCaso(pasta, (c) => {
    c.contrato = { ...(c.contrato || {}), proposta_aceita: aceita };
    if (vazio && pct != null) { c.contrato.honorarios_percentual = pct; c.contrato.honorarios_origem = 'proposta aceita pelo WhatsApp'; }
  });
  anotar(pasta, { texto: `Honorários: a proposta aceita pelo WhatsApp em ${br(proposta.aceita_em)} foi guardada no contrato${vazio && pct != null ? ` (percentual ${pct}% preenchido dela; confira no pacote)` : ''}.`, por: POR });
  return { proposta_aceita: aceita, percentual: vazio ? pct : null };
}

/**
 * Aceite registrado e dados do contrato completos: aviso "Preparar contrato" (fila e sino), uma vez por proposta.
 * Devolve true se avisou agora.
 */
export function avisarPreparoDoContrato(escritorio, estado, agora = new Date()) {
  const p = estado.proposta;
  if (!p?.aceita_em || !estado.caso || !existsSync(join(estado.caso, 'caso.json'))) return false;
  if (estado.contrato_a_preparar?.sha256 === (p.sha256 || '') || estado.fase === 'cliente') return false;
  if (faltaDoCliente(estado.caso).length) return false;
  const caso = lerCaso(estado.caso);
  if (caso.contrato?.pacote_aprovado_em) return false;
  entrarNaFila(escritorio, estado, { motivo: 'preparar_contrato', resumo: `Aceitou a proposta e mandou todos os dados do contrato: preparar o contrato (caso ${caso.apelido || caso.id}).`, urgente: false });
  estado.contrato_a_preparar = { em: new Date(agora).toISOString(), sha256: p.sha256 || '' };
  anotar(estado.caso, { texto: 'Dados do contrato completos pelo WhatsApp: preparar o pacote de contratação (adv peca contratacao).', por: POR, tipo: 'aviso' });
  return true;
}

/** Move os documentos que a pessoa mandou antes do caso para documentos/00-recebidos do caso. Devolve os nomes. */
export function migrarDocumentosDoContato(escritorio, estado) {
  if (!estado.caso) return [];
  const origem = join(pastaDoContato(escritorio, estado.id), 'documentos');
  if (!existsSync(origem)) return [];
  const destino = join(estado.caso, 'documentos', '00-recebidos');
  mkdirSync(destino, { recursive: true });
  const movidos = [];
  for (const nome of readdirSync(origem)) {
    let alvo = nome;
    for (let i = 2; existsSync(join(destino, alvo)); i++) alvo = nome.replace(/(\.[^.]+)?$/, `-${i}$1`);
    renameSync(join(origem, nome), join(destino, alvo));
    movidos.push(alvo);
  }
  try { rmdirSync(origem); } catch { /* sobrou algo: fica */ }
  if (movidos.length) anotar(estado.caso, { texto: `${movidos.length} documento(s) que a pessoa mandou pelo WhatsApp antes de o caso existir vieram para documentos/00-recebidos.`, por: POR, tipo: 'documento' });
  return movidos;
}

/** O caso já tem contrato assinado (gravado pela equipe): a conversa vira `cliente`. Devolve true se mudou. */
export function sincronizarFase(estado) {
  if (!estado.caso || estado.fase === 'cliente' || estado.fase === 'encerrado' || !existsSync(join(estado.caso, 'caso.json'))) return false;
  if (!lerCaso(estado.caso).contrato?.assinado_em) return false;
  estado.fase = 'cliente';
  return true;
}

/**
 * Aviso de assinatura do ZapSign: o contrato assinado por todos (fora do sandbox) leva as conversas do caso à fase
 * `cliente`. A conferência e o `contrato.assinado_em` do caso continuam com a equipe (fila `contrato_assinado`).
 */
export function aoContratoAssinado(escritorio, pastaCaso, { documento = '', finalizado = false, sandbox = false } = {}) {
  if (!finalizado || sandbox || documento !== 'contrato-honorarios') return [];
  const mudados = [];
  for (const e of listarContatos(escritorio).filter((c) => c.caso === pastaCaso && c.fase !== 'cliente' && c.fase !== 'encerrado')) {
    e.fase = 'cliente';
    gravarEstado(escritorio, e);
    mudados.push(e.id);
  }
  return mudados;
}
