// O JavaScript do painel é escrito em pedaços (painel-web/js/NN-*.js) e montado em painel-web/publico/app.js, o arquivo
// servido, embutido no protótipo e lido por outros testes. Mudou um pedaço: `npm run js`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { montar, pedacos } from '../../painel-web/js/montar.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (...p) => readFileSync(join(RAIZ, ...p), 'utf8');

test('app.js é exatamente a junção dos pedaços, na ordem do nome', () => {
  assert.equal(ler('painel-web', 'publico', 'app.js'), montar(), 'rode `npm run js`');
});

test('os pedaços têm numeração sequencial; o primeiro abre o bloco e o último fecha', () => {
  const nomes = pedacos();
  assert.ok(nomes.length >= 2);
  nomes.forEach((n, i) => assert.equal(Number(n.slice(0, 2)), i + 1, `${n}: a numeração tem de ser 01, 02, 03…`));
  assert.match(ler('painel-web', 'js', nomes[0]), /^\(\(\) => \{\n {2}'use strict';/);
  assert.match(ler('painel-web', 'js', nomes.at(-1)), /\n\}\)\(\);\s*$/);
});

test('o app.js montado é JavaScript válido', () => {
  const r = spawnSync(process.execPath, ['--check', join(RAIZ, 'painel-web', 'publico', 'app.js')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
