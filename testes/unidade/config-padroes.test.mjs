// Padrões: organizar ao ligar só vale com "sim" explícito; o /adv com o executor vem ligado (0.108.0) e "nao" tira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const ler = (conteudo) => {
  const d = mkdtempSync(join(tmpdir(), 'adv-cfg-'));
  try {
    const arq = join(d, 'config.json'); if (conteudo) writeFileSync(arq, JSON.stringify(conteudo));
    const env = { PATH: process.env.PATH, HOME: d, ADV_CONFIG: arq };
    return JSON.parse(execFileSync(process.execPath, ['-e', "import('./ferramentas/lib/fontes/apis.mjs').then((m)=>{const c=m.carregarConfig();console.log(JSON.stringify({o:c.organizarAoLigar,x:c.painelExecutor}))})"], { cwd: new URL('../..', import.meta.url).pathname, env, encoding: 'utf8' }));
  } finally { rmSync(d, { recursive: true, force: true }); }
};

test('config: sem a chave, organizar ao ligar fica desligado e o executor do /adv, ligado', () => {
  assert.deepEqual(ler(null), { o: false, x: true });
  assert.deepEqual(ler({}), { o: false, x: true });
});
test('config: com sim explícito, organizar liga; com nao, o executor sai', () => {
  assert.deepEqual(ler({ organizar_ao_ligar: true }), { o: true, x: true });
  assert.deepEqual(ler({ painel_executor: false }), { o: false, x: false });
  assert.deepEqual(ler({ painel_executor: true }), { o: false, x: true });
});
