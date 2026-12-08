// Relatório do dia: ordem de urgência, intimações ligadas aos casos, dia não útil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { criarCaso, registrarPrazo, agendar, alterarCaso, mudarEtapa } from '../../ferramentas/lib/escritorio/caso.mjs';
import { relatorioDoDia, relatorioEmMarkdown, ligarIntimacoes, diaPorExtenso, saudacao } from '../../ferramentas/lib/escritorio/dia.mjs';

test('dia: urgências, decisões, intimações e pendências', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-dia-'));
  try {
    const a = join(raiz, 'casos', '2026-901-a');
    const b = join(raiz, 'casos', '2026-902-b');
    criarCaso(a, { beneficio: 'aposentadoria_rural', apelido: 'Ana (fictício)' });
    criarCaso(b, { beneficio: 'bpc_loas', apelido: 'Bia (fictício)' });
    registrarPrazo(a, { descricao: 'recurso CRPS', vencimento: '2026-12-07' }); // interno 03/12 = amanhã
    registrarPrazo(b, { descricao: 'réplica', vencimento: '2026-12-09' });
    agendar(b, { tipo: 'pericia_medica', data: '2026-12-02', hora: '09:00' });
    agendar(a, { tipo: 'avaliacao_social', data: '2026-12-06' });
    mudarEtapa(b, 'viabilidade', '', { pularMotivo: 'teste' });
    alterarCaso(a, (c) => { c.processos = [{ numero: '0000832-35.2018.4.01.3202', tipo: 'judicial' }]; c.proxima_acao = { descricao: 'cobrar CNIS', data: '2026-12-01', responsavel: 'Ana' }; });
    const intim = ligarIntimacoes([
      { id: 1, disponibilizacao: '2026-12-01', tribunal: 'TRF1', processo: '0000832-35.2018.4.01.3202', tipo: 'Intimação' },
      { id: 2, disponibilizacao: '2026-12-01', tribunal: 'TRF5', processo: '0012053-79.2026.4.05.8001', tipo: 'Intimação' },
    ], raiz);
    assert.ok(intim[0].caso.endsWith('2026-901-a'));
    assert.equal(intim[1].caso, null);
    const r = relatorioDoDia(raiz, { data: '2026-12-02', config: { advogado: 'Dra. Teste' }, intimacoes: intim, desde: '2026-11-29', hora: 8 });
    assert.equal(r.saudacao, 'Bom dia');
    assert.equal(r.dia_util, true);
    assert.deepEqual(r.urgentes.map((x) => x.descricao), ['recurso CRPS']);
    assert.deepEqual(r.proximos.map((x) => x.descricao), ['réplica']);
    assert.equal(r.agenda_hoje.length, 1);
    assert.equal(r.decisoes[0].caso, 'Bia (fictício)');
    assert.equal(r.acoes_vencidas[0].apelido, 'Ana (fictício)');
    // vencida é só a de antes de hoje (como o painel); a de hoje fica em acoes_hoje
    const hoje = relatorioDoDia(raiz, { data: '2026-12-01', config: {}, intimacoes: [], desde: '2026-11-29', hora: 8 });
    assert.deepEqual(hoje.acoes_vencidas, []);
    assert.equal(hoje.acoes_hoje[0].apelido, 'Ana (fictício)');
    assert.match(relatorioEmMarkdown(hoje), /\*\*Ações para hoje:\*\*\n- Ana \(fictício\): cobrar CNIS/);
    assert.doesNotMatch(relatorioEmMarkdown(hoje), /Ações vencidas/);
    assert.equal(r.intimacoes.sem_caso, 1);
    assert.deepEqual(r.casos.map((c) => [c.id, c.apelido, c.beneficio]).sort(), [['2026-901-a', 'Ana (fictício)', 'aposentadoria_rural'], ['2026-902-b', 'Bia (fictício)', 'bpc_loas']]);
    assert.ok(r.avisos_pendentes.some((e) => e.aviso === '1 dia') && r.avisos_pendentes.some((e) => e.aviso === '7 dias'));
    const md = relatorioEmMarkdown(r);
    for (const trecho of ['# Bom dia, Dra. Teste', 'Quarta-feira, 2 de dezembro de 2026', '03/12/2026 (amanhã)', '**sem caso**', 'Aguardando a sua decisão', 'só de leitura']) assert.ok(md.includes(trecho), trecho);
    assert.ok(md.indexOf('## 1. Urgente') < md.indexOf('## 2. Intimações') && md.indexOf('## 2. Intimações') < md.indexOf('## 3. Próximos'));
    mkdirSync(join(raiz, 'atendimento'), { recursive: true });
    writeFileSync(join(raiz, 'atendimento', 'fila.json'), JSON.stringify([
      { contato: 'c-1', nome: 'Cida (fictícia)', motivo: 'prazo_correndo', resumo: 'INSS negou', urgente: true, em: '2026-12-02T08:00:00Z', resolvido: false },
      { contato: 'c-2', nome: 'Dora (fictícia)', motivo: 'honorarios', resumo: 'preço', urgente: false, em: '2026-12-02T08:00:00Z', resolvido: false },
      { contato: 'c-3', motivo: 'merito', resumo: 'x', urgente: true, em: '2026-12-01T08:00:00Z', resolvido: true },
    ]));
    const comWa = relatorioEmMarkdown(relatorioDoDia(raiz, { data: '2026-12-02' }));
    assert.ok(comWa.includes('WhatsApp com prioridade') && comWa.includes('Cida (fictícia)'));
    assert.ok(comWa.includes('WhatsApp: 1 conversa(s) esperando'));
    const recesso = relatorioDoDia(raiz, { data: '2026-12-25', erroIntimacoes: 'sem rede' });
    assert.equal(recesso.dia_util, false);
    assert.ok(relatorioEmMarkdown(recesso).includes('Não consultado: sem rede'));
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('dia: data por extenso e saudação', () => {
  assert.equal(diaPorExtenso('2026-11-27'), 'sexta-feira, 27 de novembro de 2026');
  assert.equal(saudacao(14), 'Boa tarde');
  assert.equal(saudacao(20), 'Boa noite');
});
