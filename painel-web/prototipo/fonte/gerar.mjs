// Monta o protótipo da fase 0 num HTML só (../index.html) a partir do front comum (painel-web/publico/: tokens, estilo,
// app, nomes, ícones) e dos dados fictícios daqui (SHA-256 calculado). Sem rede, sem dependência.
//   node painel-web/prototipo/fonte/gerar.mjs            gera ../index.html
//   node painel-web/prototipo/fonte/gerar.mjs --icones   atualiza icones.json pelo catálogo do CDS (quando entra ícone novo)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { campanhaFicticia, campanhaParaTela, opcoesDoMarketing, arquivosFicticiosDaEquipe, entregasDeArquivos } from '../../../ferramentas/lib/escritorio/marketing.mjs';
import { listarModelos } from '../../../ferramentas/lib/escritorio/pecas.mjs';
import { MODELOS_DO_PACOTE } from '../../../ferramentas/lib/escritorio/modelos-escritorio.mjs';
import { lerEquipe } from '../../servidor/equipe.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DESTINO = path.join(AQUI, '..', 'index.html');
const CATALOGO_CDS = '/mnt/dados/projetos/plugin-claude/cds/modelos/icones/catalogo.json';
const ler = (f) => fs.readFileSync(path.join(AQUI, f), 'utf8');
/** Front comum ao protótipo e ao servidor: painel-web/publico/. */
const PUBLICO = path.join(AQUI, '..', '..', 'publico');
const lerP = (f) => fs.readFileSync(path.join(PUBLICO, f), 'utf8');
const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const tema = "(function(){var t;try{t=localStorage.getItem('adv-tema')}catch(e){}if(t!=='claro'&&t!=='escuro')t=matchMedia('(prefers-color-scheme: dark)').matches?'escuro':'claro';document.documentElement.dataset.tema=t})();";

/** Todo literal 'kebab-case' do app que pode ser ícone. */
function candidatos(js) {
  return new Set([...js.matchAll(/'([a-z][a-z0-9]*(?:-[a-z0-9]+)*)'/g)].map((m) => m[1]));
}
/** Ícones chamados direto: icone('x'), icone(a ? 'x' : 'y') e o mapa icn = { …: 'x' }. Estes têm de existir. */
export function iconesObrigatorios(js) {
  const nomes = new Set();
  for (const m of js.matchAll(/icone\(([^()]*?)\)/g)) for (const s of m[1].matchAll(/(?:^|[?:])\s*'([a-z0-9-]+)'/g)) nomes.add(s[1]);
  // Terceiro argumento de selo(), segundo de linha() e os mapas de ícone.
  for (const m of js.matchAll(/selo\([^;]*?, (?:[^,;]*?\? )?'([a-z0-9-]+)'\)/g)) nomes.add(m[1]);
  for (const m of js.matchAll(/linha\('[^']*', '([a-z0-9-]+)'/g)) nomes.add(m[1]);
  for (const m of js.matchAll(/(?:cliente|assistente|equipe|nota|contrato|proposta|portao): '([a-z0-9-]+)'/g)) nomes.add(m[1]);
  for (const m of js.matchAll(/icone: '([a-z0-9-]+)'/g)) nomes.add(m[1]);
  for (const m of js.matchAll(/\bic(?:one)?: (?:[^,'}]*\? )?'([a-z0-9-]+)'(?: : '([a-z0-9-]+)')?/g)) { nomes.add(m[1]); if (m[2]) nomes.add(m[2]); }
  for (const k of ['chev', 'ic-g', 'urgente', 'pendente', 'assinado', 'novo']) nomes.delete(k);
  return nomes;
}

/** Dados fictícios com o hash de cada arquivo e o do pacote (linhas "hash  nome", como o sha256sum). */
export function dadosComHash() {
  const dados = JSON.parse(ler('dados.json'));
  for (const a of dados.aprovacoes) {
    for (const f of a.arquivos) f.sha256 = sha256(f.texto);
    a.pacote = a.arquivos.length === 1 ? a.arquivos[0].sha256 : sha256(a.arquivos.map((f) => `${f.sha256}  ${f.nome}\n`).join(''));
  }
  dados.marketing = marketingFicticio(dados.hoje);
  atendimentoFicticio(dados);
  modelosEContratosFicticios(dados);
  return dados;
}

/**
 * Relatório do atendimento fictício (itens 133 a 138): avaliações, resoluções com motivo, chegadas por hora e a linha do
 * tempo de cada contato, no formato de `adv painel --web` (lib/atendimento/relatorio.mjs). Datas a partir de `hoje`.
 */
function atendimentoFicticio(dados) {
  const em = (dias, h, m = 0) => new Date(Date.parse(`${dados.hoje}T12:00:00Z`) + dias * 86_400_000 + (h - 9) * 3_600_000 + m * 60_000).toISOString();
  const ATD = 'Atendente (fictício)';
  const ADV = 'Ana Ribeiro (fictício)';
  const extra = {
    'c-rosa': { criado_em: em(-9, 9), resolucoes: [{ em: em(-6, 16), por: ATD, motivo: 'documentos_recebidos' }], avaliacoes: [{ nota: 5, comentario: 'Me explicaram tudo com calma.', em: em(-6, 18), por: ATD }] },
    'c-jose': { criado_em: em(-12, 10), resolucoes: [{ em: em(-4, 11), por: ADV, motivo: 'caso_aberto' }], avaliacoes: [{ nota: 4, comentario: '', em: em(-4, 13), por: ADV }] },
    'c-antonio-carlos': { criado_em: em(-15, 14), resolucoes: [{ em: em(-10, 9, 30), por: ATD, motivo: 'duvida_respondida' }, { em: em(-3, 15), por: ATD, motivo: null }], avaliacoes: [{ nota: 2, comentario: 'Demorou para responder.', em: em(-10, 12), por: ATD }] },
    'c-ivone': { criado_em: em(-20, 8), resolucoes: [{ em: em(-8, 10), por: ADV, motivo: 'consulta_agendada' }] },
    'c-damiana': { criado_em: em(-30, 9), resolucoes: [{ em: em(-14, 17), por: ATD, motivo: 'andamento_informado' }], avaliacoes: [{ nota: 5, comentario: 'Atendimento excelente.', em: em(-14, 18), por: ATD }] },
    'c-audio': { criado_em: em(-1, 7) }, 'c-novo': { criado_em: em(0, 7, 47) },
  };
  for (const c of dados.contatos) Object.assign(c, { criado_em: '', resolucoes: [], avaliacoes: [], ...(extra[c.id] || {}) });
  // Chegadas: mais em dias úteis, das 8 às 19 h, com pico no fim da manhã.
  const chegadas = Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => {
    const util = d >= 1 && d <= 5;
    const base = h >= 8 && h <= 19 ? (h >= 10 && h <= 12 ? 6 : h >= 14 && h <= 17 ? 4 : 2) : h >= 20 && h <= 22 ? 1 : 0;
    return Math.max(0, Math.round(base * (util ? 1 : 0.3) + ((d * 7 + h * 3) % 3) - 1));
  }));
  const voltou = { 'c-antonio-carlos': [true, null] };
  const resolucoes = dados.contatos.flatMap((c) => c.resolucoes.map((r, i) => ({ contato: c.id, ...r, voltou: voltou[c.id]?.[i] ?? (Date.parse(r.em) > Date.parse(em(-1, 9)) ? null : false) }))).sort((a, b) => b.em.localeCompare(a.em));
  const eventos = Object.fromEntries(dados.contatos.map((c) => [c.id, [
    c.criado_em ? { em: c.criado_em, tipo: 'chegou', texto: 'Primeira mensagem' } : null,
    c.criado_em ? { em: new Date(Date.parse(c.criado_em) + 5 * 60_000).toISOString(), tipo: 'consentimento', texto: 'Autorizou o uso dos dados (LGPD)' } : null,
    c.motivo && c.motivo !== 'assumido' ? { em: new Date(Date.parse(c.criado_em || em(0, 8)) + 3_600_000).toISOString(), tipo: 'passou', motivo: c.motivo, urgente: Boolean(c.urgente), texto: 'Passou para uma pessoa' } : null,
    c.estado === 'equipe' ? { em: em(-1, 10), tipo: 'assumida', texto: `Assumida por ${c.com}` } : null,
    ...c.resolucoes.map((r) => ({ em: r.em, tipo: 'resolvida', motivo: r.motivo, por: r.por, texto: 'Resolvida' })),
    ...c.avaliacoes.map((a) => ({ em: a.em, tipo: 'avaliacao', nota: a.nota, texto: `Avaliou o atendimento: ${a.nota} de 5` })),
  ].filter(Boolean).sort((a, b) => a.em.localeCompare(b.em))]));
  // Tempos em minutos (item 139), no formato de resumoDeTempos: n, esperando, média e percentis.
  const tempos = {
    primeira_resposta: { n: 142, pendentes: 2, media: 9, p50: 1, p75: 3, p90: 18, p95: 64 },
    resposta_pessoa: { n: 23, pendentes: 2, media: 96, p50: 41, p75: 110, p90: 260, p95: 410 },
    resolucao: { n: 6, pendentes: 4, media: 2890, p50: 1500, p75: 4320, p90: 7200, p95: 7200 },
  };
  dados.relatorio_atendimento = { dias: 30, voltou_horas: 24, chegadas, resolucoes, eventos, tempos };
}

/** Campanhas fictícias do Marketing (mesmo formato do adv marketing; datas a partir de `hoje`). */
function marketingFicticio(hoje) {
  const dia = (n) => `${new Date(Date.parse(`${hoje}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)}T14:30:00.000Z`;
  const ana = 'Ana Ribeiro (fictício)';
  const campanhas = [
    campanhaFicticia({ id: `${dia(-1).slice(0, 10)}-mat-1`, servico: 'salario_maternidade', em: dia(-1), por: 'Bruno (fictício)', versao: 2,
      anuncios: [{ texto: 'O salário-maternidade é pago à segurada do INSS no nascimento, na adoção ou na guarda para adoção. Primeira consulta grátis! Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' }] }),
    campanhaFicticia({ id: `${dia(-7).slice(0, 10)}-bpc-1`, servico: 'bpc_loas', estado: 'pacote', em: dia(-6), por: ana, versao: 7, pacote: true, numero: '+55 11 90000-0000', verba: 5000,
      anuncios: [{ midia: true }, { midia: true, texto: 'Quem recebe o BPC/LOAS precisa manter o CadÚnico atualizado. A renda considerada é a de todas as pessoas que moram na casa. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' }] }),
    campanhaFicticia({ id: `${dia(-12).slice(0, 10)}-apos-1`, servico: 'aposentadoria', estado: 'descartada', em: dia(-12), por: ana, versao: 2 }),
  ];
  // A equipe do EMA já entregou na campanha de BPC (texto, peça do anúncio 1 e auditoria): só para ver a tela.
  const bpc = campanhas[1];
  const equipe = { [bpc.id]: { execucoes: [{ id: 'x-0000000000a1', campanha: bpc.id, tarefa: 'auditoria', anuncio: '', estado: 'concluida', por: ana, criada_em: dia(-6), custo_usd: 0.31, resumo: 'Gravei a auditoria: VEREDITO APROVADO.' }],
    entregas: { campanha: bpc.id, versao: bpc.versao, ...entregasDeArquivos(bpc, arquivosFicticiosDaEquipe(bpc), dia(-6)) } } };
  return { campanhas: campanhas.map(campanhaParaTela), opcoes: opcoesDoMarketing(), equipe };
}

export function montar() {
  const js = lerP('app.js');
  const folha = lerP('folha-md.js');
  const util = lerP('util.js');
  const icones = JSON.parse(lerP('icones.json'));
  const faltam = [...iconesObrigatorios(js + util)].filter((k) => !icones[k]);
  if (faltam.length) throw new Error(`ícones fora de icones.json (rode com --icones): ${faltam.join(', ')}`);
  const usados = [...candidatos(js + util)].filter((k) => icones[k]).sort();
  const sprite = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">'
    + usados.map((k) => `<symbol id="i-${k}" viewBox="0 0 24 24">${icones[k]}</symbol>`).join('') + '</svg>';
  const nomes = JSON.parse(lerP('nomes.json'));
  delete nomes._fonte;
  const dados = `window.ADV=${JSON.stringify({ dados: dadosComHash(), nomes, equipe: lerEquipe(path.join(AQUI, '..', '..', '..'), { versao: JSON.parse(fs.readFileSync(path.join(AQUI, '..', '..', '..', 'package.json'), 'utf8')).version }) }).replace(/</g, '\\u003c')};`;
  const csp = ["default-src 'none'", "style-src 'unsafe-inline'", `script-src ${[tema, dados, folha, util, js].map((s) => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`).join(' ')}`,
    "img-src data:", "base-uri 'none'", "form-action 'none'"].join('; ');
  const html = ler('modelo.html')
    .replace('/*CSP*/', () => csp).replace('/*TEMA*/', () => tema)
    .replace('/*TOKENS*/', () => lerP('tokens.css')).replace('/*ESTILO*/', () => lerP('estilo.css'))
    .replace('<!--SPRITE-->', () => sprite).replace('/*DADOS*/', () => dados).replace('/*FOLHA*/', () => folha).replace('/*UTIL*/', () => util).replace('/*APP*/', () => js);
  if (/\b(src|href)=["']https?:/i.test(html) || /@import|url\(\s*['"]?https?:/i.test(html)) throw new Error('recurso externo no protótipo');
  if (/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(js + folha + util)) throw new Error('HTML montado por texto no app (use textContent)');
  return html;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--icones')) {
    const cat = JSON.parse(fs.readFileSync(CATALOGO_CDS, 'utf8')).icones;
    const js = lerP('app.js');
    const util = lerP('util.js');
    const faltam = [...iconesObrigatorios(js + util)].filter((k) => !cat[k]);
    if (faltam.length) throw new Error(`ícones fora do catálogo do CDS: ${faltam.join(', ')}`);
    // Ícone que já está em icones.json e não existe no catálogo (ex.: bold, volume-x) fica: só o catálogo não basta.
    const atuais = JSON.parse(lerP('icones.json'));
    const sub = Object.fromEntries([...candidatos(js + util)].filter((k) => cat[k] || atuais[k]).sort().map((k) => [k, cat[k]?.s ?? atuais[k]]));
    fs.writeFileSync(path.join(PUBLICO, 'icones.json'), JSON.stringify(sub, null, 0).replace(/","/g, '",\n"') + '\n');
    console.log(`icones.json: ${Object.keys(sub).length} ícones`);
  }
  const html = montar();
  fs.writeFileSync(DESTINO, html);
  console.log(`index.html: ${(html.length / 1024).toFixed(1)} KB`);
}

/**
 * Modelos do plugin com uso fictício (item 198: "Usado N vezes" / "Ainda não usado") e o resumo do contrato dos casos
 * assinados (item 204: modelo, datas e se o PDF assinado está na pasta), no formato de `adv painel --web`.
 */
function modelosEContratosFicticios(dados) {
  const ids = listarModelos();
  const usos = [3, 0, 1, 7, 0, 2, 12, 0, 1];
  dados.modelos = ids;
  dados.modelos_detalhe = ids.map((id, i) => ({ id, grupo: id.split('/')[0], origem: i === 3 ? 'alterado' : 'plugin', etiquetas: i === 3 ? ['administrativo'] : [], arquivado: false, do_pacote: MODELOS_DO_PACOTE.includes(id), usos: usos[i % usos.length] }));
  const menos = (dias) => new Date(Date.parse(`${dados.hoje}T12:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);
  dados.casos.filter((c) => c.assinatura === 'assinado').forEach((c, i) => {
    const zapsign = i % 3 !== 2;
    c.contrato = { pacote_aprovado_em: menos(30 + i * 9), assinado_em: menos(28 + i * 9), documentos: i % 2 ? 5 : 4, envios: zapsign ? (i % 2 ? 5 : 4) : 0, assinados: zapsign ? (i % 2 ? 5 : 4) : 0, recusados: 0,
      enviado_em: zapsign ? menos(29 + i * 9) : '', sandbox: zapsign && i < 3, modelo: i % 4 === 3 ? 'contrato-honorarios-exito' : 'contrato-honorarios', pdf_assinado: zapsign && i !== 4 };
  });
}
