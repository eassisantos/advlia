// Vigia de direitos: aposentadoria que chega, decadência, prescrição, cessação, revisão do BPC, CadÚnico, procuração.
// Datas fictícias; regras conferidas no Planalto em 27/11/2026 (referencias/vigia.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { criarCaso, atualizarCampos, alterarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { vigiarDireitos, dataDoDireito, DATAS_DO_DIREITO } from '../../ferramentas/lib/escritorio/vigia.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const novo = (esc, id, opcoes = {}) => { const p = join(esc, 'casos', id); criarCaso(p, { apelido: `${id} (fictício)`, ...opcoes }); return p; };
const textos = (r) => r.novos.map((a) => a.texto).join('\n');

test('direitos: decadência pela 1ª prestação (conservador: véspera dos 10 anos) e marcos sem repetir', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-dir-'));
  try {
    const p = novo(esc, 'dec');
    atualizarCampos(p, 'beneficio', { primeira_prestacao: '2016-12-15', nb: '000.000.000-9' });
    assert.equal(vigiarDireitos(esc, { data: '2026-06-01' }).novos.length, 0); // 213 dias: longe
    const a = vigiarDireitos(esc, { data: '2026-07-10' }); // 174 dias → marco 180
    assert.match(textos(a), /REVISÃO do benefício NB 000\.000\.000-9 termina \(31\/12\/2026, faltam 174 dia/);
    assert.equal(a.novos[0].selo, 'DECADÊNCIA');
    assert.equal(vigiarDireitos(esc, { data: '2026-07-11' }).novos.length, 0);
    assert.equal(vigiarDireitos(esc, { data: '2026-10-05' }).novos.length, 1); // marco 90
    assert.match(textos(vigiarDireitos(esc, { data: '2026-12-31' })), /é HOJE/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('direitos: prescrição só sem processo judicial; cessação com DCB e estimada em 120 dias', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-dir-'));
  try {
    const p = novo(esc, 'presc');
    atualizarCampos(p, 'beneficio', { dib: '2021-12-20' });
    assert.match(textos(vigiarDireitos(esc, { data: '2026-11-27' })), /começam a PRESCREVER.*20\/12\/2026, faltam 23/);
    const q = novo(esc, 'presc-judicial');
    atualizarCampos(q, 'beneficio', { dib: '2021-12-20' });
    alterarCaso(q, (c) => { c.processos = [{ numero: '0000000-00.2026.4.05.8300', tipo: 'judicial', tribunal: 'trf5' }]; });
    assert.doesNotMatch(textos(vigiarDireitos(esc, { data: '2026-11-28' })), /presc-judicial/);
    const inc = novo(esc, 'inc', { beneficio: 'incapacidade' });
    atualizarCampos(inc, 'beneficio', { dib: '2026-08-10' });
    assert.match(textos(vigiarDireitos(esc, { data: '2026-11-27' })), /DCB ESTIMADA.*08\/12\/2026/);
    atualizarCampos(inc, 'beneficio', { dcb: '2026-12-05' });
    assert.match(textos(vigiarDireitos(esc, { data: '2026-11-27' })), /CESSA — .*prorrogação.*05\/12\/2026, faltam 8/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('direitos: BPC (revisão bienal, dispensa, CadÚnico 24 meses ou sem data) e procuração', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-dir-'));
  try {
    const p = novo(esc, 'bpc', { beneficio: 'bpc_loas' });
    let t = textos(vigiarDireitos(esc, { data: '2026-11-27' }));
    assert.match(t, /BPC sem a data da última atualização do CadÚnico/);
    atualizarCampos(p, 'beneficio', { dib: '2022-12-20', cadunico_atualizado_em: '2024-12-10' });
    t = textos(vigiarDireitos(esc, { data: '2026-11-27' }));
    assert.match(t, /revisão bienal do BPC.*20\/12\/2026/);
    assert.match(t, /CadÚnico fica DESATUALIZADO.*10\/12\/2026, faltam 13/);
    const q = novo(esc, 'bpc-dispensa', { beneficio: 'bpc_loas' });
    atualizarCampos(q, 'beneficio', { dib: '2022-12-21', dispensa_revisao: 'sim', cadunico_atualizado_em: '2026-01-10' });
    assert.doesNotMatch(textos(vigiarDireitos(esc, { data: '2026-11-28' })), /bpc-dispensa/);
    atualizarCampos(p, 'contrato', { procuracao_em: '2025-11-20' });
    assert.match(textos(vigiarDireitos(esc, { data: '2026-11-27' })), /procuração completa 12 meses.*não é prazo legal|procuração completa 12 meses/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('direitos: aposentadoria — data do cálculo chegando, só antes do protocolo', () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-dir-'));
  try {
    const p = novo(esc, 'apos', { etapa: 'calculo' });
    const calc = { reconhecido: { referencia: '2026-08-10', regras: [{ regra: 'art18_idade', nome: 'Idade (EC 103, art. 18)', cumpre: false, quando: '2026-12-20' }, { regra: 'art15_pontos', nome: 'Pontos', cumpre: false, quando: '2027-05-01' }] }, pretendido: { referencia: '2026-08-10', regras: [{ regra: 'art15_pontos', nome: 'Pontos', cumpre: false, quando: '2026-12-01' }] } };
    mkdirSync(join(p, 'adv'), { recursive: true });
    writeFileSync(join(p, 'adv', 'calculo.json'), JSON.stringify(calc));
    assert.deepEqual(dataDoDireito(calc).reconhecido, { data: '2026-12-20', regra: 'Idade (EC 103, art. 18)', ja: false });
    const t = textos(vigiarDireitos(esc, { data: '2026-11-27' }));
    assert.match(t, /passa a cumprir "Idade \(EC 103, art\. 18\)".*Com o tempo pretendido: 01\/12\/2026.*20\/12\/2026, faltam 23/);
    alterarCaso(p, (c) => { c.etapa = 'acompanhamento'; });
    assert.equal(vigiarDireitos(esc, { data: '2026-12-20' }).novos.length, 0);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('direitos: referencias/vigia.md repete DATAS_DO_DIREITO (fonte única)', () => {
  const md = readFileSync(join(RAIZ, 'referencias', 'vigia.md'), 'utf8');
  for (const [chave, d] of Object.entries(DATAS_DO_DIREITO)) assert.ok(md.includes(`| ${d.rotulo} | \`${chave}\` |`), `falta ${chave}`);
});
