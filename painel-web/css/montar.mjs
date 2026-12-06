#!/usr/bin/env node
// Monta painel-web/publico/estilo.css juntando, na ordem do nome, os arquivos NN-*.css desta pasta.
// A ordem importa (a cascata): quem vem depois vence. O estilo.css continua sendo o arquivo servido, embutido no
// protótipo e lido pelos testes; edite os pedaços daqui e rode `npm run css`. `--conferir` só confere (teste `css-modular`).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, '..', 'publico', 'estilo.css');

export const pedacos = () => readdirSync(AQUI).filter((n) => /^\d\d-.+\.css$/.test(n)).sort();
export const montar = () => pedacos().map((n) => readFileSync(join(AQUI, n), 'utf8')).join('');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const css = montar();
  if (process.argv.includes('--conferir')) {
    const atual = existsSync(SAIDA) ? readFileSync(SAIDA, 'utf8') : '';
    if (atual !== css) { console.error('estilo.css não bate com painel-web/css/: rode `npm run css`.'); process.exit(1); }
    console.log('estilo.css em dia');
  } else { writeFileSync(SAIDA, css); console.log(`estilo.css montado com ${pedacos().length} pedaços`); }
}
