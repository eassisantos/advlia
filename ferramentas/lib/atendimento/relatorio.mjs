// Relatório do atendimento por WhatsApp (painel web, itens 133 a 138 de docs/painel-web-backlog-liderhub.md): só lê os
// arquivos do atendimento e devolve números e eventos, sem número de telefone e sem o texto das mensagens.
//   chegadas    mensagens da pessoa por dia da semana × hora (horário de Brasília), nos últimos `dias`
//   resolucoes  cada resolução no período: contato, quando, quem, motivo e se a pessoa voltou a escrever em VOLTOU_HORAS
//   eventos     linha do tempo de cada contato (chegada, consentimento, passagem para pessoa, assumida, resolvida,
//               resposta da equipe, avaliação), as 40 últimas
//   tempos      em minutos, no período (item 139): primeira resposta (da mensagem que abre a espera da pessoa até a
//               próxima mensagem do escritório), resposta de uma pessoa (de quando passou para a equipe até a
//               primeira mensagem da equipe) e resolução (da primeira mensagem do episódio até resolver). Cada um com
//               n, quantos ainda esperam, média e percentis P50, P75, P90 e P95 (posto mais próximo, arredondado para
//               cima: conservador, nunca melhora o número).
import { listarContatos, lerConversa, lerFila } from './estado.mjs';
import { VOLTOU_HORAS } from './regras.mjs';
import { resumoDoUso } from './uso.mjs';

const FUSO = 'America/Sao_Paulo';
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: FUSO, weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
const DIAS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
/** [dia da semana (0 = domingo), hora] em Brasília. */
export function diaEHora(iso) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return [DIAS[p.weekday], Number(p.hour) % 24];
}

/** Percentil pelo posto mais próximo (ceil(p·n)), sobre a lista já ordenada. */
export function percentil(ordenada, p) {
  if (!ordenada.length) return null;
  return ordenada[Math.min(ordenada.length, Math.max(1, Math.ceil(p * ordenada.length))) - 1];
}
/** Resumo de uma lista de minutos: n, média (arredondada para cima) e percentis. */
export function resumoDeTempos(minutos, pendentes = 0) {
  const l = [...minutos].sort((a, b) => a - b);
  const r = { n: l.length, pendentes };
  r.media = l.length ? Math.ceil(l.reduce((t, x) => t + x, 0) / l.length) : null;
  for (const p of [50, 75, 90, 95]) r[`p${p}`] = percentil(l, p / 100);
  return r;
}
const minutosEntre = (a, b) => Math.max(0, Math.ceil((b - a) / 60_000));

export function relatorioDoAtendimento(escritorio, { agora = new Date(), dias = 30 } = {}) {
  const t0 = agora.getTime() - dias * 86_400_000;
  const janela = VOLTOU_HORAS * 3_600_000;
  const chegadas = Array.from({ length: 7 }, () => Array(24).fill(0));
  const resolucoes = [];
  const eventos = {};
  const fila = lerFila(escritorio);
  const t1 = agora.getTime();
  const tempos = { primeira_resposta: [], resposta_pessoa: [], resolucao: [] };
  const esperando = { primeira_resposta: 0, resposta_pessoa: 0, resolucao: 0 };
  // Item 214: a primeira resposta de cada contato, para a aba Conversas do caso.
  const primeiraPorContato = {};
  for (const e of listarContatos(escritorio)) {
    const conversa = lerConversa(escritorio, e.id);
    const daPessoa = conversa.filter((m) => m.quem === 'cliente' && m.em).map((m) => Date.parse(m.em)).filter(Number.isFinite);
    for (const t of daPessoa) if (t >= t0 && t <= agora.getTime()) { const [d, h] = diaEHora(new Date(t).toISOString()); chegadas[d][h]++; }
    // Tempos (item 139). Mensagens com hora, em ordem.
    const msgs = conversa.filter((m) => m.em && Number.isFinite(Date.parse(m.em))).map((m) => ({ t: Date.parse(m.em), cliente: m.quem === 'cliente', equipe: m.quem === 'equipe' })).sort((a, b) => a.t - b.t);
    for (let i = 0; i < msgs.length; i++) {
      if (!msgs[i].cliente || (i > 0 && msgs[i - 1].cliente) || msgs[i].t < t0 || msgs[i].t > t1) continue;
      const resp = msgs.slice(i + 1).find((m) => !m.cliente);
      if (resp) { const m = minutosEntre(msgs[i].t, resp.t); tempos.primeira_resposta.push(m); (primeiraPorContato[e.id] ||= []).push(m); } else esperando.primeira_resposta++;
    }
    for (const f of fila.filter((x) => x.contato === e.id && x.motivo !== 'assumido')) {
      const t = Date.parse(f.em);
      if (!Number.isFinite(t) || t < t0 || t > t1) continue;
      const resp = msgs.find((m) => m.equipe && m.t >= t);
      if (resp) tempos.resposta_pessoa.push(minutosEntre(t, resp.t)); else if (!f.resolvido) esperando.resposta_pessoa++;
    }
    const resolvidasEm = (e.resolucoes || []).map((r) => Date.parse(r.em)).filter(Number.isFinite).sort((a, b) => a - b);
    let antes = -Infinity;
    for (const t of resolvidasEm) {
      // Sem mensagem da pessoa antes da primeira resolução (conversa antiga, sem histórico): conta desde a criação do
      // contato, o que só pode deixar o tempo maior.
      const criado = Date.parse(e.criado_em || '');
      const inicio = msgs.find((m) => m.cliente && m.t > antes && m.t <= t)?.t ?? (antes === -Infinity && Number.isFinite(criado) && criado <= t ? criado : null);
      if (inicio != null && t >= t0 && t <= t1) tempos.resolucao.push(minutosEntre(inicio, t));
      antes = t;
    }
    if (msgs.some((m) => m.cliente && m.t > antes && m.t >= t0) && e.fase !== 'encerrado') esperando.resolucao++;
    for (const r of e.resolucoes || []) {
      const t = Date.parse(r.em);
      if (!Number.isFinite(t) || t < t0) continue;
      const voltou = daPessoa.some((x) => x > t && x <= t + janela);
      // Ainda dentro da janela e sem mensagem: não dá para dizer que não voltou.
      resolucoes.push({ contato: e.id, em: r.em, por: r.por || '', motivo: r.motivo || null, voltou: voltou ? true : t + janela > agora.getTime() ? null : false });
    }
    const ev = [];
    const primeira = conversa.find((m) => m.em);
    if (primeira || e.criado_em) ev.push({ em: primeira?.em || e.criado_em, tipo: 'chegou', texto: 'Primeira mensagem' });
    if (e.consentimento_em) ev.push({ em: e.consentimento_em, tipo: 'consentimento', texto: e.consentimento === false ? 'Não autorizou o uso dos dados' : 'Autorizou o uso dos dados (LGPD)' });
    for (const f of fila.filter((x) => x.contato === e.id)) {
      ev.push(f.motivo === 'assumido'
        ? { em: f.em, tipo: 'assumida', texto: String(f.resumo || 'assumida pela equipe').replace(/^assumido/, 'Assumida') }
        : { em: f.em, tipo: 'passou', motivo: f.motivo, urgente: Boolean(f.urgente), texto: 'Passou para uma pessoa' });
      if (f.resolvido && f.resolvido_em && f.motivo !== 'assumido') ev.push({ em: f.resolvido_em, tipo: 'fila_resolvida', texto: `Saiu da fila${f.resolvido_por ? ` (${f.resolvido_por})` : ''}` });
    }
    for (const r of e.resolucoes || []) ev.push({ em: r.em, tipo: 'resolvida', motivo: r.motivo || null, por: r.por || '', texto: 'Resolvida' });
    for (const x of e.envios_pendentes || []) if (x.enviado_em && x.tipo === 'resposta') ev.push({ em: x.enviado_em, tipo: 'resposta', por: x.aprovado_por || '', texto: 'Resposta da equipe enviada' });
    for (const a of e.avaliacoes || []) ev.push({ em: a.em, tipo: 'avaliacao', nota: a.nota, texto: `Avaliou o atendimento: ${a.nota} de 5` });
    eventos[e.id] = ev.filter((x) => x.em).sort((a, b) => a.em.localeCompare(b.em)).slice(-40);
  }
  resolucoes.sort((a, b) => b.em.localeCompare(a.em));
  return { dias, desde: new Date(t0).toISOString(), voltou_horas: VOLTOU_HORAS, chegadas, resolucoes, eventos,
    tempos: Object.fromEntries(Object.entries(tempos).map(([k, l]) => [k, resumoDeTempos(l, esperando[k])])),
    primeira_por_contato: primeiraPorContato, uso: resumoDoUso(escritorio, { agora, dias }) };
}
