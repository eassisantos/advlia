// MODELOS DO ESCRITÓRIO (decisão do dono, 03/12/2026: modelos editáveis pelo painel; regras em modelos/pecas/LEIA-ME.md,
// "Modelos do escritório"; teste `modelos-escritorio`). O plugin traz os modelos (iguais para todos); o escritório
// edita uma cópia em <escritório>/modelos/<grupo>/<nome>.md, que passa a valer no lugar do original (o do plugin fica
// intacto: "Voltar ao original" sempre funciona e atualizar o plugin não apaga o do escritório). Também cria modelos
// próprios. Organização em modelos.json: etiquetas e arquivados. Cada gravação guarda a versão anterior em
// modelos/.versoes/ e vai para o historico.jsonl do escritório. Peças e pacotes já gerados não mudam: o caso guarda o
// texto do momento em que foi gerado.
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { CAMPOS_CLIENTE, listarCasos } from './caso.mjs';
import { registrarHistorico } from './historico.mjs';
import { ID_MODELO, PASTA_MODELOS, PASTA_MODELOS_ESCRITORIO, arquivoDoEscritorio, arquivoDoModelo, arquivoDoPlugin, listarModelos, semCabecalho } from './pecas.mjs';
import { DOCUMENTOS_DO_PACOTE } from './contratacao.mjs';

export const ARQUIVO_ORGANIZACAO = 'modelos.json';
export const PASTA_VERSOES = '.versoes';
export const LIMITE_TEXTO = 200 * 1024;
export const MAX_ETIQUETAS = 8;
/** Grupo dos modelos criados do zero pelo escritório (além dos grupos do plugin). */
export const GRUPO_DO_ESCRITORIO = 'escritorio';
/** Documentos do pacote de contratação: editam-se, não se arquivam (o pacote ficaria incompleto). */
export const MODELOS_DO_PACOTE = DOCUMENTOS_DO_PACOTE.map((d) => d.modelo);
/** Texto de partida do "Criar do zero" (título, campos de partida, fecho). */
export const TEXTO_DO_ZERO = '# TÍTULO DO DOCUMENTO\n\n{{cliente.nome}}, CPF {{cliente.cpf}}, residente em {{cliente.cidade_uf}}.\n\n## 1. Objeto\n\n[lacuna: escreva aqui]\n\n{{cliente.cidade_uf}}, {{hoje}}.\n\n{{escritorio.advogado}} · OAB {{escritorio.oab}}\n';

const raiz = (esc) => join(resolve(esc), PASTA_MODELOS_ESCRITORIO);
const exigirPor = (por) => { if (!String(por || '').trim()) throw new ErroAdv('Informe quem fez (--por "<nome>")'); return String(por).trim(); };
const exigirId = (modelo) => { if (!ID_MODELO.test(String(modelo))) throw new ErroAdv(`Modelo "${modelo}" inválido: use <grupo>/<nome>`); return String(modelo); };

export function lerOrganizacao(escritorio) {
  try { const o = JSON.parse(readFileSync(join(raiz(escritorio), ARQUIVO_ORGANIZACAO), 'utf8')); return { etiquetas: o.etiquetas || {}, arquivados: o.arquivados || [] }; }
  catch { return { etiquetas: {}, arquivados: [] }; }
}
function gravarOrganizacao(escritorio, o) {
  mkdirSync(raiz(escritorio), { recursive: true });
  const arq = join(raiz(escritorio), ARQUIVO_ORGANIZACAO);
  writeFileSync(`${arq}.tmp`, JSON.stringify(o, null, 2) + '\n');
  renameSync(`${arq}.tmp`, arq);
}
/** Guarda a versão atual do escritório antes de mudar ou apagar (modelos/.versoes/<grupo>/<nome>/<carimbo>.md). */
function guardarVersao(escritorio, modelo) {
  const atual = arquivoDoEscritorio(escritorio, modelo);
  if (!existsSync(atual)) return null;
  const dir = join(raiz(escritorio), PASTA_VERSOES, ...modelo.split('/'));
  mkdirSync(dir, { recursive: true });
  const base = new Date().toISOString().replace(/[:.]/g, '-');
  let destino = join(dir, `${base}.md`);
  for (let i = 2; existsSync(destino); i++) destino = join(dir, `${base}-${i}.md`);   // duas no mesmo milissegundo
  copyFileSync(atual, destino);
  return destino;
}

/** Campos `{{…}}` do texto e os que nenhum modelo do plugin nem o cadastro do cliente conhece (aviso, não erro). */
export function camposDoTexto(texto) {
  const campos = [...new Set([...String(texto).matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((m) => m[1]))];
  const conhecidos = new Set(catalogoDeCampos().flatMap((g) => g.campos));
  const desconhecidos = campos.filter((c) => !conhecidos.has(c) && !c.endsWith('.*') && !/^#|^\//.test(c));
  return { campos, desconhecidos };
}

let catalogo = null;
/**
 * Campos que o [+ Campo] oferece, por origem: tudo que os modelos do plugin usam, mais o cadastro inteiro do cliente.
 * Sem curinga (`cliente.*`) nem blocos (`{{#…}}`).
 */
export function catalogoDeCampos() {
  if (catalogo) return catalogo;
  const todos = new Set(CAMPOS_CLIENTE.map((c) => `cliente.${c}`));
  for (const m of listarModelos()) {
    for (const x of readFileSync(arquivoDoPlugin(m), 'utf8').matchAll(/\{\{\s*([^}#/]+?)\s*\}\}/g)) if (!x[1].includes('*')) todos.add(x[1]);
  }
  const GRUPOS = [['cliente', 'Do cliente'], ['caso', 'Do caso'], ['processo', 'Do processo'], ['contrato', 'Do contrato'], ['escritorio', 'Do escritório'],
    ['calculo', 'Do cálculo'], ['atrasados', 'Dos atrasados'], ['qualidade', 'Da qualidade de segurado'], ['bpc', 'Do BPC'], ['rural', 'Da prova rural'], ['maternidade', 'Do salário-maternidade']];
  const por = new Map(GRUPOS.map(([g, nome]) => [g, { grupo: g, nome, campos: [] }]));
  const outros = { grupo: 'outros', nome: 'Datas e outros', campos: [] };
  for (const c of [...todos].sort()) (por.get(c.split('.')[0]) || outros).campos.push(c);
  catalogo = [...por.values(), outros].filter((g) => g.campos.length);
  return catalogo;
}

/**
 * Quantas vezes cada modelo foi usado nos casos (item 198 do painel; LíderHub: "Usado N vezes"). Conta as peças e os
 * documentos gerados (adv/pecas/*.md e adv/contratos/*.md de cada caso) pela 1ª linha que o criarPeca grava
 * ("<!-- modelo: <id> …"). Lê só o começo de cada arquivo, nunca o texto da peça; ignora link simbólico.
 */
export function usoDosModelos(escritorio) {
  const usos = {};
  const buf = Buffer.alloc(160);
  for (const pasta of listarCasos(escritorio)) {
    for (const sub of ['pecas', 'contratos']) {
      const dir = join(pasta, 'adv', sub);
      let nomes = [];
      try { nomes = readdirSync(dir); } catch { continue; }
      for (const n of nomes) {
        if (!n.endsWith('.md')) continue;
        const arq = join(dir, n);
        try {
          if (!lstatSync(arq).isFile()) continue;
          const fd = openSync(arq, 'r');
          let lidos = 0;
          try { lidos = readSync(fd, buf, 0, buf.length, 0); } finally { closeSync(fd); }
          const m = /^<!-- modelo: ([a-z0-9-]+\/[a-z0-9-]+)[ \-]/.exec(buf.toString('utf8', 0, lidos));
          if (m) usos[m[1]] = (usos[m[1]] || 0) + 1;
        } catch { /* arquivo sumiu ou sem permissão: não conta */ }
      }
    }
  }
  return usos;
}

/** Catálogo para o painel: cada modelo com a origem, as etiquetas, se está arquivado, se é do pacote e quantas vezes foi usado. */
export function catalogoDeModelos(escritorio) {
  const org = lerOrganizacao(escritorio);
  const usos = usoDosModelos(escritorio);
  return listarModelos(escritorio).map((id) => {
    const a = arquivoDoModelo(id, escritorio);
    return { id, grupo: id.split('/')[0], origem: a?.origem || 'plugin', etiquetas: org.etiquetas[id] || [], arquivado: org.arquivados.includes(id), do_pacote: MODELOS_DO_PACOTE.includes(id), usos: usos[id] || 0 };
  });
}

/** Salva o texto do modelo no escritório (cria a cópia na 1ª vez). Devolve os campos e os desconhecidos. */
export function salvarModelo(escritorio, modelo, texto, { por }) {
  const quem = exigirPor(por);
  const id = exigirId(modelo);
  const t = String(texto ?? '').replace(/\r\n/g, '\n');
  if (!t.trim()) throw new ErroAdv('O modelo não pode ficar vazio');
  if (Buffer.byteLength(t) > LIMITE_TEXTO) throw new ErroAdv(`O modelo passa de ${LIMITE_TEXTO / 1024} KB`);
  if ((t.match(/\{\{/g) || []).length !== (t.match(/\}\}/g) || []).length) throw new ErroAdv('Há um campo aberto sem fechar: cada {{ precisa do seu }}');
  if (!arquivoDoModelo(id, escritorio)) throw new ErroAdv(`Modelo "${id}" não existe (crie com novo)`);
  const antes = arquivoDoModelo(id, escritorio);
  const textoAntes = semCabecalho(readFileSync(antes.arquivo, 'utf8'));
  if (textoAntes === t) return { modelo: id, mudou: false, ...camposDoTexto(t) };
  const versao = guardarVersao(escritorio, id);
  const arq = arquivoDoEscritorio(escritorio, id);
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(`${arq}.tmp`, t.endsWith('\n') ? t : `${t}\n`);
  renameSync(`${arq}.tmp`, arq);
  registrarHistorico(resolve(escritorio), { por: quem, acao: 'editar', alvo: `modelo ${id}`, motivo: antes.origem === 'plugin' ? 'primeira versão do escritório (o original do plugin fica intacto)' : '' });
  return { modelo: id, mudou: true, origem: existsSync(arquivoDoPlugin(id)) ? 'alterado' : 'escritorio', versao_anterior: Boolean(versao), ...camposDoTexto(t) };
}

/** Modelo novo do escritório: do zero ou a partir de outro (cópia; o original fica como está). */
export function novoModelo(escritorio, { grupo = GRUPO_DO_ESCRITORIO, nome, de = '', por }) {
  const quem = exigirPor(por);
  const slug = String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  if (!slug) throw new ErroAdv('Informe o nome do modelo (--nome "Contrato de honorários rural")');
  if (!/^[a-z]+$/.test(String(grupo))) throw new ErroAdv(`Grupo "${grupo}" inválido`);
  const id = `${grupo}/${slug}`;
  if (arquivoDoModelo(id, escritorio)) throw new ErroAdv(`Já existe o modelo ${id}: escolha outro nome`);
  let texto = TEXTO_DO_ZERO;
  if (de) {
    const origem = arquivoDoModelo(exigirId(de), escritorio);
    if (!origem) throw new ErroAdv(`Modelo de partida "${de}" não existe`);
    texto = semCabecalho(readFileSync(origem.arquivo, 'utf8'));
  }
  const arq = arquivoDoEscritorio(escritorio, id);
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(arq, texto.endsWith('\n') ? texto : `${texto}\n`, { flag: 'wx' });
  registrarHistorico(resolve(escritorio), { por: quem, acao: 'editar', alvo: `modelo ${id}`, motivo: de ? `novo, a partir de ${de}` : 'novo, do zero' });
  return { modelo: id, de: de || null };
}

/** Volta ao modelo do plugin: a versão do escritório vai para .versoes (dá para recuperar). Só para os alterados. */
export function voltarAoOriginal(escritorio, modelo, { por }) {
  const quem = exigirPor(por);
  const id = exigirId(modelo);
  const arq = arquivoDoEscritorio(escritorio, id);
  if (!existsSync(arq)) throw new ErroAdv(`O modelo ${id} não tem versão do escritório`);
  if (!existsSync(arquivoDoPlugin(id))) throw new ErroAdv(`O modelo ${id} é do escritório: não há original do plugin (arquive, se não quiser mais usar)`);
  guardarVersao(escritorio, id);
  rmSync(arq);
  registrarHistorico(resolve(escritorio), { por: quem, acao: 'restaurar', alvo: `modelo ${id}`, motivo: 'voltou ao original do plugin (a versão do escritório ficou em modelos/.versoes)' });
  return { modelo: id, origem: 'plugin' };
}

/** Etiquetas do modelo (até 8, cada uma até 30 caracteres). Lista vazia tira todas. */
export function etiquetarModelo(escritorio, modelo, etiquetas, { por }) {
  const quem = exigirPor(por);
  const id = exigirId(modelo);
  if (!arquivoDoModelo(id, escritorio)) throw new ErroAdv(`Modelo "${id}" não existe`);
  const lista = [...new Set([].concat(etiquetas || []).map((e) => String(e).replace(/\s+/g, ' ').trim()).filter(Boolean))];
  if (lista.length > MAX_ETIQUETAS) throw new ErroAdv(`No máximo ${MAX_ETIQUETAS} etiquetas por modelo`);
  if (lista.some((e) => e.length > 30)) throw new ErroAdv('Etiqueta com até 30 caracteres');
  const o = lerOrganizacao(escritorio);
  if (lista.length) o.etiquetas[id] = lista; else delete o.etiquetas[id];
  gravarOrganizacao(escritorio, o);
  registrarHistorico(resolve(escritorio), { por: quem, acao: 'editar', alvo: `modelo ${id}`, campo: 'etiquetas', para: lista.join(', ') });
  return { modelo: id, etiquetas: lista };
}

/** Arquiva (sai da lista e do "usar") ou restaura. Os documentos do pacote de contratação não se arquivam. */
export function arquivarModelo(escritorio, modelo, { por, restaurar = false }) {
  const quem = exigirPor(por);
  const id = exigirId(modelo);
  if (!arquivoDoModelo(id, escritorio)) throw new ErroAdv(`Modelo "${id}" não existe`);
  if (!restaurar && MODELOS_DO_PACOTE.includes(id)) throw new ErroAdv(`${id} faz parte do pacote de contratação: edite em vez de arquivar`);
  const o = lerOrganizacao(escritorio);
  o.arquivados = restaurar ? o.arquivados.filter((x) => x !== id) : [...new Set([...o.arquivados, id])];
  gravarOrganizacao(escritorio, o);
  registrarHistorico(resolve(escritorio), { por: quem, acao: restaurar ? 'restaurar' : 'excluir', alvo: `modelo ${id}`, motivo: restaurar ? 'saiu dos arquivados' : 'arquivado (sai da lista e do usar; restaura em Arquivados)' });
  return { modelo: id, arquivado: !restaurar };
}

/** Versões anteriores guardadas de um modelo (mais recente primeiro). */
export function versoesDoModelo(escritorio, modelo) {
  const dir = join(raiz(escritorio), PASTA_VERSOES, ...exigirId(modelo).split('/'));
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.md')).sort().reverse();
}
export { PASTA_MODELOS };
