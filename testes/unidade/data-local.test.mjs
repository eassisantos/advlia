// "Hoje" é a data local, não a UTC: às 23h30 em Brasília ainda é o mesmo dia (antes, toISOString() dava o seguinte).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hojeLocal } from '../../ferramentas/lib/nucleo/datas.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('hojeLocal: 23h30 de 27/11 em Brasília ainda é 27/11', () => {
  const antes = process.env.TZ;
  process.env.TZ = 'America/Sao_Paulo';
  try {
    assert.equal(hojeLocal(Date.parse('2026-11-27T23:30:00-03:00')), '2026-11-27');
    assert.equal(hojeLocal(Date.parse('2026-11-28T00:10:00-03:00')), '2026-11-28');
  } finally { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes; }
});

test('nenhum "hoje" calculado em UTC no código (new Date().toISOString().slice(0, 10))', () => {
  const arquivos = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? arquivos(p) : p.endsWith('.mjs') ? [p] : []; });
  const ruins = arquivos(join(RAIZ, 'ferramentas')).filter((p) => /new Date\((agora)?\)\.toISOString\(\)\.slice\(0, 10\)/.test(readFileSync(p, 'utf8')));
  assert.deepEqual(ruins, []);
});
