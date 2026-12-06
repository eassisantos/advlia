// Resposta da equipe ao cliente pelo painel (decisão do dono, 02/12/2026): a pessoa escreve e clica; nada automático,
// nada em massa. O painel não tem o token: ele só põe a resposta em `envios_pendentes` do contato (como a proposta e o
// contrato aprovados), e o serviço do WhatsApp (conta claude) envia quando a janela de 24 h está aberta. Fora dela, o
// serviço manda o modelo aprovado `retomar_atendimento` e a resposta sai quando a pessoa responder. Há LIBERAR_EM_S
// segundos para desfazer antes de o serviço pegar. Regras: referencias/whatsapp.md ("Resposta da equipe pelo painel").
import { randomUUID } from 'node:crypto';
import { ErroAdv } from '../nucleo/erro.mjs';
import { conferirSaida, janelaAberta } from './guardas.mjs';
import { LIMITES } from './regras.mjs';

/** Segundos entre o clique e o envio (o "Desfazer" do painel vale até lá). */
export const LIBERAR_EM_S = 60;
/** No máximo estas respostas esperando envio por contato (o painel não é disparador). */
export const MAX_PENDENTES = 3;
export const TAMANHO_MAXIMO = LIMITES.whatsapp_texto * 2;
/** Mensagem agendada (item 30): de 5 minutos a 30 dias à frente. */
export const AGENDAR = { minimo_min: 5, maximo_dias: 30 };
/** Avaliação ao encerrar (item 96): a resposta vale por 3 dias depois do envio. */
export const AVALIACAO_VALE_DIAS = 3;
export const textoAvaliacao = (escritorio) => `Como foi o atendimento${escritorio ? ` do ${escritorio}` : ''}? Responda só com uma nota de 1 a 5 (1 = ruim, 5 = ótimo) e, se quiser, um comentário. Não é obrigatório.`;

/**
 * Confere o texto que uma pessoa do escritório vai mandar. Equipe: a guarda inteira do atendimento (sem valor,
 * percentual, mérito ou promessa). Advogada: pode falar de valor e de mérito, mas nunca promete resultado nem pede senha.
 */
export function conferirResposta(texto, papel = 'equipe') {
  const t = String(texto || '').trim();
  if (!t) throw new ErroAdv('A resposta está vazia');
  if (t.length > TAMANHO_MAXIMO) throw new ErroAdv(`A resposta passa de ${TAMANHO_MAXIMO} caracteres`);
  if (/\[lacuna|\{\{|\[\[/.test(t)) throw new ErroAdv('O texto ainda tem marcador ([lacuna], {{…}} ou [[…]]): complete antes de enviar');
  const r = conferirSaida(t);
  const motivos = papel === 'advogada' ? r.motivos.filter((m) => /garant|promessa|com certeza|causa ganha|100%|sem risco|senha/i.test(m)) : r.motivos;
  if (motivos.length) throw new ErroAdv(`O texto tem o que ${papel === 'advogada' ? 'ninguém pode' : 'a equipe não pode'} dizer ao cliente: ${motivos.join('; ')}`);
  return t;
}

/** Põe a resposta na fila de envio do contato. Devolve o item e se a janela de 24 h está aberta agora. */
export function registrarResposta(estado, { texto, por, papel = 'equipe', agora = new Date(), quando = null, provedor = 'meta' }) {
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem envia (--por)');
  if (estado.parou) throw new ErroAdv('A pessoa pediu para não receber mais mensagens: não envie');
  const pend = (estado.envios_pendentes || []).filter((x) => !x.enviado_em);
  if (pend.length >= MAX_PENDENTES) throw new ErroAdv(`Já há ${pend.length} mensagens esperando envio para este contato: espere sair ou cancele`);
  const t = conferirResposta(texto, papel);
  const em = new Date(agora);
  let liberar = new Date(em.getTime() + LIBERAR_EM_S * 1000);
  if (quando) {
    liberar = new Date(quando);
    if (Number.isNaN(liberar.getTime())) throw new ErroAdv('Data e hora do agendamento inválidas');
    if (liberar - em < AGENDAR.minimo_min * 60_000) throw new ErroAdv(`Agende para pelo menos ${AGENDAR.minimo_min} minutos à frente (ou envie agora)`);
    if (liberar - em > AGENDAR.maximo_dias * 86_400_000) throw new ErroAdv(`Agende para no máximo ${AGENDAR.maximo_dias} dias à frente`);
  }
  // Sai pelo canal em que a pessoa escreveu por último (Lote 2).
  const item = { id: randomUUID(), tipo: 'resposta', texto: t, aprovado_por: String(por).trim().slice(0, 80), papel, aprovado_em: em.toISOString(), liberar_em: liberar.toISOString(), ...(quando ? { agendada: true } : {}), ...(estado.canal ? { canal: estado.canal } : {}) };
  estado.envios_pendentes = [...(estado.envios_pendentes || []), item];
  return { item, janela_aberta: janelaAberta(estado, quando ? liberar : em, provedor, item.canal || '') };
}

/**
 * Pedir a avaliação ao encerrar (item 96): só com a janela de 24 h aberta (texto livre, sem modelo da Meta), só se o
 * escritório ligou `avaliacao.pedir`, uma por vez. A resposta "1" a "5" é registrada pelo atendimento sem chamar o modelo.
 */
export function pedirAvaliacao(estado, { por, escritorio = '', agora = new Date(), provedor = 'meta' }) {
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem pede (--por)');
  if (estado.parou) throw new ErroAdv('A pessoa pediu para não receber mais mensagens');
  if (!janelaAberta(estado, agora, provedor, estado.canal || '')) throw new ErroAdv('A janela de 24 h está fechada: a avaliação só sai com a conversa recente');
  const p = estado.avaliacao_pendente;
  if (p && new Date(agora) - new Date(p.pedida_em) < AVALIACAO_VALE_DIAS * 86_400_000) throw new ErroAdv('Já há uma avaliação pedida e sem resposta');
  const em = new Date(agora);
  const item = { id: randomUUID(), tipo: 'avaliacao', texto: textoAvaliacao(escritorio), aprovado_por: String(por).trim().slice(0, 80), aprovado_em: em.toISOString(), liberar_em: new Date(em.getTime() + LIBERAR_EM_S * 1000).toISOString(), ...(estado.canal ? { canal: estado.canal } : {}) };
  estado.envios_pendentes = [...(estado.envios_pendentes || []), item];
  estado.avaliacao_pendente = { id: item.id, pedida_em: em.toISOString(), por: item.aprovado_por };
  return item;
}

/** "5", "4 - foi ótimo", "nota 3", "5 estrelas": a nota e o comentário (até 300 caracteres), ou null. */
export function lerNota(texto) {
  const m = /^\s*(?:nota\s*)?([1-5])(?![0-9]|[.,][0-9])\s*(?:estrelas?|\/\s*5)?\s*[-–—,.:;!)]*\s*([\s\S]*)$/i.exec(String(texto || ''));
  return m ? { nota: Number(m[1]), comentario: m[2].replace(/\s+/g, ' ').trim().slice(0, 300) } : null;
}

/** A mensagem que chegou responde à avaliação pedida (e já enviada)? Registra e devolve { nota }, senão null. */
export function registrarAvaliacao(estado, texto, agora = new Date()) {
  const p = estado.avaliacao_pendente;
  if (!p) return null;
  const enviada = (estado.envios_pendentes || []).find((x) => x.id === p.id)?.enviado_em;
  if (!enviada || new Date(agora) < new Date(enviada)) return null;
  if (new Date(agora) - new Date(enviada) > AVALIACAO_VALE_DIAS * 86_400_000) { delete estado.avaliacao_pendente; return null; }
  const n = lerNota(texto);
  if (!n) return null;
  estado.avaliacoes = [...(estado.avaliacoes || []), { nota: n.nota, comentario: n.comentario, em: new Date(agora).toISOString(), pedida_por: p.por }].slice(-50);
  delete estado.avaliacao_pendente;
  return n;
}

/** Tira da fila uma resposta que ainda não saiu (o "Desfazer"). */
export function cancelarResposta(estado, id) {
  const x = (estado.envios_pendentes || []).find((p) => p.id === String(id));
  if (!x) throw new ErroAdv('Mensagem não encontrada na fila deste contato');
  if (x.enviado_em) throw new ErroAdv('Esta mensagem já foi enviada: não dá para desfazer');
  if (x.tipo !== 'resposta') throw new ErroAdv('Só a resposta da equipe se cancela aqui (proposta e contrato: com a advogada)');
  estado.envios_pendentes = estado.envios_pendentes.filter((p) => p !== x);
  return x;
}
