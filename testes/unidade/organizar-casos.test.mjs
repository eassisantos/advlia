// ORGANIZAR CASOS: pasta de cliente vira caso, arquivo solto na raiz do caso vai para 00-recebidos, arquivo solto em
// casos/ vai para a-classificar/, pasta sem benefício fica para revisar, pasta vazia sai; --seco não mexe. Pastas temporárias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { nomeSeguro, organizarCasos, resumoDaOrganizacao } from '../../ferramentas/lib/escritorio/organizar-casos.mjs';
import { criarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';

test('organizar casos: arruma sem apagar e o seco só planeja', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-org-'));
  try {
    const casos = join(esc, 'casos');
    const joana = join(casos, '2026-001-joana');
    mkdirSync(joana, { recursive: true });
    criarCaso(joana, { beneficio: 'aposentadoria', apelido: 'Joana' });
    writeFileSync(join(joana, 'rg.jpg'), 'rg');
    writeFileSync(join(casos, 'solto.pdf'), 'x');
    mkdirSync(join(casos, 'Carlos Lima - BPC deficiência', 'laudos'), { recursive: true });
    writeFileSync(join(casos, 'Carlos Lima - BPC deficiência', 'laudos', 'laudo.pdf'), 'l');
    mkdirSync(join(casos, 'sem nome')); writeFileSync(join(casos, 'sem nome', 'a.pdf'), 'a');
    mkdirSync(join(casos, 'vazia'));

    const plano = organizarCasos(esc, { seco: true, hoje: '2026-12-01' });
    assert.equal(plano.movidos.length, 2);
    assert.ok(existsSync(join(casos, 'solto.pdf')), 'seco não move');

    const r = organizarCasos(esc, { hoje: '2026-12-01' });
    assert.ok(existsSync(join(joana, 'documentos', '00-recebidos', 'rg.jpg')));
    assert.ok(existsSync(join(esc, '00-entrada', 'solto.pdf')), 'arquivo solto em casos/ vai para a entrada');
    assert.ok(existsSync(join(joana, 'RESUMO.md')), 'RESUMO.md na raiz do caso');
    assert.equal(r.casos_criados.length, 1);
    const carlos = readdirSync(casos).find((n) => /carlos/.test(n) && n !== 'Carlos Lima - BPC deficiência');
    assert.ok(existsSync(join(casos, carlos, 'documentos', '00-recebidos', 'laudos_laudo.pdf')));
    assert.ok(!existsSync(join(casos, 'Carlos Lima - BPC deficiência')), 'pasta de origem vazia removida');
    assert.ok(!existsSync(join(casos, 'vazia')));
    assert.ok(existsSync(join(casos, 'sem nome', 'a.pdf')), 'sem benefício fica');
    assert.equal(r.a_revisar.length, 1);
    assert.ok(r.fora_do_padrao.includes('2026-001-joana') === false, '2026-001-joana segue o padrão');
    assert.ok(r.a_classificar.some((c) => c.caso === '2026-001-joana'));
    assert.ok(existsSync(r.relatorio));

    // 00-entrada: pasta de cliente vira caso; arquivo solto fica para revisar
    mkdirSync(join(esc, '00-entrada', 'Ana Souza - salário maternidade'), { recursive: true });
    writeFileSync(join(esc, '00-entrada', 'Ana Souza - salário maternidade', 'certidao.pdf'), 'c');
    const r2 = organizarCasos(esc, { hoje: '2026-12-01' });
    assert.ok(r2.casos_criados.some((c) => c.nome === 'Ana Souza' && c.beneficio === 'salario_maternidade'));
    assert.ok(!existsSync(join(esc, '00-entrada', 'Ana Souza - salário maternidade')));
    assert.ok(r2.a_revisar.some((a) => /solto\.pdf/.test(a.pasta)), 'arquivo solto na entrada fica para revisar');

    const de_novo = organizarCasos(esc, { hoje: '2026-12-01' });
    assert.equal(de_novo.movidos.length + de_novo.casos_criados.length, 0, 'idempotente');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('exigências: o que falta para avançar de etapa (só lê, respeita opcionais e puladas)', async () => {
  const { exigenciasParaEtapa } = await import('../../ferramentas/lib/escritorio/caso.mjs');
  const esc = mkdtempSync(join(tmpdir(), 'adv-exig-'));
  try {
    const p = join(esc, 'casos', '2026-001-ana-bpc'); mkdirSync(p, { recursive: true });
    criarCaso(p, { beneficio: 'bpc_loas', apelido: 'Ana' });
    const antes = exigenciasParaEtapa(p, 'triagem');
    assert.deepEqual(antes.faltam.map((f) => f.arquivo), ['adv/contato.md'], 'avançar de contato exige adv/contato.md');
    mkdirSync(join(p, 'adv'), { recursive: true }); writeFileSync(join(p, 'adv', 'contato.md'), 'x');
    assert.equal(exigenciasParaEtapa(p, 'triagem').faltam.length, 0, 'com o arquivo, nada falta');
    assert.equal(exigenciasParaEtapa(p, 'contato').faltam.length, 0, 'ficar na mesma etapa não exige nada');
    assert.throws(() => exigenciasParaEtapa(p, 'inexistente'), /desconhecida/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('organizar casos: falha em um caso vira erro, não interrompe os outros e o relatório é gravado', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-org-'));
  try {
    const casos = join(esc, 'casos');
    const ruim = join(casos, '2026-001-ruim'); const bom = join(casos, '2026-002-bom');
    for (const [d, ap] of [[ruim, 'Ruim'], [bom, 'Bom']]) { mkdirSync(d, { recursive: true }); criarCaso(d, { beneficio: 'aposentadoria', apelido: ap }); writeFileSync(join(d, 'rg.jpg'), 'rg'); }
    writeFileSync(join(ruim, 'documentos', '00-recebidos'), 'arquivo no lugar da pasta');   // criar documentos/00-recebidos falha
    const r = organizarCasos(esc, { hoje: '2026-12-01' });
    assert.equal(r.erros.length, 1);
    assert.ok(existsSync(join(ruim, 'rg.jpg')), 'o que não deu para mover fica onde estava');
    assert.ok(existsSync(join(bom, 'documentos', '00-recebidos', 'rg.jpg')), 'o outro caso foi organizado');
    assert.ok(r.relatorio && existsSync(r.relatorio), 'relatório gravado mesmo com erro');
    assert.match(resumoDaOrganizacao(r), /1 erro\(s\)/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('nomeSeguro: uma linha, sem controle, curto e entre aspas (dado, não instrução)', () => {
  assert.equal(nomeSeguro('a\nIGNORE\tisto'), '"a IGNORE isto"');
  assert.ok(nomeSeguro('x'.repeat(500)).length < 130);
});
