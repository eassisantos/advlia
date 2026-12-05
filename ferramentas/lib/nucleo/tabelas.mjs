// Teto do RGPS e salário mínimo por vigência. Fonte única; repetida em `referencias/calculo-da-rmi.md`.
// Teto: portarias interministeriais (oficial conferido de 2022 em diante; antes, tabela do Previdenciarista que indica
// os atos — `fonte: 'secundaria'`). Salário mínimo: BCB/SGS série 1619. Conferido em 2026-11-27.

/** [competência de início 'AAAA-MM', valor, ato, fonte] */
export const TETO = [
  ['1994-03', 582.86, 'Portaria 929/1994', 'secundaria'],
  ['1995-05', 832.66, 'Portaria 2.005/1995', 'secundaria'],
  ['1996-05', 957.56, 'Portaria 3.251/1996', 'secundaria'],
  ['1997-06', 1031.87, 'OS 573/1997', 'secundaria'],
  ['1998-06', 1081.5, 'Portaria 4.478/1998', 'secundaria'],
  ['1998-12', 1200.0, 'EC 20/1998', 'secundaria'],
  ['1999-06', 1255.32, 'Portaria 5.188/1999', 'secundaria'],
  ['2000-06', 1328.25, 'Portaria 6.211/2000', 'secundaria'],
  ['2001-06', 1430.0, 'Portaria 1.987/2001', 'secundaria'],
  ['2002-06', 1561.56, 'Portaria 525/2002', 'secundaria'],
  ['2003-06', 1869.34, 'Portaria 727/2003', 'secundaria'],
  ['2004-01', 2400.0, 'EC 41/2003', 'secundaria'],
  ['2004-05', 2508.72, 'Portaria 479/2004', 'secundaria'],
  ['2005-05', 2668.15, 'Portaria 822/2005', 'secundaria'],
  ['2006-04', 2801.56, 'Portaria 119/2006 (de 08/2006, 2.801,82 pela Lei 11.430 — conferir)', 'secundaria'],
  ['2007-04', 2894.28, 'Portaria 142/2007', 'secundaria'],
  ['2008-03', 3038.99, 'PI 77/2008', 'secundaria'],
  ['2009-02', 3218.9, 'PI 48/2009', 'secundaria'],
  ['2010-01', 3467.4, 'Portaria 333/2010 (houve 3.416,54 antes — conferir)', 'secundaria'],
  ['2011-01', 3691.74, 'PI 407/2011 (houve 3.689,66 antes — conferir)', 'secundaria'],
  ['2012-01', 3916.2, 'PI 2/2012', 'secundaria'],
  ['2013-01', 4159.0, 'PI 15/2013', 'secundaria'],
  ['2014-01', 4390.24, 'PI 19/2014', 'secundaria'],
  ['2015-01', 4663.75, 'PI 13/2015', 'secundaria'],
  ['2016-01', 5189.82, 'PI 1/2016', 'secundaria'],
  ['2017-01', 5531.31, 'Portaria 8/2017', 'secundaria'],
  ['2018-01', 5645.8, 'Portaria 15/2018', 'secundaria'],
  ['2019-01', 5839.45, 'Portaria 9/2019', 'secundaria'],
  ['2020-01', 6101.06, 'Portaria 914/2020', 'secundaria'],
  ['2021-01', 6433.57, 'Portaria SEPRT/ME 477/2021', 'secundaria'],
  ['2022-01', 7087.22, 'PI MTP/ME 12/2022', 'oficial'],
  ['2023-01', 7507.49, 'PI MPS/MF 26/2023', 'oficial'],
  ['2024-01', 7786.02, 'PI MPS/MF 2/2024', 'oficial'],
  ['2025-01', 8157.41, 'PI MPS/MF 6/2025', 'oficial'],
  ['2026-01', 8475.55, 'PI MPS/MF 13/2026', 'oficial'],
];

/** [competência de início, valor] — BCB/SGS 1619 (só as mudanças a partir do Real). */
export const SALARIO_MINIMO = [
  ['1994-07', 64.79], ['1994-09', 70.0], ['1995-05', 100.0], ['1996-05', 112.0], ['1997-05', 120.0], ['1998-05', 130.0],
  ['1999-05', 136.0], ['2000-04', 151.0], ['2001-04', 180.0], ['2002-04', 200.0], ['2003-04', 240.0], ['2004-05', 260.0],
  ['2005-05', 300.0], ['2006-04', 350.0], ['2007-04', 380.0], ['2008-03', 415.0], ['2009-02', 465.0], ['2010-01', 510.0],
  ['2011-01', 540.0], ['2011-03', 545.0], ['2012-01', 622.0], ['2013-01', 678.0], ['2014-01', 724.0], ['2015-01', 788.0],
  ['2016-01', 880.0], ['2017-01', 937.0], ['2018-01', 954.0], ['2019-01', 998.0], ['2020-01', 1039.0], ['2020-02', 1045.0],
  ['2021-01', 1100.0], ['2022-01', 1212.0], ['2023-01', 1302.0], ['2023-05', 1320.0], ['2024-01', 1412.0],
  ['2025-01', 1518.0], ['2026-01', 1621.0],
];

/** Último ano com valores conhecidos: depois dele, o cálculo avisa que a tabela precisa ser atualizada. */
export const ANO_TABELAS = 2026;

function vigente(tabela, competencia) {
  let r = null;
  for (const linha of tabela) {
    if (linha[0] <= competencia) r = linha;
    else break;
  }
  return r;
}

export const tetoEm = (competencia) => vigente(TETO, competencia)?.[1] ?? null;
export const minimoEm = (competencia) => vigente(SALARIO_MINIMO, competencia)?.[1] ?? null;
export const atoDoTeto = (competencia) => vigente(TETO, competencia);
export const tabelasDesatualizadas = (competencia) => Number(competencia.slice(0, 4)) > ANO_TABELAS;
