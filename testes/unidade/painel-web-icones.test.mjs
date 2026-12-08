// Ícone da aba (em todas as páginas) e o rótulo do "Ver mais", que sumia no celular.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESTATICOS, TIPOS } from '../../painel-web/servidor/rotas/comum.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'painel-web');
const ler = (rel) => readFileSync(join(RAIZ, rel), 'utf8');

test('o ícone da aba é servido sem sessão e está em todas as páginas', () => {
  assert.ok(ESTATICOS.includes('/favicon.svg'));
  assert.equal(TIPOS['.svg'], 'image/svg+xml');
  assert.match(ler('publico/favicon.svg'), /^<svg [^>]*viewBox="0 0 32 32"/);
  for (const p of ['index', 'entrar', 'codigo', 'esqueci', 'trocar-senha']) assert.match(ler(`publico/${p}.html`), /<link rel="icon" href="\/favicon\.svg"/, p);
  assert.match(ler('prototipo/index.html'), /<link rel="icon" href="data:image\/svg\+xml,/);
});

test('"Ver mais" do Hoje mantém o texto no celular (não é botão compacto)', () => {
  const linha = ler('js/22-hoje.js').split('\n').find((l) => l.includes('Ver mais ${agora.length - MAX}'));
  assert.ok(linha && !linha.includes('compacto'));
});
