// adv config --equipe: cadastro único dos nomes da equipe (o painel web oferece esses nomes em "Responsável" e na entrada).
// Roda o comando de verdade com um arquivo de configuração temporário (ADV_CONFIG).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ADV = fileURLToPath(new URL('../../ferramentas/adv.mjs', import.meta.url));
const rodar = (cfg, ...args) => spawnSync(process.execPath, [ADV, 'config', ...args, '--json'], { encoding: 'utf8', env: { ...process.env, ADV_CONFIG: cfg } });

test('config --equipe: grava nomes sem repetir, limpa com "nenhuma" e recusa nome inválido', () => {
  const dir = mkdtempSync(join(tmpdir(), 'adv-eq-'));
  const cfg = join(dir, 'config.json');
  try {
    const a = rodar(cfg, '--equipe', 'Dra. Ana, Pedro (analista),  Dra. Ana ');
    assert.equal(a.status, 0, a.stderr);
    assert.deepEqual(JSON.parse(rodar(cfg).stdout).equipe, ['Dra. Ana', 'Pedro (analista)']);
    assert.notEqual(rodar(cfg, '--equipe', '-x').status, 0, 'nome começando com "-" é recusado');
    assert.notEqual(rodar(cfg, '--equipe', 'x'.repeat(81)).status, 0, 'nome com mais de 80 letras é recusado');
    assert.equal(rodar(cfg, '--equipe', 'nenhuma').status, 0);
    assert.deepEqual(JSON.parse(rodar(cfg).stdout).equipe, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
