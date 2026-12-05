// A equipe do ADV vista de um caso: quem trabalha em cada frente, o que já entregou e quantas vezes foi chamado.
// Só lê a pasta do caso. Quem chama os agentes é o Claude Code (o painel monta o pedido; nunca roda modelo).
import { existsSync, statSync, readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { randomBytes } from 'node:crypto';
import { ErroAdv } from '../nucleo/erro.mjs';
import { ETAPAS, lerVeredito, lerCorrecoes, alterarCaso, lerCaso, listarCasos } from './caso.mjs';

/**
 * Frentes da equipe. Fonte única: a tabela "Frentes da equipe" de referencias/roteamento.md (o teste `equipe`
 * compara frentes, agentes e entregas). `etapas` diz onde cada frente trabalha no funil.
 */
export const FRENTES = [
  { frente: 'Entrada', agentes: ['atendimento', 'triagem'], entregas: ['adv/contato.md', 'adv/triagem.md'], etapas: ['contato', 'triagem'] },
  { frente: 'Decisão', agentes: ['estrategista'], entregas: ['adv/viabilidade.md', 'adv/estrategia.md'], etapas: ['viabilidade', 'estrategia'] },
  { frente: 'Contrato', agentes: ['contratacao'], entregas: ['adv/contratacao.md', 'adv/contratos'], etapas: ['contratacao'] },
  { frente: 'Documentos', agentes: ['organizador-documental'], entregas: ['adv/classificacao-documentos.json', 'adv/documentos.json', 'adv/documentos.md'], etapas: ['documentos'] },
  { frente: 'Prova', agentes: ['analista-documental', 'especialista-tempo-especial-rural', 'especialista-incapacidade-bpc', 'especialista-salario-maternidade'], entregas: ['adv/vinculos.json', 'adv/analise-documental.md'], etapas: ['documentos'] },
  { frente: 'Números', agentes: ['calculista', 'financeiro'], entregas: ['adv/calculo.json', 'adv/planejamento.md', 'adv/atrasados.json', 'adv/financeiro.md'], etapas: ['calculo', 'pagamento'] },
  { frente: 'Peça', agentes: ['pesquisador-jurisprudencia', 'redator'], entregas: ['adv/pesquisa.md', 'adv/pecas'], etapas: ['pesquisa', 'redacao'] },
  { frente: 'Controle', agentes: ['revisor'], entregas: ['adv/revisao.md'], etapas: ['revisao'] },
  { frente: 'Cliente', agentes: ['relacionamento'], entregas: ['adv/comunicacao.md'], etapas: ['acompanhamento'] },
];

/** Método (atalho /adv:<método>) que a equipe usa em cada etapa; no cálculo, o do benefício quando houver. */
export const METODO_DA_ETAPA = {
  contato: 'primeiro-contato', triagem: 'triagem', viabilidade: 'caso-completo', contratacao: 'contratacao',
  documentos: 'analisar-documentos', calculo: 'planejamento', estrategia: 'caso-completo', pesquisa: 'peca', redacao: 'peca',
  revisao: 'revisar', protocolo: 'verificar', acompanhamento: 'acompanhar', pagamento: 'pagamento-e-encerramento', encerrado: 'pos-caso',
};
export const METODO_DO_BENEFICIO_NO_CALCULO = { bpc_loas: 'bpc', aposentadoria_rural: 'rural', salario_maternidade: 'maternidade' };

/** Métodos que se pedem à equipe (atalhos /adv:<método>); o painel web repete a lista em METODOS_EQUIPE (teste `equipe`). */
export const METODOS_DA_EQUIPE = ['caso-completo', 'primeiro-contato', 'triagem', 'contratacao', 'analisar-documentos', 'planejamento', 'bpc', 'rural',
  'maternidade', 'peca', 'revisar', 'verificar', 'acompanhar', 'pagamento-e-encerramento', 'pos-caso'];

/**
 * Especialistas que se chamam sozinhos (decisão do dono, 02/12/2026: quem pede escolhe a equipe, por um método, ou um
 * especialista por vez). São os agentes das frentes; o painel web repete a lista em AGENTES_EQUIPE (teste `equipe`).
 */
export const AGENTES_DA_EQUIPE = FRENTES.flatMap((f) => f.agentes);

export const metodoParaCaso = (caso) => (caso.etapa === 'calculo' && METODO_DO_BENEFICIO_NO_CALCULO[caso.beneficio_alvo]) || METODO_DA_ETAPA[caso.etapa] || 'caso-completo';

function entrega(pasta, rel) {
  const arq = join(pasta, rel);
  if (!existsSync(arq)) return { arquivo: rel, existe: false };
  const st = statSync(arq);
  const itens = st.isDirectory() ? readdirSync(arq).filter((f) => !f.startsWith('.')).length : null;
  return { arquivo: rel, existe: st.isDirectory() ? itens > 0 : true, alterado_em: st.mtime.toISOString(), ...(itens != null ? { itens } : {}) };
}

/** A equipe no caso: por frente, as entregas (existe, quando mudou), as chamadas registradas e onde o caso está. */
export function equipeDoCaso(pasta, caso) {
  const ia = caso.ia || [];
  const pos = ETAPAS.indexOf(caso.etapa);
  let revisao = null;
  const arqRev = join(pasta, 'adv/revisao.md');
  if (existsSync(arqRev)) {
    const t = readFileSync(arqRev, 'utf8');
    const porAgente = {};
    for (const c of lerCorrecoes(t)) porAgente[c.agente] = (porAgente[c.agente] || 0) + 1;
    revisao = { veredito: lerVeredito(t) || null, correcoes_por_agente: porAgente };
  }
  const frentes = FRENTES.map((f) => {
    const chamadas = ia.filter((x) => f.agentes.includes(x.agente));
    const ultima = chamadas.at(-1);
    const idx = f.etapas.map((e) => ETAPAS.indexOf(e));
    return {
      frente: f.frente, agentes: f.agentes, etapas: f.etapas,
      situacao: f.etapas.includes(caso.etapa) ? 'agora' : Math.max(...idx) < pos ? 'passou' : 'adiante',
      entregas: f.entregas.map((rel) => entrega(pasta, rel)),
      chamadas: chamadas.length,
      ultima: ultima ? { em: ultima.em, agente: ultima.agente, modelo: ultima.modelo } : null,
    };
  });
  return { etapa: caso.etapa, metodo: metodoParaCaso(caso), frentes, revisao, pedidos: (caso.pedidos || []).slice(-20).reverse() };
}

/**
 * Pedido à equipe deixado pelo painel web (item 101 B): fica no caso até rodar (colado no Claude Code ou, com o executor
 * do painel ligado, por [Rodar agora], que chama `claude -p`; painel-web/servidor/executor.mjs). A sessão fecha com
 * `adv caso pedido --feito` ao terminar.
 */
export function registrarPedido(pasta, { metodo, agente, pessoa, texto = '', por, origem = '' }) {
  if ([metodo, agente, pessoa].filter(Boolean).length > 1) throw new ErroAdv('Peça um método (a equipe), um especialista ou uma pessoa: só um');
  const nomePessoa = String(pessoa || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (pessoa !== undefined && pessoa !== '' && !nomePessoa) throw new ErroAdv('Informe para quem é o pedido (--pessoa)');
  if (nomePessoa) { /* pedido para uma pessoa da equipe: a IA não roda (executor recusa) */ }
  else if (agente) { if (!AGENTES_DA_EQUIPE.includes(agente)) throw new ErroAdv(`Especialista "${agente}" inválido`, { agentes: AGENTES_DA_EQUIPE }); }
  else if (!METODOS_DA_EQUIPE.includes(metodo)) throw new ErroAdv(`Método "${metodo || ''}" inválido`, { metodos: METODOS_DA_EQUIPE });
  if (origem && !ORIGENS_PEDIDO.includes(origem)) throw new ErroAdv(`Origem "${origem}" inválida`, { origens: ORIGENS_PEDIDO });
  const t = String(texto || '').replace(/\s+/g, ' ').trim();
  if (t.length > 400) throw new ErroAdv('O pedido passa de 400 caracteres');
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem pediu (--por)');
  return alterarCaso(pasta, (c) => {
    const abertos = (c.pedidos || []).filter((x) => x.estado === 'aberto');
    if (abertos.length >= 10) throw new ErroAdv('Já há 10 pedidos abertos neste caso: rode ou cancele algum antes');
    const x = { id: randomBytes(4).toString('hex'), em: new Date().toISOString(), por: String(por).trim().slice(0, 80), ...(nomePessoa ? { pessoa: nomePessoa } : agente ? { agente } : { metodo }), texto: t, estado: 'aberto', ...(origem ? { origem } : {}) };
    c.pedidos = [...(c.pedidos || []), x].slice(-100);
    return x;
  });
}
export const ESTADOS_PEDIDO = ['aberto', 'feito', 'cancelado'];
/** De onde veio o pedido, quando não foi uma pessoa pela tela: devolução no portão ou automação (Lote C). */
export const ORIGENS_PEDIDO = ['devolucao', 'automacao'];
export function fecharPedido(pasta, { id, estado, por }) {
  if (!['feito', 'cancelado'].includes(estado)) throw new ErroAdv('Use --feito ou --cancelar');
  return alterarCaso(pasta, (c) => {
    const x = (c.pedidos || []).find((p) => p.id === String(id));
    if (!x) throw new ErroAdv(`Pedido ${id} não encontrado neste caso`);
    if (x.estado !== 'aberto') throw new ErroAdv(`O pedido ${id} já está ${x.estado}`);
    Object.assign(x, { estado, fechado_em: new Date().toISOString(), fechado_por: String(por || '').trim().slice(0, 80) });
    return x;
  });
}
/** Pedidos abertos de todos os casos, o mais antigo primeiro (o que o painel web mostra). */
export function pedidosAbertos(escritorio) {
  const out = [];
  for (const pasta of listarCasos(escritorio)) {
    let c; try { c = lerCaso(pasta); } catch { continue; }
    for (const p of c.pedidos || []) if (p.estado === 'aberto') out.push({ caso: basename(pasta), apelido: c.apelido || basename(pasta), etapa: c.etapa, ...p, para_sessao: textoDoPedido(p, pasta) });
  }
  return out.sort((a, b) => a.em.localeCompare(b.em));
}
/**
 * Texto que vai para a sessão do Claude Code: o método (a equipe coordenada) ou o especialista (só ele, sem chamar os
 * outros), o caso e como fechar o pedido ao terminar.
 */
export const textoDoPedido = (p, pastaCaso) => {
  if (p.pessoa) return `Pedido do painel web (${p.por}) para ${p.pessoa} no caso ${pastaCaso}${p.texto ? `: ${p.texto}` : ''}. Ao terminar, feche o pedido: adv caso pedido --caso ${pastaCaso} --id ${p.id} --feito --por "<nome>".`;
  const quem = p.agente ? `só o especialista adv:${p.agente} (chame apenas esse agente, sem coordenar a equipe nem chamar outros)` : `método ${p.metodo}`;
  return `ADV, pedido do painel web (${p.por}, ${p.em.slice(0, 10).split('-').reverse().join('/')}): ${quem} no caso ${pastaCaso}${p.texto ? `: ${p.texto}` : ''}. Ao terminar, feche o pedido: adv caso pedido --caso ${pastaCaso} --id ${p.id} --feito --por "ADV".`;
};
