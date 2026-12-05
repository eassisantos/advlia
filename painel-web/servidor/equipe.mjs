// Equipe de IA (pedido do dono, 04/12/2026: a organização da página de agentes do LíderHub). Ficha de cada
// especialista lida dos arquivos do PRÓPRIO plugin (agents/, metodos/, referencias/, modelos/, skills/): nada do
// escritório entra aqui. Só leitura: o painel não edita agente (instruções mudam pelo Claude Code, com teste).
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { FRENTES } from '../../ferramentas/lib/escritorio/equipe.mjs';
import { ETAPAS_DA_IA } from '../../ferramentas/lib/escritorio/automacoes.mjs';

const ler = (arq) => { try { return readFileSync(arq, 'utf8'); } catch { return ''; } };
const listar = (pasta, ext = '.md') => { try { return readdirSync(pasta).filter((n) => n.endsWith(ext)).sort(); } catch { return []; } };

/** Frontmatter simples (chave: valor e listas com "  - item"). */
export function frontmatter(texto) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(texto);
  if (!m) return { meta: {}, corpo: texto };
  const meta = {};
  let lista = null;
  for (const linha of m[1].split('\n')) {
    const item = /^\s+-\s+(.*)$/.exec(linha);
    if (item && lista) { meta[lista].push(item[1].trim()); continue; }
    const kv = /^([\w-]+):\s*(.*)$/.exec(linha);
    if (!kv) continue;
    const valor = kv[2].trim().replace(/^"(.*)"$/, '$1');
    if (valor === '') { meta[kv[1]] = []; lista = kv[1]; }
    else if (valor.startsWith('[') && valor.endsWith(']')) { meta[kv[1]] = valor.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean); lista = null; }
    else { meta[kv[1]] = valor; lista = null; }
  }
  return { meta, corpo: texto.slice(m[0].length) };
}

/** Partes do corpo: o texto antes da 1ª "## " (instruções) e cada seção "## " (processos). */
export function partes(corpo) {
  const blocos = corpo.split(/^## /m);
  const instrucoes = blocos.shift().trim();
  const processos = blocos.map((b) => {
    const [titulo, ...resto] = b.split('\n');
    const texto = resto.join('\n').trim();
    return { nome: titulo.trim(), texto, etapas: (texto.match(/^\s*\d+\.\s/gm) || []).length };
  }).filter((p) => p.nome);
  return { instrucoes, processos };
}

const tituloDoMd = (texto, padrao) => (/^#\s+(.+)$/m.exec(frontmatter(texto).corpo)?.[1] || padrao).trim();
const curto = (d = '') => String(d).replace(/^ADV\s*—\s*/, '').replace(/\s*Use pelo coordenador do ADV\.?$/, '').trim();
/** Outro agente cita este pelo nome técnico (adv:<id> ou `<id>`), não por uma palavra solta. */
const citaAgente = (id) => new RegExp(`adv:${id}\\b|\x60${id}\x60`);
const codigos = (linha) => [...String(linha || '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);

/** Lê o plugin uma vez e devolve as fichas de todos os especialistas (+ regras comuns e a lista de referências). */
export function lerEquipe(raiz, { versao = '' } = {}) {
  const pastaRef = join(raiz, 'referencias');
  const refs = Object.fromEntries(listar(pastaRef).map((n) => { const t = ler(join(pastaRef, n)); return [n, { arquivo: n, titulo: tituloDoMd(t, n), caracteres: t.length, alterado_em: statSync(join(pastaRef, n)).mtime.toISOString() }]; }));
  // Modelos do plugin: mensagens e documentos na pasta; peças por área (pecas/<área>/<arquivo>.md). LEIA-ME não é modelo.
  const semLeiaMe = (n) => !/^(LEIA-?ME|README)\b/i.test(n);
  const modelos = [
    ...['mensagens', 'documentos'].flatMap((g) => listar(join(raiz, 'modelos', g)).filter(semLeiaMe).map((n) => ({ grupo: g, arquivo: n, caminho: `${g}/${n}` }))),
    ...(() => { try { return readdirSync(join(raiz, 'modelos', 'pecas'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch { return []; } })()
      .flatMap((area) => listar(join(raiz, 'modelos', 'pecas', area)).filter(semLeiaMe).map((n) => ({ grupo: 'pecas', area, arquivo: n, caminho: `pecas/${area}/${n}` }))),
  ];
  const metodos = listar(join(raiz, 'metodos')).map((n) => { const t = ler(join(raiz, 'metodos', n)); const { meta, corpo } = frontmatter(t); return { id: basename(n, '.md'), titulo: tituloDoMd(t, basename(n, '.md')), descricao: curto(meta.description || ''), corpo }; });
  const agentesArq = listar(join(raiz, 'agents'));
  const corpos = Object.fromEntries(agentesArq.map((n) => [basename(n, '.md'), ler(join(raiz, 'agents', n))]));
  const rotas = Object.fromEntries([...ler(join(pastaRef, 'roteamento.md')).matchAll(/^\| ([a-z-]+) \| (opus|sonnet|haiku) \| (low|medium|high) \|/gm)].map((m) => [m[1], { modelo: m[2], esforco: m[3] }]));
  const protocolo = frontmatter(ler(join(raiz, 'skills', 'protocolo-adv', 'SKILL.md'))).corpo.replace(/(\$\{CLAUDE_PLUGIN_ROOT\}|<plugin>)\//g, '').trim();
  const fichas = agentesArq.map((n) => {
    const id = basename(n, '.md');
    const bruto = corpos[id];
    const { meta, corpo: cru } = frontmatter(bruto);
    // Para ler: o caminho do plugin vira relativo (referencias/…), como a advogada encontra na pasta.
    const corpo = cru.replace(/(\$\{CLAUDE_PLUGIN_ROOT\}|<plugin>)\//g, '');
    const { instrucoes, processos } = partes(corpo);
    const frente = FRENTES.find((f) => f.agentes.includes(id)) || null;
    const citadas = new Set([...corpo.matchAll(/referencias\/([\w-]+\.md)/g)].map((m) => m[1]));
    for (const m of corpo.matchAll(/`([\w-]+)(?:\.md)?`/g)) if (refs[`${m[1]}.md`]) citadas.add(`${m[1]}.md`);
    // Usa o modelo quando cita o arquivo (`x.md` ou modelos/g/x.md) ou a pasta inteira do grupo (modelos/pecas/ = todas).
    const usados = modelos.filter((m) => corpo.includes(`modelos/${m.caminho}`) || corpo.includes(`\`${m.arquivo}\``) || corpo.includes(`modelos/${m.grupo}/\``) || new RegExp(`modelos/${m.grupo}/(?![\\w-])`).test(corpo)
      || (m.grupo === 'pecas' && /adv peca modelos/.test(corpo)));
    // "Lê:" e "Grava:" costumam quebrar a linha: vale até o próximo rótulo em negrito ou o fim do parágrafo.
    const trecho = (rotulo) => new RegExp(`\\*\\*${rotulo}:\\*\\*([\\s\\S]*?)(?=\\*\\*[^*]+:\\*\\*|\\n\\s*\\n|$)`).exec(corpo)?.[1];
    // Só arquivos e pastas (comandos como `adv planejar --gravar` ficam nas instruções).
    const soArquivos = (l) => [...new Set(l.filter((c) => !/\s/.test(c) && (/\//.test(c) || /\.(md|json)$/.test(c))))];
    const lePor = soArquivos(codigos(trecho('Lê')));
    const grava = soArquivos(codigos(trecho('Grava')));
    const marca = new RegExp(`(adv:${id}\\b|\\b${id}\\b)`);
    const etapasAuto = (frente?.etapas || []).filter((e) => ETAPAS_DA_IA.includes(e));
    return {
      id, descricao: curto(meta.description), modelo: meta.model || rotas[id]?.modelo || '', esforco: meta.effort || rotas[id]?.esforco || '', cor: meta.color || '',
      ferramentas: Array.isArray(meta.tools) ? meta.tools : String(meta.tools || '').split(',').map((s) => s.trim()).filter(Boolean),
      skills: Array.isArray(meta.skills) ? meta.skills : [],
      instrucoes, processos, le: lePor, grava,
      tamanho_maximo: /\*\*Tamanho máximo:\*\*\s*([^\n]+)/.exec(corpo)?.[1]?.trim() || '',
      conhecimento: [...citadas].filter((a) => refs[a]).map((a) => refs[a]),
      modelos: usados,
      frente: frente ? { nome: frente.frente, etapas: frente.etapas, entregas: frente.entregas, colegas: frente.agentes.filter((a) => a !== id) } : null,
      ativacao: {
        metodos: metodos.filter((m) => marca.test(m.corpo)).map(({ id: mid, titulo, descricao }) => ({ id: mid, titulo, descricao })),
        automacao_etapas: etapasAuto,
        agentes: agentesArq.map((x) => basename(x, '.md')).filter((a) => a !== id && citaAgente(id).test(frontmatter(corpos[a]).corpo)),
      },
      caracteres: bruto.length,
    };
  });
  // Texto dos modelos que algum especialista usa (são do plugin; vão junto para a prévia, inclusive no protótipo).
  const usados = new Set(fichas.flatMap((f) => f.modelos.map((m) => m.caminho)));
  const modelos_texto = Object.fromEntries([...usados].map((c) => [c, frontmatter(ler(join(raiz, 'modelos', c))).corpo.trim()]));
  return { versao, protocolo, fichas, referencias: Object.keys(refs), modelos_texto };
}

/** Texto de uma referência citada (só arquivos de referencias/, nome validado). */
export function lerReferencia(raiz, arquivo) {
  if (!/^[\w-]+\.md$/.test(String(arquivo || ''))) return null;
  const arq = join(raiz, 'referencias', arquivo);
  return existsSync(arq) ? ler(arq) : null;
}
