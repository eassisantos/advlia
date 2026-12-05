// SINCRONIZAR: procura casos fora da pasta do escritório, só nas pastas que a advogada escolheu (config busca_casos).
// Acha (1) casos do ADV (pasta com caso.json) e (2) pastas de cliente montadas à mão, com o nome do beneficiário e o
// benefício no nome da pasta ("Joana Silva - BPC deficiência") e documentos dentro. Só lista: importar é um a um, pela
// advogada. Importar MOVE para o escritório (nada é apagado): o caso do ADV vai inteiro para casos/; a pasta de cliente
// vira um caso novo com a pasta padrão e os arquivos em documentos/00-recebidos/ (o Organizador documental classifica).
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve, sep } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { criarCaso, anotar, atualizarCampos, pastaPadrao, BENEFICIOS } from './caso.mjs';

/** Pastas nunca percorridas (segredos, backups, código, caches, a pasta das chaves). */
export const PASTAS_IGNORADAS = new Set(['node_modules', '.git', 'segredos', 'backups', 'chaves', '.cache', '.config', '.local', 'snap', 'Trash', '.Trash']);
export const PROFUNDIDADE = 4;
const EXT_DOCUMENTO = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.heic', '.webp', '.doc', '.docx', '.odt', '.txt', '.tif', '.tiff']);

/** Palavras no nome da pasta → benefício do ADV (a primeira que casar). */
export const BENEFICIO_PELO_NOME = [
  [/\b(bpc|loas)\b/, 'bpc_loas'],
  [/\b(maternidade)\b/, 'salario_maternidade'],
  [/\b(pens[aã]o)\b/, 'pensao_por_morte'],
  [/\b(aux[ií]lio[- ]acidente)\b/, 'auxilio_acidente'],
  [/\b(aux[ií]lio|incapacidade|invalidez|doen[cç]a)\b/, 'incapacidade'],
  [/\b(especial)\b/, 'aposentadoria_especial'],
  [/\b(rural|h[ií]brida)\b/, 'aposentadoria_rural'],
  [/\b(revis[aã]o)\b/, 'revisao'],
  [/\b(planejamento)\b/, 'planejamento'],
  [/\b(aposentadoria|inss)\b/, 'aposentadoria'],
];

/** Palavras que marcam o benefício no nome da pasta (o nome do cliente vem antes delas). */
const PALAVRAS_DE_BENEFICIO = new Set(['bpc', 'loas', 'salario', 'maternidade', 'aposentadoria', 'auxilio', 'pensao', 'inss', 'rural', 'hibrida', 'especial', 'revisao', 'incapacidade', 'invalidez', 'doenca', 'planejamento', 'beneficio']);
const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Lê o nome de uma pasta de cliente: { nome, beneficio, detalhe } ou null se não parece pasta de cliente. */
export function lerNomeDaPasta(nomePasta) {
  const n = sem(nomePasta).replace(/[_]+/g, ' ');
  const achado = BENEFICIO_PELO_NOME.find(([re]) => re.test(n));
  if (!achado) return null;
  const [re, beneficio] = achado;
  const partes = String(nomePasta).replace(/[_]+/g, ' ').split(/\s*[-–—|+]\s*|\s{2,}/).map((x) => x.trim()).filter(Boolean);
  // o nome do beneficiário: a primeira parte sem a palavra do benefício
  let nome = (partes.find((p) => !re.test(sem(p))) || '').replace(/\b(bpc|loas|inss)\b/gi, '').trim();
  if (!nome) {
    // sem separador ("Lia Costa salário maternidade"): as palavras antes da primeira palavra de benefício
    const palavras = String(nomePasta).replace(/[_]+/g, ' ').split(/\s+/);
    const i = palavras.findIndex((w) => PALAVRAS_DE_BENEFICIO.has(sem(w).replace(/[^a-z]/g, '')));
    nome = i > 0 ? palavras.slice(0, i).join(' ') : '';
  }
  if (!nome || nome.split(/\s+/).length > 6) return null;
  const resto = partes.filter((p) => p !== nome).join(' ');
  const detalhe = sem(resto).replace(re, ' ').replace(/\b(bpc|loas|inss|aposentadoria|beneficio)\b/g, ' ').replace(/\s+/g, ' ').trim();
  return { nome, beneficio, detalhe };
}

function arquivosDe(pasta) {
  try { return readdirSync(pasta, { withFileTypes: true }); } catch { return []; }
}

/**
 * Procura nas `pastas` (fora do `escritorio`). Devolve [{ tipo: 'caso_adv'|'pasta_cliente', pasta, ... }].
 * caso_adv: { id, apelido, etapa }. pasta_cliente: { nome, beneficio, detalhe, documentos }.
 */
export function procurarCasos({ escritorio = '', pastas = [], profundidade = PROFUNDIDADE } = {}) {
  const esc = escritorio ? resolve(escritorio) : '';
  const achados = [];
  const vistos = new Set();
  const andar = (dir, nivel) => {
    const real = resolve(dir);
    if (vistos.has(real) || (esc && (real === esc || real.startsWith(esc + sep)))) return;
    vistos.add(real);
    const itens = arquivosDe(real);
    if (itens.some((x) => x.isFile() && x.name === 'caso.json')) {
      try {
        const c = JSON.parse(readFileSync(join(real, 'caso.json'), 'utf8'));
        if (c?.id && c?.etapa) { achados.push({ tipo: 'caso_adv', pasta: real, id: c.id, apelido: c.apelido || c.id, etapa: c.etapa }); return; }
      } catch { /* caso.json estranho: segue procurando */ }
    }
    const docs = itens.filter((x) => x.isFile() && EXT_DOCUMENTO.has(extname(x.name).toLowerCase()));
    const leitura = nivel > 0 ? lerNomeDaPasta(basename(real)) : null;
    if (leitura && (docs.length || itens.some((x) => x.isDirectory()))) {
      const total = contarDocumentos(real);
      if (total) { achados.push({ tipo: 'pasta_cliente', pasta: real, ...leitura, documentos: total }); return; }
    }
    if (nivel >= profundidade) return;
    for (const x of itens) {
      if (!x.isDirectory() || x.name.startsWith('.') || PASTAS_IGNORADAS.has(x.name)) continue;
      andar(join(real, x.name), nivel + 1);
    }
  };
  for (const p of pastas) if (existsSync(p)) andar(p, 0);
  return achados.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.pasta.localeCompare(b.pasta));
}

function contarDocumentos(pasta, nivel = 0) {
  let n = 0;
  for (const x of arquivosDe(pasta)) {
    if (x.isFile() && EXT_DOCUMENTO.has(extname(x.name).toLowerCase())) n++;
    else if (x.isDirectory() && !x.name.startsWith('.') && nivel < 2) n += contarDocumentos(join(pasta, x.name), nivel + 1);
  }
  return n;
}

function moverArquivos(origem, destino, base = origem) {
  const movidos = [];
  for (const x of arquivosDe(origem)) {
    const p = join(origem, x.name);
    if (x.isDirectory() && !x.name.startsWith('.')) movidos.push(...moverArquivos(p, destino, base));
    else if (x.isFile() && !x.name.startsWith('.')) {
      // subpasta vira prefixo do nome (nada se perde); nome repetido ganha número
      let nome = relative(base, p).split(sep).join('_');
      for (let k = 2; existsSync(join(destino, nome)); k++) nome = nome.replace(/(\.[^.]+)?$/, `-${k}$1`);
      renameSync(p, join(destino, nome));
      movidos.push(nome);
    }
  }
  return movidos;
}

/**
 * Importa um achado para o escritório. caso_adv: move a pasta para casos/<nome>. pasta_cliente: cria o caso com a pasta
 * padrão (nome, benefício e detalhe; a advogada pode corrigir) e move os arquivos para documentos/00-recebidos/.
 * Devolve { pasta (do caso no escritório), movidos }.
 */
export function importarAchado(escritorio, achado, { nome, beneficio, detalhe, hoje } = {}) {
  const esc = resolve(escritorio);
  if (!existsSync(join(esc, 'casos'))) throw new ErroAdv(`Não parece a pasta do escritório (sem casos/): ${esc}`);
  if (!existsSync(achado.pasta) || !statSync(achado.pasta).isDirectory()) throw new ErroAdv(`Pasta não encontrada: ${achado.pasta}`);
  if (achado.tipo === 'caso_adv') {
    const destino = join(esc, 'casos', basename(achado.pasta));
    if (existsSync(destino)) throw new ErroAdv(`Já existe um caso com esse nome no escritório: ${destino}`);
    renameSync(achado.pasta, destino);
    anotar(destino, { texto: `Caso trazido para o escritório pelo SINCRONIZAR (estava em ${achado.pasta})`, data: hoje });
    return { pasta: destino, movidos: [] };
  }
  const b = beneficio || achado.beneficio || 'outro';
  if (!BENEFICIOS.includes(b)) throw new ErroAdv(`Benefício "${b}" desconhecido`, { beneficios: BENEFICIOS });
  const n = nome || achado.nome;
  const pasta = pastaPadrao(esc, { nome: n, beneficio: b, detalhe: detalhe ?? achado.detalhe ?? '' });
  criarCaso(pasta, { beneficio: b, apelido: n.split(/\s+/)[0] });
  atualizarCampos(pasta, 'cliente', { nome: n });
  const rec = join(pasta, 'documentos', '00-recebidos');
  mkdirSync(rec, { recursive: true });
  const movidos = moverArquivos(achado.pasta, rec);
  anotar(pasta, { tipo: 'documento', texto: `${movidos.length} arquivo(s) trazidos pelo SINCRONIZAR de ${achado.pasta}; organizar com o Organizador documental`, data: hoje });
  return { pasta, movidos };
}
