// Dados abertos: leitor de CSV (aspas, vírgula e quebra de linha dentro do campo, BOM), busca nos temas do STJ
// (número, termos sem acento, só previdenciários, link oficial) e município pelo CEP (ViaCEP + IBGE simulados).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerCsv } from '../../ferramentas/lib/nucleo/csv.mjs';
import { buscarTemas, municipioPorCep } from '../../ferramentas/lib/fontes/abertos.mjs';
import { VIACEP_URL, IBGE_LOCALIDADES_URL, STJ_CKAN_URL } from '../../ferramentas/lib/fontes/apis.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('csv: aspas, vírgula, aspas dobradas e quebra de linha dentro do campo; BOM e CRLF', () => {
  const t = '﻿numeroPrecedente,situacao,teseFirmada,Assuntos\r\n642,Trânsito em Julgado,"O segurado especial deve estar trabalhando no campo, ""no período imediatamente anterior""\nao requerimento",DIREITO PREVIDENCIÁRIO\r\n995,Acórdão Publicado,,DIREITO PREVIDENCIÁRIO\r\n\r\n';
  const r = lerCsv(t);
  assert.equal(r.length, 2);
  assert.equal(r[0].teseFirmada, 'O segurado especial deve estar trabalhando no campo, "no período imediatamente anterior"\nao requerimento');
  assert.equal(r[1].numeroPrecedente, '995');
});

test('temas do STJ: por número, por termos sem acento, só previdenciários; com o link oficial', () => {
  const temas = [
    { numeroPrecedente: '642', situacao: 'Trânsito em Julgado', questaoSubmetidaAJulgamento: 'Aposentadoria rural por idade: período imediatamente anterior', teseFirmada: 'O segurado especial…', Assuntos: 'DIREITO PREVIDENCIÁRIO - Aposentadoria' },
    { numeroPrecedente: '1007', situacao: 'Trânsito em Julgado', questaoSubmetidaAJulgamento: 'Híbrida: tempo rural remoto', teseFirmada: '', Assuntos: 'DIREITO PREVIDENCIÁRIO' },
    { numeroPrecedente: '1270', situacao: 'Trânsito em Julgado', questaoSubmetidaAJulgamento: 'Remição da pena por estudo, área rural', teseFirmada: '', Assuntos: 'DIREITO PENAL' },
  ];
  assert.deepEqual(buscarTemas(temas, { termo: 'rural', previdenciario: true }).map((t) => t.tema), [1007, 642]);
  assert.deepEqual(buscarTemas(temas, { termo: 'hibrida' }).map((t) => t.tema), [1007]);
  assert.deepEqual(buscarTemas(temas, { termo: 'rural' }).map((t) => t.tema), [1270, 1007, 642]);
  const [t] = buscarTemas(temas, { tema: 642 });
  assert.equal(t.link, 'https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=642&cod_tema_final=642');
});

test('município pelo CEP: ViaCEP e IBGE simulados; CEP inválido e inexistente', async () => {
  const buscar = async (url) => ({
    ok: true, status: 200,
    text: async () => JSON.stringify(url.startsWith(VIACEP_URL)
      ? (url.includes('99999999') ? { erro: true } : { localidade: 'Cidade Exemplo', uf: 'UF', ibge: '1234567', logradouro: 'Rua Fictícia', bairro: 'Centro' })
      : { microrregiao: { nome: 'Micro Exemplo', mesorregiao: { nome: 'Meso Exemplo' } } }),
  });
  const r = await municipioPorCep('01001-000', { buscar });
  assert.deepEqual(r, { cep: '01001-000', logradouro: 'Rua Fictícia', bairro: 'Centro', municipio: 'Cidade Exemplo', uf: 'UF', ibge: '1234567', mesorregiao: 'Meso Exemplo', microrregiao: 'Micro Exemplo' });
  await assert.rejects(() => municipioPorCep('123', { buscar }), /CEP inválido/);
  await assert.rejects(() => municipioPorCep('99999-999', { buscar }), /não encontrado/);
});

test('dados abertos: endpoints em referencias/apis.md (fonte única)', () => {
  const md = readFileSync(join(RAIZ, 'referencias', 'apis.md'), 'utf8');
  for (const u of [VIACEP_URL, IBGE_LOCALIDADES_URL, STJ_CKAN_URL]) assert.ok(md.includes(u), `${u} fora de referencias/apis.md`);
});
