// Clientes das APIs públicas e gratuitas usadas pelo ADV. Só leitura; nenhuma exige cadastro.
// Detalhes, limites e fontes em `referencias/apis.md`.
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { ErroAdv } from '../nucleo/erro.mjs';
import { lerNumeroCnj } from '../nucleo/cnj.mjs';
import { iso, formatarBr, hojeLocal } from '../nucleo/datas.mjs';
import { lerDasChaves } from '../atendimento/chaves.mjs';

/**
 * Chave pública da API do DataJud, publicada pelo CNJ em https://datajud-wiki.cnj.jus.br/api-publica/acesso/
 * (não é segredo; o CNJ pode trocá-la — nesse caso, defina ADV_DATAJUD_CHAVE ou "datajud_chave" na configuração).
 */
export const DATAJUD_CHAVE_PUBLICA = 'cDZHYzlZa0JadVREZDJCendQbXY6SkJlTzNjLV9TRENyQk1RdnFKZGRQdw==';
export const DATAJUD_URL = 'https://api-publica.datajud.cnj.jus.br';
export const DJEN_URL = 'https://comunicaapi.pje.jus.br/api/v1/comunicacao';
export const SGS_URL = 'https://api.bcb.gov.br/dados/serie';
/** Dados abertos (conferidos em 2026-11-27, referencias/apis.md): CEP, município (IBGE) e precedentes qualificados do STJ. */
export const VIACEP_URL = 'https://viacep.com.br/ws';
export const IBGE_LOCALIDADES_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades';
export const STJ_CKAN_URL = 'https://dadosabertos.web.stj.jus.br/api/3/action/package_show?id=precedentes-qualificados';
/** Página oficial de um tema repetitivo do STJ (a que o Pesquisador abre para conferir). */
export const STJ_TEMA_URL = (n) => `https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=${n}&cod_tema_final=${n}`;
export const SERIES = { inpc: 188, salario_minimo: 1619, selic: 4390 }; // 4390 = SELIC acumulada no mês (%)

export const ARQ_CONFIG = process.env.ADV_CONFIG || join(homedir(), '.config', 'adv', 'config.json');
export const DIR_CACHE = process.env.ADV_CACHE || join(homedir(), '.cache', 'adv');

/** Configuração: variável de ambiente > arquivo ~/.config/adv/config.json > padrão. Sem segredo. */
export function carregarConfig() {
  let arq = {};
  if (existsSync(ARQ_CONFIG)) {
    try { arq = JSON.parse(readFileSync(ARQ_CONFIG, 'utf8')); } catch { throw new ErroAdv(`Configuração inválida em ${ARQ_CONFIG}`); }
  }
  const oab = process.env.ADV_OAB || arq.oab || ''; // "123456/SP", vários separados por vírgula
  const escritorio = process.env.ADV_ESCRITORIO || arq.escritorio || '';
  // Auditoria de APIs (05/12/2026): o que a advogada grava em Ajustes › Integrações vai para o arquivo das chaves; sem
  // ambiente nem configuração, o ADV lê dali (antes, gravar ADV_DATAJUD_CHAVE ou ADV_WHISPER_MODELO no painel não valia).
  const doArquivo = process.env.ADV_DATAJUD_CHAVE || arq.datajud_chave ? {} : lerDasChaves(['ADV_DATAJUD_CHAVE'], { escritorio });
  const modeloDoArquivo = process.env.ADV_WHISPER_MODELO || arq.ditado_modelo ? {} : lerDasChaves(['ADV_WHISPER_MODELO'], { escritorio });
  const datajudPropria = process.env.ADV_DATAJUD_CHAVE || arq.datajud_chave || doArquivo.ADV_DATAJUD_CHAVE || '';
  return {
    arquivo: ARQ_CONFIG,
    escritorio,
    advogado: process.env.ADV_ADVOGADO || arq.advogado || '',
    oabs: oab.split(',').map((s) => s.trim()).filter(Boolean).map(lerOab),
    datajudChave: datajudPropria || DATAJUD_CHAVE_PUBLICA,
    datajudChavePropria: Boolean(datajudPropria) && datajudPropria !== DATAJUD_CHAVE_PUBLICA, // false = a chave pública do CNJ
    justica: arq.justica || 'federal',
    feriadosExtras: arq.feriados_extras || [],
    backup: process.env.ADV_BACKUP || arq.backup || '',
    backupManter: Number(arq.backup_manter || 14),
    ditadoModelo: process.env.ADV_WHISPER_MODELO || arq.ditado_modelo || modeloDoArquivo.ADV_WHISPER_MODELO || '', // whisper.cpp para o ditado local (adv ditar)
    buscaCasos: Array.isArray(arq.busca_casos) ? arq.busca_casos : [], // pastas que o SINCRONIZAR percorre (adv sincronizar)
    automacoes: arq.automacoes || {}, // IA automática (lib/escritorio/automacoes.mjs; adv automacoes config); desligada por padrão
    producao: arq.producao || {}, // metas e limites da linha de produção (política do escritório; lib/escritorio/producao.mjs)
    equipe: Array.isArray(arq.equipe) ? arq.equipe.map((n) => String(n).trim()).filter(Boolean) : [], // pessoas do escritório (nomes): fonte única dos nomes no painel
    painelWeb: process.env.ADV_PAINEL_WEB || arq.painel_web || '', // pasta do painel web (Next.js), aberto pelo /adv
    // O /adv liga o painel web com o executor da equipe (decisão do dono, 04/12/2026); ligado por padrão
    // desde a 0.108.0 (pedido do dono): só `adv config --painel-executor nao` ou ADV_PAINEL_EXECUTOR=0 desligam.
    painelExecutor: process.env.ADV_PAINEL_EXECUTOR ? process.env.ADV_PAINEL_EXECUTOR !== '0' : arq.painel_executor !== false,
    organizarAoLigar: process.env.ADV_ORGANIZAR_AO_LIGAR ? process.env.ADV_ORGANIZAR_AO_LIGAR !== '0' : arq.organizar_ao_ligar === true,
    relatorioDiario: process.env.ADV_RELATORIO_DIARIO ? process.env.ADV_RELATORIO_DIARIO !== '0' : arq.relatorio_diario !== false,
  };
}

export function gravarConfig(mudancas) {
  const atual = existsSync(ARQ_CONFIG) ? JSON.parse(readFileSync(ARQ_CONFIG, 'utf8')) : {};
  const novo = { ...atual, ...mudancas };
  mkdirSync(dirname(ARQ_CONFIG), { recursive: true });
  writeFileSync(ARQ_CONFIG, JSON.stringify(novo, null, 2) + '\n');
  return novo;
}

export function lerOab(texto) {
  const m = /^(\d{1,7})\s*[/\-]?\s*([A-Za-z]{2})$/.exec(String(texto).trim());
  if (!m) throw new ErroAdv(`OAB inválida: "${texto}" (use 123456/SP)`);
  return { numero: m[1], uf: m[2].toUpperCase() };
}

/** Validade do cache de respostas por fonte (ms). ADV_SEM_CACHE=1 desliga. */
export const VALIDADE_CACHE = { 'comunicaapi.pje.jus.br': 10 * 60_000, 'api-publica.datajud.cnj.jus.br': 6 * 3_600_000, 'api.bcb.gov.br': 12 * 3_600_000 };

function arquivoDoCache(url, opcoes) {
  const chave = createHash('sha256').update(`${opcoes.method || 'GET'} ${url} ${opcoes.body || ''}`).digest('hex').slice(0, 32);
  return join(DIR_CACHE, 'http', `${chave}.json`);
}

/** GET/POST JSON com cache em disco (respeita o limite de consultas das fontes públicas). */
async function pedir(url, opcoes = {}, config = {}) {
  const validade = VALIDADE_CACHE[new URL(url).host] ?? 0;
  const usarCache = validade > 0 && process.env.ADV_SEM_CACHE !== '1';
  const arq = arquivoDoCache(url, opcoes);
  if (usarCache && existsSync(arq) && Date.now() - statSync(arq).mtimeMs < validade) {
    try { return { dados: JSON.parse(readFileSync(arq, 'utf8')), cabecalhos: null, cache: true }; } catch { /* refaz */ }
  }
  const r = await pedirRede(url, opcoes, config);
  if (usarCache) {
    mkdirSync(dirname(arq), { recursive: true });
    writeFileSync(arq, JSON.stringify(r.dados));
  }
  const restante = Number(r.cabecalhos?.get?.('x-ratelimit-remaining'));
  if (Number.isFinite(restante) && restante <= 2) process.stderr.write(`[adv] ${new URL(url).host}: restam ${restante} consultas nesta janela; espere antes de repetir.\n`);
  return r;
}

async function pedirRede(url, opcoes = {}, { tentativas = 2, tempoMs = 30_000 } = {}) {
  for (let i = 0; ; i++) {
    let r;
    try {
      r = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(tempoMs) });
    } catch (e) {
      if (i < tentativas) continue;
      throw new ErroAdv(`Sem resposta de ${new URL(url).host}: ${e.message}`);
    }
    if (r.status === 429) {
      if (i < tentativas) { await new Promise((ok) => setTimeout(ok, 60_000)); continue; }
      throw new ErroAdv(`${new URL(url).host} limitou as consultas (429). Espere 1 minuto.`);
    }
    if (r.status >= 500 && i < tentativas) continue;
    const texto = await r.text();
    if (!r.ok) throw new ErroAdv(`${new URL(url).host} respondeu ${r.status}`, { corpo: texto.slice(0, 300) });
    try { return { dados: JSON.parse(texto), cabecalhos: r.headers }; } catch { throw new ErroAdv(`Resposta não é JSON (${new URL(url).host})`); }
  }
}

const dataDatajud = (s) => (s && /^\d{14}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s || null);

/** DataJud: capa e movimentos de um processo (sem partes nem advogados; a base pode ter semanas de atraso). */
export async function datajudProcesso(numero, { tribunal, config = carregarConfig(), maxMovimentos = 30 } = {}) {
  const cnj = lerNumeroCnj(numero);
  const alias = (tribunal || cnj.tribunal || '').toLowerCase();
  if (!alias) throw new ErroAdv(`Não sei o tribunal de ${cnj.formatado}; informe --tribunal (ex.: trf1, tjsp)`);
  const { dados } = await pedir(`${DATAJUD_URL}/api_publica_${alias}/_search`, {
    method: 'POST',
    headers: { Authorization: `APIKey ${config.datajudChave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { match: { numeroProcesso: cnj.numero } }, size: 10 }),
  });
  const hits = dados?.hits?.hits || [];
  return {
    numero: cnj.formatado,
    tribunal: alias,
    encontrado: hits.length > 0,
    instancias: hits.map(({ _source: s }) => {
      const movimentos = [...(s.movimentos || [])].sort((a, b) => String(b.dataHora).localeCompare(String(a.dataHora)));
      return {
        grau: s.grau,
        classe: s.classe?.nome,
        assuntos: (s.assuntos || []).map((a) => a.nome).filter(Boolean),
        orgao: s.orgaoJulgador?.nome,
        sistema: s.sistema?.nome,
        ajuizamento: dataDatajud(s.dataAjuizamento),
        sigilo: s.nivelSigilo,
        atualizado_na_base: s.dataHoraUltimaAtualizacao,
        movimentos: movimentos.slice(0, maxMovimentos).map((m) => ({
          data: String(m.dataHora || '').slice(0, 10),
          codigo: m.codigo,
          nome: m.nome,
          complementos: (m.complementosTabelados || []).map((c) => c.nome || c.descricao).filter(Boolean),
        })),
        total_movimentos: movimentos.length,
      };
    }),
    aviso: 'DataJud não é tempo real e não traz partes. Para intimações use o DJEN.',
  };
}

/** DJEN: comunicações (intimações, editais) publicadas, por OAB, processo ou tribunal, num intervalo de datas. */
/** `rede` ({ tentativas, tempoMs }) encurta a espera, por exemplo no relatório do dia ao abrir a sessão. */
export async function djenComunicacoes({ oab, numeroProcesso, siglaTribunal, inicio, fim, texto, itensPorPagina = 100, maxPaginas = 10, rede = {} } = {}) {
  const params = new URLSearchParams();
  if (oab) {
    const o = typeof oab === 'string' ? lerOab(oab) : oab;
    params.set('numeroOab', o.numero);
    params.set('ufOab', o.uf);
  }
  if (numeroProcesso) params.set('numeroProcesso', lerNumeroCnj(numeroProcesso).numero);
  if (siglaTribunal) params.set('siglaTribunal', siglaTribunal.toUpperCase());
  if (texto) params.set('texto', texto);
  if (!oab && !numeroProcesso && !siglaTribunal && !texto) throw new ErroAdv('Informe OAB, número do processo, tribunal ou texto');
  if (inicio) params.set('dataDisponibilizacaoInicio', iso(inicio));
  if (fim) params.set('dataDisponibilizacaoFim', iso(fim));
  params.set('itensPorPagina', String(itensPorPagina));
  const itens = [];
  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    params.set('pagina', String(pagina));
    const { dados } = await pedir(`${DJEN_URL}?${params}`, {}, rede);
    const lote = dados?.items || [];
    itens.push(...lote);
    if (lote.length < itensPorPagina) break;
  }
  return itens.map(resumirComunicacao);
}

export function resumirComunicacao(c) {
  return {
    id: c.id,
    hash: c.hash,
    disponibilizacao: c.data_disponibilizacao,
    tribunal: c.siglaTribunal,
    orgao: c.nomeOrgao,
    tipo: c.tipoComunicacao,
    documento: c.tipoDocumento,
    processo: c.numeroprocessocommascara || c.numero_processo,
    classe: c.nomeClasse,
    meio: c.meiocompleto || c.meio,
    destinatarios: (c.destinatarios || []).map((d) => `${d.nome} (${d.polo})`),
    advogados: (c.destinatarioadvogados || []).map((a) => `${a.advogado?.nome} OAB ${a.advogado?.numero_oab}/${a.advogado?.uf_oab}`),
    link: c.link,
    certidao: c.hash ? `${DJEN_URL}/${c.hash}/certidao` : null,
    texto: String(c.texto || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  };
}

/** Série do SGS do Banco Central como { 'AAAA-MM': valor }. */
export async function serieSgs(codigo, { inicio = '1994-07-01', fim } = {}) {
  const f = fim || hojeLocal();
  const url = `${SGS_URL}/bcdata.sgs.${codigo}/dados?formato=json&dataInicial=${formatarBr(inicio)}&dataFinal=${formatarBr(f)}`;
  const { dados } = await pedir(url);
  if (!Array.isArray(dados)) throw new ErroAdv(`Série ${codigo} sem dados`);
  const r = {};
  for (const { data, valor } of dados) {
    const [, m, a] = data.split('/');
    r[`${a}-${m}`] = Number(valor);
  }
  return r;
}

/** Séries mensais em cache local (~/.cache/adv/<nome>.json): inpc (correção dos salários) e selic (atrasados, EC 113/2021). */
export const ARQ_SERIE = (nome) => join(DIR_CACHE, `${nome}.json`);
export const ARQ_INPC = () => ARQ_SERIE('inpc');

export function lerSerie(nome) {
  const arq = ARQ_SERIE(nome);
  if (!existsSync(arq)) return { atualizado_em: null, ultimo: null, valores: {} };
  return JSON.parse(readFileSync(arq, 'utf8'));
}
export const lerInpc = () => lerSerie('inpc');

export async function atualizarSerie(nome) {
  const valores = await serieSgs(SERIES[nome]);
  const comps = Object.keys(valores).sort();
  const r = { fonte: `BCB/SGS série ${SERIES[nome]}`, atualizado_em: hojeLocal(), primeiro: comps[0], ultimo: comps.at(-1), valores };
  mkdirSync(DIR_CACHE, { recursive: true });
  writeFileSync(ARQ_SERIE(nome), JSON.stringify(r, null, 1) + '\n');
  return r;
}
export const atualizarInpc = () => atualizarSerie('inpc');
