// Contrato da pasta de um caso e do escritório. Fonte única: ETAPAS, BENEFICIOS e ARQUIVOS_DA_ETAPA,
// repetidos em `referencias/caso.md` e em `modelos/caso/` (o teste `coerencia` compara).
import { existsSync, mkdirSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroAdv } from '../nucleo/erro.mjs';
import { paraDia, paraIso, iso, hojeLocal, formatarBr } from '../nucleo/datas.mjs';
/** Data dos avisos do caso no formato de quem lê (dd/mm/aaaa); se não for data, fica como veio. */
export const dataBr = (x) => { try { return formatarBr(x); } catch { return String(x); } };
import { criarCalendario } from './prazos.mjs';
import { registrarHistorico } from './historico.mjs';
import { erroDoCampoDigitado } from '../nucleo/validar.mjs';
import { CARIMBO } from '../nucleo/versao.mjs';
import { hashArquivos, conferirHash } from '../nucleo/hash.mjs';
import { lerCorrecoes, lerVeredito } from './caso-revisao.mjs';
import { listarCasos } from './caso-painel.mjs';

export const ETAPAS = [
  'contato', 'triagem', 'viabilidade', 'contratacao', 'documentos', 'calculo', 'estrategia', 'pesquisa', 'redacao',
  'revisao', 'protocolo', 'acompanhamento', 'pagamento', 'encerrado',
];

export const BENEFICIOS = [
  'aposentadoria', 'aposentadoria_especial', 'aposentadoria_rural', 'bpc_loas', 'incapacidade', 'pensao_por_morte',
  'salario_maternidade', 'auxilio_acidente', 'revisao', 'planejamento', 'outro',
];

/** Arquivo que cada etapa precisa ter produzido (relativo à pasta do caso) para o caso seguir adiante. */
export const ARQUIVOS_DA_ETAPA = {
  contato: ['adv/contato.md'],
  triagem: ['adv/triagem.md'],
  viabilidade: ['adv/viabilidade.md'],
  contratacao: ['adv/contratacao.md'],
  documentos: ['adv/analise-documental.md'],
  calculo: ['adv/calculo.json', 'adv/planejamento.md'],
  estrategia: ['adv/estrategia.md'],
  pesquisa: ['adv/pesquisa.md'],
  redacao: ['adv/pecas'],
  revisao: ['adv/revisao.md'],
  pagamento: ['adv/financeiro.md'],
};

export const TIPOS_AGENDA = ['atendimento', 'retorno', 'pericia_medica', 'avaliacao_social', 'audiencia', 'entrevista_rural', 'outro'];
/**
 * Tipo da próxima ação (0.141.0; LíderHub: Tarefa, Ligação, Reunião, E-mail): só registro, para o ícone na lista e na
 * agenda. Nada liga, marca reunião nem envia e-mail. Fonte única = referencias/caso.md = painel-web/publico/nomes.json.
 */
export const TIPOS_ACAO = ['tarefa', 'ligar', 'reuniao', 'email'];
/** Próxima ação nova: o tipo vem do pedido; sem tipo, fica o de antes se a descrição não mudou. */
export function proximaAcao(atual, { descricao, data, responsavel, tipo } = {}, responsavelDoCaso = '') {
  if (tipo != null && tipo !== '' && !TIPOS_ACAO.includes(String(tipo))) throw new ErroAdv(`--tipo é ${TIPOS_ACAO.join(', ')}`);
  const t = tipo ? String(tipo) : atual?.descricao === descricao ? atual?.tipo || '' : '';
  return { descricao, data, responsavel: responsavel || responsavelDoCaso || '', ...(t ? { tipo: t } : {}) };
}
export const CAMPOS_CLIENTE = ['nome', 'cpf', 'rg', 'nascimento', 'nacionalidade', 'estado_civil', 'profissao', 'endereco', 'telefone', 'email', 'cidade_uf', 'contato_confianca', 'canal_preferido', 'origem', 'consentimento_lgpd', 'consentimento_em'];
export const CAMPOS_CONTRATO = ['modelo', 'honorarios_percentual', 'honorarios_outros', 'assinado_em', 'meio_assinatura', 'procuracao_em'];
/** Benefício (concedido, indeferido ou em pedido): datas que a vigia de direitos acompanha (referencias/vigia.md). */
export const CAMPOS_BENEFICIO = ['nb', 'especie', 'der', 'dib', 'primeira_prestacao', 'indeferido_em', 'dcb', 'cadunico_atualizado_em', 'dispensa_revisao'];
const CAMPOS_DATA = ['nascimento', 'assinado_em', 'consentimento_em', 'procuracao_em', 'der', 'dib', 'primeira_prestacao', 'indeferido_em', 'dcb', 'cadunico_atualizado_em'];
/** Portão 1. Devolver e assumir: decisão do dono, 03/12/2026 (docs/plano-servidor-do-escritorio.md, Lote C). */
export const DECISOES_VIABILIDADE = ['aceitar', 'recusar', 'planejar', 'devolver', 'assumir'];
/** Portões (referencias/escritorio.md): etapa → número. Nenhum é automático; quem decide é a advogada. */
export const PORTOES = { viabilidade: 1, estrategia: 2, revisao: 3 };
/** Decisões dos portões 2 e 3 (o 1 é DECISOES_VIABILIDADE, por `adv caso decidir`). */
export const DECISOES_PORTAO = { 2: ['aprovar', 'devolver', 'assumir'], 3: ['assinar', 'devolver', 'assumir'] };
/** Quem refaz quando a advogada devolve para a IA (o especialista que preparou o que ela leu no portão). */
export const AGENTE_QUE_REFAZ = { 1: 'estrategista', 2: 'estrategista', 3: 'redator' };
/** Devolver vai para a IA (pedido ao especialista) ou para uma pessoa da equipe (pedido para ela). */
export const DESTINOS_DEVOLUCAO = ['ia', 'pessoa'];
/** O que a advogada lê e aprova em cada portão: os .md da etapa (o hash vai para o registro). */
export const arquivosDoPortao = (etapa) => (ARQUIVOS_DA_ETAPA[etapa] || []).filter((rel) => rel.endsWith('.md'));

/**
 * Como o caso terminou (mede a efetividade: o cliente obteve o que pedia?). Cada resultado vale como favorável,
 * parcial, desfavorável ou neutro (desistência e arquivamento não entram na taxa de êxito).
 */
export const DESFECHOS = {
  concedido: 'favoravel', procedente: 'favoravel', acordo: 'favoravel', parcial: 'parcial',
  indeferido: 'desfavoravel', improcedente: 'desfavoravel', desistencia: 'neutro', arquivado: 'neutro',
};

/** Registra o desfecho do caso (resultado, data, valor recuperado opcional). Só grava; não muda a etapa. */
export function registrarDesfecho(pasta, { resultado, em, valor, nota = '', por = '' }) {
  if (!DESFECHOS[resultado]) throw new ErroAdv(`Resultado "${resultado}" inválido`, { resultados: Object.keys(DESFECHOS) });
  const data = em ? iso(em) : hojeLocal();
  let v;
  if (valor !== undefined && valor !== null && valor !== '') {
    v = Number(String(valor).replace(',', '.'));
    if (!Number.isFinite(v) || v < 0) throw new ErroAdv(`Valor inválido: "${valor}" (use um número, em reais)`);
  }
  const d = alterarCaso(pasta, (c) => {
    c.desfecho = { resultado, em: data, ...(v !== undefined ? { valor: v } : {}), nota, por };
    return c.desfecho;
  });
  anotar(pasta, { tipo: 'nota', texto: `Desfecho: ${resultado}${v !== undefined ? ` (R$ ${v.toFixed(2).replace('.', ',')})` : ''}${nota ? ` — ${nota}` : ''}`, por });
  return d;
}

/** Modelos que o ADV usa nos agentes (referência `roteamento`). */
export const MODELOS_IA = ['haiku', 'sonnet', 'opus'];

/**
 * Registra uma chamada de agente no caso (agente, modelo, etapa): é o que permite ver, na eficiência, onde o modelo
 * maior está sendo usado. Conta chamadas, não dinheiro: o custo real vem da conta do Claude, não do ADV.
 */
export function registrarChamadaIa(pasta, { agente, modelo, etapa }) {
  if (!/^[a-z][a-z-]*$/.test(String(agente || ''))) throw new ErroAdv(`Agente inválido: "${agente || ''}" (use o nome do agente, ex.: redator)`);
  if (!MODELOS_IA.includes(modelo)) throw new ErroAdv(`Modelo "${modelo || ''}" inválido`, { modelos: MODELOS_IA });
  if (etapa && !ETAPAS.includes(etapa)) throw new ErroAdv(`Etapa "${etapa}" desconhecida`, { etapas: ETAPAS });
  return alterarCaso(pasta, (c) => {
    const x = { em: hojeLocal(), agente, modelo, etapa: etapa || c.etapa };
    c.ia = [...(c.ia || []), x].slice(-300);
    return x;
  });
}

/**
 * Registra a decisão do advogado sobre a viabilidade (portão 1). Recusar encerra o caso. Com adv/viabilidade.md, grava o
 * SHA-256 do que foi lido; `hash` (o que a pessoa viu) precisa conferir com o arquivo de agora.
 */
export function decidirViabilidade(pasta, { decisao, por, motivo = '', hash = '' }) {
  if (!DECISOES_VIABILIDADE.includes(decisao)) throw new ErroAdv(`Decisão "${decisao}" inválida`, { decisoes: DECISOES_VIABILIDADE });
  if (!por) throw new ErroAdv('Informe quem decidiu (--por): a decisão é do advogado responsável');
  if (decisao === 'devolver' && !String(motivo).trim()) throw new ErroAdv('Diga o que precisa mudar (--motivo) ao devolver');
  const rels = arquivosDoPortao('viabilidade').filter((rel) => existsSync(join(pasta, rel)));
  if (hash && !rels.length) throw new ErroAdv('--hash informado, mas não há adv/viabilidade.md para conferir');
  const h = rels.length ? hashArquivos(pasta, rels) : null;
  if (h) conferirHash(hash, h.pacote);
  const lido = h ? { arquivos: h.arquivos, pacote: h.pacote } : {};
  const r = alterarCaso(pasta, (c) => {
    c.decisao_viabilidade = { decisao, data: hoje(), por, motivo, ...lido };
    c.aprovacoes = [...(c.aprovacoes || []), { portao: 1, etapa: 'viabilidade', decisao, por, data: hoje(), em: new Date().toISOString(), motivo, ...lido }];
    return c.decisao_viabilidade;
  });
  if (decisao === 'recusar') mudarEtapa(pasta, 'encerrado', `recusado na viabilidade: ${motivo}`);
  return r;
}

/**
 * Portão 2 (estratégia) ou 3 (revisão): a advogada aprova (ou assina) ou devolve, com o SHA-256 do que leu. O caso
 * precisa estar na etapa do portão e o arquivo dela precisa existir; `hash` (o que a pessoa viu) precisa conferir.
 * Não muda a etapa: quem avança é a equipe, depois da decisão.
 */
export function aprovarPortao(pasta, { portao, decisao, por, motivo = '', hash = '' }) {
  const n = Number(portao);
  if (!DECISOES_PORTAO[n]) throw new ErroAdv('Use --portao 2 ou 3 (o portão 1 é "adv caso decidir")');
  const etapa = Object.keys(PORTOES).find((e) => PORTOES[e] === n);
  const d = decisao || DECISOES_PORTAO[n][0];
  if (!DECISOES_PORTAO[n].includes(d)) throw new ErroAdv(`Decisão "${d}" inválida no portão ${n}`, { decisoes: DECISOES_PORTAO[n] });
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem decidiu (--por): a decisão é da advogada');
  if (d === 'devolver' && !String(motivo).trim()) throw new ErroAdv('Diga o que precisa mudar (--motivo) ao devolver');
  const caso = lerCaso(pasta);
  if (caso.etapa !== etapa) throw new ErroAdv(`O caso está na etapa ${caso.etapa}; o portão ${n} é na etapa ${etapa}`);
  const h = hashArquivos(pasta, arquivosDoPortao(etapa));
  conferirHash(hash, h.pacote);
  const registro = { portao: n, etapa, decisao: d, por: String(por).trim(), data: hoje(), em: new Date().toISOString(), motivo: String(motivo).trim(), arquivos: h.arquivos, pacote: h.pacote };
  alterarCaso(pasta, (c) => { c.aprovacoes = [...(c.aprovacoes || []), registro]; });
  anotar(pasta, { texto: `Portão ${n} (${etapa}): ${d} por ${registro.por}${registro.motivo ? `: ${registro.motivo}` : ''}. SHA-256 ${h.pacote.slice(0, 12)}…`, por: registro.por });
  return registro;
}

/** Dias úteis entre o prazo interno e o fatal. */
export const ANTECEDENCIA_INTERNA = 2;

/** Etapas que podem ser puladas conforme o benefício (o cálculo de tempo não se aplica ao BPC, por exemplo). */
export const ETAPAS_OPCIONAIS = { bpc_loas: ['calculo'], incapacidade: ['calculo'], pensao_por_morte: ['calculo'], salario_maternidade: ['calculo'] };

export const MODELO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'modelos', 'caso');

export const lerJson = (arq) => {
  try {
    return JSON.parse(readFileSync(arq, 'utf8'));
  } catch (e) {
    throw new ErroAdv(`Não consegui ler ${arq}: ${e.message}`);
  }
};
export const gravarJson = (arq, obj) => {
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(arq, JSON.stringify(obj, null, 2) + '\n');
};

/** Grava o resultado de uma calculadora com o carimbo da versão (`gerado_por`), conferido pelo verificador. */
export const gravarResultado = (arq, obj) => gravarJson(arq, { gerado_por: CARIMBO, ...obj });
/** Resultados de calculadora que o verificador confere quanto à versão que os gravou. */
export const RESULTADOS_GRAVADOS = ['calculo', 'bpc', 'rural', 'maternidade', 'atrasados', 'qualidade'];
/** Arquivos de adv/pecas/ que não são peça (notas do Redator): o verificador não os confere como peça. */
export const ehNotaDePeca = (f) => /^notas?-/.test(f);

export const hoje = () => hojeLocal();

/** Cria a pasta de um caso a partir do modelo. */
export function criarCaso(pasta, { beneficio = 'aposentadoria', fase = 'administrativa', apelido, etapa: etapaInicial = 'contato' } = {}) {
  if (!ETAPAS.includes(etapaInicial)) throw new ErroAdv(`Etapa "${etapaInicial}" desconhecida`, { etapas: ETAPAS });
  if (!BENEFICIOS.includes(beneficio)) throw new ErroAdv(`Benefício "${beneficio}" desconhecido`, { beneficios: BENEFICIOS });
  if (existsSync(join(pasta, 'caso.json'))) throw new ErroAdv(`Já existe um caso em ${pasta}`);
  mkdirSync(pasta, { recursive: true });
  cpSync(MODELO, pasta, { recursive: true, force: false, errorOnExist: false });
  const caso = lerJson(join(pasta, 'caso.json'));
  Object.assign(caso, {
    id: basename(pasta),
    apelido: apelido || basename(pasta),
    beneficio_alvo: beneficio,
    fase,
    etapa: etapaInicial,
    criado_em: hoje(),
    atualizado_em: hoje(),
  });
  if (ETAPAS.indexOf(etapaInicial) > 0) caso.etapas_puladas = ETAPAS.slice(0, ETAPAS.indexOf(etapaInicial));
  gravarJson(join(pasta, 'caso.json'), caso);
  return caso;
}

export function lerCaso(pasta) {
  const arq = join(pasta, 'caso.json');
  if (!existsSync(arq)) throw new ErroAdv(`Não há caso.json em ${pasta} (crie com "adv caso novo")`);
  return lerJson(arq);
}

/** Avança ou volta a etapa, registrando no histórico. */
/**
 * O portão da etapa `etapa` está liberado? Viabilidade: decisão aceitar ou planejar. Estratégia e revisão: a última
 * decisão do portão é aprovar ou assinar e o SHA-256 dos arquivos de agora é o mesmo que a advogada leu (mudou depois,
 * precisa decidir de novo). Devolve null se liberado, ou o motivo.
 */
export function portaoPendente(pasta, caso, etapa) {
  const n = PORTOES[etapa];
  if (!n) return null;
  if (n === 1) {
    const d = caso.decisao_viabilidade?.decisao;
    return d === 'aceitar' || d === 'planejar' ? null : 'a advogada ainda não decidiu a viabilidade (adv caso decidir)';
  }
  const ult = [...(caso.aprovacoes || [])].reverse().find((a) => a.portao === n);
  if (!ult || ult.decisao === 'devolver' || ult.decisao === 'assumir') return `a advogada ainda não ${n === 3 ? 'assinou a revisão' : 'aprovou a estratégia'} (adv caso aprovar --portao ${n})`;
  const rels = arquivosDoPortao(etapa).filter((rel) => existsSync(join(pasta, rel)));
  if (ult.pacote && rels.length && hashArquivos(pasta, rels).pacote !== ult.pacote) return `o arquivo do portão ${n} mudou depois da decisão da advogada: ela precisa decidir de novo`;
  return null;
}

/** O que impede, pelos portões, ir da etapa atual para `etapa` (null se nada). Voltar e encerrar não passam por portão. */
export function bloqueioDePortao(pasta, caso, etapa) {
  const de = ETAPAS.indexOf(caso.etapa);
  const para = ETAPAS.indexOf(etapa);
  if (para <= de || etapa === 'encerrado') return null;
  const pend = portaoPendente(pasta, caso, caso.etapa);
  if (pend) return { portao: PORTOES[caso.etapa], mensagem: `Não dá para sair de ${caso.etapa}: ${pend}` };
  const pulado = ETAPAS.slice(de + 1, para).find((e) => PORTOES[e]);
  if (pulado) return { portao: PORTOES[pulado], mensagem: `Ir de ${caso.etapa} para ${etapa} pula o portão ${PORTOES[pulado]} (${pulado}): o caso precisa passar por ele` };
  return null;
}

export function mudarEtapa(pasta, etapa, nota = '', { pularMotivo = '', por = '' } = {}) {
  if (!ETAPAS.includes(etapa)) throw new ErroAdv(`Etapa "${etapa}" desconhecida`, { etapas: ETAPAS });
  const caso = lerCaso(pasta);
  const de = ETAPAS.indexOf(caso.etapa);
  const para = ETAPAS.indexOf(etapa);
  // Portões: para a frente, só com a decisão da advogada; e nenhum portão se pula. Encerrar e voltar ficam livres.
  const bloqueio = bloqueioDePortao(pasta, caso, etapa);
  if (bloqueio) throw new ErroAdv(bloqueio.mensagem, { portao: bloqueio.portao });
  const opcionais = ETAPAS_OPCIONAIS[caso.beneficio_alvo] || [];
  const puladas = ETAPAS.slice(de + 1, para).filter((e) => !opcionais.includes(e) && !(caso.etapas_puladas || []).includes(e) && e !== 'encerrado');
  if (puladas.length) {
    if (!pularMotivo) throw new ErroAdv(`Ir de ${caso.etapa} para ${etapa} pula ${puladas.join(', ')}: informe --pular-motivo`);
    caso.etapas_puladas = [...new Set([...(caso.etapas_puladas || []), ...puladas])];
    nota = `${nota ? `${nota}; ` : ''}pulou ${puladas.join(', ')}: ${pularMotivo}`;
  }
  const passo = { data: hoje(), de: caso.etapa, para: etapa, nota, ...(String(por).trim() ? { por: String(por).trim() } : {}) };
  // Volta da revisão: guarda quem e o quê a revisão reprovou (revisao.md é reescrito na revisão seguinte).
  const arqRev = join(pasta, 'adv/revisao.md');
  if (caso.etapa === 'revisao' && para < de && existsSync(arqRev)) {
    const texto = readFileSync(arqRev, 'utf8');
    if (lerVeredito(texto) === 'REPROVADO') passo.reprovacao = lerCorrecoes(texto).map(({ agente, criterio }) => ({ agente, criterio }));
  }
  caso.historico = [...(caso.historico || []), passo];
  caso.etapa = etapa;
  caso.atualizado_em = hoje();
  gravarJson(join(pasta, 'caso.json'), caso);
  return caso;
}

/** Prazo interno: ANTECEDENCIA_INTERNA dias úteis antes do fatal (calendário da Justiça Federal). */
export function prazoInterno(vencimento, calendario = criarCalendario({ justica: 'federal' })) {
  let d = paraDia(vencimento);
  let n = 0;
  while (n < ANTECEDENCIA_INTERNA) {
    d -= 1;
    if (calendario.util(paraIso(d))) n++;
  }
  return paraIso(d);
}

/**
 * Campos que entram no pacote de contratação (contrato, procurações, declarações): mudou um deles depois de o pacote
 * aprovado e antes de assinado, a aprovação cai (vai para `contrato.pacote_anterior`) e o pacote precisa ser refeito e
 * aprovado de novo. Depois de assinado, modelo e honorários não mudam (decisão do dono, 03/12/2026; referencias/caso.md).
 */
export const CAMPOS_DO_PACOTE = { cliente: ['nome', 'cpf', 'rg', 'nacionalidade', 'estado_civil', 'profissao', 'endereco'], contrato: ['modelo', 'honorarios_percentual', 'honorarios_outros'] };
/** Campos mascarados no registro de alterações (só os 2 últimos dígitos). */
export const CAMPOS_MASCARADOS = ['cpf', 'rg'];
const mascarar = (k, v) => (CAMPOS_MASCARADOS.includes(k) && v != null && v !== '' ? `•••${String(v).replace(/\D/g, '').slice(-2)}` : v);

/**
 * Troca o responsável pelo caso (vazio tira). A próxima ação que era do responsável anterior (ou de ninguém) acompanha;
 * a que foi dada a outra pessoa fica. A mudança vai para `caso.alteracoes` e para o histórico.
 */
export function definirResponsavel(pasta, nome, { por = '' } = {}) {
  const caso = lerCaso(pasta);
  const de = caso.responsavel || '';
  const para = String(nome || '').trim().slice(0, 80);
  if (de === para) return { de, para, mudou: false };
  caso.responsavel = para;
  const pa = caso.proxima_acao;
  if (pa && (!pa.responsavel || pa.responsavel === de)) pa.responsavel = para;
  caso.alteracoes = [...(caso.alteracoes || []), { em: new Date().toISOString(), por: String(por || '').trim(), grupo: 'caso', campo: 'responsavel', de, para }];
  caso.atualizado_em = hoje();
  gravarJson(join(pasta, 'caso.json'), caso);
  registrarHistorico(pasta, { por, acao: 'campo', alvo: 'caso', campo: 'responsavel', de, para });
  return { de, para, mudou: true };
}

/**
 * Nota do caso (item 210 do LíderHub, 0.141.0): um texto fixo, à vista na coluna da ficha, que se reescreve (ao
 * contrário das anotações, que são datadas e ficam na linha do tempo). Até `LIMITE_NOTA_CASO` caracteres; vazio apaga.
 * Cada troca fica em `alteracoes` e no historico.jsonl (de/para).
 */
export const LIMITE_NOTA_CASO = 1000;
export function definirNotaDoCaso(pasta, texto, { por = '' } = {}) {
  const para = String(texto ?? '').replace(/\r\n?/g, '\n').trim();
  if (para.length > LIMITE_NOTA_CASO) throw new ErroAdv(`A nota do caso passa de ${LIMITE_NOTA_CASO} caracteres`);
  if (!String(por || '').trim()) throw new ErroAdv('Informe --por <nome> (quem escreveu a nota)');
  const caso = lerCaso(pasta);
  const de = caso.nota?.texto || '';
  if (de === para) return { de, para, mudou: false };
  caso.nota = para ? { texto: para, por: String(por).trim().slice(0, 80), em: new Date().toISOString() } : null;
  if (!para) delete caso.nota;
  caso.alteracoes = [...(caso.alteracoes || []), { em: new Date().toISOString(), por: String(por).trim(), grupo: 'caso', campo: 'nota', de, para }];
  caso.atualizado_em = hoje();
  gravarJson(join(pasta, 'caso.json'), caso);
  registrarHistorico(pasta, { por, acao: 'campo', alvo: 'caso', campo: 'nota', de, para });
  return { de, para, mudou: true };
}

/**
 * Atualiza campos de um objeto do caso (cliente, contrato, benefício), validando os nomes. Com `validar` (o que a pessoa digita pelo painel ou pelo `adv caso`), CPF, telefone e e-mail com formato errado não são gravados. Os fluxos automáticos (WhatsApp, sincronização) gravam o que chegou. Cada valor que muda fica em
 * `caso.alteracoes` (quando, quem, grupo, campo, de, para; CPF e RG mascarados).
 */
export function atualizarCampos(pasta, grupo, valores, { por = '', validar = false } = {}) {
  const permitidos = grupo === 'cliente' ? CAMPOS_CLIENTE : grupo === 'contrato' ? CAMPOS_CONTRATO : grupo === 'beneficio' ? CAMPOS_BENEFICIO : null;
  if (!permitidos) throw new ErroAdv(`Grupo "${grupo}" desconhecido`);
  const caso = lerCaso(pasta);
  const alvo = { ...(caso[grupo] || {}) };
  const mudou = [];
  for (const [k, v] of Object.entries(valores)) {
    if (!permitidos.includes(k)) throw new ErroAdv(`Campo "${k}" não existe em ${grupo}`, { campos: permitidos });
    if (validar && grupo === 'cliente') { const erro = erroDoCampoDigitado(k, v); if (erro) throw new ErroAdv(`${k}: ${erro}. Nada foi gravado.`); }
    const novo = CAMPOS_DATA.includes(k) && v ? iso(v) : ['consentimento_lgpd', 'dispensa_revisao'].includes(k) ? v === true || v === 'true' || v === 'sim' : k === 'honorarios_percentual' ? Number(v) : v;
    if (JSON.stringify(alvo[k] ?? null) !== JSON.stringify(novo ?? null)) mudou.push({ campo: k, de: alvo[k] ?? null, para: novo ?? null });
    alvo[k] = novo;
  }
  const doPacote = mudou.filter((m) => (CAMPOS_DO_PACOTE[grupo] || []).includes(m.campo));
  const ct = caso.contrato || {};
  if (grupo === 'contrato' && ct.assinado_em && doPacote.length) throw new ErroAdv(`O contrato foi assinado em ${ct.assinado_em}: ${doPacote.map((m) => m.campo).join(', ')} não muda mais. Faça um aditivo.`);
  caso[grupo] = alvo;
  if (doPacote.length && ct.pacote_aprovado_por && !ct.assinado_em) {
    const anterior = Object.fromEntries(Object.entries(caso.contrato || {}).filter(([k]) => k.startsWith('pacote_')));
    caso.contrato = Object.fromEntries(Object.entries(caso.contrato || {}).filter(([k]) => !k.startsWith('pacote_')));
    caso.contrato.pacote_anterior = { ...anterior, desfeito_em: hoje(), motivo: `mudou ${doPacote.map((m) => `${grupo}.${m.campo}`).join(', ')}` };
    caso.contrato.pacote_desatualizado = true;
  }
  if (mudou.length) caso.alteracoes = [...(caso.alteracoes || []), ...mudou.map((m) => ({ em: new Date().toISOString(), por: String(por || '').trim(), grupo, campo: m.campo, de: mascarar(m.campo, m.de), para: mascarar(m.campo, m.para) }))];
  caso.atualizado_em = hoje();
  gravarJson(join(pasta, 'caso.json'), caso);
  for (const m of mudou) registrarHistorico(pasta, { por, acao: 'campo', alvo: grupo, campo: m.campo, de: m.de ?? '', para: m.para ?? '' });
  return alvo;
}

/** Aplica uma mudança qualquer ao caso.json e grava. */
export function alterarCaso(pasta, fn) {
  const caso = lerCaso(pasta);
  const r = fn(caso);
  caso.atualizado_em = hoje();
  gravarJson(join(pasta, 'caso.json'), caso);
  return r ?? caso;
}

export const TIPOS_ANOTACAO = ['nota', 'documento', 'prazo', 'intimacao', 'movimento', 'agenda', 'aviso'];

/** Anotação no histórico do caso (nota rápida, documento recebido, prazo cumprido ou lançado), com data e autor. */
export function anotar(pasta, { texto, por = '', tipo = 'nota', data = hoje() }) {
  if (!String(texto || '').trim()) throw new ErroAdv('Informe o texto da anotação');
  if (!TIPOS_ANOTACAO.includes(tipo)) throw new ErroAdv(`Tipo de anotação "${tipo}" desconhecido`, { tipos: TIPOS_ANOTACAO });
  const a = { data: iso(data), tipo, texto: String(texto).trim().slice(0, 500), por };
  return alterarCaso(pasta, (c) => { c.anotacoes = [...(c.anotacoes || []), a]; return a; });
}

/** Benefício no nome da pasta do caso (curto, sem acento). */
export const NOMES_PASTA_BENEFICIO = {
  aposentadoria: 'aposentadoria', aposentadoria_especial: 'aposentadoria-especial', aposentadoria_rural: 'rural', bpc_loas: 'bpc',
  incapacidade: 'incapacidade', pensao_por_morte: 'pensao', salario_maternidade: 'maternidade', auxilio_acidente: 'auxilio-acidente',
  revisao: 'revisao', planejamento: 'planejamento', outro: 'outro',
};
const slugPasta = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * Pasta padrão de um caso novo: <ano>-<nº>-<nome>-<benefício>[-<detalhe>] (ex.: 2026-001-joana-silva-bpc-deficiencia).
 * Nome: primeiro e último nome do beneficiário. O número segue o maior do ano em casos/. O id do caso é o nome da pasta.
 */
export function pastaPadrao(escritorio, { nome, beneficio = 'outro', detalhe = '', ano = new Date().getFullYear() } = {}) {
  if (!BENEFICIOS.includes(beneficio)) throw new ErroAdv(`Benefício "${beneficio}" desconhecido`, { beneficios: BENEFICIOS });
  const partes = slugPasta(String(nome || '').replace(/\([^)]*\)/g, ' ')).split('-').filter(Boolean);
  const curto = partes.length > 1 ? `${partes[0]}-${partes.at(-1)}` : partes[0] || 'cliente';
  const seq = listarCasos(escritorio).map((p) => basename(p)).filter((n) => n.startsWith(`${ano}-`)).map((n) => Number(n.split('-')[1]) || 0);
  const num = String(Math.max(0, ...seq) + 1).padStart(3, '0');
  return join(escritorio, 'casos', [ano, num, curto, NOMES_PASTA_BENEFICIO[beneficio], slugPasta(detalhe).slice(0, 30)].filter(Boolean).join('-'));
}

/** Acrescenta um evento à agenda do caso. Repetir tipo, data e hora (ou completar a hora que faltava) atualiza; outra hora é outro. */
export function agendar(pasta, evento) {
  if (!TIPOS_AGENDA.includes(evento.tipo)) throw new ErroAdv(`Tipo de agenda "${evento.tipo}" desconhecido`, { tipos: TIPOS_AGENDA });
  if (evento.hora && !/^\d{2}:\d{2}$/.test(evento.hora)) throw new ErroAdv('Hora no formato HH:MM');
  const e = { avisado_7d: false, avisado_1d: false, realizado: false, local: '', descricao: '', hora: '', ...evento, data: iso(evento.data) };
  return alterarCaso(pasta, (c) => {
    c.agenda = [...(c.agenda || []).filter((x) => !(x.data === e.data && x.tipo === e.tipo && (!x.hora || x.hora === e.hora))), e].sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`));
    return c.agenda;
  });
}

/** Acrescenta um prazo ao caso (sem duplicar descrição + vencimento). */
export function registrarPrazo(pasta, prazo) {
  const caso = lerCaso(pasta);
  const p = { cumprido: false, conferido_por: '', ...prazo, vencimento: iso(prazo.vencimento) };
  p.interno = prazo.interno ? iso(prazo.interno) : prazoInterno(p.vencimento, criarCalendario({ justica: p.justica || 'federal' }));
  const lista = caso.prazos || [];
  if (!lista.some((x) => x.descricao === p.descricao && x.vencimento === p.vencimento)) lista.push(p);
  caso.prazos = lista.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  caso.atualizado_em = hoje();
  gravarJson(join(pasta, 'caso.json'), caso);
  return caso;
}





/** Marcadores de modelo que não podem sobrar numa peça pronta (gramática em modelos/pecas/LEIA-ME.md). */
export const MARCADORES_PENDENTES = [
  { re: /\{\{[^}]+\}\}/g, nome: 'campo {{…}} não preenchido' },
  { re: /\[\[pesquisa:[^\]]*\]\]/g, nome: 'precedente [[pesquisa: …]] não resolvido' },
  { re: /<!--\s*(SE:|FIM SE)/g, nome: 'bloco <!-- SE --> não resolvido' },
];


/**
 * Retrabalho por responsável: cada correção de uma revisão REPROVADA começa com `[agente · critério]`.
 * Fonte única com referencias/revisao.md (teste `producao` compara). Critério = linha da rubrica.
 */
export const AGENTES_REVISADOS = [
  'analista-documental', 'calculista', 'especialista-tempo-especial-rural', 'especialista-incapacidade-bpc',
  'especialista-salario-maternidade', 'estrategista', 'pesquisador-jurisprudencia', 'redator', 'financeiro',
];
export const CRITERIOS_REVISAO = ['conformidade', 'fatos', 'calculo', 'citacoes', 'estrategia', 'prazos', 'clareza', 'etica'];

// Revisão (pesquisa, peça, correções e veredito) e painel (verificar, listar, parecidos, arquivar e excluir) moram
// em arquivos próprios (modularização, 0.145.0); as listas de fonte única continuam aqui. Quem importa daqui recebe tudo.
export * from './caso-revisao.mjs';
export * from './caso-painel.mjs';
