// Runner nativo pela API Messages da Anthropic (Node 22 fetch puro, sem dependências externas).
// Segunda opção do executor: quando o Claude CLI (`claude`) não está instalado ou falha antes de responder e
// `ANTHROPIC_API_KEY` está configurada em adv.env ou no ambiente. Mantém as mesmas guardas de caminho e comandos.
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, realpathSync } from 'node:fs';
import { join, resolve, relative, dirname, basename, isAbsolute, delimiter } from 'node:path';
import { acharChaves, lerVariaveis } from '../../ferramentas/lib/atendimento/chaves.mjs';
import { CLIENTE_EMA, PASTA_EQUIPE, PASTA_MARKETING } from '../../ferramentas/lib/escritorio/marketing.mjs';
import { regrasDaLia, COMANDOS_DA_LIA, OPCOES_NEGADAS, MODELO_LIA } from './lia.mjs';
import { ID_CASO } from './adv.mjs';

export const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
export const MODELOS_API = {
  haiku: process.env.ADV_MODELO_API_HAIKU || 'claude-haiku-5-5',
  sonnet: process.env.ADV_MODELO_API_SONNET || 'claude-sonnet-5-5',
  opus: process.env.ADV_MODELO_API_OPUS || 'claude-opus-5-5',
};
// Preços padrão da API (USD por milhão de tokens), página oficial platform.claude.com/docs/en/about-claude/pricing,
// lida em 06/12/2026. O Haiku 5.5 cobra $0.50 / $2.50 quando o prompt passa de 100 mil tokens; esta tabela NÃO modela
// essa faixa, então subestima o custo desses prompts longos.
const PRECOS_USD_MILHAO = {
  haiku: { in: 0.1, out: 0.5 },
  sonnet: { in: 2, out: 10 },
  opus: { in: 4, out: 20 },
};
const MAX_VOLTAS = 12;
const MAX_ARQUIVO_CHARS = 32_000;
/**
 * Por chamada (auditoria de 07/12/2026: 4096 cortava peça e o corte virava "concluída"). Sem streaming, 16 mil é o
 * recomendado para não estourar o tempo da requisição.
 */
export const MAX_TOKENS_API = 16_000;
/** Novas tentativas em sobrecarga (429, 529 e 5xx), com a espera do retry-after ou 2, 4 s. */
export const TENTATIVAS_API = 2;
const MAX_LISTA = 120;
const MAX_BUSCA_ARQUIVOS = 200;

/** Esforço de cada agente na tabela de referencias/roteamento.md (a Lia e o coordenador ficam no padrão do modelo). */
export function esforcoDoAgente(raiz, agente) {
  if (!agente) return null;
  try {
    const m = new RegExp(`^\\| ${agente.replace(/[^a-z-]/g, '')} \\| (?:opus|sonnet|haiku) \\| (low|medium|high) \\|`, 'm').exec(readFileSync(join(raiz, 'referencias', 'roteamento.md'), 'utf8'));
    return m ? m[1] : null;
  } catch { return null; }
}
const espera = (ms, signal) => new Promise((ok) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true }); });

/** Confere se o executável do Claude CLI existe no PATH (ou caminho absoluto). */
export function claudeCliDisponivel(bin, ambiente = process.env) {
  if (!bin) return false;
  if (isAbsolute(bin) || /[\\/]/.test(bin)) return existsSync(bin);
  const dirs = String(ambiente.PATH || ambiente.Path || '').split(delimiter).filter(Boolean);
  for (const d of dirs) {
    if (existsSync(join(d, bin))) return true;
  }
  return false;
}

/** Lê ANTHROPIC_API_KEY do ambiente ou do arquivo de chaves (adv.env), sem nunca retornar a chave. */
export function lerChaveAnthropic(escritorio, ambiente = process.env) {
  if (String(ambiente.ANTHROPIC_API_KEY || '').trim()) return String(ambiente.ANTHROPIC_API_KEY).trim();
  let arquivo = '';
  try {
    const r = acharChaves({ escritorio });
    if (r.existe) arquivo = r.caminho;
  } catch { /* sem escritório */ }
  const v = lerVariaveis(['ANTHROPIC_API_KEY'], { arquivo, env: ambiente });
  return String(v.ANTHROPIC_API_KEY || '').trim();
}

export const temChaveAnthropic = (escritorio, ambiente = process.env) => Boolean(lerChaveAnthropic(escritorio, ambiente));

/** Remove frontmatter YAML de um arquivo de agente para montar as instruções de sistema. */
function lerInstrucoesAgente(arquivo) {
  if (!existsSync(arquivo)) return '';
  return readFileSync(arquivo, 'utf8').replace(/^---[\s\S]*?---\s*/, '').trim();
}

/** Verifica se `alvo` está estritamente dentro da pasta `base`. */
function dentroDe(base, alvo) {
  const rel = relative(resolve(base), resolve(alvo));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

/** Caminho sem atalhos: segue links até o trecho que existe (o arquivo a gravar pode ainda não existir). */
function caminhoReal(p) {
  try { return realpathSync(p); } catch {
    const pai = dirname(p);
    return pai === p ? p : join(caminhoReal(pai), basename(p));
  }
}

/**
 * Reservado em qualquer modo (0.148.2): as chaves, os dados do painel (logins, conversas, execuções) e arquivos .env.
 * A única exceção é a pasta dos anexos da própria conversa da Lia. Sem diferenciar maiúsculas (Windows).
 */
export const PASTAS_RESERVADAS = ['chaves', '.painel-web'];
export function reservado(esc, alvo, anexosPasta = '') {
  const p = caminhoReal(resolve(alvo));
  if (/\.env$|[\\/]\.env\./i.test(p)) return true;
  if (anexosPasta && dentroDe(caminhoReal(resolve(anexosPasta)), p)) return false;
  const rel = relative(caminhoReal(resolve(esc)), p).replace(/\\/g, '/').toLowerCase();
  return PASTAS_RESERVADAS.some((r) => rel === r || rel.startsWith(`${r}/`));
}

/** Resolve caminho para leitura/escrita dentro da caixa de areia permitida para o modo atual. */
function resolverCaminho({ caminho, esc, raiz, ema, modo, caso, campanha, anexosPasta, escrita = false }) {
  const bruto = String(caminho || '').replace(/\\/g, '/').trim();
  if (!bruto || bruto.includes('\0')) throw new Error('Caminho inválido.');
  // Conversa com especialista: a pasta atual é a do caso (igual no CLI); o relativo procura nela primeiro.
  const pastaAtual = modo === 'conversa' && ID_CASO.test(String(caso)) ? join(esc, 'casos', caso) : esc;
  let absoluto = isAbsolute(bruto) ? resolve(bruto) : resolve(pastaAtual, bruto);
  if (pastaAtual !== esc && !isAbsolute(bruto) && !existsSync(absoluto) && existsSync(resolve(esc, bruto))) absoluto = resolve(esc, bruto);
  if (!escrita && !isAbsolute(bruto) && !existsSync(absoluto) && existsSync(resolve(raiz, bruto))) {
    absoluto = resolve(raiz, bruto);
  }
  if (reservado(esc, absoluto, anexosPasta)) throw new Error('Arquivo reservado: chaves e dados de acesso do painel.');

  if (escrita) {
    if (['caso.json', 'historico.jsonl'].includes(basename(caminhoReal(absoluto)).toLowerCase())) throw new Error('Este arquivo muda só pelo adv.');
    if (modo === 'lia' || modo === 'conversa') throw new Error('Modo somente leitura: escrita bloqueada.');
    if (modo === 'marketing') {
      const alvoEma = join(esc, PASTA_MARKETING, CLIENTE_EMA, campanha, PASTA_EQUIPE);
      if (!dentroDe(alvoEma, absoluto)) throw new Error(`Escrita permitida apenas em ${PASTA_MARKETING}/${CLIENTE_EMA}/${campanha}/${PASTA_EQUIPE}/.`);
      return absoluto;
    }
    if (!ID_CASO.test(caso) || !dentroDe(join(esc, 'casos', caso), absoluto)) throw new Error(`Escrita permitida apenas dentro de casos/${caso}/.`);
    return absoluto;
  }

  // Leitura: plugin (referencias/agents/skills) ou pastas permitidas do escritório
  const raizesPlugin = [raiz, ...(ema ? [ema] : [])].filter(Boolean);
  if (raizesPlugin.some((r) => dentroDe(r, absoluto))) return absoluto;
  if (modo === 'lia') {
    const permitidos = [join(esc, 'casos'), join(esc, 'atendimento'), join(esc, 'relatorios'), join(esc, 'intimacoes'), ...(anexosPasta ? [anexosPasta] : [])];
    if (permitidos.some((p) => dentroDe(p, absoluto))) return absoluto;
    throw new Error('Leitura bloqueada fora de casos/, atendimento/, relatorios/, intimacoes/ ou anexos.');
  }
  if (modo === 'conversa') {
    if (dentroDe(join(esc, 'casos', caso), absoluto)) return absoluto;
    throw new Error(`Leitura bloqueada fora de casos/${caso}/.`);
  }
  if (modo === 'marketing') {
    if (dentroDe(join(esc, PASTA_MARKETING, CLIENTE_EMA), absoluto)) return absoluto;
    throw new Error('Leitura bloqueada fora da pasta da campanha.');
  }
  if (dentroDe(esc, absoluto)) return absoluto;
  throw new Error('Leitura bloqueada fora do escritório e do plugin.');
}

/** `pode`: a mesma permissão do ler_arquivo, aplicada a cada arquivo (listar e buscar não alcançam mais do que ler). */
function listarArquivosSeguros(dir, raizExibicao, padrao, pode, max = MAX_LISTA) {
  const re = padrao ? new RegExp(padrao.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'), 'i') : null;
  const achados = [];
  const percorrer = (d) => {
    if (achados.length >= max) return;
    let itens = [];
    try { itens = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const it of itens) {
      if (it.name === 'node_modules' || it.name === '.git') continue;
      const p = join(d, it.name);
      if (it.isDirectory()) { percorrer(p); continue; }
      if (!pode(p)) continue;
      const rel = relative(raizExibicao, p).replace(/\\/g, '/');
      if (!re || re.test(rel)) achados.push(rel);
      if (achados.length >= max) break;
    }
  };
  percorrer(dir);
  return achados;
}

/** Valida e executa subcomando do `adv.mjs` sem shell (`execFile`). */
/** Flags do adv que recebem caminho: o valor precisa ficar dentro da pasta do escritório (o agente não lê fora dela). */
export const FLAGS_DE_CAMINHO = ['--escritorio', '--caso', '--arquivo', '--pasta', '--config', '--backup', '--saida', '--destino'];

/** Confere cada flag de caminho; devolve a flag recusada ou null. */
export function caminhoForaDoEscritorio(limpos, esc) {
  for (let i = 0; i < limpos.length; i++) {
    const t = String(limpos[i]);
    const igual = t.indexOf('=');
    const nome = igual > 0 ? t.slice(0, igual) : t;
    if (!FLAGS_DE_CAMINHO.includes(nome)) continue;
    const valor = igual > 0 ? t.slice(igual + 1) : limpos[i + 1];
    if (valor === undefined || String(valor).startsWith('--')) return nome;
    if (!dentroDe(esc, resolve(esc, String(valor)))) return nome;
  }
  return null;
}

export function executarAdvSeguro({ args, esc, raiz, modo, comandosPermitidos, opcoesNegadas = [], caso = '' }) {
  const tokens = Array.isArray(args) ? args.map(String) : String(args || '').trim().split(/\s+/).filter(Boolean);
  // Remove prefixo eventual "node .../adv.mjs" ou "adv" caso o modelo tenha digitado
  const limpos = (tokens[0] === 'node' && tokens[1]?.includes('adv.mjs') ? tokens.slice(2)
    : tokens[0] === 'adv' ? tokens.slice(1) : tokens)
    // `--caso .` (a pasta atual da conversa, no CLI) = a pasta do caso.
    .map((tk, i, l) => (caso && l[i - 1] === '--caso' && ['.', './'].includes(tk) ? `casos/${caso}` : tk));
  if (!limpos.length) return Promise.reject(new Error('Informe o subcomando do adv.'));

  // `--opção=valor` é recusado: o adv separa no "=", e a forma colada passava pelas travas (`--gravar=sim`).
  const colada = limpos.find((t) => t.startsWith('--') && t.includes('='));
  if (colada) return Promise.reject(new Error(`Escreva a opção separada do valor: ${colada.split('=')[0]} <valor>.`));
  const recusada = caminhoForaDoEscritorio(limpos, esc);
  if (recusada) return Promise.reject(new Error(`Caminho fora do escritório bloqueado (${recusada}).`));

  // Arquivo também entra como argumento solto (ex.: `bpc <arquivo>`): nada fora do escritório nem reservado.
  const solto = limpos.find((t) => !t.startsWith('--')
    && (((isAbsolute(t) || t.split(/[\\/]/).includes('..')) && !dentroDe(esc, resolve(esc, t))) || reservado(esc, resolve(esc, t))));
  if (solto !== undefined) return Promise.reject(new Error('Caminho fora do escritório ou reservado bloqueado.'));

  if (modo === 'lia') {
    for (const opNeg of OPCOES_NEGADAS) {
      if (limpos.includes(opNeg)) return Promise.reject(new Error(`Opção ${opNeg} bloqueada na Lia.`));
    }
  }
  if (modo === 'conversa' && limpos.some((t) => OPCOES_NEGADAS.includes(t))) {
    return Promise.reject(new Error('Modo somente consulta: opções de gravação/envio bloqueadas.'));
  }
  const negada = limpos.find((t) => opcoesNegadas.includes(t));
  if (negada) return Promise.reject(new Error(`Opção ${negada} é de uma pessoa, no painel.`));
  // Pedido e conversa: o --caso só pode ser o caso deles.
  if (caso && limpos.some((t, i) => t === '--caso' && resolve(esc, limpos[i + 1] || '') !== join(resolve(esc), 'casos', caso))) {
    return Promise.reject(new Error(`Só o caso ${caso} neste pedido.`));
  }
  if (comandosPermitidos) {
    const cmd2 = `${limpos[0]} ${limpos[1] || ''}`.trim();
    const ok = comandosPermitidos.includes(cmd2) || comandosPermitidos.includes(limpos[0]);
    if (!ok) return Promise.reject(new Error(`Comando "${cmd2}" não permitido neste modo.`));
  }
  if (['chaves', 'servidor'].includes(limpos[0])) {
    return Promise.reject(new Error(`Comando "${limpos[0]}" não permitido ao agente.`));
  }

  const advBin = join(raiz, 'ferramentas', 'adv.mjs');
  const finais = [...limpos];
  if (!finais.includes('--json')) finais.push('--json');
  if (!finais.includes('--escritorio') && !finais.includes('--caso')) finais.push('--escritorio', esc);

  return new Promise((ok, falha) => {
    execFile(process.execPath, [advBin, ...finais], { cwd: esc, timeout: 30_000, maxBuffer: 2 * 1024 * 1024, windowsHide: true },
      (erro, stdout, stderr) => {
        if (erro && erro.code === 2) return falha(new Error(String(stderr || erro.message).split('\n')[0]));
        if (erro) return falha(new Error(String(stderr || erro.message).slice(0, 300)));
        ok(String(stdout || '').slice(0, MAX_ARQUIVO_CHARS));
      });
  });
}

function definicoesFerramentas({ podeEscrever }) {
  const defs = [
    {
      name: 'ler_arquivo',
      description: 'Lê um arquivo de texto dentro do caso, do escritório ou das referências do plugin.',
      input_schema: { type: 'object', properties: { caminho: { type: 'string' }, inicio_linha: { type: 'integer' }, fim_linha: { type: 'integer' } }, required: ['caminho'] },
    },
    {
      name: 'listar_arquivos',
      description: 'Lista caminhos relativos em uma pasta permitida (ex.: casos/2026-001-joana ou referencias).',
      input_schema: { type: 'object', properties: { diretorio: { type: 'string' }, padrao: { type: 'string' } } },
    },
    {
      name: 'buscar_texto',
      description: 'Busca um texto (sem diferenciar maiúsculas; não é expressão regular) nos arquivos de uma pasta permitida.',
      input_schema: { type: 'object', properties: { padrao: { type: 'string' }, diretorio: { type: 'string' } }, required: ['padrao'] },
    },
    {
      name: 'adv_comando',
      description: 'Executa um subcomando do adv (ex.: ["caso", "status", "--caso", "casos/id"] ou ["dia"]).',
      input_schema: { type: 'object', properties: { args: { type: 'array', items: { type: 'string' } } }, required: ['args'] },
    },
  ];
  if (podeEscrever) {
    defs.push({
      name: 'escrever_arquivo',
      description: 'Grava conteúdo em um arquivo dentro da pasta permitida do pedido.',
      input_schema: { type: 'object', properties: { caminho: { type: 'string' }, conteudo: { type: 'string' } }, required: ['caminho', 'conteudo'] },
    });
  }
  return defs;
}

/** Executa a chamada multi-turno via Messages API com ferramentas locais seguras. */
export async function executarViaApi({
  x, cv, esc, raiz, ema, orcamento, tempoMaximoMin, modelos, regras, ambiente, gravar,
  execucoes, anexos, fetchFn = fetch, onTerminar,
}) {
  const chave = lerChaveAnthropic(esc, ambiente);
  if (!chave) {
    return onTerminar({ estado: 'erro', erro: 'Falta ANTHROPIC_API_KEY (em Ajustes › Integrações › Chaves das APIs ou .env) para rodar a IA sem o Claude CLI.' });
  }

  const modo = x.campanha ? 'marketing' : cv?.agente === 'lia' ? 'lia' : cv ? 'conversa' : 'pedido';
  const tier = modo === 'lia' ? MODELO_LIA : (modelos[cv?.agente || x.agente || x.agente_ema] || 'sonnet');
  const modeloId = MODELOS_API[tier] || MODELOS_API.sonnet;
  // Esforço do agente (tabela de roteamento); o Opus 5.5 e o Haiku 5.5 usam "medium" se nada for dito.
  const esforco = modo === 'lia' ? null : esforcoDoAgente(raiz, cv?.agente || x.agente);
  // Recusa refeita no modelo recomendado pela Anthropic (beta); o Haiku 5.5 não tem fallback no servidor.
  const comFallback = tier !== 'haiku' && !/haiku/.test(modeloId);
  const preco = PRECOS_USD_MILHAO[tier] || PRECOS_USD_MILHAO.sonnet;
  const anexosPasta = cv?.agente === 'lia' ? anexos.pastaDaConversa(cv.id) : '';

  const baseRegras = modo === 'lia' ? regrasDaLia(raiz) : modo === 'conversa' ? regras.conversa : modo === 'marketing' ? regras.marketing : regras.execucao;
  const extraAgente = modo === 'conversa' ? lerInstrucoesAgente(join(raiz, 'agents', `${cv.agente}.md`))
    : modo === 'marketing' && ema ? lerInstrucoesAgente(join(ema, 'agents', `${x.agente_ema}.md`))
      : modo === 'pedido' && x.agente ? lerInstrucoesAgente(join(raiz, 'agents', `${x.agente}.md`))
        : modo === 'pedido' ? lerInstrucoesAgente(join(raiz, 'skills', 'adv', 'SKILL.md')).slice(0, 12_000) : '';
  const systemPrompt = [baseRegras, extraAgente, `Pasta do escritório: ${esc}. Pasta do plugin: ${raiz}.${modo === 'conversa' ? ` Pasta atual: a do caso, casos/${x.caso} (caminho relativo começa nela).` : ''}`].filter(Boolean).join('\n\n');

  // Histórico multi-turno quando for conversa contínua
  const messages = [];
  if (cv && Array.isArray(cv.turnos)) {
    for (const t of cv.turnos) {
      if (t.execucao === x.id) continue;
      const exAnt = execucoes.get(t.execucao);
      if (!exAnt || exAnt.estado !== 'concluida' || !exAnt.resumo) continue;
      messages.push({ role: 'user', content: t.pergunta || exAnt.prompt || '' });
      messages.push({ role: 'assistant', content: exAnt.resumo });
    }
  }
  messages.push({ role: 'user', content: x.prompt });

  const podeEscrever = modo === 'pedido' || modo === 'marketing';
  // Marketing não tem terminal (igual no CLI).
  const comandosPermitidos = modo === 'lia' ? COMANDOS_DA_LIA : modo === 'conversa' ? regras.comandosConsulta : modo === 'pedido' ? regras.comandosPedido : [];
  const ac = new AbortController();
  x._cancelar = () => ac.abort();
  const inicio = Date.now();
  const prazo = setTimeout(() => { x.erro = `Passou de ${tempoMaximoMin} minutos: parei.`; ac.abort(); }, tempoMaximoMin * 60_000);

  const emitir = (ev) => {
    x.eventos.push({ em: new Date().toISOString(), ...ev });
    gravar(x);
  };
  emitir({ tipo: 'inicio', modelo: modeloId });

  let custoTotal = 0;
  let textoFinal = '';
  let turnosUsados = 0;
  let okFinal = false;
  let motivoFinal = 'success';

  try {
    for (let volta = 0; volta < MAX_VOLTAS; volta++) {
      if (x.cancelada) break;
      let r;
      for (let tentativa = 0; ; tentativa++) {
        r = await fetchFn(ANTHROPIC_URL, {
          method: 'POST',
          headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(comFallback ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
          body: JSON.stringify({ model: modeloId, max_tokens: MAX_TOKENS_API, system: systemPrompt, tools: definicoesFerramentas({ podeEscrever }), messages,
            cache_control: { type: 'ephemeral' }, ...(esforco ? { output_config: { effort: esforco } } : {}), ...(comFallback ? { fallbacks: 'default' } : {}) }),
          signal: ac.signal,
        });
        if (r.ok || tentativa >= TENTATIVAS_API || !(r.status === 429 || r.status >= 500)) break;
        const depois = Number(r.headers?.get?.('retry-after'));
        await espera(Number.isFinite(depois) && depois > 0 ? Math.min(depois, 30) * 1000 : 2000 * 2 ** tentativa, ac.signal);
        if (x.cancelada || ac.signal.aborted) break;
      }
      if (!r.ok) {
        const txt = await r.text();
        throw new Error(`API Anthropic recusou (${r.status}): ${txt.slice(0, 220)}`);
      }
      const dados = await r.json();
      turnosUsados++;
      const usage = dados.usage || {};
      // Cache: gravar custa 1,25× a entrada; ler, 0,1× (página de preços, lida em 07/12/2026).
      custoTotal += ((Number(usage.input_tokens) || 0) * preco.in + (Number(usage.cache_creation_input_tokens) || 0) * preco.in * 1.25
        + (Number(usage.cache_read_input_tokens) || 0) * preco.in * 0.1 + (Number(usage.output_tokens) || 0) * preco.out) / 1_000_000;
      if (custoTotal > orcamento) {
        x.erro = `Atingiu o limite de US$ ${orcamento}: parei.`;
        motivoFinal = 'error_max_budget_usd';
        break;
      }
      const conteudo = Array.isArray(dados.content) ? dados.content : [];
      for (const b of conteudo) {
        if (b.type === 'text' && String(b.text || '').trim()) {
          textoFinal = String(b.text).trim();
          emitir({ tipo: 'texto', texto: textoFinal.slice(0, 4000) });
        }
      }
      // Só termina bem quando o modelo terminou (auditoria de 07/12/2026: recusa e resposta cortada viravam "concluída").
      if (dados.stop_reason === 'refusal') {
        const cat = dados.stop_details?.category;
        x.erro = `A IA recusou este pedido${cat ? ` (${cat})` : ''}. Reformule ou faça por outro caminho.`;
        motivoFinal = 'refusal';
        break;
      }
      if (dados.stop_reason === 'max_tokens') {
        x.erro = 'A resposta da IA foi cortada no limite de tamanho. Divida o pedido em partes menores.';
        motivoFinal = 'max_tokens';
        break;
      }
      if (dados.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: conteudo }); continue; }
      const usos = conteudo.filter((b) => b.type === 'tool_use');
      if (dados.stop_reason !== 'tool_use' || !usos.length) {
        if (dados.stop_reason === 'end_turn' || dados.stop_reason === 'stop_sequence') okFinal = true;
        else { x.erro = `A IA parou sem terminar (${dados.stop_reason || 'sem motivo'}).`; motivoFinal = String(dados.stop_reason || 'erro'); }
        break;
      }

      messages.push({ role: 'assistant', content: conteudo });
      const resultados = [];
      for (const u of usos) {
        const nomeExibido = { ler_arquivo: 'Read', listar_arquivos: 'Glob', buscar_texto: 'Grep', adv_comando: 'Bash', escrever_arquivo: 'Write' }[u.name] || u.name;
        const resumo = u.name === 'adv_comando' ? `adv ${(u.input?.args || []).join(' ')}`.slice(0, 180) : String(u.input?.caminho || u.input?.diretorio || u.input?.padrao || '').slice(0, 180);
        emitir({ tipo: 'ferramenta', nome: nomeExibido, resumo });
        try {
          let saida = '';
          const ctxPath = { esc, raiz, ema, modo, caso: x.caso, campanha: x.campanha, anexosPasta };
          const podeLer = (p) => { try { resolverCaminho({ ...ctxPath, caminho: p }); return true; } catch { return false; } };
          if (u.name === 'ler_arquivo') {
            const p = resolverCaminho({ ...ctxPath, caminho: u.input?.caminho });
            if (!existsSync(p) || statSync(p).isDirectory()) throw new Error('Arquivo não encontrado.');
            const linhas = readFileSync(p, 'utf8').split('\n');
            const ini = Math.max(1, Number(u.input?.inicio_linha || 1));
            const fim = Math.min(linhas.length, Number(u.input?.fim_linha || ini + 300));
            saida = linhas.slice(ini - 1, fim).join('\n');
            const cortado = saida.length > MAX_ARQUIVO_CHARS;
            saida = saida.slice(0, MAX_ARQUIVO_CHARS);
            if (fim < linhas.length || cortado) saida += `\n[Mostradas as linhas ${ini} a ${cortado ? 'parte de ' : ''}${fim} de ${linhas.length}. Para o resto, leia de novo com inicio_linha.]`;
          } else if (u.name === 'listar_arquivos') {
            const dir = u.input?.diretorio ? resolverCaminho({ ...ctxPath, caminho: u.input.diretorio }) : (modo === 'conversa' || modo === 'pedido' ? join(esc, 'casos', x.caso) : esc);
            const lista = listarArquivosSeguros(dir, esc, u.input?.padrao || '', podeLer);
            saida = (lista.join('\n') || '(nenhum arquivo encontrado)') + (lista.length >= MAX_LISTA ? `\n[Lista cortada em ${MAX_LISTA}: use uma pasta ou um padrão mais específico.]` : '');
          } else if (u.name === 'buscar_texto') {
            const dir = u.input?.diretorio ? resolverCaminho({ ...ctxPath, caminho: u.input.diretorio }) : (modo === 'conversa' ? join(esc, 'casos', x.caso) : esc);
            const arqs = listarArquivosSeguros(dir, esc, '', podeLer, MAX_BUSCA_ARQUIVOS);
            // Texto, não expressão regular: a expressão vinha do modelo e rodava no processo do painel.
            const termo = String(u.input?.padrao || '').slice(0, 120).toLowerCase();
            if (!termo) throw new Error('Informe o texto a buscar.');
            const hits = [];
            for (const rel of arqs) {
              if (hits.length >= 40) break;
              try {
                const lns = readFileSync(join(esc, rel), 'utf8').split('\n');
                lns.forEach((ln, idx) => { if (hits.length < 40 && ln.toLowerCase().includes(termo)) hits.push(`${rel}:${idx + 1}: ${ln.slice(0, 160)}`); });
              } catch { /* binário */ }
            }
            const parcial = arqs.length >= MAX_BUSCA_ARQUIVOS || hits.length >= 40;
            saida = (hits.join('\n') || 'Nenhuma ocorrência.') + (parcial ? `\n[Busca parcial (${arqs.length} arquivos, até 40 linhas): use uma pasta mais específica.]` : '');
          } else if (u.name === 'adv_comando') {
            if (modo === 'marketing') throw new Error('Em marketing, o agente não chama o terminal.');
            saida = await executarAdvSeguro({ args: u.input?.args, esc, raiz, modo, comandosPermitidos,
              opcoesNegadas: modo === 'pedido' ? regras.negadasPedido : [], caso: modo === 'pedido' || modo === 'conversa' ? x.caso : '' });
          } else if (u.name === 'escrever_arquivo') {
            const p = resolverCaminho({ ...ctxPath, caminho: u.input?.caminho, escrita: true });
            mkdirSync(dirname(p), { recursive: true });
            writeFileSync(p, String(u.input?.conteudo ?? ''), 'utf8');
            saida = `Arquivo gravado: ${relative(esc, p)}`;
          } else {
            throw new Error(`Ferramenta desconhecida: ${u.name}`);
          }
          resultados.push({ type: 'tool_result', tool_use_id: u.id, content: saida });
        } catch (err) {
          emitir({ tipo: 'recusa', texto: String(err.message || err).slice(0, 300) });
          resultados.push({ type: 'tool_result', tool_use_id: u.id, is_error: true, content: String(err.message || err) });
        }
      }
      messages.push({ role: 'user', content: resultados });
    }
  } catch (e) {
    if (!x.cancelada && !x.erro) x.erro = e.name === 'AbortError' ? 'Execução interrompida.' : String(e.message || e);
  } finally {
    clearTimeout(prazo);
    delete x._cancelar;
  }

  const duracaoMs = Date.now() - inicio;
  const estadoFinal = x.cancelada ? 'cancelada' : x.erro ? 'erro' : okFinal ? 'concluida' : 'erro';
  if (estadoFinal === 'erro' && !x.erro) x.erro = `Não concluiu em ${MAX_VOLTAS} passos.`;
  const custo = Number(custoTotal.toFixed(4));
  emitir({ tipo: 'fim', ok: estadoFinal === 'concluida', motivo: motivoFinal, custo_usd: custo, duracao_ms: duracaoMs, turnos: turnosUsados, texto: textoFinal.slice(0, 8000) });
  Object.assign(x, { custo_usd: custo, resumo: textoFinal.slice(0, 8000), ok: estadoFinal === 'concluida', motivo: motivoFinal });
  await onTerminar({ estado: estadoFinal });
}
