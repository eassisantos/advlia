#!/usr/bin/env node
// Serviço B do ADV: recebe o webhook do WhatsApp (Meta Cloud API ou Evolution API v2) e do ZapSign (/zapsign),
// atende com o Claude (regras e guardas do plugin) e envia a resposta.
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { responderVerificacao, assinaturaValida, lerMensagens, webhookEvolutionAutorizado, lerMensagensEvolution, segredoNoCaminhoAutorizado } from './webhook.mjs';
import { configWhatsApp, provedorDe, enviarTexto, marcarComoLida, baixarMidia } from './whatsapp-api.mjs';
import { criarTranscritor } from './transcricao.mjs';
import { atender, enviosLiberados, confirmarEnvio } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { listarContatos, entrarNaFila } from '../../ferramentas/lib/atendimento/estado.mjs';
import { webhookAutorizado, lerEventoAssinado } from '../../ferramentas/lib/fontes/zapsign.mjs';
import { registrarEventoAssinado } from '../../ferramentas/lib/escritorio/assinatura.mjs';
import { listarCasos } from '../../ferramentas/lib/escritorio/caso.mjs';

const exigir = (n) => { if (!process.env[n]) { console.error(`Falta a variável ${n} (LEIA-ME.md)`); process.exit(2); } return process.env[n]; };
const ESCRITORIO = resolve(exigir('ADV_ESCRITORIO'));
const WA = configWhatsApp(process.env);
const PROVEDOR = provedorDe(WA);
if (PROVEDOR === 'evolution') {
  exigir('EVOLUTION_API_URL');
  exigir('EVOLUTION_API_KEY');
  exigir('EVOLUTION_INSTANCE');
} else {
  exigir('WHATSAPP_TOKEN');
  exigir('WHATSAPP_PHONE_NUMBER_ID');
  exigir('WHATSAPP_APP_SECRET');
  exigir('WHATSAPP_VERIFY_TOKEN');
}
const SEGREDO = process.env.WHATSAPP_APP_SECRET || '';
const VERIFICACAO = process.env.WHATSAPP_VERIFY_TOKEN || '';
const SEGREDO_EVOLUTION = process.env.EVOLUTION_WEBHOOK_TOKEN || '';
const CAMINHO_EVOLUTION = '/webhook/evolution';
/** Autoriza o webhook da Evolution: token no caminho (/webhook/evolution/<token>) ou cabeçalho. Sem token, recusa. */
function evolutionAutorizado(req, url) {
  if (!SEGREDO_EVOLUTION) return false;
  if (url.pathname.startsWith(CAMINHO_EVOLUTION + '/')) {
    let seg = '';
    try { seg = decodeURIComponent(url.pathname.slice(CAMINHO_EVOLUTION.length + 1)); } catch { seg = ''; }
    if (segredoNoCaminhoAutorizado(seg, SEGREDO_EVOLUTION)) return true;
  }
  return webhookEvolutionAutorizado(req.headers, SEGREDO_EVOLUTION);
}
const PORTA = Number(process.env.PORTA || 8788);
// Por padrão só 127.0.0.1; no Docker o Dockerfile define LIA_HOST=0.0.0.0.
const HOST = process.env.LIA_HOST || '127.0.0.1';
const cfg = lerConfigAtendimento(ESCRITORIO); // falha cedo se faltar dado do escritório
const cliente = new Anthropic();
// Áudio: transcrito no servidor (whisper.cpp) se WHISPER_MODELO ou ADV_TRANSCRICAO estiver definido; senão, o atendente pede para escrever.
const transcrever = criarTranscritor({ baixar: (m) => baixarMidia(WA, m) });

// Log sem conteúdo de mensagem (LGPD): só ids, tipos e eventos.
const log = (...a) => console.log(new Date().toISOString(), ...a);

// Uma fila por contato: mensagens do mesmo número são atendidas em ordem.
const filas = new Map();
function enfileirar(numero, tarefa) {
  const anterior = filas.get(numero) || Promise.resolve();
  const proxima = anterior.then(tarefa).catch((e) => log('erro', numero.slice(-4), e.message)).finally(() => { if (filas.get(numero) === proxima) filas.delete(numero); });
  filas.set(numero, proxima);
}

async function processar(entrada) {
  if (PROVEDOR === 'meta' && entrada.phone_number_id && entrada.phone_number_id !== WA.phoneNumberId) return;
  marcarComoLida(WA, entrada.id, entrada.remoteJid || '').catch(() => {});
  const r = await atender({ escritorio: ESCRITORIO, cfg, entrada, cliente, baixarMidia: (m) => baixarMidia(WA, m), transcrever: transcrever || undefined });
  for (const t of r.enviar) {
    try { await enviarTexto(WA, entrada.numero, t); } catch (e) {
      log('falha ao enviar', r.estado.id, e.message);
      entrarNaFila(ESCRITORIO, r.estado, { motivo: 'nao_sabe', resumo: `mensagem não enviada pelo WhatsApp: ${e.message.slice(0, 120)}`, urgente: true });
      break;
    }
  }
  log('atendido', r.estado.id, entrada.tipo, r.eventos.map((e) => e.tipo).join(',') || '-', `${r.enviar.length} msg`);
}

/** Proposta e contrato aprovados pela advogada (adv whatsapp aprovar): envia quando a janela de 24 h está aberta. */
async function enviarAprovados() {
  for (const { estado, item, textos } of enviosLiberados(listarContatos(ESCRITORIO))) {
    enfileirar(estado.numero, async () => {
      for (const t of textos) await enviarTexto(WA, estado.numero, t);
      confirmarEnvio(ESCRITORIO, estado, item);
      log('aprovado enviado', estado.id, item.tipo);
    });
  }
}
setInterval(() => enviarAprovados().catch((e) => log('erro aprovados', e.message)), 60_000).unref();

/** Aviso do ZapSign (doc_signed): grava no caso, guarda o PDF assinado e chama a equipe. */
async function aoAssinar(payload) {
  const ev = lerEventoAssinado(payload);
  if (!ev) return;
  const r = await registrarEventoAssinado(listarCasos(ESCRITORIO), ev, { baixar: async (u) => Buffer.from(await (await fetch(u, { signal: AbortSignal.timeout(60_000) })).arrayBuffer()) });
  if (!r) return log('zapsign: documento sem caso conhecido');
  log('zapsign', r.documento, r.finalizado ? 'assinado por todos' : 'assinatura parcial', r.sandbox ? '(sandbox)' : '');
  const contato = listarContatos(ESCRITORIO).find((c) => c.caso === r.caso);
  if (contato) entrarNaFila(ESCRITORIO, contato, { motivo: 'contrato_assinado', resumo: `${r.documento}: ${r.finalizado ? 'assinado por todos' : `assinou ${r.quem}`}${r.sandbox ? ' (sandbox)' : ''}`, urgente: false });
}

function lerCorpoCru(req, limite = 2_000_000) {
  return new Promise((ok, falha) => {
    const partes = [];
    let tamanho = 0;
    req.on('data', (p) => { tamanho += p.length; if (tamanho > limite) { falha(new Error('corpo grande')); req.destroy(); } else partes.push(p); });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', falha);
  });
}

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/zapsign' && process.env.ZAPSIGN_WEBHOOK_SEGREDO) {
    if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
    if (!webhookAutorizado(req.headers.authorization, process.env.ZAPSIGN_WEBHOOK_SEGREDO)) { res.writeHead(401); return res.end(); }
    try {
      const cru = await lerCorpoCru(req);
      res.writeHead(200); res.end(); // 200 logo: o ZapSign reenvia se não vier
      aoAssinar(JSON.parse(cru.toString('utf8'))).catch((e) => log('erro zapsign', e.message));
    } catch { if (!res.headersSent) { res.writeHead(400); res.end(); } log('payload zapsign inválido'); }
    return;
  }
  if (req.method === 'GET' && url.pathname === '/saude') { res.writeHead(200); return res.end('ok'); }
  if (url.pathname === CAMINHO_EVOLUTION || url.pathname.startsWith(CAMINHO_EVOLUTION + '/')) {
    if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
    if (!evolutionAutorizado(req, url)) { res.writeHead(401); return res.end(); }
    try {
      const cru = await lerCorpoCru(req);
      res.writeHead(200); res.end();
      const payload = JSON.parse(cru.toString('utf8'));
      for (const m of lerMensagensEvolution(payload, { instanciaEsperada: WA.evolutionInstance })) enfileirar(m.numero, () => processar(m));
    } catch { if (!res.headersSent) { res.writeHead(400); res.end(); } log('payload evolution inválido'); }
    return;
  }
  if (url.pathname !== '/webhook') { res.writeHead(404); return res.end(); }
  if (req.method === 'GET') {
    if (PROVEDOR === 'evolution') { res.writeHead(200); return res.end('ok'); }
    const c = responderVerificacao(url.searchParams, VERIFICACAO);
    res.writeHead(c ? 200 : 403); return res.end(c || '');
  }
  if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
  try {
    const cru = await lerCorpoCru(req);
    if (PROVEDOR === 'evolution') {
      if (!evolutionAutorizado(req, url)) { res.writeHead(401); return res.end(); }
      res.writeHead(200); res.end();
      const payload = JSON.parse(cru.toString('utf8'));
      for (const m of lerMensagensEvolution(payload, { instanciaEsperada: WA.evolutionInstance })) enfileirar(m.numero, () => processar(m));
      return;
    }
    if (!assinaturaValida(cru, req.headers['x-hub-signature-256'], SEGREDO)) { res.writeHead(401); return res.end(); }
    res.writeHead(200); res.end(); // responde logo: a Meta reenvia se demorar
    const payload = JSON.parse(cru.toString('utf8'));
    for (const m of lerMensagens(payload)) enfileirar(m.numero, () => processar(m));
  } catch { if (!res.headersSent) { res.writeHead(400); res.end(); } log('payload inválido'); }
});
servidor.listen(PORTA, HOST, () => log(`ADV WhatsApp (${PROVEDOR}) ouvindo em ${HOST}:${PORTA} (escritório ${cfg.escritorio.nome}, modelo ${cfg.modelo.id})`));
