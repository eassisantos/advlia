// Canais do WhatsApp (Lote 2 de docs/plano-dois-whatsapps-e-atendimento.md, 06/12/2026): cada número do escritório é um
// canal em `canais` de <escritório>/atendimento/config.json, com id, provedor, função e o endereço dele no provedor.
//   { id: 'marketing', nome: 'WhatsApp dos anúncios', provedor: 'meta', funcao: 'marketing', phone_number_id: '1234…', numero: '+55 82 9…' }
//   { id: 'atendimento', provedor: 'evolution', funcao: 'atendimento', instancia: 'adv', numero: '+55 82 9…' }
// Nada aqui é segredo. As credenciais continuam as mesmas variáveis do arquivo das chaves: um app da Meta (WHATSAPP_TOKEN,
// WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN) para os números oficiais e um servidor da Evolution (EVOLUTION_API_URL,
// EVOLUTION_API_KEY, EVOLUTION_WEBHOOK_TOKEN) para os não oficiais; o que muda por canal (phone_number_id, instância)
// fica aqui. Sem `canais`, há um canal só, "principal", tirado do ambiente (como antes do Lote 2).
// Identidade: o contato continua um por telefone (um caso só); cada canal tem a própria janela de 24 h
// (`estado.canais[id]`), e a conversa e os envios gravam o canal. A resposta sai pelo canal em que a pessoa escreveu.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { provedorWhatsApp, PROVEDORES_WHATSAPP } from './provedor.mjs';

export const FUNCOES_CANAL = ['atendimento', 'marketing'];
export const CANAL_PRINCIPAL = 'principal';
export const MAXIMO_CANAIS = 6;
const ID = /^[a-z][a-z0-9_-]{0,23}$/;
const PHONE_ID = /^\d{5,24}$/;
const INSTANCIA = /^[\w.-]{1,60}$/;
const NUMERO = /^[+0-9 ()-]{8,40}$/;
const soDigitos = (x) => String(x || '').replace(/\D/g, '');

/** Confere e limpa a lista de canais da configuração. Erro diz o campo. */
export function normalizarCanais(lista, arq = 'config.json') {
  if (lista == null) return [];
  if (!Array.isArray(lista)) throw new ErroAdv(`"canais" em ${arq} deve ser uma lista`);
  if (lista.length > MAXIMO_CANAIS) throw new ErroAdv(`No máximo ${MAXIMO_CANAIS} canais do WhatsApp`);
  const vistos = new Set();
  return lista.map((c0, i) => {
    const c = c0 || {};
    const onde = `canal ${i + 1} em ${arq}`;
    const id = String(c.id || '').trim();
    if (!ID.test(id)) throw new ErroAdv(`Id do ${onde} inválido: letras minúsculas, números, - e _, começando por letra (até 24)`);
    if (vistos.has(`id:${id}`)) throw new ErroAdv(`Dois canais com o id "${id}"`);
    vistos.add(`id:${id}`);
    const provedor = String(c.provedor || '').trim().toLowerCase();
    if (!PROVEDORES_WHATSAPP.includes(provedor)) throw new ErroAdv(`Provedor do canal "${id}": ${PROVEDORES_WHATSAPP.join(' ou ')}`);
    const funcao = String(c.funcao || 'atendimento').trim();
    if (!FUNCOES_CANAL.includes(funcao)) throw new ErroAdv(`Função do canal "${id}": ${FUNCOES_CANAL.join(' ou ')}`);
    const r = { id, nome: String(c.nome || '').trim().slice(0, 60), provedor, funcao };
    if (provedor === 'meta') {
      r.phone_number_id = String(c.phone_number_id || '').trim();
      if (!PHONE_ID.test(r.phone_number_id)) throw new ErroAdv(`Canal "${id}" (Meta): informe o phone_number_id (só dígitos), do Gerenciador do WhatsApp`);
      if (vistos.has(`pn:${r.phone_number_id}`)) throw new ErroAdv(`Dois canais com o mesmo phone_number_id`);
      vistos.add(`pn:${r.phone_number_id}`);
    } else {
      r.instancia = String(c.instancia || '').trim();
      if (!INSTANCIA.test(r.instancia)) throw new ErroAdv(`Canal "${id}" (Evolution): informe a instância (letras, números, ., - e _)`);
      if (vistos.has(`in:${r.instancia}`)) throw new ErroAdv(`Dois canais com a mesma instância da Evolution`);
      vistos.add(`in:${r.instancia}`);
    }
    const numero = String(c.numero || '').trim();
    if (numero && !NUMERO.test(numero)) throw new ErroAdv(`Número do canal "${id}": só dígitos, espaço, +, ( ) e -`);
    if (numero) r.numero = numero;
    return r;
  });
}

/**
 * Os canais em uso: os da configuração ou, sem eles, o "principal" tirado do ambiente (WHATSAPP_PHONE_NUMBER_ID ou
 * EVOLUTION_INSTANCE, pela regra única do provedor). `env` só é lido para decidir; nenhum valor de segredo sai daqui.
 */
export function canaisDoEscritorio(cfg = {}, env = {}) {
  if (cfg.canais?.length) return cfg.canais;
  const provedor = provedorWhatsApp(env);
  return [{ id: CANAL_PRINCIPAL, nome: '', provedor, funcao: 'atendimento', implicito: true,
    ...(provedor === 'meta' ? { phone_number_id: String(env.WHATSAPP_PHONE_NUMBER_ID || '') } : { instancia: String(env.EVOLUTION_INSTANCE || '') }) }];
}

/** O canal que atende quem não tem canal (lembrete de compromisso, contato antigo): o primeiro de atendimento. */
export const canalPadrao = (canais) => canais.find((c) => c.funcao === 'atendimento') || canais[0] || null;

/** Canal de uma mensagem que chegou: pelo phone_number_id (Meta) ou pela instância (Evolution). null = não é nosso. */
export function canalDaEntrada(canais, { provedor, phone_number_id = '', instancia = '' }) {
  const doProvedor = canais.filter((c) => c.provedor === provedor);
  if (provedor === 'meta') return doProvedor.find((c) => !c.phone_number_id || c.phone_number_id === String(phone_number_id)) || null;
  if (instancia) return doProvedor.find((c) => !c.instancia || c.instancia === String(instancia)) || null;
  return doProvedor.length === 1 ? doProvedor[0] : null;
}

/** Por onde sai um envio do contato: o canal do item, senão o da última mensagem da pessoa, senão o padrão. */
export function canalParaEnviar(canais, estado = {}, item = {}) {
  for (const id of [item?.canal, estado?.canal]) {
    const c = id && canais.find((x) => x.id === id);
    if (c) return c;
  }
  return canalPadrao(canais);
}

/** O canal com a função pedida e este número (só dígitos comparados), ou o primeiro dessa função. */
export function canalDoNumero(canais, numero, funcao = '') {
  const d = soDigitos(numero);
  return canais.find((c) => (!funcao || c.funcao === funcao) && d && soDigitos(c.numero) === d) || null;
}

/** Provedores usados pelos canais (decide quais variáveis do arquivo das chaves são exigidas). */
export const provedoresDosCanais = (canais) => [...new Set(canais.map((c) => c.provedor))];

const arqConfig = (escritorio) => join(escritorio, 'atendimento', 'config.json');
function lerBruto(escritorio) {
  const arq = arqConfig(escritorio);
  if (!existsSync(arq)) return {};
  try { return JSON.parse(readFileSync(arq, 'utf8')); } catch (e) { throw new ErroAdv(`Configuração inválida em ${arq}: ${e.message}`); }
}
function gravarCanais(escritorio, canais) {
  const arq = arqConfig(escritorio);
  const dados = lerBruto(escritorio);
  dados.canais = normalizarCanais(canais, arq);
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(arq, JSON.stringify(dados, null, 2) + '\n');
  return dados.canais;
}

/** Cria ou troca um canal (pelo id). Devolve a lista gravada. */
export function definirCanal(escritorio, canal) {
  const atuais = normalizarCanais(lerBruto(escritorio).canais);
  const i = atuais.findIndex((c) => c.id === canal.id);
  const novo = { ...(i >= 0 ? atuais[i] : {}), ...Object.fromEntries(Object.entries(canal).filter(([, v]) => v !== undefined)) };
  if (novo.provedor === 'meta') delete novo.instancia; else delete novo.phone_number_id;
  return gravarCanais(escritorio, i >= 0 ? atuais.map((c, k) => (k === i ? novo : c)) : [...atuais, novo]);
}

/** Tira um canal da configuração (as conversas ficam; quem escreveu por ele passa ao canal padrão). */
export function removerCanal(escritorio, id) {
  const atuais = normalizarCanais(lerBruto(escritorio).canais);
  if (!atuais.some((c) => c.id === id)) throw new ErroAdv(`Canal "${id}" não existe`);
  return gravarCanais(escritorio, atuais.filter((c) => c.id !== id));
}
