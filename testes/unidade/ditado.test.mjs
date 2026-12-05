// Ditado local (adv ditar): grava com arecord, transcreve com whisper-cli em português, apaga o áudio e limpa o texto.
// Sem microfone nem modelo: gravador e transcritor simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ditar, acharModelo, limparTranscricao } from '../../ferramentas/lib/escritorio/ditado.mjs';

const MODELO = { ditadoModelo: '/modelos/ggml-base.bin' };

test('ditado: grava, transcreve em português e apaga o áudio', () => {
  const chamadas = [];
  let audio = '';
  const rodar = (cmd) => {
    chamadas.push(cmd);
    if (cmd[0] === 'arecord') { audio = cmd.at(-1); return { status: 0, stdout: '', stderr: '' }; }
    return { status: 0, stdout: ' [BLANK_AUDIO]\n Cliente ligou, traz o PPP na sexta.\n', stderr: '' };
  };
  const antes = process.env.ADV_WHISPER_MODELO;
  process.env.ADV_WHISPER_MODELO = '';
  try {
    const r = ditar({ segundos: 15, rodar, config: { ditadoModelo: import.meta.filename } }); // um arquivo que existe faz de modelo
    assert.equal(r.texto, 'Cliente ligou, traz o PPP na sexta.');
    assert.deepEqual(chamadas[0].slice(0, 9), ['arecord', '-q', '-f', 'S16_LE', '-r', '16000', '-c', '1', '-d']);
    assert.equal(chamadas[0][9], '15');
    assert.deepEqual(chamadas[1].slice(0, 7), ['whisper-cli', '-m', import.meta.filename, '-l', 'pt', '-nt', '-np']);
    assert.equal(existsSync(audio), false, 'o áudio não pode ficar guardado');
  } finally { process.env.ADV_WHISPER_MODELO = antes ?? ''; if (antes === undefined) delete process.env.ADV_WHISPER_MODELO; }
});

test('ditado: limites, silêncio, programa ausente e modelo não encontrado viram mensagens claras', () => {
  const ok = () => ({ status: 0, stdout: '', stderr: '' });
  const cfg = { ditadoModelo: import.meta.filename };
  assert.throws(() => ditar({ segundos: 1, rodar: ok, config: cfg }), /entre 2 e 120/);
  assert.throws(() => ditar({ segundos: 500, rodar: ok, config: cfg }), /entre 2 e 120/);
  assert.throws(() => ditar({ rodar: (c) => (c[0] === 'arecord' ? ok() : { status: 0, stdout: '[BLANK_AUDIO]\n' }), config: cfg }), /Não entendi nada/);
  assert.throws(() => ditar({ rodar: () => ({ error: { code: 'ENOENT' } }), config: cfg }), /arecord não encontrado/);
  assert.throws(() => ditar({ rodar: (c) => (c[0] === 'arecord' ? ok() : { error: { code: 'ENOENT' } }), config: cfg }), /whisper-cli não encontrado/);
  assert.throws(() => acharModelo(MODELO), /Modelo do whisper não encontrado/);
  assert.throws(() => acharModelo({}, { casa: '/nao/existe', existe: () => false }), /Nenhum modelo do whisper/);
  // procura o modelo multilíngue mais rápido primeiro (nunca o .en, que só entende inglês)
  assert.equal(acharModelo({}, { casa: '/c', existe: (p) => p.endsWith('ggml-small.bin') || p.endsWith('ggml-base.bin') }), '/c/.local/share/whisper.cpp/models/ggml-base.bin');
  assert.equal(limparTranscricao(' (música) Bom dia. [risos]  Tudo bem? '), 'Bom dia. Tudo bem?');
});

test('microfone ligado e desligado: liga em segundo plano (700), desliga com SIGINT, transcreve e apaga tudo', async () => {
  const { mkdtempSync, rmSync, statSync, writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { iniciarGravacao, pararGravacao, cancelarGravacao, SEGUNDOS_MICROFONE } = await import('../../ferramentas/lib/escritorio/ditado.mjs');
  const base = mkdtempSync(join(tmpdir(), 'adv-mic-'));
  const pasta = join(base, 'sessao');
  const cfg = { ditadoModelo: import.meta.filename };
  try {
    const vivos = new Set();
    const sinais = [];
    let argv = [];
    const iniciar = async (a) => { argv = a; writeFileSync(a.at(-1), 'RIFF'); vivos.add(4242); return 4242; };
    const vivo = (pid) => vivos.has(pid);
    const matar = (pid, sinal) => { sinais.push(sinal); vivos.delete(pid); };
    const g = await iniciarGravacao({ config: cfg, pasta, iniciar, vivo, agora: () => new Date('2026-12-02T10:00:00Z') });
    assert.deepEqual(g, { gravando: true, inicio: '2026-12-02T10:00:00.000Z', limite: SEGUNDOS_MICROFONE });
    assert.deepEqual(argv.slice(0, 10), ['arecord', '-q', '-f', 'S16_LE', '-r', '16000', '-c', '1', '-d', String(SEGUNDOS_MICROFONE)]);
    assert.equal(statSync(pasta).mode & 0o777, 0o700);
    await assert.rejects(() => iniciarGravacao({ config: cfg, pasta, iniciar, vivo }), /já está ligado/);
    const rodar = (cmd) => (cmd[0] === 'whisper-cli' ? { status: 0, stdout: ' Cliente ligou, traz o PPP na sexta.\n', stderr: '' } : { status: 1 });
    const r = pararGravacao({ config: cfg, pasta, rodar, vivo, matar, esperar: () => {}, agora: () => new Date('2026-12-02T10:00:12Z') });
    assert.deepEqual(r, { texto: 'Cliente ligou, traz o PPP na sexta.', segundos: 12, modelo: import.meta.filename.split('/').pop() });
    assert.deepEqual(sinais, ['SIGINT']);
    assert.throws(() => statSync(pasta), /ENOENT/, 'o áudio e a sessão não podem ficar');
    assert.throws(() => pararGravacao({ config: cfg, pasta }), /não está ligado/);
    // cancelar: encerra e apaga sem transcrever
    await iniciarGravacao({ config: cfg, pasta, iniciar, vivo });
    assert.deepEqual(cancelarGravacao({ pasta, vivo, matar, esperar: () => {} }), { cancelado: true });
    assert.throws(() => statSync(pasta), /ENOENT/);
    assert.deepEqual(cancelarGravacao({ pasta }), { cancelado: false });
    // arecord que não sai com SIGINT leva SIGKILL; sem arecord, mensagem clara
    await iniciarGravacao({ config: cfg, pasta, iniciar, vivo });
    const teimoso = [];
    cancelarGravacao({ pasta, vivo: () => !teimoso.includes('SIGKILL'), matar: (_, s) => teimoso.push(s), esperar: () => {} });
    assert.deepEqual(teimoso, ['SIGINT', 'SIGKILL']);
    await assert.rejects(() => iniciarGravacao({ config: cfg, pasta, iniciar: async () => { throw Object.assign(new Error('x'), { code: 'ENOENT' }); } }), /arecord não encontrado/);
    assert.throws(() => statSync(pasta), /ENOENT/);
  } finally { rmSync(base, { recursive: true, force: true }); }
});
