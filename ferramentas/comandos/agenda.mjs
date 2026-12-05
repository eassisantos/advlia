// adv agenda
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { iso } from '../lib/nucleo/datas.mjs';
import { montarPainel, alterarCaso, agendar, anotar, listarCasos, lerCaso, TIPOS_AGENDA } from '../lib/escritorio/caso.mjs';
import { acharChaves, lerVariaveis } from '../lib/atendimento/chaves.mjs';
import { VARIAVEIS_GOOGLE, DIAS_PADRAO, FUSO_PADRAO, faltamCredenciais, testarGoogle, listarGoogle, enviarGoogle } from '../lib/fontes/google.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { pastaCaso, json } from './_comum.mjs';

export default {
  nome: 'agenda',
  uso: 'adv agenda [--escritorio <pasta>] [--dias 15]\n' +
    'adv agenda add --caso <pasta> --tipo <tipo> --data AAAA-MM-DD [--hora HH:MM] [--local "..."] [--descricao "..."]\n' +
    'adv agenda avisado --caso <pasta> --data AAAA-MM-DD --quando 7d|1d [--tipo <tipo>]\n' +
    'adv agenda feito --caso <pasta> --data AAAA-MM-DD [--tipo <tipo>] [--nota "..."]\n' +
    'adv agenda confirmar --caso <pasta> --data AAAA-MM-DD [--tipo <tipo>] [--hora HH:MM] [--local "..."] [--por "<nome>"]\n' +
    'adv agenda google testar|listar|enviar [--confirmar] [--casos <id1,id2>] [--dias 90] [--escritorio <pasta>] [--arquivo <chaves>] [--json]',
  faz: 'Agenda de perícias, audiências, avaliações sociais e atendimentos, com controle dos avisos ao cliente (7 e 1 dia antes).',
  detalhes: `Tipos: ${TIPOS_AGENDA.join(', ')}. Google Agenda: testar (conexão), listar (próximos eventos), enviar (plano; com --confirmar, cria ou atualiza no Google, sem duplicar e sem apagar nada). Credenciais GOOGLE_* no arquivo das chaves (adv chaves).`,
  executar: async ({ pos, op }) => {
    if (pos[0] === 'google') return google(pos[1], op);
    if (pos[0] === 'add') {
      if (!op.tipo || !op.data) throw new ErroAdv('Informe --tipo e --data');
      const lista = agendar(pastaCaso(op), { tipo: op.tipo, data: op.data, hora: op.hora || '', local: op.local || '', descricao: op.descricao || '' });
      return json(op, lista, () => `Agendado. ${lista.length} evento(s) no caso. Lembre de avisar o cliente 7 dias e 1 dia antes.`);
    }
    if (pos[0] === 'feito') {
      if (!op.data) throw new ErroAdv('Informe --data do evento');
      const e = alterarCaso(pastaCaso(op), (c) => {
        const x = (c.agenda || []).find((y) => y.data === iso(op.data) && (!op.tipo || y.tipo === op.tipo));
        if (!x) throw new ErroAdv(`Nenhum evento em ${op.data}`);
        x.realizado = true;
        if (op.nota) x.nota = String(op.nota);
        return x;
      });
      return json(op, e, () => `${e.tipo} de ${e.data} marcado como realizado.`);
    }
    if (pos[0] === 'confirmar') {
      if (!op.data) throw new ErroAdv('Informe --data do evento');
      if (op.hora && !/^\d{2}:\d{2}$/.test(op.hora)) throw new ErroAdv('Hora no formato HH:MM');
      const e = alterarCaso(pastaCaso(op), (c) => {
        const x = (c.agenda || []).find((y) => y.data === iso(op.data) && (!op.tipo || y.tipo === op.tipo));
        if (!x) throw new ErroAdv(`Nenhum evento em ${op.data}`);
        x.a_confirmar = false;
        x.confirmado_em = new Date().toLocaleDateString('sv');
        if (op.por) x.confirmado_por = String(op.por);
        if (op.hora) x.hora = op.hora;
        if (op.local) x.local = String(op.local);
        x.descricao = String(x.descricao || '').replace(/^A CONFIRMAR — /, 'Confirmado — ');
        return x;
      });
      anotar(pastaCaso(op), { tipo: 'agenda', por: op.por || '', texto: `Compromisso confirmado: ${e.tipo.replace(/_/g, ' ')} em ${e.data.split('-').reverse().join('/')}${e.hora ? ` às ${e.hora}` : ''}${e.local ? `, ${e.local}` : ''}` });
      return json(op, e, () => `Confirmado: ${e.tipo} em ${e.data}${e.hora ? ` às ${e.hora}` : ''}${e.local ? `, ${e.local}` : ''}. Os avisos ao cliente (7 e 1 dia) já podem sair.`);
    }
    if (pos[0] === 'avisado') {
      if (!op.data || !['7d', '1d'].includes(op.quando)) throw new ErroAdv('Informe --data e --quando 7d|1d');
      const e = alterarCaso(pastaCaso(op), (c) => {
        const x = (c.agenda || []).find((y) => y.data === iso(op.data) && (!op.tipo || y.tipo === op.tipo));
        if (!x) throw new ErroAdv(`Nenhum evento em ${op.data}`);
        x[`avisado_${op.quando}`] = true;
        return x;
      });
      return json(op, e, () => `Aviso de ${op.quando} registrado para ${e.tipo} em ${e.data}.`);
    }
    const escritorio = resolve(op.escritorio || carregarConfig().escritorio || '.');
    const p = montarPainel(escritorio, { janelaDias: Number(op.dias || 15) });
    return json(op, p.agenda, () => (p.agenda.length ? p.agenda.map((e) => `${e.data} ${e.hora || '--:--'}  ${e.caso}  ${e.tipo}${e.local ? ` — ${e.local}` : ''}${e.a_confirmar ? '  [A CONFIRMAR]' : ''}${e.faltam <= 7 && !e.avisado_7d ? '  [avisar 7 dias]' : ''}${e.faltam <= 1 && !e.avisado_1d ? '  [avisar 1 dia]' : ''}`).join('\n') : 'Nada agendado na janela.'));
  },
};

/** Credenciais do Google: o ambiente, depois o arquivo das chaves (o escolhido com --arquivo ou o padrão). Nunca impressas. */
function credenciais(op, config) {
  let arquivo = '';
  try {
    const r = acharChaves({ arquivo: op.arquivo || '', escritorio: op.escritorio || config.escritorio || '' });
    if (r.existe) arquivo = r.caminho;
  } catch { /* sem escritório: só o ambiente */ }
  return lerVariaveis(VARIAVEIS_GOOGLE, { arquivo });
}

/** adv agenda google testar|listar|enviar. */
async function google(sub, op) {
  const config = carregarConfig();
  const cred = credenciais(op, config);
  const hoje = op.data || hojeLocal();
  const fuso = process.env.TZ || FUSO_PADRAO;
  if (sub === 'testar') {
    const faltam = faltamCredenciais(cred);
    if (faltam.length) return json(op, { configurada: false, faltam }, () => `Google Agenda não configurada: faltam ${faltam.join(', ')} no arquivo das chaves (adv chaves).`);
    const r = await testarGoogle(cred);
    return json(op, { configurada: true, ok: true, ...r }, () => `Google Agenda conectada: ${r.agenda}.`);
  }
  if (sub === 'listar') {
    const dias = Number(op.dias || 14);
    const ate = new Date(Date.parse(`${hoje}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
    const ev = await listarGoogle(cred, { de: hoje, ate });
    return json(op, ev, () => (ev.length ? ev.map((x) => `${x.inicio.replace('T', ' ').slice(0, 16)}  ${x.titulo}${x.do_adv ? '  (ADV)' : ''}`).join('\n') : `Nada na agenda do Google até ${ate}.`));
  }
  if (sub === 'enviar') {
    const escritorio = resolve(op.escritorio || config.escritorio || '');
    if (!op.escritorio && !config.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    const casos = listarCasos(escritorio).map((p) => { try { return { pasta: p, caso: lerCaso(p) }; } catch { return null; } }).filter(Boolean);
    // --casos: só os compromissos dos casos marcados (lote do painel)
    const so = op.casos ? new Set(String(op.casos).split(',').map((x) => x.trim()).filter(Boolean)) : null;
    const compromissos = casos.filter(({ caso }) => !so || so.has(caso.id)).flatMap(({ caso }) => (caso.agenda || []).map((evento) => ({ caso: { id: caso.id, apelido: caso.apelido }, evento })));
    const r = await enviarGoogle(cred, compromissos, { hoje, dias: Number(op.dias || DIAS_PADRAO), confirmar: Boolean(op.confirmar), fuso });
    if (r.confirmado) {
      const agora = new Date().toISOString();
      for (const p of r.plano.filter((x) => x.acao !== 'igual')) {
        const alvo = casos.find((c) => c.caso.id === p.caso);
        alterarCaso(alvo.pasta, (c) => {
          const x = (c.agenda || []).find((y) => y.tipo === p.tipo && y.data === p.data);
          if (x) { x.google_evento = p.google_evento; x.google_assinatura = p.assinatura; x.google_enviado_em = agora; }
        });
      }
    }
    const conta = (a) => r.plano.filter((x) => x.acao === a).length;
    const saida = { confirmado: r.confirmado, ate: r.ate, criar: conta('criar'), atualizar: conta('atualizar'), igual: conta('igual'), plano: r.plano.map(({ assinatura: _a, ...x }) => x) };
    return json(op, saida, () => [
      `${r.confirmado ? 'Enviado ao Google Agenda' : 'Plano (nada enviado; confirme com --confirmar)'} — compromissos até ${r.ate.split('-').reverse().join('/')}:`,
      ...saida.plano.map((x) => `- ${x.acao.toUpperCase()}: ${x.data.split('-').reverse().join('/')}${x.hora ? ` ${x.hora}` : ''} · ${x.titulo}`),
      `${saida.criar} a criar, ${saida.atualizar} a atualizar, ${saida.igual} igual(is).`,
    ].join('\n'));
  }
  throw new ErroAdv('Use: adv agenda google testar|listar|enviar [--confirmar]');
}
