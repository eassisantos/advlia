// Validações e listas comuns às ações do painel (modularização, 0.145.0). Eram o começo do servidor/acoes.mjs,
// que reexporta o que já exportava.
import { ETAPAS, PORTOES, CAMPOS_CLIENTE, CAMPOS_CONTRATO, CAMPOS_BENEFICIO } from '../../../ferramentas/lib/escritorio/caso.mjs';
import { LISTAS_EDITAVEIS } from '../../../ferramentas/lib/escritorio/edicao.mjs';


export const DATA = /^\d{4}-\d{2}-\d{2}$/;
export const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const ID_MODELO = /^[a-z]+\/[a-z0-9-]+$/;
/** Rotinas que a advogada roda agora pelo painel (= as do agendador; ROTINAS em app.js). */
export const ROTINAS_RODAR = { intimacoes: ['vigia', 'intimacoes'], movimentos: ['vigia', 'movimentos'], prazos: ['vigia', 'prazos'], direitos: ['vigia', 'direitos'], backup: ['backup'] };
/** Tempo máximo de uma rotina rodada pelo painel (DJEN e DataJud podem demorar). */
export const TEMPO_ROTINA_MS = 180_000;
export const recusa = (status, code, message) => Object.assign(new Error(message), { status, code });
export function texto(v, nome, { max = 500, obrigatorio = true } = {}) {
  const t = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (obrigatorio && !t) throw recusa(400, 'campo', `Falta ${nome}.`);
  if (t.length > max) throw recusa(400, 'campo', `${nome} passa de ${max} caracteres.`);
  return t;
}
/** Etapas em que a equipe pode abrir um caso: antes do primeiro portão (a advogada abre em qualquer uma, menos encerrado). */
export const ETAPAS_NOVO_EQUIPE = ETAPAS.slice(0, ETAPAS.findIndex((e) => PORTOES[e]));
export const FASES_CASO = ['administrativa', 'judicial', 'planejamento'];
/** Campos editáveis pelo painel (= CAMPOS_* da lib). Contrato só a advogada. */
export const GRUPOS_EDITAVEIS = { cliente: CAMPOS_CLIENTE, beneficio: CAMPOS_BENEFICIO, contrato: CAMPOS_CONTRATO };
/** Item do caso como a tela mandou: lista, posição e impressão (Lote B). */
export function itemDaTela(c) {
  const lista = String(c.lista || '');
  if (!Object.hasOwn(LISTAS_EDITAVEIS, lista)) throw recusa(400, 'lista', 'Item inválido.');
  const indice = Number(c.indice);
  if (!Number.isInteger(indice) || indice < 0 || indice > 10_000) throw recusa(400, 'indice', 'Item inválido.');
  const chave = String(c.chave || '');
  if (!/^[0-9a-f]{10}$/.test(chave)) throw recusa(400, 'chave', 'Item inválido.');
  return { lista, indice, chave };
}
export function idsDeCasos(v) {
  const ids = Array.isArray(v) ? v : [v];
  if (!ids.length || ids.length > 50) throw recusa(400, 'campo', 'Marque de 1 a 50 casos.');
  return [...new Set(ids.map(String))];
}

/** Canal do WhatsApp de um pedido (id da configuração; vazio = o do ambiente). O id segue a regra de canais.mjs. */
export function canalDoPedido(c) {
  const id = String(c?.canal || '');
  if (id && !/^[a-z][a-z0-9_-]{0,23}$/.test(id)) throw recusa(400, 'canal', 'Canal inválido.');
  return id;
}
/** O que só a advogada faz, por ação: a recusa à equipe diz exatamente isto ("Só a advogada …"). */
export const RECUSA_PAPEL = {
  aprovar: 'aprova e decide', devolver: 'devolve o que espera a decisão dela', contato_apagar: 'apaga um contato',
  caso_arquivar: 'arquiva um caso', caso_excluir: 'exclui um caso', lixeira_apagar: 'apaga de vez da lixeira',
  juntar: 'junta ao caso os anexos da conversa com a Lia', proposta_padrao_aprovar: 'aprova as propostas padrão',
  proposta_padrao_retirar: 'retira a aprovação de uma proposta padrão', automacoes_config: 'liga e ajusta as automações',
  rotina_rodar: 'manda rodar uma rotina', chave: 'grava as chaves das integrações',
  marketing_pacote: 'confere a publicidade e gera o pacote', marketing_gerar: 'gera imagem por IA (é pago)',
  assinatura_enviar: 'envia documentos para assinatura no ZapSign',
  integracao_testar: 'testa conexões das integrações',
  evolution_conectar: 'conecta e gera QR Code do WhatsApp',
  whatsapp_aprovar: 'aprova a proposta ou a mensagem do contrato para o cliente',
};

/** Ações por nome: { papel?: 'advogada', executar(corpo, sessao) → { mensagem, resultado } }. */
/** `anexoDaLia(conversa, anexo, sessao)`: o anexo de uma conversa da Lia de quem está logado (do executor). */
