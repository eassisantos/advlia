// Resumo do caso (adv caso resumo): blocos sempre na mesma ordem, números só dos JSON do adv (com o comando),
// prazos e agenda, documentos pelo inventário, linha do tempo e onde está cada coisa. Caso fictício em pasta temporária.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { criarCaso, alterarCaso, registrarPrazo, agendar, anotar, gravarJson } from '../../ferramentas/lib/escritorio/caso.mjs';
import { organizarDocumentos } from '../../ferramentas/lib/escritorio/documentos.mjs';
import { resumoDoCaso, resumoEmMarkdown, BLOCOS_RESUMO } from '../../ferramentas/lib/escritorio/resumo.mjs';

test('resumo: ordem fixa; sem cálculo diz o que rodar; próxima ação vencida e prazo não conferido aparecem', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-resumo-'));
  try {
    const pasta = join(raiz, 'casos', '2026-001-dirce-souza-bpc');
    criarCaso(pasta, { beneficio: 'bpc_loas', apelido: 'Dirce (fictícia)' });
    alterarCaso(pasta, (c) => { c.etapa = 'viabilidade'; c.proxima_acao = { descricao: 'ligar para a filha', data: '2026-11-20', responsavel: 'Ana' }; });
    registrarPrazo(pasta, { descricao: 'recurso CRPS (fictício)', vencimento: '2026-12-28' });
    agendar(pasta, { tipo: 'avaliacao_social', data: '2026-12-10', hora: '09:00', local: 'APS Centro' });
    agendar(pasta, { tipo: 'audiencia', data: '2027-03-01' });
    anotar(pasta, { texto: 'cliente ligou', data: '2026-11-26' });
    const r = resumoDoCaso(pasta, { hoje: '2026-11-27' });
    assert.deepEqual(r.blocos.map((b) => b.titulo), BLOCOS_RESUMO);
    const b = (t) => r.blocos.find((x) => x.titulo === t).linhas;
    assert.match(b('Agora')[1], /ligar para a filha \(20\/11\/2026, Ana\) — VENCIDA$/);
    assert.match(b('Agora')[2], /^Espera a sua decisão: aceitar, recusar ou planejar/);
    assert.match(b('Prazos e compromissos')[0], /^Prazo 28\/12\/2026 .*recurso CRPS \(fictício\) · NÃO CONFERIDO$/);
    assert.equal(b('Prazos e compromissos').length, 2, 'a audiência de março fica fora dos 30 dias');
    assert.match(b('O direito em números')[0], /^Nada calculado ainda/);
    assert.match(b('Documentos')[0], /ainda não organizados/);
    assert.ok(b('Linha do tempo').some((x) => x.includes('cliente ligou')));
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('resumo: números dos JSON do adv (com o comando de origem), documentos pelo inventário e o Markdown', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-resumo-'));
  try {
    const pasta = join(raiz, 'casos', '2026-002-dirce-bpc');
    criarCaso(pasta, { beneficio: 'bpc_loas', apelido: 'Dirce (fictícia)' });
    gravarJson(join(pasta, 'adv', 'bpc.json'), { per_capita_com_deducoes: 380.5, limite_um_quarto: 405.25, leitura: 'renda por pessoa igual ou inferior a 1/4' });
    gravarJson(join(pasta, 'adv', 'calculo.json'), { reconhecido: { regras: [{ nome: 'Regra A', cumpre: false, previsao: { data: '2031-05-01' } }, { nome: 'Regra B', cumpre: false, previsao: { data: '2029-02-01' } }] } });
    gravarJson(join(pasta, 'adv', 'atrasados.json'), { corrigido: 25000, requisicao: 'RPV', liquido_cliente: 17500 });
    const rec = join(pasta, 'documentos', '00-recebidos');
    mkdirSync(rec, { recursive: true });
    writeFileSync(join(rec, 'a.jpg'), 'rg');
    writeFileSync(join(rec, 'b.jpg'), 'cad');
    organizarDocumentos(pasta, [{ arquivo: '00-recebidos/a.jpg', tipo: 'rg', titular: 'requerente' }, { arquivo: '00-recebidos/b.jpg', tipo: 'cadunico', titular: 'requerente', data: '2026-03-01' }], { hoje: '2026-11-27' });
    writeFileSync(join(pasta, 'adv', 'estrategia.md'), '# estratégia\n');
    const r = resumoDoCaso(pasta, { hoje: '2026-11-27' });
    const b = (t) => r.blocos.find((x) => x.titulo === t).linhas;
    assert.deepEqual(b('O direito em números'), [
      'Aposentadoria (reconhecido): mais cedo, Regra B em 01/02/2029 (adv planejar)',
      'BPC: renda por pessoa R$ 380,50 (1/4 = R$ 405,25) — renda por pessoa igual ou inferior a 1/4 (adv bpc)',
      'Atrasados: R$ 25.000,00 corrigidos, RPV; líquido ao cliente R$ 17.500,00 (adv atrasados)',
    ]);
    assert.equal(b('Documentos')[0], 'Tem: identificacao 1 · renda-e-familia 1');
    assert.match(b('Documentos')[1], /^Falta: comprovante de residência ou declaração de residência$/);
    assert.ok(b('Onde está cada coisa').includes('estratégia: adv/estrategia.md'));
    const md = resumoEmMarkdown(r);
    assert.match(md, /^# Resumo — Dirce \(fictícia\)\n/);
    for (const t of BLOCOS_RESUMO) assert.ok(md.includes(`\n## ${t}\n`), t);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
