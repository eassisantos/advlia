// Login do Claude CLI pelo painel (pedido do dono, 07/12/2026): o painel roda `claude auth login`, mostra o endereço e
// devolve ao próprio CLI o código que a pessoa colar. Senha nunca passa por aqui (a pessoa entra no site do Claude); o
// código vale só para a tentativa em andamento (PKCE) e não é guardado nem escrito em log. Quem pode: as rotas.
import { spawn, execFile } from 'node:child_process';

export const ESPERA_DO_CODIGO_MS = 10 * 60_000;
const recusa = (status, code, message) => Object.assign(new Error(message), { status, code });
/** Só endereço https do próprio Claude vira link na tela. */
export const ENDERECO_DE_LOGIN = /https:\/\/(?:[a-z0-9-]+\.)*(?:claude\.ai|claude\.com|anthropic\.com)\/[^\s"'<>]+/i;
export const CODIGO_DE_LOGIN = /^[A-Za-z0-9._~#%=+/-]{8,2000}$/;

export function criarLoginClaude({ bin, binArgs = [], ambiente = process.env, disponivel = () => true, esperaMs = ESPERA_DO_CODIGO_MS } = {}) {
  let tentativa = null;
  const encerrar = (t = tentativa) => {
    if (!t) return;
    clearTimeout(t.prazo);
    t.filho.kill();
    if (tentativa === t) tentativa = null;
  };
  const rodar = (args) => new Promise((ok) => execFile(bin, [...binArgs, ...args], { env: ambiente, timeout: 20_000, windowsHide: true },
    (erro, saida) => ok({ erro, saida: String(saida || '') })));

  async function estado() {
    if (!disponivel()) return { instalado: false, logado: false, conta: '' };
    const { saida } = await rodar(['auth', 'status']);
    try {
      const j = JSON.parse(saida);
      return { instalado: true, logado: j.loggedIn === true, conta: j.loggedIn ? String(j.email || '') : '' };
    } catch { return { instalado: true, logado: null, conta: '' }; }
  }

  /** Começa uma tentativa (derruba a anterior) e devolve o endereço que a pessoa abre. */
  function entrar() {
    if (!disponivel()) return Promise.reject(recusa(409, 'sem_cli', 'Não há Claude CLI neste computador.'));
    encerrar();
    // BROWSER: o servidor não abre navegador nenhum; quem abre o endereço é a pessoa.
    const filho = spawn(bin, [...binArgs, 'auth', 'login'], { env: { ...ambiente, BROWSER: 'true' }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const t = { filho, saida: '', fim: null };
    tentativa = t;
    t.prazo = setTimeout(() => encerrar(t), esperaMs);
    t.prazo.unref?.();
    t.terminou = new Promise((ok) => {
      filho.on('error', () => ok(-1));
      filho.on('close', (codigo) => ok(codigo));
    });
    filho.stdin.on('error', () => {});
    return new Promise((ok, falha) => {
      const desisto = setTimeout(() => { encerrar(t); falha(recusa(504, 'sem_endereco', 'O Claude CLI não devolveu o endereço de login. Tente de novo.')); }, 30_000);
      const ler = (b) => {
        t.saida = (t.saida + b).slice(-4000);
        t.ouvir?.(String(b));
        // O endereço só está inteiro depois da quebra de linha.
        const m = ENDERECO_DE_LOGIN.exec(t.saida);
        if (m && /\s/.test(t.saida.slice(m.index + m[0].length))) { clearTimeout(desisto); ok({ endereco: m[0] }); }
      };
      filho.stdout.on('data', ler);
      filho.stderr.on('data', ler);
      t.terminou.then(() => { clearTimeout(desisto); falha(recusa(502, 'sem_endereco', 'Não consegui começar o login no Claude CLI.')); });
    });
  }

  async function concluir(codigo) {
    const c = String(codigo || '').trim();
    if (!CODIGO_DE_LOGIN.test(c)) throw recusa(400, 'incompleto', 'Cole o código inteiro, como a página do Claude mostrou.');
    const t = tentativa;
    if (!t) throw recusa(409, 'sem_tentativa', 'Este login venceu. Gere um endereço novo.');
    let relogio;
    // Código pela metade: o CLI avisa e continua esperando, então a tentativa fica de pé.
    const resposta = Promise.race([t.terminou, new Promise((ok) => {
      relogio = setTimeout(() => ok(null), 45_000);
      t.ouvir = (texto) => { if (/full code/i.test(texto)) ok('incompleto'); };
    })]);
    t.filho.stdin.write(`${c}\n`);
    const saiu = await resposta;
    clearTimeout(relogio);
    t.ouvir = null;
    if (saiu === 'incompleto') throw recusa(400, 'incompleto', 'O código veio incompleto: copie tudo, inclusive o # do meio.');
    encerrar(t);
    const e = await estado();
    if (saiu !== 0 || e.logado !== true) throw recusa(400, 'codigo', 'O Claude não aceitou o código (incompleto, vencido ou já usado). Gere um endereço novo.');
    return e;
  }

  async function sair() {
    encerrar();
    const { erro } = await rodar(['auth', 'logout']);
    if (erro) throw recusa(502, 'sair', 'Não consegui sair da conta do Claude.');
    return estado();
  }

  return { estado, entrar, concluir, sair, cancelar: () => encerrar() };
}
