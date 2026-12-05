// Mede os pares WCAG 2.1 de cada conceito e modo. Uso: node contraste.mjs [--md]
import { CONCEITOS, PARES } from './tokens.mjs';

function lum(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
    .map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const md = process.argv.includes('--md');
let falhas = 0;
for (const [n, c] of Object.entries(CONCEITOS)) {
  if (md) console.log(`\n#### Conceito ${n}: ${c.nome}\n\n| Frente / fundo | Uso | Mínimo | Claro | Escuro |\n|---|---|---|---|---|`);
  else console.log(`\n== Conceito ${n}: ${c.nome}`);
  for (const [f, b, min, uso] of PARES) {
    const r = ['claro', 'escuro'].map((m) => razao(c[m][f], c[m][b]));
    const ok = r.map((x) => x >= min);
    if (ok.includes(false)) falhas++;
    const fmt = (x, k) => `${x.toFixed(2).replace('.', ',')}:1${ok[k] ? '' : ' REPROVADO'}`;
    if (md) console.log(`| \`${f}\` / \`${b}\` | ${uso} | ${String(min).replace('.', ',')}:1 | ${fmt(r[0], 0)} | ${fmt(r[1], 1)} |`);
    else console.log(`${ok.every(Boolean) ? 'ok ' : 'XX '} ${f}/${b} min ${min}: claro ${r[0].toFixed(2)} escuro ${r[1].toFixed(2)}`);
  }
}
console.log(`\nReprovados: ${falhas}`);
process.exitCode = falhas ? 1 : 0;
