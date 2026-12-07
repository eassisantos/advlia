// Caso: verificar, listar, painel, casos parecidos, arquivar e excluir (modularização, 0.145.0): era parte de lib/escritorio/caso.mjs, que reexporta tudo daqui.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { paraDia } from '../nucleo/datas.mjs';
import { ARQUIVO_HISTORICO } from './historico.mjs';
import { casoParaLixeira } from './lixeira.mjs';
import { lerNumeroCnj } from '../nucleo/cnj.mjs';
import { CARIMBO } from '../nucleo/versao.mjs';
import { dataBr, ETAPAS, BENEFICIOS, ARQUIVOS_DA_ETAPA, ETAPAS_OPCIONAIS, MODELO, lerJson, RESULTADOS_GRAVADOS, ehNotaDePeca, hoje, lerCaso, bloqueioDePortao, alterarCaso, anotar } from './caso.mjs';
import { conferirPesquisa, conferirPeca, lerCorrecoes, lerVeredito } from './caso-revisao.mjs';

/**
 * O que falta para o caso chegar à etapa `para` sem erro na verificação: os arquivos das etapas que ficam para trás.
 * Só lê; é o que o painel usa para avisar antes de avançar. Respeita etapas opcionais e puladas com motivo.
 */
export function exigenciasParaEtapa(pasta, para) {
  if (!ETAPAS.includes(para)) throw new ErroAdv(`Etapa "${para}" desconhecida`, { etapas: ETAPAS });
  const caso = lerCaso(pasta);
  const opcionais = ETAPAS_OPCIONAIS[caso.beneficio_alvo] || [];
  const idx = ETAPAS.indexOf(para);
  const faltam = [];
  for (const [etapa, arquivos] of Object.entries(ARQUIVOS_DA_ETAPA)) {
    if (ETAPAS.indexOf(etapa) >= idx || opcionais.includes(etapa) || (caso.etapas_puladas || []).includes(etapa)) continue;
    for (const a of arquivos) if (!existsSync(join(pasta, a))) faltam.push({ etapa, arquivo: a });
  }
  const puladas = ETAPAS.slice(ETAPAS.indexOf(caso.etapa) + 1, idx).filter((e) => !opcionais.includes(e) && !(caso.etapas_puladas || []).includes(e) && e !== 'encerrado');
  const b = bloqueioDePortao(pasta, caso, para);
  return { de: caso.etapa, para, faltam, puladas, bloqueio: b ? b.mensagem : null, portao: b ? b.portao : null };
}

/**
 * Confere o caso: arquivos das etapas já passadas, JSON válidos, citações conferidas, veredito, prazos.
 * Devolve { erros[], avisos[], resumo }.
 */
export function verificarCaso(pasta, { data = hoje() } = {}) {
  const caso = lerCaso(pasta);
  const erros = [];
  const avisos = [];
  if (!ETAPAS.includes(caso.etapa)) erros.push(`etapa "${caso.etapa}" inválida`);
  if (!BENEFICIOS.includes(caso.beneficio_alvo)) erros.push(`beneficio_alvo "${caso.beneficio_alvo}" inválido`);
  const idx = ETAPAS.indexOf(caso.etapa);
  const opcionais = ETAPAS_OPCIONAIS[caso.beneficio_alvo] || [];
  for (const [etapa, arquivos] of Object.entries(ARQUIVOS_DA_ETAPA)) {
    if (ETAPAS.indexOf(etapa) >= idx || opcionais.includes(etapa) || (caso.etapas_puladas || []).includes(etapa)) continue;
    for (const a of arquivos) {
      const caminho = join(pasta, a);
      if (!existsSync(caminho)) erros.push(`etapa ${etapa} concluída sem ${a}`);
      else if (statSync(caminho).isDirectory() && !readdirSync(caminho).some((f) => f.endsWith('.md') && !ehNotaDePeca(f))) erros.push(`etapa ${etapa}: ${a}/ sem peça .md`);
    }
  }
  for (const j of ['adv/vinculos.json', 'adv/calculo.json']) {
    if (existsSync(join(pasta, j))) {
      try { lerJson(join(pasta, j)); } catch (e) { erros.push(e.message); }
    }
  }
  for (const nome of RESULTADOS_GRAVADOS) {
    const arq = join(pasta, 'adv', `${nome}.json`);
    if (!existsSync(arq)) continue;
    let r;
    try { r = lerJson(arq); } catch (e) { if (nome !== 'calculo') erros.push(e.message); continue; }
    if (r.gerado_por !== CARIMBO) avisos.push(`adv/${nome}.json gravado por ${r.gerado_por || 'versão sem carimbo'} (atual: ${CARIMBO}): refaça com --gravar antes de usar na peça`);
  }
  let citacoes = [];
  const arqPesquisa = join(pasta, 'adv/pesquisa.md');
  if (existsSync(arqPesquisa)) {
    const r = conferirPesquisa(readFileSync(arqPesquisa, 'utf8'));
    citacoes = r.citacoes;
    erros.push(...r.problemas);
  }
  const pastaPecas = join(pasta, 'adv/pecas');
  if (existsSync(pastaPecas)) {
    for (const f of readdirSync(pastaPecas).filter((x) => x.endsWith('.md') && !ehNotaDePeca(x))) {
      erros.push(...conferirPeca(readFileSync(join(pastaPecas, f), 'utf8'), citacoes, `pecas/${f}`));
    }
  }
  let veredito = null;
  const arqRev = join(pasta, 'adv/revisao.md');
  if (existsSync(arqRev)) {
    const textoRev = readFileSync(arqRev, 'utf8');
    veredito = lerVeredito(textoRev);
    if (!veredito) erros.push('revisao.md sem "VEREDITO: APROVADO|REPROVADO" na última linha');
    if (veredito === 'REPROVADO') {
      const sem = lerCorrecoes(textoRev).filter((c) => !c.ok).map((c) => c.n);
      if (sem.length) avisos.push(`revisao.md: correção ${sem.join(', ')} sem "[agente · critério]" válido (referência revisao): conta como nao_informado no retrabalho`);
    }
  }
  if (idx >= ETAPAS.indexOf('protocolo') && veredito !== 'APROVADO') erros.push('caso em protocolo sem revisão APROVADA');
  for (const p of caso.processos || []) {
    if (p.tipo === 'judicial' && p.numero) {
      try { lerNumeroCnj(p.numero); } catch (e) { erros.push(e.message); }
    }
  }
  if (caso.etapa === 'encerrado' && !caso.desfecho) avisos.push('caso encerrado sem desfecho: registre com "adv caso desfecho" (mede a efetividade)');
  const prazos = (caso.prazos || []).filter((p) => !p.cumprido);
  for (const p of prazos) {
    const dias = paraDia(p.vencimento) - paraDia(data);
    if (dias < 0) erros.push(`prazo VENCIDO em ${dataBr(p.vencimento)}: ${p.descricao}`);
    else if (p.interno && paraDia(p.interno) < paraDia(data)) avisos.push(`prazo interno passou (${dataBr(p.interno)}); fatal em ${dataBr(p.vencimento)}: ${p.descricao}`);
    else if (dias <= 5) avisos.push(`prazo em ${dias} dia(s) (${dataBr(p.vencimento)}): ${p.descricao}`);
    if (!p.conferido_por) avisos.push(`prazo sem dupla conferência: ${p.descricao} (${dataBr(p.vencimento)})`);
  }
  for (const e of caso.agenda || []) {
    const dias = paraDia(e.data) - paraDia(data);
    if (e.realizado) continue;
    if (dias < 0) { avisos.push(`${e.tipo} de ${dataBr(e.data)} passou sem registro de realizado (adv agenda feito)`); continue; }
    if (dias <= 1 && !e.avisado_1d) avisos.push(`${e.tipo} em ${dataBr(e.data)}: cliente ainda não avisado (1 dia)`);
    else if (dias <= 7 && !e.avisado_7d) avisos.push(`${e.tipo} em ${dataBr(e.data)}: cliente ainda não avisado (7 dias)`);
  }
  if (idx >= ETAPAS.indexOf('documentos') && caso.fase !== 'planejamento') {
    if (!caso.contrato?.assinado_em && !(caso.etapas_puladas || []).includes('contratacao')) erros.push('caso em andamento sem contrato assinado (contrato.assinado_em)');
  }
  if (idx >= ETAPAS.indexOf('documentos') && /saude|incapacidade|bpc/.test(caso.beneficio_alvo) && !caso.cliente?.consentimento_lgpd) {
    avisos.push('dado de saúde sem consentimento LGPD registrado (cliente.consentimento_lgpd)');
  }
  const decisao = caso.decisao_viabilidade?.decisao;
  if (idx > ETAPAS.indexOf('viabilidade') && idx < ETAPAS.indexOf('encerrado') && !(caso.etapas_puladas || []).includes('viabilidade') && !['aceitar', 'planejar'].includes(decisao)) {
    erros.push('caso seguiu depois da viabilidade sem decisão do advogado (adv caso decidir)');
  }
  if (decisao === 'recusar' && caso.etapa !== 'encerrado') erros.push('caso recusado na viabilidade, mas não encerrado');
  if (caso.etapa === 'viabilidade' && existsSync(join(pasta, 'adv/viabilidade.md')) && !decisao) avisos.push('viabilidade pronta, aguardando decisão do advogado');
  if ((caso.documentos_pendentes || []).length) avisos.push(`documentos pendentes: ${caso.documentos_pendentes.join('; ')}`);
  if (caso.proxima_acao?.data && paraDia(caso.proxima_acao.data) < paraDia(data) && caso.etapa !== 'encerrado') {
    avisos.push(`próxima ação atrasada desde ${dataBr(caso.proxima_acao.data)}: ${caso.proxima_acao.descricao}`);
  }
  return {
    erros: [...new Set(erros)],
    avisos,
    resumo: { id: caso.id, etapa: caso.etapa, beneficio: caso.beneficio_alvo, veredito, prazos_abertos: prazos.length },
  };
}

/** Pastas de caso dentro de `<escritorio>/casos/`. */
export function listarCasos(escritorio) {
  const raiz = join(escritorio, 'casos');
  if (!existsSync(raiz)) return [];
  return readdirSync(raiz)
    .map((n) => join(raiz, n))
    .filter((p) => statSync(p).isDirectory() && existsSync(join(p, 'caso.json')));
}

/** Painel do escritório: casos por etapa, prazos dos próximos dias e pendências. */
export function montarPainel(escritorio, { data = hoje(), janelaDias = 15 } = {}) {
  const todos = listarCasos(escritorio).map((p) => ({ pasta: p, caso: lerCaso(p) }));
  // Arquivados saem do funil, dos prazos e da agenda; ficam numa lista à parte (adv caso arquivar).
  const arquivados = todos.filter(({ caso }) => caso.arquivado).map(({ caso }) => ({ id: caso.id, apelido: caso.apelido, beneficio: caso.beneficio_alvo, etapa: caso.etapa, em: caso.arquivado.em, por: caso.arquivado.por || '', motivo: caso.arquivado.motivo || '' }));
  const casos = todos.filter(({ caso }) => !caso.arquivado).map(({ pasta: p, caso }) => ({ pasta: p, caso, verificacao: verificarCaso(p, { data }) }));
  const prazos = casos
    .flatMap(({ caso }) => (caso.prazos || []).filter((x) => !x.cumprido).map((x) => ({ ...x, caso: caso.id })))
    .map((x) => ({ ...x, faltam: paraDia(x.vencimento) - paraDia(data) }))
    .filter((x) => x.faltam <= janelaDias)
    .sort((a, b) => a.faltam - b.faltam);
  const agenda = casos
    .flatMap(({ caso }) => (caso.agenda || []).map((e) => ({ ...e, caso: caso.id })))
    .map((e) => ({ ...e, faltam: paraDia(e.data) - paraDia(data) }))
    .filter((e) => !e.realizado && e.faltam >= 0 && e.faltam <= janelaDias)
    .sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`));
  const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e, casos.filter((c) => c.caso.etapa === e).map((c) => c.caso.id)]));
  return { data, total: casos.length, porEtapa, prazos, agenda, arquivados, casos: casos.map(({ caso, verificacao }) => ({ id: caso.id, apelido: caso.apelido, beneficio: caso.beneficio_alvo, fase: caso.fase, etapa: caso.etapa, responsavel: caso.responsavel || '', decisao: caso.decisao_viabilidade?.decisao || null, proxima_acao: caso.proxima_acao || null, erros: verificacao.erros, avisos: verificacao.avisos, atualizado_em: caso.atualizado_em })) };
}

const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const fimDoTelefone = (t) => String(t || '').replace(/\D/g, '').slice(-8);

/**
 * Casos que parecem ser da mesma pessoa (mesmo nome sem acento, ou os mesmos 8 últimos dígitos do telefone). O `adv caso
 * novo` recusa criar quando há algum, a menos que venha `--mesmo-assim` (decisão do dono, 03/12/2026).
 */
export function casosParecidos(escritorio, { nome = '', telefone = '' } = {}) {
  const n = semAcento(nome);
  const t = fimDoTelefone(telefone);
  const r = [];
  for (const p of listarCasos(escritorio)) {
    let c;
    try { c = lerCaso(p); } catch { continue; }
    const motivos = [];
    if (n && semAcento(c.cliente?.nome) === n) motivos.push('mesmo nome');
    if (t.length === 8 && fimDoTelefone(c.cliente?.telefone) === t) motivos.push('mesmo telefone');
    if (motivos.length) r.push({ id: c.id, apelido: c.apelido, etapa: c.etapa, arquivado: Boolean(c.arquivado), motivo: motivos.join(' e ') });
  }
  return r;
}

/**
 * Arquivar (reversível): o caso sai do funil e da lista do painel e fica em "Arquivados". Recusa com prazo aberto ou
 * compromisso por vir: cumpra ou tire antes. Desarquivar volta à mesma etapa. Fica uma anotação de cada vez.
 */
export function arquivarCaso(pasta, { por = '', motivo = '', desfazer = false, data = hoje() } = {}) {
  if (!String(por).trim()) throw new ErroAdv('Informe --por "<nome>"');
  const caso = lerCaso(pasta);
  if (desfazer) {
    if (!caso.arquivado) throw new ErroAdv('O caso não está arquivado');
    alterarCaso(pasta, (c) => { delete c.arquivado; });
    anotar(pasta, { texto: 'Caso desarquivado.', por: String(por).trim() });
    return { arquivado: false };
  }
  if (caso.arquivado) throw new ErroAdv(`O caso já está arquivado desde ${caso.arquivado.em}`);
  const prazos = (caso.prazos || []).filter((p) => !p.cumprido);
  const agenda = (caso.agenda || []).filter((e) => !e.realizado && e.data >= data);
  if (prazos.length || agenda.length) {
    throw new ErroAdv(`Não arquivo com ${[prazos.length ? `${prazos.length} prazo(s) aberto(s)` : '', agenda.length ? `${agenda.length} compromisso(s) por vir` : ''].filter(Boolean).join(' e ')}: cumpra ou tire antes`, { prazos: prazos.map((p) => p.descricao), agenda: agenda.map((e) => `${e.tipo} ${e.data}`) });
  }
  const m = String(motivo || '').trim().slice(0, 200);
  alterarCaso(pasta, (c) => { c.arquivado = { em: data, por: String(por).trim(), ...(m ? { motivo: m } : {}) }; });
  anotar(pasta, { texto: `Caso arquivado${m ? `: ${m}` : '.'}`, por: String(por).trim() });
  return { arquivado: true, em: data };
}

/** Arquivos de uma pasta, relativos a ela (para comparar com o modelo). */
const arquivosDe = (raiz, sub = '') => readdirSync(join(raiz, sub), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? arquivosDe(raiz, join(sub, f.name)) : [join(sub, f.name)]));

/**
 * Excluir um caso criado por engano (decisão do dono, 03/12/2026): só se foi criado há no máximo 1 dia e está como
 * nasceu (sem histórico, anotação, aprovação, prazo, compromisso, processo, pedido, alteração de campo além do nome e do
 * telefone, e sem arquivo além dos do modelo). Qualquer outro caso se arquiva. `outros` = motivos que só o chamador
 * sabe (ex.: contato do WhatsApp ligado). Sem `confirmar` (o apelido digitado), só diz se pode. O registro da exclusão
 * não leva o id (o id tem o nome da pessoa): só quando e quem.
 */
export function excluirCaso(pasta, { confirmar = '', por = '', motivo = '', outros = [] } = {}) {
  // Lote B (decisão do dono, 03/12/2026): qualquer caso se exclui, e vai para a lixeira (restaura depois). O que antes
  // impedia agora só avisa, para a advogada decidir sabendo o que vai junto.
  const caso = lerCaso(pasta);
  const avisos = [...outros];
  for (const [k, um, varios] of [['prazos', 'prazo aberto', 'prazos abertos'], ['agenda', 'compromisso', 'compromissos'], ['processos', 'processo', 'processos'], ['aprovacoes', 'aprovação', 'aprovações']]) {
    const n = (caso[k] || []).filter((x) => !(k === 'prazos' && x.cumprido)).length;
    if (n) avisos.push(`tem ${n} ${n > 1 ? varios : um}`);
  }
  if (caso.arquivado) avisos.push('está arquivado');
  const doModelo = new Set(arquivosDe(MODELO));
  const extras = arquivosDe(pasta).filter((f) => f !== 'caso.json' && f !== ARQUIVO_HISTORICO && !doModelo.has(f));
  if (extras.length) avisos.push(`tem ${extras.length} arquivo(s) além do modelo (vão juntos para a lixeira)`);
  const r = { id: caso.id, apelido: caso.apelido, pode: true, avisos, impede: [] };
  if (!confirmar) return { ...r, excluido: false };
  if (String(confirmar).trim() !== String(caso.apelido).trim()) throw new ErroAdv('Para excluir, digite o apelido do caso exatamente como está');
  if (!String(por).trim()) throw new ErroAdv('Informe --por "<nome>"');
  const l = casoParaLixeira(pasta, { por, motivo });
  return { ...r, excluido: true, lixeira: l.id };
}
