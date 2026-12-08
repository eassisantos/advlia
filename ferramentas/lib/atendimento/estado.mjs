// Estado de cada contato do WhatsApp, em <escritorio>/atendimento/whatsapp/<contato>/:
//   estado.json   fase, ficha, consentimento, pessoa no controle, caso ligado, envios aprovados
//   conversa.jsonl  o que foi dito (entrada e saída), para a equipe ler (`adv whatsapp conversa`)
//   modelo.json   histórico da conversa no formato da API do Claude (só acrescenta; recomeça com resumo quando cresce)
//   documentos/   arquivos recebidos com consentimento (ou na pasta do caso, quando já existe caso)
// O nome da pasta é um hash do número: o número fica só dentro de estado.json.
// Fila de atendimento humano: <escritorio>/atendimento/fila.json.
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { ErroAdv } from '../nucleo/erro.mjs';
import { esquecerContato } from './uso.mjs';

export const pastaAtendimento = (escritorio) => join(escritorio, 'atendimento');
export const idDoContato = (numero) => `c-${createHash('sha256').update(String(numero).replace(/\D/g, '')).digest('hex').slice(0, 12)}`;
export const pastaDoContato = (escritorio, id) => join(pastaAtendimento(escritorio), 'whatsapp', id);

const lerJ = (arq, padrao) => {
  if (!existsSync(arq)) return padrao;
  try { return JSON.parse(readFileSync(arq, 'utf8')); } catch (e) { throw new ErroAdv(`Não consegui ler ${arq}: ${e.message}`); }
};
const gravarJ = (arq, obj) => { mkdirSync(join(arq, '..'), { recursive: true }); writeFileSync(arq, JSON.stringify(obj, null, 2) + '\n'); };

export function novoEstado(numero, nome = '') {
  return {
    // `<id>@lid` (Evolution sem o telefone) fica como veio: é o endereço de envio.
    id: idDoContato(numero), numero: /^\d+@lid$/.test(String(numero)) ? String(numero) : String(numero).replace(/\D/g, ''), nome_perfil: nome,
    fase: 'novo', ficha: {}, apresentado: false,
    consentimento: null, consentimento_pedido: false, consentimento_em: '',
    pessoa_no_controle: false, urgencia_avisada: false, parou: false,
    caso: null, ultima_entrada: '', ultima_saida: '', mensagens_processadas: [],
    envios_pendentes: [], proposta: null, contrato: null,
    criado_em: new Date().toISOString(), atualizado_em: new Date().toISOString(),
  };
}

export function lerEstado(escritorio, id) {
  return lerJ(join(pastaDoContato(escritorio, id), 'estado.json'), null);
}
export function gravarEstado(escritorio, estado) {
  estado.atualizado_em = new Date().toISOString();
  gravarJ(join(pastaDoContato(escritorio, estado.id), 'estado.json'), estado);
}
/**
 * Grava só o que mudou desde `antes` (o retrato lido no começo), por cima do que está no disco agora (bugs 2 e 3 do
 * plano dos dois WhatsApps, 06/12/2026): o atendimento e o envio demoram, e nesse meio-tempo a equipe pode assumir a
 * conversa, pôr uma resposta na fila ou desfazer um envio pelo painel. Campo que só o outro mexeu fica como o outro
 * deixou. Devolve o estado gravado e `assumido`: uma pessoa assumiu a conversa (controle novo) durante o trabalho.
 */
export function gravarMudancas(escritorio, estado, antes) {
  const disco = lerEstado(escritorio, estado.id);
  if (!disco || !antes) { gravarEstado(escritorio, estado); return { estado, assumido: false }; }
  const final = { ...disco };
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const k of new Set([...Object.keys(estado), ...Object.keys(antes)])) {
    if (k === 'atualizado_em' || igual(estado[k], antes[k])) continue;
    if (k in estado) final[k] = estado[k]; else delete final[k];
  }
  const assumido = Boolean(disco.controle && !igual(disco.controle, antes.controle));
  if (assumido) { final.pessoa_no_controle = true; final.controle = disco.controle; }
  gravarEstado(escritorio, final);
  return { estado: final, assumido };
}
export function estadoDoNumero(escritorio, numero, nome) {
  return lerEstado(escritorio, idDoContato(numero)) || novoEstado(numero, nome);
}
export function listarContatos(escritorio) {
  const dir = join(pastaAtendimento(escritorio), 'whatsapp');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((id) => lerEstado(escritorio, id)).filter(Boolean);
}

/** Registro legível da conversa. */
export function registrar(escritorio, id, quem, texto, extra = {}) {
  const dir = pastaDoContato(escritorio, id);
  mkdirSync(dir, { recursive: true });
  // id (item 162, "Copiar ID"): um por mensagem; as antigas, sem id, usam o instante.
  appendFileSync(join(dir, 'conversa.jsonl'), JSON.stringify({ id: randomUUID(), em: new Date().toISOString(), quem, texto, ...extra }) + '\n');
}
export function lerConversa(escritorio, id) {
  const arq = join(pastaDoContato(escritorio, id), 'conversa.jsonl');
  if (!existsSync(arq)) return [];
  return readFileSync(arq, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

/** Histórico da API do Claude (só acrescenta; `recomecar` troca por um novo, nunca edita o atual). */
export const lerHistorico = (escritorio, id) => lerJ(join(pastaDoContato(escritorio, id), 'modelo.json'), { mensagens: [], recomecos: 0 });
export const gravarHistorico = (escritorio, id, h) => gravarJ(join(pastaDoContato(escritorio, id), 'modelo.json'), h);

/** Fila de atendimento humano. */
const arqFila = (escritorio) => join(pastaAtendimento(escritorio), 'fila.json');
export const lerFila = (escritorio) => lerJ(arqFila(escritorio), []);
/** Fila com o nome atual de cada contato (a pessoa pode ter dito o nome depois de entrar na fila). */
export function filaComNomes(escritorio) {
  const nomes = new Map();
  return lerFila(escritorio).map((f) => {
    if (!nomes.has(f.contato)) { const e = lerEstado(escritorio, f.contato); nomes.set(f.contato, e?.ficha?.nome || e?.nome_perfil || f.nome || ''); }
    return { ...f, nome: nomes.get(f.contato) };
  });
}
export function entrarNaFila(escritorio, estado, { motivo, resumo = '', urgente = false }) {
  const fila = lerFila(escritorio);
  const aberto = fila.find((f) => f.contato === estado.id && !f.resolvido && f.motivo === motivo);
  if (aberto) { aberto.atualizado_em = new Date().toISOString(); aberto.resumo = resumo || aberto.resumo; aberto.urgente ||= urgente; }
  else fila.push({ contato: estado.id, nome: estado.ficha?.nome || estado.nome_perfil || '', motivo, resumo, urgente, em: new Date().toISOString(), resolvido: false });
  gravarJ(arqFila(escritorio), fila);
  return fila;
}
/** Resolução do atendimento (item 137): quando, por quem e o motivo (lista fechada ou nenhum). Fica no estado do contato. */
export function registrarResolucao(estado, { por = '', motivo = null, em = new Date().toISOString() } = {}) {
  estado.resolucoes = [...(estado.resolucoes || []), { em, por: String(por || ''), motivo: motivo || null }].slice(-50);
  return estado.resolucoes.at(-1);
}
export function resolverFila(escritorio, id, por = '', { motivo = '' } = {}) {
  const fila = lerFila(escritorio);
  for (const f of fila) if (f.contato === id && !f.resolvido && (!motivo || f.motivo === motivo)) Object.assign(f, { resolvido: true, resolvido_por: por, resolvido_em: new Date().toISOString() });
  gravarJ(arqFila(escritorio), fila);
  return fila;
}

/**
 * Apagar um contato a pedido da pessoa (LGPD, art. 18, VI; o aviso do atendimento promete "pode pedir para apagar a
 * qualquer momento"; decisão do dono, 03/12/2026). Apaga a pasta do contato (estado, conversa, histórico do modelo,
 * documentos recebidos antes de existir caso) e as entradas dele na fila. O caso, quando existe, fica: a guarda do caso é
 * obrigação do escritório (LGPD, art. 16, I e II). O registro do pedido não guarda nada que identifique a pessoa (nem o
 * id, que é um hash do número): só quando, quem apagou e se havia caso. Sem `confirmar`, só diz o que seria apagado.
 * Regras em referencias/whatsapp.md (seção "Apagar um contato").
 */
export function apagarContato(escritorio, id, { por = '', confirmar = false, agora = new Date() } = {}) {
  const e = lerEstado(escritorio, id);
  if (!e) throw new ErroAdv(`Contato ${id} não encontrado`);
  const dir = pastaDoContato(escritorio, id);
  const contar = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? contar(join(d, f.name)) : 1), 0) : 0);
  const caso = e.caso && existsSync(join(e.caso, 'caso.json')) ? e.caso : null;
  const previa = {
    mensagens: lerConversa(escritorio, id).length,
    documentos: contar(join(dir, 'documentos')),
    envios_pendentes: (e.envios_pendentes || []).length,
    na_fila: lerFila(escritorio).filter((f) => f.contato === id && !f.resolvido).length,
    caso_mantido: Boolean(caso),
  };
  if (!confirmar) return { contato: id, confirmado: false, ...previa };
  if (!String(por || '').trim()) throw new ErroAdv('Informe --por <nome de quem apagou> (só a advogada apaga)');
  rmSync(dir, { recursive: true, force: true });
  esquecerContato(escritorio, id);
  const fila = lerFila(escritorio);
  if (fila.some((f) => f.contato === id)) gravarJ(arqFila(escritorio), fila.filter((f) => f.contato !== id));
  mkdirSync(pastaAtendimento(escritorio), { recursive: true });
  appendFileSync(join(pastaAtendimento(escritorio), 'apagados.jsonl'), JSON.stringify({ em: agora.toISOString(), por: String(por).trim(), caso_mantido: Boolean(caso) }) + '\n');
  return { contato: id, confirmado: true, ...previa, caso };
}

/**
 * Nota interna da conversa (item 160; LíderHub: modo Nota do compositor). Fica no estado do contato, nunca vai ao
 * cliente e sai junto quando o contato é apagado (LGPD). `mencoes`: nomes da equipe citados com @ (até 10).
 */
export const LIMITE_NOTA = 1000;
export function anotarConversa(estado, { texto, por, mencoes = [], agora = Date.now() } = {}) {
  const t = String(texto || '').trim();
  if (!t) throw new ErroAdv('A nota está vazia');
  if (t.length > LIMITE_NOTA) throw new ErroAdv(`A nota passa de ${LIMITE_NOTA} caracteres`);
  if (!String(por || '').trim()) throw new ErroAdv('Informe --por <nome> (quem escreveu a nota)');
  const m = [...new Set((Array.isArray(mencoes) ? mencoes : String(mencoes).split(',')).map((x) => String(x).trim().slice(0, 80)).filter(Boolean))].slice(0, 10);
  const nota = { id: randomUUID(), em: new Date(agora).toISOString(), por: String(por).trim().slice(0, 80), texto: t, mencoes: m };
  estado.notas = [...(estado.notas || []), nota].slice(-200);
  return nota;
}

/**
 * Útil ou não útil (item 246 do LíderHub, 0.141.0): a equipe marca uma resposta da assistente para rever roteiros e
 * critérios. Só a equipe vê; nada vai ao cliente nem muda a conversa. Uma marca por mensagem (a última vale); nota
 * vazia tira. Guarda até 300 marcas por contato, sem o texto da mensagem.
 */
export const NOTAS_UTILIDADE = ['util', 'nao_util'];
export function marcarUtilidade(estado, { mensagem, nota, por, agora = Date.now() } = {}) {
  const id = String(mensagem || '').trim();
  if (!id || id.length > 120) throw new ErroAdv('Informe --mensagem <id da mensagem da assistente>');
  if (!String(por || '').trim()) throw new ErroAdv('Informe --por <nome> (quem marcou)');
  const n = String(nota || '');
  if (n && !NOTAS_UTILIDADE.includes(n)) throw new ErroAdv(`--nota é ${NOTAS_UTILIDADE.join(' ou ')} (vazia tira a marca)`);
  const outras = (estado.utilidade || []).filter((u) => u.mensagem !== id);
  const marca = n ? { mensagem: id, nota: n, por: String(por).trim().slice(0, 80), em: new Date(agora).toISOString() } : null;
  estado.utilidade = (marca ? [...outras, marca] : outras).slice(-300);
  return marca;
}

/**
 * Soneca (item 155): a conversa some da lista até a data (de 1 hora a 30 dias) ou até a pessoa escrever de novo.
 * `ate` vazio tira a soneca.
 */
/**
 * Registro de "Mostrar dados" (LGPD): quem abriu a conversa sem máscara, e quando. Não guarda o texto nem o número.
 * Vai para acessos.jsonl da pasta do contato; é apagado junto com o contato (apagarContato).
 */
export function registrarRevelacao(escritorio, id, { por = '', agora = new Date() } = {}) {
  const quem = String(por || '').trim().slice(0, 80);
  if (!quem) throw new ErroAdv('Diga quem revelou (--por).');
  const e = lerEstado(escritorio, id);
  if (!e) throw new ErroAdv(`Contato ${id} não encontrado`);
  appendFileSync(join(pastaDoContato(escritorio, id), 'acessos.jsonl'), JSON.stringify({ em: new Date(agora).toISOString(), acao: 'dados_revelados', por: quem }) + '\n');
  return { contato: id, por: quem };
}

export function sonecaConversa(estado, { ate, por = '', agora = Date.now() } = {}) {
  if (!ate) { delete estado.soneca; return null; }
  const t = Date.parse(String(ate));
  if (!Number.isFinite(t)) throw new ErroAdv('Data da soneca inválida (use AAAA-MM-DDTHH:MM)');
  if (t < agora + 3_600_000 - 60_000 || t > agora + 30 * 86_400_000) throw new ErroAdv('A soneca vai de 1 hora a 30 dias');
  estado.soneca = { ate: new Date(t).toISOString(), por: String(por).trim().slice(0, 80), em: new Date(agora).toISOString() };
  return estado.soneca;
}
