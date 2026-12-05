#!/usr/bin/env node
// Gera referencias/LEIA-ME.md: quem (agente, método, porta, protocolo) lê cada referência. Rode depois de mudar
// agentes, métodos ou referências: `npm run indice`. O teste `coerencia` reprova referência órfã.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');
const refs = readdirSync(join(RAIZ, 'referencias')).filter((f) => f.endsWith('.md') && f !== 'LEIA-ME.md').map((f) => f.replace('.md', '')).sort();
const fontes = [
  ...readdirSync(join(RAIZ, 'agents')).map((f) => [`agente ${basename(f, '.md')}`, `agents/${f}`]),
  ...readdirSync(join(RAIZ, 'metodos')).map((f) => [`método ${basename(f, '.md')}`, `metodos/${f}`]),
  ['porta', 'skills/adv/SKILL.md'],
  ['protocolo', 'skills/protocolo-adv/SKILL.md'],
];
const linhas = [
  '# Índice das referências', '',
  'Cada agente lê só a referência da sua função (protocolo, regra 1). Gerado por `npm run indice`; o teste `coerencia`',
  'reprova referência sem uso.', '',
  '| Referência | Assunto | Quem lê |', '|---|---|---|',
];
for (const r of refs) {
  const re = new RegExp(`referencias/${r}\\.md|referência \`${r}\`|\`${r}\\.md\`|adv referencia ${r} `);
  const quem = fontes.filter(([, p]) => re.test(ler(p))).map(([n]) => n).sort();
  const titulo = ler(`referencias/${r}.md`).split('\n')[0].replace(/^#\s*/, '').trim();
  linhas.push(`| \`${r}\` | ${titulo} | ${quem.join(', ') || '—'} |`);
}
writeFileSync(join(RAIZ, 'referencias', 'LEIA-ME.md'), linhas.join('\n') + '\n');
console.log(`referencias/LEIA-ME.md: ${refs.length} referências.`);
