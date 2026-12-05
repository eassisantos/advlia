// Aba Arquivos do caso (0.82.0): o painel lê o que a equipe escreveu em adv/, só pela lista fechada do adv, nunca
// documentos/, caso.json, link simbólico ou "..". Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, symlinkSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarCaso, alterarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { listarArquivosDoCaso, lerArquivoDoCaso, PASTAS_LEGIVEIS, ORIGEM_EXTRA, LIMITE_LEITURA } from '../../ferramentas/lib/escritorio/arquivos-do-caso.mjs';
import { sha256 } from '../../ferramentas/lib/nucleo/hash.mjs';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';

const TMP = mkdtempSync(join(tmpdir(), 'adv-arquivos-'));
test.after(() => rmSync(TMP, { recursive: true, force: true }));

function casoDeTeste() {
  const pasta = join(TMP, `caso-${Math.random().toString(36).slice(2, 8)}`);
  criarCaso(pasta, { apelido: 'Arquivos (fictício)' });
  mkdirSync(join(pasta, 'adv', 'pecas'), { recursive: true });
  writeFileSync(join(pasta, 'adv', 'estrategia.md'), '# Estratégia (fictício)\n');
  writeFileSync(join(pasta, 'adv', 'calculo.json'), JSON.stringify({ regras: [{ regra: 'pontos', rmi: 3000 }] }));
  writeFileSync(join(pasta, 'adv', 'cnis.txt'), 'CNIS fictício');
  writeFileSync(join(pasta, 'adv', 'pecas', 'requerimento-2026-12-01.md'), 'peça fictícia');
  writeFileSync(join(pasta, 'adv', 'anotacao.docx'), 'fora da lista');
  writeFileSync(join(pasta, 'documentos', 'rg.md'), 'documento do cliente (fictício)');
  return pasta;
}

test('lista: só .md/.json/.txt de adv/, adv/pecas/ e adv/contratos/, por frente', () => {
  const pasta = casoDeTeste();
  const grupos = listarArquivosDoCaso(pasta);
  const todos = grupos.flatMap((g) => g.arquivos.map((a) => a.arquivo));
  assert.ok(todos.includes('adv/estrategia.md'));
  assert.ok(todos.includes('adv/pecas/requerimento-2026-12-01.md'));
  assert.ok(!todos.includes('adv/anotacao.docx'), 'extensão fora da lista');
  assert.ok(!todos.some((a) => a.startsWith('documentos/')), 'nunca os documentos do cliente');
  assert.ok(!todos.includes('caso.json'));
  const grupo = (a) => grupos.find((g) => g.arquivos.some((x) => x.arquivo === a)).grupo;
  assert.equal(grupo('adv/estrategia.md'), 'Decisão');
  assert.equal(grupo('adv/calculo.json'), 'Números');
  assert.equal(grupo('adv/cnis.txt'), 'Prova', 'ORIGEM_EXTRA');
  assert.equal(grupo('adv/decisoes.md'), 'Registro');
});

test('ler: recusa documentos/, caso.json, "..", link simbólico e nome fora do padrão', () => {
  const pasta = casoDeTeste();
  for (const ruim of ['documentos/rg.md', 'caso.json', 'adv/../caso.json', 'adv/../documentos/rg.md', '/etc/passwd', 'adv/anotacao.docx', 'adv/.escondido.md', '']) {
    assert.throws(() => lerArquivoDoCaso(pasta, ruim), /fora do que o painel lê/, ruim);
  }
  symlinkSync(join(pasta, 'caso.json'), join(pasta, 'adv', 'atalho.json'));
  assert.throws(() => lerArquivoDoCaso(pasta, 'adv/atalho.json'), /fora do que o painel lê/);
  assert.ok(!listarArquivosDoCaso(pasta).flatMap((g) => g.arquivos).some((a) => a.arquivo === 'adv/atalho.json'));
  // Pasta adv/pecas trocada por link para documentos/: nada passa.
  rmSync(join(pasta, 'adv', 'pecas'), { recursive: true });
  symlinkSync(join(pasta, 'documentos'), join(pasta, 'adv', 'pecas'));
  assert.throws(() => lerArquivoDoCaso(pasta, 'adv/pecas/rg.md'), /fora do que o painel lê/);
});

test('ler: JSON vem interpretado, arquivo grande vem cortado, aprovação pelo hash', () => {
  const pasta = casoDeTeste();
  const j = lerArquivoDoCaso(pasta, 'adv/calculo.json');
  assert.equal(j.dados.regras[0].rmi, 3000);
  writeFileSync(join(pasta, 'adv', 'pesquisa.md'), 'x'.repeat(LIMITE_LEITURA + 10));
  const g = lerArquivoDoCaso(pasta, 'adv/pesquisa.md');
  assert.equal(g.cortado, true);
  assert.equal(g.texto.length, LIMITE_LEITURA);
  const texto = readFileSync(join(pasta, 'adv', 'estrategia.md'));
  alterarCaso(pasta, (k) => { k.aprovacoes = [{ portao: 2, por: 'Advogada (fictício)', em: '2026-12-02T10:00:00Z', arquivos: [{ nome: 'adv/estrategia.md', sha256: sha256(texto) }] }]; });
  assert.equal(lerArquivoDoCaso(pasta, 'adv/estrategia.md').aprovado.tipo, 'portão 2');
  writeFileSync(join(pasta, 'adv', 'estrategia.md'), '# Mudou depois (fictício)\n');
  assert.equal(lerArquivoDoCaso(pasta, 'adv/estrategia.md').aprovado, null, 'mudou depois da aprovação');
});

test('referencias/caso.md descreve as pastas e cada arquivo de ORIGEM_EXTRA', () => {
  const ref = readFileSync(new URL('../../referencias/caso.md', import.meta.url), 'utf8');
  const secao = ref.slice(ref.indexOf('## Arquivos do caso'), ref.indexOf('## Etapas'));
  for (const p of PASTAS_LEGIVEIS) assert.ok(secao.includes(`\`${p}/\``), p);
  for (const a of Object.keys(ORIGEM_EXTRA)) assert.ok(secao.includes(`\`${a.replace(/^adv\//, '')}\``), a);
});

test('painel: /api/caso traz a lista e /api/caso/arquivo lê só a lista fechada', async () => {
  const esc = montarDemonstracao(join(TMP, 'escritorio'));
  process.env.HOME = join(TMP, 'home');
  await gravarUsuario(esc, { login: 'recepcao', nome: 'Atendente (fictício)', papel: 'equipe', senha: 'senha-de-teste-123' });
  const servidor = criarServidor({ escritorio: esc, log: () => {} });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario: 'recepcao', senha: 'senha-de-teste-123' }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
    const Cookie = r.headers.get('set-cookie').split(';')[0];
    const ler = async (c) => { const x = await fetch(`${base}${c}`, { headers: { Cookie } }); return { status: x.status, corpo: await x.json() }; };
    const caso = await ler('/api/caso?id=2026-001-joana');
    assert.equal(caso.status, 200);
    assert.ok(caso.corpo.arquivos.flatMap((g) => g.arquivos).some((a) => a.arquivo === 'adv/decisoes.md'));
    const ok = await ler('/api/caso/arquivo?caso=2026-001-joana&arquivo=adv/decisoes.md');
    assert.equal(ok.status, 200);
    assert.match(ok.corpo.texto, /Decisões/);
    assert.match(ok.corpo.sha256, /^[0-9a-f]{64}$/);
    for (const ruim of ['documentos/LEIA-ME.md', 'adv/../caso.json', 'caso.json']) {
      assert.equal((await ler(`/api/caso/arquivo?caso=2026-001-joana&arquivo=${encodeURIComponent(ruim)}`)).status, 400, ruim);
    }
    assert.equal((await ler('/api/caso/arquivo?caso=../x&arquivo=adv/decisoes.md')).status, 400);
  } finally { servidor.close(); }
});
