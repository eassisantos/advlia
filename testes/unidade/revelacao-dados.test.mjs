// "Mostrar dados" (LGPD): o registro guarda quem e quando, nunca o texto. Valores inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { estadoDoNumero, gravarEstado, registrarRevelacao, idDoContato, pastaDoContato } from '../../ferramentas/lib/atendimento/estado.mjs';

test('registro de revelação guarda quem e quando, sem o texto nem o número', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-rev-'));
  try {
    const numero = '5582900000001';
    gravarEstado(esc, estadoDoNumero(esc, numero, 'Contato Teste (fictício)'));
    const id = idDoContato(numero);
    const r = registrarRevelacao(esc, id, { por: 'Ana Teste (fictícia)', agora: new Date('2026-12-06T12:00:00Z') });
    assert.equal(r.por, 'Ana Teste (fictícia)');
    const arq = join(pastaDoContato(esc, id), 'acessos.jsonl');
    assert.ok(existsSync(arq), 'arquivo de acessos deve existir');
    const linha = readFileSync(arq, 'utf8');
    assert.match(linha, /"acao":"dados_revelados"/);
    assert.match(linha, /"em":"2026-12-06T12:00:00.000Z"/);
    assert.doesNotMatch(linha, /5582900000001/, 'o número não pode ir para o registro');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('sem quem revelou, recusa; contato inexistente também', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-rev2-'));
  try {
    assert.throws(() => registrarRevelacao(esc, 'c-inexistente', { por: 'Ana' }), /não encontrado/);
    gravarEstado(esc, estadoDoNumero(esc, '5582900000002', 'Outra (fictícia)'));
    assert.throws(() => registrarRevelacao(esc, idDoContato('5582900000002'), { por: '  ' }), /Diga quem/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
