// Instalação local (adv doutor --local): voz, leitura de documentos, backup e automações, numa máquina simulada
// (programas, arquivos e timers trocados por funções).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { conferirInstalacao, TIMERS_ADV } from '../../ferramentas/lib/escritorio/instalacao.mjs';

/** Máquina simulada: `faltam` são programas ausentes; `saidas` o que cada programa responde. */
function maquina({ faltam = [], saidas = {}, falha = [] } = {}) {
  return (argv) => {
    if (faltam.includes(argv[0])) return { ausente: true, ok: false, saida: '' };
    return { ausente: false, ok: !falha.includes(argv[0]), saida: saidas[argv[0]] ?? '' };
  };
}
const ativos = (n) => [...TIMERS_ADV.map((_, i) => (i < n ? 'active' : 'inactive')), 'inactive'].join('\n');
const porId = (itens) => Object.fromEntries(itens.map((i) => [i.id, i]));

test('instalação: tudo presente, backup de ontem e automações ativas → tudo ok', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-inst-'));
  try {
    const destino = join(raiz, 'backup');
    mkdirSync(destino);
    writeFileSync(join(destino, 'adv-backup-2026-11-26.tar.gz'), '');
    const casa = join(raiz, 'casa');
    mkdirSync(join(casa, '.local', 'share', 'whisper.cpp', 'models'), { recursive: true });
    writeFileSync(join(casa, '.local', 'share', 'whisper.cpp', 'models', 'ggml-base.bin'), '');
    const itens = conferirInstalacao({
      config: { backup: destino }, casa, agora: new Date('2026-11-27T10:00:00'),
      rodar: maquina({ saidas: { tesseract: 'List of available languages (2):\neng\npor\n', systemctl: ativos(5) } }),
    });
    const r = porId(itens);
    assert.deepEqual(Object.keys(r), ['arecord', 'whisper', 'modelo_whisper', 'pdftotext', 'tesseract', 'backup', 'agendamento']);
    for (const i of itens) assert.equal(i.estado, 'ok', `${i.id}: ${i.nota}`);
    assert.equal(r.modelo_whisper.nota, 'ggml-base.bin');
    assert.match(r.backup.nota, /último em 26\/11\/2026/);
    assert.match(r.agendamento.nota, /^5 de 5 ativas · lembretes do WhatsApp desligados$/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('instalação: o que falta vira aviso (opcional) ou erro (quebra o uso)', () => {
  const r = porId(conferirInstalacao({
    config: { backup: '/disco-desmontado/backup', ditadoModelo: '/modelos/ggml-base.en.bin' },
    existe: (p) => p === '/modelos/ggml-base.en.bin',
    rodar: maquina({ faltam: ['arecord', 'whisper-cli', 'pdftotext'], saidas: { tesseract: 'eng\n', systemctl: ativos(3) } }),
  }));
  assert.deepEqual([r.arecord.estado, r.whisper.estado, r.pdftotext.estado], ['aviso', 'aviso', 'erro']);
  assert.match(r.modelo_whisper.nota, /só inglês/);
  assert.equal(r.tesseract.estado, 'aviso');
  assert.match(r.tesseract.nota, /tesseract-ocr-por/);
  assert.deepEqual([r.backup.estado, r.backup.nota], ['erro', 'destino não existe: /disco-desmontado/backup (disco desmontado?)']);
  assert.equal(r.agendamento.estado, 'aviso');
  assert.match(r.agendamento.nota, /3 de 5 ativas \(faltam: vigia-direitos, backup\)/);
});

test('instalação: backup atrasado, sem destino, sem permissão; sem systemd usa o cron', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-inst-'));
  try {
    writeFileSync(join(raiz, 'adv-backup-2026-11-20.tar.gz'), '');
    const base = { rodar: maquina({ faltam: ['systemctl'], saidas: { crontab: '# 0 9 * * * velho\n0 9 * * * cd /adv && node lembretes.mjs\n' } }) };
    const atrasado = porId(conferirInstalacao({ ...base, config: { backup: raiz }, agora: new Date('2026-11-27T10:00:00') }));
    assert.equal(atrasado.backup.estado, 'aviso');
    assert.match(atrasado.backup.nota, /^atrasado: último em 20\/11\/2026/);
    assert.deepEqual([atrasado.agendamento.estado, atrasado.agendamento.nota], ['ok', '1 linha(s) do ADV no cron']);
    assert.match(porId(conferirInstalacao({ ...base, config: {} })).backup.nota, /^sem destino/);
    assert.equal(porId(conferirInstalacao({ ...base, config: { backup: raiz }, gravavel: () => false })).backup.estado, 'erro');
    const semCron = porId(conferirInstalacao({ rodar: maquina({ faltam: ['systemctl'], falha: ['crontab'] }), config: {} }));
    assert.equal(semCron.agendamento.estado, 'aviso');
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
