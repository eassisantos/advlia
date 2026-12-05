import test from 'node:test';
import assert from 'node:assert/strict';
import { qualidadeEm, dataDaPerda } from '../../ferramentas/lib/calculo/qualidade.mjs';
import { analisarBpc } from '../../ferramentas/lib/beneficios/bpc.mjs';
import { analisarRural, janelaImediatamenteAnterior, TABELA_ART142 } from '../../ferramentas/lib/beneficios/rural.mjs';
import { analisarMaternidade } from '../../ferramentas/lib/beneficios/maternidade.mjs';
import { calcularAtrasados } from '../../ferramentas/lib/calculo/atrasados.mjs';
import { coberturaRural } from '../../ferramentas/lib/beneficios/provas.mjs';
import { prazoInterno } from '../../ferramentas/lib/escritorio/caso.mjs';

test('qualidade: avisa quando período rural a comprovar fica fora do cenário', () => {
  const v = { periodos: [{ id: 'r', tipo: 'segurado_especial', inicio: '2001-01-01', fim: '2026-08-10', situacao: 'a_comprovar' }] };
  const r = qualidadeEm(v, { data: '2026-08-10' });
  assert.ok(r.avisos.some((a) => a.includes('cenario pretendido')));
  assert.equal(qualidadeEm(v, { data: '2026-08-10', cenario: 'pretendido' }).segurado, true);
});

test('qualidade: graça de 12 meses e perda no dia 16 do 2º mês; +12 com mais de 120 contribuições', () => {
  assert.equal(dataDaPerda('2025-01'), '2025-03-16');
  const v = { periodos: [{ tipo: 'empregado', inicio: '2020-01-01', fim: '2024-01-31' }] };
  assert.equal(qualidadeEm(v, { data: '2025-03-15' }).segurado, true);
  assert.equal(qualidadeEm(v, { data: '2025-03-16' }).segurado, false);
  assert.equal(qualidadeEm(v, { data: '2025-06-01', desempregoRegistrado: true }).perda, '2026-03-16');
  const longo = { periodos: [{ tipo: 'empregado', inicio: '2010-01-01', fim: '2024-01-31' }] };
  assert.equal(qualidadeEm(longo, { data: '2025-06-01' }).perda, '2026-03-16');
  const fac = { periodos: [{ tipo: 'facultativo', inicio: '2023-01-01', fim: '2024-01-31' }] };
  assert.equal(qualidadeEm(fac, { data: '2024-06-01' }).perda, '2024-09-16'); // 6 meses
});

const familia = (membros, extra = {}) => ({ referencia: '2026-11-27', cadastro: { cpf: true, biometria: true, cadunico_atualizado_em: '2026-01-01' }, membros, ...extra });

test('bpc: grupo familiar, exclusão do benefício de 1 SM de idoso e cálculo por pessoa', () => {
  const r = analisarBpc(familia([
    { id: 'r', parentesco: 'requerente', nascimento: '1960-01-01' },
    { id: 'c', parentesco: 'conjuge', nascimento: '1950-01-01', rendas: [{ tipo: 'beneficio_previdenciario', valor: 1621 }] },
    { id: 'f', parentesco: 'filho', estado_civil: 'casado', rendas: [{ tipo: 'salario', valor: 5000 }] },
    { id: 'e', parentesco: 'filho', estado_civil: 'solteiro', rendas: [{ tipo: 'estagio', valor: 800 }] },
  ]));
  assert.equal(r.pessoas, 3); // filho casado fora
  assert.equal(r.renda_bruta, 0);
  assert.equal(r.criterio_objetivo, true);
  assert.equal(r.limite_um_quarto, 405.25);
});

test('bpc: benefício acima de 1 SM entra inteiro; Bolsa Família entra (Decreto 12.534/2025) com aviso; 1/4 é "igual ou inferior"', () => {
  const r = analisarBpc(familia([
    { id: 'r', parentesco: 'requerente', nascimento: '1960-01-01' },
    { id: 'c', parentesco: 'conjuge', nascimento: '1950-01-01', rendas: [{ tipo: 'beneficio_previdenciario', valor: 2000 }] },
    { id: 'n', parentesco: 'filho', estado_civil: 'solteiro', rendas: [{ tipo: 'bolsa_familia', valor: 431 }] },
  ]));
  assert.equal(r.renda_bruta, 2431);
  assert.ok(r.avisos.some((a) => a.includes('12.534')));
  const igual = analisarBpc(familia([{ id: 'r', parentesco: 'requerente', nascimento: '1960-01-01', rendas: [{ tipo: 'informal', valor: 405.25 }] }]));
  assert.equal(igual.criterio_objetivo, true);
});

test('bpc: pendências cadastrais (CadÚnico > 24 meses, biometria)', () => {
  const r = analisarBpc({ referencia: '2026-11-27', cadastro: { cpf: true, cadunico_atualizado_em: '2024-01-01' }, membros: [{ id: 'r', parentesco: 'requerente', nascimento: '1960-01-01' }] });
  assert.ok(r.pendencias_cadastrais.some((p) => p.includes('desatualizado')));
  assert.ok(r.pendencias_cadastrais.some((p) => p.includes('biometria')));
});

test('rural: janela imediatamente anterior com interrupção e Tema 642', () => {
  const meses = [];
  for (let a = 2000; a <= 2026; a++) for (let m = 1; m <= 12; m++) meses.push(`${a}-${String(m).padStart(2, '0')}`);
  const j = janelaImediatamenteAnterior(meses.filter((c) => c <= '2026-10'), '2026-11-27', 180);
  assert.equal(j.cumpre, true);
  assert.equal(j.inicio_janela, '2011-11');
  const quebrada = janelaImediatamenteAnterior(meses.filter((c) => c < '2010-01' || c > '2020-12'), '2026-11-27', 180);
  assert.equal(quebrada.cumpre, false);
  assert.ok(quebrada.quebra);
  assert.equal(TABELA_ART142[2005], 144);
  // parou de trabalhar no campo 5 anos antes de completar a idade e não tinha os requisitos antes: não cumpre
  const v = { segurado: { sexo: 'F', nascimento: '1970-01-01' }, periodos: [{ id: 'r', tipo: 'segurado_especial', inicio: '1990-01-01', fim: '2020-12-31' }] };
  const r = analisarRural(v, { der: '2026-11-27' });
  assert.equal(r.regras[0].cumpre, false);
  // mas completou 55 em 2025? não: nasceu em 1970 → 55 em 2025, já fora do campo desde 2021 → Tema 642
  assert.ok(r.regras[0].faltam.some((f) => f.includes('Tema 642')));
});

test('rural: direito adquirido pelo implemento da idade', () => {
  const v = { segurado: { sexo: 'F', nascimento: '1960-01-01' }, periodos: [{ id: 'r', tipo: 'segurado_especial', inicio: '1990-01-01', fim: '2016-12-31' }] };
  const r = analisarRural(v, { der: '2026-11-27' });
  assert.equal(r.regras[0].cumpre, true); // 55 anos em 2015, no campo
  assert.ok(r.regras[0].pela.startsWith('implemento'));
});

test('provas: cobertura por ano', () => {
  const c = coberturaRural({ inicio: '2010-01-01', fim: '2015-12-31' }, [{ ano: 2012, tipo: 'certidao' }, { ano: 2015, tipo: 'autodeclaracao' }]);
  assert.equal(c.anos_com_prova, 1);
  assert.equal(c.documento_mais_antigo, 2012);
  assert.equal(c.maior_lacuna_anos, 3);
  const s2 = coberturaRural({ inicio: '2026-01-01', fim: '2026-12-31' }, [{ ano: 2026, tipo: 'sindicato' }]);
  assert.equal(s2.anos_com_prova, 0); // declaração de sindicato não é prova material contemporânea
});

test('maternidade: 120 dias, internação longa, aborto, valor CI e segurada especial', () => {
  const v = { periodos: [{ id: 'c', tipo: 'contribuinte_individual', inicio: '2025-01-01', fim: '2026-04-30' }], salarios: Array.from({ length: 12 }, (_, i) => ({ competencia: `2025-${String(i + 1).padStart(2, '0')}`, valor: 3000 })) };
  const r = analisarMaternidade(v, { fato: 'parto', data: '2026-03-10', categoria: 'contribuinte_individual' });
  assert.equal(r.dias, 120);
  assert.equal(r.fim, '2026-07-07');
  assert.equal(r.valor_mensal, 3000); // 12 salários (01 a 12/2025) dentro dos 15 meses: 36.000 / 12
  const ab = analisarMaternidade(v, { fato: 'aborto', data: '2026-03-10', categoria: 'contribuinte_individual' });
  assert.equal(ab.dias, 14);
  const longa = analisarMaternidade(v, { fato: 'parto', data: '2026-03-10', inicio: '2026-03-01', alta: '2026-04-10', categoria: 'contribuinte_individual' });
  assert.equal(longa.fim, '2026-07-30'); // 120 dias a partir do dia seguinte à alta, menos 9 dias antes do parto
  const se = analisarMaternidade({ periodos: [{ id: 'r', tipo: 'segurado_especial', inicio: '2020-01-01', fim: '2026-03-10' }] }, { fato: 'parto', data: '2026-03-10', categoria: 'segurada_especial' });
  assert.equal(se.valor_mensal, 1621);
  assert.ok(se.avisos.some((a) => a.includes('10/10')));
  assert.equal(analisarMaternidade(v, { fato: 'adocao', data: '2026-03-10', categoria: 'empregada', remuneracao: 4000 }).quem_paga, 'INSS');
});

test('atrasados: parcelas, 13º, honorários, RPV e valor da causa', () => {
  const zero = {};
  const r = calcularAtrasados({ rmi: 1412, dib: '2024-01-01', ate: '2025-01-15', inpc: zero, selic: zero, honorariosPercentual: 30, ajuizamento: '2025-01-15' });
  // 12 parcelas de 2024 (salário mínimo 1.412) + 13º integral; renda de 2025 = 1.518
  assert.equal(r.principal, 1412 * 13);
  assert.equal(r.honorarios, Math.round(1412 * 13 * 0.3 * 100) / 100);
  assert.equal(r.requisicao, 'RPV');
  assert.equal(r.renda_atual, 1518);
  assert.equal(r.valor_da_causa.vincendas_12, 1518 * 12);
});

test('prazo interno: 2 dias úteis antes do fatal', () => {
  assert.equal(prazoInterno('2026-12-04'), '2026-12-02');
  assert.equal(prazoInterno('2026-11-23'), '2026-11-18'); // pula o fim de semana e o 20/11
});

test('atrasados: prescrição corta parcelas de mais de 5 anos antes do marco', () => {
  const r = calcularAtrasados({ rmi: 1000, dib: '2019-01-01', ate: '2026-01-10', inpc: {}, selic: {}, ajuizamento: '2025-07-01' });
  assert.equal(r.prescricao.desde, '2019-01');
  assert.ok(r.prescricao.parcelas_prescritas >= 18); // 01/2019 a 06/2020 (+ 13º de 2019)
  const semMarco = calcularAtrasados({ rmi: 1000, dib: '2019-01-01', ate: '2026-01-10', inpc: {}, selic: {} });
  assert.equal(semMarco.prescricao, null);
  assert.ok(semMarco.principal > r.principal);
});
