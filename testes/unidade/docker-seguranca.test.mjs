// Auditoria 05/12/2026: o runner do agente não lê nem grava fora da pasta do escritório.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { caminhoForaDoEscritorio, executarAdvSeguro } from '../../painel-web/servidor/agente-api.mjs';

const ESC = join('/dados', 'escritorio');

test('caminho: flags de caminho dentro do escritório passam', () => {
  assert.equal(caminhoForaDoEscritorio(['caso', 'resumo', '--caso', 'casos/0001'], ESC), null);
  assert.equal(caminhoForaDoEscritorio(['caso', 'resumo', `--caso=${join(ESC, 'casos', '0001')}`], ESC), null);
  assert.equal(caminhoForaDoEscritorio(['tempo', '--escritorio', ESC], ESC), null);
});

test('caminho: flags de caminho fora do escritório são recusadas (ida, --flag=valor e ..)', () => {
  assert.equal(caminhoForaDoEscritorio(['caso', 'resumo', '--caso', '/run/secrets'], ESC), '--caso');
  assert.equal(caminhoForaDoEscritorio(['caso', 'resumo', '--caso=/etc'], ESC), '--caso');
  assert.equal(caminhoForaDoEscritorio(['documentos', 'listar', '--caso', '../../../etc'], ESC), '--caso');
  assert.equal(caminhoForaDoEscritorio(['tempo', '--escritorio', '/'], ESC), '--escritorio');
  assert.equal(caminhoForaDoEscritorio(['tempo', '--arquivo'], ESC), '--arquivo'); // sem valor: recusa
});

test('executarAdvSeguro recusa caminho fora antes de executar o adv', async () => {
  await assert.rejects(
    executarAdvSeguro({ args: ['caso', 'resumo', '--caso', '/run/secrets'], esc: ESC, raiz: '/app', modo: 'lia', comandosPermitidos: null }),
    /Caminho fora do escritório bloqueado \(--caso\)/,
  );
});

test('modelos padrão da API são da família Claude 5 (sem IDs antigos)', async () => {
  const { MODELOS_API } = await import('../../painel-web/servidor/agente-api.mjs');
  assert.equal(MODELOS_API.haiku, 'claude-haiku-5-5');
  assert.equal(MODELOS_API.sonnet, 'claude-sonnet-5-5');
  assert.equal(MODELOS_API.opus, 'claude-opus-5-5');
});
