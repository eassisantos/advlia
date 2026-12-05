// Ditado local: grava a voz pelo microfone (arecord) e transcreve NESTE computador (whisper.cpp, `whisper-cli`), em
// português. O áudio não sai da máquina e é apagado logo depois da transcrição (LGPD: nota de caso fala de cliente).
// Só o texto fica, e só se a advogada mandar anotar. A biblioteca não imprime: devolve o texto ou lança ErroAdv.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, basename, delimiter } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { ErroAdv } from '../nucleo/erro.mjs';

export const SEGUNDOS_PADRAO = 20;
export const SEGUNDOS_MAXIMO = 120;
/** Microfone ligado (adv ditar --iniciar): se ninguém desligar, o arecord para sozinho neste limite. */
export const SEGUNDOS_MICROFONE = 300;
/** Modelos multilíngues procurados, do mais rápido ao mais preciso (os ".en" só entendem inglês). */
export const MODELOS = ['ggml-base.bin', 'ggml-small.bin', 'ggml-medium.bin'];

/** Onde está o modelo do whisper: `ditado_modelo` da configuração, ADV_WHISPER_MODELO ou as pastas comuns do whisper.cpp. */
export function acharModelo(config = {}, { casa = homedir(), existe = existsSync } = {}) {
  const pedido = config.ditadoModelo || process.env.ADV_WHISPER_MODELO;
  if (pedido) {
    if (!existe(pedido)) throw new ErroAdv(`Modelo do whisper não encontrado: ${pedido}`);
    return pedido;
  }
  const pastas = [join(casa, '.local', 'share', 'whisper.cpp', 'models'), join(casa, '.cache', 'whisper.cpp'), join(casa, 'whisper.cpp', 'models')];
  for (const m of MODELOS) for (const p of pastas) if (existe(join(p, m))) return join(p, m);
  throw new ErroAdv('Nenhum modelo do whisper encontrado. Baixe o ggml-base.bin (whisper.cpp) para ~/.local/share/whisper.cpp/models/ ou informe "adv config --ditado-modelo <arquivo>".');
}

/**
 * O ditado está pronto neste computador? Confere o modelo e o whisper-cli no PATH, sem gravar nada.
 * Devolve { pronto, motivo, modelo }. `existe` e `path` são injetáveis nos testes.
 */
export function verificarDitado(config = {}, { existe = existsSync, path = process.env.PATH || process.env.Path || '', plataforma = process.platform } = {}) {
  let modelo = '';
  try { modelo = acharModelo(config, { existe }); } catch (e) { return { pronto: false, motivo: e.message, modelo: '' }; }
  // No Windows o PATH separa com ";" e o programa é whisper-cli.exe.
  const sep = plataforma === 'win32' ? ';' : delimiter === ';' ? ';' : ':';
  const nomes = plataforma === 'win32' ? ['whisper-cli.exe', 'whisper-cli'] : ['whisper-cli'];
  const cli = path.split(sep).filter(Boolean).some((d) => nomes.some((n) => existe(join(d, n))));
  if (!cli) return { pronto: false, motivo: 'whisper-cli não encontrado: instale o whisper.cpp (transcrição local)', modelo: basename(modelo) };
  return { pronto: true, motivo: '', modelo: basename(modelo) };
}
/** Mensagem quando falta o gravador do terminal: o arecord é do Linux; no Windows e no macOS o ditado é pelo painel. */
const SEM_ARECORD = () => (process.platform === 'linux'
  ? 'arecord não encontrado: instale alsa-utils (sudo apt install alsa-utils)'
  : 'O ditado pelo terminal (adv ditar) grava com o arecord, que só existe no Linux. Neste computador, use o microfone da Lia no painel web (ele grava pelo navegador e transcreve com o whisper-cli).');

/** Texto do whisper sem marcas de silêncio ou música e sem espaços sobrando. */
export function limparTranscricao(texto) {
  return String(texto || '').replace(/\[[^\]]*\]|\([^)]*(música|music|silêncio|blank)[^)]*\)/gi, ' ').replace(/\s+/g, ' ').trim();
}

/** Transcreve um .wav com o whisper-cli (português). Lança ErroAdv se o programa faltar, falhar ou não houver fala. */
export function transcrever(audio, { modelo, idioma = 'pt', exec }) {
  const t = exec(['whisper-cli', '-m', modelo, '-l', idioma, '-nt', '-np', '-f', audio]);
  if (t.error?.code === 'ENOENT') throw new ErroAdv('whisper-cli não encontrado: instale o whisper.cpp (transcrição local)');
  if (t.status !== 0) throw new ErroAdv(`A transcrição falhou: ${(t.stderr || '').trim().split('\n').at(-1) || `código ${t.status}`}`);
  const texto = limparTranscricao(t.stdout);
  if (!texto) throw new ErroAdv('Não entendi nada na gravação (microfone mudo ou silêncio). Tente de novo, mais perto do microfone.');
  return texto;
}

/**
 * Grava `segundos` de áudio (ou usa `arquivo`) e transcreve. Devolve { texto, segundos, modelo }.
 * `rodar` é injetável nos testes (recebe [programa, ...args] e devolve { status, stdout, stderr }).
 */
export function ditar({ segundos = SEGUNDOS_PADRAO, arquivo, config = {}, idioma = 'pt', rodar } = {}) {
  const exec = rodar || ((cmd) => spawnSync(cmd[0], cmd.slice(1), { encoding: 'utf8', timeout: (SEGUNDOS_MAXIMO + 120) * 1000 }));
  const s = Number(segundos);
  if (!Number.isInteger(s) || s < 2 || s > SEGUNDOS_MAXIMO) throw new ErroAdv(`--segundos entre 2 e ${SEGUNDOS_MAXIMO}`);
  const modelo = acharModelo(config);
  const pasta = arquivo ? null : mkdtempSync(join(tmpdir(), 'adv-ditado-'));
  const audio = arquivo || join(pasta, 'fala.wav');
  try {
    if (!arquivo) {
      const g = exec(['arecord', '-q', '-f', 'S16_LE', '-r', '16000', '-c', '1', '-d', String(s), audio]);
      if (g.error?.code === 'ENOENT') throw new ErroAdv(SEM_ARECORD());
      if (g.status !== 0) throw new ErroAdv(`Não consegui gravar do microfone: ${(g.stderr || '').trim().split('\n')[0] || `código ${g.status}`}`);
    } else if (!existsSync(arquivo)) throw new ErroAdv(`Áudio não encontrado: ${arquivo}`);
    const texto = transcrever(audio, { modelo, idioma, exec });
    return { texto, segundos: arquivo ? null : s, modelo: modelo.split(/[\\/]/).pop() };
  } finally {
    if (pasta) rmSync(pasta, { recursive: true, force: true }); // o áudio nunca fica guardado
  }
}

// ---- Microfone ligado e desligado (adv ditar --iniciar / --parar / --cancelar) ----
// `iniciarGravacao` põe o arecord em segundo plano numa pasta só do usuário (700) e anota a sessão; `pararGravacao`
// encerra o arecord com SIGINT (fecha o .wav direito), transcreve e apaga; `cancelarGravacao` encerra e apaga sem
// transcrever. Se ninguém desligar, o arecord para sozinho em SEGUNDOS_MICROFONE. O áudio nunca fica guardado.

/** Pasta da sessão de gravação (uma por usuário). */
export const pastaDaSessao = () => join(tmpdir(), `adv-ditado-${process.getuid?.() ?? 'usuario'}`);

const vivoPadrao = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const esperarPadrao = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const iniciarPadrao = (argv) => {
  const p = spawn(argv[0], argv.slice(1), { detached: true, stdio: 'ignore' });
  return new Promise((ok, erro) => {
    p.once('error', (e) => erro(e));
    p.once('spawn', () => { p.unref(); ok(p.pid); });
  });
};

function lerSessao(pasta) {
  try { return JSON.parse(readFileSync(join(pasta, 'sessao.json'), 'utf8')); } catch { return null; }
}

/**
 * Liga o microfone. Devolve { gravando: true, inicio, limite }. Confere o modelo antes (falha cedo, sem gravar à toa).
 * Injetáveis nos testes: `pasta`, `iniciar` (argv → Promise<pid>), `vivo` (pid → boolean), `agora`.
 */
export async function iniciarGravacao({ config = {}, pasta = pastaDaSessao(), iniciar = iniciarPadrao, vivo = vivoPadrao, agora = () => new Date() } = {}) {
  acharModelo(config);
  const atual = lerSessao(pasta);
  if (atual && vivo(atual.pid)) throw new ErroAdv('O microfone já está ligado: desligue (adv ditar --parar) ou cancele (adv ditar --cancelar).');
  rmSync(pasta, { recursive: true, force: true });
  mkdirSync(pasta, { recursive: true, mode: 0o700 });
  chmodSync(pasta, 0o700);
  const audio = join(pasta, 'fala.wav');
  let pid;
  try {
    pid = await iniciar(['arecord', '-q', '-f', 'S16_LE', '-r', '16000', '-c', '1', '-d', String(SEGUNDOS_MICROFONE), audio]);
  } catch (e) {
    rmSync(pasta, { recursive: true, force: true });
    if (e?.code === 'ENOENT') throw new ErroAdv(SEM_ARECORD());
    throw new ErroAdv(`Não consegui ligar o microfone: ${e?.message || e}`);
  }
  const inicio = agora().toISOString();
  writeFileSync(join(pasta, 'sessao.json'), JSON.stringify({ pid, audio, inicio }), { mode: 0o600 });
  return { gravando: true, inicio, limite: SEGUNDOS_MICROFONE };
}

/** Encerra o arecord da sessão (SIGINT; depois de 3 s, SIGKILL) e espera ele sair. */
function encerrar(pid, { vivo, matar, esperar }) {
  if (!vivo(pid)) return;
  try { matar(pid, 'SIGINT'); } catch { /* já saiu */ }
  for (let i = 0; i < 30 && vivo(pid); i++) esperar(100);
  if (vivo(pid)) { try { matar(pid, 'SIGKILL'); } catch { /* já saiu */ } }
}

/**
 * Desliga o microfone e transcreve. Devolve { texto, segundos, modelo }. Apaga o áudio sempre.
 * Injetáveis: `pasta`, `rodar` (transcrição), `vivo`, `matar`, `esperar`, `agora`.
 */
export function pararGravacao({ config = {}, idioma = 'pt', pasta = pastaDaSessao(), rodar, vivo = vivoPadrao, matar = (pid, sinal) => process.kill(pid, sinal), esperar = esperarPadrao, agora = () => new Date() } = {}) {
  const sessao = lerSessao(pasta);
  if (!sessao) throw new ErroAdv('O microfone não está ligado (adv ditar --iniciar).');
  try {
    encerrar(sessao.pid, { vivo, matar, esperar });
    if (!existsSync(sessao.audio)) throw new ErroAdv('Nada foi gravado (o microfone não captou áudio).');
    const exec = rodar || ((cmd) => spawnSync(cmd[0], cmd.slice(1), { encoding: 'utf8', timeout: (SEGUNDOS_MICROFONE + 120) * 1000 }));
    const modelo = acharModelo(config);
    const texto = transcrever(sessao.audio, { modelo, idioma, exec });
    const segundos = Math.min(SEGUNDOS_MICROFONE, Math.round((agora().getTime() - new Date(sessao.inicio).getTime()) / 1000));
    return { texto, segundos, modelo: modelo.split(/[\\/]/).pop() };
  } finally {
    rmSync(pasta, { recursive: true, force: true }); // o áudio nunca fica guardado
  }
}

/** Desliga o microfone sem transcrever e apaga o áudio. Devolve { cancelado }. */
export function cancelarGravacao({ pasta = pastaDaSessao(), vivo = vivoPadrao, matar = (pid, sinal) => process.kill(pid, sinal), esperar = esperarPadrao } = {}) {
  const sessao = lerSessao(pasta);
  if (sessao) encerrar(sessao.pid, { vivo, matar, esperar });
  rmSync(pasta, { recursive: true, force: true });
  return { cancelado: Boolean(sessao) };
}
