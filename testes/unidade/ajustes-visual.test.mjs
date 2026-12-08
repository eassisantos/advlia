// Erros de desenho de Ajustes corrigidos na 0.148.1: o que dá para conferir sem navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (p) => readFileSync(new URL(`../../painel-web/${p}`, import.meta.url), 'utf8');

test('botão compacto sem ícone não esconde o texto no celular', () => {
  assert.match(ler('js/01-base-e-utilidades.js'), /opts\.compacto && opts\.icone \? el\('span', \{ class: 'rotulo-largo' \}/);
});

test('"desde" de Pessoas usa a data local, não o dia em UTC', () => {
  assert.doesNotMatch(ler('js/26-ajustes-base-pessoas-e-metas.js'), /criado_em\.slice\(0, 10\)/);
});
