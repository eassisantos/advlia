// Do JSON do adv para o que a tela usa (o mesmo formato dos dados do protótipo). Só os campos que a tela mostra:
// nada de CPF, nascimento, número de telefone ou nome completo da ficha do cliente nas listas. Na ficha do caso, a
// advogada vê os campos pessoais (Lote B, 03/12/2026); para a equipe, só "preenchido" ou os 2 últimos dígitos.
import { chaveDoItem } from '../../ferramentas/lib/escritorio/edicao.mjs';
import { mascararDadosSensiveis } from '../../ferramentas/lib/nucleo/mascara.mjs';
import { GRUPOS_EDITAVEIS } from './acoes.mjs';
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const NOMES = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'publico', 'nomes.json'), 'utf8'));
delete NOMES._fonte;

const dias = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
const dataLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hora = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const curta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "09:12" hoje, "ontem", "sex" na semana, "26/11" antes. */
export function quandoCurto(iso, hoje) {
  if (!iso) return '';
  const d = dataLocal(iso);
  const n = dias(d, hoje);
  if (n <= 0) return hora(iso);
  if (n === 1) return 'ontem';
  if (n < 7) return SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()];
  return curta(d);
}
/** "hoje", "ontem", "há 3 dias". */
function desde(data, hoje) {
  if (!data) return '';
  const n = dias(data.slice(0, 10), hoje);
  return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`;
}

/** Contato do WhatsApp → linha da caixa de entrada. */
function contatoDaTela(e, fila, hoje, mascarar = true) {
  // Máscara de dados sensíveis (LGPD): só texto que sai para a tela; o registro no disco não muda.
  const M = mascarar ? mascararDadosSensiveis : (x) => x;
  const naFila = fila.filter((f) => f.contato === e.id && !f.resolvido);
  const espera = naFila.find((f) => f.motivo !== 'assumido');
  const f = espera || naFila[0];
  const ultimaEm = [e.ultima_entrada, e.ultima_saida].filter(Boolean).sort().at(-1) || '';
  return {
    id: e.id,
    nome: e.ficha?.nome || e.nome_perfil || 'Contato sem nome',
    fase: e.fase,
    estado: e.pessoa_no_controle ? 'equipe' : espera ? 'pessoa' : 'ia',
    motivo: e.pessoa_no_controle ? 'assumido' : f?.motivo || null,
    urgente: Boolean(espera?.urgente),
    caso: e.caso ? basename(e.caso) : null,
    // Item 225: outros casos da mesma pessoa (pelo telefone do cadastro); só os ids.
    casos: [...new Set([...(e.caso ? [basename(e.caso)] : []), ...(e.casos_do_telefone || [])])],
    ultima: quandoCurto(ultimaEm, hoje),
    ultima_em: ultimaEm,
    previa: M(f?.resumo || ''),
    com: e.pessoa_no_controle ? (e.controle?.por || /assumido por (.+)$/.exec(naFila.find((x) => x.motivo === 'assumido')?.resumo || '')?.[1] || 'a equipe') : '',
    // Dono da conversa (05/12/2026): só ele assume, devolve, resolve e envia; a advogada pode tomar. Sem dono: conversa antiga.
    com_dono: Boolean(e.pessoa_no_controle && e.controle?.por), com_desde: e.pessoa_no_controle ? e.controle?.em || '' : '',
    nao_lidas: 0,
    // Lida/não lida (item 153) é do navegador de cada pessoa; o painel recebe só quando a pessoa e o escritório escreveram.
    ultima_entrada: e.ultima_entrada || '', ultima_saida: e.ultima_saida || '',
    // Notas internas da conversa (item 160): nunca vão ao cliente; @ são nomes da equipe.
    notas: (e.notas || []).slice(-50).map((n) => ({ id: n.id, em: n.em, por: n.por || '', texto: M(String(n.texto || '').slice(0, 1000)), mencoes: n.mencoes || [] })),
    // Soneca (item 155): some da lista até a data ou até a pessoa escrever depois de posta.
    soneca: e.soneca?.ate && Date.parse(e.soneca.ate) > Date.now() && !(e.ultima_entrada && e.ultima_entrada > e.soneca.em) ? { ate: e.soneca.ate, por: e.soneca.por || '' } : null,
    sugestao: M(e.sugestao?.texto || ''),
    // Envio pela equipe: até quando a janela de 24 h vale e o que está na fila do serviço (sem o número do cliente).
    janela_ate: e.ultima_entrada ? new Date(Date.parse(e.ultima_entrada) + 24 * 3_600_000).toISOString() : '',
    parou: Boolean(e.parou),
    // Item 249: canal em que a pessoa escreveu por último (a resposta sai por ele; regra dos canais).
    canal: e.canal || '',
    // Item 246: marcas de útil/não útil nas respostas da assistente (só o id da mensagem; sem texto).
    utilidade: (e.utilidade || []).slice(-300).map((u) => ({ mensagem: u.mensagem, nota: u.nota, por: u.por || '' })),
    envios: (e.envios_pendentes || []).filter((x) => !x.enviado_em).map((x) => ({ id: x.id, tipo: x.tipo, texto: ['resposta', 'avaliacao'].includes(x.tipo) ? M(x.texto) : '', por: x.aprovado_por || '', em: x.aprovado_em || '', liberar_em: x.liberar_em || '', agendada: Boolean(x.agendada) })),
    // Item 173: quando saíram as agendadas (só a data), para o desempenho de 7, 30 e 90 dias.
    agendadas_enviadas: (e.envios_pendentes || []).filter((x) => x.agendada && x.enviado_em).map((x) => x.enviado_em).slice(-200),
    // Avaliação ao encerrar (item 96): as notas que a pessoa deu e se há uma pedida sem resposta.
    avaliacoes: (e.avaliacoes || []).map((a) => ({ nota: a.nota, comentario: a.comentario || '', em: a.em, por: a.pedida_por || '' })),
    // Gaveta do atendimento (item 136) e motivos (137): quando começou e as resoluções (quem, motivo).
    criado_em: e.criado_em || '',
    resolucoes: (e.resolucoes || []).slice(-10).map((r) => ({ em: r.em, por: r.por || '', motivo: r.motivo || null })),
    avaliacao_pendente: Boolean(e.avaliacao_pendente),
  };
}

/** Item que espera a advogada → item da tela Aprovações (comando é o que a fase 2 roda, com o hash mostrado). */
function aprovacaoDaTela(a, hoje) {
  const base = {
    id: a.id, tipo: a.tipo, caso: a.caso, quem: a.apelido, desde: desde(a.desde, hoje),
    arquivos: a.arquivos.map((f) => ({ nome: f.nome, texto: f.texto, sha256: f.sha256, cortado: Boolean(f.cortado) })), pacote: a.pacote,
    ...(a.assumido ? { assumido: { por: a.assumido.por || '', em: a.assumido.em || '' } } : {}),
  };
  const avisos = [];
  if (a.sem_arquivo) avisos.push(`O arquivo da etapa (adv/${a.etapa}.md) ainda não existe: não há o que aprovar.`);
  if (a.anterior && !a.assumido) avisos.push(`${a.anterior.decisao === 'devolver' ? 'Devolvido' : 'Decidido'} em ${a.anterior.data.split('-').reverse().join('/')} por ${a.anterior.por}${a.anterior.motivo ? ` (${a.anterior.motivo})` : ''}; o arquivo mudou desde então.`);
  const lacuna = avisos.join(' ') || undefined;
  const caso = `casos/${a.caso}`;
  if (a.tipo === 'contrato') return { ...base, titulo: 'Pacote de contratação', acao: 'aprovar', lacuna, comando: `adv peca contratacao --caso ${caso} --aprovar --data ${a.pacote_de} --hash ${a.pacote}` };
  const titulo = NOMES.ETAPAS[a.etapa] || a.etapa;
  if (a.portao === 1) return { ...base, portao: 1, titulo, acao: 'decidir', lacuna, comando: `adv caso decidir --caso ${caso} --decisao <aceitar|recusar|planejar|devolver|assumir>${a.pacote ? ` --hash ${a.pacote}` : ''}` };
  const acao = a.portao === 3 ? 'assinar' : 'aprovar';
  return { ...base, portao: a.portao, titulo, acao, lacuna, comando: `adv caso aprovar --caso ${caso} --portao ${a.portao} --decisao ${acao} --hash ${a.pacote}` };
}

/** Saída do `adv painel --web --json` → dados da tela. */
export function modeloDoPainel(d, { usuario, usuarios = [], mascarar = true } = {}) {
  const hoje = d.dia?.data || d.painel?.data;
  const web = d.web || { casos: {}, aprovacoes: [] };
  const metas = d.producao?.regras?.metas || {};
  const urgentes = new Set((d.dia?.urgentes || []).map((p) => `${p.caso}|${p.descricao}|${p.vencimento}`));
  const contatos = (d.contatos || []).map((e) => contatoDaTela(e, d.fila || [], hoje, mascarar)).sort((a, b) => b.ultima_em.localeCompare(a.ultima_em));
  const aprovacoes = web.aprovacoes.map((a) => aprovacaoDaTela(a, hoje));
  const casos = (d.painel?.casos || []).map((c) => {
    const x = web.casos[c.id] || {};
    const prazo = (d.painel.prazos || []).filter((p) => p.caso === c.id && !p.cumprido).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
    const ag = (d.painel.agenda || []).filter((e) => e.caso === c.id)[0];
    const pa = c.proxima_acao || {};
    return {
      id: c.id, apelido: c.apelido || c.id, beneficio: c.beneficio, fase: c.fase, etapa: c.etapa, responsavel: c.responsavel || '',
      proxima_acao: { descricao: pa.descricao || '', data: pa.data || '', responsavel: pa.responsavel || '', ...(pa.tipo ? { tipo: pa.tipo } : {}) },
      parado_dias: x.dias_na_etapa ?? 0, meta: metas[c.etapa] ?? null,
      prazo: prazo ? { descricao: prazo.descricao, data: prazo.vencimento, dias: prazo.faltam, nivel: urgentes.has(`${c.id}|${prazo.descricao}|${prazo.vencimento}`) || prazo.faltam < 0 ? 'urgente' : null, conferido: Boolean(prazo.conferido_por) } : null,
      agenda: ag ? { tipo: NOMES.COMPROMISSOS[ag.tipo] || ag.tipo, data: ag.data } : null,
      aprovacao: aprovacoes.find((a) => a.caso === c.id)?.id || null,
      assinatura: x.assinado_em ? 'assinado' : null,
      assumido: x.assumido || null,
      espera_arquivo: x.espera_arquivo || null,
      documentos_pendentes: x.documentos_pendentes || [],
      documento_novo: Number(x.documento_novo) || 0,
      contato: contatos.find((k) => k.caso === c.id)?.id || null,
      erros: c.erros || [], avisos: c.avisos || [],
      passou: x.passou || null, puladas: x.puladas || [],
      criado_em: x.criado_em || '', encerrado_em: x.encerrado_em || '', desfecho: x.desfecho || null, contrato: x.contrato || null, honorarios: x.honorarios || null, etapa_antes_encerrar: x.etapa_antes_encerrar || '',
    };
  });
  const equipe = [...new Set(casos.flatMap((c) => [c.responsavel, c.proxima_acao.responsavel]).filter(Boolean))].sort();
  const apelido = (id) => casos.find((c) => c.id === id)?.apelido || id;
  // Agenda de 14 dias (adv painel): compromissos com os avisos ao cliente e o "a confirmar" da vigia.
  const agenda = (d.painel?.agenda || []).map((e) => ({
    caso: e.caso, apelido: apelido(e.caso), tipo: NOMES.COMPROMISSOS[e.tipo] || e.tipo, tipo_id: e.tipo, data: e.data, hora: e.hora || '', local: e.local || '',
    descricao: e.descricao || '', a_confirmar: Boolean(e.a_confirmar), origem: e.origem || '', avisado_7d: Boolean(e.avisado_7d), avisado_1d: Boolean(e.avisado_1d), faltam: e.faltam,
  }));
  // Prazos abertos na janela (vencidos inclusive); urgente é o que o adv dia chama de urgente, ou vencido.
  const prazos = (d.painel?.prazos || []).filter((p) => !p.cumprido).map((p) => ({
    caso: p.caso, apelido: apelido(p.caso), descricao: p.descricao, vencimento: p.vencimento, interno: p.interno || '', origem: p.origem || '',
    conferido: Boolean(p.conferido_por), conferido_por: p.conferido_por || '', faltam: p.faltam,
    nivel: urgentes.has(`${p.caso}|${p.descricao}|${p.vencimento}`) || p.faltam < 0 ? 'urgente' : null,
  }));
  const registro = (web.registro || []).map((r) => ({ ...r, titulo: r.tipo === 'contrato' ? 'Pacote de contratação' : `Portão ${r.portao}: ${NOMES.ETAPAS[r.etapa] || r.etapa}` }));
  const dia = d.dia ? {
    saudacao: d.dia.saudacao || '', extenso: d.dia.extenso || '', advogado: d.dia.advogado || '', dia_util: d.dia.dia_util !== false, motivo_nao_util: d.dia.motivo_nao_util || '',
    intimacoes_lidas: d.dia.intimacoes != null,
    // Avisos da vigia (intimações, movimentos, direitos; últimas 24 h). O de prazo já aparece nos prazos.
    vigia: (d.dia.vigia || []).slice(0, 20).map((a) => ({ em: a.em, tipo: a.tipo, nivel: a.nivel || '', texto: String(a.texto || ''), caso: a.caso && casos.some((c) => c.id === a.caso) ? a.caso : null })),
  } : null;
  // Intimações do DJEN que a vigia já leu (o painel não consulta a rede) e os prazos abertos que vieram delas.
  const im = web.intimacoes || null;
  const intimacoes = im ? {
    ultima_leitura: im.ultima_leitura || '', janela_dias: im.janela_dias,
    avisos: (im.avisos || []).map((a) => ({ em: a.em, nivel: a.nivel, texto: a.texto, caso: a.caso && casos.some((c) => c.id === a.caso) ? a.caso : null, sem_caso: Boolean(a.sem_caso), ...(a.sem_caso && a.intimacao_id ? { intimacao_id: String(a.intimacao_id) } : {}) })),
    prazos: (im.prazos || []).map((p) => ({ ...p, apelido: apelido(p.caso), faltam: hoje ? Math.round((Date.parse(`${p.vencimento}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000) : null })),
  } : null;
  const config = web.config ? { ...web.config, metas: d.producao?.regras?.metas || {}, limites: d.producao?.regras?.limites || {}, bola: d.producao?.regras?.bola || {} } : null;
  const mensagens = (web.mensagens || []).map((m) => ({ nome: String(m.nome), quando: String(m.quando || ''), texto: String(m.texto || ''), campos: (m.campos || []).map(String) }));
  // Relatório do atendimento (itens 133 a 138): chegadas por hora, resoluções do período e a linha do tempo de cada contato.
  const ra = d.atendimento || null;
  const ids = new Set(contatos.map((c) => c.id));
  const relatorio_atendimento = ra ? {
    dias: ra.dias, voltou_horas: ra.voltou_horas, chegadas: ra.chegadas,
    // Item 214 (só minutos, por contato visível) e o gasto da assistente (só totais).
    primeira_por_contato: Object.fromEntries(Object.entries(ra.primeira_por_contato || {}).filter(([k]) => ids.has(k)).map(([k, l]) => [k, l.filter(Number.isFinite)])),
    uso: ra.uso ? { hoje_usd: Number(ra.uso.hoje_usd) || 0, periodo_usd: Number(ra.uso.periodo_usd) || 0, chamadas: Number(ra.uso.chamadas) || 0 } : null,
    // Só números (item 139): nada de contato nem de mensagem.
    tempos: Object.fromEntries(['primeira_resposta', 'resposta_pessoa', 'resolucao'].map((k) => { const t = ra.tempos?.[k] || {}; const n = (v) => (Number.isFinite(v) ? v : null);
      return [k, { n: n(t.n) ?? 0, pendentes: n(t.pendentes) ?? 0, media: n(t.media), p50: n(t.p50), p75: n(t.p75), p90: n(t.p90), p95: n(t.p95) }]; })),
    resolucoes: (ra.resolucoes || []).filter((r) => ids.has(r.contato)).map((r) => ({ contato: r.contato, em: r.em, por: r.por || '', motivo: r.motivo || null, voltou: r.voltou ?? null })),
    eventos: Object.fromEntries(Object.entries(ra.eventos || {}).filter(([k]) => ids.has(k)).map(([k, l]) => [k, l.map((x) => ({ em: x.em, tipo: x.tipo, texto: String(x.texto || ''), motivo: x.motivo || null, por: x.por || '', nota: x.nota ?? null, urgente: Boolean(x.urgente) }))])),
  } : null;
  const arquivados = (d.painel?.arquivados || []).map((a) => ({ id: a.id, apelido: a.apelido || a.id, beneficio: a.beneficio, etapa: a.etapa, em: a.em || '', por: a.por || '', motivo: a.motivo || '' }));
  return { arquivados, relatorio_atendimento, mensagens, atendimento: web.atendimento || null, rotinas: web.rotinas || null, modelos: Array.isArray(web.modelos) ? web.modelos.map(String) : [], modelos_detalhe: (web.modelos_detalhe || []).map((m) => ({ id: String(m.id), grupo: String(m.grupo), origem: m.origem, etiquetas: (m.etiquetas || []).map(String), arquivado: Boolean(m.arquivado), do_pacote: Boolean(m.do_pacote), usos: Number.isInteger(m.usos) ? m.usos : 0 })), campos_modelo: (web.campos_modelo || []).map((g) => ({ grupo: g.grupo, nome: g.nome, campos: g.campos.map(String) })), hoje, pedidos: (d.pedidos || []).map((x) => ({ caso: x.caso, apelido: x.apelido, etapa: x.etapa, id: x.id, em: x.em, por: x.por, metodo: x.metodo, ...(x.agente ? { agente: x.agente } : {}), ...(x.pessoa ? { pessoa: x.pessoa } : {}), ...(x.origem ? { origem: x.origem } : {}), texto: x.texto })), usuario: usuario || null, usuarios: usuarios.map((u) => ({ login: u.login, nome: u.nome, papel: u.papel, primeiro_acesso: Boolean(u.trocar_senha), duas_etapas: Boolean(u.duas_etapas?.ativa), criado_em: u.criado_em || '', criado_por: u.criado_por || '', ...(u.desativado_em ? { desativada_em: u.desativado_em } : {}), ...(u.ultimo_acesso ? { ultimo_acesso: u.ultimo_acesso } : {}), ...(Number.isInteger(u.aparelhos) ? { aparelhos: u.aparelhos } : {}) })), config, intimacoes, equipe, dia, casos, contatos, aprovacoes, registro, agenda, prazos, producao: modeloDaProducao(d.producao, apelido), limite_parado_dias: null, atualizado_em: new Date().toISOString() };
}

/** Linha de produção (adv producao, 90 dias): o que a tela mostra, sem os dados do cliente além do apelido. */
function modeloDaProducao(p, apelido) {
  if (!p) return null;
  return {
    data: p.data, janela: p.janela, desde: p.desde,
    etapas: (p.etapas || []).map((e) => ({ etapa: e.etapa, em_andamento: e.em_andamento, limite: e.limite, meta: e.meta, acima_da_meta: e.acima_da_meta, maior_idade: e.maior_idade, tempo_medio: e.tempo_medio, tempo_p50: e.tempo_p50 ?? null, tempo_p90: e.tempo_p90 ?? null, passagens: e.passagens, acima_do_limite: Boolean(e.acima_do_limite) })),
    gargalo: p.gargalo || null,
    atrasados: (p.atrasados || []).map((a) => ({ caso: a.caso, apelido: a.apelido || apelido(a.caso), etapa: a.etapa, dias: a.dias, meta: a.meta, responsavel: a.responsavel || '' })),
    vazao: p.vazao || {}, retrabalho: { revisoes: p.retrabalho?.revisoes ?? 0, reprovadas: p.retrabalho?.reprovadas ?? 0, taxa: p.retrabalho?.taxa ?? null, por_criterio: p.retrabalho?.por_criterio || {}, por_agente: p.retrabalho?.por_agente || [] },
    prazos: p.prazos ? { no_interno: p.prazos.no_interno, no_fatal: p.prazos.no_fatal, perdidos: p.prazos.perdidos, abertos: p.prazos.abertos, sem_conferencia: p.prazos.sem_conferencia, taxa_no_prazo: p.prazos.taxa_no_prazo, taxa_no_interno: p.prazos.taxa_no_interno, meta_perdidos: p.prazos.meta_perdidos, n: p.prazos.n } : null,
    desfechos: p.desfechos ? { base: p.desfechos.base, favoraveis: p.desfechos.favoraveis, parciais: p.desfechos.parciais, desfavoraveis: p.desfechos.desfavoraveis, taxa_exito: p.desfechos.taxa_exito, amostra_pequena: Boolean(p.desfechos.amostra_pequena), encerrados_sem_desfecho: p.desfechos.encerrados_sem_desfecho, valor_recuperado: p.desfechos.valor_recuperado } : null,
    bola: p.bola ? { total_dias: p.bola.total_dias, por_dono: p.bola.por_dono || [], parados_na_advogada: (p.bola.parados_na_advogada || []).map((x) => ({ caso: x.id, apelido: x.caso, etapa: x.etapa, dias: x.dias })) } : null,
    ia: p.ia ? { total: p.ia.total, pct_opus: p.ia.pct_opus, por_modelo: p.ia.por_modelo || {}, registros: (p.ia.registros || []).filter((r) => Array.isArray(r) && /^\d{4}-\d\d-\d\d$/.test(String(r[0]))).map((r) => [String(r[0]), String(r[1] || ''), String(r[2] || '')]) } : null,
  };
}

/** Conversa (`adv whatsapp conversa`) → mensagens da tela, com separador de dia e o encaminhamento da fila. */
export function modeloDaConversa(registro, { fila = [], contato, hoje, mascarar = true }) {
  const eventos = [
    ...registro.map((m) => ({ em: m.em, m })),
    ...fila.filter((f) => f.contato === contato && f.motivo !== 'assumido').map((f) => ({ em: f.em, sistema: `Encaminhada para uma pessoa: ${NOMES.MOTIVOS[f.motivo] || f.motivo}${f.resolvido ? ' (resolvido)' : ''}` })),
  ].filter((e) => e.em).sort((a, b) => a.em.localeCompare(b.em));
  const out = [];
  let diaAtual = '';
  for (const e of eventos) {
    const d = dataLocal(e.em);
    if (d !== diaAtual) {
      diaAtual = d;
      const n = dias(d, hoje);
      out.push({ tipo: 'dia', texto: n <= 0 ? 'Hoje' : n === 1 ? 'Ontem' : `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${curta(d)}` });
    }
    if (e.sistema) { out.push({ tipo: 'sistema', hora: hora(e.em), texto: e.sistema }); continue; }
    const m = e.m;
    const tipo = m.quem === 'cliente' ? 'cliente' : 'assistente';
    const msg = { tipo, hora: hora(m.em), em: m.em, id: String(m.id || m.em) };
    if (m.tipo === 'image' || m.tipo === 'document' || m.tipo === 'video') msg.documento = { nome: m.midia || (m.tipo === 'image' ? 'imagem' : 'documento'), tipo: m.tipo === 'image' ? 'Imagem' : m.tipo === 'video' ? 'Vídeo' : 'Documento' };
    else if (m.tipo === 'audio' && !m.transcricao) msg.audio = 'áudio';
    else msg.texto = mascarar ? mascararDadosSensiveis(String(m.texto ?? '')) : String(m.texto ?? '');
    if (m.tipo === 'audio' && m.transcricao) msg.autor = 'Áudio transcrito';
    if (m.aprovado_por) msg.autor = m.tipo === 'resposta' ? `Enviada por ${m.aprovado_por}` : `${m.tipo === 'contrato' ? 'Contrato' : 'Proposta'} aprovada por ${m.aprovado_por}`;
    if (m.quem === 'equipe') msg.equipe = true;
    out.push(msg);
  }
  return out;
}

/** Ficha do caso (`caso status` + `documentos conferir` + `documentos listar`) → abas da tela. Sem os dados do cliente. */
/**
 * Campos pessoais (editar substitui; a tela não recebe o valor): só "preenchido", com os 2 últimos dígitos quando é um
 * número. Os demais campos editáveis vêm com o valor. Teste `painel-web-acoes`.
 */
export const CAMPOS_PESSOAIS = ['nome', 'cpf', 'rg', 'nascimento', 'endereco', 'telefone', 'email', 'contato_confianca', 'nb'];
const COM_FINAL = ['cpf', 'rg', 'telefone', 'nb'];
const mascaraTela = (k, v) => {
  if (!CAMPOS_PESSOAIS.includes(k) || v == null || v === '') return v ?? '';
  if (String(v).startsWith('•')) return String(v);
  return COM_FINAL.includes(k) ? `•••${String(v).replace(/\D/g, '').slice(-2)}` : 'preenchido';
};
/** Arquivo do caso para a tela (adv caso ler): só o que a leitura precisa. */
export const modeloDoArquivo = (a) => ({ arquivo: String(a.arquivo), grupo: String(a.grupo || ''), agentes: (a.agentes || []).map(String), tipo: String(a.tipo || ''),
  bytes: Number(a.bytes) || 0, cortado: Boolean(a.cortado), sha256: String(a.sha256 || ''), alterado_em: a.alterado_em || '', texto: String(a.texto || ''),
  dados: a.dados ?? null, aprovado: a.aprovado ? { por: a.aprovado.por, em: a.aprovado.em, tipo: a.aprovado.tipo } : null });
export function modeloDoCaso(status, conferir, aOrganizar, arquivos = null, { papel = 'equipe' } = {}) {
  const c = status.caso || {};
  // Lote B (decisão do dono, 03/12/2026): a advogada vê os campos pessoais; para a equipe, continuam mascarados.
  const tela = papel === 'advogada' ? (k, v) => v ?? '' : mascaraTela;
  // Editar e excluir um item: a posição na lista e a impressão do item (o adv recusa se mudou depois de mostrado).
  const ref = (lista, x, i) => ({ lista, indice: i, chave: chaveDoItem(x) });
  return {
    id: c.id,
    // Número do processo (judicial) e do requerimento (INSS): só na ficha, nunca no /api/painel.
    processos: (c.processos || []).map((p) => ({ numero: String(p.numero || ''), tipo: p.tipo || '', tribunal: String(p.tribunal || '') })),
    prazos: (c.prazos || []).map((p, i) => ({ descricao: p.descricao, vencimento: p.vencimento, interno: p.interno || '', origem: p.origem || '', justica: p.justica || '', conferido: Boolean(p.conferido_por), cumprido: Boolean(p.cumprido), item: ref('prazos', p, i) })),
    agenda: (c.agenda || []).map((e, i) => ({ tipo: NOMES.COMPROMISSOS[e.tipo] || e.tipo, tipo_id: e.tipo, data: e.data, hora: e.hora || '', local: e.local || '', descricao: e.descricao || '', realizado: Boolean(e.realizado), a_confirmar: Boolean(e.a_confirmar), item: ref('agenda', e, i) })),
    historico: (c.historico || []).map((h) => ({ data: h.data, de: h.de, para: h.para, nota: h.nota || '' })),
    anotacoes: (c.anotacoes || []).map((a, i) => ({ data: a.data, tipo: a.tipo, texto: a.texto, por: a.por || '', item: ref('anotacoes', a, i) })).slice(-30).reverse(),
    // Histórico das edições (historico.jsonl do caso): quem, quando, o quê, de e para.
    edicoes: (status.historico_edicoes || []).map((h) => ({ em: h.em, por: h.por || '', acao: h.acao, alvo: h.alvo || '', campo: h.campo || '', motivo: h.motivo || '',
      ...(h.de !== undefined ? { de: tela(h.campo, h.de) } : {}), ...(h.para !== undefined ? { para: tela(h.campo, h.para) } : {}) })),
    decisao_viabilidade: c.decisao_viabilidade ? { decisao: c.decisao_viabilidade.decisao, data: c.decisao_viabilidade.data, por: c.decisao_viabilidade.por } : null,
    criado_em: c.criado_em || '', criado_por: c.criado_por || '',
    // Item 210: nota fixa do caso (só na ficha, nunca no /api/painel).
    nota: c.nota?.texto ? { texto: c.nota.texto, por: c.nota.por || '', em: c.nota.em || '' } : null,
    arquivado: c.arquivado ? { em: c.arquivado.em, por: c.arquivado.por || '', motivo: c.arquivado.motivo || '' } : null,
    // Campos editáveis (= CAMPOS_* da lib). Os pessoais chegam mascarados: o navegador não recebe nome, CPF, endereço…
    dados: Object.fromEntries(Object.entries(GRUPOS_EDITAVEIS).map(([g, campos]) => [g, Object.fromEntries(campos.map((k) => [k, tela(k, (c[g] || {})[k])]))])),
    dados_completos: papel === 'advogada',
    alteracoes: (c.alteracoes || []).slice(-30).reverse().map((a) => ({ em: a.em, por: a.por || '', grupo: a.grupo, campo: a.campo, de: tela(a.campo, a.de), para: tela(a.campo, a.para) })),
    pacote_desatualizado: Boolean(c.contrato?.pacote_desatualizado), pacote_desfeito: c.contrato?.pacote_anterior ? { em: c.contrato.pacote_anterior.desfeito_em || '', motivo: c.contrato.pacote_anterior.motivo || '' } : null,
    // Contrato: o pacote aprovado (com o hash) e cada envio ao ZapSign (sem o token, que dá acesso ao documento).
    contrato: c.contrato ? {
      assinado_em: c.contrato.assinado_em || '', meio_assinatura: c.contrato.meio_assinatura || '',
      pacote_aprovado_em: c.contrato.pacote_aprovado_em || '', pacote_aprovado_por: c.contrato.pacote_aprovado_por || '', pacote_hash: c.contrato.pacote_hash || '',
      pacote_documentos: (c.contrato.pacote_documentos || []).map(String),
      assinatura: (c.contrato.assinatura || []).map((a) => ({ documento: a.documento || '', status: a.status || '', criado_em: a.criado_em || '', assinado_em: a.assinado_em || '', sandbox: Boolean(a.sandbox), arquivo_assinado: Boolean(a.arquivo_assinado), signatarios: (a.signatarios || []).map((x) => ({ status: String(x.status || ''), visto_em: String(x.visto_em || '') })), prazo: a.prazo || '' })),
    } : null,
    documentos: {
      organizados: (conferir?.inventario || []).map((d) => ({ arquivo: d.arquivo, nome: d.nome, data: d.data, titular: d.titular, legivel: d.legivel, duplicado: d.duplicado, origem: d.origem || '', por: d.por || '', chegou_em: d.em || '', organizado_em: d.organizado_em || '' })),
      faltam: conferir?.faltam || [], vencidos: (conferir?.vencidos || []).map((v) => ({ nome: v.nome, data: v.data })), ilegiveis: (conferir?.ilegiveis || []).map((i) => i.nome),
      a_organizar: (aOrganizar || []).map((a) => ({ arquivo: a.arquivo, bytes: a.bytes, duplicado: Boolean(a.duplicado_de), origem: a.origem || '', por: a.por || '', chegou_em: a.em || '' })),
    },
    verificacao: { erros: status.verificacao?.erros || [], avisos: status.verificacao?.avisos || [] },
    // Item 181: versões das peças e dos documentos de contratação, com a aprovada (hash) marcada. Sem o texto.
    arquivos: (arquivos?.grupos || []).map((g) => ({ grupo: String(g.grupo), arquivos: (g.arquivos || []).map((a) => ({ arquivo: String(a.arquivo), agentes: (a.agentes || []).map(String),
      bytes: Number(a.bytes) || 0, alterado_em: a.alterado_em || '', sha256: String(a.sha256 || ''), aprovado: a.aprovado ? { por: a.aprovado.por, em: a.aprovado.em, tipo: a.aprovado.tipo } : null })) })),
    pecas: (status.pecas || []).map((p) => ({ peca: String(p.peca), tipo: p.tipo, versoes: (p.versoes || []).map((v) => ({ numero: v.numero, arquivo: v.arquivo, alterado_em: v.alterado_em, gerado_em: v.gerado_em || '', modelo: v.modelo || '', sha256: v.sha256, aprovada: v.aprovada ? { por: v.aprovada.por, em: v.aprovada.em, tipo: v.aprovada.tipo } : null })) })),
    // A equipe no caso (item 101): por frente, as entregas, as chamadas e a última; o método para pedir à equipe.
    equipe: status.equipe ? {
      metodo: String(status.equipe.metodo || ''),
      frentes: (status.equipe.frentes || []).map((f) => ({ frente: f.frente, agentes: (f.agentes || []).map(String), etapas: f.etapas || [], situacao: f.situacao,
        entregas: (f.entregas || []).map((e) => ({ arquivo: e.arquivo, existe: Boolean(e.existe), alterado_em: e.alterado_em || '', itens: e.itens ?? null })),
        chamadas: f.chamadas || 0, ultima: f.ultima ? { em: f.ultima.em, agente: f.ultima.agente, modelo: f.ultima.modelo } : null })),
      pedidos: (status.equipe.pedidos || []).map((x) => ({ id: x.id, em: x.em, por: x.por, metodo: x.metodo, ...(x.agente ? { agente: x.agente } : {}), ...(x.pessoa ? { pessoa: x.pessoa } : {}), ...(x.origem ? { origem: x.origem } : {}), texto: x.texto, estado: x.estado, fechado_em: x.fechado_em || '', fechado_por: x.fechado_por || '' })),
      revisao: status.equipe.revisao ? { veredito: status.equipe.revisao.veredito, correcoes_por_agente: status.equipe.revisao.correcoes_por_agente || {} } : null,
    } : null,
  };
}
