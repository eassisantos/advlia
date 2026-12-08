// A tela fala a língua do escritório: conferência sem nome de arquivo ou de campo, e prazo com data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'painel-web');
await import('../../painel-web/publico/util.js');
const { emTermosSimples, nomeDeArquivo } = globalThis.AdvUtil;

test('conferência do caso sem nome de arquivo nem de campo', () => {
  assert.equal(emTermosSimples('adv/atrasados.json gravado por demonstração (atual: adv 0.153.0): refaça com --gravar antes de usar na peça'),
    'O cálculo de atrasados é de outra versão do sistema: refaça antes de usar na peça');
  assert.equal(emTermosSimples('dado de saúde sem consentimento LGPD registrado (cliente.consentimento_lgpd)'), 'dado de saúde sem consentimento LGPD registrado');
  assert.equal(emTermosSimples('Prazo interno passou (04/12/2026); fatal em 09/12/2026'), 'Prazo interno passou (04/12/2026); fatal em 09/12/2026');
});

test('nome do arquivo na aprovação', () => {
  assert.equal(nomeDeArquivo('adv/estrategia.md'), 'Estratégia');
  assert.equal(nomeDeArquivo('contrato-de-honorarios.md'), 'contrato-de-honorarios.md');
});

test('nenhum plural escrito como "(s)" na tela', () => {
  const textos = readdirSync(join(RAIZ, 'js')).filter((n) => n.endsWith('.js')).flatMap((n) => readFileSync(join(RAIZ, 'js', n), 'utf8').split('\n')
    .map((l, i) => [`${n}:${i + 1}`, l]).filter(([, l]) => /[ }>'`][a-záéíóúãõç]+\((s|es|is|ões)\)[ `'.,]/.test(l)).map(([onde]) => onde));
  assert.deepEqual(textos, []);
});

test('o número do processo vai na ficha do caso e não na leitura geral do painel', () => {
  const s = readFileSync(join(RAIZ, 'servidor', 'modelo.mjs'), 'utf8');
  assert.equal(s.match(/processos: \(c\.processos/g)?.length, 1);
  assert.ok(s.indexOf('processos: (c.processos') > s.indexOf('export function modeloDoCaso'));
});
