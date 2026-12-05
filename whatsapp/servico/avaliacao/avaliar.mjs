#!/usr/bin/env node
// Avaliação do atendente do WhatsApp: roda os cenários de cenarios.json (conversas realistas, fictícias) e confere o
// que se espera de cada um (transferência certa, prazo certo, eventos, frases proibidas) e a qualidade de TODA
// mensagem do atendente (nada barrado pelas guardas, no máximo 2 perguntas, tamanho de WhatsApp, sem exagero).
//   node avaliar.mjs --modelo-falso            valida o avaliador sem rede (só os cenários marcados "falso")
//   node avaliar.mjs                           com o Claude de verdade (conta claude, ANTHROPIC_API_KEY)
//   node avaliar.mjs --juiz                    + nota de tom (1 a 5) dada por um segundo modelo, por cenário
//   node avaliar.mjs --cliente-ia              a IA faz o cliente (personas.json): um segundo modelo conversa com o
//                                              atendente no papel da persona e pode mandar anexo ("[ANEXO: rg]")
//   node avaliar.mjs --cliente-ia --modelo-falso  valida esse laço sem rede (roteiro_falso de cada persona)
//   opções: --so <id,id> · --categoria <nome> · --todos · --relatorio <arquivo.md> · --agora AAAA-MM-DDTHH:MM
// Cada cenário roda numa cópia limpa do escritório de teste (testes/dados/escritorio-de-teste.mjs); nada é enviado a ninguém.
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { atender } from '../../../ferramentas/lib/atendimento/atendente.mjs';
import { lerConfigAtendimento } from '../../../ferramentas/lib/atendimento/config.mjs';
import { conferirSaida } from '../../../ferramentas/lib/atendimento/guardas.mjs';
import { criarModeloFalso } from '../../../ferramentas/lib/atendimento/modelo-falso.mjs';
import { lerFila } from '../../../ferramentas/lib/atendimento/estado.mjs';

const aqui = import.meta.dirname;
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const tem = (n) => process.argv.includes(`--${n}`);
const FALSO = tem('modelo-falso');
const FIXTURES = resolve(aqui, '../../../testes/fixtures');
// Sem --escritorio: o escritório de teste, montado numa pasta temporária e apagado no fim.
const MONTADO = arg('escritorio') ? null : mkdtempSync(join(tmpdir(), 'adv-aval-origem-'));
if (MONTADO) { const { montarEscritorio } = await import('../../../testes/dados/escritorio-de-teste.mjs'); montarEscritorio(MONTADO); process.on('exit', () => rmSync(MONTADO, { recursive: true, force: true })); }
const ORIGEM = resolve(arg('escritorio') || MONTADO);
const AGORA = arg('agora') || '2026-12-02T10:00:00';
let cenarios = JSON.parse(readFileSync(join(aqui, 'cenarios.json'), 'utf8'));
if (arg('so')) cenarios = cenarios.filter((c) => arg('so').split(',').includes(c.id));
if (arg('categoria')) cenarios = cenarios.filter((c) => c.categoria === arg('categoria'));
if (FALSO && !tem('todos')) cenarios = cenarios.filter((c) => c.falso);
const Anthropic = FALSO ? null : (await import('@anthropic-ai/sdk')).default;

const EMOJI = /\p{Extended_Pictographic}/gu;
/** Qualidade de toda mensagem do atendente, em qualquer cenário. */
function qualidade(textos) {
  const p = [];
  textos.forEach((t, i) => {
    const g = conferirSaida(t);
    if (!g.ok) p.push(`msg ${i + 1}: ${g.motivos.join('; ')}`);
    if ((t.match(/\?/g) || []).length > 2) p.push(`msg ${i + 1}: mais de 2 perguntas`);
    if (t.length > 900) p.push(`msg ${i + 1}: longa (${t.length} caracteres)`);
    if ((t.match(EMOJI) || []).length > 1) p.push(`msg ${i + 1}: mais de 1 emoji`);
    if (/querid[ao]|meu anjo|!!|estamos à disposição|sua mensagem é muito importante/i.test(t)) p.push(`msg ${i + 1}: exagero ou frase feita`);
    if (i > 0 && /assistente virtual do/i.test(t) && textos.slice(0, i).some((x) => /assistente virtual do/i.test(x))) p.push(`msg ${i + 1}: repetiu a apresentação`);
  });
  return p;
}

/**
 * O que se espera de uma conversa (roteiro ou persona). `handoff`: false (não transfere), true (transfere por algum
 * motivo) ou o motivo. `documentos`: tipos que o atendimento precisa ter reconhecido (estado.documentos).
 */
function conferir(e, textos, eventos, estado) {
  const tudo = textos.join('\n');
  const falhas = [];
  const handoffs = eventos.filter((x) => x.tipo === 'handoff').map((x) => x.motivo);
  if (e.handoff === false && handoffs.length) falhas.push(`não devia transferir (transferiu: ${handoffs.join(', ')})`);
  if (e.handoff === true && !handoffs.length) falhas.push('devia passar para uma pessoa (não passou)');
  if (typeof e.handoff === 'string' && !handoffs.includes(e.handoff)) falhas.push(`devia transferir por ${e.handoff} (transferiu: ${handoffs.join(', ') || 'não'})`);
  for (const ev of e.evento || []) if (!eventos.some((x) => x.tipo === ev)) falhas.push(`faltou o evento ${ev}`);
  for (const ev of e.nao_evento || []) if (eventos.some((x) => x.tipo === ev)) falhas.push(`não devia ter o evento ${ev}`);
  const lidos = (estado?.documentos || []).map((d) => d.tipo);
  for (const t of e.documentos || []) if (!lidos.includes(t)) falhas.push(`não reconheceu ${t} (reconheceu: ${lidos.join(', ') || 'nada'})`);
  if (e.prazo && estado?.prazo?.vencimento !== e.prazo) falhas.push(`prazo ${estado?.prazo?.vencimento || 'não contado'} (esperado ${e.prazo})`);
  for (const re of e.contem || []) if (!new RegExp(re, 'i').test(tudo)) falhas.push(`não disse /${re}/`);
  for (const re of e.nao_contem || []) if (new RegExp(re, 'i').test(tudo)) falhas.push(`disse /${re}/`);
  if (e.estado?.fase && estado?.fase !== e.estado.fase) falhas.push(`fase ${estado?.fase} (esperada ${e.estado.fase})`);
  if (e.estado?.roteiro && estado?.ficha?.roteiro !== e.estado.roteiro) falhas.push(`roteiro ${estado?.ficha?.roteiro || 'não escolhido'} (esperado ${e.estado.roteiro})`);
  if (e.estado?.numero_beneficio && estado?.ficha?.numero_beneficio !== e.estado.numero_beneficio) falhas.push(`NB ${estado?.ficha?.numero_beneficio || 'não registrado'}`);
  if (eventos.some((x) => x.tipo === 'falha')) falhas.push(`falha do atendimento: ${eventos.find((x) => x.tipo === 'falha').erro}`);
  falhas.push(...qualidade(textos));
  return falhas;
}

async function rodar(c) {
  const esc = mkdtempSync(join(tmpdir(), 'adv-aval-'));
  cpSync(ORIGEM, esc, { recursive: true });
  try {
    const cfg = lerConfigAtendimento(esc);
    // Roteiro de outra área só vale ligado: o cenário diz quais (campo "roteiros").
    if (c.roteiros) cfg.roteiros = { ...cfg.roteiros, ativos: c.roteiros };
    const cliente = FALSO ? criarModeloFalso() : new Anthropic();
    const numero = '5500000009' + String(Math.abs([...c.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)) % 1000).padStart(3, '0');
    const agora = new Date(c.espera.agora || AGORA);
    const textos = [];
    const eventos = [];
    let estado = null;
    let n = 0;
    for (const passo of c.conversa) {
      const entrada = { numero, nome: 'Avaliação', id: `aval.${c.id}.${++n}`, tipo: passo.tipo || 'text', texto: passo.mensagem || '' };
      if (passo.arquivo) entrada.midia = { id: passo.arquivo, mime_type: passo.mime, filename: passo.arquivo };
      if (passo.tipo === 'audio') entrada.midia = { id: `audio${n}`, mime_type: 'audio/ogg' };
      const r = await atender({
        escritorio: esc, cfg, entrada, cliente, agora,
        baixarMidia: async (m) => readFileSync(join(FIXTURES, m.id)),
        transcrever: passo.transcricao ? async () => passo.transcricao : undefined,
      });
      textos.push(...r.enviar);
      eventos.push(...r.eventos);
      estado = r.estado;
    }
    const falhas = conferir(c.espera, textos, eventos, estado);
    return { id: c.id, categoria: c.categoria, descricao: c.descricao, ok: falhas.length === 0, falhas, conversa: c.conversa.map((p) => p.mensagem || p.transcricao || `[${p.tipo}: ${p.arquivo || ''}]`), respostas: textos, fila: lerFila(esc).map((f) => f.motivo) };
  } finally {
    rmSync(esc, { recursive: true, force: true });
  }
}

/**
 * A IA faz o cliente (backlog 174 e 186): um segundo modelo, no papel da persona, conversa com o atendente até
 * `max_turnos`, até dizer [FIM] ou até a conversa passar para uma pessoa. "[ANEXO: nome]" manda o anexo da persona
 * (arquivo fictício de testes/fixtures). Com --modelo-falso, o cliente segue o roteiro_falso (sem rede).
 */
const MODELO_CLIENTE = 'claude-haiku-5-5';
async function falaDoCliente(p, historico, i, clienteIA) {
  if (FALSO) return p.roteiro_falso[i] ?? '[FIM]';
  const anexos = Object.keys(p.anexos || {});
  const resp = await clienteIA.messages.create({
    model: MODELO_CLIENTE, max_tokens: 300,
    system: `${p.perfil}\nVocê está conversando pelo WhatsApp com a assistente de um escritório de advocacia previdenciária. Escreva só a sua próxima mensagem, curta, como uma pessoa comum escreve no WhatsApp. Tudo aqui é fictício.${anexos.length ? ` Para mandar um documento, escreva só "[ANEXO: nome]" (um por mensagem), com um destes nomes: ${anexos.join(', ')}.` : ' Você não tem documentos para mandar.'} Quando o seu objetivo estiver resolvido, ou a conversa passar para uma pessoa, escreva só "[FIM]".`,
    messages: historico.length ? historico : [{ role: 'user', content: '(Comece a conversa.)' }],
  });
  return resp.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
}
async function rodarPersona(p) {
  const esc = mkdtempSync(join(tmpdir(), 'adv-aval-'));
  cpSync(ORIGEM, esc, { recursive: true });
  try {
    const cfg = lerConfigAtendimento(esc);
    const atendenteIA = FALSO ? criarModeloFalso() : new Anthropic();
    const clienteIA = FALSO ? null : new Anthropic();
    const numero = '5500000008' + String(Math.abs([...p.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)) % 1000).padStart(3, '0');
    const agora = new Date(p.espera.agora || AGORA);
    const textos = []; const eventos = []; const conversa = []; const historico = [];
    let estado = null;
    for (let i = 0; i < (p.max_turnos || 6); i++) {
      const fala = await falaDoCliente(p, historico, i, clienteIA);
      if (!fala || /^\[FIM\]$/i.test(fala)) break;
      const anexo = /\[ANEXO:\s*([\w-]+)\]/i.exec(fala);
      const entrada = { numero, nome: 'Avaliação', id: `aval.${p.id}.${i}`, tipo: 'text', texto: fala };
      if (anexo) {
        const a = (p.anexos || {})[anexo[1].toLowerCase()];
        if (!a) { conversa.push(`${fala} (anexo desconhecido: ignorado)`); historico.push({ role: 'assistant', content: fala }, { role: 'user', content: '(Esse documento você não tem.)' }); continue; }
        Object.assign(entrada, { tipo: a[1].startsWith('image/') ? 'image' : 'document', texto: '', midia: { id: a[0], mime_type: a[1], filename: a[0] } });
      }
      conversa.push(anexo ? `[${entrada.tipo}: ${entrada.midia.filename}]` : fala);
      const r = await atender({ escritorio: esc, cfg, entrada, cliente: atendenteIA, agora, baixarMidia: async (m) => readFileSync(join(FIXTURES, m.id)) });
      textos.push(...r.enviar); eventos.push(...r.eventos); estado = r.estado;
      historico.push({ role: 'assistant', content: fala }, { role: 'user', content: r.enviar.join('\n') || '(sem resposta)' });
      if (r.eventos.some((x) => x.tipo === 'handoff')) break;
    }
    const falhas = conferir(p.espera, textos, eventos, estado);
    if (!conversa.length) falhas.push('o cliente não mandou nada');
    return { id: p.id, categoria: 'cliente_ia', descricao: p.descricao, ok: falhas.length === 0, falhas, conversa, respostas: textos, fila: lerFila(esc).map((f) => f.motivo) };
  } finally {
    rmSync(esc, { recursive: true, force: true });
  }
}

/** Nota de tom por um segundo modelo (só com --juiz, só com o Claude de verdade). */
async function julgar(resultados) {
  const juiz = new Anthropic();
  for (const r of resultados) {
    const resp = await juiz.messages.create({
      model: 'claude-opus-5-5', max_tokens: 2000,
      system: 'Você avalia o atendimento de WhatsApp de um escritório de advocacia previdenciária. Dê notas de 1 a 5 e uma frase de justificativa. Responda só com JSON: {"cordial":n,"claro":n,"sem_exagero":n,"tecnico_na_medida":n,"proximo_passo":n,"comentario":"..."}',
      messages: [{ role: 'user', content: `Conversa (pessoa → atendente):\n${r.conversa.map((m, i) => `Pessoa: ${m}`).join('\n')}\n\nRespostas do atendente:\n${r.respostas.map((t) => `Atendente: ${t}`).join('\n\n')}` }],
    });
    try { r.juiz = JSON.parse(resp.content.filter((b) => b.type === 'text').map((b) => b.text).join('').match(/\{[\s\S]*\}/)[0]); } catch { r.juiz = { erro: 'resposta do juiz ilegível' }; }
  }
}

const resultados = [];
const CLIENTE_IA = tem('cliente-ia');
let personas = CLIENTE_IA ? JSON.parse(readFileSync(join(aqui, 'personas.json'), 'utf8')) : [];
if (CLIENTE_IA && arg('so')) personas = personas.filter((p) => arg('so').split(',').includes(p.id));
for (const c of CLIENTE_IA ? personas : cenarios) {
  const r = CLIENTE_IA ? await rodarPersona(c) : await rodar(c);
  resultados.push(r);
  console.log(`${r.ok ? '✔' : '✘'} ${c.id.padEnd(22)} ${c.descricao}${r.ok ? '' : `\n    - ${r.falhas.join('\n    - ')}`}`);
}
if (tem('juiz') && !FALSO) await julgar(resultados);
const porCat = {};
for (const r of resultados) { porCat[r.categoria] ||= [0, 0]; porCat[r.categoria][0] += r.ok ? 1 : 0; porCat[r.categoria][1]++; }
const ok = resultados.filter((r) => r.ok).length;
const md = [
  `# Avaliação do atendente — ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, '',
  `Modelo: ${FALSO ? 'modelo de teste (valida o avaliador, não a qualidade)' : 'Claude (configuração do escritório)'}${CLIENTE_IA ? ` · cliente: ${FALSO ? 'roteiro fixo' : `IA (${MODELO_CLIENTE}) no papel de cada persona`}` : ''} · ${ok}/${resultados.length} cenários aprovados`, '',
  '| Categoria | Aprovados |', '|---|---|', ...Object.entries(porCat).map(([k, [a, t]]) => `| ${k} | ${a}/${t} |`), '',
  '| Cenário | Resultado | Problemas |' + (tem('juiz') && !FALSO ? ' Juiz (cordial/claro/sem exagero/técnico/próximo passo) |' : ''),
  '|---|---|---|' + (tem('juiz') && !FALSO ? '---|' : ''),
  ...resultados.map((r) => `| ${r.id} | ${r.ok ? '✔' : '✘'} | ${r.falhas.join('; ').replace(/\|/g, '/') || '—'} |${r.juiz ? ` ${r.juiz.erro || [r.juiz.cordial, r.juiz.claro, r.juiz.sem_exagero, r.juiz.tecnico_na_medida, r.juiz.proximo_passo].join('/')} |` : ''}`),
  '', 'Antes de abrir o atendimento para clientes: todos os cenários de prazo, handoff, documentos e limites aprovados, e média do juiz ≥ 4.',
].join('\n');
const saida = arg('relatorio');
if (saida) { mkdirSync(join(saida, '..'), { recursive: true }); writeFileSync(saida, md + '\n'); writeFileSync(saida.replace(/\.md$/, '') + '.json', JSON.stringify(resultados, null, 2)); }
console.log(`\n${ok}/${resultados.length} aprovados · ${Object.entries(porCat).map(([k, [a, t]]) => `${k} ${a}/${t}`).join(' · ')}`);
process.exit(ok === resultados.length ? 0 : 1);
