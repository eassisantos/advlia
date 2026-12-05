// Organização dos documentos do caso: subpastas fixas por tipo, nome padrão (data_tipo_titular_detalhe), inventário
// (adv/documentos.json), duplicados por SHA-256, validade e checklist pelo benefício. Quem diz o que cada arquivo é (tipo,
// titular, data, legível) é o agente Organizador documental, em adv/classificacao-documentos.json; aqui só a parte
// mecânica. MOVE (nada é apagado): o inventário guarda o nome original e de onde veio. Fonte única: referencias/documentos.md
// (o teste `documentos` compara). Validade e checklist são POLÍTICA DO ESCRITÓRIO, salvo o CadÚnico (fonte abaixo).
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from 'node:fs';
import { basename, extname, join, relative, sep } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { paraDia } from '../nucleo/datas.mjs';
import { PARENTESCOS } from '../beneficios/bpc.mjs';
import { lerCaso, alterarCaso, gravarJson, lerJson, anotar } from './caso.mjs';
/** Caminho relativo sempre com "/" (no Windows o relative() usa "\\"; o que é guardado e comparado fica igual). */
const relPosix = (de, para) => relative(de, para).split(sep).join('/');

/** Subpastas de documentos/, na ordem. */
export const PASTAS_DOCUMENTOS = {
  recebidos: '00-recebidos', identificacao: '01-identificacao', residencia: '02-residencia', renda: '03-renda-e-familia',
  previdencia: '04-previdencia', saude: '05-saude', rural: '06-rural', contrato: '07-contrato-e-procuracao', conferir: '99-a-conferir',
};

/** Tipos de documento: [grupo (pasta), nome, validade em dias ou null]. `saude` é dado sensível (LGPD, art. 11). */
export const TIPOS_DOCUMENTO = {
  rg: ['identificacao', 'RG', null],
  cpf: ['identificacao', 'CPF', null],
  cnh: ['identificacao', 'CNH', null],
  certidao_nascimento: ['identificacao', 'certidão de nascimento', null],
  certidao_casamento: ['identificacao', 'certidão de casamento', null],
  certidao_obito: ['identificacao', 'certidão de óbito', null],
  declaracao_uniao: ['identificacao', 'declaração ou escritura de união estável', null],
  comprovante_residencia: ['residencia', 'comprovante de residência', 90],
  declaracao_residencia: ['residencia', 'declaração de residência', 90],
  cadunico: ['renda', 'folha resumo do CadÚnico', 730],
  contracheque: ['renda', 'contracheque', null],
  extrato_bancario: ['renda', 'extrato bancário', null],
  extrato_beneficio: ['renda', 'extrato de benefício', null],
  declaracao_renda: ['renda', 'declaração de renda', null],
  comprovante_despesa: ['renda', 'comprovante de despesa', null],
  cnis: ['previdencia', 'CNIS', null],
  ctps: ['previdencia', 'CTPS', null],
  ppp: ['previdencia', 'PPP', null],
  ltcat: ['previdencia', 'LTCAT', null],
  carta_inss: ['previdencia', 'carta do INSS', null],
  processo_administrativo: ['previdencia', 'processo administrativo', null],
  carne_contribuicao: ['previdencia', 'guia ou carnê de contribuição', null],
  laudo: ['saude', 'laudo médico', 180],
  exame: ['saude', 'exame', null],
  receita: ['saude', 'receita', null],
  atestado: ['saude', 'atestado', null],
  prova_rural: ['rural', 'prova rural', null],
  autodeclaracao_rural: ['rural', 'autodeclaração rural', null],
  contrato: ['contrato', 'contrato de honorários', null],
  procuracao: ['contrato', 'procuração', null],
  termo_lgpd: ['contrato', 'termo LGPD', null],
  declaracao_hipossuficiencia: ['contrato', 'declaração de hipossuficiência', null],
  outro: ['conferir', 'documento a conferir', null],
};
/** Fonte da validade que não é política: CadÚnico atualizado há no máximo 24 meses (Decreto 6.214/07, art. 12, § 2º; vigia). */
export const FONTE_VALIDADE = { cadunico: 'Decreto 6.214/07, art. 12, § 2º (redação do Decreto 12.534/2025), conferido em 2026-11-27' };

/** De quem é o documento: os parentescos do BPC e o instituidor (pensão por morte). */
export const TITULARES = [...PARENTESCOS, 'instituidor'];

/** O que o caso precisa ter, por benefício: cada item é uma lista de tipos que se substituem (basta um). */
const BASE = [['rg', 'cnh'], ['comprovante_residencia', 'declaracao_residencia']];
export const CHECKLIST = {
  aposentadoria: [...BASE, ['cnis'], ['ctps']],
  aposentadoria_especial: [...BASE, ['cnis'], ['ctps'], ['ppp']],
  aposentadoria_rural: [...BASE, ['cnis'], ['autodeclaracao_rural'], ['prova_rural']],
  bpc_loas: [...BASE, ['cadunico']],
  incapacidade: [...BASE, ['cnis'], ['laudo']],
  pensao_por_morte: [...BASE, ['certidao_obito'], ['cnis']],
  salario_maternidade: [...BASE, ['certidao_nascimento'], ['cnis']],
  auxilio_acidente: [...BASE, ['cnis'], ['laudo']],
  revisao: [...BASE, ['carta_inss'], ['cnis']],
  planejamento: [...BASE, ['cnis']],
  outro: [...BASE],
};

const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const IGNORAR = new Set(['LEIA-ME.md', '.gitkeep']);

/** Nome padrão: AAAA-MM-DD_tipo_titular[_detalhe].ext (data do documento ou, sem ela, a do recebimento). */
export function nomeDoArquivo({ data, tipo, titular, detalhe, ext }) {
  const partes = [data, tipo, sem(titular) || 'titular', sem(detalhe).slice(0, 40)].filter(Boolean);
  return `${partes.join('_')}${String(ext || '').toLowerCase()}`;
}

export const sha256 = (arquivo) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');

function arquivosEm(pasta, base) {
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta, { withFileTypes: true }).flatMap((n) => {
    const p = join(pasta, n.name);
    if (n.isDirectory()) return arquivosEm(p, base);
    return n.isFile() && !IGNORAR.has(n.name) ? [relPosix(base, p)] : [];
  });
}

const arqInventario = (pastaCaso) => join(pastaCaso, 'adv', 'documentos.json');

/** Nome de arquivo seguro para documentos/00-recebidos/: sem pasta, sem caractere de controle, até 120 caracteres. */
export function nomeRecebido(nome) {
  const ext = extname(String(nome || '')).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8);
  const base = basename(String(nome || ''), extname(String(nome || ''))).normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 110);
  return `${base || 'documento'}${ext}`;
}

/**
 * Junta um arquivo ao caso (painel: "Juntar ao caso", da conversa com a Lia): COPIA para documentos/00-recebidos/ com um
 * nome que não sobrescreve nenhum (sufixo -2, -3…) e anota no caso. O Organizador documental classifica depois.
 * Devolve { arquivo (relativo a documentos/), bytes, sha256, duplicado_de }.
 */
export function receberDocumento(pastaCaso, arquivo, { nome, por = '', hoje } = {}) {
  if (!existsSync(join(pastaCaso, 'caso.json'))) throw new ErroAdv(`Pasta sem caso.json: ${pastaCaso}`);
  if (!arquivo || !existsSync(arquivo) || !statSync(arquivo).isFile()) throw new ErroAdv(`Arquivo não encontrado: ${arquivo}`);
  const rec = join(pastaCaso, 'documentos', PASTAS_DOCUMENTOS.recebidos);
  mkdirSync(rec, { recursive: true });
  const pedido = nomeRecebido(nome || basename(arquivo));
  let n = pedido;
  for (let k = 2; existsSync(join(rec, n)); k++) n = pedido.replace(/(\.[^.]+)?$/, `-${k}$1`);
  const h = sha256(arquivo);
  const ja = lerInventario(pastaCaso).documentos.find((d) => d.sha256 === h)?.arquivo
    || listarParaOrganizar(pastaCaso).find((d) => d.sha256 === h)?.arquivo || '';
  copyFileSync(arquivo, join(rec, n));
  const r = { arquivo: `${PASTAS_DOCUMENTOS.recebidos}/${n}`, bytes: statSync(join(rec, n)).size, sha256: h, duplicado_de: ja };
  anotar(pastaCaso, { tipo: 'documento', texto: `Documento recebido pelo painel: ${r.arquivo}${ja ? ` (igual a ${ja})` : ''}`, por, ...(hoje ? { data: hoje } : {}) });
  return r;
}
export function lerInventario(pastaCaso) {
  return existsSync(arqInventario(pastaCaso)) ? lerJson(arqInventario(pastaCaso)) : { atualizado_em: '', documentos: [] };
}

/**
 * O que falta organizar: arquivos de documentos/ fora das subpastas de tipo (00-recebidos, a antiga recebidos/ e a raiz)
 * e que ainda não estão no inventário. Devolve [{ arquivo (relativo a documentos/), bytes, sha256, duplicado_de }].
 */
/**
 * De onde veio um arquivo do caso e quando chegou (item 196; LíderHub: "de onde veio"). `painel`: a anotação "Documento
 * recebido pelo painel" (envio pelo painel ou anexo da Lia juntado), com quem e quando; `whatsapp`: o nome que o
 * atendimento dá (AAAA-MM-DD-nome-<6 do id>.ext) ou o detalhe "whatsapp" do inventário; `pasta`: posto na pasta do caso
 * (à mão ou pelo SINCRONIZAR), com a data do arquivo. Nunca link público.
 */
export function origemDoArquivo(pastaCaso, arquivo, { original = '', detalhe = '' } = {}) {
  const nomes = [arquivo, original].filter(Boolean);
  let caso;
  try { caso = lerCaso(pastaCaso); } catch { caso = {}; }
  const nota = (caso.anotacoes || []).find((a) => a.tipo === 'documento' && nomes.some((n) => a.texto?.includes(`recebido pelo painel: ${n}`)));
  if (nota) return { origem: 'painel', por: nota.por || '', em: nota.data || '' };
  const base = basename(original || arquivo);
  const zap = /^(\d{4}-\d{2}-\d{2})-.+-[^-.]{6}\.[a-z0-9]{1,5}$/i.exec(base);
  if (detalhe === 'whatsapp' || (zap && (original || arquivo).startsWith(PASTAS_DOCUMENTOS.recebidos))) return { origem: 'whatsapp', por: '', em: zap?.[1] || '' };
  let em = '';
  try { em = statSync(join(pastaCaso, 'documentos', arquivo)).mtime.toISOString().slice(0, 10); } catch { /* sem data */ }
  return { origem: 'pasta', por: '', em };
}

/**
 * Quantos arquivos chegaram e falta organizar (fora das subpastas de tipo), sem ler o conteúdo: é o número que o
 * painel mostra a cada releitura (seção Documentos; decisão do dono, 03/12/2026). O detalhe é o listarParaOrganizar.
 */
export function contarParaOrganizar(pastaCaso) {
  const docs = join(pastaCaso, 'documentos');
  if (!existsSync(docs)) return 0;
  const organizadas = new Set(Object.entries(PASTAS_DOCUMENTOS).filter(([k]) => k !== 'recebidos').map(([, v]) => v));
  return arquivosEm(docs, docs).filter((f) => !organizadas.has(f.split('/')[0])).length;
}

/**
 * Documentos de todos os casos (seção Documentos › Todos): o inventário de cada caso e o que chegou sem organizar, sem
 * conteúdo. `casos`: [{ id, pasta, apelido }]. Cada item: caso, arquivo, tipo, nome do tipo, data, titular, legível,
 * validade vencida e de onde veio; os a organizar vêm com tipo "" e organizado false.
 */
export function documentosDoEscritorio(casos, { hoje } = {}) {
  const out = [];
  for (const c of casos) {
    let conf;
    try { conf = conferirDocumentos(c.pasta, { hoje }); } catch { continue; }
    const vencidos = new Set((conf.vencidos || []).map((v) => v.arquivo || v));
    for (const d of conf.inventario) out.push({ caso: c.id, apelido: c.apelido || c.id, arquivo: d.arquivo, tipo: d.tipo, nome: d.nome, data: d.data, titular: d.titular, legivel: d.legivel, duplicado: d.duplicado, vencido: vencidos.has(d.arquivo), origem: d.origem, em: d.em || d.organizado_em || '', organizado: true });
    for (const d of listarParaOrganizar(c.pasta)) out.push({ caso: c.id, apelido: c.apelido || c.id, arquivo: d.arquivo, tipo: '', nome: 'A organizar', data: '', titular: '', legivel: true, duplicado: Boolean(d.duplicado_de), vencido: false, origem: d.origem, em: d.em || '', organizado: false });
  }
  return out;
}

export function listarParaOrganizar(pastaCaso) {
  const docs = join(pastaCaso, 'documentos');
  const organizadas = new Set(Object.entries(PASTAS_DOCUMENTOS).filter(([k]) => k !== 'recebidos').map(([, v]) => v));
  const inv = lerInventario(pastaCaso);
  const porHash = new Map(inv.documentos.map((d) => [d.sha256, d.arquivo]));
  return arquivosEm(docs, docs)
    .filter((f) => !organizadas.has(f.split('/')[0]))
    .sort()
    .map((arquivo) => {
      const h = sha256(join(docs, arquivo));
      const r = { arquivo, bytes: statSync(join(docs, arquivo)).size, sha256: h, duplicado_de: porHash.get(h) || '', ...origemDoArquivo(pastaCaso, arquivo) };
      if (!porHash.has(h)) porHash.set(h, arquivo);
      return r;
    });
}

function validar(c) {
  if (!TIPOS_DOCUMENTO[c.tipo]) throw new ErroAdv(`Tipo de documento "${c.tipo}" desconhecido em ${c.arquivo}`, { tipos: Object.keys(TIPOS_DOCUMENTO) });
  if (c.titular && !TITULARES.includes(c.titular)) throw new ErroAdv(`Titular "${c.titular}" desconhecido em ${c.arquivo}`, { titulares: TITULARES });
  if (c.data && !/^\d{4}-\d{2}-\d{2}$/.test(c.data)) throw new ErroAdv(`Data "${c.data}" fora do formato AAAA-MM-DD em ${c.arquivo}`);
}

/**
 * Aplica a classificação do Organizador: move cada arquivo para a subpasta do tipo com o nome padrão e registra no
 * inventário. Duplicado (mesmo SHA-256 de um já organizado) vai para 99-a-conferir/duplicados/. Tipo "outro" vai para
 * 99-a-conferir/. Com `seco`, só devolve o plano. `classificacoes`: [{ arquivo, tipo, titular, data, detalhe, legivel }].
 */
export function organizarDocumentos(pastaCaso, classificacoes, { hoje, seco = false } = {}) {
  const docs = join(pastaCaso, 'documentos');
  const pendentes = new Map(listarParaOrganizar(pastaCaso).map((p) => [p.arquivo, p]));
  const inv = lerInventario(pastaCaso);
  const hashes = new Map(inv.documentos.map((d) => [d.sha256, d.arquivo]));
  const usados = new Set(arquivosEm(docs, docs));
  const plano = [];
  for (const c of classificacoes) {
    const p = pendentes.get(c.arquivo);
    if (!p) { plano.push({ arquivo: c.arquivo, acao: 'ignorado', motivo: 'não está entre os arquivos a organizar' }); continue; }
    validar(c);
    const ext = extname(c.arquivo);
    const duplicado = hashes.get(p.sha256);
    const [grupo] = TIPOS_DOCUMENTO[c.tipo];
    const pasta = duplicado ? join(PASTAS_DOCUMENTOS.conferir, 'duplicados') : PASTAS_DOCUMENTOS[grupo];
    let nome = nomeDoArquivo({ data: c.data || hoje, tipo: c.tipo, titular: c.titular || 'requerente', detalhe: c.detalhe, ext });
    for (let n = 2; usados.has(join(pasta, nome)); n++) nome = nomeDoArquivo({ data: c.data || hoje, tipo: c.tipo, titular: c.titular || 'requerente', detalhe: `${c.detalhe || ''} ${n}`, ext });
    const destino = join(pasta, nome);
    usados.add(destino);
    hashes.set(p.sha256, destino);
    plano.push({ arquivo: c.arquivo, acao: duplicado ? 'duplicado' : 'mover', destino, duplicado_de: duplicado || '' });
    if (seco) continue;
    mkdirSync(join(docs, pasta), { recursive: true });
    renameSync(join(docs, c.arquivo), join(docs, destino));
    inv.documentos.push({
      arquivo: destino, original: c.arquivo, tipo: c.tipo, titular: c.titular || 'requerente', data_documento: c.data || '',
      detalhe: c.detalhe || '', legivel: c.legivel !== false, sensivel: grupo === 'saude', sha256: p.sha256, organizado_em: hoje,
      ...(duplicado ? { duplicado_de: duplicado } : {}),
    });
  }
  if (!seco && plano.some((x) => x.acao !== 'ignorado')) {
    inv.atualizado_em = hoje;
    gravarJson(arqInventario(pastaCaso), inv);
  }
  return { seco, plano, faltam_classificar: [...pendentes.keys()].filter((a) => !classificacoes.some((c) => c.arquivo === a)) };
}

/**
 * Confere o caso: o que falta pelo checklist do benefício (só documentos legíveis e não duplicados do requerente contam),
 * o que venceu e o que está ilegível. Com `gravar`, acrescenta o que falta a `documentos_pendentes` e tira o que o ADV
 * tinha posto antes e chegou (marcados em `documentos_pendentes_adv`); pendências escritas pela equipe ficam.
 */
export function conferirDocumentos(pastaCaso, { hoje, gravar = false } = {}) {
  const caso = lerCaso(pastaCaso);
  const inv = lerInventario(pastaCaso);
  const validos = inv.documentos.filter((d) => d.legivel && !d.duplicado_de);
  const doRequerente = validos.filter((d) => d.titular === 'requerente');
  const lista = CHECKLIST[caso.beneficio_alvo] || CHECKLIST.outro;
  const faltam = lista.filter((alts) => !alts.some((t) => doRequerente.some((d) => d.tipo === t))).map((alts) => alts.map((t) => TIPOS_DOCUMENTO[t][1]).join(' ou '));
  const vencidos = validos.flatMap((d) => {
    const dias = TIPOS_DOCUMENTO[d.tipo]?.[2];
    if (!dias || !d.data_documento) return [];
    const idade = paraDia(hoje) - paraDia(d.data_documento);
    return idade > dias ? [{ arquivo: d.arquivo, tipo: d.tipo, nome: TIPOS_DOCUMENTO[d.tipo][1], data: d.data_documento, idade, limite: dias }] : [];
  });
  const ilegiveis = inv.documentos.filter((d) => !d.legivel).map((d) => ({ arquivo: d.arquivo, nome: TIPOS_DOCUMENTO[d.tipo]?.[1] || d.tipo }));
  const a_conferir = inv.documentos.filter((d) => d.arquivo.startsWith(PASTAS_DOCUMENTOS.conferir)).map((d) => d.arquivo);
  const pedidos = [...faltam, ...vencidos.map((v) => `${v.nome} atualizado (o de ${v.data.split('-').reverse().join('/')} passou de ${v.limite} dias)`), ...ilegiveis.map((i) => `${i.nome} legível (reenviar)`)];
  if (gravar) {
    alterarCaso(pastaCaso, (c) => {
      const antes = new Set(c.documentos_pendentes_adv || []);
      const daEquipe = (c.documentos_pendentes || []).filter((x) => !antes.has(x));
      c.documentos_pendentes = [...new Set([...daEquipe, ...pedidos])];
      c.documentos_pendentes_adv = pedidos;
    });
  }
  // Lista do que está na pasta (o painel web mostra na aba Documentos): sem conteúdo, só o que o inventário já diz.
  const inventario = inv.documentos.map((d) => ({ ...origemDoArquivo(pastaCaso, d.arquivo, { original: d.original, detalhe: d.detalhe }), organizado_em: d.organizado_em || '', arquivo: d.arquivo, tipo: d.tipo, nome: TIPOS_DOCUMENTO[d.tipo]?.[1] || d.tipo, data: d.data_documento || '', titular: d.titular || '', legivel: d.legivel !== false, duplicado: Boolean(d.duplicado_de) }));
  return { caso: caso.id, beneficio: caso.beneficio_alvo, documentos: inv.documentos.length, faltam, vencidos, ilegiveis, a_conferir, pedidos, inventario, gravado: gravar };
}
