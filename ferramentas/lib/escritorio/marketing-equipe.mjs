// Marketing: equipe do EMA (modularização, 0.145.0): era uma seção de lib/escritorio/marketing.mjs, que reexporta tudo daqui.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { sem, alertasDoTexto, LIMITES, PASTA_MARKETING, CLIENTE_EMA, sha256, pastaDa, lerCampanha, nomeServico } from './marketing.mjs';

// ---------- Equipe do EMA (lote 2) ----------
//
// O painel pede, a equipe do EMA (plugin ema, `claude -p --agent ema:<nome>` pelo executor do painel) entrega numa
// pasta própria da campanha, `equipe/`, e a pessoa escolhe o que usar: nenhum agente grava o `campanha.json` (o que
// entra na campanha passa pelo `editarCampanha`, com versão, como qualquer edição). Fonte única: TAREFAS_EQUIPE =
// referencias/marketing.md (teste `marketing`).
export const PASTA_EQUIPE = 'equipe';
export const TAREFAS_EQUIPE = {
  texto: { agente: 'copywriter', nome: 'A equipe escreve', faz: 'opções de texto e título para cada anúncio', arquivo: 'texto.json', por_anuncio: false },
  peca: { agente: 'diretor-arte-peca', nome: 'A equipe cria a peça', faz: 'especificação e prompt da imagem ou do vídeo de um anúncio', arquivo: 'peca-<anúncio>.json', por_anuncio: true },
  auditoria: { agente: 'auditor', nome: 'A equipe audita', faz: 'leitura do texto e da peça pelas políticas do Meta e pela publicidade da OAB', arquivo: 'auditoria.md', por_anuncio: false },
};
export const MAX_OPCOES_TEXTO = 15;
const MAX_ENTREGA = 200_000;

const arquivoDaTarefa = (tarefa, anuncio) => (tarefa === 'peca' ? `peca-${anuncio}.json` : TAREFAS_EQUIPE[tarefa].arquivo);

/**
 * O pedido à equipe (texto do prompt), com o caminho de saída relativo ao escritório. A regra da OAB vai escrita: o
 * agente do EMA conhece o Meta, não a publicidade da advocacia.
 */
export function pedidoDaEquipe(esc, id, { tarefa, anuncio = '', referencia = 'referencias/marketing.md' } = {}) {
  const t = TAREFAS_EQUIPE[tarefa];
  if (!t) throw new ErroAdv(`Tarefa inválida: ${Object.keys(TAREFAS_EQUIPE).join(', ')}`);
  const c = lerCampanha(esc, id);
  if (c.estado === 'descartada') throw new ErroAdv('Campanha descartada: restaure antes de pedir à equipe');
  if (t.por_anuncio && !c.anuncios.some((a) => a.codigo === anuncio)) throw new ErroAdv('Diga o anúncio (--anuncio ADS.001.IMG.BPC)');
  const pasta = `${PASTA_MARKETING}/${CLIENTE_EMA}/${c.id}`;
  const saida = `${pasta}/${PASTA_EQUIPE}/${arquivoDaTarefa(tarefa, anuncio)}`;
  const comum = [
    `Campanha de anúncio de um escritório de advocacia previdenciária: ${pasta}/campanha.json (leia inteiro; não grave nele).`,
    `O cliente do EMA é o próprio escritório: ${PASTA_MARKETING}/${CLIENTE_EMA}/cliente.md e memoria.md.`,
    `Publicidade da advocacia: leia ${referencia} (Código de Ética da OAB, art. 39 a 47, e Provimento 205/2021). Anúncio impulsionado não pode oferecer serviço jurídico: o texto explica o direito e convida a tirar dúvidas; sem promessa de resultado, sem valores, gratuidade ou desconto, sem expressão persuasiva ou de comparação, sem induzir a pessoa a entrar com ação. Os termos de alerta da tabela "Alertas de termos" não podem aparecer.`,
  ];
  const tarefas = {
    texto: [
      `Tema: ${nomeServico(c)}. Escreva opções de texto principal (até ${LIMITES.texto} caracteres; o gancho cabe nos primeiros 125) e de título (até ${LIMITES.titulo}, de preferência até ${LIMITES.titulo_recomendado}) para cada anúncio da campanha (${c.anuncios.map((a) => a.codigo).join(', ')}), com o ângulo diferente entre os anúncios.`,
      `Grave o seu trabalho completo em ${saida.replace(/\.json$/, '.md')} e, junto, ${saida} com este JSON: {"opcoes":[{"anuncio":"<código>","texto":"…","titulo":"…","hipotese":"uma linha"}]} (até 3 opções por anúncio).`,
    ],
    peca: [
      `Anúncio ${anuncio}: crie a especificação da peça (imagem 4:5, 1440×1800, e 9:16, 1440×2560${c.anuncios.find((a) => a.codigo === anuncio)?.codigo.includes('.VID.') ? '; é vídeo' : ''}) a partir do texto e do título desse anúncio. Sem pessoa real identificável, sem cena de sofrimento explorada, sem documento, logotipo ou marca do INSS ou do governo, sem número de benefício nem valor.`,
      `Grave ${saida} no formato JSON da sua skill (um objeto, JSON puro).`,
    ],
    auditoria: [
      `Audite o texto, o título, a mensagem pronta, a resposta automática e as peças (${pasta}/midias/ e ${pasta}/${PASTA_EQUIPE}/peca-*.json, se houver) pelas políticas do Meta e pela publicidade da OAB acima.`,
      `Grave o relatório em ${saida}, no formato da sua skill, com a última linha "VEREDITO: APROVADO" ou "VEREDITO: REPROVADO". Não reescreva a campanha: as correções ficam no relatório.`,
    ],
  };
  return { tarefa, agente: t.agente, anuncio: t.por_anuncio ? anuncio : '', saida, campanha: c.id, versao: c.versao, prompt: [...comum, ...tarefas[tarefa]].join('\n') };
}

const texto = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);

/** O que a equipe entregou na pasta `equipe/` da campanha, conferido e cortado (o arquivo do agente é dado, não ordem). */
export function entregasDaEquipe(esc, id) {
  const c = lerCampanha(esc, id);
  const pasta = join(pastaDa(esc, c.id), PASTA_EQUIPE);
  const desde = Date.parse(c.conteudo_em || c.atualizada_em || c.criada_em || 0);
  return montarEntregas(c, (nome) => {
    const arq = join(pasta, nome);
    if (!existsSync(arq)) return null;
    const st = statSync(arq);
    if (!st.isFile() || st.size > MAX_ENTREGA) return { erro: 'arquivo grande demais ou inválido' };
    const b = readFileSync(arq);
    // O relógio dos arquivos (kernel) anda em passos de milissegundos atrás do Date.now(): 2 s de folga.
    return { bruto: b.toString('utf8'), sha256: sha256(b), em: st.mtime.toISOString(), atual: st.mtimeMs + 2000 >= desde };
  });
}

/** O mesmo, a partir de arquivos em memória (protótipo e testes): `arquivos` = { 'texto.json': '…', … }. */
export const entregasDeArquivos = (c, arquivos, em) => montarEntregas(c, (nome) => (arquivos[nome] == null ? null
  : { bruto: arquivos[nome], sha256: sha256(arquivos[nome]), em, atual: true }));

function montarEntregas(c, ler) {
  const json = (r) => { if (!r || r.erro) return r; try { return { ...r, dados: JSON.parse(r.bruto) }; } catch { return { ...r, erro: 'o JSON da equipe não abriu' }; } };
  const codigos = new Set(c.anuncios.map((a) => a.codigo));
  const t = json(ler('texto.json'));
  const textoE = t && !t.erro ? { em: t.em, atual: t.atual, sha256: t.sha256,
    opcoes: (Array.isArray(t.dados?.opcoes) ? t.dados.opcoes : []).slice(0, MAX_OPCOES_TEXTO).map((o, i) => {
      const op = { n: i + 1, anuncio: codigos.has(o?.anuncio) ? o.anuncio : '', texto: texto(o?.texto, LIMITES.texto * 2), titulo: texto(o?.titulo, LIMITES.titulo * 2), hipotese: texto(o?.hipotese, 300) };
      return { ...op, alertas: alertasDoTexto(`${op.texto}\n${op.titulo}`), fora_do_limite: op.texto.length > LIMITES.texto || op.titulo.length > LIMITES.titulo };
    }).filter((o) => o.texto || o.titulo) } : t;
  const pecas = c.anuncios.map((a) => {
    const p = json(ler(`peca-${a.codigo}.json`));
    if (!p) return null;
    if (p.erro) return { anuncio: a.codigo, erro: p.erro };
    const d = p.dados || {};
    const lista = (v, n) => (Array.isArray(v) ? v.slice(0, n).map((x) => texto(typeof x === 'string' ? x : x?.idea || x?.title || '', 300)).filter(Boolean) : []);
    const prompt = ['style', 'subject', 'scene', 'composition', 'lighting', 'camera', 'mood', 'artDirection'].map((k) => texto(d[k], 600)).filter(Boolean).join('. ');
    return { anuncio: a.codigo, em: p.em, atual: p.atual, sha256: p.sha256, conceito: texto(d.concept, 600), gancho: texto(d.hook, 400),
      texto_na_arte: texto(d.textOverlay?.headline, 120), alertas: alertasDoTexto(d.textOverlay?.headline), faltam: lista(d.missingAssets, 10), cuidados: lista(d.complianceNotes, 10),
      evitar: lista(d.avoid, 15), prompt: prompt ? `${prompt}. Aspect ratio 4:5.` : '', video: Boolean(d.video) };
  }).filter(Boolean);
  const au = ler('auditoria.md');
  const auditoria = au && !au.erro ? { em: au.em, atual: au.atual, sha256: au.sha256, texto: texto(au.bruto, 40_000),
    veredito: /VEREDITO:\s*\**\s*(APROVADO|REPROVADO)/i.exec(au.bruto.trim().split('\n').slice(-3).join('\n'))?.[1]?.toUpperCase() || '' } : au;
  return { campanha: c.id, versao: c.versao, texto: textoE, pecas, auditoria };
}

/** Lista para a tela das tarefas (nome, o que faz, se é por anúncio). */
export const tarefasDaEquipe = () => Object.entries(TAREFAS_EQUIPE).map(([id, t]) => ({ id, ...t }));

/**
 * Entregas fictícias da equipe (protótipo e demonstração): o formato que os agentes do EMA gravam, com textos
 * informativos (sem oferta de serviço) e uma auditoria. Só para ver a tela; nada disso veio de um agente.
 */
export function arquivosFicticiosDaEquipe(c) {
  const tema = nomeServico(c);
  const a1 = c.anuncios[0].codigo;
  const opcoes = c.anuncios.flatMap((a, k) => [
    { anuncio: a.codigo, titulo: `${tema}: quem tem direito?`.slice(0, LIMITES.titulo), hipotese: 'Pergunta sobre a situação, para quem ainda não sabe que o direito existe.',
      texto: `${tema} (fictício, anúncio ${k + 1}): o direito depende de requisitos definidos em lei. Entender quais são evita pedidos negados por falta de documento.\n\nDúvidas sobre as regras podem ser enviadas pelo WhatsApp.` },
    { anuncio: a.codigo, titulo: `Documentos para ${tema}`.slice(0, LIMITES.titulo), hipotese: 'Lista prática, para quem já está decidindo pedir.',
      texto: `Quem vai pedir ${tema} costuma esquecer algum documento (exemplo fictício). Veja quais são exigidos e por que cada um importa.\n\nDúvidas sobre as regras podem ser enviadas pelo WhatsApp.` },
  ]);
  const peca = { concept: 'Mesa de cozinha com papéis organizados em pastas: a ideia de "pôr a vida em ordem" sem mostrar sofrimento (fictício).', technique: 'objeto em cena',
    evidence: 'sem dados de desempenho', testedVariable: '', sourceFiles: [], missingAssets: ['Foto real da equipe do escritório, se quiser trocar a cena por pessoas'],
    hook: 'A pilha de documentos reconhecível no primeiro quadro', hierarchy: ['Documentos', 'Pergunta', 'Contato'],
    deliverables: [{ vaga: `${a1}_4x5`, aspectRatio: '4:5', width: 1440, height: 1800, layout: 'Foco no centro, texto no terço superior' }],
    style: 'natural documentary photography', subject: 'neatly organized paper folders and an open notebook on a wooden kitchen table, no people', scene: 'simple Brazilian home kitchen, morning',
    composition: 'top-down, single focal point, empty space in the upper third for text', lighting: 'soft window light', camera: '35mm, f/4', mood: 'calm, orderly',
    artDirection: 'warm neutral tones, no logos, no government symbols', editPrompt: '', typography: 'sem serifa, peso 700, caixa alta e baixa', palette: ['#1F3A5F', '#F4EFE6'],
    textOverlay: { headline: `${tema}: quais documentos?`, placement: 'terço superior' }, logoPlacement: 'canto inferior direito', avoid: ['people in distress', 'INSS logo', 'money'],
    complianceNotes: ['Sem logotipo do INSS ou do governo', 'Sem valor de benefício na arte'], alternatives: [], video: null };
  const auditoria = [`# Auditoria (exemplo fictício) — ${c.id}`, '', 'Resumo: 0 bloqueantes, 0 altos, 1 baixo. VEREDITO abaixo.', '',
    '| # | Onde | Problema | Regra | Gravidade | Chance de reprovação | Correção (antes → depois) |', '|---|---|---|---|---|---|---|',
    `| 1 | Título | Pergunta pode soar como atributo pessoal | Meta, atributos pessoais | Baixo | baixa | "${c.titulo}" → manter; não afirma nada sobre a pessoa |`, '',
    'Publicidade da advocacia: texto informativo, sem oferta de serviço, promessa, valores ou expressão persuasiva.', '', 'VEREDITO: APROVADO', ''].join('\n');
  return { 'texto.json': JSON.stringify({ opcoes }, null, 2), [`peca-${a1}.json`]: JSON.stringify(peca, null, 2), 'auditoria.md': auditoria };
}

