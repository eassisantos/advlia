// Protótipo da fase 0 do painel web (painel-web/prototipo/): os nomes na tela repetem as listas da lib/, todo dado é
// fictício, os tokens passam no contraste nos dois temas e o index.html gerado está em dia com a fonte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ETAPAS, BENEFICIOS, TIPOS_AGENDA, DESFECHOS } from '../../ferramentas/lib/escritorio/caso.mjs';
import { FASES } from '../../ferramentas/lib/atendimento/regras.mjs';
import { montar, dadosComHash } from '../../painel-web/prototipo/fonte/gerar.mjs';
import { PORTOES as PORTOES_LIB } from '../../ferramentas/lib/escritorio/painel-web.mjs';
import { PRAZOS_COMUNS } from '../../ferramentas/lib/escritorio/prazos.mjs';
import { fonteDoServidor, fonteDasAcoes } from '../dados/fonte-do-painel.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PROTO = join(RAIZ, 'painel-web', 'prototipo');
const ler = (p) => readFileSync(join(PROTO, p), 'utf8');
const N = JSON.parse(readFileSync(join(RAIZ, 'painel-web', 'publico', 'nomes.json'), 'utf8'));
const D = dadosComHash();

test('painel web: index.html está em dia com a fonte (rode node painel-web/prototipo/fonte/gerar.mjs)', () => {
  assert.equal(ler('index.html'), montar());
});

test('painel web: etapas, benefícios e fases do WhatsApp repetem a lib/, na mesma ordem', () => {
  assert.deepEqual(Object.keys(N.ETAPAS), ETAPAS);
  assert.deepEqual(Object.keys(N.BENEFICIOS), BENEFICIOS);
  assert.deepEqual(Object.keys(N.FASES_WA), FASES);
  assert.deepEqual(Object.fromEntries(Object.entries(N.DESFECHOS).map(([k, v]) => [k, v.tipo])), DESFECHOS);
});

test('painel web: os prazos comuns do "Lançar prazo" repetem PRAZOS_COMUNS da lib/ (dias, contagem, justiça e fonte), na mesma ordem', () => {
  assert.deepEqual(Object.keys(N.PRAZOS), Object.keys(PRAZOS_COMUNS));
  for (const [k, p] of Object.entries(PRAZOS_COMUNS)) {
    const { nome, ...resto } = N.PRAZOS[k];
    assert.ok(nome, `${k} sem nome`);
    assert.deepEqual(resto, { dias: p.dias, contagem: p.contagem, justica: p.justica, fonte: p.fonte }, k);
  }
});

test('painel web: os cartões de benefício do Novo caso cobrem cada benefício da lib/ com ícone e "quando usar"', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const bloco = /const BEN_INFO = \{([\s\S]*?)\n {2}\};/.exec(app)[1];
  const chaves = [...bloco.matchAll(/(\w+): \['([a-z-]+)', '([^']+)'\]/g)].map((m) => m[1]);
  assert.deepEqual(chaves, BENEFICIOS);
  const icones = JSON.parse(readFileSync(join(RAIZ, 'painel-web', 'publico', 'icones.json'), 'utf8'));
  for (const m of bloco.matchAll(/\['([a-z-]+)', '/g)) assert.ok(icones[m[1]], `ícone ${m[1]} fora de icones.json`);
});

test('painel web: os blocos do Kanban cobrem cada etapa uma vez, em ordem', () => {
  assert.deepEqual(N.BLOCOS.flatMap((b) => b.etapas), ETAPAS);
});

test('painel web: os portões são os de referencias/escritorio.md (viabilidade 1, estratégia 2, revisão 3)', () => {
  const ref = readFileSync(join(RAIZ, 'referencias', 'escritorio.md'), 'utf8');
  const daRef = Object.fromEntries([...ref.matchAll(/\| `([a-z]+)` \|[^\n]*\*\*portão (\d)\*\*/g)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(Object.fromEntries(Object.entries(N.PORTOES).map(([e, p]) => [e, p.numero])), daRef);
  assert.deepEqual(PORTOES_LIB, daRef, 'PORTOES de lib/escritorio/painel-web.mjs');
});

test('painel web: compromissos são os da lib/, na mesma ordem (motivos da fila: teste nomes)', () => {
  assert.deepEqual(Object.keys(N.COMPROMISSOS), TIPOS_AGENDA);
});

test('painel web: dados só fictícios e coerentes com as listas', () => {
  const ficticio = /\((fictício|teste)\)$/;
  for (const c of D.casos) {
    assert.match(c.apelido, ficticio, `caso ${c.id} sem marca de fictício`);
    assert.ok(ETAPAS.includes(c.etapa), `${c.id}: etapa ${c.etapa}`);
    assert.ok(BENEFICIOS.includes(c.beneficio), `${c.id}: benefício ${c.beneficio}`);
    if (c.aprovacao) assert.ok(D.aprovacoes.some((a) => a.id === c.aprovacao), `${c.id}: aprovação ${c.aprovacao}`);
    if (c.contato) assert.ok(D.contatos.some((k) => k.id === c.contato), `${c.id}: contato ${c.contato}`);
  }
  for (const k of D.contatos) {
    assert.match(k.nome, ficticio, `contato ${k.id} sem marca de fictício`);
    assert.ok(FASES.includes(k.fase), `${k.id}: fase ${k.fase}`);
    if (k.caso) assert.ok(D.casos.some((c) => c.id === k.caso), `${k.id}: caso ${k.caso}`);
  }
  for (const a of D.aprovacoes) {
    assert.match(a.quem, ficticio);
    for (const f of a.arquivos) { assert.match(f.texto, /fictício, protótipo/, `${a.id}/${f.nome}`); assert.match(f.sha256, /^[0-9a-f]{64}$/); }
    assert.match(a.pacote, /^[0-9a-f]{64}$/);
  }
  assert.doesNotMatch(JSON.stringify(D), /\d{3}\.\d{3}\.\d{3}-\d{2}/, 'nada com cara de CPF');
});

// Contraste WCAG 2.1: as variações -tint e -soft são color-mix(in srgb) sobre --painel, refeitas aqui.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const razao = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mistura = (a, p, b) => a.map((v, i) => v * p + b[i] * (1 - p));
function tema(css, seletor) {
  const bloco = new RegExp(`${seletor.replace(/[[\]"=]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css)[1];
  return Object.fromEntries([...bloco.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], hex(m[2])]));
}
const tokens = readFileSync(join(RAIZ, 'painel-web', 'publico', 'tokens.css'), 'utf8');
const claro = tema(tokens, ':root');
const TEMAS = { claro, escuro: { ...claro, ...tema(tokens, ':root[data-tema="escuro"]') } };
for (const [nome, t] of Object.entries(TEMAS)) {
  test(`painel web: contraste dos tokens no tema ${nome}`, () => {
    const falhas = [];
    const conf = (f, fundo, cf, cb, min) => { const r = razao(cf, cb); if (r < min) falhas.push(`${f}/${fundo} ${r.toFixed(2)} < ${min}`); };
    for (const fundo of ['painel', 'fundo', 'elevado', 'casca', 'selecionado']) for (const f of ['texto', 'texto-suave']) conf(f, fundo, t[f], t[fundo], 4.5);
    conf('sobre-primaria', 'primaria', t['sobre-primaria'], t.primaria, 4.5);
    conf('borda-forte', 'painel', t['borda-forte'], t.painel, 3);
    conf('foco', 'fundo', t.foco, t.fundo, 3);
    // Áreas com fundo próprio (contraste entre as áreas, 02/12/2026): texto legível em cada uma.
    for (const fundo of ['coluna-fundo', 'quadro', 'cabeca-tabela']) for (const f of ['texto', 'texto-suave']) conf(f, fundo, t[f], t[fundo], 4.5);
    conf('trilho-texto', 'trilho-fundo', t['trilho-texto'], t['trilho-fundo'], 4.5);
    conf('trilho-texto-ativo', 'trilho-hover', t['trilho-texto-ativo'], t['trilho-hover'], 4.5);
    conf('trilho-texto-ativo', 'trilho-ativo', t['trilho-texto-ativo'], t['trilho-ativo'], 4.5);
    conf('primaria', 'painel', t.primaria, t.painel, 4.5);
    conf('primaria', 'selecionado', t.primaria, t.selecionado, 3);
    for (const e of ['urgente', 'pendente', 'assinado', 'novo']) {
      const ink = t[`${e}-ink`];
      conf(`${e}-ink`, 'painel', ink, t.painel, 4.5);
      conf(`${e}-ink`, `${e}-tint`, ink, mistura(ink, 0.15, t.painel), 4.5);
      conf(`${e}-ink`, `${e}-soft`, ink, mistura(ink, 0.06, t.painel), 4.5);
      conf('texto', `${e}-tint`, t.texto, mistura(ink, 0.15, t.painel), 4.5);
      conf('texto-suave', `${e}-soft`, t['texto-suave'], mistura(ink, 0.06, t.painel), 4.5);
    }
    assert.deepEqual(falhas, []);
  });
}

test('painel web: servidor do protótipo só responde em 127.0.0.1, salvo --rede', () => {
  const s = ler('servir.mjs');
  assert.match(s, /const host = rede \? '0\.0\.0\.0' : '127\.0\.0\.1'/);
  assert.doesNotMatch([readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n'), /innerHTML|outerHTML|insertAdjacentHTML/);
});

test('painel web: a régua "até onde a assistente vai" repete as fases e a lista de passagem para pessoa de referencias/whatsapp.md', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const bloco = /const DEGRAUS_ASSISTENTE = \[([\s\S]*?)\n  \];/.exec(app)[1];
  const fases = [...bloco.matchAll(/fases: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]));
  assert.deepEqual(fases, Object.keys(N.FASES_WA));
  const ref = readFileSync(join(RAIZ, 'referencias', 'whatsapp.md'), 'utf8');
  const secao = /## Passa para uma pessoa quando[^\n]*\n([\s\S]*?)\n## /.exec(ref)[1];
  const daRef = [...secao.matchAll(/^- `([a-z_]+)`/gm)].map((m) => m[1]);
  const doApp = [.../const MOTIVOS_HANDOFF = \[([^\]]*)\]/.exec(app)[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  assert.deepEqual(doApp, daRef);
  for (const m of doApp) assert.ok(N.MOTIVOS[m], `motivo ${m} em nomes.json`);
});

test('painel web: todo ícone que a tela pede está em icones.json (senão o botão fica vazio, como o Reduzir em 02/12/2026)', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const icones = JSON.parse(readFileSync(join(RAIZ, 'painel-web', 'publico', 'icones.json'), 'utf8'));
  const pedidos = new Set([...app.matchAll(/icone\('([a-z0-9-]+)'/g), ...app.matchAll(/icone: '([a-z0-9-]+)'/g),
    // barra do editor de modelo: fer('Rótulo', 'ícone', …); selos: ['Texto', 'estado', 'ícone']
    ...app.matchAll(/fer\('[^']+', '([a-z0-9-]+)'/g), ...(/const ORIGEM_MODELO = \{[^\n]+/.exec(app)?.[0] || '').matchAll(/'([a-z0-9-]+)'\]/g)].map((m) => m[1]));
  for (const m of app.matchAll(/'(minimize-2|maximize-2)'/g)) pedidos.add(m[1]);
  const faltam = [...pedidos].filter((n) => !icones[n]);
  assert.deepEqual(faltam, []);
  const s = fonteDoServidor();
  assert.match(s, /const paginaApp = \(\) =>/, 'a página (com o sprite) é montada a cada acesso, junto do app.js lido do disco');
});

test('painel web: a releitura de 30 s só redesenha quando o escritório mudou (sem contar atualizado_em) e mantém a vista', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  // Conversas relê a cada 10 s (várias pessoas assumindo); as outras telas seguem em 30 s.
  assert.match(app, /if \(!conversas && Date\.now\(\) - ultimaLeitura < 29_000\) return;/);
  assert.match(app, /\}, 10_000\);/);
  assert.match(app, /atualizado_em: null \}/, 'o carimbo da leitura muda sempre: fica fora da comparação');
  assert.match(app, /if \(!forcar && !mudou && falhaAntes === E\.falhaLeitura\) return;/, 'sem novidade, a tela não é refeita');
  assert.match(app, /function revalidar\(/, 'o caso e a conversa abertos são relidos por trás, sem esqueleto');
  assert.match(app, /function guardarVista\(/, 'quando redesenha, rolagem e tópicos abertos voltam ao lugar');
});

test('painel web: clicar fora fecha a janela como o Esc (dispara o mesmo cancel; toque começa e termina fora; só modais)', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  assert.match(app, /const janelaModal = \(t\) => t instanceof HTMLDialogElement && t\.open && t\.matches\(':modal'\);/);
  assert.match(app, /document\.addEventListener\('pointerdown', \(e\) => \{ toqueFora = janelaModal\(e\.target\) && foraDaJanela\(e\.target, e\)/);
  assert.match(app, /if \(d\.dispatchEvent\(new Event\('cancel', \{ cancelable: true \}\)\)\) d\.close\(\);/, 'o cancel de cada janela decide (rascunho, gaveta)');
  // Cada janela modal trata o cancel (o Esc e o clique fora seguem o mesmo caminho).
  for (const slot of ['sheet', 'painel-ajuste']) assert.match(app, new RegExp(`slot: '${slot}'`));
  assert.ok((app.match(/addEventListener\('cancel'/g) || []).length >= 4);
});

test('painel web: o sino avisa "Pedido para você" (devolução ou pedido no seu nome) e "Automação pausada" (só a advogada)', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  assert.match(app, /\{ id: 'pedido', nome: 'Pedido para você'/);
  assert.match(app, /\{ id: 'automacao', nome: 'Automação pausada'[^\n]*soAdvogada: true \}/);
  assert.match(app, /pedido: \(D\.pedidos \|\| \[\]\)\.filter\(\(p\) => p\.pessoa && semFict\(p\.pessoa\) === semFict\(D\.usuario\?\.nome\)\)/);
  for (const t of ['pedido', 'automacao']) assert.match(app, new RegExp(`if \\(n\\.tipo === '${t}'\\)`), `texto do aviso ${t}`);
});

test('painel web: toda peça (data-slot) tem estilo, menos os invólucros conhecidos (auditoria visual de 03/12/2026: a tabela das Rotinas não tinha nenhum)', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  const INVOLUCROS = ['topico-titulo', 'arquivo-json', 'exec-detalhe', 'lia-sugestoes-bloco', 'lia-recentes', 'lia-raciocinio', 'lia-anexo-nome', 'contador-vivo', 'alertas-vivo', 'textarea'];
  const sem = [...new Set([...app.matchAll(/slot: '([a-z0-9-]+)'/g)].map((m) => m[1]))].filter((s) => !css.includes(`"${s}"`) && !INVOLUCROS.includes(s));
  assert.deepEqual(sem, []);
  // O rodapé dos ajustes é fixo (sticky) uma vez só: repetido no fim do arquivo, desfazia o "static" do celular.
  assert.equal(css.match(/\[data-slot="settings-pe"\] \{ position: sticky/g).length, 1);
  // A dica abre para a esquerda perto da borda (o balão passava da tela).
  assert.match(css, /\[data-slot="dica"\]\[data-a-esquerda\] \[role="tooltip"\]/);
  assert.match(app, /toggleAttribute\('data-a-esquerda'/);
});

test('Operações (decisão do dono, 03/12/2026): seção no trilho com Agora, Rotinas, Execuções e Lixeira; saíram de Ajustes e o endereço antigo troca de lugar', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  assert.match(app, /\{ id: 'operacoes', nome: 'Gestão', soLargo: true, icone: 'activity'/);
  // Equipe de IA (04/12/2026): Especialistas, Execuções e Automações saíram de Gestão; o endereço antigo troca de lugar.
  assert.match(app, /\{ id: 'equipe', nome: 'Equipe de IA'/);
  assert.match(app, /location\.hash\.replace\('#\/operacoes\/', '#\/equipe\/'\)/);
  for (const rota of ['escritorio/producao', 'atendimento/relatorio', 'escritorio/ia']) assert.ok(app.includes(`rota: '${rota}'`), `Gestão mostra ${rota}`);
  for (const id of ['agora', 'rotinas', 'execucoes', 'lixeira']) assert.match(app, new RegExp(`\\{ id: '${id}', nome: '[^']+', icone: '[a-z-]+'`));
  assert.doesNotMatch(app, /nome: 'Acompanhar'/, 'Rotinas, Execuções e Lixeira não ficam mais em Ajustes');
  assert.match(app, /location\.hash\.replace\('#\/config\/', '#\/operacoes\/'\)/);
  assert.doesNotMatch(app, /Ajustes › (Lixeira|Execuções|Rotinas)/, 'textos apontam para Operações');
  assert.match(app, /function problemasDeOperacao\(\)/);
});

test('Documentos (decisão do dono, 03/12/2026): seção no trilho depois de Casos; Modelos e Contratos vieram de Casos e o endereço antigo troca de lugar', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  assert.match(app, /\{ id: 'documentos', nome: 'Documentos', icone: 'files'/);
  assert.ok(app.indexOf("{ id: 'documentos', nome: 'Documentos'") > app.indexOf("{ id: 'casos', nome: 'Casos'") && app.indexOf("{ id: 'documentos', nome: 'Documentos'") < app.indexOf("{ id: 'prazos', nome: 'Prazos'"));
  for (const id of ['organizar', 'faltando', 'todos', 'modelos', 'contratos']) assert.match(app, new RegExp(`\\{ id: '${id}', nome: '[^']+', icone:`));
  assert.match(app, /\{ itens: \[\{ id: 'todos', nome: 'Casos ativos', icone: 'list', n: ativos\(\)\.length \},\n\s*\{ id: 'funil'/, 'Casos fica só com a lista e o funil, num grupo');
  assert.match(app, /#\\\/casos\\\/\(documentos\|contratos\|modelos\)/);
  assert.doesNotMatch(app, /'#\/casos\/modelos'|`casos\/modelos\/editar/);
});

test('Lista de casos (04/12/2026, referencia-ui/22): teclado entre as linhas, foco volta à linha, alça anuncia limites, rolagem preservada, moldura no quadro', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  for (const tecla of ['ArrowDown', 'ArrowUp', 'Home', 'End']) assert.ok(app.includes(`${tecla}: tr`), `tecla ${tecla}`);
  assert.match(app, /E\.voltarAoCaso = k\.id/);
  assert.match(app, /'aria-valuemin': '70', 'aria-valuemax': '600'/);
  assert.match(app, /E\.rolagemLista = quadro \?/);
  assert.match(css, /table\[data-lista-casos\] tbody tr:focus-visible > td \{/);
  assert.match(css, /border: 1px solid var\(--borda\); border-radius: var\(--raio-g\); \}/);
});

test('Colunas ajustáveis em todas as tabelas (04/12/2026): alça acessível, guardada por tela, clique duplo volta ao automático', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(app, /function ajustarColunas\(raiz, tela\)/);
  assert.match(app, /ajustarColunas\(main, tela\);/);
  assert.match(app, /ajustarColunas\(folha, /);
  assert.match(app, /adv-colunas-tabela:/);
  assert.match(app, /addEventListener\('dblclick'/);
  assert.match(css, /table\[data-ajustavel\]\[data-larguras-fixas\] \{ table-layout: fixed;/);
  assert.match(css, /table\[data-ajustavel\] th \[data-slot="record-table-resize-handle"\] \{ right: 0; \}/);
});

test('Acabamento dos quadros de tabela (04/12/2026): moldura no quadro que rola, tabela sem borda, quadro do tamanho da tabela', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(css, /\[data-slot="record-table-frame"\]:has\(> table\[data-ajustavel\]\) \{ border: 1px solid var\(--borda\); border-radius: var\(--raio-g\);/);
  assert.match(css, /\[data-slot="record-table-frame"\] > table\[data-ajustavel\] \{ border: 0; border-radius: 0; \}/);
  assert.match(css, /flex: 0 1 auto; min-height: 0; margin: 12px 16px 16px; padding: 0; \}/);
  assert.match(app, /arrastarParaRolar\(quadro\); marcarRolagem\(quadro\);/);
  // o rótulo oculto "Abrir" do cabeçalho não ganha a largura dos botões: senão sai da tabela e sobra rolagem no fim
  assert.match(css, /\[data-slot="abrir-celula"\] > \.sr \{ width: 1px; height: 1px; \}/);
  // e a regra dos botões continua fraca (> *): com :not(.sr) ela venceria o inline-flex das ações da linha e empilharia os ícones
  assert.match(css, /\[data-slot="abrir-celula"\] > \* \{ display: inline-grid;/);
  assert.doesNotMatch(css, /\[data-slot="abrir-celula"\] > :not\(/);
  assert.match(css, /\[data-slot="abrir-celula"\] > \[data-slot="acoes-linha"\] \{ width: auto; position: absolute;/);
  // a coluna de seção cabe o título mais longo ("Acima da meta da etapa", 233 px medidos) numa linha, com folga
  assert.match(readFileSync(join(RAIZ, 'painel-web', 'publico', 'tokens.css'), 'utf8'), /--coluna: 224px;/);
  // a última coluna da Lista soma 44 px à largura escolhida, a reserva do Abrir que flutua por cima
  assert.match(app, /const reserva = \(id\) => \(id === ultima \? 44 : 0\);/);
  assert.match(app, /width:\$\{largura\(id\) \+ reserva\(id\)\}px/);
  assert.match(app, /Math\.round\(w - reserva\(id\)\)/);
});

test('Listas numa linha só (04/12/2026): data antes da ação, detalhe na mesma linha, texto cortado com … e dica', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  // a data vem antes do texto: nunca é a parte cortada
  const celula = app.slice(app.indexOf("el('span', { slot: 'acao-celula' }"));
  assert.ok(celula.indexOf("slot: 'acao-data'") < celula.indexOf("slot: 'acao-texto'"), 'a data vem antes do texto');
  assert.match(css, /table\[data-lista-casos\]\[data-compacta\] td \{ height: 44px; \}/);
  assert.match(css, /table\[data-lista-casos\] \[data-slot="acao-texto"\] \{ display: block; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; \}/);
  assert.match(css, /table\[data-lista-casos\] \[data-slot="caso-beneficio"\]::before \{ content: ' · '; \}/);
  assert.match(css, /table\[data-ajustavel\] td \{ white-space: nowrap; overflow: hidden; text-overflow: ellipsis;/);
  assert.match(css, /table\[data-ajustavel\] td div\.peq \{ display: inline; \}/);
  assert.doesNotMatch(css, /table\[data-ajustavel\]\[data-larguras-fixas\] td \{ overflow-wrap: anywhere; \}/);
  // a célula cortada ganha a dica com o texto inteiro
  assert.match(app, /Listas numa linha só[\s\S]{0,400}textOverflow === 'ellipsis'/);
});

test('Próxima ação mais larga (04/12/2026): 400 px por padrão, com ou sem coluna redimensionada', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(app, /const PADRAO = \{[^}]*acao: 400,/);
  assert.match(app, /fixas \? PADRAO\[id\] \|\| 140 : id === 'acao' \? PADRAO\.acao : null/, 'sem larguras guardadas a coluna também nasce com 400');
  assert.match(app, /min-width:\$\{largura\(id\) \+ reserva\(id\)\}px/, 'no modo automático a largura é mínima, senão a tabela espreme');
  assert.match(css, /\[data-slot="acao-celula"\] \{ display: flex;[^}]*max-width: none;/, 'sem o teto antigo de 280 px');
});

test('Auditoria de UX de 04/12/2026: um nome por seção, Prontidão curta na lista, selo de não lida legível', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(app, /id: 'atendimento', nome: 'Conversas', curto: 'Conversas'/);
  assert.match(app, /id: 'config', nome: 'Ajustes', curto: 'Ajustes'/);
  assert.match(app, /curto: 'Falta decisão'/);
  assert.match(app, /curto: 'Pode protocolar'/);
  assert.match(app, /chipProntidao\(c, true, true\)/, 'a lista usa o texto curto; a dica tem o inteiro');
  assert.match(app, /prontidao: 165,/);
  for (const e of ['urgente', 'pendente']) assert.match(css, new RegExp(`conversation-item-badge"\\]\\[data-estado="${e}"\\] \\{ background: var\\(--${e}-ink\\); color: var\\(--painel\\); \\}`));
});

test('Auditoria de UX de 04/12/2026, segundo bloco: alvos, ficha sem repetição, aviso dispensável, pílulas com nome, pular', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  // alvos: o cabeçalho inteiro ordena, a célula inteira marca, toque com alvos maiores
  assert.match(css, /\[data-slot="ordenar"\]::after \{ content: ''; position: absolute; inset: -8px 0 -8px -10px; \}/);
  assert.match(app, /e\.currentTarget\.firstChild\.click\(\)/);
  assert.match(css, /@media \(pointer: coarse\) \{\n  input\[type="checkbox"\] \{ width: 22px; height: 22px; \}/);
  // a ficha não repete: o Resumo pula prazo, documentos e próxima ação; o Remarcar fica só no cartão
  assert.match(app, /listaDeTopicos\(topicosDoResumo\(k, true\)\)/);
  const campos = app.slice(app.indexOf('function camposDoCaso'), app.indexOf('const cartaoCaso'));
  assert.doesNotMatch(campos, /botao\('Remarcar ação'/);
  // o aviso de casos sem próxima ação pode ser dispensado e volta quando o número sobe
  assert.match(app, /adv-aviso-sem-acao/);
  assert.match(app, /semAcao && semAcao > dispensado/);
  // pílulas das conversas com o nome à vista; "dia todo" uma vez; pular para o conteúdo
  assert.match(app, /\['Assistente', 'Equipe', 'Pessoa', 'Encerradas'\]/);
  assert.match(app, /x\.h \|\| \(i && !doDia\[i - 1\]\.h \? '' : 'dia todo'\)/);
  assert.match(app, /slot: 'pular-conteudo'/);
  assert.match(css, /\[data-slot="pular-conteudo"\]:focus \{ transform: none; \}/);
  assert.match(css, /\[data-slot="stage-step"\]\[data-passo="atual"\] \{ flex: 0 0 auto; \}/);
});

test('Item 203: toda pergunta de descarte abre com o foco no botão que não perde nada (Enter não descarta)', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  assert.match(app, /const abrirPergunta = \(d, seguro\) => \{ d\.showModal\(\); d\.querySelector\(`button\[value="\$\{seguro\}"\]`\)\?\.focus\(\); \};/);
  // rascunho, ajustes, editor de modelo, alertas e sons, campanha e descartar campanha, novo contrato
  assert.equal((app.match(/abrirPergunta\((q|d), 'ficar'\)/g) || []).length, 6);
  // e as confirmações com Cancelar: descartar campanha, assumir/resolver em lote, apagar conversa da Lia, tirar anúncio, gerar mídia paga,
  // aprovar proposta padrão (roteiros, lote 2), ligar roteiro com aviso (roteiros, lote 5)
  assert.equal((app.match(/abrirPergunta\((q|d), 'nao'\)/g) || []).length, 7);
  // todo diálogo com um botão "ficar" ou "nao" abre pelo abrirPergunta
  const comBotaoSeguro = (app.match(/value: '(?:ficar|nao)'/g) || []).length;
  assert.equal((app.match(/abrirPergunta\((q|d), '(ficar|nao)'\)/g) || []).length, comBotaoSeguro);
});

test('Itens 198 e 204 (LíderHub doc 21): modelos com uso e miniatura na lista; contratos com filtro de modelo, ordenação nas datas e PDF na pasta', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const modelo = readFileSync(join(RAIZ, 'painel-web', 'servidor', 'modelo.mjs'), 'utf8');
  const lib = readFileSync(join(RAIZ, 'ferramentas', 'lib', 'escritorio', 'painel-web.mjs'), 'utf8');
  // 198
  assert.match(app, /x\.usos \? `Usado \$\{x\.usos\} \$\{x\.usos === 1 \? 'vez' : 'vezes'\}` : 'Ainda não usado'/);
  assert.match(app, /slot: 'modelo-titulo', title: nomeModelo\(x\.id\)/, 'título cortado com a dica');
  assert.match(app, /miniatura\(x, true\)/, 'miniatura também na Lista');
  assert.match(modelo, /usos: Number\.isInteger\(m\.usos\) \? m\.usos : 0/);
  // 204: só sim/não do PDF (nunca o caminho), filtro só com os modelos em uso, ordenação só em pacote e assinado
  assert.match(lib, /modelo: String\(caso\.contrato\.modelo \|\| ''\), pdf_assinado: \(caso\.contrato\.assinatura \|\| \[\]\)\.some\(\(a\) => Boolean\(a\.arquivo_assinado\)\)/);
  assert.match(app, /const modelosUsados = \[\.\.\.new Set\(todos\.map\(\(c\) => c\.contrato\?\.modelo\)\.filter\(Boolean\)\)\]\.sort\(\)/);
  // 0.143.0 (item 344): Modelo em coluna própria e as três datas em "Último passo" (ordenável), para caber em 1152.
  assert.match(app, /\[\['Caso'\], \['Situação'\], \['Modelo'\], \['Documentos'\], \['Último passo', 'ultimo'\], \['Ambiente'\], \[''\]\]/);
});

test('Padrões do LíderHub (referencia-ui/23): pendência sob o nome, aba vazia, botão que aponta o quadro, contador no campo, números com fonte', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  // Lista de casos: o que falta vai sob o nome, antes do benefício, e só se a coluna Prontidão não está à mostra
  assert.match(app, /const p = cols\.some\(\(k\) => k\.id === 'prontidao'\) \? null : prontidao\(c, true\);/);
  assert.match(app, /const apoio = \[p \? el\('span', \{ slot: 'caso-pendencia'/);
  // Anúncios: o chip diz o estado; a pendência vai na linha de apoio, sem "Falta: falta"
  assert.match(app, /selo\('Rascunho', null, 'file-pen-line'\)/);
  assert.match(app, /const comFalta = \(t\) =>/);
  assert.doesNotMatch(app, /`Falta: \$\{minuscula\(c\.(primeira_pendencia|pendencias\[0\]\.texto)/);
  // aba vazia não se escolhe; pela URL, cai em Todas
  assert.match(app, /const sit = m\.lista && pedida !== 'todas' && !contagem\(pedida\) \? 'todas' : pedida;/);
  assert.match(app, /'aria-disabled': vaz \? 'true' : null/);
  // botão desligado aponta o quadro (Gerar pacote e Mover caso)
  assert.match(app, /Resolva o que falta em “Pronto para gerar o pacote\?”/);
  assert.match(app, /ok\.title = pend \? `Resolva o que falta em “\$\{cabMover\(\)\}”\.` : '';/);
  // contador dentro do campo (texto, título e, desde 07/12/2026, o nome da campanha na revisão)
  assert.equal((app.match(/slot: 'campo-contado'/g) || []).length, 3);
  // revisão com mudança por salvar: o botão principal vira [Salvar] (LíderHub, 07/12/2026)
  assert.match(app, /sujoEd\(ed\) && !descartada \? botao\('Salvar'/);
  // 0.137.0: "Sem imagem? A equipe cria", selo "Da equipe", alertas do texto da arte, Esc nos balões e medidas do passo 3.
  assert.match(app, /slot: 'sem-imagem'/);
  assert.match(app, /'Da equipe'/);
  assert.match(app, /onde: 'texto na arte'/);
  assert.match(app, /e\.key === 'Escape' && e\.target\.dataset\.antes != null/);
  assert.match(app, /teclasBalao\(\{ enterTermina: false \}\)/);
  assert.match(css, /@container \(min-width: 36rem\) \{ \[data-slot="plan-creatives-step"\] \{ grid-template-columns: 13rem minmax\(0, 1fr\)/);
  assert.match(css, /\[data-slot="plan-corpo"\] \{[^}]*grid-template-columns: minmax\(0, 1fr\) 384px/);
  // 0.138.0 (referencia-ui/25): raios 8/10/14, títulos −0,025em, foco colado, dica clara, sombra curta, véu com desfoque de 4 px.
  const tokens = readFileSync(join(RAIZ, 'painel-web', 'publico', 'tokens.css'), 'utf8');
  assert.match(tokens, /--raio-p: 8px; --raio: 10px; --raio-g: 10px; --raio-dialogo: 14px;/);
  assert.match(tokens, /--sombra-flutuante: 0 4px 12px rgb\(16 24 40 \/ \.08\), 0 2px 4px rgb\(16 24 40 \/ \.05\);/);
  assert.match(css, /h1 \{ font-size: var\(--t-titulo\); font-weight: 600; letter-spacing: -0\.025em; \}/);
  assert.match(css, /:focus-visible \{ outline: 3px solid color-mix\(in srgb, var\(--foco\) 75%, transparent\); outline-offset: 0; \}/);
  assert.match(css, /\[data-slot="dica"\] \[role="tooltip"\] \{[^}]*background: var\(--painel\); color: var\(--texto\);/);
  assert.match(css, /dialog\[data-slot="dialog"\]::backdrop \{ background: var\(--veu\); backdrop-filter: blur\(4px\); \}/);
  assert.match(css, /dialog\[data-slot="sheet"\]::backdrop \{ background: var\(--veu\); backdrop-filter: blur\(4px\); \}/);
  assert.match(css, /\[data-slot="button"\] \{[^}]*border-radius: var\(--raio\);/);
  // 0.139.0: aviso branco, pergunta de saída centrada com ícone e véu leve.
  assert.match(tokens, /--veu: rgb\(16 24 40 \/ \.10\);/);
  assert.match(css, /\[data-slot="toast"\] \{[^}]*background: var\(--painel\); color: var\(--texto\);/);
  assert.match(css, /dialog\[data-saida\] \[data-slot="dialog-corpo"\] \{ justify-items: center; text-align: center;/);
  assert.equal((app.match(/'data-saida': true/g) || []).length, 2, 'as duas perguntas de saída com três escolhas');
  // 0.140.0 (referencia-ui/26): Lia com as medidas do assistente.
  // Auditoria da Lia (07/12/2026): a resposta em 14 px (era 13, apertado para respostas longas); a linha fica nos 21 px da
  // referência 26 (1,5 com 14 px; com 1,6 dava 22,4, apontado no roteiro da conta claude).
  assert.match(css, /\[data-slot="lia-resposta"\] \[data-slot="lia-md"\] \{ font-size: var\(--t-texto\); line-height: 1\.5; \}/);
  assert.match(css, /\[data-slot="lia-widget-numero"\] \{ font-size: var\(--t-grande\);/);
  assert.match(css, /\[data-slot="lia-widgets"\] \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(app, /slot: 'lia-barras-datas'/);
  assert.match(app, /slot: 'lia-pagina-titulo', text: 'Lia'/);
  assert.match(app, /'historico' \? 'Conversas' :/);
  assert.match(css, /\[data-slot="campo-contado"\] > \[data-slot="contador-vivo"\] \{ position: absolute;/);
  // Produção: cada número com a definição (fonte e limite)
  for (const k of ['perdidos', 'no_interno', 'no_fatal', 'sem_conferencia', 'taxa_exito', 'base', 'favoraveis', 'sem_desfecho', 'protocolados', 'encerrados', 'por_semana', 'reprovadas', 'ia', 'opus']) {
    assert.match(app, new RegExp(`\\b${k}: '[^']{20,}'`), `definição de ${k}`);
    assert.match(app, new RegExp(`'${k}'\\)`), `número ${k} usa a definição`);
  }
});

test('Cabeçalho (auditoria de 04/12/2026): hora da leitura à vista, seção da trilha clicável e o atalho / na busca', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(app, /text: ` · \$\{l\.texto\}`/, 'a hora vai no texto, não só na dica');
  assert.match(app, /sem atualizar desde \$\{hhmm\(D\.atualizado_em\)\}/, 'falha de leitura aparece');
  assert.match(app, /Date\.now\(\) - new Date\(D\.atualizado_em\)\.getTime\(\) > 120_000/, 'mais de 2 minutos sem ler fica em laranja');
  assert.match(app, /el\('a', \{ 'data-trilha': '', href: `#\/\$\{sec\.id\}`/);
  assert.match(app, /'aria-keyshortcuts': '\/'/);
  assert.match(css, /\[data-slot="header-busca"\]:focus-within \[data-slot="atalho"\]/);
});

test('Roteiros, lote 2: propostas padrão em Ajustes › Atendimento, só da advogada, aprovadas com o hash do texto mostrado', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const srv = fonteDoServidor();
  const acoes = fonteDasAcoes();
  assert.match(app, /if \(!MODO_API \|\| SESSAO\?\.papel !== 'advogada'\) return null;\n    if \(E\.propostasPadrao === undefined\)/);
  assert.match(app, /postarAcao\(\{ acao: 'proposta_padrao_aprovar', roteiro: p\.roteiro, hash: p\.sha256 \}\)/);
  assert.match(srv, /caminho === '\/api\/propostas-padrao'\) \{\n      if \(sessao\.papel !== 'advogada'\)/);
  assert.match(srv, /caminho === '\/api\/proposta-padrao\/salvar'\) \{[\s\S]{0,300}if \(sessao\.papel !== 'advogada'\)/);
  for (const a of ['proposta_padrao_aprovar', 'proposta_padrao_retirar']) assert.match(acoes, new RegExp(`ACOES\\.${a} = \\{\\n    papel: 'advogada',`));
});

test('Roteiros, lote 5: ligar, ver e critérios em Ajustes › Atendimento, só da advogada; a triagem vai sempre na lista', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const srv = fonteDoServidor();
  assert.match(app, /function secaoRoteiros\(\) \{\n    if \(!MODO_API \|\| SESSAO\?\.papel !== 'advogada'\) return null;/);
  assert.match(app, /\(x\.id === r\.id \? ligado : x\.ligado\) \|\| x\.fixo/);
  assert.match(srv, /caminho === '\/api\/roteiros'\) \{\n      if \(sessao\.papel !== 'advogada'\)/);
});

test('menu aberto de dentro da folha do caso nasce nela (no corpo da página o diálogo modal o deixava sem clique)', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const corpo = app.slice(app.indexOf('function popoverEm('), app.indexOf('function popoverEm(') + 900);
  assert.match(corpo, /\(ancora\.closest\('dialog'\) \|\| document\.body\)\.append\(pop\)/);
});

test('painel web: nenhuma função do app.js repete o nome de outra no mesmo nível (a última apagava a primeira)', () => {
  const fonte = ['app.js', 'util.js'].map((n) => readFileSync(new URL(`../../painel-web/publico/${n}`, import.meta.url), 'utf8')).join('\n');
  const nomes = [...fonte.matchAll(/^  (?:async )?function (\w+)\(/gm)].map((m) => m[1]);
  assert.deepEqual(nomes.filter((n, i) => nomes.indexOf(n) !== i), []);
});

test('Casca (memória do trilho, grupos recolhíveis, scroll preservado, Ctrl+K e indicador da Lia)', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(app, /sessionStorage\.getItem\(`adv-trilho:\$\{id\}`\)/);
  assert.match(app, /localStorage\.getItem\('adv-grupos-menu'\)/);
  assert.match(app, /function alternarGrupoMenu\(/);
  assert.match(app, /frame\.querySelector\('\[data-slot="app-rail"\]'\)\.scrollTop = rolTrilho;/);
  assert.match(app, /e\.key\.toLowerCase\(\) === 'k'/);
  assert.match(app, /const liaPensando = \(\) =>/);
  assert.match(css, /button\[data-slot="section-grupo-nome"\]/);
  assert.match(css, /\[data-slot="section-grupo"\]\[data-recolhido\] > \[data-slot="section-item"\] \{ display: none; \}/);
});
