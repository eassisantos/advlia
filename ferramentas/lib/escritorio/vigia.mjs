// Vigia automática do escritório: roda por agendamento (systemd/cron, na conta com os dados reais) e também à mão.
//  - intimações: DJEN por OAB; cada comunicação nova ligada a um caso abre um prazo PROVISÓRIO (o mais curto
//    genérico, conservador) a conferir; sem caso vira alerta.
//  - movimentos: DataJud dos processos judiciais dos casos ativos; movimento relevante novo vira anotação e alerta.
//    Na primeira consulta de um processo só grava a linha de base (sem alertas).
//  - prazos: prazo interno chegou sem conferência, último dia útil do fatal, prazo vencido em aberto, provisório a conferir.
// Só leitura de fontes públicas; nada protocola nem envia. Os alertas ficam em <escritorio>/vigia/alertas.jsonl.
//  - agenda: perícia, avaliação social e audiência com data no texto da intimação ou do movimento entram na agenda do
//    caso como A CONFIRMAR (nenhum aviso ao cliente sai antes da confirmação).
// Fonte única: MOVIMENTOS_RELEVANTES, PRAZO_PROVISORIO, ALERTAS_DE_PRAZO e ATOS_AGENDA = referencias/vigia.md (o teste `vigia` compara).
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { listarCasos, lerCaso, registrarPrazo, anotar, gravarJson, agendar, alterarCaso } from './caso.mjs';
import { ErroAdv } from '../nucleo/erro.mjs';
import { contarPrazo, criarCalendario, PRAZOS_COMUNS } from './prazos.mjs';
import { lerNumeroCnj } from '../nucleo/cnj.mjs';
import { paraDia, hojeLocal } from '../nucleo/datas.mjs';

/** Prazo aberto para intimação nova até a advogada conferir o prazo real (o genérico mais curto do CPC). */
export const PRAZO_PROVISORIO = 'manifestacao_generica';

/** Movimentos do DataJud que merecem alerta (pelo nome do movimento; conferido com a TPU do CNJ em 27/11/2026). */
export const MOVIMENTOS_RELEVANTES = [
  { id: 'sentenca', rotulo: 'Sentença', nivel: 'alto', padrao: /senten[çc]a|julgad[oa]s? (im)?procedente|proced[êe]ncia|homologa/i, acao: 'ler a sentença e avaliar recurso (o prazo corre pela intimação no DJEN)' },
  { id: 'acordao', rotulo: 'Acórdão', nivel: 'alto', padrao: /ac[óo]rd[ãa]o|provimento|n[ãa]o[- ]provimento|negad[oa] provimento/i, acao: 'ler o acórdão e avaliar recurso' },
  { id: 'transito', rotulo: 'Trânsito em julgado', nivel: 'alto', padrao: /tr[âa]nsit/i, acao: 'iniciar o cumprimento: implantação do benefício e cálculo dos atrasados' },
  { id: 'pericia', rotulo: 'Perícia', nivel: 'alto', padrao: /per[íi]cia|perito|laudo/i, acao: 'confirmar data e local, agendar e avisar o cliente' },
  { id: 'audiencia', rotulo: 'Audiência', nivel: 'alto', padrao: /audi[êe]ncia/i, acao: 'confirmar data, preparar testemunhas e avisar o cliente' },
  { id: 'pagamento', rotulo: 'RPV ou precatório', nivel: 'medio', padrao: /requisi[çc][ãa]o de pequeno valor|\brpv\b|precat[óo]rio|alvar[áa]|levantamento/i, acao: 'conferir valor, calcular repasse e avisar o cliente' },
  { id: 'citacao', rotulo: 'Citação do INSS', nivel: 'medio', padrao: /cita[çc][ãa]o/i, acao: 'acompanhar a contestação' },
  { id: 'intimacao', rotulo: 'Intimação expedida', nivel: 'medio', padrao: /intima[çc][ãa]o|expedi[çc][ãa]o de (comunica|intima)/i, acao: 'conferir a intimação no DJEN e o prazo' },
];

/** Alertas de prazo (a vigia de prazos). */
export const ALERTAS_DE_PRAZO = {
  interno_sem_conferencia: 'prazo interno chegou e o prazo não tem dupla conferência',
  ultimo_dia_util: 'último dia útil antes do fatal (ou o próprio fatal)',
  vencido_em_aberto: 'fatal passou e o prazo não foi marcado como cumprido',
  provisorio: 'prazo provisório de intimação: conferir o prazo real na publicação',
};

/** Atos com data que viram compromisso na agenda (a ordem importa: avaliação social antes de perícia). */
export const ATOS_AGENDA = [
  { tipo: 'avaliacao_social', rotulo: 'Avaliação social', padrao: /avalia[çc][ãa]o social|estudo social|per[íi]cia social|assistente social/i },
  { tipo: 'pericia_medica', rotulo: 'Perícia', padrao: /per[íi]cia|exame pericial/i },
  { tipo: 'audiencia', rotulo: 'Audiência', padrao: /audi[êe]ncia/i },
];
const MESES = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Datas de atos no texto: "perícia médica designada para 15/12/2026, às 9h30" → { tipo, data, hora }.
 * Procura a data até 200 caracteres depois do nome do ato e a hora logo depois da data. Só datas depois de `hoje`.
 */
export function datasDeAtos(texto, hoje) {
  const t = semAcento(String(texto || '')).replace(/\s+/g, ' ');
  const achados = new Map();
  for (const ato of ATOS_AGENDA) {
    const re = new RegExp(semAcento(ato.padrao.source), 'gi');
    for (const m of t.matchAll(re)) {
      const janela = t.slice(m.index, m.index + 200);
      const d = janela.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/) || janela.match(/(\d{1,2}) de ([a-z]+) de (\d{4})/i);
      if (!d) continue;
      const mes = /^\d+$/.test(d[2]) ? Number(d[2]) : MESES[d[2].toLowerCase()];
      const data = `${d[3]}-${String(mes).padStart(2, '0')}-${String(Number(d[1])).padStart(2, '0')}`;
      if (!mes || mes > 12 || Number(d[1]) < 1 || Number(d[1]) > 31 || data <= hoje) continue;
      const depois = janela.slice(janela.indexOf(d[0]) + d[0].length, janela.indexOf(d[0]) + d[0].length + 30);
      const h = depois.match(/^\D{0,12}?(\d{1,2})\s*(?:h|:)\s*(\d{2})?/i);
      const hora = h && Number(h[1]) < 24 ? `${String(Number(h[1])).padStart(2, '0')}:${h[2] || '00'}` : '';
      const chave = `${data}|${ato.tipo}`;
      const ja = [...achados.values()].some((x) => x.data === data);
      if (!achados.has(chave) && !ja) achados.set(chave, { tipo: ato.tipo, rotulo: ato.rotulo, data, hora });
    }
  }
  return [...achados.values()];
}

/** Lança na agenda do caso como A CONFIRMAR (não mexe em compromisso que já existe na mesma data). Devolve alertas. */
function lancarNaAgenda(pasta, atos, origem) {
  const caso = lerCaso(pasta);
  const id = pasta.split(/[\\/]/).pop();
  const alertas = [];
  for (const a of atos) {
    if ((caso.agenda || []).some((e) => e.data === a.data && (e.tipo === a.tipo || !e.a_confirmar))) continue;
    agendar(pasta, { tipo: a.tipo, data: a.data, hora: a.hora, local: '', descricao: `A CONFIRMAR — lido ${origem}`, a_confirmar: true, origem });
    anotar(pasta, { tipo: 'agenda', por: 'vigia', texto: `${a.rotulo} lançada na agenda para ${br(a.data)}${a.hora ? ` às ${a.hora}` : ''} (a confirmar; ${origem})` });
    alertas.push({ chave: `agenda:${id}:${a.tipo}:${a.data}`, tipo: 'agenda', nivel: 'alto', caso: id, texto: `${caso.apelido || id}: ${a.rotulo.toUpperCase()} em ${br(a.data)}${a.hora ? ` às ${a.hora}` : ''} lançada na agenda A CONFIRMAR (${origem}). Confira a data e o local e confirme.` });
  }
  return alertas;
}

const DIR = (escritorio) => join(escritorio, 'vigia');
const ARQ_ESTADO = (escritorio) => join(DIR(escritorio), 'estado.json');
export const ARQ_ALERTAS = (escritorio) => join(DIR(escritorio), 'alertas.jsonl');
const ARQ_MOVIMENTOS = (caso) => join(caso, 'adv', 'movimentos.json');

const lerJson = (arq, padrao) => { try { return JSON.parse(readFileSync(arq, 'utf8')); } catch { return padrao; } };
const br = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
const apelido = (pasta) => { try { return lerCaso(pasta).apelido || pasta.split(/[\\/]/).pop(); } catch { return pasta.split(/[\\/]/).pop(); } };

/** Estado da vigia (comunicações já vistas e alertas já dados), para não repetir. */
export function lerEstado(escritorio) {
  const e = lerJson(ARQ_ESTADO(escritorio), {});
  return { intimacoes_vistas: e.intimacoes_vistas || [], alertados: e.alertados || {}, ultima: e.ultima || {}, rodou: e.rodou || {} };
}
/** Marca uma execução da rotina: a última (`ultima`) e as 60 mais recentes (`rodou`, para "quantas vezes em 7 dias"). */
function marcar(estado, nome, agora) {
  const em = new Date(agora).toISOString();
  estado.ultima[nome] = em;
  estado.rodou = estado.rodou || {};
  estado.rodou[nome] = [...(estado.rodou[nome] || []), em].slice(-60);
}
function gravarEstado(escritorio, e) {
  e.intimacoes_vistas = e.intimacoes_vistas.slice(-3000);
  const limite = Object.entries(e.alertados).sort((a, b) => String(b[1]).localeCompare(String(a[1]))).slice(0, 3000);
  e.alertados = Object.fromEntries(limite);
  mkdirSync(DIR(escritorio), { recursive: true });
  writeFileSync(ARQ_ESTADO(escritorio), JSON.stringify(e, null, 2) + '\n');
}

/** Registra os alertas novos (os de chave já dada são descartados). Devolve só os novos. */
function emitir(escritorio, estado, alertas, agora) {
  const novos = alertas.filter((a) => !estado.alertados[a.chave]);
  if (!novos.length) return [];
  mkdirSync(DIR(escritorio), { recursive: true });
  const em = new Date(agora).toISOString();
  for (const a of novos) {
    estado.alertados[a.chave] = em;
    appendFileSync(ARQ_ALERTAS(escritorio), JSON.stringify({ em, ...a }) + '\n');
  }
  return novos.map((a) => ({ em, ...a }));
}

/** Registra alertas de outras rotinas (backup, lembretes) com a mesma regra de não repetir; `ultima` marca a execução. */
export function alertar(escritorio, alertas, { agora = Date.now(), ultima = '' } = {}) {
  const estado = lerEstado(escritorio);
  const novos = emitir(escritorio, estado, alertas, agora);
  if (ultima) marcar(estado, ultima, agora);
  gravarEstado(escritorio, estado);
  return novos;
}

/** Alertas registrados desde `desde` (ISO), o mais recente primeiro. */
export function lerAlertas(escritorio, { desde = '' } = {}) {
  if (!escritorio || !existsSync(ARQ_ALERTAS(escritorio))) return [];
  return readFileSync(ARQ_ALERTAS(escritorio), 'utf8').split('\n').filter(Boolean)
    .map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((a) => a && (!desde || a.em >= desde))
    .reverse();
}

/** Resumo de uma comunicação do DJEN para avisos e anotações. */
const resumoDaIntimacao = (c) => `${c.tribunal || ''} ${c.processo || ''} — ${c.tipo || 'comunicação'}, disponibilizada ${br(c.disponibilizacao)}`.trim();
/** O que fica guardado no aviso de intimação SEM CASO para ligá-la depois (o texto limitado: só para achar perícia e audiência). */
const dadosDaIntimacao = (c, id) => ({ id, processo: String(c.processo || ''), tribunal: String(c.tribunal || ''), tipo: String(c.tipo || ''),
  disponibilizacao: String(c.disponibilizacao || ''), texto: String(c.texto || '').slice(0, 4000) });

/**
 * Intimação de um caso: prazo PROVISÓRIO (o genérico mais curto, até a conferência), anotação, atos com data na agenda
 * (a confirmar) e o aviso. Vale para a vigia e para a intimação SEM CASO ligada depois (`ligarIntimacao`).
 */
function tratarIntimacaoDoCaso(pasta, c, id, { calendario, agora, ligadaPor = '' }) {
  const regra = PRAZOS_COMUNS[PRAZO_PROVISORIO];
  const resumo = resumoDaIntimacao(c);
  let venc = '';
  try { venc = contarPrazo({ disponibilizacao: c.disponibilizacao, dias: regra.dias, contagem: regra.contagem, calendario }).vencimento; } catch { /* sem data */ }
  const ja = (lerCaso(pasta).prazos || []).some((p) => String(p.intimacao_id || '') === id);
  if (venc && !ja) {
    registrarPrazo(pasta, {
      descricao: `PROVISÓRIO — intimação ${c.tribunal || ''} de ${br(c.disponibilizacao)} (${c.tipo || 'comunicação'}): conferir o prazo real`.replace(/\s+/g, ' '),
      vencimento: venc,
      origem: `DJEN id ${id}; prazo provisório de ${regra.dias} dias ${regra.contagem === 'uteis' ? 'úteis' : 'corridos'} (${regra.fonte}) até a conferência`,
      provisorio: true,
      intimacao_id: id,
    });
  }
  anotar(pasta, { tipo: 'intimacao', por: ligadaPor || 'vigia', texto: `Intimação no DJEN${ligadaPor ? ' (ligada ao caso pelo painel)' : ''}: ${resumo}${venc ? `; prazo provisório até ${br(venc)}` : ''}` });
  return [
    ...lancarNaAgenda(pasta, datasDeAtos(c.texto, new Date(agora).toLocaleDateString('sv')), `na intimação do DJEN de ${br(c.disponibilizacao)}`),
    { chave: ligadaPor ? `intimacao-ligada:${id}` : `intimacao:${id}`, tipo: 'intimacao', nivel: 'alto', caso: pasta.split(/[\\/]/).pop(), ...(ligadaPor ? { ligada: id, por: ligadaPor } : {}),
      texto: `${apelido(pasta)}: intimação ${ligadaPor ? `ligada ao caso por ${ligadaPor}` : 'nova'} (${resumo}). Prazo PROVISÓRIO até ${br(venc) || '?'}: confira o prazo real.` },
  ];
}

/** Intimações SEM CASO já ligadas a um caso (pelo id da comunicação), para saírem da lista de pendentes. */
export function intimacoesLigadas(escritorio) {
  return new Set(lerAlertas(escritorio).filter((a) => a.ligada).map((a) => String(a.ligada)));
}

/**
 * Liga ao caso uma intimação que a vigia achou SEM CASO: vincula o processo ao caso (para as próximas virem ligadas) e
 * faz o que a vigia teria feito (prazo PROVISÓRIO, anotação, agenda, aviso). Não liga duas vezes.
 */
export function ligarIntimacao(escritorio, { id, caso, por = '', config = {}, agora = Date.now() } = {}) {
  id = String(id || '');
  const aviso = lerAlertas(escritorio).find((a) => a.chave === `intimacao:${id}` && !a.caso);
  if (!aviso) throw new ErroAdv(`Intimação sem caso não encontrada: ${id}`);
  if (!aviso.intimacao) throw new ErroAdv('Este aviso é anterior à ligação pelo painel e não guardou a intimação: vincule o processo (adv caso processo) e lance o prazo (adv caso prazo).');
  if (intimacoesLigadas(escritorio).has(id)) throw new ErroAdv('Esta intimação já foi ligada a um caso.');
  const pasta = join(escritorio, 'casos', String(caso || '').split(/[\\/]/).pop());
  if (!caso || !existsSync(join(pasta, 'caso.json'))) throw new ErroAdv(`Caso não encontrado: ${caso}`);
  const c = aviso.intimacao;
  let num = null;
  try { num = lerNumeroCnj(c.processo); } catch { /* número fora do padrão: liga sem vincular */ }
  if (num) {
    alterarCaso(pasta, (k) => {
      if ((k.processos || []).some((p) => { try { return lerNumeroCnj(p.numero).numero === num.numero; } catch { return false; } })) return;
      k.processos = [...(k.processos || []), { numero: num.formatado, tipo: 'judicial', tribunal: num.tribunal || '' }];
    });
  }
  const calendario = criarCalendario({ justica: config.justica || 'federal', feriadosExtras: config.feriadosExtras || [] });
  const estado = lerEstado(escritorio);
  const novos = emitir(escritorio, estado, tratarIntimacaoDoCaso(pasta, c, id, { calendario, agora, ligadaPor: por || 'painel' }), agora);
  gravarEstado(escritorio, estado);
  const prazo = (lerCaso(pasta).prazos || []).find((p) => String(p.intimacao_id || '') === id) || null;
  return { caso: pasta.split(/[\\/]/).pop(), processo_vinculado: num?.formatado || '', prazo: prazo ? { vencimento: prazo.vencimento, provisorio: true } : null, novos };
}

/**
 * Intimações: recebe as comunicações do DJEN já ligadas aos casos (`ligarIntimacoes`) e trata só as novas.
 * Caso ligado: abre prazo PROVISÓRIO (sem conferência) e anota; sem caso: alerta para ligar ou criar o caso.
 */
export function vigiarIntimacoes(escritorio, itens, { config = {}, agora = Date.now(), soMarcar = false } = {}) {
  const estado = lerEstado(escritorio);
  const vistas = new Set(estado.intimacoes_vistas);
  const calendario = criarCalendario({ justica: config.justica || 'federal', feriadosExtras: config.feriadosExtras || [] });
  const alertas = [];
  for (const c of itens) {
    const id = String(c.id ?? c.hash);
    if (vistas.has(id)) continue;
    vistas.add(id);
    estado.intimacoes_vistas.push(id);
    if (soMarcar) continue;
    if (!c.caso) {
      // Os dados da comunicação vão no aviso: "Ligar a um caso" (ligarIntimacao) abre depois o mesmo prazo provisório.
      alertas.push({ chave: `intimacao:${id}`, tipo: 'intimacao', nivel: 'alto', caso: null, texto: `Intimação SEM CASO: ${resumoDaIntimacao(c)}. Ligue a um caso ou crie o caso.`,
        intimacao: dadosDaIntimacao(c, id) });
      continue;
    }
    alertas.push(...tratarIntimacaoDoCaso(c.caso, c, id, { calendario, agora }));
  }
  const novos = emitir(escritorio, estado, alertas, agora);
  marcar(estado, 'intimacoes', agora);
  gravarEstado(escritorio, estado);
  return { verificadas: itens.length, novos };
}

/** Movimento → regra relevante (ou null). */
export const classificarMovimento = (m) => MOVIMENTOS_RELEVANTES.find((r) => r.padrao.test(`${m.nome || ''} ${(m.complementos || []).join(' ')}`)) || null;

/**
 * Movimentos: para cada processo judicial dos casos ativos, consulta (função injetada, para teste e rede) e compara
 * com `<caso>/adv/movimentos.json`. Primeira consulta: só a linha de base.
 */
export async function vigiarMovimentos(escritorio, { consultar, agora = Date.now() } = {}) {
  const estado = lerEstado(escritorio);
  const alertas = [];
  const erros = [];
  let processos = 0;
  for (const pasta of listarCasos(escritorio)) {
    const caso = lerCaso(pasta);
    if (caso.etapa === 'encerrado') continue;
    const salvos = lerJson(ARQ_MOVIMENTOS(pasta), {});
    let mudou = false;
    for (const proc of caso.processos || []) {
      if (proc.tipo === 'administrativo') continue;
      let numero;
      try { numero = lerNumeroCnj(proc.numero).formatado; } catch { continue; }
      processos++;
      let r;
      try { r = await consultar(numero, proc.tribunal); } catch (e) { erros.push(`${numero}: ${e.message}`); continue; }
      if (!r?.encontrado) continue;
      const movs = r.instancias.flatMap((i) => i.movimentos.map((m) => ({ ...m, grau: i.grau })));
      const chave = (m) => `${m.data}|${m.codigo}|${m.nome}`;
      const antes = salvos[numero];
      const vistos = new Set(antes?.vistos || []);
      const novosMovs = antes ? movs.filter((m) => !vistos.has(chave(m))) : [];
      for (const m of novosMovs.sort((a, b) => String(a.data).localeCompare(String(b.data)))) {
        const regra = classificarMovimento(m);
        if (!regra) continue;
        anotar(pasta, { tipo: 'movimento', por: 'vigia', data: m.data || undefined, texto: `${regra.rotulo} (DataJud, ${numero}): ${m.nome}${m.complementos?.length ? ` — ${m.complementos.join(', ')}` : ''}. Próximo passo: ${regra.acao}` });
        alertas.push(...lancarNaAgenda(pasta, datasDeAtos(`${m.nome} ${(m.complementos || []).join(' ')}`, new Date(agora).toLocaleDateString('sv')), `no movimento do DataJud de ${br(m.data)}`));
        alertas.push({ chave: `mov:${numero}:${chave(m)}`, tipo: 'movimento', nivel: regra.nivel, caso: pasta.split(/[\\/]/).pop(), texto: `${caso.apelido || pasta.split(/[\\/]/).pop()}: ${regra.rotulo.toUpperCase()} em ${br(m.data)} (${numero}). ${regra.acao[0].toUpperCase()}${regra.acao.slice(1)}.` });
      }
      salvos[numero] = { consultado_em: new Date(agora).toISOString(), vistos: [...new Set([...vistos, ...movs.map(chave)])].slice(-500) };
      mudou = true;
    }
    if (mudou) gravarJson(ARQ_MOVIMENTOS(pasta), salvos);
  }
  const novos = emitir(escritorio, estado, alertas, agora);
  marcar(estado, 'movimentos', agora);
  gravarEstado(escritorio, estado);
  return { processos, novos, erros };
}

/** Dias úteis de `de` (exclusive) até `ate` (inclusive); 0 quando `ate` é hoje, negativo se passou. */
function diasUteisAte(de, ate, calendario) {
  const a = paraDia(de), b = paraDia(ate);
  if (b < a) return -1;
  let n = 0;
  for (let d = a + 1; d <= b; d++) {
    const iso = new Date(d * 86_400_000).toISOString().slice(0, 10);
    if (calendario.util(iso)) n++;
  }
  return n;
}

/** Prazos: interno sem conferência, último dia útil, vencido em aberto, provisório. Um alerta por prazo e por dia. */
export function vigiarPrazos(escritorio, { data = hojeLocal(), config = {}, agora = Date.now() } = {}) {
  const estado = lerEstado(escritorio);
  const alertas = [];
  let verificados = 0;
  for (const pasta of listarCasos(escritorio)) {
    const caso = lerCaso(pasta);
    if (caso.etapa === 'encerrado') continue;
    const id = pasta.split(/[\\/]/).pop();
    for (const p of (caso.prazos || []).filter((x) => !x.cumprido)) {
      verificados++;
      const calendario = criarCalendario({ justica: p.justica || config.justica || 'federal', feriadosExtras: config.feriadosExtras || [] });
      const base = { tipo: 'prazo', caso: id };
      const nome = `${caso.apelido || id}: ${p.descricao}`;
      const k = (t) => `prazo:${id}:${p.descricao}:${p.vencimento}:${t}:${data}`;
      if (p.vencimento < data) {
        alertas.push({ ...base, chave: k('vencido'), nivel: 'alto', texto: `${nome} — fatal ${br(p.vencimento)} PASSOU e o prazo está em aberto. Se foi cumprido, marque CUMPRIDO.` });
        continue;
      }
      const uteis = diasUteisAte(data, p.vencimento, calendario);
      if (uteis <= 1) alertas.push({ ...base, chave: k('ultimo'), nivel: 'alto', texto: `${nome} — ${uteis === 0 ? 'o fatal é HOJE' : `último dia útil antes do fatal (${br(p.vencimento)})`}.` });
      if (p.interno && p.interno <= data && !p.conferido_por) alertas.push({ ...base, chave: k('interno'), nivel: 'alto', texto: `${nome} — prazo interno (${br(p.interno)}) chegou SEM dupla conferência.` });
      if (p.provisorio && !p.conferido_por) alertas.push({ ...base, chave: k('provisorio'), nivel: 'medio', texto: `${nome} — prazo provisório: confira o prazo real na intimação e lance o correto.` });
    }
  }
  const novos = emitir(escritorio, estado, alertas, agora);
  marcar(estado, 'prazos', agora);
  gravarEstado(escritorio, estado);
  return { verificados, novos };
}

// ---------------------------------------------------------------------------------------------------------------
// Vigia de direitos: datas que criam ou destroem direito do cliente. Fonte única com referencias/vigia.md.
// Conferido no Planalto em 27/11/2026 (Lei 8.213 arts. 60, 103 e 109; Decreto 3.048 art. 78; Lei 8.742 art. 21;
// Decreto 6.214 art. 12). Não lida: Lei 15.371/2026, anotada na página da Lei 8.213 — conferir.

/** Marcos de cada data (dias antes do alvo em que avisa) e a fonte. */
export const DATAS_DO_DIREITO = {
  aposentadoria: { rotulo: 'Direito à aposentadoria', selo: 'APOSENTAR', marcos: [30, 0], fonte: 'adv/calculo.json (adv planejar), projeção com contribuição contínua' },
  decadencia: { rotulo: 'Decadência da revisão', selo: 'DECADÊNCIA', marcos: [180, 90, 30, 0], fonte: 'Lei 8.213/91, art. 103, caput (10 anos; inciso I: do dia 1º do mês seguinte ao da 1ª prestação; inciso II: da ciência do indeferimento, vide ADI 6096)' },
  prescricao: { rotulo: 'Prescrição das parcelas', selo: 'PRESCRIÇÃO', marcos: [180, 90, 30, 0], fonte: 'Lei 8.213/91, art. 103, parágrafo único (5 anos de cada parcela)' },
  cessacao: { rotulo: 'Cessação do auxílio por incapacidade', selo: 'CESSAÇÃO', marcos: [30, 15, 0], fonte: 'Lei 8.213/91, art. 60, §§ 8º e 9º; Decreto 3.048/99, art. 78, §§ 2º e 4º (sem data fixada: 120 dias, salvo pedido de prorrogação)' },
  revisao_bpc: { rotulo: 'Revisão bienal do BPC', selo: 'REV. BPC', marcos: [60, 30], fonte: 'Lei 8.742/93, art. 21, caput (a cada 2 anos; dispensas nos §§ 5º e 6º)' },
  cadunico: { rotulo: 'Atualização do CadÚnico', selo: 'CADÚNICO', marcos: [60, 30, 0], fonte: 'Decreto 6.214/07, art. 12, § 2º (atualizado há no máximo 24 meses; redação do Decreto 12.534/2025)' },
  procuracao: { rotulo: 'Procuração com mais de 12 meses', selo: 'PROCURAÇÃO', marcos: [30, 0], fonte: 'política do escritório; o limite de 12 meses da Lei 8.213/91, art. 109, vale para o mandato de quem recebe o benefício, não para a procuração da advogada' },
};
const ETAPAS_ANTES_DO_PROTOCOLO = ['contato', 'triagem', 'viabilidade', 'contratacao', 'documentos', 'calculo', 'estrategia', 'pesquisa', 'redacao', 'revisao'];
const somar = (iso, { anos = 0, meses = 0, dias = 0 }) => {
  const [a, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(a + anos, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, ultimo));
  t.setUTCDate(t.getUTCDate() + dias);
  return t.toISOString().slice(0, 10);
};

/** Marco alcançado hoje (o mais próximo do alvo), ou null se ainda está longe. */
function marcoDe(alvo, data, marcos) {
  const faltam = paraDia(alvo) - paraDia(data);
  const atingidos = marcos.filter((m) => faltam <= m);
  if (!atingidos.length) return null;
  return { marco: Math.min(...atingidos), faltam };
}
const quandoTxt = (faltam) => (faltam < 0 ? `passou há ${-faltam} dia(s)` : faltam === 0 ? 'é HOJE' : `faltam ${faltam} dia(s)`);

/** Primeira data em que o cliente cumpre alguma regra, no cálculo do caso (cenário reconhecido; o pretendido como nota). */
export function dataDoDireito(calculo) {
  const melhor = (cen) => {
    let r = null;
    for (const x of cen?.regras || []) {
      const d = x.cumpre ? (String(x.quando || '').match(/\d{4}-\d{2}-\d{2}/)?.[0] || cen.referencia) : /^\d{4}-\d{2}-\d{2}$/.test(x.quando || '') ? x.quando : null;
      if (d && (!r || d < r.data)) r = { data: d, regra: x.nome || x.regra, ja: Boolean(x.cumpre) };
    }
    return r;
  };
  return { reconhecido: melhor(calculo?.reconhecido), pretendido: melhor(calculo?.pretendido), referencia: calculo?.reconhecido?.referencia || calculo?.pretendido?.referencia || '' };
}

/**
 * Direitos: para cada caso ativo, as datas de DATAS_DO_DIREITO que chegaram a um marco. Um alerta por caso, tipo,
 * data-alvo e marco (não repete). Os dados vêm de `beneficio` e `contrato` do caso.json e de adv/calculo.json.
 */
export function vigiarDireitos(escritorio, { data = new Date().toLocaleDateString('sv'), agora = Date.now() } = {}) {
  const alertas = [];
  let casos = 0;
  for (const pasta of listarCasos(escritorio)) {
    const caso = lerCaso(pasta);
    if (caso.etapa === 'encerrado') continue;
    casos++;
    const id = pasta.split(/[\\/]/).pop();
    const nome = caso.apelido || id;
    const b = caso.beneficio || {};
    const avisar = (tipo, alvo, texto, nivel = 'alto', extra = '') => {
      const def = DATAS_DO_DIREITO[tipo];
      const m = marcoDe(alvo, data, def.marcos);
      if (!m) return;
      alertas.push({ chave: `direito:${id}:${tipo}:${alvo}:${m.marco}${extra}`, tipo: 'direito', selo: def.selo, nivel, caso: id, texto: `${nome}: ${texto} (${br(alvo)}, ${quandoTxt(m.faltam)}). Fonte: ${def.fonte}.` });
    };
    // 1. Aposentadoria: a data provável chegou ou chega em 30 dias (só antes do protocolo).
    if (ETAPAS_ANTES_DO_PROTOCOLO.includes(caso.etapa) && existsSync(join(pasta, 'adv', 'calculo.json'))) {
      const d = dataDoDireito(lerJson(join(pasta, 'adv', 'calculo.json'), {}));
      const r = d.reconhecido || d.pretendido;
      if (r) {
        const nota = d.pretendido && d.reconhecido && d.pretendido.data < d.reconhecido.data ? ` Com o tempo pretendido: ${br(d.pretendido.data)}.` : !d.reconhecido ? ' Só no cenário pretendido (depende de reconhecer tempo).' : '';
        avisar('aposentadoria', r.data, `${r.ja ? 'JÁ CUMPRE' : 'passa a cumprir'} "${r.regra}" — reabrir o caso e pedir na melhor data (reafirmação da DER); confira o cálculo de ${br(d.referencia)}.${nota}`);
      }
    }
    // 2. Decadência (10 anos): da 1ª prestação (inciso I) ou da ciência do indeferimento (inciso II, ADI 6096).
    if (b.primeira_prestacao) {
      const inicio = somar(b.primeira_prestacao.slice(0, 8) + '01', { meses: 1 });
      avisar('decadencia', somar(inicio, { anos: 10, dias: -1 }), `prazo para pedir a REVISÃO do benefício${b.nb ? ` NB ${b.nb}` : ''} termina`);
    } else if (b.indeferido_em) {
      avisar('decadencia', somar(b.indeferido_em, { anos: 10, dias: -1 }), 'decadência contada do indeferimento (inciso II; aplicação discutida na ADI 6096 — aviso por cautela)', 'medio');
    }
    // 3. Prescrição (5 anos de cada parcela): enquanto não há processo judicial, as parcelas mais antigas vão caindo.
    if (b.dib && !(caso.processos || []).some((p) => p.tipo === 'judicial')) {
      avisar('prescricao', somar(b.dib, { anos: 5 }), 'as primeiras parcelas desde a DIB começam a PRESCREVER se não houver ação (confira as causas de suspensão, como o requerimento e o recurso administrativo)');
    }
    // 4. Cessação do auxílio por incapacidade: pedir a prorrogação antes da DCB (sem DCB: 120 dias da concessão).
    if (b.dcb) avisar('cessacao', b.dcb, 'o auxílio por incapacidade CESSA — se a incapacidade continua, peça a prorrogação ao INSS antes dessa data');
    else if (b.dib && (caso.beneficio_alvo === 'incapacidade' || /incapacidade|aux[íi]lio-doen/i.test(b.especie || ''))) {
      avisar('cessacao', somar(b.dib, { dias: 120 }), 'DCB ESTIMADA em 120 dias da concessão (sem data fixada) — confira a carta e peça a prorrogação se a incapacidade continua', 'alto', ':estimada');
    }
    // 5 e 6. BPC: revisão a cada 2 anos e CadÚnico atualizado há no máximo 24 meses.
    if (caso.beneficio_alvo === 'bpc_loas') {
      if (b.dib && !b.dispensa_revisao) {
        let alvo = somar(b.dib, { anos: 2 });
        while (alvo < data) alvo = somar(alvo, { anos: 2 });
        avisar('revisao_bpc', alvo, 'revisão bienal do BPC — reúna com a família os documentos atualizados (renda, composição, laudos)', 'medio');
      }
      if (b.cadunico_atualizado_em) avisar('cadunico', somar(b.cadunico_atualizado_em, { meses: 24 }), 'CadÚnico fica DESATUALIZADO (mais de 24 meses) — sem atualizar, o BPC pode ser negado ou suspenso; oriente a família a ir ao CRAS');
      else alertas.push({ chave: `direito:${id}:cadunico:sem-data`, tipo: 'direito', selo: 'CADÚNICO', nivel: 'medio', caso: id, texto: `${nome}: BPC sem a data da última atualização do CadÚnico — registre com adv caso beneficio --cadunico_atualizado_em AAAA-MM-DD.` });
    }
    // 7. Procuração com mais de 12 meses (política do escritório).
    if (caso.contrato?.procuracao_em) avisar('procuracao', somar(caso.contrato.procuracao_em, { meses: 12 }), 'procuração completa 12 meses — confira se precisa renovar', 'medio');
  }
  const estado = lerEstado(escritorio);
  const novos = emitir(escritorio, estado, alertas, agora);
  marcar(estado, 'direitos', agora);
  gravarEstado(escritorio, estado);
  return { casos, novos };
}
