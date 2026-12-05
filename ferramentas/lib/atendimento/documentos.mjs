// Leitura dos documentos que a pessoa manda pelo WhatsApp (só com autorização): tira o texto (PDF com pdftotext,
// foto com tesseract), reconhece o tipo (CNIS, carta de indeferimento, carta de exigência, carta de concessão) e
// extrai o que serve ao atendimento: data da carta, NB, espécie, motivo; no CNIS, o rascunho de vínculos do `adv cnis`.
// Tudo local, no servidor do escritório: nada sai para fora. A advogada confere com o documento.
import { spawnSync } from 'node:child_process';
import { lerCnis } from '../fontes/cnis.mjs';
import { TIPOS_DOCUMENTO } from '../escritorio/documentos.mjs';

const MESES = { janeiro: 1, fevereiro: 2, 'março': 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };

/** Texto do arquivo: PDF (pdftotext -layout) ou imagem (tesseract, português). '' quando não dá para ler. */
export function textoDoArquivo(caminho, mime = '') {
  const ehPdf = /pdf/i.test(mime) || /\.pdf$/i.test(caminho);
  const ehImagem = /^image\//i.test(mime) || /\.(jpe?g|png|webp|tiff?)$/i.test(caminho);
  const r = ehPdf
    ? spawnSync('pdftotext', ['-layout', caminho, '-'], { encoding: 'utf8', timeout: 60_000 })
    // Uma thread só (recomendação do tesseract para imagem pequena e uso em paralelo): com várias, a disputa pelo
    // processador deixava a leitura até 50 vezes mais lenta com outras tarefas rodando ao mesmo tempo.
    : ehImagem ? spawnSync('tesseract', [caminho, 'stdout', '-l', 'por'], { encoding: 'utf8', timeout: 120_000, env: { ...process.env, OMP_THREAD_LIMIT: process.env.OMP_THREAD_LIMIT || '1' } }) : null;
  return r && r.status === 0 ? r.stdout : '';
}

const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Que documento é: cnis, carta_indeferimento, carta_exigencia, carta_concessao ou outro. */
export function classificar(texto) {
  const t = semAcento(texto).toLowerCase();
  if (/cadastro nacional de informacoes sociais|extrato previdenciario|\bcnis\b/.test(t) && /(remunera|contribui|vinculo)/.test(t)) return 'cnis';
  if (/exigencia/.test(t) && /(prazo|apresentar|cumprimento)/.test(t)) return 'carta_exigencia';
  if (/indeferi|nao reconhecimento do direito|negad/.test(t)) return 'carta_indeferimento';
  if (/(concedid|deferid|concessao)/.test(t) && /beneficio/.test(t)) return 'carta_concessao';
  return classificarComum(t) || 'outro'; // cartas do INSS primeiro: elas citam CadÚnico, CTPS etc.
}

/**
 * Documentos de identificação, residência, renda, trabalho e saúde (tipos de `lib/escritorio/documentos.mjs`), pelo texto
 * sem acento e em minúsculas. Do mais específico para o mais genérico; null quando nada bate. Heurística: a advogada confere.
 */
function classificarComum(t) {
  const regras = [
    ['cnh', /carteira nacional de habilitacao/],
    ['certidao_nascimento', /certidao de nascimento/],
    ['certidao_casamento', /certidao de casamento/],
    ['certidao_obito', /certidao de obito/],
    ['ppp', /perfil profissiografico previdenciario/],
    ['ltcat', /\bltcat\b|laudo tecnico das condicoes ambientais/],
    ['ctps', /carteira de trabalho|\bctps\b/],
    ['cadunico', /cadastro unico|cadunico|folha resumo/],
    ['cpf', /comprovante de inscricao no cpf|cadastro de pessoas fisicas/],
    ['rg', /carteira de identidade|registro geral/],
    ['autodeclaracao_rural', /autodeclaracao.*(segurado especial|atividade rural|trabalhador rural)/s],
    ['declaracao_hipossuficiencia', /hipossuficiencia/],
    ['procuracao', /procuracao|outorgante/],
    ['contrato', /contrato de (prestacao de servicos|honorarios)/],
    ['extrato_beneficio', /historico de creditos|\bhiscre\b|extrato de pagamento de beneficio/],
    ['contracheque', /contracheque|holerite|demonstrativo de pagamento/],
    ['laudo', /laudo medico|laudo pericial|relatorio medico/],
    ['atestado', /atestado medico|atesto para os devidos fins/],
    ['receita', /receituario|prescricao medica/],
    ['exame', /resultado de exame|ressonancia|tomografia|radiografia|hemograma|eletroneuromiografia/],
    ['comprovante_residencia', /(unidade consumidora|kwh|consumo de agua|fatura de (energia|agua|telefone|internet|gas))/],
  ];
  const achou = regras.find(([, re]) => re.test(t));
  return achou ? achou[0] : null;
}

/** Tipo do inventário do caso (`TIPOS_DOCUMENTO`) para o que o atendimento reconheceu: cartas do INSS viram `carta_inss`. */
export function tipoNoCaso(tipo) {
  if (!tipo || tipo === 'ilegivel' || tipo === 'outro') return null;
  return tipo.startsWith('carta_') ? 'carta_inss' : tipo;
}

/** Tipos que trazem o nome da pessoa e por isso só são arquivados como dela quando o nome da ficha aparece no texto. */
const COM_NOME = new Set(['rg', 'cnh', 'cpf', 'comprovante_residencia', 'cadunico', 'ctps', 'ppp', 'contracheque', 'extrato_beneficio',
  'laudo', 'atestado', 'receita', 'exame', 'cnis']);

/**
 * O documento é da pessoa que atende? Com nome na ficha, o primeiro e o último nome precisam aparecer no texto; sem
 * nome na ficha ou em tipo que não traz nome, devolve null (não dá para dizer) e a equipe confere.
 */
export function titularConfere(tipo, texto, nomeDaFicha) {
  if (!COM_NOME.has(tipo)) return null;
  const partes = semAcento(String(nomeDaFicha || '')).toLowerCase().replace(/\([^)]*\)/g, ' ').split(/\s+/).filter((x) => x.length > 2);
  if (partes.length < 2) return null;
  const t = semAcento(texto).toLowerCase();
  return t.includes(partes[0]) && t.includes(partes.at(-1));
}

/** Data da carta: "05/11/2026" ou "5 de novembro de 2026" (a primeira que aparecer depois de "data", senão a primeira). */
export function dataDaCarta(texto) {
  const iso = (d, m, a) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const valida = (d, m, a) => m >= 1 && m <= 12 && d >= 1 && d <= 31 && a >= 2000 && a <= 2100;
  const candidatos = [];
  for (const m of texto.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)) if (valida(+m[1], +m[2], +m[3])) candidatos.push({ i: m.index, d: iso(+m[1], +m[2], +m[3]) });
  for (const m of semAcento(texto).toLowerCase().matchAll(/(\d{1,2}) de ([a-z]+) de (\d{4})/g)) {
    const mes = MESES[m[2]];
    if (mes && valida(+m[1], mes, +m[3])) candidatos.push({ i: m.index, d: iso(+m[1], mes, +m[3]) });
  }
  if (!candidatos.length) return null;
  candidatos.sort((a, b) => a.i - b.i);
  const posData = semAcento(texto).toLowerCase().search(/\bdata\b|emitid|expedid/);
  const depois = posData >= 0 ? candidatos.find((c) => c.i >= posData) : null;
  return (depois || candidatos[0]).d;
}

/** Dados de uma carta do INSS. */
export function lerCarta(texto) {
  const nb = (texto.match(/\b(\d{3}\.?\d{3}\.?\d{3}-?\d)\b/) || [])[1] || null;
  const especie = (texto.match(/esp[ée]cie\s*:?\s*(\d{2}\s*[-–]\s*[^\n]{3,60})/i) || [])[1]?.trim() || null;
  const motivo = (texto.match(/motivo\s*:?\s*([^\n]{5,200})/i) || texto.match(/em raz[ãa]o d[eoa]s?\s+([^\n.]{5,200})/i) || [])[1]?.trim() || null;
  return { data: dataDaCarta(texto), nb, especie, motivo };
}

/** Resumo do CNIS para a advogada (rascunho do `adv cnis`, a conferir). */
export function resumirCnis(texto) {
  const r = lerCnis(texto);
  const inicios = r.periodos.map((p) => p.inicio).filter(Boolean).sort();
  const fins = r.periodos.map((p) => p.fim).filter(Boolean).sort();
  return {
    rascunho: r,
    linhas: [
      `${r.periodos.length} vínculo(s) e ${r.salarios.length} competência(s) com valor no rascunho`,
      ...(inicios.length ? [`primeiro registro: ${inicios[0].split('-').reverse().join('/')}`] : []),
      ...(fins.length ? [`último registro: ${fins.at(-1).split('-').reverse().join('/')}`] : []),
      ...r.avisos.slice(0, 3),
    ],
  };
}

/**
 * Analisa um documento recebido. `lerTexto` permite trocar a extração (testes).
 * @returns {{ tipo: string, texto: string, carta?: object, cnis?: object, linhas: string[] }}
 */
export function analisarDocumento(caminho, mime, { lerTexto = textoDoArquivo } = {}) {
  const texto = lerTexto(caminho, mime) || '';
  if (!texto.trim()) return { tipo: 'ilegivel', texto: '', linhas: ['não deu para ler o texto (foto escura, escrita à mão ou arquivo protegido): a equipe confere'] };
  const tipo = classificar(texto);
  if (tipo === 'cnis') {
    const c = resumirCnis(texto);
    return { tipo, texto, cnis: c.rascunho, linhas: c.linhas };
  }
  if (tipo.startsWith('carta_')) {
    const carta = lerCarta(texto);
    return {
      tipo, texto, carta,
      linhas: [
        ...(carta.data ? [`data da carta: ${carta.data.split('-').reverse().join('/')}`] : ['data da carta não encontrada']),
        ...(carta.nb ? [`NB: ${carta.nb}`] : []),
        ...(carta.especie ? [`espécie: ${carta.especie}`] : []),
        ...(carta.motivo ? [`motivo: ${carta.motivo}`] : []),
      ],
    };
  }
  // Tipo comum reconhecido (RG, CNH, comprovante…): dizer qual; antes saía "sem tipo reconhecido" mesmo reconhecendo.
  const nome = TIPOS_DOCUMENTO[tipo]?.[1];
  return { tipo, texto, linhas: [nome ? `parece ${nome} (pelo texto do arquivo): a equipe confere` : 'documento sem tipo reconhecido: a equipe confere'] };
}

export const NOMES_TIPO = {
  cnis: 'CNIS', carta_indeferimento: 'carta de indeferimento do INSS', carta_exigencia: 'carta de exigência do INSS',
  carta_concessao: 'carta de concessão do INSS', outro: 'documento', ilegivel: 'documento ilegível',
};
