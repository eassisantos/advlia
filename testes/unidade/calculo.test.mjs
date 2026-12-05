import test from 'node:test';
import assert from 'node:assert/strict';
import { diferencaInclusiva, normalizar, pascoa, idade, somarAnos, competenciasEntre } from '../../ferramentas/lib/nucleo/datas.mjs';
import { calcularTempo } from '../../ferramentas/lib/calculo/tempo.mjs';
import { pontosArt15, idadeArt16, idadeArt18, coeficienteArt26, planejar } from '../../ferramentas/lib/calculo/regras.mjs';
import { tetoEm, minimoEm } from '../../ferramentas/lib/nucleo/tabelas.mjs';
import { rmiComDescarte, fatoresDeAtualizacao } from '../../ferramentas/lib/calculo/rmi.mjs';

test('datas: diferença inclusiva e normalização', () => {
  assert.deepEqual(diferencaInclusiva('2000-01-01', '2000-12-31'), { anos: 1, meses: 0, dias: 0 });
  assert.deepEqual(diferencaInclusiva('2000-01-15', '2000-02-14'), { anos: 0, meses: 1, dias: 0 });
  assert.deepEqual(diferencaInclusiva('2000-01-01', '2000-01-01'), { anos: 0, meses: 0, dias: 1 });
  assert.deepEqual(normalizar({ meses: 13, dias: 31 }), { anos: 1, meses: 2, dias: 1 });
  assert.equal(pascoa(2026), '2026-04-05');
  assert.equal(pascoa(2027), '2027-03-28');
  assert.deepEqual(idade('1968-05-10', '2026-05-10'), { anos: 58, meses: 0, dias: 0 });
  assert.equal(somarAnos('1968-05-10', 60.5), '2028-11-10');
  assert.equal(somarAnos('2000-02-29', 1), '2001-02-28');
  assert.deepEqual(competenciasEntre('2019-11-20', '2020-01-02'), ['2019-11', '2019-12', '2020-01']);
});

const base = (periodos, sexo = 'M', nascimento = '1960-01-01') => ({ segurado: { sexo, nascimento }, periodos });

test('tempo: concomitância conta uma vez e a carência conta meses', () => {
  const r = calcularTempo(base([
    { id: 'a', tipo: 'empregado', inicio: '2000-01-01', fim: '2000-12-31' },
    { id: 'b', tipo: 'contribuinte_individual', inicio: '2000-07-01', fim: '2001-06-30' },
  ]), { ate: '2030-01-01' });
  assert.deepEqual(r.tempo, { anos: 1, meses: 6, dias: 0 });
  assert.equal(r.carencia, 18);
});

test('tempo: especial convertido só até 13/11/2019 (25 anos, homem 1,4)', () => {
  const r = calcularTempo(base([{ id: 'e', tipo: 'empregado', inicio: '2009-01-01', fim: '2018-12-31', especial: 25 }]), { ate: '2020-01-01' });
  assert.deepEqual(r.tempo, { anos: 14, meses: 0, dias: 0 }); // 10 anos × 1,4
  assert.deepEqual(r.especial['25'], { anos: 10, meses: 0, dias: 0 });
  const depois = calcularTempo(base([{ id: 'e', tipo: 'empregado', inicio: '2020-01-01', fim: '2020-12-31', especial: 25 }]), { ate: '2021-06-01' });
  assert.deepEqual(depois.tempo, { anos: 1, meses: 0, dias: 0 }); // sem conversão após a EC
  const mulher = calcularTempo(base([{ id: 'e', tipo: 'empregado', inicio: '2009-01-01', fim: '2018-12-31', especial: 25 }], 'F'), { ate: '2020-01-01' });
  assert.deepEqual(mulher.tempo, { anos: 12, meses: 0, dias: 0 }); // × 1,2
});

test('tempo: cenário pretendido inclui período a comprovar; benefício não intercalado não conta', () => {
  const v = base([
    { id: 'r', tipo: 'empregado', inicio: '2000-01-01', fim: '2004-12-31' },
    { id: 'x', tipo: 'empregado', inicio: '2005-01-01', fim: '2005-12-31', situacao: 'a_comprovar' },
    { id: 'b', tipo: 'beneficio_incapacidade', inicio: '2006-01-01', fim: '2006-12-31' },
  ]);
  assert.equal(calcularTempo(v, { ate: '2010-01-01' }).tempo.anos, 5);
  assert.equal(calcularTempo(v, { ate: '2010-01-01', cenario: 'pretendido' }).tempo.anos, 6);
  v.periodos[2].intercalado = true;
  assert.equal(calcularTempo(v, { ate: '2010-01-01' }).tempo.anos, 6);
});

test('regras: tabelas da EC 103 (art. 15, 16, 18) e coeficiente sem limite de 100%', () => {
  assert.equal(pontosArt15(2019, 'M'), 96); assert.equal(pontosArt15(2026, 'M'), 103); assert.equal(pontosArt15(2028, 'M'), 105); assert.equal(pontosArt15(2040, 'M'), 105);
  assert.equal(pontosArt15(2026, 'F'), 93); assert.equal(pontosArt15(2033, 'F'), 100); assert.equal(pontosArt15(2034, 'F'), 100);
  assert.equal(idadeArt16(2026, 'M'), 64.5); assert.equal(idadeArt16(2027, 'M'), 65); assert.equal(idadeArt16(2031, 'F'), 62); assert.equal(idadeArt16(2026, 'F'), 59.5);
  assert.equal(idadeArt18(2022, 'F'), 61.5); assert.equal(idadeArt18(2023, 'F'), 62); assert.equal(idadeArt18(2023, 'M'), 65);
  assert.equal(coeficienteArt26(20, 'M'), 0.6); assert.equal(coeficienteArt26(35, 'M'), 0.9); assert.equal(Math.round(coeficienteArt26(40, 'F') * 100), 110);
  assert.equal(coeficienteArt26(20, 'M', { especial: 15 }), 0.7);
});

test('regras: pedágio 50% exige MAIS de 33 anos na EC (homem)', () => {
  // 33 anos exatos em 13/11/2019 → art. 17 inaplicável
  const v = base([{ id: 'a', tipo: 'empregado', inicio: '1986-11-14', fim: '2019-11-13' }], 'M', '1965-01-01');
  const r = planejar(v, { der: '2019-11-13', projetar: false });
  const a17 = r.regras.find((x) => x.regra === 'art17_pedagio50');
  assert.equal(a17.inaplicavel, true);
});

test('regras: direito adquirido por tempo (mulher, 30 anos em 2019) e data provável do art. 16', () => {
  const v = base([{ id: 'a', tipo: 'empregado', inicio: '1985-01-01', fim: '2026-10-31' }], 'F', '1968-05-10');
  const r = planejar(v, { der: '2026-11-27' });
  assert.equal(r.regras.find((x) => x.regra === 'da_tempo').cumpre, true);
  const a16 = r.regras.find((x) => x.regra === 'art16_idade_progressiva');
  assert.equal(a16.cumpre, false);
  assert.equal(a16.quando, '2028-11-10'); // 60,5 anos em 2028
});

test('regras: filiado depois da EC usa a regra permanente', () => {
  const v = base([{ id: 'a', tipo: 'empregado', inicio: '2020-01-01', fim: '2026-10-31' }], 'M', '1990-01-01');
  const r = planejar(v, { der: '2026-11-27', projetar: false });
  assert.ok(r.regras.some((x) => x.regra === 'art19_permanente'));
  assert.ok(!r.regras.some((x) => x.regra === 'art15_pontos'));
});

test('tabelas: teto e mínimo vigentes', () => {
  assert.equal(tetoEm('2026-11'), 8475.55); assert.equal(tetoEm('2025-12'), 8157.41); assert.equal(tetoEm('1994-07'), 582.86);
  assert.equal(minimoEm('2026-01'), 1621); assert.equal(minimoEm('2023-04'), 1302); assert.equal(minimoEm('2023-05'), 1320);
});

test('rmi: correção pelo INPC e descarte respeitando o requisito', () => {
  const { fatores } = fatoresDeAtualizacao(['2026-01'], '2026-04-10', { '2026-02': 1, '2026-03': 2 });
  assert.equal(Math.round(fatores['2026-01'] * 10000), Math.round(1.01 * 1.02 * 10000));
  // 300 meses (25 anos, homem): coeficiente 70%; requisito 20 anos (240 meses)
  const salarios = Array.from({ length: 300 }, (_, i) => ({ competencia: `c${i}`, corrigido: i < 10 ? 1700 : 5000 }));
  const r = rmiComDescarte({ salarios, tempoMeses: 300, carencia: 300, tempoMinimoMeses: 240, coeficiente: (a) => coeficienteArt26(a, 'M'), dib: '2026-11-27' });
  assert.equal(r.sem_descarte.coeficiente, 0.7);
  assert.ok(r.sem_descarte.rmi >= 1621 && r.sem_descarte.rmi <= 8475.55);
  // descartar 10 salários baixos tira 10 meses: continua com 24 anos → 68%; a média sobe de 4890 para 5000
  // 4890 × 0,70 = 3423 > 5000 × 0,68 = 3400 → descarte não compensa
  assert.equal(r.com_descarte, null);
});
