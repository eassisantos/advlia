// Caso: conferência da pesquisa e da peça, correções e veredito da revisão (modularização, 0.145.0): era parte de lib/escritorio/caso.mjs, que reexporta tudo daqui.
import { MARCADORES_PENDENTES, AGENTES_REVISADOS, CRITERIOS_REVISAO } from './caso.mjs';

/**
 * Citação de precedente: tipo e número completos, com o tribunal quando escrito antes ("STJ Súmula 149", "Tema 642 do STJ")
 * ou depois ("Tema 642/STJ"). Grupos: 1 tribunal antes · 2 tipo · 3 número · 4 tribunal depois.
 */
const RE_CITACAO = /(?:\b(STF|STJ|TNU|TRF\d?)\s+)?\b(Tema(?:\s+repetitivo)?|S[úu]mula(?:\s+vinculante)?|REsp|RE|ARE|AgInt(?:\s+no\s+\w+)?|PEDILEF|ADI|ADPF)\s*(?:n[º°.]?\s*)?(\d[\d.\-/]*\d|\d)(?:\s*(?:\/|do|da)\s*(STF|STJ|TNU|TRF\d?)\b)?/i;

const RE_LINK = /https?:\/\/\S+/;

/** Citação normalizada: { chave sem tribunal, tribunal | null, texto }. */
const lerCitacao = (m) => {
  const tipo = m[2].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+(repetitivo|vinculante|no\s+\w+)$/, (x) => x.replace(/\s+/g, ''));
  const numero = m[3].replace(/[.\-/]/g, '');
  const tribunal = (m[1] || m[4] || '').toUpperCase() || null;
  return { chave: `${tipo.replace(/\s+/g, '')}${numero}`, tribunal, texto: m[0].replace(/\s+/g, ' ').trim() };
};

/** Mesma citação: mesma chave e tribunais iguais (ou um dos dois sem tribunal). */
const mesma = (a, b) => a.chave === b.chave && (!a.tribunal || !b.tribunal || a.tribunal === b.tribunal);

/**
 * Conferência de `pesquisa.md`: todo precedente citado precisa estar, em pelo menos uma linha, com link oficial e
 * "conferido em <data>" (sem "não conferido"). Tabelas e listas de resumo podem repetir o precedente sem link.
 * Devolve só as citações conferidas — são as únicas que a peça pode usar.
 */
export function conferirPesquisa(texto) {
  const re = new RegExp(RE_CITACAO.source, 'gi');
  const todas = [];
  const conferidas = [];
  texto.split('\n').forEach((linha, i) => {
    if (/^\s*#/.test(linha)) return;
    const ok = RE_LINK.test(linha) && /conferid[oa] em (\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/i.test(linha) && !/não conferid/i.test(linha);
    // numa linha de conferência, só o primeiro precedente é o conferido; os demais precisam da própria linha com fonte
    // (o processo-paradigma entre parênteses logo depois do primeiro — "Tema 642/STJ (REsp 1354908/SP)" — é o mesmo precedente)
    const ms = [...linha.matchAll(re)];
    let fimParenteses = -1;
    if (ms.length) {
      const depois = linha.slice(ms[0].index + ms[0][0].length);
      const p = /^[\s*]*\(([^)]*)\)/.exec(depois);
      if (p) fimParenteses = ms[0].index + ms[0][0].length + p[0].length;
    }
    ms.forEach((m, k) => {
      const c = { ...lerCitacao(m), linha: i + 1 };
      todas.push(c);
      if (ok && (k === 0 || m.index < fimParenteses)) conferidas.push(c);
    });
  });
  const problemas = [];
  const avisadas = new Set();
  for (const c of todas) {
    if (conferidas.some((x) => mesma(x, c))) continue;
    const k = `${c.chave}|${c.tribunal}`;
    if (avisadas.has(k)) continue;
    avisadas.add(k);
    problemas.push(`pesquisa.md linha ${c.linha}: "${c.texto}" sem nenhuma linha com link oficial e "conferido em <data>"`);
  }
  return { citacoes: conferidas, problemas };
}

/** Toda citação de julgado numa peça precisa existir na pesquisa conferida. */
export function conferirPeca(textoPeca, citacoesPesquisa, nome = 'peça') {
  const conhecidas = citacoesPesquisa.map((c) => (typeof c === 'string' ? lerCitacao(new RegExp(RE_CITACAO.source, 'i').exec(c) || [c, null, c, '0']) : c));
  const problemas = [];
  const re = new RegExp(RE_CITACAO.source, 'gi');
  for (const m of textoPeca.matchAll(re)) {
    const c = lerCitacao(m);
    if (!conhecidas.some((x) => mesma(x, c))) problemas.push(`${nome}: "${c.texto}" não está conferido em pesquisa.md (citação sem conferência)`);
  }
  const marcas = (textoPeca.match(/(?<!\[)\[(hipótese|conferir|lacuna)[^\]]*\]/gi) || []).length;
  if (marcas) problemas.push(`${nome}: ${marcas} marca(s) [hipótese]/[conferir]/[lacuna] pendente(s)`);
  for (const { re, nome: tipo } of MARCADORES_PENDENTES) {
    const n = (textoPeca.match(re) || []).length;
    if (n) problemas.push(`${nome}: ${n} ${tipo}`);
  }
  return [...new Set(problemas)];
}

/**
 * Correções numeradas de revisao.md: [{ n, agente, criterio, ok }]. `ok` é falso quando falta a marca ou ela usa nome
 * fora das listas (o item conta como "nao_informado", para o total bater com o que o revisor escreveu).
 */
export function lerCorrecoes(texto) {
  const corpo = String(texto).split(/^##\s*Correções.*$/im)[1];
  if (corpo === undefined) return [];
  const itens = [];
  for (const linha of corpo.split(/^##\s/m)[0].split('\n')) {
    const item = /^\s*(\d+)\.\s+(.*)$/.exec(linha);
    if (!item) continue;
    const marca = /^\[\s*([\w-]+)\s*[·|/]\s*([\w-]+)\s*\]/.exec(item[2]);
    const agente = marca?.[1].toLowerCase();
    const criterio = marca?.[2].toLowerCase();
    const ok = Boolean(marca) && AGENTES_REVISADOS.includes(agente) && CRITERIOS_REVISAO.includes(criterio);
    itens.push({ n: Number(item[1]), agente: ok ? agente : 'nao_informado', criterio: ok ? criterio : 'nao_informado', ok });
  }
  return itens;
}

/** Lê o veredito da última linha não vazia de revisao.md. */
export function lerVeredito(texto) {
  const linhas = texto.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const ultima = linhas[linhas.length - 1] || '';
  const m = /^VEREDITO:\s*(APROVADO|REPROVADO)\b/.exec(ultima);
  return m ? m[1] : null;
}
