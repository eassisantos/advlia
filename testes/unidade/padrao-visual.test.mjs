// O padrão visual do painel (docs/padrao-visual.md): cor, raio e tamanho de fonte vêm de publico/tokens.css.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'painel-web');
const semComentario = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''));
const linhas = (pasta, filtro) => readdirSync(join(RAIZ, pasta)).filter((n) => filtro.test(n))
  .flatMap((n) => semComentario(readFileSync(join(RAIZ, pasta, n), 'utf8')).split('\n').map((l, i) => [`${pasta}/${n}:${i + 1}`, l]));
const CSS = linhas('css', /^\d\d-.+\.css$/);
const achados = (lista, rex) => lista.filter(([, l]) => rex.test(l)).map(([onde, l]) => `${onde} ${l.trim().slice(0, 100)}`);

test('padrão visual: nenhuma cor escrita direto no CSS', () => {
  assert.deepEqual(achados(CSS, /#[0-9a-fA-F]{3,8}(?![\w-])\s*[;,)}\s]|\brgba?\(|\bhsla?\(/), [], 'crie o token em publico/tokens.css');
});

test('padrão visual: tamanho de fonte pela escala dos tokens', () => {
  const css = CSS.filter(([, l]) => !/modelo-miniatura|galeria-folha/.test(l));   // miniaturas são desenhos reduzidos da folha
  assert.deepEqual(achados(css, /font-size:\s*[\d.]+px|\bfont:\s*(?:[a-z0-9]+\s+)*?[\d.]+px/), [], 'use var(--t-…)');
});

test('padrão visual: raio pelos tokens (0 e 50% podem)', () => {
  const fixo = CSS.filter(([, l]) => [...l.matchAll(/border(?:-[a-z]+){0,2}-radius:([^;}]+)/g)].some(([, v]) => !v.includes('calc(') && /(?<![\w.-])[1-9]\d*px/.test(v)));
  assert.deepEqual(fixo.map(([onde, l]) => `${onde} ${l.trim().slice(0, 100)}`), [], 'use var(--raio…)');
});

test('padrão visual: o JavaScript do painel também não escreve cor', () => {
  const js = [...linhas('js', /\.js$/), ...linhas('publico', /^util\.js$/)];
  assert.deepEqual(achados(js, /['"`:]\s*#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\w-])\s*[;'"`]/), [], 'use var(--…) dos tokens');
});

test('padrão visual: as peças unificadas continuam no último pedaço', () => {
  const css = readFileSync(join(RAIZ, 'css', '19-padrao-visual.css'), 'utf8');
  for (const peca of ['[data-slot="select"]', '[data-slot="filter-pill"][aria-pressed="true"]', '[data-slot="settings-page"]', '--sombra-cartao']) assert.ok(css.includes(peca), peca);
});

test('padrão visual: página usa a largura inteira', () => {
  const paginas = /\[data-slot="(settings-page|hoje|report-corpo|agenda-frame|agenda-lista|case-grid)"\](\[[^\]]+\])?( > \*)? \{[^}]*(max-width:\s*\d+px|minmax\(0,\s*\d+px\))/;
  assert.deepEqual(achados(CSS.filter(([, l]) => !/sheet|@container/.test(l)), paginas), []);
});

test('padrão visual: lista de conversas recolhida continua na grade, como faixa', () => {
  assert.ok(CSS.some(([, l]) => /\[data-lista-oculta\] \{ --lista-wa: 64px; \}/.test(l)));
});
