// Atendimento a quem já é cliente (Lote 3 de docs/plano-dois-whatsapps-e-atendimento.md, 06/12/2026).
//   - Contato e caso: quem escreve com o telefone de um caso cadastrado é ligado a ele (um caso só: nada de caso duplicado).
//     Mais de um caso com o mesmo telefone: a equipe escolhe (fila `vincular_caso`, `adv whatsapp vincular`).
//   - `situacaoDoCaso`: só leitura, presa ao caso do contato: etapa em palavras simples, próximo passo, prazos CONFERIDOS
//     pela equipe, compromissos por vir e documentos que faltam. Nada de anotação interna, estratégia, mérito ou valor.
//   - Guarda de saída: na fase `cliente`, data na resposta só se veio de uma ferramenta ou da própria pessoa.
// Regras: referencias/whatsapp.md, "Quem já é cliente".
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { listarCasos, lerCaso, anotar, atualizarCampos, ETAPAS } from '../escritorio/caso.mjs';
import { numeroWhatsapp } from './lembretes.mjs';
import { entrarNaFila } from './estado.mjs';
import { hojeLocal } from '../nucleo/datas.mjs';
import { migrarDocumentosDoContato } from './fechamento.mjs';

/** A etapa do caso dita ao cliente (sem jargão interno). Toda etapa de ETAPAS tem a sua (teste `whatsapp-lote3`). */
export const ETAPA_PARA_O_CLIENTE = {
  contato: 'o escritório está recebendo as primeiras informações do seu caso',
  triagem: 'a advogada está fazendo a análise inicial do seu caso',
  viabilidade: 'a advogada está analisando o seu caso para decidir o melhor caminho',
  contratacao: 'o seu caso está na fase da contratação (contrato e procurações)',
  documentos: 'o escritório está organizando e conferindo os seus documentos',
  calculo: 'o escritório está fazendo as contas do seu tempo e das contribuições',
  estrategia: 'a advogada está preparando o caminho do pedido',
  pesquisa: 'a advogada está preparando o fundamento do pedido',
  redacao: 'o escritório está escrevendo o pedido',
  revisao: 'o pedido está em revisão final no escritório',
  protocolo: 'o pedido está sendo protocolado (entregue ao INSS ou à Justiça)',
  acompanhamento: 'o pedido já foi entregue e o escritório está acompanhando o andamento',
  pagamento: 'o caso está na fase de pagamento',
  encerrado: 'o caso foi encerrado no escritório',
};
/** Etapas em que a pessoa já é cliente (contrato em andamento ou feito): a conversa vira acompanhamento. */
export const ETAPAS_DE_CLIENTE = ETAPAS.slice(ETAPAS.indexOf('contratacao'));
const NOME_COMPROMISSO = { atendimento: 'atendimento no escritório', retorno: 'retorno no escritório', pericia_medica: 'perícia médica', avaliacao_social: 'avaliação social', audiencia: 'audiência', entrevista_rural: 'entrevista rural', outro: 'compromisso' };
const br = (iso) => String(iso).slice(0, 10).split('-').reverse().join('/');

/** Casos com este telefone (o do cadastro, normalizado para 55 + DDD + número). Arquivados por último. */
export function casosDoTelefone(escritorio, numero) {
  const alvo = String(numero || '').replace(/\D/g, '');
  if (!alvo || /@lid$/.test(String(numero))) return [];
  const r = [];
  for (const pasta of listarCasos(escritorio)) {
    let c;
    try { c = lerCaso(pasta); } catch { continue; }
    if (numeroWhatsapp(c.cliente?.telefone) === alvo) r.push({ pasta, id: c.id || pasta.split(/[\\/]/).pop(), apelido: c.apelido || '', etapa: c.etapa, arquivado: Boolean(c.arquivado) });
  }
  return r.sort((a, b) => Number(a.arquivado) - Number(b.arquivado));
}

/**
 * Casos por telefone de uma vez (item 225 do LíderHub, 0.141.0): número do WhatsApp → ids dos casos com esse telefone no
 * cadastro. Lê cada caso uma vez só (o painel chama para todos os contatos). O número não sai daqui.
 */
export function casosPorTelefone(escritorio) {
  const mapa = new Map();
  for (const pasta of listarCasos(escritorio)) {
    let c;
    try { c = lerCaso(pasta); } catch { continue; }
    const n = numeroWhatsapp(c.cliente?.telefone);
    if (!n || c.arquivado) continue;
    mapa.set(n, [...(mapa.get(n) || []), c.id || pasta.split(/[\\/]/).pop()]);
  }
  return (numero) => (/@lid$/.test(String(numero)) ? [] : mapa.get(String(numero || '').replace(/\D/g, '')) || []);
}

/**
 * Liga o contato a um caso: o caso passa a ser o dele (o atendimento não abre outro), o nome do cadastro vai à ficha (a
 * guarda do titular vale a partir dele), a autorização LGPD do cadastro vale na conversa e, se o caso já está da
 * contratação em diante, a fase vira `cliente`. Anota no caso.
 */
export function ligarAoCaso(escritorio, estado, pasta, { por = 'atendimento do WhatsApp', agora = new Date(), como = 'pelo telefone' } = {}) {
  if (!existsSync(join(pasta, 'caso.json'))) throw new ErroAdv('Caso não encontrado');
  const c = lerCaso(pasta);
  estado.caso = pasta;
  if (c.cliente?.nome && !estado.ficha.nome) estado.ficha.nome = c.cliente.nome;
  else if (!c.cliente?.nome && estado.ficha.nome) atualizarCampos(pasta, 'cliente', { nome: estado.ficha.nome });
  if (c.cliente?.consentimento_lgpd === true && estado.consentimento === null) {
    estado.consentimento = true;
    estado.consentimento_em = c.cliente.consentimento_em ? new Date(`${c.cliente.consentimento_em}T12:00:00Z`).toISOString() : new Date(agora).toISOString();
  }
  if (ETAPAS_DE_CLIENTE.includes(c.etapa) || c.contrato?.assinado_em) estado.fase = 'cliente';
  if (!c.cliente?.canal_preferido) atualizarCampos(pasta, 'cliente', { canal_preferido: 'whatsapp' });
  estado.vinculo = { em: new Date(agora).toISOString(), como, por };
  anotar(pasta, { texto: `Contato do WhatsApp ligado a este caso ${como}${por ? ` (${por})` : ''}.`, por });
  migrarDocumentosDoContato(escritorio, estado);
  return pasta;
}

/**
 * Na primeira mensagem de um contato sem caso: procura o caso pelo telefone, uma vez. Um caso: liga. Mais de um: fila
 * `vincular_caso` para a equipe escolher. Devolve { ligado, candidatos }.
 */
export function vincularPorTelefone(escritorio, estado, agora = new Date()) {
  if (estado.caso || estado.vinculo) return { ligado: false, candidatos: [] };
  const achados = casosDoTelefone(escritorio, estado.numero).filter((x) => !x.arquivado);
  if (achados.length === 1) { ligarAoCaso(escritorio, estado, achados[0].pasta, { agora }); return { ligado: true, candidatos: achados }; }
  estado.vinculo = { em: new Date(agora).toISOString(), como: achados.length ? 'esperando a equipe' : 'nenhum caso com este telefone', candidatos: achados.map((x) => x.id) };
  if (achados.length > 1) entrarNaFila(escritorio, estado, { motivo: 'vincular_caso', resumo: `O telefone está em ${achados.length} casos (${achados.map((x) => x.apelido || x.id).join(', ')}): escolha o da conversa (adv whatsapp vincular).`, urgente: false });
  return { ligado: false, candidatos: achados };
}

/** O que a ferramenta `situacao_do_caso` devolve. Só o que a equipe deixou pronto para dizer. */
export function situacaoDoCaso(pasta, agora = new Date()) {
  const c = lerCaso(pasta);
  const hoje = hojeLocal(agora);
  const proxima = c.proxima_acao?.descricao ? { o_que: c.proxima_acao.descricao, data: c.proxima_acao.data || '' } : null;
  const prazos = (c.prazos || []).filter((p) => !p.cumprido && p.conferido_por && p.vencimento >= hoje).map((p) => ({ o_que: p.descricao, vence: p.vencimento }));
  const agenda = (c.agenda || []).filter((e) => !e.realizado && e.data >= hoje).sort((a, b) => `${a.data}${a.hora || ''}`.localeCompare(`${b.data}${b.hora || ''}`))
    .map((e) => ({ o_que: NOME_COMPROMISSO[e.tipo] || 'compromisso', data: e.data, hora: e.hora || '', local: e.local || '', a_confirmar: Boolean(e.a_confirmar) }));
  const documentos = [...new Set(c.documentos_pendentes || [])];
  return { etapa: c.etapa, etapa_texto: ETAPA_PARA_O_CLIENTE[c.etapa] || 'o caso está em andamento no escritório', encerrado: c.etapa === 'encerrado', proxima, prazos, agenda, documentos };
}

/** O texto do tool_result: frases prontas, datas em DD/MM/AAAA, e a regra de só repetir isto. */
export function textoDaSituacao(s) {
  const l = [`Situação do caso (diga só isto, com as suas palavras; nada de mérito, chance, valor ou data que não esteja aqui):`, `- Etapa: ${s.etapa_texto}.`];
  if (s.proxima) l.push(`- Próximo passo do escritório: ${s.proxima.o_que}${s.proxima.data ? ` (previsto para ${br(s.proxima.data)})` : ''}.`);
  for (const a of s.agenda) l.push(`- ${a.a_confirmar ? 'A CONFIRMAR (não dê como certo): ' : ''}${a.o_que} em ${br(a.data)}${a.hora ? ` às ${a.hora}` : ''}${a.local ? `, ${a.local}` : ''}.`);
  for (const p of s.prazos) l.push(`- Prazo conferido pela equipe: ${p.o_que}, até ${br(p.vence)}.`);
  if (s.documentos.length) l.push(`- Documentos que ainda faltam: ${s.documentos.join('; ')}.`);
  if (!s.proxima && !s.agenda.length && !s.prazos.length && !s.documentos.length) l.push('- Nada novo para contar além da etapa. Se a pessoa quiser mais detalhe, chame uma pessoa (nao_sabe).');
  return l.join('\n');
}

// ---------- Guarda de datas (fase cliente) ----------
const RE_DATA = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b|\b(\d{4})-(\d{2})-(\d{2})\b/g;
/** Datas de um texto, como "DD/MM" (o ano não conta: "07/12" e "07/12/2026" são a mesma). */
export function datasDoTexto(texto) {
  const r = new Set();
  for (const m of String(texto || '').matchAll(RE_DATA)) {
    const [d, mes] = m[4] ? [m[6], m[5]] : [m[1], m[2]];
    if (Number(mes) >= 1 && Number(mes) <= 12 && Number(d) >= 1 && Number(d) <= 31) r.add(`${String(Number(d)).padStart(2, '0')}/${String(Number(mes)).padStart(2, '0')}`);
  }
  return r;
}
/** Datas da resposta que não vieram de ferramenta nem da pessoa. */
export const datasInventadas = (texto, permitidas) => [...datasDoTexto(texto)].filter((d) => !permitidas.has(d));
