// O CSS do painel é escrito em pedaços (painel-web/css/NN-*.css) e montado em painel-web/publico/estilo.css, o arquivo
// servido, embutido no protótipo e lido por outros testes. Mudou um pedaço: `npm run css`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montar, pedacos } from '../../painel-web/css/montar.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('estilo.css é exatamente a junção dos pedaços, na ordem do nome', () => {
  assert.equal(readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8'), montar(), 'rode `npm run css`');
});

test('os pedaços têm número sequencial e nenhum fica vazio', () => {
  const nomes = pedacos();
  assert.ok(nomes.length >= 2);
  nomes.forEach((n, i) => {
    assert.equal(Number(n.slice(0, 2)), i + 1, `${n}: a numeração tem de ser 01, 02, 03…`);
    assert.ok(readFileSync(join(RAIZ, 'painel-web', 'css', n), 'utf8').trim().length > 0, `${n} está vazio`);
  });
});
