// Rascunho de vínculos e remunerações a partir do texto do CNIS (pdftotext -layout).
// É heurístico: o Analista documental confere cada linha contra o PDF antes de gravar adv/vinculos.json.
import { spawnSync } from 'node:child_process';
import { ErroAdv } from '../nucleo/erro.mjs';
import { iso, hojeLocal } from '../nucleo/datas.mjs';

const somarCompetencia = (c, n) => {
  const [a, m] = c.split('-').map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};

/** Extrai o texto de um PDF com o pdftotext (poppler-utils), preservando o layout das colunas. */
export function textoDoPdf(arquivo) {
  const r = spawnSync('pdftotext', ['-layout', '-enc', 'UTF-8', arquivo, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error?.code === 'ENOENT') throw new ErroAdv(process.platform === 'win32'
    ? 'pdftotext não encontrado: instale o Poppler para Windows (winget install oschwartz10612.Poppler) e abra um terminal novo'
    : process.platform === 'darwin' ? 'pdftotext não encontrado: instale o poppler (brew install poppler)' : 'pdftotext não encontrado: instale o poppler-utils (sudo apt install poppler-utils)');
  if (r.status !== 0) throw new ErroAdv(`pdftotext falhou: ${r.stderr.trim()}`);
  if (!r.stdout.trim()) throw new ErroAdv('O PDF não tem texto (é imagem escaneada?). Peça o CNIS baixado do Meu INSS, não foto.');
  return r.stdout;
}

const RE_DATA = /\b(\d{2}\/\d{2}\/\d{4})\b/g;
const RE_VINCULO = /^\s*(\d{1,3})\s+(\d{3}\.\d{5}\.\d{2}-\d|\d{11})\b(.*)$/; // Seq. + NIT
// Remuneração (empregado): "MM/AAAA  1.234,56  [indicadores]". Não pode ser o fim de uma data dd/MM/AAAA.
const RE_COMP = /(?<![\d/])(\d{2})\/(\d{4})\s+([\d.]+,\d{2})(?![\d/])/g;
// Recolhimento (contribuinte individual, facultativo, doméstico por GPS):
// "MM/AAAA  dd/MM/AAAA (data de pagamento)  contribuição  salário de contribuição  [indicadores]".
const RE_RECOL = /(?<![\d/])(\d{2})\/(\d{4})\s+(\d{2}\/\d{2}\/\d{4})\s+([\d.]+,\d{2})\s+([\d.]+,\d{2})/g;
// Indicadores do CNIS: códigos em maiúsculas iniciados por P (pendência), A (acerto), I (informativo), com hífen
// (PREM-EXT, PSC-MEN-SM-EC103, PREC-FBR-OBITO, IREC-LC123, AEXT-VT…), mais os sem hífen conhecidos.
const RE_INDICADOR = /\b((?:P|A|I)[A-Z]{2,}(?:-[A-Z0-9_]+)+|PEXT|IEAN|IDT|ACNISVR|ISALMIN|IRECOL|NDET|PRPPS|PRPSE|GFIP)\b/g;

/** Espécies de benefício: incapacidade (conta tempo se intercalada), salário-maternidade (conta como contribuição). */
const ESPECIES_INCAPACIDADE = new Set(['31', '32', '91', '92']);
export function tipoDeBeneficio(texto) {
  const m = /\b(\d{2})\s*-\s*[A-ZÀ-Ú]/.exec(texto.toUpperCase());
  const especie = m ? m[1] : null;
  if (especie && ESPECIES_INCAPACIDADE.has(especie)) return { tipo: 'beneficio_incapacidade', especie };
  if (especie === '80' || /MATERNIDADE/.test(texto.toUpperCase())) return { tipo: 'outro', especie: especie || '80', nota: 'salário-maternidade: conta como tempo e carência (é salário de contribuição)' };
  return { tipo: 'beneficio_outro', especie, nota: 'benefício que não conta tempo (aposentadoria, pensão, auxílio-acidente, BPC…): fora da contagem' };
}

function tipoPorTexto(t) {
  const s = t.toUpperCase();
  if (/CONTRIBUINTE INDIVIDUAL|RECOLHIMENTO|MEI\b|EMPRES[AÁ]RIO|AUT[OÔ]NOMO/.test(s)) return 'contribuinte_individual';
  if (/FACULTATIVO/.test(s)) return 'facultativo';
  if (/DOM[EÉ]STIC/.test(s)) return 'domestico';
  if (/AVULSO/.test(s)) return 'avulso';
  if (/SEGURADO ESPECIAL/.test(s)) return 'segurado_especial';
  return 'empregado';
}

const valor = (s) => Number(s.replace(/\./g, '').replace(',', '.'));

/**
 * Lê o texto do CNIS. Devolve { periodos[], salarios[], avisos[] } com `rascunho: true` em cada período.
 * Vínculo sem data de fim vira fim = data de emissão (ou hoje) com aviso "sem data de saída".
 */
export function lerCnis(texto, { emissao } = {}) {
  const linhas = texto.split(/\r?\n/);
  const periodos = [];
  const salarios = [];
  const avisos = [];
  let atual = null;
  const fimPadrao = emissao ? iso(emissao) : hojeLocal();
  const vistos = new Map();

  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const v = RE_VINCULO.exec(l);
    if (v) {
      const datas = [...l.matchAll(RE_DATA)].map((m) => m[1]);
      const indicadores = [...new Set([...l.matchAll(RE_INDICADOR)].map((m) => m[1]))];
      const resto = (v[3] + ' ' + (linhas[i + 1] || '')).replace(/\s+/g, ' ').trim();
      const ehBeneficio = /BENEF[IÍ]CIO/i.test(v[3]);
      const ben = ehBeneficio ? tipoDeBeneficio(resto) : null;
      const p = {
        id: `seq${v[1]}`,
        origem: `CNIS seq. ${v[1]}: ${resto.slice(0, 90)}`,
        tipo: ben ? ben.tipo : tipoPorTexto(resto),
        ...(ben?.especie ? { especie: ben.especie } : {}),
        inicio: datas[0] ? iso(datas[0]) : null,
        fim: datas[1] ? iso(datas[1]) : null,
        indicadores,
        situacao: 'reconhecido',
        rascunho: true,
      };
      if (!p.inicio) avisos.push(`${p.id}: sem data de início legível — confira no PDF`);
      if (!p.fim) {
        avisos.push(`${p.id}: sem data de fim (vínculo em aberto ou sem baixa) — usei ${fimPadrao}; confirme na CTPS`);
        p.fim = fimPadrao;
        p.indicadores.push('SEM-DATA-FIM');
      }
      if (indicadores.length) avisos.push(`${p.id}: indicadores ${indicadores.join(', ')}`);
      if (ben?.nota) avisos.push(`${p.id}: espécie ${ben.especie || '?'} — ${ben.nota}`);
      if (ben?.tipo === 'beneficio_incapacidade') avisos.push(`${p.id}: benefício por incapacidade — marque intercalado: true se houver contribuição antes e depois`);
      if (vistos.has(p.id)) continue;
      vistos.set(p.id, p);
      periodos.push(p);
      atual = p;
      continue;
    }
    if (atual) {
      // indicadores de cada competência: o texto entre o fim desta e o início da próxima
      const pegar = (re) => [...l.matchAll(re)].filter((m) => Number(m[1]) >= 1 && Number(m[1]) <= 12);
      const recol = pegar(RE_RECOL);
      const usados = recol.map((m) => [m.index, m.index + m[0].length]);
      const rem = pegar(RE_COMP).filter((m) => !usados.some(([a, b]) => m.index >= a && m.index < b));
      const todos = [...recol.map((m) => ({ m, recol: true })), ...rem.map((m) => ({ m, recol: false }))].sort((a, b) => a.m.index - b.m.index);
      todos.forEach(({ m, recol: ehRecol }, k) => {
        const fimTrecho = k + 1 < todos.length ? todos[k + 1].m.index : l.length;
        const ind = [...l.slice(m.index + m[0].length, fimTrecho).matchAll(RE_INDICADOR)].map((x) => x[1]);
        const base = { competencia: `${m[2]}-${m[1]}`, vinculo: atual.id, ...(ind.length ? { indicadores: ind } : {}) };
        if (ehRecol) {
          const pago = iso(m[3]);
          const venc = `${somarCompetencia(`${m[2]}-${m[1]}`, 1)}-15`;
          salarios.push({ ...base, valor: valor(m[5]), contribuicao: valor(m[4]), pagamento: pago, ...(pago > venc ? { em_atraso: true } : {}) });
        } else salarios.push({ ...base, valor: valor(m[3]) });
      });
    }
  }
  if (!periodos.length) avisos.push('Nenhum vínculo reconhecido no texto: o layout pode ter mudado. Transcreva os vínculos à mão a partir do PDF.');
  const atrasados = salarios.filter((x) => x.em_atraso);
  if (atrasados.length) avisos.push(`${atrasados.length} recolhimento(s) pago(s) depois do vencimento (dia 15 do mês seguinte): confira se contam carência (art. 27, II) — ${atrasados.slice(0, 5).map((x) => x.competencia).join(', ')}${atrasados.length > 5 ? '…' : ''}`);
  const abaixo = salarios.filter((x) => (x.indicadores || []).some((i) => /MENOR-MIN|MEN-SM/.test(i)));
  if (abaixo.length) avisos.push(`${abaixo.length} competência(s) abaixo do mínimo (${abaixo.slice(0, 5).map((x) => x.competencia).join(', ')}): complementar ou agrupar se forem depois de 11/2019`);
  return { periodos: periodos.filter((p) => p.inicio), salarios, avisos };
}
