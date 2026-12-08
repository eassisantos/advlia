// Trava do `adv` quando a IA do painel roda um pedido ou uma conversa de um caso (auditoria de 07/12/2026, A4): o
// executor define ADV_SO_CASO (a pasta do caso) e nenhum argumento pode apontar para fora dela e do plugin. As regras do
// Claude CLI só conferem o começo do comando; a trava dos caminhos é aqui. Sem a variável, nada muda.
import { existsSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, dirname, basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroAdv } from './erro.mjs';

const PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
/** Opções cujo valor é um caminho: recusadas fora do caso mesmo que o arquivo ainda não exista. */
const DE_CAMINHO = ['--escritorio', '--caso', '--arquivo', '--pasta', '--config', '--backup', '--saida', '--destino'];

/** Caminho sem atalhos: segue links até o trecho que existe. */
function real(p) {
  try { return realpathSync(p); } catch {
    const pai = dirname(p);
    return pai === p ? p : join(real(pai), basename(p));
  }
}
const dentro = (base, alvo) => {
  const r = relative(real(base), real(alvo));
  return r === '' || (!r.startsWith('..') && !isAbsolute(r));
};

export function conferirSoCaso(argv, { caso, escritorio = '', cwd = process.cwd() }) {
  if (argv[0] === 'intimacoes' && !argv.includes('--processo')) throw new ErroAdv('Neste pedido, intimações só do processo do caso (--processo <número>).');
  for (let i = 0; i < argv.length; i++) {
    const t = String(argv[i]);
    if (t.startsWith('--') && t.includes('=')) throw new ErroAdv(`Escreva a opção separada do valor: ${t.split('=')[0]} <valor>.`);
    if (t.startsWith('--')) continue;
    const opcao = String(argv[i - 1] || '');
    const alvo = resolve(cwd, t);
    if (dentro(caso, alvo) || dentro(PLUGIN, alvo)) continue;
    if (opcao === '--escritorio' && escritorio && real(alvo) === real(resolve(escritorio))) continue;
    if (DE_CAMINHO.includes(opcao) || existsSync(alvo)) throw new ErroAdv('Neste pedido, o adv só alcança a pasta do caso.');
  }
}
