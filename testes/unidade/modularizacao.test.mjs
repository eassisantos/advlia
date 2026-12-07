// Modularização (0.145.0): as rotas e as ações do painel e as partes de caso.mjs e marketing.mjs moram em arquivos
// próprios. Cada um carrega sozinho (um ciclo de import que leia valor no carregamento falharia aqui) e as fachadas
// continuam exportando tudo o que exportavam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const mjs = (pasta) => readdirSync(join(RAIZ, pasta)).filter((n) => n.endsWith('.mjs')).map((n) => join(pasta, n));

test('cada módulo da divisão carrega sozinho', async () => {
  const lib = 'ferramentas/lib/escritorio';
  const arquivos = [...mjs('painel-web/servidor/rotas'), ...mjs('painel-web/servidor/acoes'),
    ...['caso-revisao', 'caso-painel', 'marketing-equipe', 'marketing-geracao'].map((n) => `${lib}/${n}.mjs`)];
  assert.ok(arquivos.length >= 13, arquivos.join(', '));
  for (const a of arquivos) await assert.doesNotReject(import(pathToFileURL(join(RAIZ, a)).href), a);
});

test('caso.mjs e marketing.mjs reexportam as partes; servidor.mjs e acoes.mjs mantêm os exports', async () => {
  const imp = (a) => import(pathToFileURL(join(RAIZ, a)).href);
  for (const [fachada, partes] of [['caso', ['caso-revisao', 'caso-painel']], ['marketing', ['marketing-equipe', 'marketing-geracao']]]) {
    const f = await imp(`ferramentas/lib/escritorio/${fachada}.mjs`);
    for (const p of partes) for (const nome of Object.keys(await imp(`ferramentas/lib/escritorio/${p}.mjs`))) assert.ok(nome in f, `${fachada}.mjs sem ${nome}`);
  }
  const caso = await imp('ferramentas/lib/escritorio/caso.mjs');
  for (const n of ['ETAPAS', 'AGENTES_REVISADOS', 'CRITERIOS_REVISAO', 'verificarCaso', 'montarPainel', 'lerVeredito']) assert.ok(n in caso, n);
  const mkt = await imp('ferramentas/lib/escritorio/marketing.mjs');
  for (const n of ['SERVICOS', 'TAREFAS_EQUIPE', 'GERACAO', 'gerarPacote', 'gerarMidia']) assert.ok(n in mkt, n);
  const srv = await imp('painel-web/servidor.mjs');
  for (const n of ['criarServidor', 'conferirEscritorio', 'PORTA_PADRAO', 'CSP', 'pedidoLocal']) assert.ok(n in srv, n);
  const ac = await imp('painel-web/servidor/acoes.mjs');
  for (const n of ['criarAcoes', 'ROTINAS_RODAR', 'TEMPO_ROTINA_MS', 'ETAPAS_NOVO_EQUIPE', 'GRUPOS_EDITAVEIS']) assert.ok(n in ac, n);
});
