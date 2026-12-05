// Lembretes que falham sozinhos: tabelas anuais vencidas e contagens da documentação fora do código.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TETO, SALARIO_MINIMO, ANO_TABELAS } from '../../ferramentas/lib/nucleo/tabelas.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');
const contar = (dir, filtro = () => true) => readdirSync(join(RAIZ, dir)).filter(filtro).length;

test('ANO_TABELAS acompanha a última linha de TETO e de SALARIO_MINIMO', () => {
  assert.equal(Number(TETO.at(-1)[0].slice(0, 4)), ANO_TABELAS, 'TETO: última linha fora de ANO_TABELAS');
  assert.equal(Number(SALARIO_MINIMO.at(-1)[0].slice(0, 4)), ANO_TABELAS, 'SALARIO_MINIMO: última linha fora de ANO_TABELAS');
});

test('LEMBRETE ANUAL: as tabelas cobrem o ano corrente', () => {
  const ano = new Date().getFullYear();
  assert.ok(
    ano <= ANO_TABELAS,
    `Estamos em ${ano}, mas as tabelas vão só até ${ANO_TABELAS}. Atualize TETO, SALARIO_MINIMO e ANO_TABELAS em ` +
      'ferramentas/lib/nucleo/tabelas.mjs, o valor citado em referencias/calculo-da-rmi.md e registre no CHANGELOG.md.',
  );
});

test('INSTALAR.md: contagens batem com o que existe', () => {
  const t = ler('INSTALAR.md');
  const esperado = {
    agentes: contar('agents', (f) => f.endsWith('.md')),
    métodos: contar('metodos', (f) => f.endsWith('.md')),
    referências: contar('referencias', (f) => f.endsWith('.md')),
    comandos: contar('ferramentas/comandos', (f) => f.endsWith('.mjs') && !f.startsWith('_')),
  };
  for (const [nome, n] of Object.entries(esperado)) {
    const m = t.match(new RegExp(`(\\d+) ${nome}`));
    assert.ok(m, `INSTALAR.md não cita "${nome}"`);
    assert.equal(Number(m[1]), n, `INSTALAR.md diz ${m[1]} ${nome}, mas existem ${n}`);
  }
});
