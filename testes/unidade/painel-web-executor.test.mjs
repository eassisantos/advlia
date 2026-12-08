// Executor da equipe do painel web (claude -p): argumentos seguros, só a advogada, só pedido aberto da fila, um por vez,
// andamento traduzido, pedido fechado pelo adv ao terminar bem, cancelar e erro. O `claude` aqui é um falso (script) que
// grava os argumentos e devolve eventos no formato stream-json do Claude CLI (conferido com a versão 2.1.334).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao, pngFicticio } from '../../painel-web/demonstracao.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { criarLeitor } from '../../painel-web/servidor/adv.mjs';
import { criarExecutor, argumentosDoClaude, ferramentasDoPedido, traduzirEvento, REGRAS_DA_EXECUCAO, RAIZ_PLUGIN } from '../../painel-web/servidor/executor.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-executor-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
const CASO = '2026-009-benedito';
const ADV = (...a) => JSON.parse(execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), ...a, '--json'], { encoding: 'utf8' }));
const pedirNaFila = (metodo = 'triagem') => ADV('caso', 'pedir', '--caso', join(ESC, 'casos', CASO), '--metodo', metodo, '--por', 'Advogada responsável (fictício)').id;
const lerCasoJson = () => JSON.parse(readFileSync(join(ESC, 'casos', CASO, 'caso.json'), 'utf8'));

// Claude falso: grava argv e cwd, espera FALSO_ESPERA ms e emite eventos; FALSO_ERRO=1 termina com erro.
const FALSO = join(TMP, 'claude-falso.mjs');
const REGISTRO = join(TMP, 'chamadas.jsonl');
writeFileSync(FALSO, `
import { appendFileSync } from 'node:fs';
appendFileSync(${JSON.stringify(REGISTRO)}, JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(), so_caso: process.env.ADV_SO_CASO || null }) + '\\n');
const out = (e) => process.stdout.write(JSON.stringify(e) + '\\n');
out({ type: 'system', subtype: 'init', model: 'claude-opus-5-5', session_id: 's' });
out({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: 'node ${RAIZ_PLUGIN}/ferramentas/adv.mjs caso status --caso casos/x' } }] } });
out({ type: 'user', message: { content: [{ type: 'tool_result', is_error: true, content: 'Permission to use Bash has been denied.' }] } });
out({ type: 'assistant', parent_tool_use_id: 't1', message: { content: [{ type: 'text', text: 'Triagem feita (fictício).' }] } });
setTimeout(() => {
  if (process.env.FALSO_ERRO) { out({ type: 'result', subtype: 'error_max_budget_usd', is_error: true, total_cost_usd: 5.01, num_turns: 9 }); process.exit(1); }
  out({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.42, duration_ms: 1200, num_turns: 3, result: 'Pronto: adv/triagem.md gravado.' });
}, Number(process.env.FALSO_ESPERA || 0));
`);
const leitor = criarLeitor(ESC);
const ADVOGADA = { nome: 'Advogada responsável (fictício)', papel: 'advogada', login: 'advogada' };
const novo = (extra = {}) => criarExecutor({ escritorio: ESC, leitor, ligado: true, bin: process.execPath, binArgs: [FALSO], ambiente: { ...process.env, ...extra.env }, ...extra });
const esperar = async (ex, id, estados = ['concluida', 'erro', 'cancelada']) => {
  for (let i = 0; i < 400; i++) { const x = ex.execucao(id); if (estados.includes(x.estado)) return x; await new Promise((ok) => setTimeout(ok, 50)); }
  throw new Error('a execução não terminou');
};
test.after(() => rmSync(TMP, { recursive: true, force: true }));

test('executor: argumentos — dontAsk (nunca bypassPermissions), plugin pela pasta, grava só no caso, Bash só o adv, limite de gasto', () => {
  const a = argumentosDoClaude({ prompt: 'p', caso: CASO, orcamento: 3 });
  assert.equal(a[a.indexOf('--permission-mode') + 1], 'dontAsk');
  assert.ok(!a.join(' ').includes('bypassPermissions') && !a.includes('--dangerously-skip-permissions'));
  assert.equal(a[a.indexOf('--plugin-dir') + 1], RAIZ_PLUGIN);
  assert.equal(a[a.indexOf('--max-budget-usd') + 1], '3');
  assert.equal(a[a.indexOf('--output-format') + 1], 'stream-json');
  const f = ferramentasDoPedido(CASO);
  assert.deepEqual(f.filter((x) => /^(Write|Edit)\(/.test(x)), ['Write(./**)', 'Edit(./**)']);
  assert.ok(f.filter((x) => x.startsWith('Bash')).every((x) => x.includes(join(RAIZ_PLUGIN, 'ferramentas', 'adv.mjs'))));
  assert.ok(!f.includes('Bash') && !f.includes('Write') && !f.includes('Edit') && !f.includes('Read'), 'nada sem escopo');
  assert.throws(() => ferramentasDoPedido('../fora'), /caso inválido/);
  assert.match(REGRAS_DA_EXECUCAO, /Não protocole.*não envie mensagem.*não aprove nem decida portão/);
  assert.ok(a[a.indexOf('--append-system-prompt') + 1].includes(`node ${join(RAIZ_PLUGIN, 'ferramentas', 'adv.mjs')} <comando>`), 'o caminho que a trava libera vai escrito');
  assert.match(REGRAS_DA_EXECUCAO, /skill adv/);
});

test('executor: andamento traduzido — adv curto, recusa, texto de subagente e o fim com custo', () => {
  assert.deepEqual(traduzirEvento({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: `node ${RAIZ_PLUGIN}/ferramentas/adv.mjs caso status` } }] } }), [{ tipo: 'ferramenta', nome: 'Bash', resumo: 'adv caso status', sub: undefined }]);
  assert.equal(traduzirEvento({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: `${ESC}/casos/x/caso.json` } }] } }, ESC)[0].resumo, 'casos/x/caso.json');
  assert.equal(traduzirEvento({ type: 'assistant', parent_tool_use_id: 'a', message: { content: [{ type: 'text', text: 'oi' }] } })[0].sub, true);
  assert.deepEqual(traduzirEvento({ type: 'system', subtype: 'hook_started' }), []);
  const fim = traduzirEvento({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.5, num_turns: 2, result: 'ok' })[0];
  assert.equal(fim.ok, true); assert.equal(fim.custo_usd, 0.5);
});

test('executor: desligado recusa; só a advogada; só pedido aberto da fila', async () => {
  const pid = pedirNaFila();
  await assert.rejects(criarExecutor({ escritorio: ESC, leitor }).rodar({ caso: CASO, pedido: pid }, ADVOGADA), { code: 'executor_desligado' });
  await assert.rejects(novo().rodar({ caso: CASO, pedido: pid }, { ...ADVOGADA, papel: 'equipe' }), { code: 'papel' });
  await assert.rejects(novo().rodar({ caso: CASO, pedido: 'ffffffff' }, ADVOGADA), { code: 'pedido' });
  await assert.rejects(novo().rodar({ caso: '../x', pedido: pid }, ADVOGADA), { code: 'campo' });
  ADV('caso', 'pedido', '--caso', join(ESC, 'casos', CASO), '--id', pid, '--cancelar', '--por', 'teste');
});

test('executor: roda na pasta do caso com o texto do pedido, traduz o andamento e fecha o pedido pelo adv', async () => {
  const pid = pedirNaFila('triagem');
  const ex = novo({ env: { FALSO_ESPERA: '200' } });
  const x0 = await ex.rodar({ caso: CASO, pedido: pid }, ADVOGADA);
  await assert.rejects(ex.rodar({ caso: CASO, pedido: pid }, ADVOGADA), /já está rodando ou na fila/);
  const x = await esperar(ex, x0.id);
  assert.equal(x.estado, 'concluida');
  assert.equal(x.custo_usd, 0.42);
  assert.equal(x.resumo, 'Pronto: adv/triagem.md gravado.');
  assert.deepEqual(x.eventos.map((e) => e.tipo), ['inicio', 'ferramenta', 'recusa', 'texto', 'fim']);
  const chamada = JSON.parse(readFileSync(REGISTRO, 'utf8').trim().split('\n').at(-1));
  assert.equal(chamada.cwd, join(ESC, 'casos', CASO));
  assert.equal(chamada.so_caso, join(ESC, 'casos', CASO), 'o adv fica preso à pasta do caso');
  const prompt = chamada.argv[chamada.argv.indexOf('-p') + 1];
  assert.match(prompt, new RegExp(`método triagem no caso \\.`));
  assert.match(prompt, new RegExp(`--id ${pid} --feito`));
  const p = lerCasoJson().pedidos.find((y) => y.id === pid);
  assert.equal(p.estado, 'feito');
  assert.match(p.fechado_por, /^ADV \(rodado por Advogada/);
  assert.ok(existsSync(join(ESC, '.painel-web', 'execucoes', `${x.id}.json`)));
  assert.equal(ex.execucao(x.id, 3).eventos.length, 2, 'desde: só os eventos novos');
});

test('executor: um por vez (o segundo espera na fila); cancelar na fila; erro de limite vira mensagem e o pedido fica aberto', async () => {
  const [a, b] = [pedirNaFila('triagem'), pedirNaFila('verificar')];
  // 1,5 s: o primeiro ainda roda quando o segundo é conferido na fila, mesmo com a máquina carregada (300 ms falhava).
  const ex = novo({ env: { FALSO_ESPERA: '1500' } });
  const xa = await ex.rodar({ caso: CASO, pedido: a }, ADVOGADA);
  const xb = await ex.rodar({ caso: CASO, pedido: b }, ADVOGADA);
  assert.equal(ex.execucao(xb.id).estado, 'na_fila');
  assert.equal(ex.estado().fila, 1);
  ex.cancelar(xb.id, ADVOGADA);
  assert.equal(ex.execucao(xb.id).estado, 'cancelada');
  assert.equal((await esperar(ex, xa.id)).estado, 'concluida');
  assert.equal(lerCasoJson().pedidos.find((y) => y.id === b).estado, 'aberto', 'cancelar a execução não fecha o pedido');

  const ruim = novo({ env: { FALSO_ERRO: '1' } });
  const xr = await ruim.rodar({ caso: CASO, pedido: b }, ADVOGADA);
  const r = await esperar(ruim, xr.id);
  assert.equal(r.estado, 'erro');
  assert.match(r.erro, /limite de US\$ 5/);
  assert.equal(lerCasoJson().pedidos.find((y) => y.id === b).estado, 'aberto');
  assert.throws(() => ruim.cancelar(xr.id, ADVOGADA), /já terminou/);
});

test('executor: ao religar, lê as últimas do disco e a que rodava fica "interrompida"', () => {
  const pasta = join(ESC, '.painel-web', 'execucoes');
  const f = readdirSync(pasta).find((x) => x.endsWith('.json'));
  const x = JSON.parse(readFileSync(join(pasta, f), 'utf8'));
  writeFileSync(join(pasta, f), JSON.stringify({ ...x, estado: 'rodando' }));
  assert.equal(novo().execucao(x.id).estado, 'interrompida');
});

test('servidor: /api/executar pede CSRF; o painel diz se o executor está ligado; a equipe não roda', async () => {
  await gravarUsuario(ESC, { login: 'advogada', nome: 'Advogada responsável (fictício)', papel: 'advogada', senha: 'senha-de-teste-123' });
  await gravarUsuario(ESC, { login: 'equipe', nome: 'Analista (fictício)', papel: 'equipe', senha: 'senha-de-teste-123' });
  const s = criarServidor({ escritorio: ESC, leitor, executor: novo(), log: () => {} });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const entrar = async (usuario) => {
      const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario, senha: 'senha-de-teste-123' }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
      const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
      const painel = await (await fetch(`${base}/api/painel`, { headers: { Cookie: cookie } })).json();
      return { cookie, csrf: painel.sessao.csrf, executor: painel.executor };
    };
    const adv = await entrar('advogada');
    assert.equal(adv.executor.ligado, true);
    const pid = pedirNaFila('triagem');
    const corpo = JSON.stringify({ caso: CASO, pedido: pid });
    const post = (c, csrf) => fetch(`${base}/api/executar`, { method: 'POST', body: corpo, headers: { Cookie: c, Origin: base, 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF': csrf } : {}) } });
    assert.equal((await post(adv.cookie)).status, 403, 'sem CSRF');
    const eq = await entrar('equipe');
    assert.equal((await post(eq.cookie, eq.csrf)).status, 403, 'equipe não roda');
    const r = await post(adv.cookie, adv.csrf);
    assert.equal(r.status, 200);
    const { execucao } = await r.json();
    const lista = await (await fetch(`${base}/api/execucoes?caso=${CASO}`, { headers: { Cookie: adv.cookie } })).json();
    assert.ok(lista.execucoes.some((x) => x.id === execucao.id));
    assert.ok(!('prompt' in lista.execucoes[0]), 'o texto inteiro do pedido não vai para a lista');
  } finally { s.close(); }
});

test('conversa com especialista: a sessão é o agente, continua pela mesma sessão, só consulta (sem gravar), só a advogada', async () => {
  const { ferramentasDaConversa, regrasDaConversa } = await import('../../painel-web/servidor/executor.mjs');
  const f = ferramentasDaConversa(CASO);
  assert.ok(!f.some((x) => /^(Write|Edit|Agent|Task)\b/.test(x)), 'na conversa nada grava nem chama outros agentes');
  // Auditoria 07/12/2026: a conversa roda dentro da pasta do caso (Read(./**) = o caso), e Glob/Grep não têm regra solta.
  assert.ok(f.includes('Read(./**)') && !f.some((x) => /casos\//.test(x)), 'lê só a pasta do caso (e o plugin)');
  assert.ok(!f.includes('Glob') && !f.includes('Grep') && !f.includes('WebFetch'), 'Glob/Grep sem regra solta; WebFetch só por domínio');
  assert.ok(f.filter((x) => x.startsWith('Bash')).every((x) => / (caso (resumo|status|exigencias)|documentos (listar|conferir)|[a-z]+) \*\)$/.test(x)) && !f.some((x) => /caso (etapa|pedido|pedir|anotar|decidir|aprovar)/.test(x)));
  assert.match(regrasDaConversa(), /não grava nada.*Proposta de pedido:/s);
  assert.throws(() => argumentosDoClaude({ prompt: 'p', caso: CASO, conversa: { agente: 'inventado', sessao: 'x' } }), /Especialista inválido/);

  const ex = novo();
  assert.throws(() => ex.perguntar({ caso: CASO, agente: 'calculista', mensagem: 'oi' }, { ...ADVOGADA, papel: 'equipe' }), /Só a advogada/);
  assert.throws(() => ex.perguntar({ caso: CASO, agente: 'inventado', mensagem: 'oi' }, ADVOGADA), /Especialista inválido/);
  assert.throws(() => ex.perguntar({ caso: CASO, agente: 'calculista', mensagem: '  ' }, ADVOGADA), /Escreva a pergunta/);
  writeFileSync(REGISTRO, '');
  const r1 = ex.perguntar({ caso: CASO, agente: 'calculista', mensagem: 'Quanto tempo especial ele tem?' }, ADVOGADA);
  assert.match(r1.conversa.id, /^c-[0-9a-f]{12}$/);
  await esperar(ex, r1.execucao.id);
  const r2 = ex.perguntar({ conversa: r1.conversa.id, mensagem: 'E se o PPP for recusado?' }, ADVOGADA);
  await esperar(ex, r2.execucao.id);
  const [c1, c2] = readFileSync(REGISTRO, 'utf8').trim().split('\n').map((l) => JSON.parse(l).argv).filter((a) => a.includes('--agent'));
  assert.equal(c1[c1.indexOf('--agent') + 1], 'adv:calculista');
  const sessao = c1[c1.indexOf('--session-id') + 1];
  assert.match(sessao, /^[0-9a-f-]{36}$/);
  assert.equal(c2[c2.indexOf('--resume') + 1], sessao, 'a segunda pergunta continua a mesma sessão');
  assert.ok(!c2.includes('--session-id'));
  assert.match(c1[c1.indexOf('-p') + 1], new RegExp(`Caso ${CASO}.*Quanto tempo especial`));
  const [r1c] = readFileSync(REGISTRO, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l.argv.includes('--agent'));
  assert.equal(r1c.cwd, join(ESC, 'casos', CASO), 'a conversa roda na pasta do caso');
  assert.equal(c1[c1.indexOf('--setting-sources') + 1], '', 'sem a configuração de quem roda o painel');
  assert.ok(c1.includes('--strict-mcp-config'));
  assert.equal(c1[c1.indexOf('--tools') + 1], 'Read,Glob,Grep,Bash,Skill,TodoWrite,WebSearch,WebFetch');
  assert.equal(c2[c2.indexOf('-p') + 1], 'E se o PPP for recusado?');
  const c = ex.conversa(r1.conversa.id);
  assert.equal(c.turnos.length, 2);
  assert.equal(c.turnos[0].resposta, 'Pronto: adv/triagem.md gravado.');
  assert.equal(c.turnos[0].consultas, 1);
  assert.equal(c.turnos[0].duracao_ms, 1200);
  assert.ok(!('sessao' in c), 'a sessão do Claude não vai para a tela');
  assert.equal(ex.conversas(CASO)[0].perguntas, 2);
  assert.ok(!ex.lista(CASO).some((x) => x.conversa), 'conversa não aparece entre as execuções de pedidos');
  // o servidor relê do disco ao ligar
  assert.equal(novo().conversa(r1.conversa.id).turnos.length, 2);
});

test('marketing: a equipe do EMA roda o agente pedido, lê a campanha e grava só em equipe/ (sem Bash), só a advogada', async () => {
  const { argumentosDoMarketing, ferramentasDoMarketing, raizDoEma } = await import('../../painel-web/servidor/executor.mjs');
  const camp = ADV('marketing', 'listar', '--escritorio', ESC).campanhas.find((c) => c.servico === 'salario_maternidade').id;
  const f = ferramentasDoMarketing(camp);
  assert.deepEqual(f.filter((x) => /^(Write|Edit)\(/.test(x)), [`Write(./marketing/escritorio/${camp}/equipe/**)`, `Edit(./marketing/escritorio/${camp}/equipe/**)`]);
  assert.ok(!f.some((x) => /^Bash|^WebFetch|^WebSearch|^Agent/.test(x)), 'sem terminal, rede nem subagente');
  assert.throws(() => ferramentasDoMarketing('../x'), /campanha inválida/);
  const a = argumentosDoMarketing({ prompt: 'p', campanha: camp, agente: 'copywriter', orcamento: 2, ema: '/plugins/ema' });
  assert.equal(a[a.indexOf('--agent') + 1], 'ema:copywriter');
  assert.equal(a[a.indexOf('--permission-mode') + 1], 'dontAsk');
  assert.deepEqual(a.filter((_, i) => a[i - 1] === '--plugin-dir'), [RAIZ_PLUGIN, '/plugins/ema']);
  assert.throws(() => argumentosDoMarketing({ prompt: 'p', campanha: camp, agente: 'estrategista' }), /inválido/);
  assert.equal(raizDoEma(RAIZ_PLUGIN, { ADV_EMA_DIR: join(TMP, 'nao-existe') }), null);

  assert.equal(await novo({ ligado: false }).marketing({ campanha: camp, tarefa: 'texto' }, ADVOGADA).catch((e) => e.status), 409);
  const ex = novo();
  assert.equal(await ex.marketing({ campanha: camp, tarefa: 'texto' }, { ...ADVOGADA, papel: 'equipe' }).catch((e) => e.status), 403);
  assert.equal(await ex.marketing({ campanha: camp, tarefa: 'peca' }, ADVOGADA).catch((e) => e.status), 400, 'peça sem anúncio');
  assert.equal(await ex.marketing({ campanha: camp, tarefa: 'publicar' }, ADVOGADA).catch((e) => e.status), 400);
  writeFileSync(REGISTRO, '');
  const x = await ex.marketing({ campanha: camp, tarefa: 'texto' }, ADVOGADA);
  assert.equal(await ex.marketing({ campanha: camp, tarefa: 'texto' }, ADVOGADA).catch((e) => e.status), 409, 'a mesma tarefa uma vez por vez');
  assert.equal((await esperar(ex, x.id)).estado, 'concluida');
  const ch = readFileSync(REGISTRO, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).at(-1);
  assert.equal(ch.cwd, ESC);
  const prompt = ch.argv[ch.argv.indexOf('-p') + 1];
  assert.match(prompt, new RegExp(`marketing/escritorio/${camp}/equipe/texto\\.json`));
  assert.match(prompt, /Provimento 205\/2021/);
  assert.equal(ex.listaMarketing(camp)[0].id, x.id);
  assert.ok(!ex.lista('').some((y) => y.id === x.id), 'não aparece na lista dos casos');
});

test('marketing: entregas da equipe — conferidas, cortadas, com alertas; antigas depois de mudar a campanha; a auditoria vai ao pacote', async () => {
  const m = await import('../../ferramentas/lib/escritorio/marketing.mjs');
  const esc = join(TMP, 'mkt');
  let c = m.criarCampanha(esc, { servico: 'bpc_loas', hoje: '2026-12-02' });
  const pasta = join(esc, 'marketing', 'escritorio', c.id, 'equipe');
  assert.deepEqual(m.entregasDaEquipe(esc, c.id), { campanha: c.id, versao: 1, texto: null, pecas: [], auditoria: null });
  const { mkdirSync, utimesSync } = await import('node:fs');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, 'texto.json'), JSON.stringify({ opcoes: [
    { anuncio: c.anuncios[0].codigo, texto: 'Consulta grátis!', titulo: 'x'.repeat(50) },
    { anuncio: 'ADS.999.IMG.X', texto: 'outro anúncio', titulo: 'ok' }, { texto: '' }] }));
  writeFileSync(join(pasta, `peca-${c.anuncios[0].codigo}.json`), '{ não é json');
  writeFileSync(join(pasta, 'auditoria.md'), 'Relatório\n\nVEREDITO: REPROVADO\n');
  let e = m.entregasDaEquipe(esc, c.id);
  assert.equal(e.texto.opcoes.length, 2);
  assert.equal(e.texto.opcoes[0].alertas[0].regra, 'art. 3º, I');
  assert.equal(e.texto.opcoes[0].fora_do_limite, true);
  assert.equal(e.texto.opcoes[1].anuncio, '', 'anúncio desconhecido não é ligado a nenhum');
  assert.equal(e.pecas[0].erro, 'o JSON da equipe não abriu');
  writeFileSync(join(pasta, `peca-${c.anuncios[0].codigo}.json`), JSON.stringify({ textOverlay: { headline: 'Aposentadoria garantida' } }));
  assert.deepEqual(m.entregasDaEquipe(esc, c.id).pecas[0].alertas.map((a) => a.regra), ['art. 6º'], 'o texto da arte passa pelos alertas');
  writeFileSync(join(pasta, `peca-${c.anuncios[0].codigo}.json`), '{ não é json');
  assert.equal(e.auditoria.veredito, 'REPROVADO');
  assert.equal(e.auditoria.atual, true);
  // A campanha mudou depois: a entrega fica "antes da última mudança".
  for (const f of ['texto.json', 'auditoria.md']) utimesSync(join(pasta, f), new Date('2026-01-01'), new Date('2026-01-01'));
  c = m.editarCampanha(esc, c.id, { versao: c.versao, mudancas: { whatsapp: { numero: '+55 11 90000-0000' } } });
  e = m.entregasDaEquipe(esc, c.id);
  assert.equal(e.auditoria.atual, false);
  const png = join(TMP, 'a.png'); writeFileSync(png, pngFicticio([200, 0, 0], [255, 255, 255], 16));
  c = m.definirMidia(esc, c.id, { versao: c.versao, anuncio: c.anuncios[0].codigo, arquivo: png });
  let p = JSON.parse(readFileSync(join(esc, 'marketing', 'escritorio', m.gerarPacote(esc, c.id, { versao: c.versao, conferi: true }).id, 'pacote', 'pacote.json'), 'utf8'));
  assert.deepEqual([p.auditoria_equipe.veredito, p.auditoria_equipe.atual], ['REPROVADO', false]);
  // Auditoria nova, depois o pacote: o pacote leva "atual", e gerar o pacote não deixa a entrega antiga.
  c = m.lerCampanha(esc, c.id);
  c = m.editarCampanha(esc, c.id, { versao: c.versao, mudancas: { verba_dia_centavos: 5000 } });
  writeFileSync(join(pasta, 'auditoria.md'), 'VEREDITO: APROVADO');
  c = m.gerarPacote(esc, c.id, { versao: c.versao, conferi: true });
  p = JSON.parse(readFileSync(join(esc, 'marketing', 'escritorio', c.id, 'pacote', 'pacote.json'), 'utf8'));
  assert.deepEqual([p.auditoria_equipe.veredito, p.auditoria_equipe.atual], ['APROVADO', true]);
  assert.equal(m.entregasDaEquipe(esc, c.id).auditoria.atual, true);
  assert.throws(() => m.pedidoDaEquipe(esc, c.id, { tarefa: 'peca' }), /anúncio/);
  assert.match(m.pedidoDaEquipe(esc, c.id, { tarefa: 'auditoria' }).prompt, /VEREDITO: APROVADO/);
});

test('executor automático (Lote C): só pedido da automação ou devolução, um de cada vez; pedido de pessoa passa na frente', async () => {
  const pasta = join(ESC, 'casos', CASO);
  // Cada execução falsa dura 1,5 s: a de pessoa precisa seguir ocupando o executor enquanto as outras entram na fila,
  // mesmo com a máquina carregada (com 400 ms o teste falhava sob carga: a primeira acabava antes).
  const ex = novo({ env: { FALSO_ESPERA: '1500' } });
  // Pedido comum (de pessoa) não roda sozinho; pedido para uma pessoa nunca vai para a IA.
  const comum = pedirNaFila();
  await assert.rejects(ex.rodarAutomatico({ caso: CASO, pedido: comum }), (e) => e.code === 'origem');
  const praPessoa = ADV('caso', 'pedir', '--caso', pasta, '--pessoa', 'Pedro (fictício)', '--texto', 'ligar para o cliente', '--por', 'Advogada responsável (fictício)').id;
  await assert.rejects(ex.rodar({ caso: CASO, pedido: praPessoa }, ADVOGADA), (e) => e.code === 'pessoa');
  // Origem automação (gravada pela lib, como o passo faz).
  const { registrarPedido } = await import('../../ferramentas/lib/escritorio/equipe.mjs');
  const a1 = registrarPedido(pasta, { metodo: 'triagem', por: 'ADV (automação)', origem: 'automacao' }).id;
  const a2 = registrarPedido(pasta, { agente: 'estrategista', texto: 'Devolvido (fictício)', por: 'Advogada responsável (fictício)', origem: 'devolucao' }).id;
  const ocupando = ex.rodar({ caso: CASO, pedido: comum }, ADVOGADA);   // uma de pessoa rodando
  const x1 = await ex.rodarAutomatico({ caso: CASO, pedido: a1 });
  assert.equal(x1.automatico, true);
  assert.equal(x1.por, 'ADV (automação)');
  await assert.rejects(ex.rodarAutomatico({ caso: CASO, pedido: a2 }), (e) => e.code === 'automatica', 'uma automática de cada vez');
  const p2 = ex.rodar({ caso: CASO, pedido: pedirNaFila() }, ADVOGADA);  // de pessoa, chegou depois: passa na frente da automática
  assert.ok(!['concluida', 'erro', 'cancelada'].includes(ex.execucao((await ocupando).id).estado), 'a de pessoa ainda ocupa o executor quando as outras chegam');
  const [h1, h2] = await Promise.all([ocupando, p2]);
  const fim = await esperar(ex, x1.id);
  const hp = await esperar(ex, h2.id);
  assert.ok(Date.parse(hp.inicio) < Date.parse(fim.inicio), 'o pedido da pessoa começou antes da automática');
  await esperar(ex, h1.id);
  assert.equal(ex.automaticaEmCurso(), false);
});

test('laço das automações: roda o passo pelo adv, manda o primeiro pedido e não começa outro com um em curso', async () => {
  const { criarLacoDasAutomacoes } = await import('../../painel-web/servidor/automacoes.mjs');
  const chamadas = []; const mandados = []; let emCurso = false;
  const leitorFalso = { escritorio: '/esc', escrever: async (args) => { chamadas.push(args); return { ligado: true, feito: [{ tipo: 'avancar', caso: 'c1', para: 'viabilidade' }], para_rodar: [{ caso: 'c1', pedido: 'aaaaaaaa' }, { caso: 'c2', pedido: 'bbbbbbbb' }] }; } };
  const executorFalso = { ligado: true, automaticaEmCurso: () => emCurso, rodarAutomatico: async (p) => { mandados.push(p.pedido); emCurso = true; return { id: 'x-000000000009' }; } };
  const laco = criarLacoDasAutomacoes({ leitor: leitorFalso, executor: executorFalso, agendar: () => null, cancelar: () => {} });
  await laco.passo();
  assert.deepEqual(chamadas[0], ['automacoes', 'passo', '--escritorio', '/esc']);
  assert.deepEqual(mandados, ['aaaaaaaa'], 'só o primeiro');
  await laco.passo();
  assert.equal(chamadas.length, 1, 'com uma automática em curso, nem roda o passo');
  assert.deepEqual([laco.ultimo().feito, laco.ultimo().para_rodar], [1, 2]);
});

test('isolamento do claude (auditoria 07/12/2026): sem configuração da conta, sem chave no ambiente, Glob/Grep sem regra solta, web só oficial', async () => {
  const { ambienteDoClaude, isolamentoDoClaude, FERRAMENTAS_CLI, DOMINIOS_WEB, ferramentasDaLia, LEITURAS_RESERVADAS } = await import('../../painel-web/servidor/lia.mjs');
  const { ferramentasDoPedido, ferramentasDoMarketing, NEGADAS_AO_MARKETING } = await import('../../painel-web/servidor/executor.mjs');
  const amb = ambienteDoClaude({ PATH: '/bin', HOME: '/h', ANTHROPIC_API_KEY: 'sk-ant-x', FAL_KEY: 'f', ADV_TOKEN_WHATSAPP: 't', CLAUDE_CODE_OAUTH_TOKEN: 'o', SENHA_X: 's' });
  assert.deepEqual(Object.keys(amb).sort(), ['CLAUDE_CODE_OAUTH_TOKEN', 'HOME', 'PATH'], 'a chave da API não passa na frente do login');
  for (const modo of ['pedido', 'conversa', 'lia', 'marketing']) {
    const a = isolamentoDoClaude(RAIZ_PLUGIN, modo);
    assert.equal(a[a.indexOf('--setting-sources') + 1], '');
    assert.ok(a.includes('--strict-mcp-config'));
    assert.equal(a[a.indexOf('--tools') + 1], FERRAMENTAS_CLI[modo].join(','));
    assert.equal(a.includes('--mcp-config'), modo !== 'marketing');
  }
  assert.ok(!FERRAMENTAS_CLI.marketing.includes('Bash') && !FERRAMENTAS_CLI.marketing.includes('WebFetch'));
  assert.ok(!FERRAMENTAS_CLI.lia.includes('WebFetch') && !FERRAMENTAS_CLI.conversa.includes('Write'));
  const pedido = ferramentasDoPedido(CASO, RAIZ_PLUGIN);
  const lia = ferramentasDaLia(RAIZ_PLUGIN, '');
  const mkt = ferramentasDoMarketing('2026-12-08-ficticia-1', RAIZ_PLUGIN, RAIZ_PLUGIN);
  for (const lista of [pedido, lia, mkt]) {
    assert.ok(!lista.includes('Glob') && !lista.includes('Grep'), 'Glob/Grep liberados sem caminho liam o computador inteiro');
    assert.ok(!lista.includes('WebFetch'), 'WebFetch só com domínio');
  }
  assert.deepEqual(pedido.filter((x) => x.startsWith('WebFetch(')), DOMINIOS_WEB.map((d) => `WebFetch(domain:${d})`));
  assert.ok(pedido.includes('mcp__adv-dados') && !pedido.some((x) => x.startsWith('mcp__plugin_')));
  assert.ok(LEITURAS_RESERVADAS.includes('Read(//run/secrets/**)') && LEITURAS_RESERVADAS.includes('Read(./.painel-web/*.json)'));
  assert.ok(NEGADAS_AO_MARKETING.includes('Read(./casos/**)'));
  const { MODELO_COORDENADOR } = await import('../../painel-web/servidor/executor.mjs');
  const args = argumentosDoClaude({ prompt: 'p', caso: CASO });
  assert.equal(args[args.indexOf('--model') + 1], MODELO_COORDENADOR);
  assert.match(readFileSync(join(RAIZ_PLUGIN, 'referencias', 'roteamento.md'), 'utf8'), new RegExp(`Coordenador: .*\`${MODELO_COORDENADOR}\``));
});

test('0.151.0: com ADV_SO_CASO o adv não alcança outro caso nem o escritório (A4)', () => {
  const meu = join(ESC, 'casos', CASO);
  const outro = join(ESC, 'casos', '2026-010-outro-ficticio');
  mkdirSync(join(outro, 'adv'), { recursive: true });
  writeFileSync(join(outro, 'adv', 'segredo.txt'), 'dado de outro caso (fictício)');
  const rodar = (...a) => spawnSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), ...a, '--json'], { cwd: meu, encoding: 'utf8', env: { ...process.env, ADV_SO_CASO: meu, ADV_ESCRITORIO: ESC } });
  assert.equal(rodar('caso', 'status', '--caso', '.').status, 0);
  for (const a of [['caso', 'status', '--caso', '../2026-010-outro-ficticio'], ['caso', 'status', '--caso', outro], ['cnis', 'ler', join(outro, 'adv', 'segredo.txt')],
    ['cnis', 'ler', '../2026-010-outro-ficticio/adv/segredo.txt'], ['caso', 'status', `--caso=${outro}`], ['intimacoes']]) {
    const r = rodar(...a);
    assert.equal(r.status, 2, a.join(' '));
    assert.match(r.stderr, /pasta do caso|separada do valor|--processo/, a.join(' '));
  }
  rmSync(outro, { recursive: true, force: true });
});

test('0.151.0: teto de gasto do dia recusa pedido e conversa; o limite de cada execução é o que resta (M11)', async () => {
  const pid = pedirNaFila('triagem');
  const pasta = join(ESC, '.painel-web', 'execucoes');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, 'x-aaaaaaaaaaaa.json'), JSON.stringify({ id: 'x-aaaaaaaaaaaa', criada_em: new Date().toISOString(), custo_usd: 1000, estado: 'concluida', eventos: [] }));
  const ex = novo({ tetoDia: 1002 });
  assert.equal(ex.estado().teto_dia_usd, 1002);
  const cheio = novo({ tetoDia: 1 });
  await assert.rejects(cheio.rodar({ caso: CASO, pedido: pid }, ADVOGADA), { code: 'teto_dia' });
  assert.throws(() => cheio.perguntar({ caso: CASO, agente: 'redator', mensagem: 'oi' }, ADVOGADA), { code: 'teto_dia' });
  const gasto = ex.estado().gasto_dia_usd;
  const justo = novo({ tetoDia: gasto + 2 });
  const x = await justo.rodar({ caso: CASO, pedido: pid }, ADVOGADA);
  await esperar(justo, x.id);
  const argv = JSON.parse(readFileSync(REGISTRO, 'utf8').trim().split('\n').at(-1)).argv;
  assert.equal(argv[argv.indexOf('--max-budget-usd') + 1], '2');
  rmSync(join(pasta, 'x-aaaaaaaaaaaa.json'));
});

test('0.151.0: o ema instalado na conta é achado e vai por --plugin-dir (M10)', async () => {
  const { raizDoEma } = await import('../../painel-web/servidor/executor.mjs');
  const conta = join(TMP, 'conta');
  const instalado = join(conta, 'cache', 'ema');
  mkdirSync(join(instalado, '.claude-plugin'), { recursive: true });
  writeFileSync(join(instalado, '.claude-plugin', 'plugin.json'), '{}');
  mkdirSync(join(conta, 'plugins'), { recursive: true });
  writeFileSync(join(conta, 'plugins', 'installed_plugins.json'), JSON.stringify({ version: 2, plugins: { 'ema@ema-local': [{ installPath: instalado }] } }));
  assert.equal(raizDoEma(join(TMP, 'sem-irmao', 'adv'), { CLAUDE_CONFIG_DIR: conta }), instalado);
  assert.equal(raizDoEma(join(TMP, 'sem-irmao', 'adv'), { CLAUDE_CONFIG_DIR: join(TMP, 'vazia') }), null);
});
