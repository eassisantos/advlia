// Testes do executor nativo via API Messages (agente-api.mjs), sem Claude CLI: Lia multi-turno com ferramentas e bloqueio
// de escrita/--gravar, pedido à equipe gravando no caso e recusando fora, limite de gasto e estado().
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarLeitor } from '../../painel-web/servidor/adv.mjs';
import { criarExecutor } from '../../painel-web/servidor/executor.mjs';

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
