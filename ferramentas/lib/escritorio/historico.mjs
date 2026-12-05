// HISTÓRICO ÚNICO (Lote B de docs/plano-servidor-do-escritorio.md; decisão do dono, 03/12/2026; regras em
// referencias/caso.md, "Editar, excluir e a lixeira"): cada edição, exclusão, restauração e apagamento fica numa linha de
// `historico.jsonl`: do caso (na pasta do caso, vai junto se o caso for para a lixeira) ou do escritório (na raiz).
// Quem, quando, o quê, como era e como ficou. CPF, RG e NB só com os 2 últimos dígitos (como em `alteracoes`).
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ARQUIVO_HISTORICO = 'historico.jsonl';
/** O que o histórico registra (o painel mostra o nome). */
export const ACOES_HISTORICO = ['editar', 'excluir', 'restaurar', 'apagar', 'renomear', 'mover', 'campo'];
const MASCARADOS = ['cpf', 'rg', 'nb'];
const mascarar = (campo, v) => (MASCARADOS.includes(campo) && v != null && v !== '' ? `•••${String(v).replace(/\D/g, '').slice(-2)}` : v);
/** Valores grandes viram um resumo (o histórico não é cópia do caso). */
const curto = (v) => {
  if (v == null) return v;
  const t = typeof v === 'string' ? v : JSON.stringify(v);
  return t.length > 300 ? `${t.slice(0, 300)}…` : v;
};

/** Grava uma linha no histórico da pasta (caso ou escritório). `campo` liga a máscara de CPF, RG e NB. */
export function registrarHistorico(pasta, { por, acao, alvo, campo = '', de, para, motivo = '' }) {
  if (!ACOES_HISTORICO.includes(acao)) throw new Error(`ação de histórico desconhecida: ${acao}`);
  const linha = {
    em: new Date().toISOString(), por: String(por || '').trim().slice(0, 80), acao, alvo: String(alvo || '').slice(0, 200),
    ...(campo ? { campo } : {}), ...(de !== undefined ? { de: curto(mascarar(campo, de)) } : {}), ...(para !== undefined ? { para: curto(mascarar(campo, para)) } : {}),
    ...(motivo ? { motivo: String(motivo).trim().slice(0, 300) } : {}),
  };
  appendFileSync(join(pasta, ARQUIVO_HISTORICO), JSON.stringify(linha) + '\n');
  return linha;
}

/** As últimas `limite` linhas do histórico, a mais recente primeiro. */
export function lerHistorico(pasta, { limite = 100 } = {}) {
  const arq = join(pasta, ARQUIVO_HISTORICO);
  if (!existsSync(arq)) return [];
  const linhas = readFileSync(arq, 'utf8').split('\n').filter(Boolean);
  const out = [];
  for (const l of linhas.slice(-limite).reverse()) { try { out.push(JSON.parse(l)); } catch { /* linha quebrada */ } }
  return out;
}
