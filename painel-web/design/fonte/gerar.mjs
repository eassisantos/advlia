// Monta os protótipos: tokens em CSS, CSS e JS comuns, sprite só com os ícones usados (catálogo do CDS).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONCEITOS } from './tokens.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const DESTINO = path.join(aqui, '..', 'prototipos');
const CATALOGO = JSON.parse(fs.readFileSync('/mnt/dados/projetos/plugin-claude/cds/modelos/icones/catalogo.json', 'utf8')).icones;
const css = fs.readFileSync(path.join(aqui, 'src/comum.css'), 'utf8');
const js = fs.readFileSync(path.join(aqui, 'src/comum.js'), 'utf8');

const vars = (o) => Object.entries(o).map(([k, v]) => `--${k}:${v};`).join('');
function tokensCss(c) {
  const pag = `--pagina:var(--${c.pagina});`;
  return `:root{${vars(c.claro)}${vars(c.outros)}${pag}color-scheme:light}\n`
    + `@media (prefers-color-scheme:dark){:root:not([data-tema="claro"]){${vars(c.escuro)}color-scheme:dark}}\n`
    + `:root[data-tema="escuro"]{${vars(c.escuro)}color-scheme:dark}\n`;
}

for (const n of Object.keys(CONCEITOS)) {
  if (!fs.existsSync(path.join(aqui, `src/conceito-${n}.html`))) continue;
  let html = fs.readFileSync(path.join(aqui, `src/conceito-${n}.html`), 'utf8');
  html = html.replace('/*TOKENS*/', () => tokensCss(CONCEITOS[n])).replace('/*CSS-COMUM*/', () => css).replace('/*JS-COMUM*/', () => js);
  const nomes = new Set(['check', 'x', 'bell', 'bell-ring']);
  for (const m of html.matchAll(/#i-([a-z0-9-]+)/g)) nomes.add(m[1]);
  for (const m of html.matchAll(/icone: '([a-z0-9-]+)'/g)) nomes.add(m[1]);
  const faltam = [...nomes].filter((k) => !CATALOGO[k]);
  if (faltam.length) throw new Error(`Conceito ${n}: ícones fora do catálogo: ${faltam.join(', ')}`);
  const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">`
    + [...nomes].sort().map((k) => `<symbol id="i-${k}" viewBox="0 0 24 24">${CATALOGO[k].s}</symbol>`).join('') + '</svg>';
  html = html.replace('<!--SPRITE-->', () => sprite);
  if (/\b(src|href)=["']https?:/i.test(html) || /@import|url\(\s*['"]?https?:/i.test(html)) throw new Error(`Conceito ${n}: recurso externo`);
  if (/innerHTML/.test(html)) throw new Error(`Conceito ${n}: innerHTML`);
  fs.writeFileSync(path.join(DESTINO, `conceito-${n}.html`), html);
  console.log(`conceito-${n}.html: ${(html.length / 1024).toFixed(1)} KB, ${nomes.size} ícones`);
}
