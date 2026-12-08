// 0.149.0: Claude CLI primeiro, API como reserva só quando o CLI falha antes de responder; mesmas regras nos dois.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarLeitor } from '../../painel-web/servidor/adv.mjs';
import { criarExecutor, argumentosDoClaude, ferramentasDoPedido, motivoDoCli, COMANDOS_DO_PEDIDO, NEGADAS_DO_PEDIDO } from '../../painel-web/servidor/executor.mjs';
import { executarViaApi, executarAdvSeguro } from '../../painel-web/servidor/agente-api.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-cli-api-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
const CASO = '2026-009-benedito';
const ADVOGADA = { nome: 'Advogada Teste', papel: 'advogada', login: 'advogada' };
test.after(() => rmSync(TMP, { recursive: true, force: true }));

// "claude" de mentira: o comportamento vem do arquivo modo.txt; os argumentos recebidos vão para args.jsonl.
const FALSO = join(TMP, 'claude-falso.mjs');
writeFileSync(FALSO, `
import { readFileSync, appendFileSync } from 'node:fs';
const modo = readFileSync(${JSON.stringify(join(TMP, 'modo.txt'))}, 'utf8');
if (process.argv[2] === 'auth') { console.log(JSON.stringify({ loggedIn: modo !== 'sem_login' })); process.exit(0); }
appendFileSync(${JSON.stringify(join(TMP, 'args.jsonl'))}, JSON.stringify(process.argv.slice(2)) + '\\n');
const sai = (o) => console.log(JSON.stringify(o));
const fim = (erro, texto, custo = 0) => sai({ type: 'result', subtype: 'success', is_error: erro, result: texto, total_cost_usd: custo });
if (modo === 'ok') fim(false, 'resposta do CLI', 0.01);
if (modo === 'sem_login') { fim(true, 'Not logged in · Please run /login'); process.exit(1); }
if (modo === 'usou_ferramenta') { sai({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: {} }] } }); fim(true, 'quebrou'); process.exit(1); }
if (modo === 'gastou') { fim(true, 'quebrou', 0.5); process.exit(1); }
`);

const chamadas = [];
const api = async (_u, init) => { chamadas.push(JSON.parse(init.body)); return new Response(JSON.stringify({ stop_reason: 'end_turn', usage: { input_tokens: 100, output_tokens: 50 }, content: [{ type: 'text', text: 'resposta da API' }] }), { status: 200 }); };
const modo = (m) => writeFileSync(join(TMP, 'modo.txt'), m);
const executor = (chave = 'sk-ant-mock') => {
  const ambiente = { ...process.env, ADV_DOCKER: '1' };
  delete ambiente.ANTHROPIC_API_KEY;
  if (chave) ambiente.ANTHROPIC_API_KEY = chave;
  return criarExecutor({ escritorio: ESC, leitor: criarLeitor(ESC), ligado: true, bin: process.execPath, binArgs: [FALSO], ambiente, fetchFn: api });
};
const perguntar = async (ex, conversa) => {
  const t = ex.perguntar({ lia: true, conversa, mensagem: 'Como está o dia?' }, ADVOGADA);
  const limite = Date.now() + 30_000;
  while (!['concluida', 'erro'].includes(ex.execucao(t.execucao.id).estado) && Date.now() < limite) await new Promise((ok) => setTimeout(ok, 25));
  return { conversa: t.conversa.id, x: ex.execucao(t.execucao.id) };
};
const argsDoCli = () => JSON.parse(readFileSync(join(TMP, 'args.jsonl'), 'utf8').trim().split('\n').at(-1));

test('CLI responde: a API não é chamada', async () => {
  modo('ok'); chamadas.length = 0;
  const { x } = await perguntar(executor());
  assert.equal(x.estado, 'concluida', x.erro);
  assert.equal(x.caminho, 'cli');
  assert.equal(chamadas.length, 0);
});

test('CLI sem login e com chave: a API responde, e a volta ao CLI leva a conversa numa sessão nova', async () => {
  modo('sem_login'); chamadas.length = 0;
  const ex = executor();
  const um = await perguntar(ex);
  assert.equal(um.x.estado, 'concluida', um.x.erro);
  assert.deepEqual([um.x.caminho, um.x.reserva, um.x.resumo], ['api', 'sem_login', 'resposta da API']);
  assert.ok(um.x.custo_usd > 0);
  assert.equal(um.x.eventos.filter((e) => e.tipo === 'fim').length, 1, 'o fim do CLI vira aviso');
  const primeira = argsDoCli();
  modo('ok');
  const dois = await perguntar(ex, um.conversa);
  const a = argsDoCli();
  assert.equal(dois.x.caminho, 'cli');
  assert.ok(!a.includes('--resume'));
  assert.notEqual(a[a.indexOf('--session-id') + 1], primeira[primeira.indexOf('--session-id') + 1]);
  assert.match(a[1], /Conversa até aqui[\s\S]*resposta da API/);
  await perguntar(ex, um.conversa);
  assert.ok(argsDoCli().includes('--resume'), 'depois de responder, o CLI retoma a própria sessão');
});

test('CLI que já usou ferramenta ou já gastou não é repetido pela API', async () => {
  for (const m of ['usou_ferramenta', 'gastou']) {
    modo(m); chamadas.length = 0;
    const { x } = await perguntar(executor());
    assert.deepEqual([x.estado, x.caminho, chamadas.length], ['erro', 'cli', 0], m);
  }
});

test('CLI sem login e sem chave: a mensagem diz o que fazer, e o log também', async () => {
  modo('sem_login'); chamadas.length = 0;
  const ex = executor(null);
  const { x } = await perguntar(ex);
  assert.match(x.erro, /não está logado.*docker exec -it adv-painel claude auth login.*chave da API/s);
  assert.equal(chamadas.length, 0);
  assert.match(await ex.descreverCaminhos(), /^ATENÇÃO:.*não está logado/);
  assert.match(await executor().descreverCaminhos(), /pela API/);
  modo('ok');
  assert.match(await executor().descreverCaminhos(), /Claude CLI primeiro, API como reserva/);
  assert.equal(motivoDoCli('Claude AI usage limit reached'), 'limite');
});

test('pedido à equipe: lista fechada de comandos, igual no CLI e na API', async () => {
  const f = ferramentasDoPedido(CASO).filter((r) => r.startsWith('Bash('));
  assert.ok(f.length && !f.some((r) => /adv\.mjs"? \*\)$/.test(r)), 'nenhuma regra libera o adv inteiro');
  for (const c of ['caso decidir', 'caso aprovar', 'caso excluir', 'caso cumprir', 'caso pedir', 'whatsapp', 'assinatura', 'config', 'chaves', 'lixeira']) {
    assert.ok(!COMANDOS_DO_PEDIDO.includes(c), c);
    assert.ok(!f.some((r) => r.includes(` ${c} `) || r.endsWith(` ${c})`)), c);
  }
  const a = argumentosDoClaude({ prompt: 'p', caso: CASO });
  assert.ok(NEGADAS_DO_PEDIDO.every((r) => a.slice(a.indexOf('--disallowedTools')).includes(r)));
  const rodar = (args) => executarAdvSeguro({ args, esc: ESC, raiz: RAIZ, modo: 'pedido', comandosPermitidos: COMANDOS_DO_PEDIDO, opcoesNegadas: ['--aprovar'], caso: CASO });
  await assert.rejects(rodar(['caso', 'decidir', '--caso', `casos/${CASO}`, '--decisao', 'aceitar', '--por', 'x']), /não permitido/);
  await assert.rejects(rodar(['whatsapp', 'aprovar']), /não permitido/);
  await assert.rejects(rodar(['peca', 'contratacao', '--caso', `casos/${CASO}`, '--aprovar']), /de uma pessoa/);
  await assert.rejects(rodar(['caso', 'status', '--caso', 'casos/2026-001-outro']), /Só o caso/);
  assert.ok(await rodar(['caso', 'status', '--caso', `casos/${CASO}`]));
});

/** Uma volta da API pedindo as ferramentas; devolve as respostas que o modelo receberia. */
async function viaApi(modoDaVez, lista) {
  let volta = 0; let respostas;
  const fetchFn = async (_u, o) => {
    if (volta++) respostas = JSON.parse(o.body).messages.at(-1).content;
    return new Response(JSON.stringify(volta === 1
      ? { stop_reason: 'tool_use', usage: {}, content: lista.map(([name, input], i) => ({ type: 'tool_use', id: `t${i}`, name, input })) }
      : { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: 'fim' }] }), { status: 200 });
  };
  await executarViaApi({ x: { id: 'e', eventos: [], prompt: 'oi', caso: CASO }, cv: modoDaVez === 'lia' ? { agente: 'lia', id: 'c', turnos: [] } : null,
    esc: ESC, raiz: RAIZ, orcamento: 1, tempoMaximoMin: 1, modelos: {}, regras: { comandosPedido: COMANDOS_DO_PEDIDO, negadasPedido: ['--aprovar'] },
    ambiente: { ANTHROPIC_API_KEY: 'sk-ant-mock' }, gravar() {}, execucoes: new Map(), anexos: { pastaDaConversa: () => '' }, fetchFn, onTerminar: async () => {} });
  return respostas;
}

test('API: a Lia não grava, não envia e não aprova; o pedido não edita o caso.json', async () => {
  const antes = readFileSync(join(ESC, 'casos', CASO, 'caso.json'), 'utf8');
  const adv = (...args) => ['adv_comando', { args }];
  const lia = await viaApi('lia', [
    ['escrever_arquivo', { caminho: `casos/${CASO}/lia.txt`, conteudo: 'x' }],
    adv('caso', 'resumo', '--caso', `casos/${CASO}`, '--gravar'), adv('intimacoes', '--registrar'),
    adv('caso', 'decidir', '--caso', `casos/${CASO}`), adv('caso', 'anotar', '--caso', `casos/${CASO}`, '--texto', 'x'),
    adv('whatsapp', 'enviar'), adv('assinatura', 'enviar', '--confirmar'), adv('peca', 'contratacao', '--caso', `casos/${CASO}`, '--aprovar'),
  ]);
  assert.ok(lia.every((r) => r.is_error), JSON.stringify(lia));
  const pedido = await viaApi('pedido', [
    ['escrever_arquivo', { caminho: `casos/${CASO}/caso.json`, conteudo: '{}' }], ['escrever_arquivo', { caminho: `casos/${CASO}/historico.jsonl`, conteudo: '' }],
    adv('caso', 'aprovar', '--caso', `casos/${CASO}`, '--portao', '2', '--por', 'x'),
  ]);
  assert.ok(pedido.every((r) => r.is_error), JSON.stringify(pedido));
  assert.equal(readFileSync(join(ESC, 'casos', CASO, 'caso.json'), 'utf8'), antes);
  assert.ok(!existsSync(join(ESC, 'casos', CASO, 'lia.txt')));
});
