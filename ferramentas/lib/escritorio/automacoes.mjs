// AUTOMAÇÕES (Lote C de docs/plano-servidor-do-escritorio.md; decisão do dono, 03/12/2026; regras em
// referencias/automacoes.md, o teste `automacoes` compara). Regra de ouro: a IA anda até o próximo portão e para; a
// decisão da advogada no portão é o gatilho da etapa seguinte.
//
// `passoDasAutomacoes` olha o escritório e faz só o que não é IA: organiza a pasta de entrada (adv organizar), avança a
// etapa quando a entrega está pronta e o portão liberou, e deixa pedidos à equipe (origem "automacao"). Quem roda os
// pedidos é o executor do painel (painel-web/servidor/executor.mjs), um por vez, depois dos pedidos das pessoas. Nada
// aqui protocola, assina, decide portão nem manda mensagem. Liga e desliga em `adv automacoes config` (só a advogada,
// pelo painel); desligado por padrão.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { hojeLocal } from '../nucleo/datas.mjs';
import { ARQUIVOS_DA_ETAPA, ETAPAS, ETAPAS_OPCIONAIS, lerCaso, listarCasos, mudarEtapa, portaoPendente, lerVeredito } from './caso.mjs';
import { metodoParaCaso, registrarPedido } from './equipe.mjs';
import { etapaAssumida } from './portoes.mjs';
import { organizarCasos, PASTA_ENTRADA } from './organizar-casos.mjs';
import { faltaDoCliente } from './contratacao.mjs';

/** O que a automação faz, um interruptor para cada (todos ligados quando a automação é ligada). */
export const GATILHOS = [
  { id: 'organizar', nome: 'Pasta nova vira caso', ia: false, faz: 'a pasta de um cliente novo posta na entrada do escritório vira caso; arquivo solto vai para os documentos recebidos do caso' },
  { id: 'documentos', nome: 'Documento recebido', ia: true, faz: 'quando chega documento num caso, a equipe de IA classifica, lê e diz o que falta (organizador e analista documental)' },
  { id: 'etapas', nome: 'Etapa sem entrega', ia: true, faz: 'quando a etapa ainda não tem a entrega dela, a equipe de IA faz o trabalho da etapa (triagem, viabilidade, contratação, documentos, cálculo, estratégia, pesquisa, redação, revisão)' },
  { id: 'avancar', nome: 'Avançar etapa', ia: false, faz: 'leva o caso à etapa seguinte quando a entrega está pronta e o portão, se houver, foi liberado pela advogada' },
  { id: 'devolucoes', nome: 'Devolução no portão', ia: true, faz: 'roda o pedido que a advogada devolveu para a IA refazer' },
  { id: 'revisao', nome: 'Correção depois da revisão', ia: true, faz: 'revisão REPROVADA volta uma vez ao redator; reprovou de novo, fica para a advogada no portão 3; na etapa assumida, o revisor opina sem bloquear' },
];
export const IDS_GATILHOS = GATILHOS.map((g) => g.id);
/** Limites padrão (ajustáveis por `adv automacoes config`): gasto com IA por dia, no escritório e por caso. */
export const LIMITES_AUTOMACAO = { teto_dia_usd: 20, teto_caso_dia_usd: 8, assentar_min: 2, novos_por_passo: 2 };
/** Etapas em que a IA produz a entrega. As outras (protocolo, acompanhamento, pagamento) são de pessoas. */
export const ETAPAS_DA_IA = ['contato', 'triagem', 'viabilidade', 'contratacao', 'documentos', 'calculo', 'estrategia', 'pesquisa', 'redacao', 'revisao'];
/** O que a advogada escreve quando assume cada portão (o revisor opina sobre isso). Terminado em "/": a pasta. */
export const ARQUIVOS_DA_ASSUMIDA = { viabilidade: ['adv/viabilidade.md'], estrategia: ['adv/estrategia.md'], revisao: ['adv/pecas/'] };
/** Quantas vezes a revisão reprovada volta ao redator sozinha. */
export const CORRECOES_AUTOMATICAS = 1;
export const POR_AUTOMACAO = 'ADV (automação)';
export const ARQUIVO_ESTADO = join('.painel-web', 'automacoes.json');

const PASTA_RECEBIDOS = join('documentos', '00-recebidos');
const ignorar = (n) => n.startsWith('.') || n === 'Thumbs.db' || n === 'desktop.ini';

/** Configuração efetiva a partir do `automacoes` do adv config. */
export function configDasAutomacoes(bruta = {}) {
  const g = bruta.gatilhos || {};
  const num = (v, padrao) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : padrao);
  return {
    ligado: bruta.ligado === true,
    gatilhos: Object.fromEntries(IDS_GATILHOS.map((id) => [id, g[id] !== false])),
    teto_dia_usd: num(bruta.teto_dia_usd, LIMITES_AUTOMACAO.teto_dia_usd),
    teto_caso_dia_usd: num(bruta.teto_caso_dia_usd, LIMITES_AUTOMACAO.teto_caso_dia_usd),
    assentar_min: num(bruta.assentar_min, LIMITES_AUTOMACAO.assentar_min),
  };
}

/** Mudanças de configuração vindas da linha de comando (validadas). Devolve o novo `automacoes` do adv config. */
export function mudarConfig(atual = {}, { ligar, desligar, gatilhos = '', tetoDia, tetoCaso } = {}) {
  if (ligar && desligar) throw new ErroAdv('Use --ligar ou --desligar, não os dois');
  const novo = { ...atual, gatilhos: { ...(atual.gatilhos || {}) } };
  if (ligar) novo.ligado = true;
  if (desligar) novo.ligado = false;
  for (const par of String(gatilhos || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [id, v] = par.split('=').map((s) => s.trim());
    if (!IDS_GATILHOS.includes(id)) throw new ErroAdv(`Gatilho "${id}" desconhecido`, { gatilhos: IDS_GATILHOS });
    if (!['sim', 'nao'].includes(v)) throw new ErroAdv(`Use ${id}=sim ou ${id}=nao`);
    novo.gatilhos[id] = v === 'sim';
  }
  const valor = (v, nome) => { const n = Number(String(v).replace(',', '.')); if (!Number.isFinite(n) || n < 0 || n > 1000) throw new ErroAdv(`${nome}: um valor em dólares entre 0 e 1000`); return n; };
  if (tetoDia !== undefined) novo.teto_dia_usd = valor(tetoDia, 'Teto por dia');
  if (tetoCaso !== undefined) novo.teto_caso_dia_usd = valor(tetoCaso, 'Teto por caso');
  // Auditoria de 05/12/2026: o teto de um caso acima do teto do dia nunca seria alcançado (o do dia para antes).
  if ((tetoDia !== undefined || tetoCaso !== undefined) && novo.teto_caso_dia_usd > novo.teto_dia_usd) {
    throw new ErroAdv(`O teto por caso (US$ ${novo.teto_caso_dia_usd}) não pode passar do teto por dia (US$ ${novo.teto_dia_usd})`);
  }
  return novo;
}

export function lerEstado(escritorio) {
  const arq = join(resolve(escritorio), ARQUIVO_ESTADO);
  try { return JSON.parse(readFileSync(arq, 'utf8')); } catch { return { feitos: {}, correcoes: {} }; }
}
function gravarEstado(escritorio, estado) {
  const arq = join(resolve(escritorio), ARQUIVO_ESTADO);
  mkdirSync(dirname(arq), { recursive: true });
  const chaves = Object.keys(estado.feitos || {});
  if (chaves.length > 500) for (const k of chaves.slice(0, chaves.length - 500)) delete estado.feitos[k];
  writeFileSync(`${arq}.tmp`, JSON.stringify(estado, null, 2));
  renameSync(`${arq}.tmp`, arq);
}

/** Gasto com IA no dia (escritório e por caso), lido de .painel-web/execucoes/: só o automático, ou tudo (`todas`). */
export function gastoDoDia(escritorio, dia, { todas = false } = {}) {
  const pasta = join(resolve(escritorio), '.painel-web', 'execucoes');
  const r = { total: 0, por_caso: {} };
  let arquivos = [];
  try { arquivos = readdirSync(pasta).filter((f) => /^x-[0-9a-f]{12}\.json$/.test(f)); } catch { return r; }
  for (const f of arquivos) {
    let x; try { x = JSON.parse(readFileSync(join(pasta, f), 'utf8')); } catch { continue; }
    if (!(todas || x.automatico) || !x.criada_em || hojeLocal(Date.parse(x.criada_em)) !== dia) continue;
    const c = Number(x.custo_usd) || 0;
    r.total += c;
    if (x.caso) r.por_caso[x.caso] = (r.por_caso[x.caso] || 0) + c;
  }
  return r;
}

/** Arquivos de uma pasta (recursivo): caminho relativo, tamanho e data. Para a impressão digital e o "assentar". */
function listagem(pasta, rel = '') {
  const out = [];
  let itens = [];
  try { itens = readdirSync(join(pasta, rel), { withFileTypes: true }); } catch { return out; }
  for (const d of itens) {
    if (ignorar(d.name)) continue;
    const r = rel ? `${rel}/${d.name}` : d.name;
    if (d.isDirectory()) out.push(...listagem(pasta, r));
    else { try { const st = statSync(join(pasta, r)); out.push({ r, t: st.size, m: st.mtimeMs }); } catch { /* sumiu */ } }
  }
  return out.sort((a, b) => a.r.localeCompare(b.r));
}
/** Impressão do conteúdo dos arquivos (para a revisão: o que o redator mudou de fato). */
const conteudo = (pasta, lista) => { const h = createHash('sha256'); for (const x of lista) { h.update(x.r); try { h.update(readFileSync(join(pasta, x.r))); } catch { /* sumiu */ } } return h.digest('hex').slice(0, 16); };
const impressao = (...listas) => createHash('sha256').update(JSON.stringify(listas)).digest('hex').slice(0, 16);
const assentou = (lista, agora, min) => !lista.length || agora - Math.max(...lista.map((x) => x.m)) >= min * 60_000;
const temEntrega = (pasta, rel) => {
  const arq = join(pasta, rel);
  if (!existsSync(arq)) return false;
  try { return statSync(arq).isDirectory() ? readdirSync(arq).some((f) => !ignorar(f)) : true; } catch { return false; }
};
export const entregaPronta = (pasta, etapa) => (ARQUIVOS_DA_ETAPA[etapa] || []).every((rel) => temEntrega(pasta, rel));

/** A etapa seguinte do caso (pula as opcionais do benefício e as já puladas). */
export function etapaSeguinte(caso) {
  const opcionais = ETAPAS_OPCIONAIS[caso.beneficio_alvo] || [];
  for (const e of ETAPAS.slice(ETAPAS.indexOf(caso.etapa) + 1)) if (!opcionais.includes(e) && !(caso.etapas_puladas || []).includes(e)) return e;
  return null;
}

/** Por que a automação não avança este caso agora (null = pode avançar). */
export function motivoParaNaoAvancar(pasta, caso) {
  if (!ETAPAS_DA_IA.includes(caso.etapa)) return 'etapa de pessoa';
  if (!entregaPronta(pasta, caso.etapa)) return 'entrega da etapa ainda não existe';
  const pend = portaoPendente(pasta, caso, caso.etapa);
  if (pend) return pend;
  if (caso.etapa === 'contratacao' && !caso.contrato?.assinado_em) return 'contrato ainda não assinado pelo cliente';
  if (!etapaSeguinte(caso)) return 'última etapa';
  return null;
}

/**
 * Um passo das automações. Devolve { ligado, pausado, gasto, feito: [...], para_rodar: [{ caso, pedido }] }.
 * `seco`: só diz o que faria. `agora` em ms (relógio injetável no teste).
 */
export function passoDasAutomacoes(escritorio, { config: bruta = {}, seco = false, agora = Date.now(), hoje } = {}) {
  const esc = resolve(escritorio);
  if (!existsSync(join(esc, 'casos'))) throw new ErroAdv(`Não parece a pasta do escritório (sem casos/): ${esc}`);
  const cfg = configDasAutomacoes(bruta);
  const dia = hoje || hojeLocal(agora);
  const gasto = gastoDoDia(esc, dia);
  const r = { ligado: cfg.ligado, pausado: '', gasto: { dia, total_usd: Number(gasto.total.toFixed(2)), teto_dia_usd: cfg.teto_dia_usd }, feito: [], para_rodar: [], seco };
  if (!cfg.ligado) return r;
  const estado = lerEstado(esc);
  estado.feitos ||= {}; estado.correcoes ||= {};
  const g = cfg.gatilhos;

  // 1) Organizar (sem IA): só quando a entrada assentou.
  if (g.organizar) {
    const entrada = listagem(join(esc, PASTA_ENTRADA));
    if (assentou(entrada, agora, cfg.assentar_min)) {
      const plano = organizarCasos(esc, { seco: true, hoje: dia });
      if (plano.casos_criados.length || plano.movidos.length) {
        const o = seco ? plano : organizarCasos(esc, { seco: false, hoje: dia });
        r.feito.push({ tipo: 'organizar', casos_criados: o.casos_criados.length, movidos: o.movidos.length });
      }
    }
  }

  const tetoDia = gasto.total >= cfg.teto_dia_usd;
  if (tetoDia) r.pausado = `teto do dia atingido (US$ ${gasto.total.toFixed(2)} de ${cfg.teto_dia_usd})`;
  let novos = 0;

  for (const pasta of listarCasos(esc)) {
    let caso; try { caso = lerCaso(pasta); } catch { continue; }
    const id = basename(pasta);
    if (caso.arquivado || caso.etapa === 'encerrado') continue;
    const assumida = etapaAssumida(caso);

    // 2) Avançar a etapa (sem IA), quantas vezes der (ex.: pesquisa → redação quando o método já fez as duas).
    if (g.avancar && !assumida) {
      for (let i = 0; i < 3; i++) {
        if (motivoParaNaoAvancar(pasta, caso)) break;
        const para = etapaSeguinte(caso);
        if (!seco) {
          try { caso = mudarEtapa(pasta, para, 'entrega pronta (automação)', { por: POR_AUTOMACAO }); }
          catch (e) { r.feito.push({ tipo: 'nao_avancou', caso: id, para, motivo: e.message }); break; }
        }
        r.feito.push({ tipo: 'avancar', caso: id, para });
        if (seco) break;
        if (etapaAssumida(caso)) break;
      }
    }

    // Pedidos abertos que a automação roda: devoluções para a IA e os que ela mesma deixou.
    const abertos = (caso.pedidos || []).filter((p) => p.estado === 'aberto' && !p.pessoa);
    const automaticos = abertos.filter((p) => (p.origem === 'devolucao' && g.devolucoes) || p.origem === 'automacao');
    const tetoCaso = (gasto.por_caso[id] || 0) >= cfg.teto_caso_dia_usd;
    if (!tetoDia && !tetoCaso) for (const p of automaticos) r.para_rodar.push({ caso: id, pedido: p.id, origem: p.origem, ...(p.agente ? { agente: p.agente } : { metodo: p.metodo }) });
    else if (automaticos.length && !r.pausado) r.pausado = `teto do caso ${id} atingido`;
    const deixar = (chave, pedido, motivo) => {
      if (estado.feitos[chave]) return false;
      const x = seco ? { id: '(seco)' } : registrarPedido(pasta, { ...pedido, texto: motivo, por: POR_AUTOMACAO, origem: 'automacao' });
      if (!seco) estado.feitos[chave] = { em: new Date(agora).toISOString(), caso: id, pedido: x.id };
      r.feito.push({ tipo: 'pedido', caso: id, ...pedido, motivo });
      if (!seco) r.para_rodar.push({ caso: id, pedido: x.id, origem: 'automacao', ...pedido });
      novos++;
      return true;
    };

    // Etapa assumida (decisão do dono, 03/12/2026): o revisor opina sobre o que a advogada mudou, sem bloquear. Na
    // primeira vez que a automação vê o "assumido", anota o conteúdo de então; mudou depois, pede a opinião (uma vez por
    // conteúdo), em adv/opiniao-do-revisor.md (fora do arquivo do portão: não mexe na aprovação).
    if (assumida && g.revisao && !tetoDia && !tetoCaso && !abertos.some((p) => p.origem === 'automacao' || p.origem === 'devolucao')) {
      const alvo = ARQUIVOS_DA_ASSUMIDA[caso.etapa] || [];
      const lista = alvo.flatMap((rel) => (rel.endsWith('/') ? listagem(join(pasta, rel)).map((x) => ({ ...x, r: `${rel}${x.r}` })) : listagem(join(pasta, dirname(rel))).filter((x) => x.r === basename(rel)).map((x) => ({ ...x, r: rel }))));
      const hAtual = conteudo(pasta, lista);
      estado.assumidas ||= {};
      const base = estado.assumidas[id];
      if (!base || base.em !== caso.assumido.em) { if (!seco) estado.assumidas[id] = { em: caso.assumido.em, hash: hAtual }; }
      else if (lista.length && base.hash !== hAtual && novos < LIMITES_AUTOMACAO.novos_por_passo) {
        deixar(`opina:${id}:${hAtual}`, { agente: 'revisor' }, `A advogada assumiu a etapa ${caso.etapa} e mudou ${lista.map((x) => x.r).join(', ')}. Opine (fatos, cálculo, citações, prazos) em adv/opiniao-do-revisor.md, sem reprovar nem mudar outro arquivo: a decisão é dela.`.slice(0, 400));
      }
    }
    // Um pedido automático por caso de cada vez; e nada novo se a etapa está com a advogada ou o teto passou.
    if (abertos.some((p) => p.origem === 'automacao' || p.origem === 'devolucao') || assumida || tetoDia || tetoCaso || novos >= LIMITES_AUTOMACAO.novos_por_passo) continue;


    // 3) Documento recebido: analisar quando a pasta de recebidos assentou.
    const recebidos = listagem(join(pasta, PASTA_RECEBIDOS));
    if (g.documentos && recebidos.length && assentou(recebidos, agora, cfg.assentar_min)
      && deixar(`doc:${id}:${impressao(recebidos)}`, { metodo: 'analisar-documentos' }, `Chegaram ${recebidos.length} documento(s) em documentos/00-recebidos: classificar, ler e dizer o que falta.`)) continue;

    // 4) Revisão reprovada: volta uma vez ao redator.
    if (g.revisao && caso.etapa === 'revisao' && temEntrega(pasta, 'adv/revisao.md')) {
      const textoRev = readFileSync(join(pasta, 'adv/revisao.md'), 'utf8');
      const veredito = lerVeredito(textoRev);
      const pecas = listagem(join(pasta, 'adv', 'pecas'));
      // Pelo conteúdo, não pela data (data igual ou só em segundos enganaria): na primeira vez que a automação vê esta
      // revisão, anota as peças de então; peças diferentes depois disso = o redator mexeu, revisar de novo.
      const hRev = createHash('sha256').update(textoRev).digest('hex').slice(0, 16);
      const hPecas = conteudo(join(pasta, 'adv', 'pecas'), pecas);
      estado.revisoes ||= {};
      let visto = estado.revisoes[id];
      if (!visto || visto.rev !== hRev) { visto = { rev: hRev, pecas: hPecas }; if (!seco) estado.revisoes[id] = visto; }
      const revisouDepois = pecas.length && visto.pecas === hPecas;
      if (veredito === 'REPROVADO' && revisouDepois && (estado.correcoes[id] || 0) < CORRECOES_AUTOMATICAS) {
        if (deixar(`corr:${id}:${hRev}`, { agente: 'redator' }, 'A revisão reprovou: corrija a peça conforme as correções numeradas de adv/revisao.md.')) {
          if (!seco) estado.correcoes[id] = (estado.correcoes[id] || 0) + 1;
          continue;
        }
      }
      // Peça mudou depois da revisão (o redator corrigiu): revisar de novo.
      if (!revisouDepois && pecas.length && deixar(`rev:${id}:${hPecas}`, { metodo: 'revisar' }, 'A peça mudou depois da última revisão: revisar de novo.')) continue;
    }

    // 5) Fechamento pelo WhatsApp (Lote 4): aceitou a proposta e os dados do contrato estão completos, sem pacote ainda.
    // O especialista de contratação gera o pacote e para: aprovar é da advogada (portão do contrato).
    const aceita = caso.contrato?.proposta_aceita;
    if (g.etapas && aceita && !caso.contrato?.pacote_aprovado_em && ETAPAS.indexOf(caso.etapa) <= ETAPAS.indexOf('contratacao')
      && !listagem(join(pasta, 'adv', 'contratos')).some((x) => /^PACOTE-/.test(x.r)) && !faltaDoCliente(pasta).length
      && deixar(`pacote:${id}:${aceita.sha256 || aceita.aceita_em}`, { agente: 'contratacao' }, 'O cliente aceitou pelo WhatsApp a proposta guardada em contrato.proposta_aceita e mandou os dados: gere o pacote (adv peca contratacao), cuide das [lacuna] com os honorários aceitos e pare. Não aprove: é da advogada.')) continue;

    // 6) Etapa sem entrega: o método da etapa (uma vez por estado da pasta; se nada mudar, não repete).
    if (g.etapas && ETAPAS_DA_IA.includes(caso.etapa) && !entregaPronta(pasta, caso.etapa)) {
      const docs = listagem(join(pasta, 'documentos'));
      const adv = listagem(join(pasta, 'adv'));
      if (assentou(docs, agora, cfg.assentar_min)) {
        const metodo = metodoParaCaso(caso);
        deixar(`etapa:${id}:${caso.etapa}:${impressao(docs, adv)}`, { metodo }, `Etapa ${caso.etapa} sem a entrega (${(ARQUIVOS_DA_ETAPA[caso.etapa] || []).join(', ')}): fazer até o próximo portão e parar.`);
      }
    }
  }
  if (!seco) {
    estado.ultimo_passo = new Date(agora).toISOString();
    // A pausa do dia fica guardada para o sino da advogada (painel: "Automação pausada"); sem pausa, sai.
    if (r.pausado) estado.pausado = { dia, motivo: r.pausado };
    else delete estado.pausado;
    gravarEstado(esc, estado);
  }
  return r;
}
