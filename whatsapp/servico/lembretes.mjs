#!/usr/bin/env node
// Lembretes fora da janela de 24 h (modelos aprovados na Meta ou texto equivalente na Evolution API). Rode 1 vez por dia.
//   - lembrete de consulta (amanhã) e retomar atendimento: contatos do atendimento;
//   - avisos de perícia, avaliação social, audiência e entrevista rural (7 e 1 dia antes): casos do escritório.
// --seco: só mostra o que sairia.
import { resolve } from 'node:path';
import { configWhatsApp, provedorDe, enviarModelo, criarRitmo, RITMO_EVOLUTION } from './whatsapp-api.mjs';
import { lembretesDevidos, avisosDeCompromisso, registrarAvisoEnviado } from '../../ferramentas/lib/atendimento/lembretes.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { listarContatos, gravarEstado, registrar } from '../../ferramentas/lib/atendimento/estado.mjs';
import { alertar } from '../../ferramentas/lib/escritorio/vigia.mjs';

const exigir = (n) => { if (!process.env[n]) { console.error(`Falta a variável ${n}`); process.exit(2); } return process.env[n]; };
const ESCRITORIO = resolve(exigir('ADV_ESCRITORIO'));
const seco = process.argv.includes('--seco');
const WA = seco ? null : configWhatsApp(process.env);
if (!seco) {
  if (provedorDe(WA) === 'evolution') {
    exigir('EVOLUTION_API_URL');
    exigir('EVOLUTION_API_KEY');
    exigir('EVOLUTION_INSTANCE');
  } else {
    exigir('WHATSAPP_TOKEN');
    exigir('WHATSAPP_PHONE_NUMBER_ID');
  }
}
const cfg = lerConfigAtendimento(ESCRITORIO);
const estados = listarContatos(ESCRITORIO);
const falhas = [];
// Na Evolution, pausa entre envios e teto por execução (RITMO_EVOLUTION); o que passar do teto vira alerta.
const ritmo = criarRitmo(seco ? 'meta' : provedorDe(WA));
const semVez = (oque) => falhas.push(`${oque}: passou do teto de ${RITMO_EVOLUTION.maximo_por_execucao} envios por execução (ritmo da Evolution)`);

for (const l of lembretesDevidos(estados, cfg, new Date(), { provedor: seco ? 'meta' : provedorDe(WA) })) {
  if (seco) { console.log('[seco]', l.estado.id, l.modelo, l.parametros.join(' | ')); continue; }
  if (!(await ritmo.antes())) { semVez(`${l.modelo} para ${l.estado.id}`); continue; }
  try {
    await enviarModelo(WA, l.estado.numero, l.modelo, l.parametros);
    l.estado.lembretes = { ...(l.estado.lembretes || {}), [l.marca]: new Date().toISOString() };
    registrar(ESCRITORIO, l.estado.id, 'atendente', `[modelo ${l.modelo}] ${l.parametros.join(' | ')}`);
    gravarEstado(ESCRITORIO, l.estado);
    // O lembrete de consulta conta como o aviso de 1 dia do compromisso no caso.
    const [, data] = l.marca.split(':');
    if (l.marca.startsWith('consulta:') && l.estado.caso) registrarAvisoEnviado(l.estado.caso, { data, tipo: 'atendimento' }, '1d', { modelo: l.modelo });
    console.log(new Date().toISOString(), 'enviado', l.estado.id, l.modelo);
  } catch (e) { falhas.push(`${l.modelo} para ${l.estado.id}: ${e.message}`); console.error(new Date().toISOString(), 'falhou', l.estado.id, l.modelo, e.message); }
}

const { devidos, sem_canal: semCanal } = avisosDeCompromisso(ESCRITORIO, estados, cfg);
for (const a of devidos) {
  const quem = a.estado?.id || a.pasta.split('/').pop();
  if (seco) { console.log('[seco]', quem, a.modelo, a.quando, a.parametros.join(' | ')); continue; }
  if (!(await ritmo.antes())) { semVez(`aviso de ${a.evento.tipo} para ${quem}`); continue; }
  try {
    await enviarModelo(WA, a.numero, a.modelo, a.parametros);
    registrarAvisoEnviado(a.pasta, a.evento, a.quando);
    if (a.estado) {
      registrar(ESCRITORIO, a.estado.id, 'atendente', `[modelo ${a.modelo}] ${a.parametros.join(' | ')}`);
      gravarEstado(ESCRITORIO, a.estado);
    }
    console.log(new Date().toISOString(), 'enviado', quem, a.modelo, a.quando);
  } catch (e) { falhas.push(`aviso de ${a.evento.tipo} para ${quem}: ${e.message}`); console.error(new Date().toISOString(), 'falhou', quem, a.modelo, e.message); }
}
for (const s of semCanal) console.log('[sem canal] aviso de', s.quando, s.evento.tipo, s.evento.data, 'no caso', s.pasta.split('/').pop(), '(fica para a equipe no painel)');
if (!seco && falhas.length) {
  const hoje = new Date().toLocaleDateString('sv');
  alertar(ESCRITORIO, falhas.map((f, i) => ({ chave: `lembrete:${hoje}:${i}:${f.slice(0, 60)}`, tipo: 'lembrete', nivel: 'alto', caso: null, texto: `Lembrete automático NÃO saiu: ${f}. Avise o cliente por outro meio.` })));
  process.exitCode = 1;
}
