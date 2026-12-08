// Vista Semana da agenda (08/12/2026): nenhum compromisso se perde nem fica por cima de outro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agendar, criarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('segundo compromisso do mesmo tipo no mesmo dia, em outra hora, não apaga o primeiro', () => {
  const pasta = join(mkdtempSync(join(tmpdir(), 'adv-agenda-')), 'casos', '2026-001-ficticio');
  criarCaso(pasta, { apelido: 'Pessoa (fictício)', beneficio: 'outro' });
  agendar(pasta, { tipo: 'retorno', data: '2026-12-09' });
  agendar(pasta, { tipo: 'retorno', data: '2026-12-09', hora: '14:00' });            // completa a hora que faltava
  let a = agendar(pasta, { tipo: 'retorno', data: '2026-12-09', hora: '16:00' });
  assert.deepEqual(a.map((x) => x.hora), ['14:00', '16:00']);
  a = agendar(pasta, { tipo: 'retorno', data: '2026-12-09', hora: '16:00', local: 'Sala 2' }); // repetir atualiza
  assert.deepEqual(a.map((x) => [x.hora, x.local]), [['14:00', ''], ['16:00', 'Sala 2']]);
});

test('a grade da semana não encolhe nem rola sozinha para longe dos prazos', () => {
  const css = readFileSync(join(RAIZ, 'painel-web/css/04-ajustes-agenda-e-menu-da-conta.css'), 'utf8');
  assert.match(css, /\[data-slot="semana-grade"\] \{ grid-auto-rows: max-content;/);
  const js = readFileSync(join(RAIZ, 'painel-web/js/23-agenda-e-prazos.js'), 'utf8');
  assert.doesNotMatch(js, /alvo\.scrollTop/);
  assert.doesNotMatch(js, /janela do adv painel/);
});
