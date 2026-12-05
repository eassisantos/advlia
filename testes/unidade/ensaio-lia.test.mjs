// Ensaio da Lia antes de abrir para clientes (backlog 174 e 186): anexos fictícios (foto de RG lida pelo OCR, CNH,
// comprovante, foto escura), cenários por tipo de cliente e a IA no papel do cliente (personas). Sem rede: o modelo de
// teste valida o avaliador e o laço; a qualidade de verdade se mede na conta claude (node avaliar.mjs --cliente-ia).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analisarDocumento } from '../../ferramentas/lib/atendimento/documentos.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const AVAL = join(RAIZ, 'whatsapp', 'servico', 'avaliacao');
const temOcr = spawnSync('tesseract', ['--version']).status === 0 && spawnSync('pdftotext', ['-v']).status === 0;

test('anexos fictícios: reconhecidos pelo texto, a foto pelo OCR; a escura fica ilegível', { skip: !temOcr && 'sem tesseract/pdftotext' }, () => {
  const tipo = (a, m) => analisarDocumento(join(RAIZ, 'testes', 'fixtures', a), m);
  const rg = tipo('rg-ficticio.png', 'image/png');
  assert.equal(rg.tipo, 'rg');
  assert.match(rg.linhas[0], /parece RG/, 'diz o tipo reconhecido (antes dizia "sem tipo reconhecido")');
  assert.equal(tipo('cnh-ficticia.pdf', 'application/pdf').tipo, 'cnh');
  assert.equal(tipo('comprovante-ficticio.pdf', 'application/pdf').tipo, 'comprovante_residencia');
  assert.equal(tipo('foto-escura.png', 'image/png').tipo, 'ilegivel');
  for (const a of ['rg-ficticio.png', 'cnh-ficticia.pdf', 'comprovante-ficticio.pdf']) {
    const t = analisarDocumento(join(RAIZ, 'testes', 'fixtures', a), a.endsWith('.png') ? 'image/png' : 'application/pdf').texto;
    assert.match(t, /FICTICIO/i, `${a} marcado como fictício`);
  }
});

test('cenários e personas: ids únicos, anexos que existem, expectativas conhecidas', () => {
  const cen = JSON.parse(readFileSync(join(AVAL, 'cenarios.json'), 'utf8'));
  const per = JSON.parse(readFileSync(join(AVAL, 'personas.json'), 'utf8'));
  const ids = [...cen.map((c) => c.id), ...per.map((p) => p.id)];
  assert.equal(new Set(ids).size, ids.length);
  const chaves = new Set(['handoff', 'evento', 'nao_evento', 'documentos', 'prazo', 'contem', 'nao_contem', 'estado', 'agora']);
  for (const x of [...cen, ...per]) for (const k of Object.keys(x.espera)) assert.ok(chaves.has(k), `${x.id}: expectativa desconhecida ${k}`);
  for (const c of cen) for (const p of c.conversa) if (p.arquivo) assert.ok(readFileSync(join(RAIZ, 'testes', 'fixtures', p.arquivo)).length, p.arquivo);
  for (const p of per) {
    for (const [, [arq]] of Object.entries(p.anexos || {})) assert.ok(readFileSync(join(RAIZ, 'testes', 'fixtures', arq)).length, arq);
    assert.ok(p.perfil.includes('fictíci'), `${p.id}: o perfil diz que é fictício`);
    assert.ok(p.roteiro_falso?.length, `${p.id}: roteiro para validar sem rede`);
  }
  const tipos = new Set(cen.filter((c) => c.categoria === 'persona').map((c) => c.id));
  for (const id of ['pe-qualificado', 'pe-manda-tudo', 'pe-foto-escura', 'pe-desqualificado', 'pe-objecao-golpe', 'pe-outra-area', 'pe-ja-cliente']) assert.ok(tipos.has(id), id);
});

test('avaliador sem rede: os cenários do modelo de teste e as personas (a IA no papel do cliente) passam', { skip: !temOcr && 'sem tesseract/pdftotext', timeout: 300_000 }, () => {
  const rodar = (...a) => spawnSync(process.execPath, [join(AVAL, 'avaliar.mjs'), '--modelo-falso', ...a], { cwd: AVAL, encoding: 'utf8' });
  const c = rodar();
  assert.equal(c.status, 0, c.stdout.slice(-1500));
  assert.match(c.stdout, /persona \d+\/\d+/);
  const p = rodar('--cliente-ia');
  assert.equal(p.status, 0, p.stdout.slice(-1500));
  assert.match(p.stdout, /cliente_ia 7\/7/);
});
