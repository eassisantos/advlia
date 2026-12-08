// Fontes únicas: o que está no código precisa estar igual na documentação e nos modelos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { ETAPAS, BENEFICIOS } from '../../ferramentas/lib/escritorio/caso.mjs';
import { TETO, SALARIO_MINIMO } from '../../ferramentas/lib/nucleo/tabelas.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');

test('etapas do código = referência caso', () => {
  assert.ok(ler('referencias/caso.md').includes(ETAPAS.join(' → ')));
  assert.ok(BENEFICIOS.includes(JSON.parse(ler('modelos/caso/caso.json')).beneficio_alvo));
});

test('teto e mínimo atuais citados na referência de RMI', () => {
  const ref = ler('referencias/calculo-da-rmi.md');
  const [, teto] = TETO.at(-1);
  const [, minimo] = SALARIO_MINIMO.at(-1);
  const br = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  assert.ok(ref.includes(br(teto)), `falta ${br(teto)} na referência`);
  assert.ok(ref.includes(br(minimo)), `falta ${br(minimo)} na referência`);
});

test('porta: cada método da tabela tem arquivo e atalho; cada agente citado existe', () => {
  const porta = ler('skills/adv/SKILL.md');
  const metodos = [...porta.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]);
  assert.ok(metodos.length >= 10);
  for (const m of metodos) {
    assert.ok(existsSync(join(RAIZ, 'metodos', `${m}.md`)), `metodos/${m}.md`);
    assert.ok(existsSync(join(RAIZ, 'skills', m, 'SKILL.md')), `skills/${m}`);
  }
  const agentes = readdirSync(join(RAIZ, 'agents')).map((f) => f.replace('.md', ''));
  for (const a of [...porta.matchAll(/`adv:([a-z-]+)`/g)].map((m) => m[1])) assert.ok(agentes.includes(a), `agente ${a}`);
  for (const a of agentes) assert.ok(porta.includes(`adv:${a}`), `porta não cita adv:${a}`);
});

test('agentes: frontmatter com protocolo e referências existentes', () => {
  for (const f of readdirSync(join(RAIZ, 'agents'))) {
    const t = ler(`agents/${f}`);
    assert.match(t, /^---\nname: [a-z-]+\ndescription: /, f);
    assert.ok(t.includes('protocolo-adv'), `${f} sem protocolo`);
    for (const m of t.matchAll(/referencias\/([a-z-]+)\.md/g)) assert.ok(existsSync(join(RAIZ, 'referencias', `${m[1]}.md`)), `${f}: ${m[1]}.md`);
    for (const m of t.matchAll(/`([a-z-]+\.md)`/g)) if (!m[1].includes('-') || existsSync(join(RAIZ, 'referencias', m[1]))) continue;
  }
});

test('métodos e referências só citam referências que existem', () => {
  for (const dir of ['metodos', 'referencias', 'skills/adv']) {
    for (const f of readdirSync(join(RAIZ, dir)).filter((x) => x.endsWith('.md'))) {
      for (const m of ler(`${dir}/${f}`).matchAll(/referência `([a-z-]+)`/g)) assert.ok(existsSync(join(RAIZ, 'referencias', `${m[1]}.md`)), `${dir}/${f}: ${m[1]}`);
    }
  }
});

test('MCP: initialize e tools/list', () => {
  const entrada = ['{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}', '{"jsonrpc":"2.0","id":2,"method":"tools/list"}', '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"adv_numero_cnj","arguments":{"numero":"0000832-35.2018.4.01.3202"}}}'].join('\n') + '\n';
  const r = spawnSync(process.execPath, [join(RAIZ, 'servidor', 'index.mjs')], { input: entrada, encoding: 'utf8', timeout: 10000 });
  const linhas = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(linhas[0].result.serverInfo.name, 'adv-dados');
  assert.equal(linhas[1].result.tools.length, 13);
  assert.ok(linhas[2].result.content[0].text.includes('trf1'));
});

test('roteamento: agentes na tabela de referencias/roteamento.md, no formato do Claude Code', () => {
  const tabela = Object.fromEntries([...ler('referencias/roteamento.md').matchAll(/^\| ([a-z-]+) \| (opus|sonnet|haiku) \| (low|medium|high) \|/gm)].map((m) => [m[1], [m[2], m[3]]]));
  const agentes = readdirSync(join(RAIZ, 'agents')).map((f) => f.replace('.md', ''));
  assert.deepEqual(Object.keys(tabela).sort(), agentes.sort());
  // Auditoria de 07/12/2026: no formato do Antigravity o Claude Code subia o agente sem ferramenta e no modelo da conta.
  const conhecidas = ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash', 'WebSearch', 'WebFetch'];
  for (const a of agentes) {
    const t = ler(`agents/${a}.md`);
    assert.equal(/^model: (\w+)$/m.exec(t)?.[1], tabela[a][0], `${a}: model = tabela`);
    assert.equal(/^effort: (\w+)$/m.exec(t)?.[1], tabela[a][1], `${a}: effort = tabela`);
    const tools = /^tools: (.+)$/m.exec(t)?.[1].split(',').map((s) => s.trim()) || [];
    assert.ok(tools.includes('Read') && tools.includes('Bash'), `${a}: tools do Claude Code (Read, Bash…)`);
    for (const x of tools) assert.ok(conhecidas.includes(x), `${a}: ferramenta desconhecida no Claude Code: ${x}`);
    assert.doesNotMatch(t, /read_file|run_command|^subagent:|^mainAgent:/m, `${a}: sem o formato do Antigravity`);
  }
});

test('roteamento: o modelo da Lia (painel web) = linha "lia" de referencias/roteamento.md', () => {
  const linha = /^\| lia \| (opus|sonnet|haiku) \|/m.exec(ler('referencias/roteamento.md'));
  const codigo = /^export const MODELO_LIA = '(\w+)';/m.exec(ler('painel-web/servidor/lia.mjs'));
  assert.ok(linha, 'linha "lia" na tabela de referencias/roteamento.md');
  assert.ok(codigo, 'MODELO_LIA em painel-web/servidor/lia.mjs');
  assert.equal(codigo[1], linha[1]);
});

test('desempenho de contexto: descrições curtas, protocolo e atalhos enxutos, nenhuma referência órfã', () => {
  for (const f of readdirSync(join(RAIZ, 'agents'))) {
    const d = /^description: "?(.*?)"?$/m.exec(ler(`agents/${f}`))[1];
    assert.ok(d.length <= 200, `${f}: descrição com ${d.length} caracteres (máx. 200 — vai ao prompt de toda sessão)`);
  }
  const porta = /^description: (.*)$/m.exec(ler('skills/adv/SKILL.md'))[1];
  assert.ok(porta.length <= 300, `porta: ${porta.length} caracteres`);
  const palavras = (t) => t.split(/\s+/).filter(Boolean).length;
  assert.ok(palavras(ler('skills/protocolo-adv/SKILL.md')) <= 450, 'protocolo acima de 450 palavras (carregado em todo agente)');
  assert.ok(palavras(ler('skills/adv/SKILL.md')) <= 650, 'porta acima de 650 palavras (carregada a cada /adv)');
  for (const d of readdirSync(join(RAIZ, 'skills'))) {
    if (['adv', 'protocolo-adv'].includes(d)) continue;
    assert.ok(palavras(ler(`skills/${d}/SKILL.md`)) <= 120, `atalho ${d} longo demais`);
  }
  const indice = ler('referencias/LEIA-ME.md');
  for (const f of readdirSync(join(RAIZ, 'referencias')).filter((x) => x !== 'LEIA-ME.md')) {
    const linha = indice.split('\n').find((l) => l.startsWith(`| \`${f.replace('.md', '')}\` |`));
    assert.ok(linha, `referencias/LEIA-ME.md sem ${f}`);
    assert.ok(!linha.endsWith('| — |'), `referência órfã: ${f}`);
  }
});

test('toda seção citada com "adv referencia <nome> --secao" existe (e devolve só o trecho)', async () => {
  const { lerSecao } = await import('../../ferramentas/lib/nucleo/referencias.mjs');
  const arquivos = ['agents', 'metodos', 'skills'].flatMap((d) => readdirSync(join(RAIZ, d), { recursive: true }).filter((f) => String(f).endsWith('.md')).map((f) => `${d}/${f}`));
  let n = 0;
  for (const f of arquivos) {
    for (const m of ler(f).matchAll(/adv referencia ([a-z0-9-]+) --secao "([^"<]+)"/g)) {
      const s = lerSecao(m[1], m[2]);
      assert.ok(s.texto.length < ler(`referencias/${m[1]}.md`).length, `${f}: seção ${m[2]} é o arquivo todo`);
      n++;
    }
  }
  assert.ok(n >= 5, `só ${n} citações de seção`);
});
