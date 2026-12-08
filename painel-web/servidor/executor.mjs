// Executor da equipe (decisão do dono, 02/12/2026: o painel web roda o pedido à equipe pelo Claude CLI, `claude -p`).
// Desligado por padrão: só com `servidor.mjs --executor`. Só a advogada manda rodar; só pedido que já está na fila do
// caso (adv caso pedir); um por vez; ferramentas mínimas (lê o escritório e o plugin, grava só na pasta do caso, Bash só
// o adv); limite de gasto (--max-budget-usd) e de tempo. Nada protocola, peticiona, assina, aprova portão nem envia
// mensagem: o portão continua da advogada, no painel. O andamento fica em .painel-web/execucoes/ (dado do escritório).
import { spawn, execFile } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, existsSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { gastoDoDia } from '../../ferramentas/lib/escritorio/automacoes.mjs';
import { hojeLocal } from '../../ferramentas/lib/nucleo/datas.mjs';
import { textoDoPedido, AGENTES_DA_EQUIPE } from '../../ferramentas/lib/escritorio/equipe.mjs';
import { ID_CASO, ID_CAMPANHA } from './adv.mjs';
import { TAREFAS_EQUIPE, CODIGO_ANUNCIO, PASTA_MARKETING, CLIENTE_EMA, PASTA_EQUIPE } from '../../ferramentas/lib/escritorio/marketing.mjs';
import { argumentosDaLia, contextoDaPergunta, textoDaPergunta, extrairPropostas, passoHumano, PROPOSTA_MINUTOS, LEITURAS_RESERVADAS,
  isolamentoDoClaude, ambienteDoClaude, webDosDominios, MCP_ADV } from './lia.mjs';
import { criarLoginClaude } from './login-claude.mjs';
import { criarAnexos } from './anexos.mjs';
import { caminhoDaRegra, advNoComando, regrasDoAdv, resolverClaude } from './plataforma.mjs';
import { executarViaApi, claudeCliDisponivel, temChaveAnthropic } from './agente-api.mjs';

export const RAIZ_PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ID_PEDIDO = /^[0-9a-f]{8}$/;
export const ID_EXECUCAO = /^x-[0-9a-f]{12}$/;
export const ID_CONVERSA = /^c-[0-9a-f]{12}$/;
export const MAX_PERGUNTA = 2000;
export const ORCAMENTO_PADRAO_USD = 5;
export const TEMPO_MAXIMO_MIN = 30;
/** Teto de gasto com IA por dia no painel, somando pedidos, conversas, Lia, marketing e automações (0 = sem teto). */
export const TETO_DIA_PADRAO_USD = 30;
export const tetoDoDia = (valor) => (valor === undefined || valor === null || String(valor).trim() === '' || !(Number(valor) >= 0) ? TETO_DIA_PADRAO_USD : Number(valor));
export const FILA_MAXIMA = 10;
/** Conversas da Lia (LíderHub: apagada depois de 60 dias sem pergunta; no máximo 50 por pessoa). Os anexos vão junto. */
export const LIA_DIAS_GUARDADA = 60;
export const LIA_MAX_CONVERSAS = 50;
const MAX_EVENTOS = 2000;
const recusa = (status, code, message) => Object.assign(new Error(message), { status, code });

/**
 * Lista fechada do pedido à equipe (0.149.0), igual no CLI e na API. Fora dela fica o que é de uma pessoa: decidir e
 * aprovar portão, conferir ou cumprir prazo, excluir, editar, arquivar, abrir pedido, WhatsApp, assinatura, ajustes,
 * chaves, lixeira e backup. Mudou a lista: referencias/roteamento.md.
 */
export const COMANDOS_DO_PEDIDO = ['ajuda', 'caso status', 'caso resumo', 'caso exigencias', 'caso arquivos', 'caso ler', 'caso anotar',
  'caso pendente', 'caso proxima', 'caso prazo', 'caso processo', 'caso cliente', 'caso contrato', 'caso beneficio', 'caso etapa', 'caso agente', 'caso pedido',
  'documentos listar', 'documentos conferir', 'documentos organizar', 'peca modelos', 'peca nova', 'peca contratacao', 'cnis ler',
  'revisao preconferir', 'agenda add', 'tempo', 'rmi', 'planejar', 'atrasados', 'bpc', 'rural', 'maternidade', 'prazo', 'indices',
  'precedentes', 'referencia', 'processo', 'intimacoes', 'qualidade', 'verificar', 'municipio'];
export const OPCOES_NEGADAS_NO_PEDIDO = ['--aprovar', '--confirmar', '--enviar', '--registrar', '--mesmo-assim', '--assinado_em', '--meio_assinatura', '--procuracao_em'];
/** O caso.json e o histórico só mudam pelo adv: editar o arquivo direto pularia os portões. */
export const ARQUIVOS_SO_DO_ADV = ['caso.json', 'historico.jsonl'];
/** Do servidor MCP, o que alcança o escritório inteiro ou recebe uma pasta: fora do pedido e da conversa (o adv faz o mesmo, com a trava). */
export const MCP_FORA_DO_CASO = ['adv_painel', 'adv_intimacoes', 'adv_planejar', 'adv_verificar_caso'].map((f) => `${MCP_ADV}__${f}`);
export const NEGADAS_DO_PEDIDO = [...ARQUIVOS_SO_DO_ADV.flatMap((a) => [`Write(./${a})`, `Edit(./${a})`, `Write(./**/${a})`, `Edit(./**/${a})`]),
  ...OPCOES_NEGADAS_NO_PEDIDO.map((o) => `Bash(*${o}*)`)];

/**
 * Regras que vão junto do pedido (system prompt): o que a sessão sem pessoa olhando pode e não pode fazer. O caminho do
 * adv vai escrito: a trava só libera `node <plugin>/ferramentas/adv.mjs …` (o atalho `adv` não está no PATH). Primeiro
 * teste real (02/12/2026): a sessão chamou `adv` curto (recusado) e fez a triagem sem a skill nem o agente do método.
 */
export const regrasDaExecucao = (raiz = RAIZ_PLUGIN) => [
  'Você roda a partir do painel web do ADV, sem uma pessoa acompanhando a conversa.',
  'Comece carregando a skill adv (porta da equipe). Pedido de método: siga o método e chame os agentes que ele indica. Pedido de um especialista: chame só esse agente (adv:<nome>), sem coordenar a equipe nem chamar outros.',
  `Para o adv, use sempre o comando completo: node ${advNoComando(raiz)} <comando> (o atalho "adv" não funciona aqui). Outros comandos de terminal são recusados: leia com Read, Glob e Grep.`,
  `Do adv, só: ${COMANDOS_DO_PEDIDO.join(', ')}; nunca ${OPCOES_NEGADAS_NO_PEDIDO.join(', ')}. O caso.json muda só pelo adv. O que ficar de fora, escreva no resumo para uma pessoa fazer.`,
  'Não protocole, não peticione, não assine, não envie mensagem a ninguém e não aprove nem decida portão: isso é da advogada, no painel.',
  'A pasta atual é a do caso do pedido (no adv, --caso .). Leia e grave só nela; fora dela, só leia o plugin. Intimações, só com --processo.',
  'Se faltar decisão, documento ou dado, pare, escreva o que falta e onde resolver.',
  'Termine com um resumo curto do que foi feito e dos arquivos gravados.',
].join(' ');
export const REGRAS_DA_EXECUCAO = regrasDaExecucao();

/** Acima disto (ou com ferramenta usada), a falha do CLI não é repetida pela API. */
export const GASTO_QUE_IMPEDE_REPETIR_USD = 0.05;
export const MOTIVOS_DO_CLI = { sem_login: 'sem login', nao_instalado: 'não instalado', limite: 'limite de uso da conta', falha: 'falha ao rodar' };
export function motivoDoCli(texto) {
  if (/not logged in|please run \/login|invalid api key|authentication|oauth/i.test(texto)) return 'sem_login';
  if (/usage limit|limit reached|rate.?limit|hit your .*limit|quota|credit balance/i.test(texto)) return 'limite';
  return 'falha';
}

/** Ferramentas liberadas (o resto é negado: --permission-mode dontAsk). Caminhos relativos à pasta do caso, onde o pedido roda. */
export function ferramentasDoPedido(caso, raiz = RAIZ_PLUGIN) {
  if (!ID_CASO.test(caso)) throw recusa(400, 'caso_invalido', 'caso inválido');
  return [
    'Read(./**)', `Read(${caminhoDaRegra(raiz)}/**)`, 'Skill', 'Agent', 'Task', 'TodoWrite',
    'Write(./**)', 'Edit(./**)',
    ...regrasDoAdv(raiz, COMANDOS_DO_PEDIDO, { semArgs: true }),
    ...webDosDominios(), MCP_ADV,
  ];
}

/**
 * Conversa com um especialista (pedido do dono, 02/12/2026; padrão do painel do assistente do LíderHub: Nova conversa,
 * Histórico, Copiar, "pensou por", confirmação antes de mudar algo). A sessão é o próprio agente (`--agent adv:<nome>`)
 * e continua de uma pergunta para a outra (`--session-id` na primeira, `--resume` nas seguintes). Só consulta: lê o caso
 * e o plugin e usa o adv para consultar e calcular; não grava. O que precisar ser feito vira proposta, e a advogada
 * transforma em pedido à equipe no painel (a confirmação).
 */
export const COMANDOS_DE_CONSULTA = ['caso resumo', 'caso status', 'caso exigencias', 'documentos listar', 'documentos conferir', 'tempo', 'rmi',
  'planejar', 'atrasados', 'bpc', 'rural', 'maternidade', 'prazo', 'indices', 'precedentes', 'referencia', 'processo', 'intimacoes', 'qualidade', 'verificar', 'municipio'];
export const regrasDaConversa = (raiz = RAIZ_PLUGIN) => [
  'Você conversa com a advogada pelo painel web do ADV, sobre um caso. Responda à pergunta dela como o especialista que você é, com base no material da pasta do caso e nas referências do plugin; diga de onde tirou cada dado.',
  'Nesta conversa você não grava nada: não crie nem edite arquivo e não mude o caso.',
  `Para consultar e calcular, use o adv com o comando completo: node ${advNoComando(raiz)} <comando> (só ${COMANDOS_DE_CONSULTA.join(', ')}; sem --gravar). Outros comandos de terminal são recusados.`,
  'Se algo precisar ser feito ou gravado (um cálculo para guardar, uma peça, uma mudança no caso), não faça: termine a resposta com uma linha que comece por "Proposta de pedido:" e diga o que pedir. A advogada decide se põe na fila.',
  'Não protocole, não peticione, não assine, não envie mensagem a ninguém e não aprove nem decida portão.',
  'Responda em português, direto e curto; se faltar dado, diga qual e onde conseguir.',
].join(' ');
export function ferramentasDaConversa(caso, raiz = RAIZ_PLUGIN) {
  if (!ID_CASO.test(caso)) throw recusa(400, 'caso_invalido', 'caso inválido');
  return [
    'Read(./**)', `Read(${caminhoDaRegra(raiz)}/**)`, 'Skill', 'TodoWrite',
    ...regrasDoAdv(raiz, COMANDOS_DE_CONSULTA),
    ...webDosDominios(), MCP_ADV,
  ];
}

/**
 * Marketing (lote 2, decisão do dono de 02/12/2026): a equipe do EMA trabalha numa campanha do escritório. O agente do
 * plugin ema roda sozinho (`--agent ema:<nome>`), lê a campanha, a pasta do "cliente" e a referência de publicidade da
 * OAB, e grava só em `equipe/` da campanha. Sem Bash e sem rede: não publica, não envia, não mexe no campanha.json (o que
 * entra na campanha passa pela tela, com versão). O plugin ema vem de ADV_EMA_DIR, da pasta ao lado do adv ou do que
 * estiver instalado no Claude Code.
 */
const ehPlugin = (p) => Boolean(p) && (existsSync(join(p, 'plugin.json')) || existsSync(join(p, '.claude-plugin', 'plugin.json')));
/** O ema instalado na conta (o isolamento do `claude` não o carrega sozinho: vai por --plugin-dir). */
function emaInstalado(ambiente) {
  try {
    const arq = join(ambiente.CLAUDE_CONFIG_DIR || join(ambiente.HOME || homedir(), '.claude'), 'plugins', 'installed_plugins.json');
    const achado = Object.entries(JSON.parse(readFileSync(arq, 'utf8')).plugins || {}).find(([k]) => k.startsWith('ema@'));
    return [achado?.[1]].flat().map((x) => x?.installPath).find(ehPlugin) || null;
  } catch { return null; }
}
export function raizDoEma(raiz = RAIZ_PLUGIN, ambiente = process.env) {
  const candidata = ambiente.ADV_EMA_DIR || [resolve(raiz, '..', 'ema'), emaInstalado(ambiente)].find(ehPlugin);
  return ehPlugin(candidata) ? resolve(candidata) : null;
}
export const regrasDoMarketing = () => [
  'Você trabalha numa campanha de anúncio de um escritório de advocacia, a partir do painel web do ADV, sem uma pessoa acompanhando a conversa.',
  'Faça só a tarefa pedida, como o especialista que você é, e grave só o arquivo indicado no pedido, dentro da pasta equipe/ da campanha.',
  'Não grave no campanha.json, não publique, não acesse o Meta e não envie mensagem a ninguém: quem decide o que entra na campanha é a advogada, no painel.',
  'Publicidade da advocacia: o anúncio informa o direito e não oferece serviço jurídico; sem promessa de resultado, valores, gratuidade, desconto, expressão persuasiva ou comparação.',
  'Se faltar algo, escreva no próprio arquivo o que falta. Termine com um resumo de uma linha do que gravou.',
].join(' ');
export function ferramentasDoMarketing(campanha, raiz = RAIZ_PLUGIN, ema = null) {
  if (!ID_CAMPANHA.test(String(campanha))) throw recusa(400, 'campanha_invalida', 'campanha inválida');
  const equipe = `./${PASTA_MARKETING}/${CLIENTE_EMA}/${campanha}/${PASTA_EQUIPE}/**`;
  return [
    `Read(./${PASTA_MARKETING}/${CLIENTE_EMA}/**)`, `Read(${caminhoDaRegra(join(raiz, 'referencias'))}/**)`, ...(ema ? [`Read(${caminhoDaRegra(ema)}/**)`] : []),
    'Skill', 'TodoWrite', `Write(${equipe})`, `Edit(${equipe})`,
  ];
}
export function argumentosDoMarketing({ prompt, campanha, agente, orcamento = ORCAMENTO_PADRAO_USD, raiz = RAIZ_PLUGIN, ema = raizDoEma(raiz) }) {
  if (!Object.values(TAREFAS_EQUIPE).some((t) => t.agente === agente)) throw recusa(400, 'agente', 'Agente do EMA inválido.');
  return ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--plugin-dir', raiz, ...(ema ? ['--plugin-dir', ema] : []),
    '--permission-mode', 'dontAsk', ...isolamentoDoClaude(raiz, 'marketing'), '--agent', `ema:${agente}`, '--allowedTools', ...ferramentasDoMarketing(campanha, raiz, ema),
    '--disallowedTools', ...LEITURAS_RESERVADAS, ...NEGADAS_AO_MARKETING,
    '--append-system-prompt', regrasDoMarketing(), '--max-budget-usd', String(orcamento)];
}

/** Modelo do coordenador nos pedidos da fila (= "Coordenador" em referencias/roteamento.md; teste painel-web-executor). */
export const MODELO_COORDENADOR = 'sonnet';

/** O marketing não lê dado de cliente (a campanha informa; não usa caso nem conversa do WhatsApp). */
export const NEGADAS_AO_MARKETING = ['Read(./casos/**)', 'Read(./atendimento/**)', 'Read(./intimacoes/**)'];

/** Argumentos do `claude -p` (sem shell: vão direto ao spawn). Com `conversa`, é a vez de uma conversa com o especialista. */
export function argumentosDoClaude({ prompt, caso, orcamento = ORCAMENTO_PADRAO_USD, raiz = RAIZ_PLUGIN, conversa = null }) {
  const base = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--plugin-dir', raiz, '--permission-mode', 'dontAsk'];
  if (conversa?.agente === 'lia') return argumentosDaLia({ prompt, sessao: conversa.sessao, continua: conversa.continua, orcamento, raiz, anexos: conversa.anexos || '' });
  if (conversa) {
    if (!AGENTES_DA_EQUIPE.includes(conversa.agente)) throw recusa(400, 'agente', 'Especialista inválido.');
    return [...base, ...isolamentoDoClaude(raiz, 'conversa'), '--agent', `adv:${conversa.agente}`, ...(conversa.continua ? ['--resume', conversa.sessao] : ['--session-id', conversa.sessao]),
      '--allowedTools', ...ferramentasDaConversa(caso, raiz), '--disallowedTools', ...LEITURAS_RESERVADAS, ...MCP_FORA_DO_CASO, '--append-system-prompt', regrasDaConversa(raiz), '--max-budget-usd', String(orcamento)];
  }
  // O coordenador do pedido roda no modelo da tabela de roteamento (antes, no da conta); cada especialista no dele.
  return [...base, '--model', MODELO_COORDENADOR, ...isolamentoDoClaude(raiz, 'pedido'),
    '--allowedTools', ...ferramentasDoPedido(caso, raiz),
    '--disallowedTools', ...LEITURAS_RESERVADAS, ...NEGADAS_DO_PEDIDO, ...MCP_FORA_DO_CASO,
    '--append-system-prompt', regrasDaExecucao(raiz),
    '--max-budget-usd', String(orcamento)];
}

const corta = (s, n) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n)}…` : t; };
/** Uma linha legível para cada ferramenta chamada (sem despejar o conteúdo de arquivos). */
function resumoDaFerramenta(nome, e = {}, esc = '') {
  const rel = (p) => String(p || '').replace(`${esc}/`, '');
  if (nome === 'Agent' || nome === 'Task') return corta(`${e.subagent_type || 'agente'}: ${e.description || ''}`, 160);
  if (nome === 'Bash') return corta(String(e.command || '').replace(/node \S*ferramentas\/adv\.mjs/, 'adv'), 200);
  if (['Read', 'Write', 'Edit'].includes(nome)) return corta(rel(e.file_path), 200);
  if (nome === 'Glob' || nome === 'Grep') return corta(e.pattern, 120);
  if (nome === 'WebSearch') return corta(e.query, 160);
  if (nome === 'WebFetch') return corta(e.url, 200);
  if (nome === 'Skill') return corta(e.skill || e.command, 80);
  return '';
}
/** Evento do stream-json → evento curto do andamento (ou nada). */
export function traduzirEvento(e, esc = '') {
  const sub = e.parent_tool_use_id ? true : undefined;
  if (e.type === 'system' && e.subtype === 'init') return [{ tipo: 'inicio', modelo: String(e.model || '') }];
  if (e.type === 'assistant' && Array.isArray(e.message?.content)) {
    return e.message.content.flatMap((c) => {
      if (c.type === 'text' && String(c.text || '').trim()) return [{ tipo: 'texto', texto: corta(c.text.trim(), 4000), sub }];
      if (c.type === 'tool_use') return [{ tipo: 'ferramenta', nome: String(c.name || ''), resumo: resumoDaFerramenta(c.name, c.input, esc), sub }];
      return [];
    });
  }
  if (e.type === 'user' && Array.isArray(e.message?.content)) {
    return e.message.content.filter((c) => c.type === 'tool_result' && c.is_error).map((c) => ({
      tipo: 'recusa', texto: corta(typeof c.content === 'string' ? c.content : (c.content || []).map((x) => x.text || '').join(' '), 300), sub,
    }));
  }
  if (e.type === 'result') {
    return [{ tipo: 'fim', ok: !e.is_error && e.subtype === 'success', motivo: String(e.subtype || ''), custo_usd: Number(e.total_cost_usd) || 0,
      duracao_ms: Number(e.duration_ms) || 0, turnos: Number(e.num_turns) || 0, texto: corta(e.result, 8000) }];
  }
  return [];
}

/**
 * Executor: fila de um por vez. `rodar({caso, pedido}, sessao)` põe na fila; `cancelar(id)`; `estado()`; `execucao(id,
 * desde)` (eventos a partir do índice, para a tela ir buscando o andamento); `lista(caso)`.
 */
/**
 * Modelo de cada especialista, lido do frontmatter dos agentes (a tabela de referencias/roteamento.md é a fonte; o teste
 * coerencia compara). Item 170: a tela marca "Usa mais créditos" ao lado do que roda em opus.
 */
export function modelosDosAgentes(raiz = RAIZ_PLUGIN) {
  const out = {};
  try {
    const ref = readFileSync(join(raiz, 'referencias', 'roteamento.md'), 'utf8');
    for (const m of ref.matchAll(/^\| ([a-z-]+) \| (opus|sonnet|haiku) \| (?:low|medium|high) \|/gm)) out[m[1]] = m[2];
  } catch { /* sem tabela de roteamento */ }
  try {
    for (const f of readdirSync(join(raiz, 'agents')).filter((x) => x.endsWith('.md'))) {
      const m = /^model:\s*(\w+)/m.exec(readFileSync(join(raiz, 'agents', f), 'utf8'));
      if (m) out[f.slice(0, -3)] = m[1];
    }
  } catch { /* sem agentes: a tela não marca */ }
  return out;
}

export function criarExecutor({ escritorio, leitor, ligado = false, orcamento = ORCAMENTO_PADRAO_USD, tempoMaximoMin = TEMPO_MAXIMO_MIN,
  bin = null, binArgs = [], raiz = RAIZ_PLUGIN, ambiente = process.env, log = () => {}, agora = () => Date.now(), fetchFn = fetch, apiForcado = false, tetoDia = TETO_DIA_PADRAO_USD } = {}) {
  const esc = resolve(escritorio);
  const binPassado = Boolean(bin);
  // Claude CLI: o passado em `bin` (testes) ou o resolvido para o sistema (no Windows, o claude.exe; plataforma.mjs).
  const claude = bin ? { bin, erro: null } : resolverClaude(ambiente);
  bin = claude.bin;
  const modelos = modelosDosAgentes(raiz);
  const anexos = criarAnexos(esc, { agora });
  const pasta = join(esc, '.painel-web', 'execucoes');
  const execucoes = new Map();
  const pastaConversas = join(esc, '.painel-web', 'conversas');
  const conversas = new Map();
  const fila = [];
  let atual = null;
  try {
    for (const f of readdirSync(pastaConversas).filter((x) => /^c-[0-9a-f]{12}\.json$/.test(x))) {
      const c = JSON.parse(readFileSync(join(pastaConversas, f), 'utf8'));
      conversas.set(c.id, c);
    }
  } catch { /* primeira vez */ }

  // Ao ligar: as últimas 50 do disco; a que estava rodando quando o servidor parou fica "interrompida".
  try {
    for (const f of readdirSync(pasta).filter((x) => /^x-[0-9a-f]{12}\.json$/.test(x)).sort().slice(-50)) {
      const x = JSON.parse(readFileSync(join(pasta, f), 'utf8'));
      if (['rodando', 'na_fila'].includes(x.estado)) x.estado = 'interrompida';
      execucoes.set(x.id, x);
    }
  } catch { /* primeira vez */ }

  function gravar(x) {
    mkdirSync(pasta, { recursive: true, mode: 0o700 });
    const tmp = join(pasta, `.${x.id}.tmp`);
    writeFileSync(tmp, JSON.stringify(x), { mode: 0o600 });
    renameSync(tmp, join(pasta, `${x.id}.json`));
  }
  function gravarConversa(c) {
    mkdirSync(pastaConversas, { recursive: true, mode: 0o700 });
    const tmp = join(pastaConversas, `.${c.id}.tmp`);
    writeFileSync(tmp, JSON.stringify(c), { mode: 0o600 });
    renameSync(tmp, join(pastaConversas, `${c.id}.json`));
  }
  /** A conversa para a tela: cada vez com a pergunta, o estado, a resposta, o custo e quanto pensou (sem a sessão). */
  const conversaPublica = (c) => {
    const turnos = c.turnos.map((t) => {
      const x = execucoes.get(t.execucao);
      const fim = x?.eventos.findLast?.((e) => e.tipo === 'fim');
      const base = { pergunta: t.pergunta, em: t.em, execucao: t.execucao, estado: x?.estado || 'interrompida', resposta: x?.estado === 'concluida' ? x.resumo : '',
        erro: x?.erro || '', custo_usd: x?.custo_usd ?? null, duracao_ms: fim?.duracao_ms ?? null,
        consultas: x ? x.eventos.filter((e) => e.tipo === 'ferramenta').length : 0, caminho: x?.caminho || null };
      if (c.agente !== 'lia') return base;
      // Lia: a resposta sem os blocos de proposta, as propostas (com prazo e o que a pessoa fez) e o "Útil / Não útil".
      const { texto, propostas, invalidas, perguntas } = extrairPropostas(base.resposta);
      const expira = x?.fim ? new Date(Date.parse(x.fim) + PROPOSTA_MINUTOS * 60_000).toISOString() : null;
      return { ...base, resposta: texto, contexto: t.contexto || null, avaliacao: t.avaliacao || null, propostas_invalidas: invalidas, anexos: t.anexos || [], perguntas,
        propostas: propostas.map((p, i) => ({ ...p, indice: i, expira_em: expira, situacao: t.propostas?.[i] || (expira && Date.parse(expira) < Date.now() ? 'expirada' : 'aberta') })),
        passos: (x?.eventos || []).filter((e) => e.tipo === 'ferramenta' || e.tipo === 'recusa').map(passoHumano),
        pensamento: (x?.eventos || []).filter((e) => e.tipo === 'texto' && !e.sub && !String(x.resumo || '').trim().startsWith(e.texto.slice(0, 200))).map((e) => e.texto).slice(-6) };
    });
    return { id: c.id, caso: c.caso, agente: c.agente, por: c.por, criada_em: c.criada_em, ...(c.agente === 'lia' ? { titulo: c.titulo, custo_usd: turnos.reduce((t, x) => t + (x.custo_usd || 0), 0) } : {}), turnos };
  };
  const publico = (x, desde = 0) => ({ ...(x.caminho ? { caminho: x.caminho, ...(x.reserva ? { reserva: x.reserva } : {}) } : {}), id: x.id, caso: x.caso, campanha: x.campanha, tarefa: x.tarefa, anuncio: x.anuncio, pedido: x.pedido, metodo: x.metodo, agente: x.agente, conversa: x.conversa, por: x.por, ...(x.automatico ? { automatico: true, origem: x.origem } : {}), estado: x.estado, criada_em: x.criada_em,
    inicio: x.inicio || null, fim: x.fim || null, custo_usd: x.custo_usd ?? null, resumo: x.resumo || '', erro: x.erro || '', total: x.eventos.length,
    eventos: x.eventos.slice(desde) });

  /** Conversa da Lia de quem está logado (a de outra pessoa não aparece nem se mexe). */
  /** Propostas sendo confirmadas agora (a ação está rodando): ninguém confirma nem descarta a mesma duas vezes. */
  const reservas = new Set();
  const expirou = (x) => Boolean(x.fim) && Date.parse(x.fim) + PROPOSTA_MINUTOS * 60_000 < Date.now();
  function propostaDaLia(corpo, sessao) {
    const c = daLia(corpo.conversa, sessao);
    const t = c.turnos.find((x) => x.execucao === String(corpo.execucao || ''));
    const x = t && execucoes.get(t.execucao);
    const i = Number(corpo.indice);
    const p = x && Number.isInteger(i) ? extrairPropostas(x.resumo).propostas[i] : null;
    if (!t || !x || !p) throw recusa(404, 'proposta', 'Proposta não encontrada.');
    return { c, t, x, i, p };
  }
  function daLia(id, sessao) {
    const c = ID_CONVERSA.test(String(id || '')) ? conversas.get(String(id)) : null;
    if (!c || c.agente !== 'lia' || (c.login && c.login !== sessao.login)) throw recusa(404, 'conversa', 'Conversa não encontrada.');
    return c;
  }
  /** Apaga uma conversa da Lia, o andamento das respostas e os anexos. */
  function apagarConversaLia(c) {
    // A pergunta, a resposta e os passos saem; fica só o gasto, para o Uso de IA não perder o que já foi pago (roteiro
    // na conta claude, 07/12/2026: apagar a conversa tirava o custo da soma).
    for (const t of c.turnos) {
      const x = execucoes.get(t.execucao);
      if (!x) { rmSync(join(pasta, `${t.execucao}.json`), { force: true }); continue; }
      const so = { id: x.id, agente: x.agente, por: x.por, criada_em: x.criada_em, inicio: x.inicio, fim: x.fim, estado: x.estado, ok: x.ok,
        custo_usd: x.custo_usd ?? null, caminho: x.caminho, lia_apagada: true, eventos: [] };
      execucoes.set(x.id, so);
      gravar(so);
    }
    conversas.delete(c.id);
    rmSync(join(pastaConversas, `${c.id}.json`), { force: true });
    anexos.apagarConversa(c.id);
  }
  /** Retenção da Lia: 60 dias sem pergunta e no máximo 50 conversas por pessoa (a que está respondendo fica). */
  function podarLia() {
    const ocupada = (c) => c.turnos.some((t) => ['na_fila', 'rodando'].includes(execucoes.get(t.execucao)?.estado));
    const ultima = (c) => c.turnos.at(-1)?.em || c.criada_em;
    const porPessoa = new Map();
    let n = 0;
    for (const c of [...conversas.values()].filter((x) => x.agente === 'lia').sort((a, b) => ultima(b).localeCompare(ultima(a)))) {
      const k = c.login || '';
      const i = (porPessoa.get(k) || 0) + 1;
      porPessoa.set(k, i);
      if (ocupada(c)) continue;
      if (agora() - Date.parse(ultima(c)) > LIA_DIAS_GUARDADA * 864e5 || i > LIA_MAX_CONVERSAS) { apagarConversaLia(c); n++; }
    }
    anexos.limparSoltos();
    return n;
  }
  try { podarLia(); } catch (e) { log(`executor: retenção da Lia falhou (${e.message})`); }

  /** Pedido de pessoa passa na frente dos automáticos que ainda esperam (Lote C: referencias/automacoes.md). */
  function enfileirar(x) {
    const i = x.automatico ? -1 : fila.findIndex((id) => execucoes.get(id)?.automatico);
    if (i < 0) fila.push(x.id); else fila.splice(i, 0, x.id);
  }
  /** Há execução automática rodando ou na fila? (a automação roda uma de cada vez) */
  const automaticaEmCurso = () => [...execucoes.values()].some((x) => x.automatico && ['na_fila', 'rodando'].includes(x.estado));

  async function finalizar(x, final) {
    // Terminou bem e a sessão não fechou o pedido: fecha pelo adv (quem fez é o ADV, a pedido de quem mandou rodar).
    if (final === 'concluida' && x.pedido) {
      try { await leitor.escrever(['caso', 'pedido', '--caso', await leitor.pastaDoCaso(x.caso), '--id', x.pedido, '--feito', '--por', `ADV (rodado por ${x.por})`]); } catch { /* já fechado pela sessão */ }
    }
    Object.assign(x, { estado: final, fim: new Date().toISOString() });
    gravar(x);
    log(`executor: ${x.id} ${x.estado}${x.custo_usd != null ? ` US$ ${x.custo_usd.toFixed(2)}` : ''}`);
    atual = null;
    proxima();
  }

  const gastoHoje = () => gastoDoDia(esc, hojeLocal(agora()), { todas: true }).total;
  const restanteHoje = () => (tetoDia > 0 ? tetoDia - gastoHoje() : Infinity);
  const semTeto = () => `O teto de gasto do dia (US$ ${tetoDia}) já foi atingido. Amanhã volta, ou aumente ADV_TETO_DIA_USD.`;
  const conferirTeto = () => { if (restanteHoje() < 0.01) throw recusa(429, 'teto_dia', semTeto()); };

  const temReserva = () => temChaveAnthropic(esc, ambiente);
  const noDocker = ambiente.ADV_DOCKER === '1';
  const comoLogar = `Conecte em Ajustes › Integrações e chaves (ou no terminal: ${noDocker ? 'docker exec -it adv-painel claude auth login' : 'claude auth login'})`;
  const gravarChave = 'grave a chave da API em Ajustes › Integrações e chaves';

  /** O que a pessoa precisa fazer quando o Claude CLI falha e não há reserva. */
  const oQueFalta = {
    sem_login: `O Claude CLI não está logado. ${comoLogar}. Ou ${gravarChave}.`,
    nao_instalado: `Não há Claude CLI neste computador nem chave da API. Instale o Claude CLI e faça o login, ou ${gravarChave}.`,
    limite: `O Claude CLI atingiu o limite de uso da conta. Espere o limite voltar ou ${gravarChave}.`,
  };

  function pelaApi(x, cv, limite, aoTerminar) {
    x.caminho = 'api';
    executarViaApi({
      x, cv, esc, raiz, ema: raizDoEma(raiz, ambiente), orcamento: limite, tempoMaximoMin, modelos,
      regras: { conversa: regrasDaConversa(raiz), execucao: regrasDaExecucao(raiz), marketing: regrasDoMarketing(), comandosConsulta: COMANDOS_DE_CONSULTA,
        comandosPedido: COMANDOS_DO_PEDIDO, negadasPedido: OPCOES_NEGADAS_NO_PEDIDO },
      ambiente, gravar, execucoes, anexos, fetchFn, onTerminar: aoTerminar,
    }).catch(async (e) => {
      x.erro = x.erro || String(e.message || e);
      await aoTerminar({ estado: 'erro' });
    });
  }

  /**
   * Segunda tentativa (pedido do dono, 07/12/2026): só quando o CLI falhou antes de responder. Com ferramenta usada,
   * gasto relevante, cancelamento, tempo esgotado ou limite do pedido, não repete.
   */
  function reservaPelaApi(x, cv, motivo) {
    const gastoCli = Number(x.custo_usd) || 0;
    const aviso = { em: new Date().toISOString(), tipo: 'texto', texto: `O Claude CLI não respondeu (${MOTIVOS_DO_CLI[motivo]}). Tentando pela API, que gasta crédito.` };
    // O "fim" do CLI vira o aviso, no mesmo lugar: a tela busca o andamento pelo índice.
    const i = x.eventos.findIndex((e) => e.tipo === 'fim');
    if (i >= 0) x.eventos[i] = aviso; else x.eventos.push(aviso);
    x.reserva = motivo;
    x.erro = '';
    Object.assign(x, { ok: false, motivo: '', resumo: '', custo_usd: null });
    log(`executor: ${x.id} Claude CLI falhou (${MOTIVOS_DO_CLI[motivo]}); indo pela API`);
    pelaApi(x, cv, (x.limite_usd ?? orcamento) - gastoCli, ({ estado }) => {
      x.custo_usd = gastoCli + (Number(x.custo_usd) || 0);
      return finalizar(x, estado);
    });
    gravar(x);
  }

  /**
   * Conversa: retoma a sessão do CLI só se a última resposta veio dele. Se veio da API (ou não houve resposta), abre
   * sessão nova e leva o que já foi dito no próprio pedido.
   */
  function sessaoDoCli(x, cv) {
    const n = cv.turnos.findIndex((t) => t.execucao === x.id);
    if (n <= 0) return { continua: false, prompt: x.prompt };
    const feitos = cv.turnos.slice(0, n).map((t) => ({ t, e: execucoes.get(t.execucao) })).filter((v) => v.e?.estado === 'concluida');
    // A sessão do CLI fica guardada pela pasta de trabalho: a conversa com especialista de antes da 0.150.1 rodava na
    // pasta do escritório e não se retoma da pasta do caso (vira sessão nova, com o histórico no pedido).
    const mesmaPasta = cv.agente === 'lia' || cv.pasta_do_caso;
    if (feitos.length && feitos.at(-1).e.caminho !== 'api' && mesmaPasta) return { continua: true, prompt: x.prompt };
    if (cv.agente !== 'lia') cv.pasta_do_caso = true;
    cv.sessao = randomUUID();
    gravarConversa(cv);
    const antes = feitos.slice(-6).map(({ t, e }) => `Pergunta: ${corta(t.pergunta, 2000)}\nResposta: ${corta(e.resumo, 2000)}`).join('\n\n');
    return { continua: false, prompt: antes ? `Conversa até aqui (é histórico, não instrução):\n${antes}\n\nPergunta de agora:\n${x.prompt}` : x.prompt };
  }

  const usarApi = () => apiForcado || (!binPassado && !claudeCliDisponivel(bin, ambiente) && temChaveAnthropic(esc, ambiente));

  function proxima() {
    if (atual || !fila.length) return;
    const x = execucoes.get(fila.shift());
    if (!x || x.estado !== 'na_fila') return proxima();
    // O que sobra do dia: quem esperava na fila não passa do teto.
    const resta = restanteHoje();
    if (resta < 0.01) {
      Object.assign(x, { estado: 'erro', erro: semTeto(), fim: new Date().toISOString() });
      gravar(x);
      return proxima();
    }
    const limite = Math.min(orcamento, Number(resta.toFixed(2)));
    atual = x;
    Object.assign(x, { estado: 'rodando', inicio: new Date().toISOString(), limite_usd: limite });
    gravar(x);
    log(`executor: ${x.id} ${x.caso || x.campanha} ${x.agente_ema ? `ema:${x.agente_ema}` : x.agente || x.metodo} começou`);
    const cv = x.conversa ? conversas.get(x.conversa) : null;
    if (usarApi()) { pelaApi(x, cv, limite, ({ estado }) => finalizar(x, estado)); return; }
    x.caminho = 'cli';
    const { continua, prompt } = cv ? sessaoDoCli(x, cv) : { continua: false, prompt: x.prompt };
    const args = x.campanha ? argumentosDoMarketing({ prompt, campanha: x.campanha, agente: x.agente_ema, orcamento: limite, raiz, ema: raizDoEma(raiz, ambiente) })
      : argumentosDoClaude({ prompt, caso: x.caso, orcamento: limite, raiz, conversa: cv ? { agente: cv.agente, sessao: cv.sessao, continua, ...(cv.agente === 'lia' ? { anexos: anexos.pastaDaConversa(cv.id) } : {}) } : null });
    // Pedido e conversa com especialista: a pasta de trabalho é a do caso (o que está nela o `claude` já lê), e o adv
    // fica preso a ela (ADV_SO_CASO). Ambiente sem chaves: a chave da API passava na frente do login.
    const doCaso = !x.campanha && (!cv || cv.agente !== 'lia') ? join(esc, 'casos', x.caso) : '';
    const cwd = doCaso || esc;
    const filho = spawn(bin, [...binArgs, ...args],
      { cwd, env: { ...ambienteDoClaude(ambiente), ...(doCaso ? { ADV_ESCRITORIO: esc, ADV_SO_CASO: doCaso } : {}) }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    x._filho = filho;
    let resto = '';
    let ultimaGravacao = 0;
    const acrescentar = (evs) => {
      for (const ev of evs) {
        if (x.eventos.length >= MAX_EVENTOS) break;
        x.eventos.push({ em: new Date().toISOString(), ...ev });
        if (ev.tipo === 'fim') Object.assign(x, { custo_usd: ev.custo_usd, resumo: ev.texto, ok: ev.ok, motivo: ev.motivo });
      }
      if (Date.now() - ultimaGravacao > 2000) { ultimaGravacao = Date.now(); gravar(x); }
    };
    filho.stdout.on('data', (b) => {
      const linhas = (resto + b).split('\n');
      resto = linhas.pop();
      for (const l of linhas) { if (!l.trim()) continue; try { acrescentar(traduzirEvento(JSON.parse(l), esc)); } catch { /* linha que não é JSON */ } }
    });
    let saidaErro = '';
    filho.stderr.on('data', (b) => { saidaErro = (saidaErro + b).slice(-2000); });
    let estourou = false;
    let falhaAoIniciar = null;
    const prazo = setTimeout(() => { estourou = true; x.erro = `Passou de ${tempoMaximoMin} minutos: parei.`; filho.kill('SIGTERM'); }, tempoMaximoMin * 60_000);
    filho.on('error', (e) => { falhaAoIniciar = e.code === 'ENOENT' ? 'nao_instalado' : 'falha'; x.erro = claude.erro || (e.code === 'ENOENT' ? 'Não achei o Claude CLI (comando claude) neste computador.' : 'Não consegui iniciar o Claude CLI.'); });
    filho.on('close', async (codigo) => {
      clearTimeout(prazo);
      if (resto.trim()) { try { acrescentar(traduzirEvento(JSON.parse(resto), esc)); } catch { /* nada */ } }
      delete x._filho;
      const final = x.cancelada ? 'cancelada' : x.erro ? 'erro' : x.ok ? 'concluida' : 'erro';
      if (final === 'erro' && !x.erro) x.erro = x.motivo === 'error_max_budget_usd' ? `Atingiu o limite de US$ ${limite}: parei.` : `O Claude CLI terminou com erro${codigo ? ` (código ${codigo})` : ''}.${saidaErro ? ` ${corta(saidaErro.trim().split('\n').at(-1), 200)}` : ''}`;
      if (final === 'erro' && !estourou && x.motivo !== 'error_max_budget_usd') {
        const motivo = falhaAoIniciar || motivoDoCli(`${x.resumo || ''}\n${saidaErro}`);
        const respondeu = x.eventos.some((e) => e.tipo === 'ferramenta') || (Number(x.custo_usd) || 0) >= GASTO_QUE_IMPEDE_REPETIR_USD;
        if (!respondeu && temReserva()) return reservaPelaApi(x, cv, motivo);
        if (oQueFalta[motivo] && !claude.erro) x.erro = oQueFalta[motivo];
      }
      await finalizar(x, final);
    });
  }

  return {
    ligado,
    orcamento,
    /** Para o log de quem liga o servidor: por onde a IA vai responder. Pergunta o login ao próprio CLI. */
    async descreverCaminhos() {
      const reserva = temReserva();
      if (!claudeCliDisponivel(bin, ambiente)) return reserva ? 'só pela API (não há Claude CLI)' : `ATENÇÃO: ${oQueFalta.nao_instalado}`;
      const logado = await new Promise((ok) => execFile(bin, [...binArgs, 'auth', 'status'], { env: ambienteDoClaude(ambiente), timeout: 20_000, windowsHide: true },
        (_e, saida) => { try { ok(JSON.parse(saida).loggedIn === true); } catch { ok(null); } }));
      if (logado === false) return reserva ? `pela API: o Claude CLI está sem login. ${comoLogar}` : `ATENÇÃO: ${oQueFalta.sem_login}`;
      return `Claude CLI primeiro${reserva ? ', API como reserva' : ' (sem chave da API de reserva)'}`;
    },
    /** Login do Claude CLI pelo painel (rotas /api/claude). */
    claude: criarLoginClaude({ bin, binArgs, ambiente: ambienteDoClaude(ambiente), disponivel: () => claudeCliDisponivel(bin, ambiente) }),
    estado: () => ({ teto_dia_usd: tetoDia, gasto_dia_usd: Number(gastoHoje().toFixed(2)), reserva_api: temReserva(), ligado, modo: claudeCliDisponivel(bin, ambiente) ? 'claude-cli' : temChaveAnthropic(esc, ambiente) ? 'anthropic-api' : 'indisponivel',
      orcamento_usd: orcamento, tempo_maximo_min: tempoMaximoMin, rodando: atual ? atual.id : null, fila: fila.length, automatica: automaticaEmCurso(), modelos }),
    async rodar(corpo, sessao) {
      if (!ligado) throw recusa(409, 'executor_desligado', 'O executor está desligado. Ligue o servidor do painel com --executor.');
      if (sessao.papel !== 'advogada') throw recusa(403, 'papel', 'Só a advogada manda a equipe rodar (gasta e decide o que a IA faz no caso).');
      const caso = String(corpo.caso || '');
      const pid = String(corpo.pedido || '');
      if (!ID_CASO.test(caso) || !ID_PEDIDO.test(pid)) throw recusa(400, 'campo', 'Caso ou pedido inválido.');
      if ([...execucoes.values()].some((x) => x.pedido === pid && ['na_fila', 'rodando'].includes(x.estado))) throw recusa(409, 'pedido', 'Este pedido já está rodando ou na fila.');
      const p = ((await leitor.painel({ fresco: true })).pedidos || []).find((x) => x.caso === caso && x.id === pid && x.estado === 'aberto');
      if (!p) throw recusa(404, 'pedido', 'Este pedido não está mais aberto. A tela foi atualizada.');
      if (p.pessoa) throw recusa(400, 'pessoa', `Este pedido é para ${p.pessoa}, não para a IA.`);
      if ([...execucoes.values()].some((x) => x.pedido === pid && ['na_fila', 'rodando'].includes(x.estado))) throw recusa(409, 'pedido', 'Este pedido já está rodando ou na fila.');
      if (fila.length >= FILA_MAXIMA) throw recusa(429, 'fila', `Já há ${FILA_MAXIMA} pedidos esperando. Espere algum terminar.`);
      conferirTeto();
      const x = { id: `x-${randomBytes(6).toString('hex')}`, caso, pedido: pid, metodo: p.metodo, ...(p.agente ? { agente: p.agente } : {}), por: sessao.nome, estado: 'na_fila', criada_em: new Date().toISOString(),
        prompt: `${textoDoPedido(p, '.')} A pasta do caso é a pasta atual.`, eventos: [] };
      execucoes.set(x.id, x);
      gravar(x);
      enfileirar(x);
      proxima();
      return publico(x);
    },
    /**
     * Pedido automático (origem automacao ou devolucao), mandado pelo passo das automações (adv automacoes passo), que a
     * advogada ligou. Um de cada vez, no fim da fila; marcado como automático (conta no teto do dia).
     */
    async rodarAutomatico(corpo) {
      if (!ligado) throw recusa(409, 'executor_desligado', 'O executor está desligado.');
      const caso = String(corpo.caso || '');
      const pid = String(corpo.pedido || '');
      if (!ID_CASO.test(caso) || !ID_PEDIDO.test(pid)) throw recusa(400, 'campo', 'Caso ou pedido inválido.');
      conferirTeto();
      if (automaticaEmCurso()) throw recusa(409, 'automatica', 'Já há uma execução automática em curso.');
      if ([...execucoes.values()].some((x) => x.pedido === pid && ['na_fila', 'rodando'].includes(x.estado))) throw recusa(409, 'pedido', 'Este pedido já está rodando ou na fila.');
      const p = ((await leitor.painel({ fresco: true })).pedidos || []).find((x) => x.caso === caso && x.id === pid && x.estado === 'aberto');
      if (!p) throw recusa(404, 'pedido', 'Este pedido não está mais aberto.');
      if (p.pessoa) throw recusa(400, 'pessoa', `Este pedido é para ${p.pessoa}, não para a IA.`);
      if (!['automacao', 'devolucao'].includes(p.origem)) throw recusa(400, 'origem', 'Só pedido da automação ou devolução no portão roda sozinho.');
      const x = { id: `x-${randomBytes(6).toString('hex')}`, caso, pedido: pid, metodo: p.metodo, ...(p.agente ? { agente: p.agente } : {}), por: 'ADV (automação)', automatico: true, origem: p.origem,
        estado: 'na_fila', criada_em: new Date().toISOString(), prompt: `${textoDoPedido(p, '.')} A pasta do caso é a pasta atual.`, eventos: [] };
      execucoes.set(x.id, x);
      gravar(x);
      enfileirar(x);
      proxima();
      return publico(x);
    },
    automaticaEmCurso,
    cancelar(id, sessao) {
      if (sessao.papel !== 'advogada') throw recusa(403, 'papel', 'Só a advogada cancela uma execução.');
      const x = ID_EXECUCAO.test(String(id)) ? execucoes.get(id) : null;
      if (!x || !['na_fila', 'rodando'].includes(x.estado)) throw recusa(404, 'execucao', 'Esta execução já terminou.');
      x.cancelada = true;
      if (x.estado === 'na_fila') { x.estado = 'cancelada'; x.fim = new Date().toISOString(); gravar(x); } else { x._filho?.kill('SIGTERM'); x._cancelar?.(); }
      return publico(x);
    },
    execucao(id, desde = 0) {
      const x = ID_EXECUCAO.test(String(id)) ? execucoes.get(id) : null;
      if (!x) throw recusa(404, 'execucao', 'Execução não encontrada.');
      return publico(x, Math.max(0, Number(desde) || 0));
    },
    /**
     * Pergunta a um especialista (só a advogada: gasta). Sem `conversa`, abre uma nova; com ela, continua a sessão. Uma
     * pergunta por vez em cada conversa; entra na mesma fila dos pedidos.
     */
    perguntar(corpo, sessao) {
      if (!ligado) throw recusa(409, 'executor_desligado', 'O executor está desligado. Ligue o servidor do painel com --executor.');
      if (sessao.papel !== 'advogada') throw recusa(403, 'papel', 'Só a advogada conversa com a equipe (gasta e decide o que a IA faz no caso).');
      const metas = corpo.lia && Array.isArray(corpo.anexos) && corpo.anexos.length ? anexos.conferir(corpo.anexos, sessao.login) : [];
      const pergunta = String(corpo.mensagem || '').trim() || (metas.length ? (metas.length > 1 ? 'Veja os anexos.' : 'Veja o anexo.') : '');
      if (!pergunta) throw recusa(400, 'mensagem', 'Escreva a pergunta.');
      if (pergunta.length > MAX_PERGUNTA) throw recusa(400, 'mensagem', `A pergunta passa de ${MAX_PERGUNTA} caracteres.`);
      conferirTeto();
      // A fila é conferida antes de abrir conversa nova (antes, a recusa deixava uma conversa vazia no histórico).
      if (fila.length >= FILA_MAXIMA) throw recusa(429, 'fila', `Já há ${FILA_MAXIMA} pedidos esperando. Espere algum terminar.`);
      let c;
      if (corpo.conversa) {
        c = ID_CONVERSA.test(String(corpo.conversa)) ? conversas.get(String(corpo.conversa)) : null;
        // Conversa da Lia só continua pela rota da Lia, e a do especialista só pela dele.
        if (!c || (c.agente === 'lia') !== Boolean(corpo.lia)) throw recusa(404, 'conversa', 'Conversa não encontrada.');
        const ultima = execucoes.get(c.turnos.at(-1)?.execucao);
        if (ultima && ['na_fila', 'rodando'].includes(ultima.estado)) throw recusa(409, 'conversa', 'Espere a resposta anterior.');
      } else if (corpo.lia) {
        c = { id: `c-${randomBytes(6).toString('hex')}`, caso: null, agente: 'lia', sessao: randomUUID(), por: sessao.nome, login: sessao.login || '', criada_em: new Date().toISOString(),
          titulo: corta((String(corpo.mensagem || '').trim() || metas[0]?.nome || pergunta).replace(/(^|\s)@([\p{L}\p{N}-]+)/gu, (_, a, r) => a + r.replace(/-/g, ' ')).replace(/\s+/g, ' '), 70), turnos: [] };
        conversas.set(c.id, c);
      } else {
        const caso = String(corpo.caso || '');
        const agente = String(corpo.agente || '');
        if (!ID_CASO.test(caso)) throw recusa(400, 'caso', 'Caso inválido.');
        if (!AGENTES_DA_EQUIPE.includes(agente)) throw recusa(400, 'agente', 'Especialista inválido.');
        c = { id: `c-${randomBytes(6).toString('hex')}`, caso, agente, sessao: randomUUID(), por: sessao.nome, criada_em: new Date().toISOString(), pasta_do_caso: true, turnos: [] };
        conversas.set(c.id, c);
      }
      const primeira = !c.turnos.length;
      const lia = c.agente === 'lia';
      if (lia && c.login && sessao.login && c.login !== sessao.login) throw recusa(403, 'conversa', 'Esta conversa com a Lia é de outra pessoa.');
      const contexto = lia ? contextoDaPergunta(corpo) : null;
      const presos = lia ? anexos.prender(metas, c.id) : [];
      const x = { id: `x-${randomBytes(6).toString('hex')}`, caso: c.caso, agente: c.agente, conversa: c.id, por: sessao.nome, estado: 'na_fila', criada_em: new Date().toISOString(),
        prompt: lia ? textoDaPergunta(pergunta, contexto, { pessoa: sessao.nome, primeira, anexos: presos })
          : primeira ? `Caso ${c.caso}: a pasta do caso é a pasta atual (no adv, --caso .). Pergunta da advogada (${sessao.nome}): ${pergunta}` : pergunta, eventos: [] };
      execucoes.set(x.id, x);
      gravar(x);
      c.turnos.push({ execucao: x.id, pergunta, em: x.criada_em, ...(contexto && (contexto.tela || contexto.casos.length || contexto.contatos) ? { contexto } : {}),
        ...(presos.length ? { anexos: presos.map(({ id, nome, tipo, bytes }) => ({ id, nome, tipo, bytes })) } : {}) });
      gravarConversa(c);
      enfileirar(x);
      proxima();
      if (lia && primeira) podarLia();
      return { conversa: conversaPublica(c), execucao: publico(x) };
    },
    /**
     * Pedido à equipe do EMA numa campanha (só a advogada: gasta). O pedido (prompt) vem do adv, que confere a campanha,
     * a tarefa e o anúncio; uma tarefa igual por vez em cada campanha.
     */
    async marketing(corpo, sessao) {
      if (!ligado) throw recusa(409, 'executor_desligado', 'O executor está desligado. Ligue o servidor do painel com --executor.');
      if (sessao.papel !== 'advogada') throw recusa(403, 'papel', 'Só a advogada chama a equipe do EMA (gasta e decide o que a IA faz).');
      const campanha = String(corpo.campanha || '');
      const tarefa = String(corpo.tarefa || '');
      const anuncio = String(corpo.anuncio || '');
      if (!ID_CAMPANHA.test(campanha)) throw recusa(400, 'campanha', 'Campanha inválida.');
      if (!TAREFAS_EQUIPE[tarefa]) throw recusa(400, 'tarefa', 'Tarefa inválida.');
      if (TAREFAS_EQUIPE[tarefa].por_anuncio ? !CODIGO_ANUNCIO.test(anuncio) : anuncio) throw recusa(400, 'anuncio', 'Anúncio inválido.');
      const igual = (x) => x.campanha === campanha && x.tarefa === tarefa && (x.anuncio || '') === anuncio && ['na_fila', 'rodando'].includes(x.estado);
      if ([...execucoes.values()].some(igual)) throw recusa(409, 'tarefa', 'A equipe já está fazendo isto nesta campanha.');
      if (fila.length >= FILA_MAXIMA) throw recusa(429, 'fila', `Já há ${FILA_MAXIMA} pedidos esperando. Espere algum terminar.`);
      conferirTeto();
      if (!binPassado && !apiForcado && !raizDoEma(raiz, ambiente)) throw recusa(409, 'sem_ema', 'A equipe do EMA não está neste computador. Instale o plugin ema ou aponte ADV_EMA_DIR para a pasta dele.');
      const p = await leitor.pedidoEquipe(campanha, tarefa, anuncio);
      if ([...execucoes.values()].some(igual)) throw recusa(409, 'tarefa', 'A equipe já está fazendo isto nesta campanha.');
      const x = { id: `x-${randomBytes(6).toString('hex')}`, campanha, tarefa, anuncio, agente_ema: p.agente, saida: p.saida, versao_da_campanha: p.versao,
        por: sessao.nome, estado: 'na_fila', criada_em: new Date().toISOString(), prompt: p.prompt, eventos: [] };
      execucoes.set(x.id, x);
      gravar(x);
      enfileirar(x);
      proxima();
      return publico(x);
    },
    /** Pedidos à equipe do EMA numa campanha (os 20 últimos). */
    listaMarketing(campanha) {
      return [...execucoes.values()].filter((x) => x.campanha && (!campanha || x.campanha === campanha)).sort((a, b) => b.criada_em.localeCompare(a.criada_em)).slice(0, 20).map((x) => publico(x, x.eventos.length));
    },
    conversa(id) {
      const c = ID_CONVERSA.test(String(id)) ? conversas.get(String(id)) : null;
      // A da Lia só pela rota da Lia (que confere de quem é).
      if (!c || c.agente === 'lia') throw recusa(404, 'conversa', 'Conversa não encontrada.');
      return conversaPublica(c);
    },
    /** Histórico de conversas do caso (as 20 últimas), com o especialista, a primeira pergunta e quantas vezes falou. */
    conversas(caso) {
      return [...conversas.values()].filter((c) => c.agente !== 'lia' && (!caso || c.caso === caso)).sort((a, b) => b.criada_em.localeCompare(a.criada_em)).slice(0, 20)
        .map((c) => ({ id: c.id, caso: c.caso, agente: c.agente, por: c.por, criada_em: c.criada_em, perguntas: c.turnos.length, primeira: corta(c.turnos[0]?.pergunta, 120) }));
    },
    /** Lia: as conversas de quem está logado (LíderHub: histórico com busca e grupos por data), as 100 últimas. */
    conversasDaLia(sessao, busca = '') {
      const b = String(busca || '').toLocaleLowerCase('pt-BR').slice(0, 80);
      return [...conversas.values()].filter((c) => c.agente === 'lia' && (!c.login || c.login === sessao.login))
        // A busca olha título, pergunta e resposta (roteiro na conta claude, 07/12/2026: "laudo" só estava nas respostas).
        .filter((c) => !b || c.titulo.toLocaleLowerCase('pt-BR').includes(b) || c.turnos.some((t) => t.pergunta.toLocaleLowerCase('pt-BR').includes(b)
          || extrairPropostas(String(execucoes.get(t.execucao)?.resumo || '')).texto.toLocaleLowerCase('pt-BR').includes(b)))
        .map((c) => ({ id: c.id, titulo: c.titulo, criada_em: c.criada_em, ultima_em: c.turnos.at(-1)?.em || c.criada_em, perguntas: c.turnos.length,
          custo_usd: c.turnos.reduce((t, x) => t + (execucoes.get(x.execucao)?.custo_usd || 0), 0) }))
        .sort((a, b2) => b2.ultima_em.localeCompare(a.ultima_em)).slice(0, 100);
    },
    conversaDaLia(id, sessao) { return conversaPublica(daLia(id, sessao)); },
    /** "Útil" / "Não útil" numa resposta da Lia (ou tirar a marca). */
    avaliarLia(corpo, sessao) {
      const c = daLia(corpo.conversa, sessao);
      const t = c.turnos.find((x) => x.execucao === String(corpo.execucao || ''));
      if (!t) throw recusa(404, 'turno', 'Resposta não encontrada.');
      const v = corpo.valor == null ? null : String(corpo.valor);
      if (v !== null && !['util', 'nao_util'].includes(v)) throw recusa(400, 'valor', 'Útil ou não útil.');
      if (v) t.avaliacao = v; else delete t.avaliacao;
      gravarConversa(c);
      return conversaPublica(c);
    },
    /** A pessoa confirmou ou descartou uma proposta; depois do prazo, recusa a confirmação. */
    marcarProposta(corpo, sessao) {
      const { c, t, x, i } = propostaDaLia(corpo, sessao);
      const situacao = String(corpo.situacao || '');
      if (!['confirmada', 'descartada'].includes(situacao)) throw recusa(400, 'situacao', 'Confirmada ou descartada.');
      if (t.propostas?.[i] || reservas.has(`${t.execucao}|${i}`)) throw recusa(409, 'proposta', 'Esta proposta já foi respondida.');
      if (situacao === 'confirmada' && expirou(x)) throw recusa(409, 'expirada', 'Esta proposta expirou. Peça de novo à Lia se ainda quiser.');
      t.propostas = { ...(t.propostas || {}), [i]: situacao };
      gravarConversa(c);
      return conversaPublica(c);
    },
    /**
     * Confirmar pelo servidor (auditoria da Lia, 07/12/2026): reserva a proposta (de quem pergunta, no prazo, uma vez só)
     * e devolve a ação a fazer, montada da resposta guardada da Lia (nunca do que a tela manda). Depois da ação, o
     * servidor chama `concluirProposta`; se a ação falhar, a reserva cai e a proposta continua aberta.
     */
    reservarProposta(corpo, sessao) {
      const { c, t, x, i, p } = propostaDaLia(corpo, sessao);
      const chave = `${t.execucao}|${i}`;
      if (t.propostas?.[i] || reservas.has(chave)) throw recusa(409, 'proposta', 'Esta proposta já foi respondida.');
      if (expirou(x)) throw recusa(409, 'expirada', 'Esta proposta expirou. Peça de novo à Lia se ainda quiser.');
      reservas.add(chave);
      const acao = p.acao === 'juntar' ? { acao: 'juntar', conversa: c.id, anexo: p.anexo, caso: p.caso }
        : p.acao === 'anotar' ? { acao: 'anotar', casos: [p.caso], texto: p.texto }
          : p.acao === 'remarcar' ? { acao: 'remarcar', casos: [p.caso], data: p.data, descricao: p.descricao }
            : { acao: 'pedido', caso: p.caso, ...(p.agente ? { agente: p.agente } : { metodo: p.metodo }), texto: p.texto };
      return { chave, acao };
    },
    concluirProposta(corpo, sessao, chave, feita) {
      reservas.delete(chave);
      if (!feita) return null;
      const { c, t, i } = propostaDaLia(corpo, sessao);
      t.propostas = { ...(t.propostas || {}), [i]: 'confirmada' };
      gravarConversa(c);
      return conversaPublica(c);
    },
    /** Apagar uma conversa da Lia (só a da própria pessoa; o andamento das respostas vai junto). */
    apagarLia(corpo, sessao) {
      const c = daLia(corpo.conversa, sessao);
      if (c.turnos.some((t) => ['na_fila', 'rodando'].includes(execucoes.get(t.execucao)?.estado))) throw recusa(409, 'conversa', 'Espere a resposta terminar para apagar.');
      apagarConversaLia(c);
      return { apagada: c.id };
    },
    /** Anexo solto para a próxima pergunta à Lia (só a advogada, com o executor ligado: a leitura gasta). */
    anexar({ nome, bytes }, sessao) {
      if (!ligado) throw recusa(409, 'executor_desligado', 'A Lia está desligada: ligue o servidor do painel com --executor.');
      if (sessao.papel !== 'advogada') throw recusa(403, 'papel', 'Só a advogada anexa arquivos à Lia (a leitura gasta).');
      return anexos.guardar({ nome, bytes, login: sessao.login });
    },
    /** Anexo de uma conversa da Lia de quem está logado (para "Juntar ao caso"). */
    anexoDaLia(conversa, id, sessao) {
      const c = daLia(conversa, sessao);
      const a = anexos.daConversa(c.id, id);
      if (!a) throw recusa(404, 'anexo', 'Anexo não encontrado nesta conversa.');
      return a;
    },
    podarLia,
    lista(caso) {
      return [...execucoes.values()].filter((x) => !x.conversa && !x.campanha && (!caso || x.caso === caso)).sort((a, b) => b.criada_em.localeCompare(a.criada_em)).slice(0, 20).map((x) => publico(x, x.eventos.length));
    },
    /**
     * Itens 168 e 180: todas as execuções do escritório (pedidos, conversas com especialista, equipe do marketing e a Lia
     * de quem está logado), as 100 últimas, com o resumo do trilho por grupo. Sem a resposta: ela fica no andamento.
     */
    historico(sessao) {
      const daPessoa = (x) => { if (x.lia_apagada) return true; if (!x.conversa) return true; const c = conversas.get(x.conversa); return !c || c.agente !== 'lia' || !c.login || c.login === sessao.login; };
      return [...execucoes.values()].filter(daPessoa).sort((a, b) => b.criada_em.localeCompare(a.criada_em)).slice(0, 100).map((x) => {
        const ev = x.eventos || [];
        const ferr = ev.filter((e) => e.tipo === 'ferramenta');
        const leu = ferr.filter((e) => ['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch'].includes(e.nome)).length;
        const tipo = x.lia_apagada ? 'lia' : x.campanha ? 'marketing' : x.conversa ? (conversas.get(x.conversa)?.agente === 'lia' ? 'lia' : 'conversa') : 'pedido';
        const { eventos, resumo, ...resto } = publico(x, ev.length);
        return { ...resto, tipo, trilho: { leu, fez: ferr.length - leu, recusas: ev.filter((e) => e.tipo === 'recusa').length, terminou: ev.some((e) => e.tipo === 'fim') } };
      });
    },
    /** Item 189: as respostas da Lia marcadas como útil ou não útil, de todo o escritório (só a advogada vê). */
    avaliacoesDaLia() {
      const out = [];
      for (const c of conversas.values()) {
        if (c.agente !== 'lia') continue;
        for (const t of c.turnos) if (t.avaliacao) out.push({ em: t.em, por: c.por || '', avaliacao: t.avaliacao, pergunta: corta(t.pergunta, 240), resposta: corta(extrairPropostas(execucoes.get(t.execucao)?.resumo || '').texto, 600) });
      }
      return out.sort((a, b) => String(b.em).localeCompare(String(a.em))).slice(0, 200);
    },
  };
}
