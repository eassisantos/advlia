// Equipe de IA (pedido do dono, 04/12/2026: a experiência da página de agentes do LíderHub). A ficha de cada
// especialista sai dos arquivos do próprio plugin e a tela só mostra (nada é editado pelo painel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerEquipe, lerReferencia, frontmatter, partes } from '../../painel-web/servidor/equipe.mjs';
import { FRENTES } from '../../ferramentas/lib/escritorio/equipe.mjs';
import { fonteDoServidor } from '../dados/fonte-do-painel.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const AGENTES = readdirSync(join(RAIZ, 'agents')).filter((n) => n.endsWith('.md')).map((n) => n.replace(/\.md$/, ''));

test('Equipe de IA: uma ficha por agente, com modelo, ferramentas, frente, processos, conhecimento e ativação', () => {
  const eq = lerEquipe(RAIZ, { versao: '9.9.9' });
  assert.equal(eq.versao, '9.9.9');
  assert.deepEqual(eq.fichas.map((f) => f.id).sort(), [...AGENTES].sort());
  assert.ok(eq.protocolo.length > 500, 'regras comuns (protocolo-adv) vão junto');
  for (const f of eq.fichas) {
    assert.ok(f.descricao && !f.descricao.startsWith('ADV —'), `${f.id}: descrição sem o prefixo`);
    assert.ok(['haiku', 'sonnet', 'opus'].includes(f.modelo), `${f.id}: modelo`);
    assert.ok(f.ferramentas.includes('read_file'), `${f.id}: ferramentas`);
    assert.ok(f.instrucoes.length > 50, `${f.id}: instruções`);
    assert.ok(f.processos.length >= 1, `${f.id}: processos (seções ##)`);
    for (const r of f.conhecimento) assert.match(r.arquivo, /^[\w-]+\.md$/);
    assert.equal(f.frente?.nome, FRENTES.find((x) => x.agentes.includes(f.id))?.frente ?? undefined);
  }
  // Ninguém mostra o caminho interno do plugin; a triagem é chamada pelo método de triagem e pelas automações.
  assert.ok(!JSON.stringify(eq).includes('CLAUDE_PLUGIN_ROOT'));
  const triagem = eq.fichas.find((f) => f.id === 'triagem');
  assert.ok(triagem.ativacao.metodos.some((m) => m.id === 'triagem'));
  assert.ok(triagem.ativacao.automacao_etapas.length > 0);
  // Texto dos modelos usados vai junto (a prévia funciona no protótipo, sem servidor).
  for (const f of eq.fichas) for (const m of f.modelos) assert.doesNotMatch(m.arquivo, /LEIA-?ME|README/i, `${f.id}: LEIA-ME não é modelo`);
  for (const f of eq.fichas) for (const m of f.modelos) assert.ok(eq.modelos_texto[m.caminho], `${f.id}: texto de ${m.caminho}`);
  // "Lê:" quebra a linha no agente: vale o parágrafo inteiro, e só arquivos e pastas (sem comandos).
  assert.ok(triagem.le.includes('adv/cnis-rascunho.json') && triagem.le.includes('documentos/'), triagem.le.join(' '));
  for (const f of eq.fichas) for (const x of [...f.le, ...f.grava]) assert.doesNotMatch(x, /\s/, `${f.id}: ${x}`);
});

test('Equipe de IA: referência só de referencias/, com nome validado (sem caminho)', () => {
  assert.ok(lerReferencia(RAIZ, 'regras-de-aposentadoria.md')?.length > 100);
  for (const ruim of ['../package.json', 'a/b.md', '..md/x', '', null, 'regras-de-aposentadoria', 'x.md.js']) assert.equal(lerReferencia(RAIZ, ruim), null, String(ruim));
  assert.equal(lerReferencia(RAIZ, 'nao-existe.md'), null);
});

test('Equipe de IA: frontmatter com lista e corpo em partes', () => {
  const { meta, corpo } = frontmatter('---\nname: x\nmodel: opus\nskills:\n  - a\n  - b\n---\nTexto\n## Um\n1. a\n2. b\n## Dois\nlivre\n');
  assert.deepEqual(meta, { name: 'x', model: 'opus', skills: ['a', 'b'] });
  const p = partes(corpo);
  assert.equal(p.instrucoes, 'Texto');
  assert.deepEqual(p.processos.map((x) => [x.nome, x.etapas]), [['Um', 2], ['Dois', 0]]);
});

test('Equipe de IA: a tela segue o LíderHub (trilho com estado, Testar/Mapa, Avançado em 4 abas) e só lê', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const srv = fonteDoServidor();
  assert.match(srv, /caminho === '\/api\/equipe'/);
  assert.match(srv, /caminho === '\/api\/equipe\/referencia'/);
  for (const t of ["t: 'Testar'", "t: 'Respostas'", "t: 'Modelos e mensagens'", "t: 'Integrações'", "t: 'Ativação'", "t: 'Execuções e feedback'"]) assert.ok(app.includes(t), t);
  assert.match(app, /\[\['geral', 'Geral'\], \['processos', 'Processos'\], \['conhecimento', 'Conhecimento'\], \['propriedades', 'Propriedades'\]\]/);
  assert.match(app, /\[\['testar', 'Testar'\], \['mapa', 'Mapa'\]\]/);
  // Só leitura: nenhuma rota de gravação de agente.
  assert.doesNotMatch(srv, /\/api\/equipe\/(gravar|salvar|publicar)/);
  // A versão na pílula é a do plugin, com a explicação de que todos mudam juntos.
  assert.match(app, /const DICA_VERSAO = 'A versão do plugin ADV instalada/);
  // Servidor iniciado antes da tela (rota ausente): explica e pede para reiniciar, sem repetir o aviso a cada redesenho.
  assert.match(app, /reinicie o painel \(pare e rode de novo o mesmo comando\)/);
  // A ficha rola dentro do conteúdo (antes a página inteira rolava e passava por baixo da barra do celular).
  assert.match(readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8'), /\[data-slot="agent-shell"\] \{ flex: 1 1 0; min-height: 0; overflow-y: auto;/);
});

test('Menus recolhíveis (pedido do dono, 04/12/2026): coluna da seção e trilho de tópicos viram faixa de ícones, guardado no navegador', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(app, /localStorage\.getItem\('adv-coluna-recolhida'\) === '1'/);
  assert.match(app, /localStorage\.getItem\('adv-topicos-recolhidos'\) === '1'/);
  assert.match(app, /\['\[', 'Recolher ou abrir o menu da seção'\]/);
  assert.match(app, /if \(e\.key === '\[' && innerWidth >= 768/);
  // Recolhida, o nome vai na dica (title) e o item sem ícone mostra a inicial.
  assert.match(app, /title: colunaRecolhida\(\) \? i\.nome : null/);
  assert.match(app, /slot: 'section-item-letra'/);
  // A largura recolhida é só da coluna do menu: --coluna (usada pelo relatório do funil) não muda.
  assert.match(css, /grid-template-columns: var\(--trilho\) var\(--coluna-menu, var\(--coluna\)\) minmax\(0, 1fr\)/);
  assert.match(css, /\[data-slot="app-frame"\]\[data-coluna-recolhida\] \{ --coluna-menu: 56px; \}/);
});
