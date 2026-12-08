// O que só o painel web precisa além do que o painel do escritório já monta: dias de cada caso na etapa (para o tempo parado e a meta)
// e o que espera a advogada (portões 1 a 3 e o pacote de contratação), com o texto exato e o SHA-256 de cada arquivo.
// Só lê. Portões em referencias/escritorio.md; pacote em lib/escritorio/contratacao.mjs.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { listarCasos, lerCaso, PORTOES, arquivosDoPortao } from './caso.mjs';
import { DOCUMENTOS_DO_PACOTE } from './contratacao.mjs';
import { hojeLocal } from '../nucleo/datas.mjs';
import { sha256, hashDoPacote } from '../nucleo/hash.mjs';
import { lerAlertas, lerEstado, intimacoesLigadas } from './vigia.mjs';
import { configDasAutomacoes, gastoDoDia, lerEstado as lerEstadoDasAutomacoes, GATILHOS } from './automacoes.mjs';
import { hojeLocal as hojeDasAutomacoes } from '../nucleo/datas.mjs';
import { lerEstado as lerEstadoDoServidor } from './servidor.mjs';
import { contarParaOrganizar } from './documentos.mjs';

export { PORTOES };
/** Arquivo maior que isto não vai inteiro para a tela (o hash continua sendo do arquivo todo). */
export const LIMITE_TEXTO = 200_000;

const dias = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

/** Data em que o caso entrou na etapa atual (último histórico que chega nela; sem histórico, a criação). */
export function entradaNaEtapa(caso) {
  const h = [...(caso.historico || [])].reverse().find((x) => x.para === caso.etapa);
  return h?.data || caso.criado_em || caso.atualizado_em || '';
}

/** Um arquivo para aprovar: nome relativo ao caso, texto (até LIMITE_TEXTO) e SHA-256 dos bytes. */
function arquivo(pasta, rel) {
  const buf = readFileSync(join(pasta, rel));
  const texto = buf.toString('utf8');
  return { nome: rel, texto: texto.length > LIMITE_TEXTO ? texto.slice(0, LIMITE_TEXTO) : texto, cortado: texto.length > LIMITE_TEXTO, sha256: sha256(buf) };
}
export { hashDoPacote };

/** Arquivos .md da etapa que existem na pasta do caso. */
function arquivosDaEtapa(pasta, etapa) {
  return arquivosDoPortao(etapa).filter((rel) => existsSync(join(pasta, rel)) && statSync(join(pasta, rel)).isFile());
}
/** Pacote de contratação mais recente (adv/contratos/PACOTE-<data>.md). */
function pacoteDeContratacao(pasta) {
  const dir = join(pasta, 'adv', 'contratos');
  if (!existsSync(dir)) return null;
  const datas = readdirSync(dir).map((f) => /^PACOTE-(\d{4}-\d{2}-\d{2})\.md$/.exec(f)?.[1]).filter(Boolean).sort();
  const data = datas.at(-1);
  if (!data) return null;
  const rels = DOCUMENTOS_DO_PACOTE.map((d) => join('adv', 'contratos', `${d.nome}-${data}.md`)).filter((rel) => existsSync(join(pasta, rel)));
  return rels.length ? { data, rels } : null;
}

/**
 * O que espera a advogada num caso, ou null. Decidido é o que tem registro com o mesmo hash dos arquivos de agora (o
 * `aprovacoes[]` do caso.json); se o arquivo mudou depois da decisão, volta a esperar, com `anterior` dizendo o que houve.
 */
export function aprovacaoDoCaso(pasta, caso) {
  const base = { caso: caso.id, apelido: caso.apelido || caso.id, etapa: caso.etapa, desde: entradaNaEtapa(caso) };
  const registros = caso.aprovacoes || [];
  let item = null;
  if (caso.etapa === 'contratacao') {
    const p = pacoteDeContratacao(pasta);
    if (p) item = { ...base, id: `contrato:${caso.id}`, tipo: 'contrato', titulo: 'Pacote de contratação', desde: p.data, pacote_de: p.data, arquivos: p.rels.map((rel) => arquivo(pasta, rel)) };
  } else if (PORTOES[caso.etapa]) {
    const n = PORTOES[caso.etapa];
    const rels = arquivosDaEtapa(pasta, caso.etapa);
    item = { ...base, id: `portao${n}:${caso.id}`, tipo: 'portao', portao: n, titulo: caso.etapa, arquivos: rels.map((rel) => arquivo(pasta, rel)), sem_arquivo: !rels.length };
  }
  if (!item) return null;
  item.pacote = item.arquivos.length ? hashDoPacote(item.arquivos) : '';
  const anterior = [...registros].reverse().find((r) => (item.tipo === 'contrato' ? r.tipo === 'contrato' : r.portao === item.portao));
  // Assumir não é decisão final (Lote C): o portão continua na lista, "com a advogada", até ela aprovar ou devolver.
  if (anterior?.decisao === 'assumir') { item.assumido = { por: anterior.por, em: anterior.em || anterior.data }; return item; }
  if (anterior?.pacote && anterior.pacote === item.pacote) return null;
  // Registros de antes do hash: a decisão de viabilidade e o pacote aprovado sem hash continuam valendo.
  if (!anterior && item.portao === 1 && caso.decisao_viabilidade?.decisao && !caso.decisao_viabilidade.pacote) return null;
  if (!anterior && item.tipo === 'contrato' && caso.contrato?.pacote_aprovado_por && !caso.contrato.pacote_hash) return null;
  if (anterior) item.anterior = { decisao: anterior.decisao, por: anterior.por, data: anterior.data, motivo: anterior.motivo || '' };
  return item;
}

/** Quantos dias de decisões o registro do painel mostra. */
export const JANELA_REGISTRO_DIAS = 60;

/** Extras do painel web para todos os casos do escritório (o registro traz as decisões da janela, a mais nova primeiro). */
export function extrasDoPainelWeb(escritorio, { data = hojeLocal() } = {}) {
  const casos = {};
  const aprovacoes = [];
  const registro = [];
  const prazosDjen = [];
  for (const pasta of listarCasos(escritorio)) {
    let caso;
    try { caso = lerCaso(pasta); } catch { continue; }
    const entrou = entradaNaEtapa(caso);
    casos[caso.id] = {
      entrou_na_etapa: entrou,
      dias_na_etapa: entrou ? Math.max(0, dias(entrou, data)) : 0,
      documentos_pendentes: caso.documentos_pendentes || [],
      // Chegaram e falta organizar (seção Documentos): só a contagem, sem ler o conteúdo.
      documento_novo: (() => { try { return contarParaOrganizar(pasta); } catch { return 0; } })(),
      assinado_em: caso.contrato?.assinado_em || '',
      pacote_aprovado_em: caso.contrato?.pacote_aprovado_em || '',
      criado_em: caso.criado_em || '',
      // Etapa assumida pela advogada no portão (Lote C): a automação não mexe nela.
      assumido: caso.assumido && caso.assumido.etapa === caso.etapa ? { por: caso.assumido.por || '', em: caso.assumido.em || '' } : null,
      encerrado_em: caso.etapa === 'encerrado' ? entrou : '',
      // Honorários estimados (adv atrasados --gravar → adv/atrasados.json): só os números, com o percentual usado.
      honorarios: (() => { try { const a = JSON.parse(readFileSync(join(pasta, 'adv', 'atrasados.json'), 'utf8')); const r = a.resultado || a; return Number.isFinite(r.honorarios) ? { valor: r.honorarios, percentual: r.honorarios_percentual ?? null, corrigido: r.corrigido ?? null, requisicao: r.requisicao || '' } : null; } catch { return null; } })(),
      // Etapa em que o caso estava antes de encerrar (Desfechos › "Onde termina sem êxito").
      etapa_antes_encerrar: caso.etapa === 'encerrado' ? ([...(caso.historico || [])].reverse().find((h) => h.para === 'encerrado')?.de || '') : '',
      // Resumo do contrato para a lista de contratos (sem o token do ZapSign).
      contrato: caso.contrato && (caso.contrato.pacote_aprovado_em || caso.contrato.assinado_em || caso.contrato.assinatura?.length) ? {
        pacote_aprovado_em: caso.contrato.pacote_aprovado_em || '', assinado_em: caso.contrato.assinado_em || '',
        documentos: (caso.contrato.pacote_documentos || []).length,
        envios: (caso.contrato.assinatura || []).length, assinados: (caso.contrato.assinatura || []).filter((a) => a.status === 'signed').length,
        recusados: (caso.contrato.assinatura || []).filter((a) => a.status === 'refused' || a.status === 'expired').length,
        enviado_em: (caso.contrato.assinatura || []).map((a) => a.criado_em || '').sort().at(-1) || '', sandbox: (caso.contrato.assinatura || []).some((a) => a.sandbox),
        // Item 204: o modelo do contrato (filtro da lista) e se o PDF assinado já está na pasta (só o sim/não; o caminho fica fora).
        modelo: String(caso.contrato.modelo || ''), pdf_assinado: (caso.contrato.assinatura || []).some((a) => Boolean(a.arquivo_assinado)),
      } : null,
      desfecho: caso.desfecho?.resultado ? { resultado: caso.desfecho.resultado, em: caso.desfecho.em || '', nota: String(caso.desfecho.nota || '').slice(0, 300), por: caso.desfecho.por || '', ...(Number.isFinite(caso.desfecho.valor) ? { valor: caso.desfecho.valor } : {}) } : null,
      // Item 192 (funil pelas passagens): as etapas por onde o caso passou, na ordem, e as que pulou.
      passou: [...new Set([(caso.historico || [])[0]?.de || caso.etapa, ...(caso.historico || []).map((h) => h.para)].filter(Boolean))],
      puladas: caso.etapas_puladas || [],
    };
    for (const p of caso.prazos || []) {
      if (p.cumprido || !(p.origem === 'DJEN' || p.intimacao_id)) continue;
      prazosDjen.push({ caso: caso.id, apelido: caso.apelido || caso.id, descricao: p.descricao || '', vencimento: p.vencimento || '', interno: p.interno || '', conferido: Boolean(p.conferido_por), conferido_por: p.conferido_por || '', provisorio: Boolean(p.provisorio) });
    }
    const a = aprovacaoDoCaso(pasta, caso);
    // Portão sem o arquivo da etapa (auditoria de UX, 05/12/2026): não há o que aprovar, então não entra na fila da
    // advogada (a contagem passava a mentir); o caso diz o que falta preparar. Assumido pela advogada continua na fila.
    if (a?.sem_arquivo && !a.assumido) casos[caso.id].espera_arquivo = { etapa: caso.etapa, portao: a.portao, arquivo: `adv/${caso.etapa}.md` };
    else if (a) aprovacoes.push(a);
    for (const r of caso.aprovacoes || []) {
      if (!r.data || dias(r.data, data) > JANELA_REGISTRO_DIAS) continue;
      registro.push({ caso: caso.id, apelido: caso.apelido || caso.id, portao: r.portao || null, tipo: r.tipo || 'portao', etapa: r.etapa || '', decisao: r.decisao, por: r.por, data: r.data, em: r.em || '', motivo: r.motivo || '', pacote: r.pacote || '', arquivos: (r.arquivos || []).length });
    }
  }
  aprovacoes.sort((x, y) => String(x.desde).localeCompare(String(y.desde)));
  registro.sort((x, y) => String(y.em || y.data).localeCompare(String(x.em || x.data)));
  prazosDjen.sort((x, y) => x.vencimento.localeCompare(y.vencimento));
  return { data, casos, aprovacoes, registro, intimacoes: intimacoesDoEscritorio(escritorio, { data, prazos: prazosDjen }) };
}

/** Quantos dias de avisos de intimação a tela Intimações mostra. */
export const JANELA_INTIMACOES_DIAS = 30;

/**
 * Intimações do DJEN, sem rede: o painel não consulta o diário. Mostra o que a vigia (`adv vigia intimacoes`) já leu:
 * quando leu pela última vez, os avisos de intimação da janela (inclusive as SEM CASO) e os prazos abertos que vieram dela.
 */
export function intimacoesDoEscritorio(escritorio, { data = hojeLocal(), prazos = [] } = {}) {
  const desde = new Date(Date.parse(`${data}T00:00:00Z`) - JANELA_INTIMACOES_DIAS * 86_400_000).toISOString();
  // A SEM CASO já ligada a um caso sai da lista (a ligação gera o aviso do caso). Para a tela vai só o id da comunicação:
  // o texto guardado no aviso (partes, processo) fica no escritório.
  const ligadas = intimacoesLigadas(escritorio);
  const avisos = lerAlertas(escritorio, { desde }).filter((a) => a.tipo === 'intimacao' && !(!a.caso && ligadas.has(String(a.intimacao?.id || ''))))
    .map((a) => ({ em: a.em, nivel: a.nivel || '', caso: a.caso || null, texto: String(a.texto || ''), sem_caso: !a.caso,
      ...(!a.caso && a.intimacao?.id ? { intimacao_id: String(a.intimacao.id) } : {}) }));
  return { ultima_leitura: lerEstado(escritorio).ultima?.intimacoes || '', janela_dias: JANELA_INTIMACOES_DIAS, avisos, prazos };
}

/**
 * Configuração do escritório para a tela Ajustes (só leitura; muda pelo `adv config`). Nada de chave: a do DataJud só
 * diz se é a pública. Último backup vem do estado da vigia.
 */
function resumoDoServidor(escritorio) {
  let e = null;
  try { e = lerEstadoDoServidor(escritorio); } catch { /* sem estado */ }
  if (!e) return { no_ar: false, ligado_alguma_vez: false, partes: [], fora: [] };
  return { no_ar: Boolean(e.no_ar), ligado_alguma_vez: true, desde: e.desde || '', partes: (e.partes || []).map((p) => ({ nome: p.nome, porta: p.porta, no_ar: Boolean(e.no_ar && p.no_ar), religadas: p.religadas || 0 })),
    fora: (e.fora || []).map((f) => ({ nome: f.nome, motivo: f.motivo })) };
}

function resumoDasAutomacoes(bruta, escritorio) {
  const cfg = configDasAutomacoes(bruta || {});
  let gasto = 0; let ultimo = null; let pausado = null;
  try {
    const hoje = hojeDasAutomacoes();
    gasto = gastoDoDia(escritorio, hoje).total;
    const est = lerEstadoDasAutomacoes(escritorio);
    ultimo = est.ultimo_passo || null;
    if (cfg.ligado && est.pausado?.dia === hoje) pausado = { dia: est.pausado.dia, motivo: est.pausado.motivo };
  } catch { /* sem escritório */ }
  return { ...cfg, gasto_hoje_usd: Number(gasto.toFixed(2)), ultimo_passo: ultimo, pausado, gatilhos_lista: GATILHOS.map((g) => ({ id: g.id, nome: g.nome, faz: g.faz, ia: g.ia })) };
}

export function configDoEscritorio(config, escritorio) {
  let ultimoBackup = '';
  try { ultimoBackup = lerEstado(escritorio).ultima?.backup || ''; } catch { /* sem estado ainda */ }
  return {
    escritorio, advogado: config.advogado || '', oabs: (config.oabs || []).map((o) => `${o.numero}/${o.uf}`),
    justica: config.justica || 'federal', equipe: config.equipe || [],
    relatorio_diario: config.relatorioDiario !== false, organizar_ao_ligar: Boolean(config.organizarAoLigar),
    backup: config.backup || '', backup_manter: config.backupManter || null, ultimo_backup: ultimoBackup,
    pastas_de_casos: (config.buscaCasos || []).length, feriados_extras: (config.feriadosExtras || []).length,
    // Só se existe, nunca o valor (Ajustes › Integrações). Google e ZapSign ficam no arquivo de chaves da conta claude.
    datajud_configurado: Boolean(config.datajudChave), datajud_chave_propria: Boolean(config.datajudChavePropria),
    // Automações (Lote C; referencias/automacoes.md): a configuração, o gasto automático do dia e o último passo.
    automacoes: resumoDasAutomacoes(config.automacoes, escritorio),
    // Servidor do escritório (adv servidor; Lotes A e D): o que está no ar e, desligada, o motivo (sem chave nem pid).
    servidor: resumoDoServidor(escritorio),
  };
}

/**
 * Configuração do atendimento para o painel (Ajustes › Atendimento): só o que é política do escritório. Fica de fora
 * o que identifica pessoa (CPF, e-mail e endereço do contratado, encarregado de dados) e qualquer chave.
 */
export function atendimentoDoEscritorio(cfg) {
  if (!cfg) return null;
  const h = cfg.horario || {}; const c = cfg.consultas || {}; const v = cfg.voz || {}; const k = cfg.contratado || {};
  return {
    horario: { dias: h.dias || [], inicio: h.inicio || '', fim: h.fim || '', texto: cfg.escritorio?.horario_texto || '' },
    consultas: { dias: c.dias || [], horarios: c.horarios || [], modalidades: c.modalidades || [], antecedencia_dias: c.antecedencia_dias ?? null, janela_dias: c.janela_dias ?? null },
    beneficios: cfg.escritorio?.beneficios || [],
    // Ajustes › Atendimento › O escritório (editável pelo painel): nome, quem assina, cidade e os textos da assistente.
    escritorio: { nome: cfg.escritorio?.nome || '', advogada: cfg.escritorio?.advogada || '', cidade_uf: cfg.escritorio?.cidade_uf || '', consulta_texto: cfg.escritorio?.consulta_texto || '', link_privacidade: cfg.escritorio?.link_privacidade || '' },
    modelo: { id: cfg.modelo?.id || '', esforco: cfg.modelo?.esforco || '' },
    lembretes: Boolean(cfg.lembretes?.compromissos),
    avaliacao: Boolean(cfg.avaliacao?.pedir),
    limites: { teto_dia_usd: cfg.limites?.teto_dia_usd ?? 0, respostas_por_contato_dia: cfg.limites?.respostas_por_contato_dia ?? 0 },
    voz: { tratamento: v.tratamento || '', estilo: v.estilo || '', expressoes: (v.expressoes || []).length, evitar: (v.evitar || []).length, exemplos: (v.exemplos || []).length },
    contratado: { nome: k.nome || '', oab: k.oab || '', foro: k.foro || '' },
  };
}

/** Quando cada rotina rodou por último (estado da vigia e do backup), para Ajustes › Rotinas. */
export function rotinasDoEscritorio(escritorio) {
  let u = {}; let r = {};
  try { const e = lerEstado(escritorio); u = e.ultima || {}; r = e.rodou || {}; } catch { /* sem estado */ }
  // Item 172: quantas vezes cada rotina rodou nos últimos 7 dias (das 60 execuções guardadas pela vigia).
  const semana = Date.now() - 7 * 86_400_000;
  const nomes = ['intimacoes', 'movimentos', 'prazos', 'direitos', 'backup'];
  return { ...Object.fromEntries(nomes.map((n) => [n, u[n] || ''])), em_7_dias: Object.fromEntries(nomes.map((n) => [n, (r[n] || []).filter((x) => Date.parse(x) >= semana).length])),
    // Item 168: as 40 execuções mais recentes de todas as rotinas, para a lista de Execuções.
    execucoes: nomes.flatMap((n) => (r[n] || []).map((em) => ({ rotina: n, em }))).sort((a, b) => b.em.localeCompare(a.em)).slice(0, 40) };
}

