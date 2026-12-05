// Modelos de peça: lista, preenche os campos {{…}} com o caso e as calculadoras, e confere marcadores restantes.
// Gramática dos marcadores em `modelos/pecas/LEIA-ME.md`. Fonte única dos marcadores: MARCADORES_PENDENTES (caso.mjs).
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ErroAdv } from '../nucleo/erro.mjs';
import { lerCaso, lerJson, MARCADORES_PENDENTES } from './caso.mjs';
import { hojeLocal } from '../nucleo/datas.mjs';

export { MARCADORES_PENDENTES };

export const PASTA_MODELOS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'modelos', 'pecas');
/**
 * Modelos do escritório (decisão do dono, 03/12/2026: modelos editáveis pelo painel; regras em modelos/pecas/LEIA-ME.md,
 * "Modelos do escritório"): <escritório>/modelos/<grupo>/<nome>.md. Quando existe, vale no lugar do modelo do plugin
 * (que fica intacto); também guarda os modelos criados pelo escritório. Organização em modelos.json (etiquetas,
 * arquivados).
 */
export const PASTA_MODELOS_ESCRITORIO = 'modelos';
export const ID_MODELO = /^[a-z]+\/[a-z0-9-]+$/;
/** Arquivo do modelo no plugin (pode não existir). */
export const arquivoDoPlugin = (modelo) => (modelo.startsWith('documentos/') ? join(PASTA_MODELOS, '..', `${modelo}.md`) : join(PASTA_MODELOS, `${modelo}.md`));
/** Arquivo do modelo no escritório (pode não existir). */
export const arquivoDoEscritorio = (escritorio, modelo) => join(escritorio, PASTA_MODELOS_ESCRITORIO, ...modelo.split('/')) + '.md';
/** O arquivo que vale: o do escritório, se houver; senão o do plugin. Devolve { arquivo, origem } ou null. */
export function arquivoDoModelo(modelo, escritorio = '') {
  if (!ID_MODELO.test(String(modelo))) return null;
  if (escritorio) { const e = arquivoDoEscritorio(escritorio, modelo); if (existsSync(e)) return { arquivo: e, origem: existsSync(arquivoDoPlugin(modelo)) ? 'alterado' : 'escritorio' }; }
  const p = arquivoDoPlugin(modelo);
  return existsSync(p) ? { arquivo: p, origem: 'plugin' } : null;
}
/** O modelo está arquivado pelo escritório? (modelos.json; quem grava é lib/escritorio/modelos-escritorio.mjs) */
export function modeloArquivado(escritorio, modelo) {
  try { return JSON.parse(readFileSync(join(escritorio, PASTA_MODELOS_ESCRITORIO, 'modelos.json'), 'utf8')).arquivados?.includes(modelo) || false; } catch { return false; }
}
/** Escritório de uma pasta de caso (<escritório>/casos/<id>). */
const escritorioDoCaso = (pasta) => dirname(dirname(pasta));
/** JSON da pasta adv/ que podem ser usados nos campos (gerados pelos comandos com --gravar). */
export const FONTES_DE_CAMPOS = ['bpc', 'rural', 'maternidade', 'atrasados', 'calculo', 'vinculos', 'qualidade'];

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const dataPorExtenso = (iso) => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };
const RE_MONETARIO = /(valor|total|renda|per_capita|limite|minimo|corrigido|principal|honorarios|rmi|salario_de_beneficio|vencidas|vincendas_12|deducoes_saude|renda_bruta|liquido_cliente)[a-z_]*$/;
const brl = (n) => `R$ ${Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Lista os modelos como 'beneficio/peca' (do plugin e, com `escritorio`, os criados pelo escritório). */
export function listarModelos(escritorio = '') {
  const lista = new Set();
  const docs = join(PASTA_MODELOS, '..', 'documentos');
  if (existsSync(docs)) for (const f of readdirSync(docs).filter((x) => x.endsWith('.md'))) lista.add(`documentos/${f.replace(/\.md$/, '')}`);
  for (const grupo of readdirSync(PASTA_MODELOS)) {
    const dir = join(PASTA_MODELOS, grupo);
    if (!statSync(dir).isDirectory()) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) lista.add(`${grupo}/${f.replace(/\.md$/, '')}`);
  }
  const raiz = escritorio ? join(escritorio, PASTA_MODELOS_ESCRITORIO) : '';
  if (raiz && existsSync(raiz)) {
    for (const grupo of readdirSync(raiz)) {
      if (grupo.startsWith('.') || !/^[a-z]+$/.test(grupo)) continue;
      const dir = join(raiz, grupo);
      if (!statSync(dir).isDirectory()) continue;
      for (const f of readdirSync(dir).filter((x) => /^[a-z0-9-]+\.md$/.test(x))) lista.add(`${grupo}/${f.replace(/\.md$/, '')}`);
    }
  }
  return [...lista].sort();
}

/** Formata um valor para a peça conforme o nome do campo. */
export function formatar(caminho, valor) {
  if (valor == null || valor === '') return null;
  if (Array.isArray(valor)) return valor.map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v))).join('; ');
  if (typeof valor === 'object') {
    // tempo {anos, meses, dias} por extenso
    if (['anos', 'meses', 'dias'].every((k) => typeof valor[k] === 'number')) {
      const p = (n, s, pl) => `${n} ${n === 1 ? s : pl}`;
      return `${p(valor.anos, 'ano', 'anos')}, ${p(valor.meses, 'mês', 'meses')} e ${p(valor.dias, 'dia', 'dias')}`;
    }
    return null;
  }
  if (typeof valor === 'boolean') return valor ? 'sim' : 'não';
  const folha = caminho.split('.').at(-1);
  if (typeof valor === 'number' && RE_MONETARIO.test(folha)) return brl(valor);
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) { const [a, m, d] = valor.split('-'); return `${d}/${m}/${a}`; }
  if (typeof valor === 'number') return valor.toLocaleString('pt-BR');
  return String(valor);
}

const obter = (obj, caminho) => caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

/** Monta o contexto de campos de um caso. */
export function contextoDoCaso(pasta, config = {}, data = hojeLocal()) {
  const caso = lerCaso(pasta);
  const judicial = (caso.processos || []).find((p) => p.tipo === 'judicial');
  const administrativo = (caso.processos || []).find((p) => p.tipo === 'administrativo');
  const ctx = {
    cliente: caso.cliente || {},
    contrato: caso.contrato || {},
    caso: { id: caso.id, apelido: caso.apelido, beneficio_alvo: caso.beneficio_alvo, fase: caso.fase },
    processo: { numero: judicial?.numero, nb: administrativo?.numero },
    escritorio: { oab: (config.oabs || []).map((o) => `${o.numero}/${o.uf}`).join(', '), advogado: config.advogado || '' },
    hoje: dataPorExtenso(data),
  };
  for (const nome of FONTES_DE_CAMPOS) {
    const arq = join(pasta, 'adv', `${nome}.json`);
    if (existsSync(arq)) ctx[nome] = lerJson(arq);
  }
  ctx.der = ctx.vinculos?.der || undefined;
  if (ctx.bpc) Object.assign(ctx.bpc, textosDoBpc(ctx.bpc));
  return ctx;
}

const NOMES_PARENTESCO = {
  requerente: 'o(a) requerente', conjuge: 'cônjuge', companheiro: 'companheiro(a)', pai: 'pai', mae: 'mãe', padrasto: 'padrasto',
  madrasta: 'madrasta', irmao: 'irmão(ã)', filho: 'filho(a)', enteado: 'enteado(a)', menor_tutelado: 'menor tutelado(a)',
  avo: 'avô(ó)', neto: 'neto(a)', tio: 'tio(a)', sobrinho: 'sobrinho(a)', primo: 'primo(a)', genro_nora: 'genro/nora',
  sogro: 'sogro(a)', cunhado: 'cunhado(a)', outro: 'outra pessoa',
};
const lista = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`);
const TIPOS_RENDA_TEXTO = { beneficio_previdenciario: 'benefício previdenciário', bpc: 'BPC', estagio: 'bolsa de estágio', aprendiz: 'contrato de aprendizagem', barragem: 'auxílio por rompimento de barragem', auxilio_inclusao: 'auxílio-inclusão' };

/** Textos prontos do BPC para a peça: grupo, quem ficou fora e rendas excluídas. */
export function textosDoBpc(b) {
  const porId = Object.fromEntries((b.grupo || []).map((g) => [g.id, g.parentesco]));
  const fora = (b.fora_do_grupo || []).map((f) => `${NOMES_PARENTESCO[f.parentesco] || f.parentesco} (${f.motivo})`);
  const excluidas = (b.rendas || []).filter((r) => !r.computada).map((r) => `${TIPOS_RENDA_TEXTO[r.tipo] || r.tipo} de ${brl(r.valor)} recebido por ${NOMES_PARENTESCO[porId[r.membro]] || r.membro} — ${r.motivo}`);
  return {
    grupo_texto: lista((b.grupo || []).map((g) => NOMES_PARENTESCO[g.parentesco] || g.parentesco)),
    fora_texto: fora.length ? lista(fora) : 'ninguém',
    excluidas_texto: excluidas.length ? lista(excluidas) : 'nenhuma renda excluída',
  };
}

/** Substitui {{campo}}; o que não tiver valor vira [lacuna: campo]. */
export function preencher(texto, ctx) {
  const preenchidos = [];
  const lacunas = [];
  const saida = texto.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, caminho) => {
    const v = caminho === 'hoje' ? ctx.hoje : formatar(caminho, obter(ctx, caminho));
    if (v == null) { lacunas.push(caminho); return `[lacuna: ${caminho}]`; }
    preenchidos.push(caminho);
    return v;
  });
  return { texto: saida, preenchidos: [...new Set(preenchidos)], lacunas: [...new Set(lacunas)] };
}

/**
 * Tira o cabeçalho de instruções do modelo: título opcional ("# Modelo: …"), o bloco de citação ("> …", com linhas em
 * branco entre parágrafos) e o separador "---" logo depois. A peça começa no primeiro conteúdo depois disso.
 */
export function semCabecalho(texto) {
  const linhas = texto.split('\n');
  let i = 0;
  const pular = () => { while (i < linhas.length && linhas[i].trim() === '') i++; };
  pular();
  const inicio = i;
  if (/^#\s/.test(linhas[i] || '')) {
    let k = i + 1;
    while (k < linhas.length && linhas[k].trim() === '') k++;
    if ((linhas[k] || '').startsWith('>')) i = k;
  }
  if (!(linhas[i] || '').startsWith('>')) return linhas.slice(inicio).join('\n');
  while (i < linhas.length && (linhas[i].startsWith('>') || (linhas[i].trim() === '' && (linhas.slice(i).find((l) => l.trim() !== '') || '').startsWith('>')))) i++;
  pular();
  if (/^-{3,}\s*$/.test(linhas[i] || '')) { i++; pular(); }
  return linhas.slice(i).join('\n');
}

/** Texto de um modelo (sem o cabeçalho) e os campos `{{…}}` que ele usa, para a prévia. Só leitura. */
export function verModelo(modelo, { escritorio = '' } = {}) {
  if (!ID_MODELO.test(String(modelo))) throw new ErroAdv(`Modelo "${modelo}" inválido: use <grupo>/<peça> (adv peca modelos)`);
  const a = arquivoDoModelo(modelo, escritorio);
  if (!a) throw new ErroAdv(`Modelo "${modelo}" não existe`, { modelos: listarModelos(escritorio) });
  const texto = semCabecalho(readFileSync(a.arquivo, 'utf8'));
  const campos = [...new Set([...texto.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((m) => m[1]))];
  return { modelo, texto, campos, origem: a.origem };
}

/** Cria a peça no caso a partir de um modelo. */
export function criarPeca(pasta, modelo, { config = {}, nome, data = hojeLocal() } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data)) || Number.isNaN(Date.parse(data))) throw new ErroAdv(`Data inválida "${data}": use AAAA-MM-DD`);
  const ehDocumento = modelo.startsWith('documentos/');
  // O do escritório vale no lugar do plugin (modelos editáveis pelo painel). Arquivado não se usa: restaure antes.
  if (modeloArquivado(escritorioDoCaso(pasta), modelo)) throw new ErroAdv(`O modelo ${modelo} está arquivado: restaure em Casos › Modelos › Arquivados antes de usar`);
  const achado = arquivoDoModelo(modelo, escritorioDoCaso(pasta));
  if (!achado) throw new ErroAdv(`Modelo "${modelo}" não existe`, { modelos: listarModelos(escritorioDoCaso(pasta)) });
  const arqModelo = achado.arquivo;
  const ctx = contextoDoCaso(pasta, config, data);
  const bruto = readFileSync(arqModelo, 'utf8');
  const { texto, preenchidos, lacunas } = preencher(semCabecalho(bruto), ctx);
  // Nome: <peça>-<data>.md (referencias/caso.md), sem o grupo do benefício; --nome troca a parte <peça>.
  const destino = join(pasta, 'adv', ehDocumento ? 'contratos' : 'pecas', `${nome || modelo.split('/').at(-1)}-${data}.md`);
  if (existsSync(destino)) throw new ErroAdv(`Já existe ${relative(pasta, destino)}: use --nome para outra versão`);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, `<!-- modelo: ${modelo}${achado.origem === 'plugin' ? '' : ` (versão do escritório, ${achado.origem})`} · gerado em ${data} · o advogado revisa e assina -->\n\n${texto}`);
  return { destino, preenchidos, lacunas, pendentes: marcadoresPendentes(texto), origem: achado.origem };
}

/** Conta os marcadores que ainda precisam ser resolvidos. */
export function marcadoresPendentes(texto) {
  const r = {};
  for (const { re, nome } of MARCADORES_PENDENTES) {
    const n = (texto.match(re) || []).length;
    if (n) r[nome] = n;
  }
  return r;
}

/**
 * Versões das peças e dos documentos de contratação do caso (item 181; LíderHub: seletor de versões). Cada peça é o nome
 * sem a data (`<peça>-AAAA-MM-DD.md`); as versões vêm da mais nova para a mais antiga, com quando e o modelo de partida.
 * A aprovada é a que tem o SHA-256 gravado numa aprovação da advogada (portão ou pacote de contratação).
 */
/** SHA-256 de tudo o que a advogada aprovou no caso (portões e pacote de contratação) → quem, quando e em quê. */
export function hashesAprovados(caso) {
  const aprovados = new Map();
  for (const a of caso.aprovacoes || []) for (const f of a.arquivos || []) aprovados.set(f.sha256, { por: a.por, em: a.em || a.data, tipo: `portão ${a.portao}` });
  for (const f of caso.contrato?.pacote_arquivos || []) aprovados.set(f.sha256, { por: caso.contrato.pacote_aprovado_por, em: caso.contrato.pacote_aprovado_em, tipo: 'pacote de contratação' });
  return aprovados;
}
export function versoesDasPecas(pasta, caso = lerCaso(pasta)) {
  const aprovados = hashesAprovados(caso);
  const grupos = {};
  for (const sub of ['pecas', 'contratos']) {
    const dir = join(pasta, 'adv', sub);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.md') && !/^notas?-/.test(x))) {
      const rel = `adv/${sub}/${f}`;
      const bytes = readFileSync(join(dir, f));
      const sha = createHash('sha256').update(bytes).digest('hex');
      const cab = /^<!-- modelo: ([^ ]+)(?: \(versão do escritório, (\w+)\))? · gerado em (\d{4}-\d{2}-\d{2})/.exec(bytes.toString('utf8', 0, 240));
      const peca = f.replace(/\.md$/, '').replace(/-\d{4}-\d{2}-\d{2}(?:-.+)?$/, '');
      const ap = aprovados.get(sha);
      (grupos[`${sub}/${peca}`] ||= []).push({ arquivo: rel, alterado_em: statSync(join(dir, f)).mtime.toISOString(), gerado_em: cab?.[3] || '', modelo: cab?.[1] || '', ...(cab?.[2] ? { modelo_do_escritorio: true } : {}), sha256: sha,
        aprovada: ap ? { por: ap.por || '', em: ap.em || '', tipo: ap.tipo } : null });
    }
  }
  return Object.entries(grupos).map(([chave, versoes]) => {
    versoes.sort((a, b) => b.alterado_em.localeCompare(a.alterado_em));
    versoes.forEach((v, i) => { v.numero = versoes.length - i; });
    const [tipo, peca] = chave.split('/');
    return { peca, tipo: tipo === 'contratos' ? 'contratacao' : 'peca', versoes };
  }).sort((a, b) => a.peca.localeCompare(b.peca));
}
