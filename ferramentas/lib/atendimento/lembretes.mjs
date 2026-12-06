// Mensagens que saem fora da janela de 24 h: só com modelo aprovado pela Meta (whatsapp/modelos-meta/).
//   lembrete_consulta      consulta marcada para amanhã (agenda do caso)
//   retomar_atendimento    há proposta, contrato ou resposta da equipe esperando e a janela fechou: convida a pessoa a responder
//   lembrete_compromisso   perícia, avaliação social, audiência ou entrevista rural do caso, 7 dias e 1 dia antes
// Nunca para quem pediu para parar. Atendimento: só contatos que escreveram antes. Compromissos: o contato do
// WhatsApp ligado ao caso ou o cliente com telefone, autorização LGPD e WhatsApp como canal preferido; nunca para
// compromisso A CONFIRMAR ou já realizado. Fonte única: COMPROMISSOS_AVISO = referencias/whatsapp.md.
import { janelaAberta } from './guardas.mjs';
import { lerCaso, listarCasos, alterarCaso, anotar } from '../escritorio/caso.mjs';
import { paraDia } from '../nucleo/datas.mjs';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const br = (iso) => iso.split('-').reverse().join('/');
const amanha = (agora) => new Date(new Date(agora).getTime() + 86_400_000).toISOString().slice(0, 10);

/** Devolve [{ estado, modelo, parametros, marca }]; quem envia grava `estado.lembretes[marca]` depois. */
export function lembretesDevidos(estados, cfg, agora = new Date(), { provedor = 'meta', canal = null } = {}) {
  // Com vários canais (Lote 2), `provedor` e `canal` são funções do contato: o convite vale para o número por onde o
  // pendente vai sair.
  const prov = typeof provedor === 'function' ? provedor : () => provedor;
  const can = typeof canal === 'function' ? canal : () => canal;
  const r = [];
  for (const estado of estados) {
    if (estado.parou) continue;
    const feitos = estado.lembretes || {};
    const nome = (estado.ficha?.nome || estado.nome_perfil || '').split(' ')[0] || 'tudo bem';
    if (estado.caso && existsSync(join(estado.caso, 'caso.json'))) {
      for (const e of lerCaso(estado.caso).agenda || []) {
        const marca = `consulta:${e.data}:${e.hora}`;
        if (e.tipo === 'atendimento' && !e.realizado && e.data === amanha(agora) && !feitos[marca]) {
          r.push({ estado, modelo: 'lembrete_consulta', parametros: [nome, cfg.escritorio.advogada.replace(/^(a|o)\s+/i, ''), br(e.data), e.hora || 'no horário combinado'], marca });
        }
      }
    }
    const pendente = (estado.envios_pendentes || []).find((x) => !x.enviado_em && x.tipo !== 'avaliacao' && (!x.liberar_em || new Date(x.liberar_em) <= new Date(agora)));
    // Sem janela (Evolution), o envio pendente sai pelo serviço; o convite só existe na Meta.
    if (pendente && !janelaAberta(estado, agora, prov(estado, pendente), can(estado, pendente) || '') && !feitos[`retomar:${pendente.id}`]) {
      r.push({ estado, modelo: 'retomar_atendimento', parametros: [nome, cfg.escritorio.nome], marca: `retomar:${pendente.id}` });
    }
  }
  return r;
}

/** Compromissos que recebem aviso automático: como o aviso chama o compromisso e a orientação que vai junto. */
export const COMPROMISSOS_AVISO = {
  pericia_medica: { oque: 'a sua perícia médica', orientacao: 'Leve documento com foto e todos os laudos, exames e receitas que tiver.' },
  avaliacao_social: { oque: 'a sua avaliação social do INSS', orientacao: 'Tenha em mãos os documentos de todos que moram na casa e os comprovantes de gastos.' },
  audiencia: { oque: 'a sua audiência', orientacao: 'Leve documento com foto. Se houver testemunhas, confirme que elas vão comparecer.' },
  entrevista_rural: { oque: 'a sua entrevista rural no INSS', orientacao: 'Leve documento com foto e as provas do trabalho no campo.' },
};
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const dataPorExtenso = (iso) => `${SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()]}, ${br(iso)}`;

/** Telefone do cadastro → número do WhatsApp (55 + DDD + número), ou '' se não der para usar. */
export function numeroWhatsapp(telefone) {
  let d = String(telefone || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return /^55\d{10,11}$/.test(d) ? d : '';
}

/**
 * Avisos de compromisso devidos hoje: 7 dias antes (de 7 a 2 dias) e 1 dia antes. A marca de "avisado" fica no próprio
 * compromisso do caso (avisado_7d / avisado_1d), a mesma que o painel e o relatório do dia usam.
 * Devolve [{ pasta, evento, quando, numero, estado, modelo, parametros }] e, em `sem_canal`, os que ficaram para a equipe.
 */
export function avisosDeCompromisso(escritorio, estados, cfg, agora = new Date()) {
  const devidos = [];
  const semCanal = [];
  if (cfg.lembretes?.compromissos === false) return { devidos, sem_canal: semCanal };
  const hoje = new Date(agora).toLocaleDateString('sv');
  for (const pasta of listarCasos(escritorio)) {
    const caso = lerCaso(pasta);
    if (caso.etapa === 'encerrado') continue;
    const estado = estados.find((e) => e.caso && e.caso.replace(/\/$/, '') === pasta) || null;
    if (estado?.parou) continue;
    const cli = caso.cliente || {};
    const numero = estado?.numero || (cli.consentimento_lgpd === true && /whats/i.test(cli.canal_preferido || '') ? numeroWhatsapp(cli.telefone) : '');
    const nome = (estado?.ficha?.nome || cli.nome || caso.apelido || '').replace(/\s*\(.*\)$/, '').split(' ')[0] || 'tudo bem';
    for (const e of caso.agenda || []) {
      const c = COMPROMISSOS_AVISO[e.tipo];
      if (!c || e.realizado || e.a_confirmar) continue;
      const faltam = paraDia(e.data) - paraDia(hoje);
      const quando = faltam === 1 && !e.avisado_1d ? '1d' : faltam >= 2 && faltam <= 7 && !e.avisado_7d ? '7d' : '';
      if (!quando) continue;
      if (!numero) { semCanal.push({ pasta, evento: e, quando }); continue; }
      devidos.push({
        pasta, evento: e, quando, numero, estado, modelo: 'lembrete_compromisso',
        parametros: [nome, c.oque, faltam === 1 ? `amanhã, ${dataPorExtenso(e.data)}` : dataPorExtenso(e.data), e.hora || 'no horário marcado', e.local || 'no local indicado na carta', c.orientacao],
      });
    }
  }
  return { devidos, sem_canal: semCanal };
}

/** Depois de enviado: marca o aviso no compromisso do caso e anota na linha do tempo. */
export function registrarAvisoEnviado(pasta, evento, quando, { modelo = 'lembrete_compromisso', agora = new Date() } = {}) {
  alterarCaso(pasta, (c) => {
    const x = (c.agenda || []).find((y) => y.data === evento.data && y.tipo === evento.tipo);
    if (x) { x[`avisado_${quando}`] = true; x[`avisado_${quando}_em`] = new Date(agora).toISOString(); }
  });
  anotar(pasta, { tipo: 'aviso', por: 'lembrete automático', texto: `Aviso de ${quando === '7d' ? '7 dias' : '1 dia'} enviado pelo WhatsApp (${modelo}): ${evento.tipo.replace(/_/g, ' ')} em ${br(evento.data)}${evento.hora ? ` às ${evento.hora}` : ''}` });
}
