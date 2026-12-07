// Lote 5 de docs/plano-dois-whatsapps-e-atendimento.md (06/12/2026): documentação no painel. A página "Como funciona o
// escritório" com o glossário, a descrição das telas, os passos dos canais, um cartão por canal (teste e QR da Evolution
// pela instância do canal) e os textos que estavam incoerentes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { montarEscritorio } from '../dados/escritorio-de-teste.mjs';
import { definirCanal } from '../../ferramentas/lib/atendimento/canais.mjs';
import { evoConfig, testarIntegracao } from '../../painel-web/servidor/integracoes.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
/** Só o que vai à tela: os textos entre aspas, sem os comentários. */
const VISIVEL = APP.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).join('\n');

test('página Como funciona: rota, menu, os passos do anúncio ao acompanhamento e o glossário', () => {
  assert.match(APP, /r\[1\] === 'como-funciona'\) tela = telaComoFunciona\(\)/);
  assert.match(APP, /\{ id: 'como-funciona', nome: 'Como funciona'/);
  for (const p of ['Anúncio', 'Primeira mensagem', 'Proposta', 'Aceite e contrato', 'Assinatura', 'Acompanhamento']) assert.match(APP, new RegExp(`titulo: '${p}'`));
  for (const t of ['Lia', 'Atendente do WhatsApp \\(IA\\)', 'Equipe de IA', 'Equipe', 'Portão', 'Canal', 'Fase × etapa', 'Conta de publicação']) assert.match(APP, new RegExp(`\\['${t}', '`));
  assert.match(APP, /\['Lia', 'A assistente do painel\.[^']*nunca fala com clientes/);
});

test('descrição nas telas Início, Funil, Conversas e Aprovações', () => {
  for (const k of ['hoje', 'funil', 'conversas', 'aprovacoes']) {
    assert.match(APP, new RegExp(`${k}: \\['`), `descrição de ${k}`);
    assert.match(APP, new RegExp(`sobreTela\\('${k}'`), `botão em ${k}`);
  }
});

test('primeiros passos dos canais e da IA, sem contar como pendente o que não foi conferido', () => {
  for (const id of ['claude', 'wa-atendimento', 'wa-oficial', 'roteiros', 'proposta', 'zapsign', 'executor']) assert.match(APP, new RegExp(`\\{ id: '${id}', (?:opcional: true, )?nome: '`));
  // 0.142.0 (item 252): uma contagem só; o que não foi conferido (feito: null) não conta como pendente nem como feito.
  assert.match(APP, /obrig\.filter\(\(p\) => p\.feito === false\)/);
  assert.match(APP, /obrig\.filter\(\(p\) => p\.feito === true\)/);
});

test('textos incoerentes corrigidos (não voltam)', () => {
  assert.doesNotMatch(VISIVEL, /túnel seguro/);
  assert.doesNotMatch(VISIVEL, /ADV_EXECUTOR=1[^']*\(com HTTPS\)|ADV_EXECUTOR=1 e ADV_HTTPS=1/, 'o executor não exige HTTPS');
  assert.doesNotMatch(VISIVEL, /Nome de quem contrata/);
  assert.doesNotMatch(VISIVEL, /conta claude/);
  assert.doesNotMatch(VISIVEL, /text: '[^']*LíderHub/);
  assert.doesNotMatch(VISIVEL, /'A Lia no WhatsApp'/);
});

test('Integrações: teste e QR da Evolution pela instância do canal; canal desconhecido ou da Meta recusa', async () => {
  const esc = montarEscritorio(mkdtempSync(join(tmpdir(), 'adv-lote5-')));
  const antes = { ...process.env };
  try {
    Object.assign(process.env, { EVOLUTION_API_URL: 'http://evo.teste/', EVOLUTION_API_KEY: 'chave-de-teste', EVOLUTION_INSTANCE: 'do-ambiente' });
    definirCanal(esc, { id: 'atendimento', provedor: 'evolution', funcao: 'atendimento', instancia: 'escritorio-a' });
    definirCanal(esc, { id: 'marketing', provedor: 'meta', funcao: 'marketing', phone_number_id: '123456' });
    assert.equal(evoConfig(esc, 'atendimento').instancia, 'escritorio-a');
    assert.equal(evoConfig(esc).instancia, 'do-ambiente');
    assert.throws(() => evoConfig(esc, 'marketing'), /não está em atendimento/);
    assert.throws(() => evoConfig(esc, 'outro'), /não está em atendimento/);
    const pedidos = [];
    const fetchFn = async (url) => { pedidos.push(url); return new Response(JSON.stringify({ instance: { state: 'open' } }), { status: 200 }); };
    const r = await testarIntegracao('evolution', { escritorio: esc, fetchFn, canal: 'atendimento' });
    assert.equal(r.conectado, true);
    assert.match(pedidos[0], /connectionState\/escritorio-a$/);
  } finally {
    for (const k of ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE']) if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k];
    rmSync(esc, { recursive: true, force: true });
  }
});
