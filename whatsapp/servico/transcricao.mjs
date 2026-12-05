// Transcrição de áudio no próprio servidor (o áudio não sai da máquina). Padrão: ffmpeg (ogg/opus do WhatsApp → wav
// 16 kHz mono) + whisper.cpp (`whisper-cli`) em português. Troque por outro programa com ADV_TRANSCRICAO, um modelo de
// comando com {entrada} e {wav}, que escreve o texto na saída padrão. O arquivo de áudio é apagado depois.
import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const aspas = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/** Comando padrão: precisa de WHISPER_MODELO (ex.: ggml-small.bin; o base serve para testar). */
export function comandoPadrao(modelo = process.env.WHISPER_MODELO, programa = process.env.WHISPER_CLI || 'whisper-cli') {
  if (!modelo) return null;
  return `ffmpeg -loglevel error -y -i {entrada} -ar 16000 -ac 1 {wav} && ${programa} -m ${aspas(modelo)} -l pt -nt -np -f {wav}`;
}

/** Cria a função transcrever(midia) para o atendente, ou null se não houver programa configurado. */
export function criarTranscritor({ baixar, modelo = process.env.ADV_TRANSCRICAO || comandoPadrao(), tempoMs = 120_000 } = {}) {
  if (!modelo) return null;
  return async (midia) => {
    const dir = mkdtempSync(join(tmpdir(), 'adv-audio-'));
    try {
      const entrada = join(dir, 'audio');
      writeFileSync(entrada, await baixar(midia));
      const cmd = modelo.replaceAll('{entrada}', aspas(entrada)).replaceAll('{wav}', aspas(join(dir, 'audio.wav')));
      const texto = await new Promise((ok, falha) => execFile('sh', ['-c', cmd], { timeout: tempoMs, maxBuffer: 4_000_000 }, (err, out, errOut) => (err ? falha(new Error((errOut || err.message).slice(0, 200))) : ok(out))));
      return texto.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}
