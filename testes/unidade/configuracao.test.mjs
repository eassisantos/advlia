// Configuração sugerida (adv configuracao e o aviso no chat): ordem essencial → recomendado → opcional, o comando de
// cada item, chaves só "preenchida ou não" (nunca o valor) e o texto do chat vazio quando nada essencial ou recomendado
// falta. E o gancho reconhece a pasta do escritório aberta por link. Máquina simulada, pastas temporárias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { sugestaoDeConfiguracao, sugestaoEmTexto, NIVEIS } from '../../ferramentas/lib/escritorio/configuracao.mjs';
import { noEscritorio } from '../../ferramentas/ganchos/inicio-do-dia.mjs';

const tudoInstalado = (argv) => ({ ausente: false, ok: true, saida: argv[0] === 'tesseract' ? 'por\n' : argv[0] === 'systemctl' ? 'active\nactive\nactive\nactive\nactive\ninactive\n' : '' });

test('configuração: instalação vazia → o essencial primeiro, com o comando de cada item', () => {
  const home = mkdtempSync(join(tmpdir(), 'adv-cfg-'));
  try {
    const r = sugestaoDeConfiguracao({ config: {}, home, indices: {}, rodar: tudoInstalado, existe: () => false });
    assert.deepEqual([...new Set(r.map((i) => i.nivel))], NIVEIS);
    const falta = r.filter((i) => !i.ok).map((i) => i.id);
    assert.deepEqual(falta.slice(0, 4), ['escritorio', 'oab', 'advogado', 'indices']);
    assert.ok(falta.includes('busca_casos') && falta.includes('backup'));
    assert.equal(r.find((i) => i.id === 'oab').como, 'adv config --oab 123456/UF');
    const txt = sugestaoEmTexto(r);
    assert.match(txt, /^Configuração do ADV: falta\(m\) \d+ item\(ns\) essencial ou recomendado:/);
    assert.ok(!/opcional/.test(txt), 'o texto do chat só traz essencial e recomendado');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('configuração: tudo pronto → sem texto no chat; das chaves só "preenchida", nunca o valor', () => {
  const home = mkdtempSync(join(tmpdir(), 'adv-cfg-'));
  try {
    const esc = join(home, 'esc');
    mkdirSync(join(esc, 'casos'), { recursive: true });
    mkdirSync(join(home, 'segredos'));
    writeFileSync(join(home, 'segredos', 'adv.env'), 'WHATSAPP_TOKEN=valor-secreto-ficticio\nGOOGLE_CLIENT_ID=outro-segredo\n');
    const bk = join(home, 'bk');
    mkdirSync(bk);
    writeFileSync(join(bk, `adv-backup-${new Date().toLocaleDateString('sv')}.tar.gz`), '');
    const mod = join(home, '.local', 'share', 'whisper.cpp', 'models');
    mkdirSync(mod, { recursive: true });
    writeFileSync(join(mod, 'ggml-base.bin'), '');
    const config = { escritorio: esc, oabs: [{ numero: '123456', uf: 'SP' }], advogado: 'Advogada (fictícia)', backup: bk, buscaCasos: [home] };
    const r = sugestaoDeConfiguracao({ config, home, indices: { inpc: '2026-10', selic: '2026-11' }, rodar: tudoInstalado });
    assert.deepEqual(r.filter((i) => !i.ok && i.nivel !== 'opcional').map((i) => i.id), []);
    assert.equal(sugestaoEmTexto(r), '');
    assert.match(r.find((i) => i.id === 'whatsapp').nota, /^faltam WHATSAPP_PHONE_NUMBER_ID/);
    assert.ok(!JSON.stringify(r).includes('valor-secreto-ficticio') && !JSON.stringify(r).includes('outro-segredo'), 'nunca o valor da chave');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('gancho: a pasta do escritório aberta por link conta como escritório', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-link-'));
  try {
    const esc = join(raiz, 'real', 'escritorio');
    mkdirSync(join(esc, 'casos'), { recursive: true });
    symlinkSync(join(raiz, 'real'), join(raiz, 'atalho'));
    assert.equal(noEscritorio(join(raiz, 'atalho', 'escritorio', 'casos'), esc, '/nao/e/o/plugin'), true);
    assert.equal(noEscritorio(join(raiz, 'outra'), esc, '/nao/e/o/plugin'), false);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
