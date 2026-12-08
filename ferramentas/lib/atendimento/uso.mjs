// Gasto do atendimento do WhatsApp com a API (auditoria de 07/12/2026, M3: não havia teto nem registro). Um arquivo,
// <escritorio>/atendimento/uso.json, por dia: dólares, chamadas ao modelo e respostas por contato (id, não o número).
// Teto por dia e por contato em `limites` da configuração (0 = sem teto). Guarda os últimos DIAS_GUARDADOS dias.
// Regras em referencias/whatsapp.md ("Teto de gasto"). Apagar um contato tira o id daqui (estado.mjs).
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { hojeLocal } from '../nucleo/datas.mjs';

export const DIAS_GUARDADOS = 90;
const arquivo = (escritorio) => join(escritorio, 'atendimento', 'uso.json');
export function lerUso(escritorio) {
  const arq = arquivo(escritorio);
  if (!existsSync(arq)) return {};
  // Arquivo estragado não derruba o atendimento: recomeça a contagem.
  try { return JSON.parse(readFileSync(arq, 'utf8')); } catch { return {}; }
}
function gravar(escritorio, uso) {
  const arq = arquivo(escritorio);
  mkdirSync(join(escritorio, 'atendimento'), { recursive: true });
  for (const d of Object.keys(uso).sort().slice(0, -DIAS_GUARDADOS)) delete uso[d];
  writeFileSync(`${arq}.tmp`, JSON.stringify(uso));
  renameSync(`${arq}.tmp`, arq);
}
const doDia = (uso, dia) => (uso[dia] ||= { usd: 0, chamadas: 0, contatos: {} });

/** Soma uma chamada ao modelo. */
export function registrarChamada(escritorio, custoUsd, agora = new Date()) {
  const uso = lerUso(escritorio);
  const d = doDia(uso, hojeLocal(agora));
  d.usd += Number(custoUsd) || 0;
  d.chamadas += 1;
  gravar(escritorio, uso);
}
/** Conta um turno do modelo para o contato (uma mensagem da pessoa respondida pela IA). */
export function registrarTurno(escritorio, contato, agora = new Date()) {
  const uso = lerUso(escritorio);
  const d = doDia(uso, hojeLocal(agora));
  d.contatos[contato] = (d.contatos[contato] || 0) + 1;
  gravar(escritorio, uso);
}
/** Qual teto já foi atingido para este contato hoje: 'dia', 'contato' ou null. */
export function tetoAtingido(escritorio, contato, limites = {}, agora = new Date()) {
  const d = lerUso(escritorio)[hojeLocal(agora)];
  if (!d) return null;
  if (limites.teto_dia_usd > 0 && d.usd >= limites.teto_dia_usd) return 'dia';
  if (limites.respostas_por_contato_dia > 0 && (d.contatos[contato] || 0) >= limites.respostas_por_contato_dia) return 'contato';
  return null;
}
/** Totais para o painel (sem ids). */
export function resumoDoUso(escritorio, { agora = new Date(), dias = 30 } = {}) {
  const uso = lerUso(escritorio);
  const desde = hojeLocal(new Date(agora.getTime() - (dias - 1) * 86_400_000));
  const hoje = uso[hojeLocal(agora)];
  const periodo = Object.entries(uso).filter(([d]) => d >= desde);
  return { hoje_usd: hoje?.usd || 0, periodo_usd: periodo.reduce((t, [, d]) => t + d.usd, 0), chamadas: periodo.reduce((t, [, d]) => t + d.chamadas, 0), dias };
}
export function esquecerContato(escritorio, contato) {
  const uso = lerUso(escritorio);
  if (!Object.values(uso).some((d) => contato in d.contatos)) return;
  for (const d of Object.values(uso)) delete d.contatos[contato];
  gravar(escritorio, uso);
}
