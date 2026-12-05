// Testes do agendador automático em container Docker (docker/agendador.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { decidirRotinas } from '../../docker/agendador.mjs';

test('agendador Docker: decide vigia por intervalo e lembretes/backup uma vez ao dia conforme horário', () => {
  const t09 = Date.parse('2026-12-05T12:15:00Z'); // 09:15 em America/Sao_Paulo (-03)
  const r1 = decidirRotinas({ agoraMs: t09, estado: {}, fuso: 'America/Sao_Paulo' });
  assert.deepEqual(r1.hoje, '2026-12-05');
  assert.equal(r1.hora, 9);
  assert.deepEqual(r1.rodar, ['vigia', 'lembretes', 'backup']);

  // Logo depois, já gravado hoje -> nada para rodar
  const r2 = decidirRotinas({
    agoraMs: t09 + 10 * 60_000,
    estado: { vigia_em: new Date(t09).toISOString(), lembretes_dia: '2026-12-05', backup_dia: '2026-12-05' },
    fuso: 'America/Sao_Paulo',
  });
  assert.deepEqual(r2.rodar, []);

  // Passadas 6 horas -> só vigia entra novamente
  const r3 = decidirRotinas({
    agoraMs: t09 + 6 * 3_600_000,
    estado: { vigia_em: new Date(t09).toISOString(), lembretes_dia: '2026-12-05', backup_dia: '2026-12-05' },
    fuso: 'America/Sao_Paulo',
  });
  assert.deepEqual(r3.rodar, ['vigia']);

  // Antes das 9h (04:00) -> vigia + backup (>=3h), sem lembretes (<9h)
  const t04 = Date.parse('2026-12-06T07:00:00Z');
  const r4 = decidirRotinas({ agoraMs: t04, estado: {}, fuso: 'America/Sao_Paulo' });
  assert.deepEqual(r4.rodar, ['vigia', 'backup']);
});
