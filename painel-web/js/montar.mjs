#!/usr/bin/env node
// Monta painel-web/publico/app.js juntando, na ordem do nome, os arquivos NN-*.js desta pasta.
// Os pedaços NÃO são módulos: formam, juntos, um único bloco `(() => { … })()` que compartilha o estado (D, N, E, SESSAO…).
// O primeiro abre o bloco e o último fecha; cada pedaço sozinho não é JavaScript válido. O app.js continua sendo o arquivo
// servido, embutido no protótipo e lido pelos testes: edite os pedaços e rode `npm run js`. `--conferir` só confere.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, '..', 'publico', 'app.js');

export const pedacos = () => readdirSync(AQUI).filter((n) => /^\d\d-.+\.js$/.test(n)).sort();
export const montar = () => pedacos().map((n) => readFileSync(join(AQUI, n), 'utf8')).join('');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const js = montar();
  if (process.argv.includes('--conferir')) {
    const atual = existsSync(SAIDA) ? readFileSync(SAIDA, 'utf8') : '';
    if (atual !== js) { console.error('app.js não bate com painel-web/js/: rode `npm run js`.'); process.exit(1); }
    console.log('app.js em dia');
  } else { writeFileSync(SAIDA, js); console.log(`app.js montado com ${pedacos().length} pedaços`); }
}
