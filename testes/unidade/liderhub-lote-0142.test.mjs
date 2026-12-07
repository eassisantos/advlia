// Lote 0.142.0 do LíderHub (itens 252 a 304, refs 30 a 33): guarda contra outra automação no WhatsApp, contagem
// única dos primeiros passos, tour e ajuda, notificações, agendadas, Kanban, celular e contatos. Valores fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { pareceOutroRobo } from '../../ferramentas/lib/atendimento/guardas.mjs';
import { OUTRO_ROBO, GATILHOS_HANDOFF } from '../../ferramentas/lib/atendimento/regras.mjs';
import { atender } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { criarModeloFalso } from '../../ferramentas/lib/atendimento/modelo-falso.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { lerFila, lerEstado, idDoContato } from '../../ferramentas/lib/atendimento/estado.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');
const ctx = {};
vm.runInNewContext(ler('painel-web/publico/util.js'), ctx);
const U = ctx.AdvUtil;
const APP = ler('painel-web/publico/app.js');
const CSS = ler('painel-web/publico/estilo.css');
const NOMES = JSON.parse(ler('painel-web/publico/nomes.json'));

test('item 271: pareceOutroRobo — 3 iguais com 3 palavras ou mais, ou 2 com cara de resposta automática', () => {
  assert.equal(OUTRO_ROBO.janela, 3);
  // Resultado conhecido: a mesma frase três vezes é laço; "ok" repetido é gente.
  assert.equal(pareceOutroRobo(['Olá, tudo bem?', 'Olá, tudo bem?', 'Olá, tudo bem?']), true);
  assert.equal(pareceOutroRobo(['ok', 'ok', 'ok']), false);
  assert.equal(pareceOutroRobo(['Olá, tudo bem?', 'Olá, tudo bem?']), false, 'duas não bastam');
  assert.equal(pareceOutroRobo(['Esta é uma mensagem automática.', 'oi', 'Digite 1 para falar com o financeiro']), true);
  assert.equal(pareceOutroRobo(['Estamos fora do horário de atendimento', 'quero me aposentar', 'tenho 60 anos']), false, 'uma marca só não basta');
  assert.equal(pareceOutroRobo(['Meu pai faleceu', 'ele era aposentado', 'como faço a pensão?']), false);
});

test('item 271: o atendente para, sem chamar o modelo, e põe na fila como outro_robo', async () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-robo-'));
  try {
    mkdirSync(join(esc, 'atendimento'), { recursive: true });
    writeFileSync(join(esc, 'atendimento', 'config.json'), JSON.stringify({ escritorio: { nome: 'Escritório Teste (fictício)', advogada: 'a Dra. Teste (fictícia)', cidade_uf: 'Cidade Exemplo/UF', endereco: 'Rua Fictícia, 1' } }));
    const cfg = lerConfigAtendimento(esc);
    let chamadas = 0;
    const falso = criarModeloFalso();
    const cliente = { beta: { messages: { create: (...a) => { chamadas++; return falso.beta.messages.create(...a); } } } };
    const NUM = '5582999990001';
    const ir = (texto) => atender({ escritorio: esc, cfg, entrada: { numero: NUM, nome: 'Outra empresa', id: `wamid.${Math.random()}`, tipo: 'text', texto }, cliente, agora: new Date('2026-12-02T10:00:00') });
    const auto = 'Olá! Esta é uma mensagem automática. Digite 1 para vendas.';
    await ir(auto);
    await ir(auto);
    assert.ok(chamadas > 0, 'as duas primeiras passam pelo modelo');
    const antes = chamadas;
    const r = await ir(auto);
    assert.equal(chamadas, antes, 'o modelo não é chamado na terceira');
    assert.deepEqual(r.enviar, [], 'nada sai para o outro robô');
    assert.ok(r.eventos.some((e) => e.tipo === 'handoff' && e.motivo === 'outro_robo'));
    const id = idDoContato(NUM);
    assert.equal(lerEstado(esc, id).pessoa_no_controle, true);
    assert.ok(lerFila(esc).some((f) => f.contato === id && f.motivo === 'outro_robo'));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('item 271: outro_robo é gatilho da lista fechada, na referência e com nome no painel', () => {
  assert.ok(GATILHOS_HANDOFF.outro_robo);
  assert.match(ler('referencias/whatsapp.md'), /`outro_robo`/);
  assert.match(ler('referencias/whatsapp.md'), /OUTRO_ROBO/);
  assert.equal(NOMES.MOTIVOS.outro_robo, 'parece outro robô');
  assert.ok(U.MOTIVOS_HANDOFF.includes('outro_robo'));
});

test('itens 252 e 256: uma contagem só, sem os opcionais nem o "a conferir"', () => {
  assert.match(APP, /function contagemPassos\(\)/);
  assert.match(APP, /const obrig = l\.filter\(\(p\) => !p\.opcional\)/);
  assert.match(APP, /linha: linhaPassos\(\)/, 'o trilho usa a mesma contagem');
  assert.match(APP, /Primeiros passos: \$\{linhaPassos\(\)\}/, 'o sino usa a mesma contagem');
  assert.match(APP, /\{ id: 'wa-oficial', opcional: true,/);
  assert.match(APP, /\{ id: 'zapsign', opcional: true,/);
  assert.match(APP, /'Escritório pronto'/);
});

test('item 257: #/inicio leva à Início › Hoje', () => {
  assert.match(APP, /\^#\\\/inicio\(\?=\$\|\[\/\?\]\)/);
});

test('itens 258 a 263, 285 e 286: ajuda, tour e diagnóstico sem dado de cliente', () => {
  assert.match(APP, /function itensDeAjuda\(/);
  for (const t of ['Como funciona', 'Glossário', 'Atalhos de teclado', 'Fazer o tour', 'Relatar um problema']) assert.ok(APP.includes(`'${t}'`), t);
  // Tour: 5 paradas, diálogo com aria-live e foco preso; não navega; guarda só que já viu.
  assert.match(APP, /const TOUR = \[/);
  assert.equal((APP.match(/^ {4}\['(?:atendimento|casos|prazos|aprovacoes|lia)', '/gm) || []).length, 5);
  assert.match(APP, /slot: 'tour-cartao', role: 'dialog', 'aria-modal': 'true'/);
  assert.match(APP, /el\('p', \{ 'aria-live': 'polite' \}\)/);
  assert.match(APP, /if \(location\.hash !== hashAntes\) location\.hash = hashAntes/);
  assert.doesNotMatch(APP.slice(APP.indexOf('function abrirTour'), APP.indexOf('function conviteTour')), /\bir\(|fazer\(|api\(/, 'o tour não abre nada nem grava');
  // Diagnóstico: só seção e subpágina conhecidas; nada de caso, contato ou conversa.
  const diag = APP.slice(APP.indexOf('function telaSemDado'), APP.indexOf('function relatarProblema'));
  assert.match(diag, /'\(item\)'/);
  assert.doesNotMatch(diag, /D\.casos|D\.contatos|mensagens|apelido/);
});

test('itens 268 a 270: notificações com tempo relativo e frase no aria-label', () => {
  assert.equal(U.haQuantoTempo('2026-12-07T14:58:30', Date.parse('2026-12-07T15:00:00')), 'há 1 min');
  assert.equal(U.haQuantoTempo('2026-12-07T13:00:00', Date.parse('2026-12-07T15:10:00')), 'há 2 h');
  assert.equal(U.haQuantoTempo('2026-12-06T20:00:00', Date.parse('2026-12-07T09:00:00')), 'ontem');
  assert.equal(U.haQuantoTempo('2026-12-04T10:00:00', Date.parse('2026-12-07T09:00:00')), '3 d');
  assert.equal(U.haQuantoTempo('2026-12-07T15:00:00', Date.parse('2026-12-07T15:00:20')), 'agora');
  assert.match(APP, /n\.lida \? 'lida' : 'não lida'/);
  assert.match(APP, /function gruposNotif\(l\)/);
  assert.match(CSS, /\[data-notif-pagina\] \[data-slot="notif-lista"\]\[data-pagina\] \{ max-width: 720px/);
});

test('itens 272 a 276: agendadas em abas, filtros, canal de saída e lista vazia com a forma', () => {
  assert.match(APP, /q\.get\('vista'\) === 'desempenho'/);
  assert.match(APP, /'Só as minhas'/);
  assert.match(APP, /\['Contato', 'Sai em', 'Sai pelo', 'Mensagem', 'Quem agendou', ''\]/);
  assert.match(APP, /function vazioComPrevia\(/);
  assert.match(APP, /'data-fantasma': '', 'aria-hidden': 'true'/);
});

test('item 284: o funil recolhe as etapas vazias do fim', () => {
  assert.match(APP, /function funilComCauda\(/);
  assert.match(APP, /etapas sem casos/);
});

test('itens 287 e 289: barra de baixo com 5 fixas e [Mais]; conversa com [⋯] no celular', () => {
  assert.match(APP, /const FIXAS_CELULAR = \['escritorio', 'atendimento', 'casos', 'prazos', 'aprovacoes'\]/);
  assert.match(CSS, /\[data-slot="rail-item"\]\[data-no-mais\] \{ display: none; \}/);
  assert.match(APP, /'aria-label': 'Mais ações da conversa'/);
});

test('item 303: mídia na prévia vira nome legível, nunca o tipo cru nem a hora com ponto solto', () => {
  assert.equal(U.previaLegivel('[audio]'), '[áudio]');
  assert.equal(U.previaLegivel('[image]'), '[foto]');
  assert.equal(U.previaLegivel('[document]'), '[documento]');
  assert.equal(U.previaLegivel('mandou áudio sobre BPC'), 'mandou áudio sobre BPC');
  assert.doesNotMatch(APP, /`\$\{c\.ultima\} · `/);
});

test('item 304: a quebra de página não pega células nem grupos', () => {
  assert.match(CSS, /div\[data-quebra\]:not\(\[data-slot\]\) \{ position: relative;/);
  assert.doesNotMatch(CSS, /^\[data-quebra\] \{ position: relative;/m);
});

test('itens 297 a 302: contatos com Canal, colunas visíveis e linha que abre', () => {
  assert.match(APP, /const COLUNAS_CONTATOS = \[/);
  assert.match(APP, /\{ id: 'atendimentos', nome: 'Atendimentos', padrao: false \}/);
  assert.match(CSS, /tbody tr\[data-abre\] \{ cursor: pointer !important; \}/);
  assert.match(CSS, /td\[data-trunca\] \{ width: 40%; max-width: 0;/);
});
