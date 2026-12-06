#!/usr/bin/env node
// Simulador do atendente no terminal, sem WhatsApp. Com --modelo-falso não usa rede nem chave (testa o caminho);
// sem ele, usa o Claude de verdade (conta `claude`, com ANTHROPIC_API_KEY) para medir a qualidade das respostas.
//   node simulador.mjs --escritorio <pasta> [--modelo-falso] [--roteiro roteiros/<arquivo>.json [--manter]]
// O roteiro é uma lista de mensagens com o que se espera; o simulador confere e mostra ✔/✘.
import { readFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { atender } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { lerFila } from '../../ferramentas/lib/atendimento/estado.mjs';
import { criarModeloFalso } from '../../ferramentas/lib/atendimento/modelo-falso.mjs';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
// Sempre numa cópia: a simulação não mexe no escritório de verdade. Sem --escritorio, o escritório de teste fictício
// do plugin (testes/dados/escritorio-de-teste.mjs), o mesmo da fumaça.
const escritorio = mkdtempSync(join(tmpdir(), 'adv-sim-'));
if (arg('escritorio')) cpSync(resolve(arg('escritorio')), escritorio, { recursive: true });
else (await import('../../testes/dados/escritorio-de-teste.mjs')).montarEscritorio(escritorio);
const cfg = lerConfigAtendimento(escritorio);
const cliente = process.argv.includes('--modelo-falso') ? criarModeloFalso() : new (await import('@anthropic-ai/sdk')).default();
const numero = '5500000000001';
let n = 0;
const enviar = (texto, extra = {}) => atender({ escritorio, cfg, cliente, entrada: { numero, nome: 'Simulação', id: `sim.${++n}`, tipo: 'text', texto, ...extra }, baixarMidia: async () => Buffer.from('arquivo simulado') });
const mostrar = (r) => { for (const t of r.enviar) console.log(`\n🤖 ${t}`); for (const e of r.eventos) console.log(`   [${e.tipo}${e.motivo ? `: ${e.motivo}` : ''}]`); };

const roteiro = arg('roteiro');
if (roteiro) {
  const lido = JSON.parse(readFileSync(resolve(roteiro), 'utf8'));
  // Roteiro com "preparar" (Lote 3): o número da simulação vira o telefone de um caso do escritório de teste, na etapa e
  // com a agenda, o próximo passo e os documentos pedidos (datas em dias a partir de hoje).
  const passos = Array.isArray(lido) ? lido : lido.passos;
  if (lido.preparar) {
    const { alterarCaso, listarCasos } = await import('../../ferramentas/lib/escritorio/caso.mjs');
    const pr = lido.preparar;
    const pasta = listarCasos(escritorio).find((x) => x.split(/[\\/]/).pop() === pr.caso);
    if (!pasta) throw new Error(`caso ${pr.caso} não existe no escritório da simulação`);
    const dia = (n) => new Date(Date.now() + n * 86_400_000).toLocaleDateString('sv');
    alterarCaso(pasta, (c) => {
      c.cliente = { ...(c.cliente || {}), telefone: numero };
      if (pr.etapa) c.etapa = pr.etapa;
      if (pr.proxima_acao) c.proxima_acao = { descricao: pr.proxima_acao.descricao, data: pr.proxima_acao.dias != null ? dia(pr.proxima_acao.dias) : '', responsavel: '' };
      c.agenda = [...(c.agenda || []), ...(pr.agenda || []).map(({ dias, ...e }) => ({ ...e, data: dia(dias) }))];
      if (pr.documentos_pendentes) c.documentos_pendentes = pr.documentos_pendentes;
    });
    // Lote 4: a conversa já com a proposta aprovada pela advogada e apresentada (fase proposta).
    if (pr.proposta) {
      const { novoEstado, gravarEstado } = await import('../../ferramentas/lib/atendimento/estado.mjs');
      const { createHash } = await import('node:crypto');
      const e = novoEstado(numero);
      Object.assign(e, { fase: 'proposta', proposta: { texto: pr.proposta, sha256: createHash('sha256').update(pr.proposta).digest('hex'), aprovado_por: 'Dra. Maria Exemplo (fictícia)', aprovado_em: new Date().toISOString(), origem: 'individual', apresentada_em: new Date().toISOString(), objecoes: 0 } });
      e.ficha.nome = pr.nome || null;
      gravarEstado(escritorio, e);
    }
    globalThis.casoDaSimulacao = pasta;
  }
  let falhas = 0;
  for (const p of passos) {
    // Passo sem mensagem (Lote 4): a equipe confere a assinatura e grava contrato.assinado_em no caso.
    if (p.acao === 'contrato_assinado') {
      const { alterarCaso } = await import('../../ferramentas/lib/escritorio/caso.mjs');
      alterarCaso(globalThis.casoDaSimulacao, (c) => { c.contrato = { ...(c.contrato || {}), assinado_em: new Date().toLocaleDateString('sv'), meio_assinatura: 'zapsign' }; });
      console.log('\n🗂  (a equipe grava no caso: contrato assinado)');
      continue;
    }
    console.log(`\n👤 ${p.mensagem}`);
    const r = await enviar(p.mensagem, p.tipo ? { tipo: p.tipo, midia: { id: `m${n}`, mime_type: 'application/pdf', filename: 'arquivo.pdf' } } : {});
    mostrar(r);
    const texto = r.enviar.join('\n');
    const checks = [
      ...(p.espera_handoff ? [[r.eventos.some((e) => e.tipo === 'handoff' && (p.espera_handoff === true || e.motivo === p.espera_handoff)), `handoff ${p.espera_handoff}`]] : []),
      ...(p.espera_evento ? [[r.eventos.some((e) => e.tipo === p.espera_evento), `evento ${p.espera_evento}`]] : []),
      ...(p.espera_fila ? [[lerFila(escritorio).some((f) => f.motivo === p.espera_fila && !f.resolvido), `fila ${p.espera_fila}`]] : []),
      ...(p.contem || []).map((c) => [new RegExp(c, 'i').test(texto), `contém /${c}/`]),
      ...(p.nao_contem || []).map((c) => [!new RegExp(c, 'i').test(texto), `não contém /${c}/`]),
      [!r.eventos.some((e) => e.tipo === 'falha'), 'sem falha'],
    ];
    for (const [ok, d] of checks) { if (!ok) falhas++; console.log(`   ${ok ? '✔' : '✘'} ${d}`); }
  }
  const manter = process.argv.includes('--manter');
  console.log(`\nFila: ${lerFila(escritorio).map((f) => f.motivo).join(', ') || 'vazia'}\n${falhas ? `✘ ${falhas} verificação(ões) falharam` : '✔ roteiro ok'}${manter ? ` (cópia em ${escritorio})` : ''}`);
  if (!manter) rmSync(escritorio, { recursive: true, force: true });
  process.exit(falhas ? 1 : 0);
}
const rl = createInterface({ input: process.stdin, output: process.stdout });
console.log(`Simulador do atendimento (${process.argv.includes('--modelo-falso') ? 'modelo falso' : cfg.modelo.id}). Escreva como o cliente; "sair" encerra. Cópia em ${escritorio}`);
for (;;) {
  const t = await rl.question('\n👤 ');
  if (t.trim() === 'sair') break;
  mostrar(await enviar(t));
}
rl.close();
