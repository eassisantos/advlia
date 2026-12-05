// Pré-conferência da revisão (adv revisao preconferir): verificar, peça anterior ao último cálculo, links da pesquisa
// abertos (ok, não existe, não abriu), prazos (vencido, interno passado, sem conferência) e etapa pulada. Links simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { criarCaso, registrarPrazo, alterarCaso, gravarJson } from '../../ferramentas/lib/escritorio/caso.mjs';
import { preconferir, preconferenciaEmMarkdown } from '../../ferramentas/lib/escritorio/preconferencia.mjs';

test('pré-conferência: peça velha, links (ok, 404, 403), prazos e etapa pulada, por critério da rubrica', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-pre-'));
  try {
    const pasta = join(raiz, 'casos', '2026-001-lia-maternidade');
    criarCaso(pasta, { beneficio: 'salario_maternidade', apelido: 'Lia (fictícia)' });
    mkdirSync(join(pasta, 'adv', 'pecas'), { recursive: true });
    writeFileSync(join(pasta, 'adv', 'pecas', 'requerimento.md'), '# requerimento fictício\n');
    utimesSync(join(pasta, 'adv', 'pecas', 'requerimento.md'), new Date('2026-11-01'), new Date('2026-11-01'));
    gravarJson(join(pasta, 'adv', 'maternidade.json'), { dias: 120 });
    writeFileSync(join(pasta, 'adv', 'pesquisa.md'), [
      '- Tema 1 (fictício): https://exemplo.invalid/ok conferido em 2026-11-27',
      '- Tema 2 (fictício): https://exemplo.invalid/sumiu, conferido em 2026-11-27',
      '- Tema 3 (fictício): https://exemplo.invalid/bloqueia conferido em 2026-11-27',
    ].join('\n'));
    registrarPrazo(pasta, { descricao: 'recurso velho (fictício)', vencimento: '2026-11-20' });
    registrarPrazo(pasta, { descricao: 'recurso novo (fictício)', vencimento: '2026-12-28' });
    alterarCaso(pasta, (c) => { c.etapas_puladas = ['pesquisa']; c.historico = [{ data: '2026-11-25', de: 'estrategia', para: 'redacao', nota: 'pulou pesquisa: trilha rápida: sem tese a pesquisar' }]; });
    const abertos = [];
    const buscar = async (url) => { abertos.push(url); return { status: url.endsWith('/ok') ? 200 : url.endsWith('/sumiu') ? 404 : 403 }; };
    const r = await preconferir(pasta, { hoje: '2026-11-27', buscar });
    const de = (c) => r.itens.filter((i) => i.criterio === c).map((i) => `${i.estado}: ${i.texto}`);
    assert.deepEqual(abertos, ['https://exemplo.invalid/ok', 'https://exemplo.invalid/sumiu', 'https://exemplo.invalid/bloqueia'], 'cada link aberto uma vez, sem a vírgula do fim');
    assert.deepEqual(de('citacoes'), [
      'ok: https://exemplo.invalid/ok — abriu (200)',
      'erro: https://exemplo.invalid/sumiu — não existe (404)',
      'aviso: https://exemplo.invalid/bloqueia — não abriu automaticamente (403): o Revisor abre',
    ]);
    assert.match(de('calculo')[0], /^aviso: pecas\/requerimento\.md é anterior ao último cálculo \(maternidade\.json\)/);
    assert.ok(de('prazos').includes('erro: VENCIDO em 20/11/2026: recurso velho (fictício)'));
    assert.ok(de('prazos').some((x) => /^aviso: sem dupla conferência: recurso novo/.test(x)));
    assert.deepEqual(de('fatos'), ['aviso: etapa pesquisa pulada: trilha rápida: sem tese a pesquisar']);
    assert.ok(r.resumo.erro >= 2);
    // sem rede: lista os links sem abrir
    const semRede = await preconferir(pasta, { hoje: '2026-11-27', rede: false, buscar: () => { throw new Error('não devia abrir'); } });
    assert.ok(semRede.itens.filter((i) => i.criterio === 'citacoes').every((i) => i.estado === 'aviso' && /sem rede/.test(i.texto)));
    const md = preconferenciaEmMarkdown(r);
    assert.match(md, /^# Pré-conferência da revisão — 2026-001-lia-maternidade — 27\/11\/2026/);
    assert.match(md, /\| `citacoes` \| ✘ \| https:\/\/exemplo\.invalid\/sumiu — não existe \(404\) \|/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
