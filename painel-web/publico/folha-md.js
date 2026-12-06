// Folha do editor de modelos (06/12/2026; LíderHub doc 21, `lidsign-template-studio`): o Markdown dos modelos do adv
// em blocos que a tela desenha como papel, e de volta. Sem dependência e sem DOM (o teste `folha-md` roda no Node).
//
// Regra de ouro: o que ninguém mexeu sai igual, byte a byte. Cada bloco guarda as linhas de onde veio (`bruto`) e o
// seu texto canônico (`canonico`); ao salvar, o bloco cujo canônico não mudou devolve o `bruto`. Só o bloco editado
// sai reescrito, no formato canônico (uma linha por parágrafo, lista renumerada, tabela alinhada por `|`).
//
// O que a folha entende: títulos (# a ######), parágrafos, listas (- * 1.) com continuação e recuo, notas (>),
// tabelas, linha (---), quebra de página (<!-- QUEBRA DE PÁGINA -->), assinatura (linha de 8 ou mais "_" seguida de
// quem assina: "______________________________ CONTRATANTE"), blocos condicionais <!-- SE: … --> … <!-- FIM SE --> (também no meio da linha) e, no texto,
// **negrito**, *itálico*, `código`, {{campos}}, [lacuna: …] (e [hipótese]/[conferir]) e [[pesquisa: …]]. O resto
// (cerca de código, comentário que não é SE) vira bloco técnico, mostrado como está e editado no modo Markdown.
(function (raiz) {
  'use strict';
  const RE_SE = /^\s*<!--\s*SE:\s*(.*?)\s*-->\s*$/;
  const RE_FIM = /^\s*<!--\s*FIM SE\s*-->\s*$/;
  const RE_TITULO = /^(#{1,6})[ \t]+(.*?)[ \t]*$/;
  const RE_ITEM = /^( *)([-*+]|\d{1,3}[.)])[ \t]+(.*)$/;
  const RE_LINHA = /^ {0,3}([-*_])( *\1){2,} *$/;
  const RE_SEP_TABELA = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
  const RE_CERCA = /^ {0,3}(```|~~~)/;
  const RE_QUEBRA = /^\s*<!--\s*QUEBRA DE PÁGINA\s*-->\s*$/i;
  const RE_ASSINATURA = /^ {0,3}_{8,}[ \t]+(\S.*?)[ \t]*$/;
  const LINHA_ASSINATURA = '_'.repeat(30);
  const ehTabela = (l) => /^\s*\|/.test(l);

  // ---------- texto (dentro de um bloco) ----------
  // Átomos que nunca se partem; o resto é texto com ** e * como marcas de negrito e itálico.
  const RE_ATOMO = /(\\[\\*`{}[\]]|\{\{\s*[^{}]+?\s*\}\}|\[\[pesquisa:[^\]]*\]\]|\[(?:lacuna|hipótese|conferir)(?::[^\]]*)?\]|<!--\s*SE:.*?-->|<!--\s*FIM SE\s*-->|`[^`\n]+`)/;

  /** Texto do Markdown → segmentos: {t:'texto'|'campo'|'lacuna'|'pesquisa'|'se'|'fimse'|'codigo', v, b, i}. */
  function analisarTexto(md) {
    const pecas = String(md).split(RE_ATOMO).filter((p) => p !== '');
    // 1) marcas ** e * dentro dos pedaços de texto, com a posição; 2) casa abre e fecha; 3) o que não casou é texto.
    // Como no CommonMark: a marca que abre não vem seguida de espaço; a que fecha não vem depois de espaço.
    const itens = [];
    const ehAtomo = (p) => { const m = p.match(RE_ATOMO); return !!m && m[0] === p; };
    pecas.forEach((p, n) => {
      if (ehAtomo(p)) { itens.push({ atomo: p }); return; }
      const re = /\*\*|\*/g; let ult = 0; let m;
      while ((m = re.exec(p))) {
        if (m.index > ult) itens.push({ texto: p.slice(ult, m.index) });
        const fim = m.index + m[0].length;
        const antes = m.index > 0 ? p[m.index - 1] : n > 0 ? 'x' : '';
        const depois = fim < p.length ? p[fim] : n < pecas.length - 1 ? 'x' : '';
        itens.push({ marca: m[0] === '**' ? 'b' : 'i', bruto: m[0], abre: !!depois && !/\s/.test(depois), fecha: !!antes && !/\s/.test(antes) });
        ult = fim;
      }
      if (ult < p.length) itens.push({ texto: p.slice(ult) });
    });
    const aberto = { b: -1, i: -1 };
    for (let k = 0; k < itens.length; k++) {
      const x = itens[k]; if (!x.marca) continue;
      if (aberto[x.marca] >= 0 && x.fecha) { itens[aberto[x.marca]].par = true; x.par = true; aberto[x.marca] = -1; } else if (x.abre) aberto[x.marca] = k;
    }
    const segs = []; const est = { b: false, i: false };
    const por = (s) => { const u = segs[segs.length - 1]; if (s.t === 'texto' && u?.t === 'texto' && u.b === s.b && u.i === s.i) u.v += s.v; else segs.push(s); };
    for (const x of itens) {
      if (x.marca && x.par) { est[x.marca] = !est[x.marca]; continue; }
      const f = { b: est.b, i: est.i };
      if (x.marca) { por({ t: 'texto', v: x.bruto, ...f }); continue; }
      if (x.texto !== undefined) { por({ t: 'texto', v: x.texto, ...f }); continue; }
      const a = x.atomo;
      if (a.startsWith('\\')) por({ t: 'texto', v: a.slice(1), ...f });
      else if (a.startsWith('{{')) segs.push({ t: 'campo', v: a.slice(2, -2).trim(), ...f });
      else if (a.startsWith('[[')) segs.push({ t: 'pesquisa', v: a.slice(11, -2).trim(), ...f });
      else if (a.startsWith('[')) segs.push({ t: 'lacuna', v: a, ...f });
      else if (/^<!--\s*SE:/.test(a)) segs.push({ t: 'se', v: a.replace(/^<!--\s*SE:\s*/, '').replace(/\s*-->$/, ''), ...f });
      else if (a.startsWith('<!--')) segs.push({ t: 'fimse', v: '', ...f });
      else segs.push({ t: 'codigo', v: a.slice(1, -1), ...f });
    }
    return segs;
  }

  const escapar = (s) => s.replace(/\\/g, '\\\\').replace(/\*/g, '\\*').replace(/`/g, '\\`').replace(/\{\{/g, '\\{\\{').replace(/\[(lacuna|hipótese|conferir|\[pesquisa)/g, '\\[$1');
  function atomoMd(s) {
    if (s.t === 'campo') return `{{${s.v}}}`;
    if (s.t === 'pesquisa') return `[[pesquisa: ${s.v}]]`;
    if (s.t === 'lacuna') return s.v;
    if (s.t === 'se') return `<!-- SE: ${s.v} -->`;
    if (s.t === 'fimse') return '<!-- FIM SE -->';
    if (s.t === 'codigo') return `\`${s.v}\``;
    return escapar(s.v);
  }
  /** Segmentos → Markdown: agrupa os vizinhos de mesmo negrito/itálico; espaço nas pontas fica fora das marcas. */
  function textoParaMd(segs) {
    let out = '';
    const lista = segs.filter((s) => s.t !== 'texto' || s.v !== '');
    for (let k = 0; k < lista.length;) {
      const b = !!lista[k].b; const i = !!lista[k].i;
      let j = k; let corpo = '';
      while (j < lista.length && !!lista[j].b === b && !!lista[j].i === i) corpo += atomoMd(lista[j++]);
      k = j;
      if (!b && !i) { out += corpo; continue; }
      const m = corpo.match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (!m[2]) { out += corpo; continue; }
      const marca = (b ? '**' : '') + (i ? '*' : '');
      out += `${m[1]}${marca}${m[2]}${[...marca].reverse().join('')}${m[3]}`;
    }
    return out;
  }
  /** Mesmo texto, pelo canônico: soft break (\n) vira espaço; espaços seguidos viram um. */
  const normalizarSegs = (segs) => segs.map((s) => (s.t === 'texto' ? { ...s, v: s.v.replace(/[\n\u00a0]/g, ' ').replace(/ {2,}/g, ' ') } : s));
  const textoCanonico = (md) => textoParaMd(normalizarSegs(analisarTexto(md))).trim();

  // ---------- blocos ----------
  function celulas(l) {
    let s = l.trim(); if (s.startsWith('|')) s = s.slice(1); if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
    return s.split(/(?<!\\)\|/).map((c) => c.trim());
  }

  /** Markdown → { blocos, finalComQuebra, brancosNoFim }. Cada bloco: { tipo, antes (linhas em branco), bruto, … }. */
  function analisar(md) {
    const texto = String(md).replace(/\r\n?/g, '\n');
    const finalComQuebra = texto.endsWith('\n');
    const linhas = (finalComQuebra ? texto.slice(0, -1) : texto).split('\n');
    const topo = { filhos: [] }; let alvo = topo; let pilha = [];
    let brancos = 0;
    const por = (b) => { b.antes = brancos; brancos = 0; alvo.filhos.push(b); return b; };
    let k = 0;
    const comeca = (l) => RE_ASSINATURA.test(l) || RE_QUEBRA.test(l) || RE_TITULO.test(l) || RE_SE.test(l) || RE_FIM.test(l) || /^\s*>/.test(l) || RE_LINHA.test(l) || RE_CERCA.test(l) || RE_ITEM.test(l) || ehTabela(l);
    while (k < linhas.length) {
      const l = linhas[k];
      if (/^\s*$/.test(l)) { brancos++; k++; continue; }
      let m;
      if ((m = l.match(RE_SE))) {
        const b = por({ tipo: 'condicional', condicao: m[1], abre: l, filhos: [] });
        pilha.push(alvo); alvo = b; k++; continue;
      }
      if (RE_FIM.test(l) && pilha.length) { alvo.fecha = l; alvo.antesFim = brancos; brancos = 0; alvo = pilha.pop(); k++; continue; }
      if ((m = l.match(RE_TITULO))) { por({ tipo: 'titulo', nivel: m[1].length, texto: m[2], bruto: [l] }); k++; continue; }
      if (RE_CERCA.test(l)) {
        const cerca = l.trim().slice(0, 3); const b = [l]; k++;
        while (k < linhas.length) { b.push(linhas[k]); if (linhas[k].trim().startsWith(cerca)) { k++; break; } k++; }
        por({ tipo: 'tecnico', bruto: b }); continue;
      }
      if (RE_QUEBRA.test(l)) { por({ tipo: 'quebra', bruto: [l] }); k++; continue; }
      if ((m = l.match(RE_ASSINATURA))) { por({ tipo: 'assinatura', rotulo: m[1], bruto: [l] }); k++; continue; }
      if (/^\s*<!--/.test(l) && !RE_SE.test(l)) {
        const b = [l]; let fim = l.includes('-->'); k++;
        while (!fim && k < linhas.length) { b.push(linhas[k]); fim = linhas[k].includes('-->'); k++; }
        por({ tipo: 'tecnico', bruto: b }); continue;
      }
      if (RE_LINHA.test(l) && !RE_ITEM.test(l)) { por({ tipo: 'linha', bruto: [l] }); k++; continue; }
      if (/^\s*>/.test(l)) {
        const b = []; while (k < linhas.length && /^\s*>/.test(linhas[k])) b.push(linhas[k++]);
        const pars = [[]];
        for (const x of b) { const t = x.replace(/^\s*> ?/, ''); if (/^\s*$/.test(t)) pars.push([]); else pars[pars.length - 1].push(t); }
        por({ tipo: 'nota', paragrafos: pars.filter((p) => p.length).map((p) => p.join('\n')), bruto: b }); continue;
      }
      if (ehTabela(l) && k + 1 < linhas.length && RE_SEP_TABELA.test(linhas[k + 1])) {
        const b = [l, linhas[k + 1]]; k += 2;
        while (k < linhas.length && ehTabela(linhas[k])) b.push(linhas[k++]);
        por({ tipo: 'tabela', cabecalho: celulas(b[0]), separador: b[1], linhas: b.slice(2).map(celulas), bruto: b }); continue;
      }
      if ((m = l.match(RE_ITEM))) {
        const lista = por({ tipo: 'lista', itens: [], bruto: [] });
        while (k < linhas.length) {
          const x = linhas[k];
          const mi = x.match(RE_ITEM);
          if (mi) { lista.itens.push({ recuo: mi[1].length, marcador: mi[2], texto: mi[3], antes: 0 }); lista.bruto.push(x); k++; continue; }
          if (/^\s*$/.test(x)) {
            // Linha em branco seguida de outro item: a lista continua (o item guarda a linha em branco).
            let j = k; while (j < linhas.length && /^\s*$/.test(linhas[j])) j++;
            if (j < linhas.length && RE_ITEM.test(linhas[j]) && /\d/.test(linhas[j].match(RE_ITEM)[2]) === /\d/.test(lista.itens[0].marcador)) {
              const n = j - k; for (let z = 0; z < n; z++) lista.bruto.push(linhas[k + z]); k = j;
              const mi2 = linhas[k].match(RE_ITEM); lista.itens.push({ recuo: mi2[1].length, marcador: mi2[2], texto: mi2[3], antes: n }); lista.bruto.push(linhas[k]); k++; continue;
            }
            break;
          }
          if (comeca(x) && !/^ {2,}/.test(x)) break;
          if (RE_SE.test(x) || RE_FIM.test(x)) break;
          // Continuação do item (recuada ou preguiçosa).
          const it = lista.itens[lista.itens.length - 1]; it.texto += `\n${x.replace(/^\s+/, '')}`; lista.bruto.push(x); k++;
        }
        continue;
      }
      const b = [l]; k++;
      while (k < linhas.length && !/^\s*$/.test(linhas[k]) && !comeca(linhas[k])) b.push(linhas[k++]);
      por({ tipo: 'paragrafo', texto: b.join('\n'), bruto: b });
    }
    // Condicional sem FIM: fecha na marra (o canônico também não escreve o fim que não existia).
    while (pilha.length) { alvo.semFim = true; alvo = pilha.pop(); }
    const brancosNoFim = brancos;
    marcarCanonico(topo.filhos);
    return { blocos: topo.filhos, finalComQuebra, brancosNoFim };
  }
  function marcarCanonico(blocos) { for (const b of blocos) { if (b.filhos) marcarCanonico(b.filhos); b.canonico = canonicoDoBloco(b); } }

  const marcadorCanonico = (it, n) => (/\d/.test(it.marcador) ? `${n}.` : '-');
  /** O bloco escrito do jeito canônico (sem `bruto`). Para a condicional, só a linha de abertura. */
  function canonicoDoBloco(b) {
    if (b.tipo === 'titulo') return `${'#'.repeat(Math.min(6, Math.max(1, b.nivel)))} ${textoCanonico(b.texto)}`;
    if (b.tipo === 'paragrafo') return textoCanonico(b.texto);
    if (b.tipo === 'nota') return b.paragrafos.map((p) => `> ${textoCanonico(p)}`).join('\n>\n');
    if (b.tipo === 'lista') {
      const cont = {};
      return b.itens.map((it) => {
        const r = it.recuo || 0; cont[r] = (cont[r] || 0) + 1; for (const x of Object.keys(cont)) if (+x > r) delete cont[x];
        return `${'\n'.repeat(it.antes ? 1 : 0)}${' '.repeat(r)}${marcadorCanonico(it, cont[r])} ${textoCanonico(it.texto)}`;
      }).join('\n');
    }
    if (b.tipo === 'tabela') {
      const n = b.cabecalho.length;
      const linha = (cs) => `| ${Array.from({ length: n }, (_, i) => textoCanonico(cs[i] || '').replace(/\|/g, '\\|')).join(' | ')} |`;
      const sep = b.separador && celulas(b.separador).length === n ? b.separador : `|${Array(n).fill('---').join('|')}|`;
      return [linha(b.cabecalho), sep, ...b.linhas.map(linha)].join('\n');
    }
    if (b.tipo === 'linha') return '---';
    if (b.tipo === 'quebra') return '<!-- QUEBRA DE PÁGINA -->';
    if (b.tipo === 'assinatura') return `${LINHA_ASSINATURA} ${String(b.rotulo || 'ASSINATURA').replace(/\s+/g, ' ').trim()}`;
    if (b.tipo === 'condicional') return `<!-- SE: ${String(b.condicao).trim()} -->`;
    return (b.bruto || []).join('\n');
  }

  /**
   * Blocos → Markdown. O bloco cujo canônico bate com o de quando foi lido sai com as linhas originais; o resto sai
   * canônico. Bloco novo (sem `antes`) ganha uma linha em branco antes, menos o primeiro.
   */
  function serializar(doc) {
    const linhas = [];
    const escrever = (blocos, primeiroDoArquivo) => {
      blocos.forEach((b, i) => {
        const antes = b.antes ?? (primeiroDoArquivo && i === 0 ? 0 : 1);
        for (let z = 0; z < antes; z++) linhas.push('');
        if (b.tipo === 'condicional') {
          linhas.push(b.abre && b.canonico === canonicoDoBloco(b) ? b.abre : canonicoDoBloco(b));
          escrever(b.filhos || [], false);
          if (!b.semFim) { for (let z = 0; z < (b.antesFim ?? 1); z++) linhas.push(''); linhas.push(b.fecha || '<!-- FIM SE -->'); }
          return;
        }
        const atual = canonicoDoBloco(b);
        linhas.push(...(b.bruto && b.canonico === atual ? b.bruto : atual.split('\n')));
      });
    };
    escrever(doc.blocos, true);
    for (let z = 0; z < (doc.brancosNoFim || 0); z++) linhas.push('');
    let out = linhas.join('\n');
    if (doc.finalComQuebra ?? true) out += '\n';
    return out;
  }

  /** Marcas que não podem sumir ao salvar (campos, lacunas, precedentes, condições): o teste e a tela comparam. */
  function contarMarcas(md) {
    const s = String(md);
    return {
      campos: (s.match(/\{\{\s*[^{}]+?\s*\}\}/g) || []).length,
      lacunas: (s.match(/(?<!\[)\[(?:lacuna|hipótese|conferir)[^\]]*\]/g) || []).length,
      precedentes: (s.match(/\[\[pesquisa:[^\]]*\]\]/g) || []).length,
      condicoes: (s.match(/<!--\s*SE:/g) || []).length,
      fins: (s.match(/<!--\s*FIM SE\s*-->/g) || []).length,
    };
  }

  raiz.FolhaMd = { analisar, serializar, analisarTexto, textoParaMd, textoCanonico, canonicoDoBloco, contarMarcas, normalizarSegs };
})(typeof window !== 'undefined' ? window : globalThis);
