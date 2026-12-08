// Testes do executor nativo via API Messages (agente-api.mjs), sem Claude CLI: Lia multi-turno com ferramentas e bloqueio
// de escrita/--gravar, pedido à equipe gravando no caso e recusando fora, limite de gasto e estado().
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync, writeFileSync, mkdirSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarLeitor } from '../../painel-web/servidor/adv.mjs';
import { criarExecutor, argumentosDoClaude, argumentosDoMarketing } from '../../painel-web/servidor/executor.mjs';
import { executarViaApi, executarAdvSeguro } from '../../painel-web/servidor/agente-api.mjs';
import { LEITURAS_RESERVADAS } from '../../painel-web/servidor/lia.mjs';
import { TAREFAS_EQUIPE } from '../../ferramentas/lib/escritorio/marketing.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-agente-api-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
const CASO = '2026-009-benedito';
const ADV = (...a) => JSON.parse(execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), ...a, '--json'], { encoding: 'utf8' }));
const leitor = criarLeitor(ESC);
const ADVOGADA = { nome: 'Advogada Teste', papel: 'advogada', login: 'advogada' };

// Limite por tempo (30 s), não por número de tentativas: sob carga da suíte inteira, 5 s não bastavam (06/12/2026).
const esperar = async (ex, id) => {
  const limite = Date.now() + 30_000;
  while (Date.now() < limite) {
    const x = ex.execucao(id);
    if (['concluida', 'erro', 'cancelada'].includes(x.estado)) return x;
    await new Promise((ok) => setTimeout(ok, 25));
  }
  throw new Error('execução não terminou');
};

test.after(() => rmSync(TMP, { recursive: true, force: true }));

test('executor via API: Lia consulta adv/arquivos, bloqueia escrita e --gravar, devolve proposta e registra custo', async () => {
  let passo = 0;
  const chamadas = [];
  const fetchMock = async (_url, init) => {
    const corpo = JSON.parse(init.body);
    chamadas.push(corpo);
    passo++;
    if (passo === 1) {
      // 1ª volta: tenta comando bloqueado (--gravar), tentativa de escrita e consulta válida adv dia
      return new Response(JSON.stringify({
        stop_reason: 'tool_use',
        usage: { input_tokens: 1000, output_tokens: 200 },
        content: [
          { type: 'tool_use', id: 't1', name: 'adv_comando', input: { args: ['caso', 'resumo', '--caso', `casos/${CASO}`, '--gravar'] } },
          { type: 'tool_use', id: 't2', name: 'escrever_arquivo', input: { caminho: `casos/${CASO}/fora.txt`, conteudo: 'nao' } },
          { type: 'tool_use', id: 't3', name: 'adv_comando', input: { args: ['dia'] } },
        ],
      }), { status: 200 });
    }
    if (passo === 2) {
      return new Response(JSON.stringify({
        stop_reason: 'end_turn',
        usage: { input_tokens: 1200, output_tokens: 150 },
        content: [{
          type: 'text',
          text: `Há prazos em aberto no escritório.\n\n\`\`\`proposta\n{"acao":"anotar","caso":"${CASO}","texto":"Conferir CNIS na API."}\n\`\`\``,
        }],
      }), { status: 200 });
    }
    // 2º turno da mesma conversa (deve enviar histórico do turno 1)
    return new Response(JSON.stringify({
      stop_reason: 'end_turn',
      usage: { input_tokens: 500, output_tokens: 80 },
      content: [{ type: 'text', text: 'Sim, confirmado para o caso do Benedito.' }],
    }), { status: 200 });
  };

  const ex = criarExecutor({
    escritorio: ESC,
    leitor,
    ligado: true,
    apiForcado: true,
    ambiente: { ...process.env, ANTHROPIC_API_KEY: 'sk-ant-mock' },
    fetchFn: fetchMock,
  });

  assert.equal(ex.estado().ligado, true);
  assert.ok(['anthropic-api', 'claude-cli'].includes(ex.estado().modo));

  const t1 = ex.perguntar({ lia: true, mensagem: 'Como está o dia?' }, ADVOGADA);
  const r1 = await esperar(ex, t1.execucao.id);
  assert.equal(r1.estado, 'concluida', r1.erro);
  assert.ok(r1.custo_usd > 0);
  // Confere que --gravar e ferramenta desconhecida (escrever_arquivo não existe na Lia) geraram recusa
  const recusas = r1.eventos.filter((e) => e.tipo === 'recusa');
  assert.equal(recusas.length, 2);

  const cv1 = ex.conversaDaLia(t1.conversa.id, ADVOGADA);
  assert.equal(cv1.turnos[0].propostas.length, 1);
  assert.equal(cv1.turnos[0].propostas[0].acao, 'anotar');

  // Continua a conversa (multi-turno)
  const t2 = ex.perguntar({ lia: true, conversa: t1.conversa.id, mensagem: 'Qual caso?' }, ADVOGADA);
  const r2 = await esperar(ex, t2.execucao.id);
  assert.equal(r2.estado, 'concluida');
  assert.equal(chamadas[2].messages.length, 3, 'turno 2 leva pergunta 1 + resposta 1 + pergunta 2');
});

test('executor via API: pedido à equipe grava só dentro do caso e fecha o pedido ao concluir', async () => {
  const pid = ADV('caso', 'pedir', '--caso', join(ESC, 'casos', CASO), '--agente', 'calculista', '--por', 'Advogada Teste').id;
  let passo = 0;
  const fetchMock = async () => {
    passo++;
    if (passo === 1) {
      return new Response(JSON.stringify({
        stop_reason: 'tool_use',
        usage: { input_tokens: 400, output_tokens: 100 },
        content: [
          { type: 'tool_use', id: 'w1', name: 'escrever_arquivo', input: { caminho: '../fora-do-caso.txt', conteudo: 'bloqueado' } },
          { type: 'tool_use', id: 'w2', name: 'escrever_arquivo', input: { caminho: `casos/${CASO}/adv/nota-api.md`, conteudo: '# Nota API\nCalculado.' } },
        ],
      }), { status: 200 });
    }
    return new Response(JSON.stringify({
      stop_reason: 'end_turn',
      usage: { input_tokens: 200, output_tokens: 50 },
      content: [{ type: 'text', text: 'Gravei adv/nota-api.md no caso.' }],
    }), { status: 200 });
  };

  const ex = criarExecutor({
    escritorio: ESC,
    leitor,
    ligado: true,
    apiForcado: true,
    ambiente: { ...process.env, ANTHROPIC_API_KEY: 'sk-ant-mock' },
    fetchFn: fetchMock,
  });

  const x0 = await ex.rodar({ caso: CASO, pedido: pid }, ADVOGADA);
  const xf = await esperar(ex, x0.id);
  assert.equal(xf.estado, 'concluida', xf.erro);
  assert.ok(!existsSync(join(ESC, 'fora-do-caso.txt')));
  assert.equal(readFileSync(join(ESC, 'casos', CASO, 'adv', 'nota-api.md'), 'utf8'), '# Nota API\nCalculado.');
  assert.equal(xf.eventos.filter((e) => e.tipo === 'recusa').length, 1);

  const casoJson = JSON.parse(readFileSync(join(ESC, 'casos', CASO, 'caso.json'), 'utf8'));
  assert.equal(casoJson.pedidos.find((p) => p.id === pid).estado, 'feito');
});

test('executor via API: respeita orçamento máximo (error_max_budget_usd)', async () => {
  const fetchMock = async () => new Response(JSON.stringify({
    stop_reason: 'tool_use',
    usage: { input_tokens: 2_000_000, output_tokens: 100_000 }, // excede $1 de cara no tier opus/sonnet
    content: [{ type: 'text', text: 'parcial' }],
  }), { status: 200 });

  const ex = criarExecutor({
    escritorio: ESC,
    leitor,
    ligado: true,
    orcamento: 0.5,
    apiForcado: true,
    ambiente: { ...process.env, ANTHROPIC_API_KEY: 'sk-ant-mock' },
    fetchFn: fetchMock,
  });

  const t = ex.perguntar({ lia: true, mensagem: 'Teste orçamento' }, ADVOGADA);
  const r = await esperar(ex, t.execucao.id);
  assert.equal(r.estado, 'erro');
  assert.match(r.erro, /limite de US\$ 0\.5/);
});

// 0.148.2: listar e buscar sem pasta varriam o escritório inteiro (chaves e logins), e `--opção=valor` passava.
test('API: chaves e dados de acesso não saem por leitura, lista, busca nem pelo adv', async () => {
  mkdirSync(join(ESC, 'chaves'), { recursive: true });
  mkdirSync(join(ESC, '.painel-web'), { recursive: true });
  writeFileSync(join(ESC, 'chaves', 'adv.env'), 'ANTHROPIC_API_KEY=SEGREDO-FICTICIO\n');
  writeFileSync(join(ESC, '.painel-web', 'usuarios.json'), '{"hash":"SEGREDO-FICTICIO"}\n');
  writeFileSync(join(ESC, 'casos', CASO, 'copia.env'), 'X=SEGREDO-FICTICIO\n');
  symlinkSync(join(ESC, 'chaves', 'adv.env'), join(ESC, 'casos', CASO, 'atalho.txt'));
  const pedidos = [
    ['buscar_texto', { padrao: 'SEGREDO' }], ['listar_arquivos', {}], ['listar_arquivos', { diretorio: `casos/${CASO}` }],
    ['ler_arquivo', { caminho: 'chaves/adv.env' }], ['ler_arquivo', { caminho: 'CHAVES/adv.env' }], ['ler_arquivo', { caminho: `casos/${CASO}/atalho.txt` }],
  ];
  const doPedido = [['ler_arquivo', { caminho: '.painel-web/usuarios.json' }], ['escrever_arquivo', { caminho: `casos/${CASO}/atalho.txt`, conteudo: 'x' }]];
  for (const [modo, lista] of [['lia', pedidos], ['pedido', [...pedidos, ...doPedido]]]) {
    let volta = 0; let resultados;
    const fetchFn = async (_u, o) => {
      if (volta++) resultados = JSON.parse(o.body).messages.at(-1).content;
      return new Response(JSON.stringify(volta === 1
        ? { stop_reason: 'tool_use', usage: {}, content: lista.map(([name, input], i) => ({ type: 'tool_use', id: `t${i}`, name, input })) }
        : { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: 'fim' }] }), { status: 200 });
    };
    await executarViaApi({ x: { id: 'e', eventos: [], prompt: 'oi', caso: CASO }, cv: modo === 'lia' ? { agente: 'lia', id: 'c', turnos: [] } : null,
      esc: ESC, raiz: RAIZ, orcamento: 1, tempoMaximoMin: 1, modelos: {}, regras: {}, ambiente: { ANTHROPIC_API_KEY: 'sk-ant-mock' }, gravar() {},
      execucoes: new Map(), anexos: { pastaDaConversa: () => '' }, fetchFn, onTerminar: async () => {} });
    const tudo = resultados.map((r) => r.content).join('\n');
    assert.doesNotMatch(tudo, /SEGREDO-FICTICIO|adv\.env|usuarios\.json|copia\.env|atalho\.txt:/, modo);
  }
  assert.match(readFileSync(join(ESC, 'chaves', 'adv.env'), 'utf8'), /SEGREDO/, 'o atalho não serve para gravar');
});

test('API: o adv recusa opção colada ao valor e arquivo fora do escritório ou reservado', async () => {
  const rodar = (args) => executarAdvSeguro({ args, esc: ESC, raiz: RAIZ, modo: 'lia', comandosPermitidos: ['dia', 'bpc'] });
  await assert.rejects(rodar(['dia', '--gravar=sim']), /separada/);
  await assert.rejects(rodar(['dia', '--caso=/etc=/../..']), /separada/);
  await assert.rejects(rodar(['bpc', '/etc/hostname']), /bloqueado/);
  await assert.rejects(rodar(['bpc', 'chaves/adv.env']), /bloqueado/);
  await assert.rejects(rodar(['bpc', '../fora.json']), /bloqueado/);
  assert.ok(await rodar(['dia']));
});

test('CLI: os quatro modos negam a leitura do que é reservado', () => {
  const args = [argumentosDoClaude({ prompt: 'p', caso: CASO }),
    argumentosDoClaude({ prompt: 'p', caso: CASO, conversa: { agente: 'calculista', sessao: 's' } }),
    argumentosDoClaude({ prompt: 'p', conversa: { agente: 'lia', sessao: 's' } }),
    argumentosDoMarketing({ prompt: 'p', campanha: '2026-12-07-bpc-1', agente: TAREFAS_EQUIPE[Object.keys(TAREFAS_EQUIPE)[0]].agente, ema: null })];
  for (const a of args) {
    const i = a.indexOf('--disallowedTools');
    assert.ok(i > 0 && LEITURAS_RESERVADAS.every((r) => a.slice(i).includes(r)));
  }
});

test('API: recusa e resposta cortada terminam em erro; sobrecarga tenta de novo; esforço da tabela (auditoria 07/12/2026)', async () => {
  const { executarViaApi, MAX_TOKENS_API } = await import('../../painel-web/servidor/agente-api.mjs');
  const esc = mkdtempSync(join(tmpdir(), 'adv-api-parada-'));
  mkdirSync(join(esc, 'casos', '2026-001-maria-ficticia'), { recursive: true });
  const rodar = async (respostas, agente = 'redator') => {
    const corpos = [];
    const x = { id: 'x-000000000001', caso: '2026-001-maria-ficticia', agente, prompt: 'p', eventos: [] };
    let final;
    await executarViaApi({ x, cv: null, esc, raiz: RAIZ, orcamento: 5, tempoMaximoMin: 1, modelos: { redator: 'opus', relacionamento: 'haiku' },
      regras: { execucao: 'r', comandosPedido: [], negadasPedido: [] }, ambiente: { ANTHROPIC_API_KEY: 'sk-ant-mock' }, gravar() {}, execucoes: new Map(), anexos: {},
      fetchFn: async (_u, o) => { corpos.push({ corpo: JSON.parse(o.body), cabecalhos: o.headers }); const r = respostas.shift(); return r.status ? new Response('ocupado', { status: r.status, headers: { 'retry-after': '0.01' } }) : new Response(JSON.stringify({ usage: {}, ...r }), { status: 200 }); },
      onTerminar: ({ estado }) => { final = estado; } });
    return { x, final, corpos };
  };
  try {
    const recusa = await rodar([{ stop_reason: 'refusal', stop_details: { category: 'cyber' }, content: [] }]);
    assert.equal(recusa.final, 'erro');
    assert.match(recusa.x.erro, /recusou.*cyber/);
    const cortada = await rodar([{ stop_reason: 'max_tokens', content: [{ type: 'text', text: 'A petição começa' }] }]);
    assert.equal(cortada.final, 'erro');
    assert.match(cortada.x.erro, /cortada/);
    const ok = await rodar([{ status: 529 }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'pronto' }] }]);
    assert.equal(ok.final, 'concluida');
    assert.equal(ok.corpos.length, 2, 'tentou de novo depois do 529');
    const c = ok.corpos[1].corpo;
    assert.equal(c.max_tokens, MAX_TOKENS_API);
    assert.equal(c.output_config?.effort, 'high', 'redator: esforço high da tabela');
    assert.deepEqual(c.cache_control, { type: 'ephemeral' });
    assert.equal(c.fallbacks, 'default');
    const haiku = await rodar([{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }], 'relacionamento');
    assert.equal(haiku.corpos[0].corpo.fallbacks, undefined, 'Haiku 5.5 não tem fallback no servidor');
    assert.equal(haiku.corpos[0].corpo.output_config?.effort, 'low');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});
