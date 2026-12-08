// Configuração do atendimento por WhatsApp de um escritório: <escritorio>/atendimento/config.json.
// Nada aqui é segredo: tokens e chaves ficam só em variáveis de ambiente do serviço (whatsapp/servico/LEIA-ME.md).
import { ROTEIROS } from './roteiros.mjs';
import { normalizarCanais } from './canais.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';

export const PADRAO = {
  escritorio: {
    nome: '',                       // "Escritório Exemplo (fictício)"
    advogada: '',                   // como o agente se refere a ela: "a Dra. Maria (fictícia)"
    cidade_uf: '',
    endereco: '',
    email: '',
    horario_texto: 'de segunda a sexta, das 8h às 18h',
    link_privacidade: '',
    consulta_texto: '',               // resposta sobre o valor da consulta (vazio: a advogada explica na consulta)
    beneficios: ['aposentadoria', 'BPC/LOAS', 'aposentadoria rural', 'salário-maternidade', 'auxílio por incapacidade', 'pensão por morte'],
  },
  horario: { dias: [1, 2, 3, 4, 5], inicio: '08:00', fim: '18:00' },
  consultas: {
    dias: [1, 2, 3, 4, 5],
    horarios: ['09:00', '10:30', '14:00', '15:30'],
    modalidades: ['presencial', 'video'],
    antecedencia_dias: 1,
    janela_dias: 10,
  },
  modelo: { id: 'claude-sonnet-5-5', esforco: 'medium', fallbacks: true },
  // Teto de gasto do atendimento (lib/atendimento/uso.mjs): por dia, em dólares, e respostas da IA por contato no dia. 0 = sem teto.
  limites: { teto_dia_usd: 10, respostas_por_contato_dia: 40 },
  lembretes: { compromissos: true },  // avisos de perícia, avaliação social, audiência e entrevista rural (7 e 1 dia antes)
  avaliacao: { pedir: false },
  // Roteiros do atendimento (lib/atendimento/roteiros.mjs): quais ligar (vazio = os previdenciários) e os critérios do escritório.
  roteiros: { ativos: [], bpc_idade_minima: 64, bpc_condicao_unica_adulto: true },        // pedir nota de 1 a 5 ao encerrar uma conversa (só com a janela aberta; a pessoa escolhe a cada encerramento)
};

/**
 * Voz da advogada (opcional): como ela fala com o cliente. Entra nas instruções do atendente e `evitar` vira guarda de
 * saída. Os exemplos são mensagens reais dela, ANONIMIZADAS: CPF, telefone e e-mail são recusados aqui.
 */
export const VOZ_PADRAO = { tratamento: '', estilo: '', expressoes: [], evitar: [], exemplos: [] };
export const LIMITES_VOZ = { exemplos: 12, tamanho_exemplo: 600, expressoes: 20, evitar: 30 };
const DADO_PESSOAL = /\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}|[\w.+-]+@[\w-]+\.[\w.]+/;

export function normalizarVoz(voz, arq = 'config.json') {
  const v = { ...VOZ_PADRAO, ...(voz || {}) };
  const texto = (x) => String(x ?? '').trim();
  const lista = (x, nome, max) => {
    const l = (Array.isArray(x) ? x : []).map(texto).filter(Boolean);
    if (l.length > max) throw new ErroAdv(`voz.${nome} em ${arq}: no máximo ${max} itens (tem ${l.length})`);
    return l;
  };
  const exemplos = (Array.isArray(v.exemplos) ? v.exemplos : []).map((e) => ({ situacao: texto(e?.situacao), mensagem: texto(e?.mensagem) })).filter((e) => e.mensagem);
  if (exemplos.length > LIMITES_VOZ.exemplos) throw new ErroAdv(`voz.exemplos em ${arq}: no máximo ${LIMITES_VOZ.exemplos} (tem ${exemplos.length})`);
  for (const e of exemplos) {
    if (e.mensagem.length > LIMITES_VOZ.tamanho_exemplo) throw new ErroAdv(`voz.exemplos em ${arq}: mensagem com mais de ${LIMITES_VOZ.tamanho_exemplo} caracteres ("${e.mensagem.slice(0, 30)}…")`);
    if (DADO_PESSOAL.test(e.mensagem)) throw new ErroAdv(`voz.exemplos em ${arq}: há CPF, telefone ou e-mail ("${e.mensagem.slice(0, 30)}…"); anonimize antes`);
  }
  return { tratamento: texto(v.tratamento), estilo: texto(v.estilo), expressoes: lista(v.expressoes, 'expressoes', LIMITES_VOZ.expressoes), evitar: lista(v.evitar, 'evitar', LIMITES_VOZ.evitar), exemplos };
}

/**
 * Dados de quem contrata (o escritório), para preencher contrato, procurações e termo LGPD: `contratado` em
 * `atendimento/config.json`. Honorários, objeto e demais decisões continuam da advogada (ficam [lacuna] até ela decidir).
 */
export const CONTRATADO_PADRAO = { nome: '', oab: '', cpf: '', cnpj: '', endereco: '', email: '', foro: '', guarda_dados: '', despesas: '', validade_procuracao: '', encarregado: '' };
/**
 * CNPJ (do escritório, quando é sociedade): 12 caracteres e 2 dígitos verificadores, aceitos com ou sem pontuação.
 * Desde julho de 2026 a Receita emite CNPJ alfanumérico (letras A–Z nas 12 primeiras posições; os 2 últimos continuam
 * números). O cálculo é o mesmo módulo 11, com o valor de cada caractere = código ASCII − 48 (0–9 → 0–9, A → 17…).
 * Fonte: Instrução Normativa RFB nº 2.229/2024 e o leiaute do CNPJ alfanumérico da Receita; conferido em 03/12/2026.
 */
export function cnpjValido(texto) {
  const c = String(texto || '').toUpperCase().replace(/[.\/\s-]/g, '');
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1{13}$/.test(c)) return false;
  const dv = (base, pesos) => { const s = [...base].reduce((t, ch, i) => t + (ch.charCodeAt(0) - 48) * pesos[i], 0) % 11; return s < 2 ? 0 : 11 - s; };
  const d1 = dv(c.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dv(c.slice(0, 12) + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return c.slice(12) === `${d1}${d2}`;
}
export function normalizarContratado(c, arq = 'config.json') {
  const v = { ...CONTRATADO_PADRAO, ...(c || {}) };
  const r = Object.fromEntries(Object.keys(CONTRATADO_PADRAO).map((k) => [k, String(v[k] ?? '').trim()]));
  if (r.oab && !/^\d{1,7}\/[A-Za-z]{2}$/.test(r.oab)) throw new ErroAdv(`contratado.oab em ${arq}: use 123456/UF ("${r.oab}")`);
  return r;
}

export const arquivoConfig = (escritorio) => join(escritorio, 'atendimento', 'config.json');

const mesclar = (base, extra) => {
  const r = { ...base };
  for (const [k, v] of Object.entries(extra || {})) r[k] = v && typeof v === 'object' && !Array.isArray(v) ? mesclar(base[k] || {}, v) : v;
  return r;
};

/** Lê a configuração com os padrões; `exigir` confere os campos que o atendimento não pode ter vazios. */
export function lerConfigAtendimento(escritorio, { exigir = true } = {}) {
  const arq = arquivoConfig(escritorio);
  let dados = {};
  if (existsSync(arq)) {
    try { dados = JSON.parse(readFileSync(arq, 'utf8')); } catch (e) { throw new ErroAdv(`Configuração inválida em ${arq}: ${e.message}`); }
  }
  const cfg = mesclar(PADRAO, dados);
  cfg.voz = normalizarVoz(dados.voz, arq);
  cfg.contratado = normalizarContratado(dados.contratado, arq);
  // Canais do WhatsApp (Lote 2): lista conferida; editada só por `adv whatsapp canal` (fora de camposConfig).
  cfg.canais = normalizarCanais(dados.canais, arq);
  if (exigir) {
    const faltam = ['nome', 'advogada', 'cidade_uf'].filter((k) => !cfg.escritorio[k]);
    if (faltam.length) throw new ErroAdv(`Preencha em ${arq}: escritorio.${faltam.join(', escritorio.')} (modelo: whatsapp/config-exemplo.json)`);
  }
  for (const h of [cfg.horario.inicio, cfg.horario.fim, ...cfg.consultas.horarios]) {
    if (!/^\d{2}:\d{2}$/.test(h)) throw new ErroAdv(`Horário "${h}" inválido em ${arq} (use HH:MM)`);
  }
  return cfg;
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
export const OPCOES_CONFIG = {
  'roteiros.ativos': Object.keys(ROTEIROS),
  'modelo.id': ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'],
  'modelo.esforco': ['low', 'medium', 'high'],
  'consultas.modalidades': ['presencial', 'video'],
};
const valorEm = (obj, caminho) => caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

/** Lê "1,2,3", "seg,ter" ou "seg a sex" como dias da semana (0 = domingo). */
export function lerDias(texto) {
  const t = String(texto).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const faixa = t.match(/^(\w{3})\w*\s*a\s*(\w{3})\w*$/);
  if (faixa) {
    const [a, b] = [DIAS.indexOf(faixa[1]), DIAS.indexOf(faixa[2])];
    if (a < 0 || b < 0) throw new ErroAdv(`Dias inválidos: "${texto}"`);
    return Array.from({ length: (b - a + 7) % 7 + 1 }, (_, i) => (a + i) % 7);
  }
  return t.split(/[,\s]+/).filter(Boolean).map((x) => {
    const n = /^\d$/.test(x) ? Number(x) : DIAS.indexOf(x.slice(0, 3));
    if (!(n >= 0 && n <= 6)) throw new ErroAdv(`Dia inválido: "${x}" (use seg, ter… ou 0 a 6)`);
    return n;
  });
}
export const diasEmTexto = (dias) => dias.map((d) => DIAS[d]).join(', ');

/**
 * Muda um campo de <escritorio>/atendimento/config.json (`escritorio.nome`, `horario.inicio`, `consultas.dias`…).
 * O tipo vem do padrão: texto, número, sim/não, lista (separada por vírgula) ou dias da semana. Confere a configuração
 * inteira antes de gravar.
 */
export function alterarConfigAtendimento(escritorio, campo, valorTexto) {
  return alterarCamposAtendimento(escritorio, [[campo, valorTexto]])[0];
}

/** Converte o texto de um campo no valor gravado (tipo pelo padrão) e confere o que dá para conferir sozinho. */
function valorDoCampo(campo, valorTexto) {
  // Dados de quem contrata (contrato, procurações, termo LGPD): Lote B, a advogada edita pelo painel (texto simples).
  const doContratado = /^contratado\.([a-z_]+)$/.exec(campo);
  const padrao = doContratado ? (Object.hasOwn(CONTRATADO_PADRAO, doContratado[1]) ? '' : undefined) : valorEm(PADRAO, campo);
  if (padrao === undefined || (typeof padrao === 'object' && !Array.isArray(padrao))) {
    throw new ErroAdv(`Campo "${campo}" não existe`, { campos: camposConfig() });
  }
  const t = String(valorTexto ?? '').trim();
  if (campo === 'contratado.cnpj' && t && !cnpjValido(t)) throw new ErroAdv(`CNPJ inválido: "${t}" (14 caracteres; confira os dígitos verificadores)`);
  let valor;
  if (campo.endsWith('.dias')) valor = lerDias(t);
  else if (Array.isArray(padrao)) valor = t.split(',').map((x) => x.trim()).filter(Boolean);
  else if (typeof padrao === 'boolean') {
    if (!/^(sim|nao|não|true|false)$/i.test(t)) throw new ErroAdv('Use sim ou não');
    valor = /^(sim|true)$/i.test(t);
  } else if (typeof padrao === 'number') {
    valor = Number(t);
    if (!Number.isInteger(valor) || valor < 0 || valor > 365) throw new ErroAdv(`Número inválido: "${t}"`);
  } else valor = t;
  if (campo === 'roteiros.bpc_idade_minima' && (valor < 18 || valor > 65)) throw new ErroAdv('A idade mínima do BPC do escritório vai de 18 a 65 anos');
  const opcoes = OPCOES_CONFIG[campo];
  if (opcoes && ![valor].flat().every((v) => opcoes.includes(v))) throw new ErroAdv(`Use: ${opcoes.join(', ')}`);
  return valor;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
/**
 * Conferências de quem grava (auditoria de 05/12/2026): hora que existe (não "25:99") e o fim do horário da equipe depois
 * do início. Ficam fora da leitura para uma configuração antiga não derrubar o atendimento.
 */
export function conferirAoGravar(cfg) {
  for (const [nome, h] of [['O início do horário da equipe', cfg.horario.inicio], ['O fim do horário da equipe', cfg.horario.fim], ...cfg.consultas.horarios.map((x) => ['O horário de consulta', x])]) {
    if (!HORA.test(h)) throw new ErroAdv(`${nome} "${h}" não existe (use de 00:00 a 23:59)`);
  }
  if (cfg.horario.inicio >= cfg.horario.fim) throw new ErroAdv(`O fim do horário da equipe (${cfg.horario.fim}) precisa vir depois do início (${cfg.horario.inicio})`);
}

/**
 * Muda um ou mais campos de <escritorio>/atendimento/config.json de uma vez (`escritorio.nome`, `horario.inicio`,
 * `consultas.dias`…): converte cada um, confere a configuração inteira e só então grava; se algo falha, nada muda.
 * Juntos porque início e fim do horário dependem um do outro (mover 08–18 para 19–22 campo a campo passaria por 19–18).
 */
export function alterarCamposAtendimento(escritorio, pares) {
  if (!pares.length) throw new ErroAdv('Nada para gravar');
  const conv = pares.map(([campo, texto]) => ({ campo, valor: valorDoCampo(campo, texto) }));
  const arq = arquivoConfig(escritorio);
  const atual = existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : {};
  const novo = JSON.parse(JSON.stringify(atual));
  for (const { campo, valor } of conv) {
    const partes = campo.split('.');
    let o = novo;
    for (const k of partes.slice(0, -1)) o = o[k] ??= {};
    o[partes.at(-1)] = valor;
  }
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(arq, JSON.stringify(novo, null, 2) + '\n');
  try { conferirAoGravar(lerConfigAtendimento(escritorio, { exigir: false })); } catch (e) { writeFileSync(arq, JSON.stringify(atual, null, 2) + '\n'); throw e; }
  return conv;
}

/** Todos os campos editáveis, na ordem da configuração. */
export function camposConfig(obj = PADRAO, prefixo = '') {
  return Object.entries(obj).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? camposConfig(v, `${prefixo}${k}.`) : [`${prefixo}${k}`]));
}
