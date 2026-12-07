// Pacote (07/12/2026): o .env do compose entrou no zip da 0.145.0 e da 0.146.0. O script de pacote exclui os mesmos
// segredos do .dockerignore e confere o zip depois de gerar; este teste garante que as duas defesas continuam lá.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PACOTE = readFileSync(join(RAIZ, 'ferramentas', 'manutencao', 'pacote.mjs'), 'utf8');
const DOCKERIGNORE = readFileSync(join(RAIZ, '.dockerignore'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

test('o pacote exclui os segredos que o .dockerignore exclui', () => {
  for (const p of ['.env', '.env.*', '*.key', '*.pem', '*.p12', '*.pfx', 'chaves']) {
    assert.ok(DOCKERIGNORE.includes(p), `.dockerignore sem ${p}`);
    assert.ok(PACOTE.includes(`'${p}'`), `pacote.mjs não exclui ${p}`);
  }
});

test('o pacote confere o zip gerado e recusa arquivo de segredo', () => {
  assert.match(PACOTE, /Pacote recusado: arquivo de segredo/);
  const re = PACOTE.match(/const proibidos = nomes\.filter\(\(n\) => (\/.*\/)\.test\(n\)\)/)?.[1];
  assert.ok(re, 'regra da conferência não encontrada');
  const proibido = new Function(`return ${re}`)();
  for (const n of ['.env', '.env.local', 'whatsapp/servico/.env', 'certs/x.pem', 'chaves', 'dados/escritorio/caso.json', '.painel-web/sessoes.json']) assert.ok(proibido.test(n), n);
  for (const n of ['.env.example', 'painel-web/servidor.mjs', 'referencias/apis.md', 'docker/entrypoint.sh']) assert.ok(!proibido.test(n), n);
});

test('o pacote instala como plugin do Claude Code: manifesto, marketplace, ganchos e MCP em sintonia', () => {
  const json = (rel) => JSON.parse(readFileSync(join(RAIZ, rel), 'utf8'));
  const versao = json('package.json').version;
  // 07/12/2026: o adv-docker nasceu sem a .claude-plugin/ e o pacote não instalava (retorno da conta claude).
  assert.equal(json('.claude-plugin/plugin.json').version, versao, '.claude-plugin/plugin.json fora da versão');
  assert.equal(json('plugin.json').version, versao, 'plugin.json (Antigravity) fora da versão');
  const mk = json('.claude-plugin/marketplace.json');
  assert.equal(mk.name, 'adv-local');
  assert.deepEqual(mk.plugins.map((p) => [p.name, p.source]), [['adv', './']]);
  const ganchos = json('hooks/hooks.json');
  assert.deepEqual(ganchos.modules, ['../modulo/register.tsx']);
  for (const g of ganchos.hooks.SessionStart.flatMap((x) => x.hooks)) assert.match(g.command, /\$\{CLAUDE_PLUGIN_ROOT\}\/ferramentas\/ganchos\//);
  assert.match(json('.mcp.json').mcpServers['adv-dados'].args[0], /^\$\{CLAUDE_PLUGIN_ROOT\}\/servidor\/index\.mjs$/);
  for (const p of ["'.claude-plugin/*'", "'hooks/*'", "'.mcp.json'", "'.claude-plugin'"]) assert.ok(!new RegExp(`(excluir|push)\\([^)]*${p.replace(/[.*]/g, '\\$&')}`).test(PACOTE) && !PACOTE.match(/const excluir = \[[^\]]*/)[0].includes(p), `pacote.mjs exclui ${p}`);
});
