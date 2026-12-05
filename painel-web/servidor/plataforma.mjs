// Diferenças de sistema do painel (Windows × Linux/macOS), num lugar só (pedido do dono, 03/12/2026: pacote para Windows).
// Regras em referencias/windows.md; teste `windows`.
//
// - Regra de permissão do Claude Code com caminho absoluto: `//` + o caminho em forma POSIX. No Windows o Claude Code
//   compara C:\Users\x como /c/Users/x, então a regra é //c/Users/x/**.
// - O adv no comando que o agente digita: no Windows, com barras normais (C:/…/adv.mjs), que o Git Bash e o Node aceitam.
//   As regras de Bash liberam as formas em que ele pode aparecer (C:/…, /c/…, entre aspas e com contrabarra).
// - O Claude CLI no Windows: o executor chama o claude.exe (instalação nativa) direto, sem shell. O claude.cmd do npm
//   precisaria de shell, e o pedido da pessoa passaria por ele: o painel recusa e explica como instalar o nativo.
import { existsSync } from 'node:fs';
import { posix, win32 } from 'node:path';

const caminhos = (plataforma) => (plataforma === 'win32' ? win32 : posix);

/** Caminho em forma POSIX (no Windows: C:\a\b → /c/a/b). */
export function posixDoCaminho(p, plataforma = process.platform) {
  const s = String(p);
  return plataforma === 'win32' ? s.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, l) => `/${l.toLowerCase()}`) : s;
}
/** Caminho absoluto numa regra de permissão (Read(//…/**)). */
export const caminhoDaRegra = (p, plataforma = process.platform) => `/${posixDoCaminho(p, plataforma).replace(/^\/*/, '/')}`;

/** Caminho do adv.mjs para o comando: no Windows com barras normais (C:/…/adv.mjs). */
export function advNoComando(raiz, plataforma = process.platform) {
  const p = caminhos(plataforma).join(raiz, 'ferramentas', 'adv.mjs');
  return plataforma === 'win32' ? p.replace(/\\/g, '/') : p;
}
/** Formas em que o caminho do adv pode aparecer no comando (só a do sistema; no Windows, as do Git Bash também). */
function formasDoAdv(raiz, plataforma) {
  const nativo = caminhos(plataforma).join(raiz, 'ferramentas', 'adv.mjs');
  if (plataforma !== 'win32') return [nativo, `"${nativo}"`];
  const barras = nativo.replace(/\\/g, '/');
  const git = posixDoCaminho(nativo, plataforma);
  return [barras, `"${barras}"`, git, `"${git}"`, `"${nativo}"`];
}
/**
 * Regras de Bash que liberam só o adv: com `comandos`, só esses subcomandos (com e sem argumentos se `semArgs`);
 * sem `comandos`, qualquer subcomando.
 */
export function regrasDoAdv(raiz, comandos = null, { plataforma = process.platform, semArgs = false } = {}) {
  return formasDoAdv(raiz, plataforma).flatMap((a) => (comandos
    ? comandos.flatMap((c) => [...(semArgs ? [`Bash(node ${a} ${c})`] : []), `Bash(node ${a} ${c} *)`])
    : [`Bash(node ${a} *)`]));
}

/**
 * O Claude CLI que o executor chama. ADV_CLAUDE_BIN manda; fora do Windows, `claude` do PATH. No Windows: o claude.exe
 * do PATH ou de %USERPROFILE%\.local\bin; se só houver o claude.cmd (npm), devolve o erro para mostrar na tela.
 */
export function resolverClaude(ambiente = process.env, plataforma = process.platform, existe = existsSync) {
  if (ambiente.ADV_CLAUDE_BIN) return { bin: ambiente.ADV_CLAUDE_BIN, erro: null };
  if (plataforma !== 'win32') return { bin: 'claude', erro: null };
  const pastas = String(ambiente.Path || ambiente.PATH || '').split(';').filter(Boolean);
  if (ambiente.USERPROFILE) pastas.push(win32.join(ambiente.USERPROFILE, '.local', 'bin'));
  for (const d of pastas) { const exe = win32.join(d, 'claude.exe'); if (existe(exe)) return { bin: exe, erro: null }; }
  const soCmd = pastas.some((d) => existe(win32.join(d, 'claude.cmd')));
  return { bin: 'claude.exe', erro: soCmd
    ? 'Achei só o claude.cmd (instalação pelo npm), que não roda sem shell. Instale o Claude Code nativo (PowerShell: irm https://claude.ai/install.ps1 | iex) ou aponte ADV_CLAUDE_BIN para o claude.exe.'
    : 'Não achei o claude.exe neste computador. Instale o Claude Code (PowerShell: irm https://claude.ai/install.ps1 | iex) ou aponte ADV_CLAUDE_BIN para ele.' };
}
