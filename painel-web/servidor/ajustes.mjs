// Ajustes editáveis pelo painel (pedido do dono, 02/12/2026: "as configurações devem estar mais completas"; padrão das
// Configurações do LíderHub, conhecendomike/referencia-ui/07, 11 e 16). Lista fechada: só o que é política do escritório
// e que o adv já sabe gravar (`adv config` e `adv whatsapp config`). Fica de fora o que mexe em pasta ou chave. Os dados
// do escritório e de quem contrata (endereço, e-mail, CPF do contratado) entraram no Lote B (03/12/2026). Só a advogada grava.
import { ETAPAS } from '../../ferramentas/lib/escritorio/caso.mjs';
import { DONOS } from '../../ferramentas/lib/escritorio/indicadores.mjs';

/** Ajustes do escritório (adv config): campo do painel → opção do adv e como conferir. */
export const AJUSTES_ESCRITORIO = {
  advogado: { opcao: '--advogado', tipo: 'texto', max: 120 },
  oab: { opcao: '--oab', tipo: 'oab' },
  justica: { opcao: '--justica', tipo: 'opcao', opcoes: ['federal', 'estadual'] },
  relatorio_diario: { opcao: '--relatorio-diario', tipo: 'sim_nao' },
  organizar_ao_ligar: { opcao: '--organizar-ao-ligar', tipo: 'sim_nao' },
  backup_manter: { opcao: '--backup-manter', tipo: 'inteiro', min: 1, max: 365 },
  equipe: { opcao: '--equipe', tipo: 'lista', max: 20, maxItem: 60 },
  meta: { opcao: '--meta', tipo: 'por_etapa', min: 0, max: 365 },
  limite: { opcao: '--limite', tipo: 'por_etapa', min: 0, max: 999 },
  bola: { opcao: '--bola', tipo: 'bola' },
};
/** Ajustes do atendimento (adv whatsapp config --campo): o adv confere o valor (dias, horas, opções, números). */
export const AJUSTES_ATENDIMENTO = ['escritorio.nome', 'escritorio.advogada', 'escritorio.cidade_uf', 'escritorio.horario_texto', 'escritorio.consulta_texto',
  'escritorio.link_privacidade', 'escritorio.beneficios',
  'roteiros.ativos', 'roteiros.bpc_idade_minima', 'roteiros.bpc_condicao_unica_adulto', 'horario.dias', 'horario.inicio', 'horario.fim', 'consultas.dias', 'consultas.horarios',
  'consultas.modalidades', 'consultas.antecedencia_dias', 'consultas.janela_dias', 'modelo.id', 'modelo.esforco', 'lembretes.compromissos', 'avaliacao.pedir',
  'limites.teto_dia_usd', 'limites.respostas_por_contato_dia',
  // Lote B (decisão do dono, 03/12/2026): dados do escritório e de quem contrata, só a advogada (a ação já é dela).
  'escritorio.endereco', 'escritorio.email', 'contratado.nome', 'contratado.oab', 'contratado.cpf', 'contratado.cnpj', 'contratado.endereco', 'contratado.email',
  'contratado.foro', 'contratado.guarda_dados', 'contratado.despesas', 'contratado.validade_procuracao', 'contratado.encarregado'];
export const MAX_AJUSTES = 20;

const recusa = (status, code, message) => Object.assign(new Error(message), { status, code });
const linha = (v, nome, max) => {
  const t = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (t.length > max) throw recusa(400, 'campo', `${nome} passa de ${max} caracteres.`);
  if (/[\0]/.test(t)) throw recusa(400, 'campo', `${nome} inválido.`);
  return t;
};

/** Confere um ajuste do escritório e devolve os argumentos do `adv config`. */
export function argumentoDoEscritorio(campo, valor) {
  const a = Object.hasOwn(AJUSTES_ESCRITORIO, campo) ? AJUSTES_ESCRITORIO[campo] : null;
  if (!a) throw recusa(400, 'campo', `Ajuste desconhecido: ${campo}.`);
  let v;
  if (a.tipo === 'texto') { v = linha(valor, 'O nome', a.max); if (!v) throw recusa(400, 'campo', 'Escreva o nome.'); }
  else if (a.tipo === 'oab') {
    const l = (Array.isArray(valor) ? valor : String(valor ?? '').split(',')).map((x) => String(x).trim().toUpperCase()).filter(Boolean);
    if (!l.length || l.length > 5 || !l.every((x) => /^\d{1,7}(-?[A-Z])?\/[A-Z]{2}$/.test(x))) throw recusa(400, 'campo', 'OAB no formato 123456/UF (até 5, separadas por vírgula).');
    v = l.join(',');
  } else if (a.tipo === 'opcao') { v = String(valor ?? ''); if (!a.opcoes.includes(v)) throw recusa(400, 'campo', `Use: ${a.opcoes.join(' ou ')}.`); }
  else if (a.tipo === 'sim_nao') { if (typeof valor !== 'boolean') throw recusa(400, 'campo', 'Use sim ou não.'); v = valor ? 'sim' : 'nao'; }
  else if (a.tipo === 'inteiro') { const n = Number(valor); if (!Number.isInteger(n) || n < a.min || n > a.max) throw recusa(400, 'campo', `Use um número de ${a.min} a ${a.max}.`); v = String(n); }
  else if (a.tipo === 'lista') {
    const l = (Array.isArray(valor) ? valor : String(valor ?? '').split(',')).map((x) => linha(x, 'Cada nome', a.maxItem)).filter(Boolean);
    if (l.length > a.max) throw recusa(400, 'campo', `Até ${a.max} nomes.`);
    if (l.some((x) => x.includes(','))) throw recusa(400, 'campo', 'Nome sem vírgula.');
    v = l.length ? l.join(', ') : 'nenhuma';
  } else {
    // por etapa: { etapa: número | null } (null = sem meta/limite); bola: { etapa: dono }
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw recusa(400, 'campo', 'Valores por etapa inválidos.');
    const pares = Object.entries(valor);
    if (!pares.length || pares.length > ETAPAS.length) throw recusa(400, 'campo', 'Valores por etapa inválidos.');
    v = pares.map(([e, x]) => {
      if (!ETAPAS.includes(e) || e === 'encerrado') throw recusa(400, 'campo', `Etapa desconhecida: ${e}.`);
      if (a.tipo === 'bola') { if (!DONOS.includes(String(x))) throw recusa(400, 'campo', `Bola: ${DONOS.join(', ')}.`); return `${e}=${x}`; }
      if (x === null || x === '') return `${e}=sem`;
      const n = Number(x);
      if (!Number.isInteger(n) || n < a.min || n > a.max) throw recusa(400, 'campo', `Use um número de ${a.min} a ${a.max} (${e}).`);
      return `${e}=${n}`;
    }).join(',');
  }
  return [a.opcao, v];
}

/** Confere um ajuste do atendimento e devolve o texto que vai para `adv whatsapp config --valor`. */
export function valorDoAtendimento(campo, valor) {
  if (!AJUSTES_ATENDIMENTO.includes(campo)) throw recusa(400, 'campo', `Ajuste desconhecido: ${campo}.`);
  if (typeof valor === 'boolean') return valor ? 'sim' : 'nao';
  if (Array.isArray(valor)) return valor.map((x) => linha(x, 'Cada item', 80)).filter(Boolean).join(',');
  if (typeof valor === 'number') return String(valor);
  return linha(valor, 'O texto', 500);
}
