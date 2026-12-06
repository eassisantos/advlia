// Guias de configuração das APIs: toda API e toda variável do arquivo das chaves tem explicação, e todo link é https.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APIS_DO_ARQUIVO } from '../../ferramentas/lib/atendimento/chaves.mjs';
import { GUIAS_APIS, CANAIS_WHATSAPP, LINKS_CONFERIDOS_EM } from '../../ferramentas/lib/atendimento/guias-de-apis.mjs';

test('toda API do arquivo das chaves tem guia, e nenhum guia sobra', () => {
  const apis = APIS_DO_ARQUIVO.map((a) => a.api);
  for (const a of apis) assert.ok(GUIAS_APIS[a], `sem guia: ${a}`);
  for (const g of Object.keys(GUIAS_APIS)) assert.ok(apis.includes(g), `guia sem API: ${g}`);
});

test('cada guia explica para que serve, os passos e todas as variáveis, e só essas', () => {
  for (const a of APIS_DO_ARQUIVO) {
    const g = GUIAS_APIS[a.api];
    assert.ok(g.para?.length > 20, `${a.api}: para que serve`);
    assert.ok(Array.isArray(g.passos) && g.passos.length >= 1, `${a.api}: passos`);
    assert.deepEqual(Object.keys(g.variaveis).sort(), [...a.variaveis].sort(), `${a.api}: variáveis`);
    for (const [n, t] of Object.entries(g.variaveis)) assert.ok(t.length > 10, `${a.api}: ${n} sem explicação`);
  }
});

test('links oficiais: https, com texto, sem repetir dentro do guia', () => {
  for (const [api, g] of Object.entries(GUIAS_APIS)) {
    const urls = g.links.map((l) => l.url);
    assert.equal(new Set(urls).size, urls.length, `${api}: link repetido`);
    for (const l of g.links) {
      assert.match(l.url, /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//, `${api}: ${l.url}`);
      assert.ok(l.texto.length > 3, `${api}: link sem texto`);
    }
  }
  assert.match(LINKS_CONFERIDOS_EM, /^\d{2}\/\d{2}\/\d{4}$/);
});

test('nenhum guia carrega cara de chave (só texto e endereço público)', () => {
  const tudo = JSON.stringify({ GUIAS_APIS, CANAIS_WHATSAPP });
  assert.doesNotMatch(tudo, /sk-ant-[A-Za-z0-9_-]{8,}|EAA[A-Za-z0-9]{20,}|1\/\/[A-Za-z0-9_-]{10,}|AIza[0-9A-Za-z_-]{20,}/);
});

test('tabela de canais do WhatsApp: oficial x não oficial, linhas completas', () => {
  assert.equal(CANAIS_WHATSAPP.colunas.length, 2);
  for (const l of CANAIS_WHATSAPP.linhas) assert.equal(l.length, 3, l[0]);
  const rotulos = CANAIS_WHATSAPP.linhas.map((l) => l[0]);
  for (const r of ['Janela de 24 h', 'Modelos aprovados', 'Grupos', 'Risco']) assert.ok(rotulos.includes(r), r);
  assert.ok(CANAIS_WHATSAPP.recomendacao.includes('2 números'));
});
