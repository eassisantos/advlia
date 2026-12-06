// Papel timbrado do escritório (pedido do dono, 06/12/2026; lib/escritorio/timbrado.mjs, `adv peca timbrado`): só PNG
// ou JPG pelo conteúdo, até 5 MB, margens dentro do limite, a imagem anterior guardada e tudo no histórico.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { lerTimbrado, definirTimbrado, margensDoTimbrado, removerTimbrado, imagemDoTimbrado, tipoDaImagem, MARGENS_PADRAO } from '../../ferramentas/lib/escritorio/timbrado.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
function png(w, h) {
  const bloco = (t, d) => { const tb = Buffer.from(t); const n = Buffer.alloc(4); n.writeUInt32BE(d.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([tb, d]))); return Buffer.concat([n, tb, d, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const linhas = Buffer.alloc((w * 3 + 1) * h, 0xff); for (let y = 0; y < h; y++) linhas[y * (w * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]);
}

test('timbrado: definir, margens, trocar e tirar, sem perder a imagem anterior', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-timbrado-'));
  try {
    assert.equal(lerTimbrado(esc).ativo, false);
    assert.deepEqual(lerTimbrado(esc).margens, { ...MARGENS_PADRAO });
    const a4 = join(esc, 'a4.png'); writeFileSync(a4, png(210, 297));
    const r = definirTimbrado(esc, a4, { por: 'Ana (fictício)', nome: 'timbrado.png' });
    assert.equal(r.ativo, true); assert.equal(r.mime, 'image/png'); assert.equal(r.largura, 210); assert.equal(r.altura, 297); assert.equal(r.aviso, '');
    assert.ok(existsSync(imagemDoTimbrado(esc).caminho));
    assert.deepEqual(margensDoTimbrado(esc, { topo: 45 }, { por: 'Ana (fictício)' }).margens, { ...MARGENS_PADRAO, topo: 45 });
    assert.throws(() => margensDoTimbrado(esc, { base: 2 }, { por: 'x' }), /fora do limite/);
    assert.throws(() => margensDoTimbrado(esc, { topo: 45 }, {}), /--por/);
    // Troca: a anterior vai para .versoes; as margens ficam; proporção que não é A4 avisa.
    const qua = join(esc, 'q.png'); writeFileSync(qua, png(100, 100));
    const t = definirTimbrado(esc, qua, { por: 'Ana (fictício)' });
    assert.match(t.aviso, /proporção/); assert.equal(t.margens.topo, 45); assert.ok(existsSync(t.anterior));
    const fora = removerTimbrado(esc, { por: 'Ana (fictício)' });
    assert.equal(fora.ativo, false); assert.ok(existsSync(fora.anterior)); assert.equal(fora.margens.topo, 45);
    assert.equal(readdirSync(join(esc, 'modelos', '.versoes', 'timbrado')).length, 2);
    assert.throws(() => imagemDoTimbrado(esc), /não tem papel timbrado/);
    const hist = readFileSync(join(esc, 'historico.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.ok(hist.length >= 4 && hist.every((h) => h.alvo === 'papel timbrado'));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('timbrado: só PNG ou JPG pelo conteúdo (a extensão não basta), até 5 MB', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-timbrado-'));
  try {
    assert.equal(tipoDaImagem(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0])).ext, 'jpg');
    const falso = join(esc, 'falso.png'); writeFileSync(falso, '%PDF-1.7 não é imagem');
    assert.throws(() => definirTimbrado(esc, falso, { por: 'x' }), /PNG ou JPG/);
    const grande = join(esc, 'g.png'); writeFileSync(grande, Buffer.concat([png(2, 2), Buffer.alloc(5 * 1024 * 1024)]));
    assert.throws(() => definirTimbrado(esc, grande, { por: 'x' }), /até 5 MB/);
    assert.equal(lerTimbrado(esc).ativo, false);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('adv peca timbrado: lê, define e devolve o caminho da imagem em JSON', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-timbrado-'));
  try {
    const a4 = join(esc, 'a4.png'); writeFileSync(a4, png(210, 297));
    const adv = (...a) => spawnSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'peca', 'timbrado', ...a, '--escritorio', esc, '--json'], { encoding: 'utf8' });
    assert.equal(JSON.parse(adv().stdout).ativo, false);
    assert.equal(JSON.parse(adv('--definir', a4, '--por', 'Ana (fictício)').stdout).ativo, true);
    assert.equal(JSON.parse(adv('--margens', 'topo=50,base=35', '--por', 'Ana (fictício)').stdout).margens.base, 35);
    assert.match(JSON.parse(adv('--imagem').stdout).caminho, /modelos[\\/]\.timbrado[\\/]timbrado\.png$/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('timbrado: posição (fundo, cabeçalho, rodapé) e tamanho ficam na troca e no tirar', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-timbrado-'));
  try {
    assert.equal(lerTimbrado(esc).posicao, 'fundo');
    const logo = join(esc, 'logo.png'); writeFileSync(logo, png(400, 120));
    margensDoTimbrado(esc, { topo: 35 }, { por: 'Ana (fictício)', posicao: 'cabecalho', tamanho: 'p' });
    // Logo no cabeçalho não tem proporção de A4, e não precisa: sem aviso.
    const r = definirTimbrado(esc, logo, { por: 'Ana (fictício)' });
    assert.equal(r.posicao, 'cabecalho'); assert.equal(r.tamanho, 'p'); assert.equal(r.aviso, ''); assert.equal(r.margens.topo, 35);
    assert.throws(() => margensDoTimbrado(esc, {}, { por: 'x', posicao: 'lateral' }), /Posição/);
    assert.throws(() => margensDoTimbrado(esc, {}, { por: 'x', tamanho: 'xg' }), /Tamanho/);
    assert.equal(removerTimbrado(esc, { por: 'Ana (fictício)' }).posicao, 'cabecalho');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
