// Assinatura do pacote de contratação pelo ZapSign. Só com o pacote aprovado pela advogada (`adv peca contratacao
// --aprovar`). `preparar` não faz rede e mostra o que sairia; `enviar` cria os documentos no ZapSign (que manda o link de
// assinatura ao cliente), só com confirmação, e começa no sandbox (sem validade jurídica). Registra tokens em
// caso.json › contrato.assinatura (nunca o link de assinatura). Quem assina é o cliente e a advogada, não o ADV.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { hojeLocal } from '../nucleo/datas.mjs';
import { lerCaso, alterarCaso, anotar } from './caso.mjs';
import { semCabecalho } from './pecas.mjs';
import { signatario, corpoDoDocumento, criarDocumento, detalharDocumento } from '../fontes/zapsign.mjs';

// O cabeçalho do adv sai; a quebra de página do editor (<!-- QUEBRA DE PÁGINA -->) também: o ZapSign recebe só o texto.
const semComentario = (t) => t.replace(/^<!--[\s\S]*?-->\s*/, '').replace(/^[ \t]*<!--\s*QUEBRA DE PÁGINA\s*-->[ \t]*$/gim, '');
/** Documentos em que a advogada também assina (o contrato); nos demais assina só o cliente. */
const COM_ADVOGADA = new Set(['contrato-honorarios']);

function pacoteAprovado(pasta) {
  const c = lerCaso(pasta);
  if (!c.contrato?.pacote_aprovado_por || !c.contrato.pacote_documentos?.length) throw new ErroAdv('O pacote ainda não foi aprovado pela advogada (adv peca contratacao --aprovar --por "<nome>")');
  return c;
}

/** O que seria enviado: documentos, signatários e avisos. Não faz rede. */
export function prepararAssinatura(pasta, { contratado = {} } = {}) {
  const caso = pacoteAprovado(pasta);
  const cli = caso.cliente || {};
  const avisos = [];
  const docs = caso.contrato.pacote_documentos.map((arq) => {
    const nome = arq.split(/[\\/]/).pop().replace(/-\d{4}-\d{2}-\d{2}\.md$/, '');
    // Arquivo do pacote aprovado que sumiu (renomeado, movido, na lixeira): recusa com a saída, não um erro do sistema.
    if (!existsSync(join(pasta, arq))) throw new ErroAdv(`O documento ${arq} do pacote aprovado não está mais na pasta do caso: restaure da lixeira ou gere e aprove o pacote de novo`);
    const markdown = semComentario(readFileSync(join(pasta, arq), 'utf8')).trim();
    const sig = [signatario({ nome: cli.nome, email: cli.email, telefone: cli.telefone, cpf: cli.cpf, exigirCpf: true })];
    if (COM_ADVOGADA.has(nome)) {
      if (contratado.nome && contratado.email) sig.push(signatario({ nome: contratado.nome, email: contratado.email, cpf: contratado.cpf, exigirCpf: Boolean(contratado.cpf) }));
      else avisos.push('Contrato sem a assinatura da advogada: falta contratado.nome e contratado.email na configuração');
    }
    return { nome, arquivo: arq, corpo: corpoDoDocumento({ nome: `${nome} — ${cli.nome}`, markdown, signatarios: sig, externalId: `${caso.id}:${nome}`, metadata: [{ key: 'caso', value: caso.id }] }) };
  });
  return { caso: caso.id, aprovado_por: caso.contrato.pacote_aprovado_por, documentos: docs, avisos };
}

/** Cria os documentos no ZapSign e registra os tokens. Exige `confirmar`; por padrão sandbox. */
export async function enviarParaAssinatura(pasta, { contratado, cfg, confirmar = false, data = hojeLocal() } = {}) {
  const prep = prepararAssinatura(pasta, { contratado });
  if (!confirmar) throw new ErroAdv('O envio faz o ZapSign mandar o link de assinatura ao cliente: confirme com --confirmar');
  const ja = (lerCaso(pasta).contrato.assinatura || []).filter((a) => !a.sandbox === !cfg.sandbox);
  const feitos = [];
  for (const d of prep.documentos) {
    if (ja.some((a) => a.documento === d.nome)) continue; // não cria duas vezes
    const r = await criarDocumento(cfg, d.corpo);
    feitos.push({ documento: d.nome, token: r.token, criado_em: data, sandbox: Boolean(cfg.sandbox), status: r.status || 'pending' });
    alterarCaso(pasta, (c) => { c.contrato = { ...c.contrato, assinatura: [...(c.contrato.assinatura || []), feitos.at(-1)] }; });
  }
  if (feitos.length) anotar(pasta, { texto: `Enviado para assinatura (${cfg.sandbox ? 'sandbox, sem validade jurídica' : 'produção'}): ${feitos.map((f) => f.documento).join(', ')}.`, por: prep.aprovado_por, tipo: 'nota', data });
  return { enviados: feitos, ja_existiam: prep.documentos.filter((d) => ja.some((a) => a.documento === d.nome)).map((d) => d.nome), avisos: prep.avisos };
}

/** Situação de cada documento enviado; com `baixar`, grava o PDF assinado em documentos/07-contrato-e-procuracao/. */
export async function situacaoDaAssinatura(pasta, { cfg, baixar, data = hojeLocal() } = {}) {
  const lista = lerCaso(pasta).contrato?.assinatura || [];
  if (!lista.length) throw new ErroAdv('Nada foi enviado para assinatura neste caso');
  const saida = [];
  for (const a of lista) {
    const r = await detalharDocumento({ ...cfg, sandbox: a.sandbox }, a.token);
    const assinado = r.status === 'signed';
    let arquivo = a.arquivo_assinado || '';
    if (assinado && baixar && !arquivo && r.signed_file) {
      const dir = join(pasta, 'documentos', '07-contrato-e-procuracao');
      mkdirSync(dir, { recursive: true });
      arquivo = join('documentos', '07-contrato-e-procuracao', `${data}_${a.documento}_requerente_assinado${a.sandbox ? '_sandbox' : ''}.pdf`);
      writeFileSync(join(pasta, arquivo), await baixar(r.signed_file)); // o link dura 60 min: baixa na hora
    }
    // Item 345 (0.143.0): o estado de cada assinante (sem o nome: o caso já sabe quem é) e até quando o link vale.
    const signatarios = (r.signers || []).map((x) => ({ status: String(x.status || ''), visto_em: String(x.last_view_at || '') }));
    alterarCaso(pasta, (c) => { Object.assign(c.contrato.assinatura.find((x) => x.token === a.token), { status: r.status, ...(assinado ? { assinado_em: a.assinado_em || data } : {}), ...(arquivo ? { arquivo_assinado: arquivo } : {}),
      ...(signatarios.length ? { signatarios } : {}), ...(r.date_limit_to_sign ? { prazo: String(r.date_limit_to_sign).slice(0, 10) } : {}) }); });
    saida.push({ documento: a.documento, status: r.status, signatarios: (r.signers || []).map((s) => ({ nome: s.name, status: s.status })), arquivo_assinado: arquivo, sandbox: a.sandbox });
  }
  return saida;
}

/**
 * Evento doc_signed do webhook: registra no caso (pelo external_id "<caso>:<documento>") e, quando todos assinaram, baixa o
 * PDF assinado na hora (o link dura 60 min). Devolve o que mudou ou null.
 */
export async function registrarEventoAssinado(pastasDeCasos, evento, { baixar, data = hojeLocal() } = {}) {
  if (!evento?.externalId) return null;
  const [casoId, documento] = evento.externalId.split(':');
  const pasta = pastasDeCasos.find((p) => existsSync(join(p, 'caso.json')) && lerCaso(p).id === casoId);
  if (!pasta) return null;
  const alvo = (lerCaso(pasta).contrato?.assinatura || []).find((x) => x.token === evento.documento || x.documento === documento);
  if (!alvo) return null;
  let arquivo = alvo.arquivo_assinado || '';
  if (evento.finalizado && baixar && evento.signed_file && !arquivo) {
    const dir = join(pasta, 'documentos', '07-contrato-e-procuracao');
    mkdirSync(dir, { recursive: true });
    arquivo = join('documentos', '07-contrato-e-procuracao', `${data}_${alvo.documento}_requerente_assinado${alvo.sandbox ? '_sandbox' : ''}.pdf`);
    writeFileSync(join(pasta, arquivo), await baixar(evento.signed_file));
  }
  alterarCaso(pasta, (c) => {
    const a = c.contrato.assinatura.find((x) => x.token === alvo.token);
    a.status = evento.finalizado ? 'signed' : 'parcial';
    if (evento.finalizado) a.assinado_em = a.assinado_em || data;
    if (arquivo) a.arquivo_assinado = arquivo;
  });
  return { caso: pasta, documento: alvo.documento, finalizado: evento.finalizado, quem: evento.quem, arquivo, sandbox: Boolean(alvo.sandbox) };
}
