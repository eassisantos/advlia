// Funções do painel web que saíram do app.js para painel-web/publico/util.js (lote 4 da modularização, 06/12/2026):
// sem estado, sem DOM e sem rede, por isso rodam no Node. Valores inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fonte = readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8');
const ctx = {};
vm.runInNewContext(fonte, ctx);   // sem window, document nem location: se precisar de algum, falha aqui
const U = ctx.AdvUtil;

test('util.js não toca estado, documento nem navegador (por isso roda no Node)', () => {
  const sem = fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(sem, /(?<![\w$.])(?:document|localStorage|sessionStorage|location|history|matchMedia|fetch)\b/);
  const semTexto = sem.replace(/`(?:\\.|[^`\\])*`/g, (m) => [...m.matchAll(/\$\{([^}]*)\}/g)].map((x) => x[1]).join(' ')).replace(/(['"])(?:\\.|(?!\1)[^\\])*\1/g, '""');
  assert.doesNotMatch(semTexto, /(?<![\w$.])(?:D|N|E|LIA)(?=[.\[?])/, 'util.js lê o estado do painel (D, N, E ou LIA)');
  assert.ok(Object.keys(U).length > 100, 'AdvUtil exporta o que o app.js desestrutura');
});

test('datas e números', () => {
  assert.equal(U.curta('2026-12-06'), '06/12');
  assert.equal(U.dataBR('2026-12-06'), '06/12/2026');
  assert.equal(U.dataBR(''), '');
  assert.equal(U.somaDias('2026-12-30', 3), '2027-01-02');
  assert.equal(U.pct(1, 4), '25%');
  assert.equal(U.pct(1, 0), '—');
  assert.equal(U.emDias(1), '1 dia');
  assert.equal(U.emDias(3), '3 dias');
  assert.equal(U.emDias('—'), '—');
  assert.equal(U.semNumero(null), true);
  assert.equal(U.semNumero(0), false);
  assert.equal(U.usd(1.5), 'US$ 1,50');
  assert.equal(U.usd(null), '');
  assert.match(U.reais(1234.5).replace(/\s/g, ' '), /^R\$ 1\.234,50$/);
  assert.match(U.reaisCurto(2500).replace(/\s/g, ' '), /^R\$ 2,5 mil$/);
});

test('textos', () => {
  assert.equal(U.capitalizar('contrato'), 'Contrato');
  assert.equal(U.minuscula('Contrato'), 'contrato');
  assert.equal(U.comFalta('falta a imagem.'), 'Falta a imagem');
  assert.equal(U.comFalta('A imagem'), 'Falta: a imagem');
  assert.equal(U.aspas('diz "oi"'), `"diz 'oi'"`);
});

test('filtros da URL: codificar e decodificar voltam ao mesmo valor', () => {
  const f = { etapa: ['triagem', 'calculo'], urgencia: [''], vazio: [] };
  const cod = U.codFiltros(f);
  assert.equal(cod, 'etapa:triagem,calculo;urgencia:~');
  assert.deepEqual(JSON.parse(JSON.stringify(U.decFiltros(cod))), { etapa: ['triagem', 'calculo'], urgencia: [''] });
});

test('o que o app.js desestrutura existe em AdvUtil (nada falta nem sobra)', () => {
  const app = readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8');
  const m = app.match(/^  const \{ ([^}]+) \} = AdvUtil;$/m);
  assert.ok(m, 'o app.js recebe AdvUtil');
  const pedidos = m[1].split(', ').map((x) => x.trim());
  assert.deepEqual(pedidos.filter((n) => !(n in U)), [], 'nomes pedidos que o util.js não exporta');
  assert.deepEqual(Object.keys(U).filter((n) => !pedidos.includes(n)), [], 'nomes exportados que o app.js não usa');
});

test('lote 5: nomes e campos (semFict, iniciais, loginDoNome, nomeCampo, cpfValidoTela)', () => {
  assert.equal(U.semFict('Maria Souza (fictício)'), 'Maria Souza');
  assert.equal(U.iniciais('Maria Souza (teste)'), 'MS');
  assert.equal(U.iniciais(''), '?');
  assert.match(U.loginDoNome('João da Silva (fictício)'), /^[a-z.]+$/);
  assert.equal(U.cpfValidoTela('529.982.247-25'), true);
  assert.equal(U.cpfValidoTela('111.111.111-11'), false);
  assert.equal(U.rotuloLacuna('[lacuna: data do parto]'), 'data do parto');
  assert.equal(U.comTimbrado('caso/ficha'), false);
  assert.equal(U.mascararDado('12345678'), '••••••78');
  assert.equal(U.nomeArq('adv/peticao.md'), 'peticao.md');
  assert.equal(typeof U.nomeCampo('cliente.nome'), 'string');
});

test('iniciais ignoram o parêntese e a pontuação; toda seção do trilho tem sugestões próprias da Lia (07/12/2026)', () => {
  assert.equal(U.iniciais('Equipe (teste, fictício)'), 'EQ');
  assert.equal(U.iniciais('Maria Souza (fictício)'), 'MS');
  assert.equal(U.iniciais('Ana'), 'AN');
  assert.equal(U.iniciais(''), '?');
  for (const s of ['escritorio', 'caso', 'casos', 'documentos', 'prazos', 'atendimento', 'aprovacoes', 'operacoes', 'equipe', 'marketing', 'config']) {
    const l = U.SUGESTOES_LIA[s];
    assert.equal(l?.length, 4, s);
    for (const [rotulo, icone, pergunta] of l) assert.ok(rotulo && icone && pergunta.endsWith('?') || pergunta.endsWith('.'), `${s}: ${rotulo}`);
  }
  assert.notDeepEqual(U.SUGESTOES_LIA.casos, U.SUGESTOES_LIA.escritorio);
});
