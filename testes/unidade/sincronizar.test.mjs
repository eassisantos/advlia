// SINCRONIZAR: só nas pastas escolhidas; acha casos do ADV e pastas de cliente (nome + benefício + documentos), pula o
// escritório, segredos, backups, ocultas e o que não é de cliente; importar move (caso inteiro, ou arquivos para
// 00-recebidos num caso novo com a pasta padrão), anota de onde veio e nunca sobrescreve. Pastas temporárias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { procurarCasos, importarAchado, lerNomeDaPasta } from '../../ferramentas/lib/escritorio/sincronizar.mjs';
import { lerCaso } from '../../ferramentas/lib/escritorio/caso.mjs';

test('sincronizar: lê o nome da pasta de cliente (nome, benefício, detalhe) e recusa o que não é', () => {
  assert.deepEqual(lerNomeDaPasta('Joana Silva - BPC deficiência'), { nome: 'Joana Silva', beneficio: 'bpc_loas', detalhe: 'deficiencia' });
  assert.deepEqual(lerNomeDaPasta('Antônio Souza - Aposentadoria Rural'), { nome: 'Antônio Souza', beneficio: 'aposentadoria_rural', detalhe: '' });
  assert.equal(lerNomeDaPasta('Lia Costa_salário maternidade').beneficio, 'salario_maternidade');
  assert.equal(lerNomeDaPasta('Maria Lima - auxílio doença').beneficio, 'incapacidade');
  assert.equal(lerNomeDaPasta('receitas de bolo'), null);
  assert.equal(lerNomeDaPasta('BPC'), null, 'sem nome do beneficiário');
});

test('sincronizar: acha só nas pastas escolhidas, pula o escritório e o que não é de cliente; importa movendo', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-sinc-'));
  try {
    const esc = join(raiz, 'esc');
    mkdirSync(join(esc, 'casos', '2026-001-ja-no-escritorio'), { recursive: true });
    writeFileSync(join(esc, 'casos', '2026-001-ja-no-escritorio', 'caso.json'), JSON.stringify({ id: '2026-001-ja-no-escritorio', etapa: 'contato' }));
    const cli = join(raiz, 'clientes');
    const joana = join(cli, 'Joana Silva - BPC deficiência');
    mkdirSync(join(joana, 'RG'), { recursive: true });
    writeFileSync(join(joana, 'RG', 'frente.jpg'), 'rg');
    writeFileSync(join(joana, 'laudo.pdf'), 'laudo');
    mkdirSync(join(cli, 'Pedro Lima - pensão', 'vazia'), { recursive: true }); // sem documento: não entra
    mkdirSync(join(cli, 'segredos', 'Ana Souza - BPC'), { recursive: true });
    writeFileSync(join(cli, 'segredos', 'Ana Souza - BPC', 'x.pdf'), 'x');
    mkdirSync(join(cli, '.oculta', 'Rui Melo - BPC'), { recursive: true });
    writeFileSync(join(cli, '.oculta', 'Rui Melo - BPC', 'x.pdf'), 'x');
    const lia = join(raiz, 'outro', '2026-009-lia');
    mkdirSync(lia, { recursive: true });
    writeFileSync(join(lia, 'caso.json'), JSON.stringify({ id: '2026-009-lia', apelido: 'Lia (fictícia)', etapa: 'triagem' }));
    const achados = procurarCasos({ escritorio: esc, pastas: [cli, join(raiz, 'outro'), esc] });
    assert.deepEqual(achados.map((a) => [a.tipo, a.pasta.slice(raiz.length)]), [['caso_adv', '/outro/2026-009-lia'], ['pasta_cliente', '/clientes/Joana Silva - BPC deficiência']]);
    assert.equal(achados[1].documentos, 2);
    // importar a pasta de cliente: caso novo com a pasta padrão, arquivos em 00-recebidos, origem anotada
    const r = importarAchado(esc, achados[1], { hoje: '2026-11-27' });
    assert.match(r.pasta, /casos\/2026-002-joana-silva-bpc-deficiencia$/);
    assert.deepEqual(readdirSync(join(r.pasta, 'documentos', '00-recebidos')).sort(), ['RG_frente.jpg', 'laudo.pdf']);
    assert.ok(!existsSync(join(joana, 'laudo.pdf')), 'movido, não copiado');
    const c = lerCaso(r.pasta);
    assert.equal(c.cliente.nome, 'Joana Silva');
    assert.match(c.anotacoes.at(-1).texto, /2 arquivo\(s\) trazidos pelo SINCRONIZAR de .*Joana Silva - BPC deficiência/);
    // importar o caso do ADV: vai inteiro; o mesmo nome de novo não sobrescreve
    const r2 = importarAchado(esc, achados[0], { hoje: '2026-11-27' });
    assert.ok(existsSync(join(r2.pasta, 'caso.json')) && !existsSync(lia));
    mkdirSync(lia, { recursive: true });
    assert.throws(() => importarAchado(esc, { ...achados[0], pasta: lia }), /Já existe um caso com esse nome/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
