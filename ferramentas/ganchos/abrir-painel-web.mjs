#!/usr/bin/env node
// Chamado pelo módulo do plugin (modulo/register.tsx) quando a pessoa digita /adv. Nunca roda ao ligar.
// Liga o painel web próprio (painel-web/servidor.mjs, sem dependências) em 127.0.0.1:8787 para o escritório de
// `adv config --escritorio`, se não estiver no ar, e abre no navegador. Escritório não definido, sem usuário ou outra
// falha vira aviso e saída 0 (o /adv mostra o aviso no lugar da resposta). Por padrão (desde a 0.108.0; `adv config
// --painel-executor nao` tira; decisão do dono, 04/12/2026) o painel sobe com o executor da equipe e as automações, como no `adv servidor`; as regras
// do executor não mudam (só a advogada roda, um por vez, com teto de gasto e tempo). Um painel já no ar não é religado:
// as sessões ficam na memória e todos sairiam; o /adv avisa.
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarConfig, DIR_CACHE } from '../lib/fontes/apis.mjs';

const RAIZ_PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SERVIDOR = join(RAIZ_PLUGIN, 'painel-web', 'servidor.mjs');
const PORTA = Number(process.env.ADV_PAINEL_PORTA || 8787);

/** Só o que o servidor e os `adv` que ele lança precisam: nada de chave de API ou segredo do ambiente da sessão. */
const AMBIENTE_PERMITIDO = /^(PATH|HOME|USER|LOGNAME|SHELL|LANG|LANGUAGE|TZ|TMPDIR|TERM|COLORTERM|CLAUDE_CONFIG_DIR|CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC|DISABLE_AUTOUPDATER|LIA_HOST|ADV_[A-Z0-9_]*|LC_[A-Z_]+|XDG_[A-Z_]+|DISPLAY|WAYLAND_DISPLAY|DBUS_SESSION_BUS_ADDRESS)$/;
// Windows: sem SystemRoot o Node não abre rede; Path, TEMP, USERPROFILE e APPDATA são onde ficam programas e pastas.
const AMBIENTE_WINDOWS = /^(Path|PATHEXT|SystemRoot|SystemDrive|windir|ComSpec|TEMP|TMP|USERPROFILE|USERNAME|USERDOMAIN|HOMEDRIVE|HOMEPATH|APPDATA|LOCALAPPDATA|ProgramData|ProgramFiles|ProgramFiles\(x86\)|ProgramW6432|CommonProgramFiles|NUMBER_OF_PROCESSORS|PROCESSOR_ARCHITECTURE|OS)$/i;
export function ambienteMinimo(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([k, v]) => v !== undefined && (AMBIENTE_PERMITIDO.test(k) || AMBIENTE_WINDOWS.test(k)) && !/(CHAVE|KEY|TOKEN|SECRET|SENHA|PASSWORD)/i.test(k)));
}

/** Por que não dá para ligar o painel neste escritório ('' = dá). Confere antes de lançar, para o aviso sair na hora. */
export async function motivoParaNaoLigar(escritorio) {
  if (!escritorio) return 'Painel web: escritório não definido. Rode: adv config --escritorio <pasta>';
  if (!existsSync(join(escritorio, 'casos'))) return `Painel web: ${escritorio} não parece um escritório do ADV (falta casos/).`;
  const { lerUsuarios } = await import('../../painel-web/servidor/acesso.mjs');
  if (!lerUsuarios(escritorio).length) {
    return `Painel web: nenhum usuário ainda. No terminal, crie o primeiro:\n  node "${SERVIDOR}" usuario novo advogada --nome "Nome" --papel advogada --escritorio "${escritorio}"\nDepois digite /adv de novo.`;
  }
  return '';
}

/** O que responde na porta: 'adv' (o painel web do ADV), 'outro' (outro programa) ou '' (nada). */
export async function quemResponde(porta = PORTA) {
  try {
    const r = await fetch(`http://127.0.0.1:${porta}/entrar`, { signal: AbortSignal.timeout(1500), redirect: 'manual' });
    return r.ok && /<title>Entrar · ADV<\/title>/.test(await r.text()) ? 'adv' : 'outro';
  } catch { return ''; }
}

/** Argumentos do servidor que o /adv liga: com o executor, os mesmos do `adv servidor` (executor e automações). */
export function argumentosDoPainel(escritorio, { executor = false, porta = PORTA } = {}) {
  return [SERVIDOR, '--escritorio', escritorio, '--porta', String(porta), ...(executor ? ['--executor', '--automacoes'] : [])];
}

const ARQ_ESTADO = join(DIR_CACHE, 'painel-web.json'); // o painel que o /adv ligou: processo e se tem o executor

/** O painel no ar foi ligado pelo /adv sem o executor (processo ainda vivo)? Dá o número do processo, ou 0. */
export function painelSemExecutor(arquivo = ARQ_ESTADO) {
  try {
    const e = JSON.parse(readFileSync(arquivo, 'utf8'));
    if (e.executor || !Number.isInteger(e.pid)) return 0;
    process.kill(e.pid, 0);
    return e.pid;
  } catch { return 0; }
}

/** Liga o servidor em segundo plano (sobrevive ao fim da sessão); a saída vai para ~/.cache/adv/painel-web.log. */
function ligar(escritorio, executor) {
  mkdirSync(DIR_CACHE, { recursive: true });
  const log = openSync(join(DIR_CACHE, 'painel-web.log'), 'a');
  const filho = spawn(process.execPath, argumentosDoPainel(escritorio, { executor }), {
    cwd: RAIZ_PLUGIN, detached: true, windowsHide: true, stdio: ['ignore', log, log], env: ambienteMinimo(),
  });
  filho.unref(); closeSync(log);
  try { writeFileSync(ARQ_ESTADO, JSON.stringify({ pid: filho.pid, executor, porta: PORTA, em: new Date().toISOString() }) + '\n'); } catch { /* só o aviso depende disso */ }
}

/** Abre o endereço no navegador padrão (Linux, macOS, Windows). */
function abrirNavegador(url) {
  // Windows: pelo rundll32 (o "start" do cmd quebraria um endereço com &).
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : ['xdg-open', [url]];
  const p = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true });
  p.on('error', () => {}); p.unref();
}

const sair = (aviso = '') => { if (aviso) process.stdout.write(aviso); process.exit(0); };

async function principal() {
  if (process.env.ADV_PAINEL_WEB_BACKEND) sair();
  const url = `http://127.0.0.1:${PORTA}/`;
  let quem = await quemResponde();
  if (quem === 'outro') sair(`Painel web: a porta ${PORTA} está ocupada por outro programa. Libere a porta ou defina ADV_PAINEL_PORTA.`);
  const config = carregarConfig();
  let aviso = '';
  const ligou = !quem;
  if (quem === 'adv' && config.painelExecutor) {
    const pid = painelSemExecutor();
    if (pid) aviso = `\nO painel já estava no ar sem o executor da equipe (ligado antes da opção). Para ligar com ele, feche esse painel (processo ${pid}; quem estiver no painel precisa entrar de novo) e digite /adv outra vez.`;
  }
  if (!quem) {
    const escritorio = config.escritorio ? resolve(config.escritorio) : '';
    const motivo = await motivoParaNaoLigar(escritorio);
    if (motivo) sair(motivo);
    ligar(escritorio, config.painelExecutor);
    const limite = Date.now() + 15_000;   // o /adv espera 30 s pelo gancho
    while (quem !== 'adv' && Date.now() < limite) { await new Promise((r) => setTimeout(r, 300)); quem = await quemResponde(); }
    if (quem !== 'adv') sair(`Painel web não respondeu a tempo (veja ${join(DIR_CACHE, 'painel-web.log')}).`);
  }
  abrirNavegador(url);
  sair(`Painel web do ADV aberto no navegador: ${url}${ligou && config.painelExecutor ? ' (com o executor da equipe)' : ''}${aviso}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => sair(`Painel web: ${e.message}`));
