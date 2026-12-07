// Marketing do escritório: campanhas de anúncio (Meta: Facebook e Instagram, conversa no WhatsApp) montadas no painel
// web (decisão do dono, 02/12/2026: o painel é o frontend do criador de campanhas; a equipe do EMA é o backend).
// Nada aqui publica: o fim é um pacote (JSON com hash + mídias) que a conta `claude` sobe ao Meta, pausado.
//
// Pasta (a convenção do EMA, docs/painel-e-publicacao.md e skills/campanha-completa/references/dossie.md do plugin ema):
//   <escritório>/marketing/                pasta de campanhas do EMA (o Claude roda aqui)
//     escritorio/                          o "cliente" do EMA: o próprio escritório (cliente.md, memoria.md, historico.md)
//       <AAAA-MM-DD>-<serviço>-<n>/        uma campanha (dossiê do EMA)
//         campanha.json                    o que o painel edita (este módulo)
//         midias/ADS.001.IMG.BPC.png       a mídia de cada anúncio
//         equipe/                          o que a equipe do EMA entregou (texto.json, peca-<anúncio>.json, auditoria.md)
//         pacote/pacote.json, PUBLICAR.md  o pacote gerado (hash SHA-256 do JSON canônico)
// A biblioteca não imprime nem encerra: lança ErroAdv.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, copyFileSync, statSync, rmSync, openSync, readSync, closeSync } from 'node:fs';
import { join, resolve, basename, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { ErroAdv } from '../nucleo/erro.mjs';
import { lerConfigAtendimento } from '../atendimento/config.mjs';
import { canalDoNumero } from '../atendimento/canais.mjs';

/** Canais do WhatsApp do escritório (Lote 2): a campanha manda as conversas para o canal de função marketing. */
function canaisDoAtendimento(esc) {
  try { return lerConfigAtendimento(esc, { exigir: false }).canais; } catch { return []; }
}
import { GERADOR_IMAGEM, gerarImagemFal } from '../fontes/fal.mjs';

/**
 * Temas dos anúncios, com o padrão que vem com cada um (público, texto, título). O padrão é escolha do ADV (o LíderHub só
 * mostrou o comportamento "o público e o texto vêm com o serviço"). Publicidade da advocacia (referencias/marketing.md,
 * fontes abertas em 02/12/2026): o Código de Ética (Res. 02/2015, art. 39) quer publicidade "meramente informativa", e o
 * Provimento 205/2021 (Anexo Único) só permite impulsionar em rede social o que não seja "oferta de serviços jurídicos".
 * Por isso o texto padrão explica o direito (conteúdo informativo, art. 2º, II e art. 4º do Provimento), sem oferecer o
 * serviço, sem promessa de resultado (art. 6º), sem valores nem gratuidade (art. 3º, I) e sem expressão persuasiva
 * (art. 3º, IV). Idades: 18 a 65 é o intervalo que o Meta aceita (65 = 65 ou mais).
 */
export const SERVICOS = {
  bpc_loas: { codigo: 'BPC', nome: 'BPC/LOAS', apoio: 'Idoso ou pessoa com deficiência de baixa renda', icone: 'accessibility',
    publico: { sexo: 'todos', idade_min: 25, idade_max: 65 },
    texto: 'O BPC/LOAS é um benefício assistencial pago a idosos a partir de 65 anos e a pessoas com deficiência, de família de baixa renda. Os requisitos são a idade ou a deficiência e a renda por pessoa da família, conferida pelo CadÚnico. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' },
  salario_maternidade: { codigo: 'MAT', nome: 'Salário-maternidade', apoio: 'Mãe que teve filho, adotou ou está grávida', icone: 'baby',
    publico: { sexo: 'mulheres', idade_min: 18, idade_max: 45 },
    texto: 'O salário-maternidade é pago à segurada do INSS no nascimento, na adoção ou na guarda para adoção. As regras de carência e de prazo mudam conforme o tipo de segurada: empregada, contribuinte individual, desempregada ou trabalhadora rural. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' },
  aposentadoria: { codigo: 'APOS', nome: 'Aposentadoria', apoio: 'Tempo de contribuição, idade, especial, rural', icone: 'hourglass',
    publico: { sexo: 'todos', idade_min: 45, idade_max: 65 },
    texto: 'Desde a reforma da Previdência (Emenda Constitucional 103/2019), quem já contribuía para o INSS pode se aposentar por regras de transição, que combinam idade, tempo de contribuição e pontos. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' },
  incapacidade: { codigo: 'INCAP', nome: 'Auxílio por incapacidade', apoio: 'Doença ou acidente que impede o trabalho', icone: 'stethoscope',
    publico: { sexo: 'todos', idade_min: 25, idade_max: 65 },
    texto: 'O auxílio por incapacidade temporária é pago a quem fica mais de 15 dias sem poder trabalhar por doença ou acidente, depois da perícia do INSS. Laudos e exames com data ajudam a mostrar desde quando a incapacidade existe. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' },
  auxilio_acidente: { codigo: 'ACID', nome: 'Auxílio-acidente', apoio: 'Sequela de acidente que reduziu a capacidade', icone: 'bandage',
    publico: { sexo: 'todos', idade_min: 25, idade_max: 65 },
    texto: 'O auxílio-acidente é uma indenização paga pelo INSS a quem ficou com sequela de acidente que reduziu a capacidade para o trabalho que fazia. Ele pode ser recebido junto com o salário. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' },
  pensao_por_morte: { codigo: 'PENS', nome: 'Pensão por morte', apoio: 'Dependentes de quem faleceu', icone: 'users',
    publico: { sexo: 'todos', idade_min: 25, idade_max: 65 },
    texto: 'A pensão por morte é paga aos dependentes de quem era segurado do INSS. Cônjuge, companheiro e filhos estão na primeira classe; a duração depende da idade do dependente e do tempo de união. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' },
  revisao: { codigo: 'REV', nome: 'Revisão de benefício', apoio: 'Quem já recebe e quer conferir o valor', icone: 'file-search',
    publico: { sexo: 'todos', idade_min: 50, idade_max: 65 },
    texto: 'O valor de um benefício do INSS pode ser conferido: a carta de concessão mostra os salários usados no cálculo. Há prazo de 10 anos para pedir a revisão, contado do primeiro pagamento. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' },
  outro: { codigo: 'OUTRO', nome: 'Outro serviço', apoio: 'Você escreve qual', icone: 'plus',
    publico: { sexo: 'todos', idade_min: 18, idade_max: 65 },
    texto: '' },
};
export const SEXOS = ['todos', 'mulheres', 'homens'];

/**
 * Termos que pedem atenção na publicidade da advocacia (Provimento 205/2021 do CFOAB, conferido em 02/12/2026 na página
 * oficial: art. 3º, I, valores, gratuidade e descontos; art. 3º, IV, expressões persuasivas, de autoengrandecimento ou de
 * comparação; art. 6º, promessa de resultado e casos concretos; Anexo Único, oferta de serviços em impulsionamento). É
 * um alerta, não um veredito: o painel mostra e a advogada confere (a conferência é obrigatória para gerar o pacote).
 * Fonte única: referencias/marketing.md (o teste marketing compara).
 */
export const ALERTAS_OAB = [
  { regra: 'art. 6º', motivo: 'promessa de resultado', como: 'Explique o direito em vez de garantir o resultado.', termos: ['garantido', 'garantida', 'garantimos', 'garantia de', '100%', 'com certeza', 'sem risco', 'você vai receber', 'vai conseguir', 'resultado certo', 'causa ganha', 'ganhamos', 'vitória'] },
  { regra: 'art. 3º, I', motivo: 'valores, gratuidade ou desconto', como: 'Tire a menção a valor, gratuidade ou desconto.', termos: ['grátis', 'gratuito', 'gratuita', 'sem custo', 'de graça', 'honorários', 'desconto', 'promoção', 'r$', 'só paga se ganhar', 'sem pagar nada'] },
  { regra: 'art. 3º, IV', motivo: 'expressão persuasiva, de autoengrandecimento ou comparação', como: 'Troque por uma descrição neutra, sem comparar nem apressar.', termos: ['o melhor', 'a melhor', 'os melhores', 'número 1', 'nº 1', 'maior escritório', 'especialistas em', 'imperdível', 'última chance', 'não perca', 'corra', 'urgente', 'só hoje'] },
  { regra: 'Anexo Único', motivo: 'oferta de serviço jurídico em anúncio impulsionado', como: 'Explique o direito; o convite fica só para tirar dúvidas no WhatsApp.', termos: ['contrate', 'contratar', 'nossos serviços', 'entramos com', 'cuidamos do seu', 'resolvemos', 'fazemos o seu pedido', 'pedimos para você'] },
];
/** Itens da conferência da advogada antes do pacote (Código de Ética, art. 39 e 41; Provimento 205/2021, art. 3º e 6º). */
export const CONFERENCIA_OAB = [
  'O texto e a imagem são informativos: explicam o direito, sem oferecer o serviço do escritório.',
  'Não prometem resultado nem mostram caso concreto, decisão ou valor obtido.',
  'Não falam de honorários, forma de pagamento, gratuidade nem desconto.',
  'Não usam expressão persuasiva, de autoengrandecimento ou de comparação.',
  'Não induzem a pessoa a entrar com ação.',
];
/**
 * Termos da lei que contêm um termo de alerta e não são publicidade: saem do texto antes de procurar. "Período de graça"
 * é o tempo em que a pessoa mantém a qualidade de segurada (Lei 8.213/91, art. 15), não gratuidade (primeiro teste real
 * do copywriter do EMA, 02/12/2026).
 */
export const TERMOS_DA_LEI = ['período de graça', 'periodo de graça'];
const sem = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Alertas de um texto: [{ regra, motivo, como, termo }], sem repetir o termo. `como` diz o que fazer (LíderHub, 07/12/2026). */
export function alertasDoTexto(texto) {
  let t = sem(texto);
  for (const x of TERMOS_DA_LEI) t = t.split(sem(x)).join(' ');
  const achados = [];
  for (const g of ALERTAS_OAB) for (const termo of g.termos) {
    const x = sem(termo);
    const re = new RegExp(`(^|[^a-z0-9])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`);
    if (re.test(t) && !achados.some((a) => a.termo === termo)) achados.push({ regra: g.regra, motivo: g.motivo, como: g.como, termo });
  }
  return achados;
}
/**
 * Alertas da campanha inteira (textos, título, mensagem pronta, saudação e o texto escrito na imagem gerada), com onde
 * estão. O texto da arte entra porque o LíderHub não confere a imagem e a dele saiu com o que o filtro barra no texto
 * (referencia-ui/24, 07/12/2026).
 */
export function alertasDaCampanha(c) {
  const onde = [...c.anuncios.map((a) => [`texto do anúncio ${Number(a.codigo.slice(4, 7))}`, a.texto]), ['título', c.titulo], ['mensagem pronta', c.whatsapp.mensagem], ['saudação', c.whatsapp.saudacao],
    ...c.anuncios.filter((a) => a.midia?.geracao?.texto_na_arte).map((a) => [`texto na arte do anúncio ${Number(a.codigo.slice(4, 7))}`, a.midia.geracao.texto_na_arte])];
  return onde.flatMap(([o, t]) => alertasDoTexto(t).map((a) => ({ ...a, onde: o })));
}
/** Faixas prontas de idade (como o LíderHub: Todas, 3 faixas, 65 ou mais e Outra). */
export const FAIXAS_IDADE = [[18, 65], [18, 35], [25, 45], [35, 55], [65, 65]];
/**
 * Limites. Título 40 (recomendado 27) e as mídias: os do EMA (verificar_dossie.py e docs/painel-e-publicacao.md, regras do
 * Meta conferidas em outubro de 2026, Marketing API v26). Texto principal 1.200: o limite que o LíderHub usa (não achei
 * o número na documentação pública do Meta; o Meta corta a exibição em ~125 caracteres com "Ver mais"). Mensagem pronta
 * 160, nome 120 e verba de R$ 1 a R$ 1.000 por dia: também os do LíderHub; acima disso, o painel pede para conversar com a
 * equipe (a verba é escolha da advogada, não regra do Meta).
 */
export const LIMITES = {
  texto: 1200, titulo: 40, titulo_recomendado: 27, mensagem: 160, saudacao: 500, nome: 120, numero: 40,
  verba_min_centavos: 100, verba_max_centavos: 100_000, anuncios: 10,
  imagem_bytes: 10 * 1024 * 1024, video_bytes: 20 * 1024 * 1024,
};
export const VERBAS_PRONTAS = [3000, 5000, 10000];
export const ESTADOS_CAMPANHA = ['rascunho', 'pacote', 'descartada'];
export const PASTA_MARKETING = 'marketing';
export const CLIENTE_EMA = 'escritorio';
export const ID_CAMPANHA = /^\d{4}-\d{2}-\d{2}-[a-z]+-\d{1,3}$/;
export const CODIGO_ANUNCIO = /^ADS\.\d{3}\.(IMG|VID)\.[A-Z]+$/;
const TIPOS_MIDIA = { '.jpg': ['imagem', 'image/jpeg'], '.jpeg': ['imagem', 'image/jpeg'], '.png': ['imagem', 'image/png'], '.mp4': ['video', 'video/mp4'], '.mov': ['video', 'video/quicktime'] };

const agora = () => new Date().toISOString();
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const pastaCampanhas = (esc) => join(resolve(esc), PASTA_MARKETING, CLIENTE_EMA);
const lerJ = (arq) => JSON.parse(readFileSync(arq, 'utf8'));
function gravarJ(arq, obj) {
  const tmp = `${arq}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(obj, null, 2)}\n`);
  renameSync(tmp, arq);
}
const limpar = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max * 2);

/** A pasta do "cliente" do EMA (o escritório), criada na primeira campanha com a ficha mínima que o EMA lê. */
function garantirCliente(esc, nomeEscritorio = '') {
  const base = pastaCampanhas(esc);
  mkdirSync(base, { recursive: true });
  const ficha = join(base, 'cliente.md');
  if (!existsSync(ficha)) {
    writeFileSync(ficha, `# ${nomeEscritorio || 'Escritório'}\n\nEscritório de advocacia previdenciária. Ficha criada pelo painel do ADV em ${agora().slice(0, 10)}; a equipe do EMA completa.\n\nAtualizado em: ${agora().slice(0, 10)} (painel do ADV)\n`);
    writeFileSync(join(base, 'memoria.md'), '# Memória\n\n- Publicidade da advocacia: Código de Ética da OAB (Res. 02/2015, cap. VIII, art. 39 a 47) e Provimento 205/2021 do CFOAB. Conteúdo informativo; no impulsionamento, nada de oferta de serviços jurídicos (Anexo Único); sem promessa de resultado (art. 6º), sem valores nem gratuidade (art. 3º, I), sem expressão persuasiva (art. 3º, IV); não induzir a litigar (CED, art. 41).\n');
    writeFileSync(join(base, 'historico.md'), '# Histórico de campanhas\n');
  }
  return base;
}
function pastaDa(esc, id) {
  if (!ID_CAMPANHA.test(String(id))) throw new ErroAdv('Campanha inválida');
  const p = join(pastaCampanhas(esc), id);
  if (!existsSync(join(p, 'campanha.json'))) throw new ErroAdv(`Campanha ${id} não encontrada`);
  return p;
}
export function lerCampanha(esc, id) { return lerJ(join(pastaDa(esc, id), 'campanha.json')); }

const codigoDoAnuncio = (n, tipo, servico) => `ADS.${String(n).padStart(3, '0')}.${tipo === 'video' ? 'VID' : 'IMG'}.${SERVICOS[servico]?.codigo || 'OUTRO'}`;
const nomePadrao = (c) => `[CONVERSAS] [${(c.servico === 'outro' ? c.servico_outro : SERVICOS[c.servico].nome).toUpperCase().replace(/-/g, ' ').replace(/[^A-Z0-9À-Ú/ ]/g, '').slice(0, 40)}] [${c.publico.onde === 'brasil' ? 'BRASIL' : 'LOCAL'}]`;
export const tituloPadrao = (c) => `Dúvidas sobre ${c.servico === 'outro' ? (c.servico_outro || 'o seu direito') : SERVICOS[c.servico].nome}?`.slice(0, LIMITES.titulo);
const mensagemPadrao = (c, codigo) => `Olá! Quero saber sobre ${c.servico === 'outro' ? (c.servico_outro || 'um serviço') : SERVICOS[c.servico].nome} (${codigo.slice(0, 7)})`.slice(0, LIMITES.mensagem);
export const SAUDACAO_PADRAO = 'Olá! Recebemos a sua mensagem. Conte um pouco sobre a sua situação e alguém do escritório responde em seguida.';

/** Lista: o resumo de cada campanha (sem os textos inteiros), mais recentes primeiro. */
export function listarCampanhas(esc) {
  const base = pastaCampanhas(esc);
  if (!existsSync(base)) return [];
  return readdirSync(base).filter((d) => ID_CAMPANHA.test(d) && existsSync(join(base, d, 'campanha.json'))).map((d) => {
    const c = lerJ(join(base, d, 'campanha.json'));
    const p = pendencias(c);
    return { id: c.id, nome: c.nome, servico: c.servico, servico_nome: nomeServico(c), estado: c.estado, anuncios: c.anuncios.length,
      com_midia: c.anuncios.filter((a) => a.midia).length, verba_dia_centavos: c.verba_dia_centavos, criada_em: c.criada_em, criada_por: c.criada_por,
      atualizada_em: c.atualizada_em, atualizada_por: c.atualizada_por, pendencias: p.length, primeira_pendencia: p[0]?.texto || '', pacote: c.pacote ? { em: c.pacote.em, hash: c.pacote.hash, atual: c.pacote.versao === c.versao } : null };
  }).sort((a, b) => b.criada_em.localeCompare(a.criada_em));
}
export const nomeServico = (c) => (c.servico === 'outro' ? (c.servico_outro || 'Outro serviço') : SERVICOS[c.servico]?.nome || c.servico);

/** Nova campanha com o padrão do serviço (um anúncio, sem mídia). */
export function criarCampanha(esc, { servico, outro = '', por = '', nomeEscritorio = '', hoje = agora().slice(0, 10) } = {}) {
  if (!Object.hasOwn(SERVICOS, String(servico))) throw new ErroAdv(`Serviço: ${Object.keys(SERVICOS).join(', ')}`);
  const base = garantirCliente(esc, nomeEscritorio);
  const s = SERVICOS[servico];
  const prefixo = `${hoje}-${s.codigo.toLowerCase()}-`;
  let n = 1;
  while (existsSync(join(base, `${prefixo}${n}`))) n += 1;
  const id = `${prefixo}${n}`;
  // Data de criação: agora; numa data passada (demonstração), meio-dia daquele dia.
  const em = hoje === agora().slice(0, 10) ? agora() : `${hoje}T12:00:00.000Z`;
  const c = { formato: 1, id, versao: 1, estado: 'rascunho', servico, servico_outro: servico === 'outro' ? limpar(outro, 60).slice(0, 60) : '',
    publico: { onde: 'brasil', ...s.publico }, titulo: '', anuncios: [], whatsapp: { numero: '', mensagem: '', saudacao: SAUDACAO_PADRAO },
    verba_dia_centavos: VERBAS_PRONTAS[0], nome: '', criada_em: em, criada_por: por, atualizada_em: em, atualizada_por: por, pacote: null, historico: [] };
  // O número do canal de marketing, se houver (a pessoa troca na tela).
  c.whatsapp.numero = canaisDoAtendimento(esc).find((x) => x.funcao === 'marketing' && x.numero)?.numero || '';
  c.titulo = tituloPadrao(c);
  const codigo = codigoDoAnuncio(1, 'imagem', servico);
  c.anuncios.push({ codigo, texto: s.texto, midia: null });
  c.whatsapp.mensagem = mensagemPadrao(c, codigo);
  c.nome = nomePadrao(c);
  c.historico.push({ em: c.criada_em, por, o_que: 'criou' });
  mkdirSync(join(base, id, 'midias'), { recursive: true });
  gravarJ(join(base, id, 'campanha.json'), c);
  return c;
}

function conferirVersao(c, versao) {
  if (versao == null) throw new ErroAdv('Informe a versão que a tela mostrou (--versao)');
  if (Number(versao) !== c.versao) throw new ErroAdv(`A campanha mudou depois de aberta (versão ${c.versao}, a tela tinha a ${versao}). Abra de novo para não apagar o que outra pessoa gravou`, { versao: c.versao });
}
function salvar(esc, c, por, o_que) {
  c.versao += 1;
  c.atualizada_em = agora();
  c.atualizada_por = por;
  // Quando o conteúdo mudou (o pacote, descartar e restaurar não mudam): a entrega da equipe anterior a isto fica antiga.
  if (!/^(gerou o pacote|descartou|restaurou)/.test(o_que)) c.conteudo_em = c.atualizada_em;
  if (c.estado === 'pacote') c.estado = 'rascunho';
  c.historico = [...(c.historico || []), { em: c.atualizada_em, por, o_que }].slice(-200);
  gravarJ(join(pastaDa(esc, c.id), 'campanha.json'), c);
  return c;
}

/**
 * Edita só os campos conhecidos (`mudancas`: o que mudou). Texto e números fora do limite gravam assim mesmo (o rascunho
 * guarda o que a pessoa escreveu) e viram pendência; o que não é texto (serviço, sexo, idade) é recusado se inválido.
 */
export function editarCampanha(esc, id, { versao, mudancas = {}, por = '' } = {}) {
  const c = lerCampanha(esc, id);
  if (c.estado === 'descartada') throw new ErroAdv('Campanha descartada: restaure antes de editar');
  conferirVersao(c, versao);
  const m = mudancas || {};
  const mudou = [];
  const conhecidos = ['nome', 'servico', 'servico_outro', 'publico', 'titulo', 'anuncios', 'whatsapp', 'verba_dia_centavos'];
  const estranhos = Object.keys(m).filter((k) => !conhecidos.includes(k));
  if (estranhos.length) throw new ErroAdv(`Campo desconhecido: ${estranhos.join(', ')}`);
  if (m.servico != null) {
    if (!Object.hasOwn(SERVICOS, String(m.servico))) throw new ErroAdv('Serviço inválido');
    if (m.servico !== c.servico) {
      const tituloEraPadrao = c.titulo === tituloPadrao(c);
      c.servico = m.servico;
      // O código do anúncio leva o serviço; o título padrão acompanha (o que a pessoa escreveu fica).
      c.anuncios.forEach((a, i) => { const novo = codigoDoAnuncio(i + 1, a.midia?.tipo, c.servico); renomearMidia(esc, c, a, novo); a.codigo = novo; });
      if (tituloEraPadrao) c.titulo = tituloPadrao(c);
      mudou.push('serviço');
    }
  }
  if (m.servico_outro != null) { c.servico_outro = limpar(m.servico_outro, 60); mudou.push('serviço'); }
  if (m.publico) {
    const p = { ...c.publico, ...m.publico };
    if (p.onde !== 'brasil') throw new ErroAdv('Por enquanto o anúncio vai para o Brasil inteiro (cidades e estados pedem a conta do Meta, na conta claude)');
    if (!SEXOS.includes(p.sexo)) throw new ErroAdv(`Para quem: ${SEXOS.join(', ')}`);
    const min = Math.trunc(Number(p.idade_min)); const max = Math.trunc(Number(p.idade_max));
    if (!(min >= 18 && max <= 65 && min <= max)) throw new ErroAdv('Idade: de 18 a 65 anos, a mínima até a máxima');
    c.publico = { onde: 'brasil', sexo: p.sexo, idade_min: min, idade_max: max };
    mudou.push('público');
  }
  if (m.titulo != null) { c.titulo = limpar(m.titulo, LIMITES.titulo).replace(/\n/g, ' '); mudou.push('título'); }
  if (Array.isArray(m.anuncios)) {
    for (const x of m.anuncios) {
      const a = c.anuncios.find((y) => y.codigo === x?.codigo);
      if (!a) throw new ErroAdv(`Anúncio ${x?.codigo} não existe nesta campanha`);
      if (x.texto != null) { a.texto = limpar(x.texto, LIMITES.texto); mudou.push(`texto do ${a.codigo}`); }
    }
  }
  if (m.whatsapp) {
    const w = m.whatsapp;
    if (w.numero != null) { const n = limpar(w.numero, LIMITES.numero).replace(/\n/g, ' '); if (n && !/^[+0-9 ()-]{8,40}$/.test(n)) throw new ErroAdv('Número do WhatsApp: só dígitos, espaço, +, ( ) e -'); c.whatsapp.numero = n; }
    if (w.mensagem != null) c.whatsapp.mensagem = limpar(w.mensagem, LIMITES.mensagem).replace(/\n/g, ' ');
    if (w.saudacao != null) c.whatsapp.saudacao = limpar(w.saudacao, LIMITES.saudacao);
    mudou.push('WhatsApp');
  }
  if (m.verba_dia_centavos != null) {
    const v = Math.trunc(Number(m.verba_dia_centavos));
    if (!Number.isFinite(v) || v < 0 || v > 100_000_000) throw new ErroAdv('Verba inválida');
    c.verba_dia_centavos = v; mudou.push('verba');
  }
  if (m.nome != null) { c.nome = limpar(m.nome, LIMITES.nome).replace(/\n/g, ' '); mudou.push('nome'); }
  if (!mudou.length) return c;
  return salvar(esc, c, por, `editou ${[...new Set(mudou)].join(', ')}`);
}

function renomearMidia(esc, c, a, novoCodigo) {
  if (!a.midia || a.codigo === novoCodigo) return;
  const pasta = join(pastaDa(esc, c.id), 'midias');
  const novo = `${novoCodigo}${extname(a.midia.arquivo)}`;
  if (existsSync(join(pasta, a.midia.arquivo))) renameSync(join(pasta, a.midia.arquivo), join(pasta, novo));
  a.midia.arquivo = novo;
}

/** Acrescenta um anúncio (texto do primeiro, sem mídia) ou tira um (e a mídia dele). Renumera os códigos. */
export function mudarAnuncios(esc, id, { versao, adicionar = false, remover = '', por = '' } = {}) {
  const c = lerCampanha(esc, id);
  if (c.estado === 'descartada') throw new ErroAdv('Campanha descartada: restaure antes de editar');
  conferirVersao(c, versao);
  let o_que;
  if (adicionar) {
    if (c.anuncios.length >= LIMITES.anuncios) throw new ErroAdv(`No máximo ${LIMITES.anuncios} anúncios por campanha`);
    c.anuncios.push({ codigo: codigoDoAnuncio(c.anuncios.length + 1, 'imagem', c.servico), texto: c.anuncios[0]?.texto || SERVICOS[c.servico].texto, midia: null });
    o_que = 'acrescentou um anúncio';
  } else {
    const i = c.anuncios.findIndex((a) => a.codigo === remover);
    if (i < 0) throw new ErroAdv(`Anúncio ${remover} não existe nesta campanha`);
    if (c.anuncios.length === 1) throw new ErroAdv('A campanha precisa de pelo menos um anúncio');
    const [a] = c.anuncios.splice(i, 1);
    if (a.midia) rmSync(join(pastaDa(esc, c.id), 'midias', a.midia.arquivo), { force: true });
    o_que = `tirou o anúncio ${a.codigo}`;
  }
  // Renumera (o código diz a posição); a mídia acompanha.
  c.anuncios.forEach((a, n) => { const novo = codigoDoAnuncio(n + 1, a.midia?.tipo, c.servico); renomearMidia(esc, c, a, novo); a.codigo = novo; });
  return salvar(esc, c, por, o_que);
}

/** Tipo pelo conteúdo do arquivo (não pelo nome): JPG, PNG, MP4 ou MOV. */
export function tipoDoArquivo(arquivo) {
  const fd = openSync(arquivo, 'r');
  const b = Buffer.alloc(16);
  try { readSync(fd, b, 0, 16, 0); } finally { closeSync(fd); }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return '.jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (b.subarray(4, 8).toString('latin1') === 'ftyp') return b.subarray(8, 10).toString('latin1') === 'qt' ? '.mov' : '.mp4';
  return null;
}

/** Põe a mídia de um anúncio (copia para midias/ com o nome do código; o tipo e o tamanho conferidos). */
export function definirMidia(esc, id, { versao, anuncio, arquivo, por = '', origem = 'enviada', geracao = null } = {}) {
  const c = lerCampanha(esc, id);
  if (c.estado === 'descartada') throw new ErroAdv('Campanha descartada: restaure antes de editar');
  conferirVersao(c, versao);
  const a = c.anuncios.find((x) => x.codigo === anuncio);
  if (!a) throw new ErroAdv(`Anúncio ${anuncio} não existe nesta campanha`);
  if (!arquivo || !existsSync(arquivo)) throw new ErroAdv('Arquivo não encontrado');
  const ext = tipoDoArquivo(arquivo);
  if (!ext) throw new ErroAdv('Use imagem JPG ou PNG, ou vídeo MP4 ou MOV');
  const [tipo, mime] = TIPOS_MIDIA[ext];
  const bytes = statSync(arquivo).size;
  const max = tipo === 'video' ? LIMITES.video_bytes : LIMITES.imagem_bytes;
  if (bytes > max) throw new ErroAdv(`${tipo === 'video' ? 'O vídeo' : 'A imagem'} tem no máximo ${max / 1024 / 1024} MB`);
  const pasta = join(pastaDa(esc, c.id), 'midias');
  mkdirSync(pasta, { recursive: true });
  const trocou = Boolean(a.midia);
  if (a.midia) rmSync(join(pasta, a.midia.arquivo), { force: true });
  const n = c.anuncios.indexOf(a) + 1;
  a.codigo = codigoDoAnuncio(n, tipo, c.servico);
  const destino = `${a.codigo}${ext}`;
  copyFileSync(arquivo, join(pasta, destino));
  a.midia = { arquivo: destino, tipo, mime, bytes, sha256: sha256(readFileSync(join(pasta, destino))), origem, em: agora(), ...(geracao ? { geracao } : {}) };
  return salvar(esc, c, por, `${trocou ? 'trocou' : 'pôs'} a mídia do ${a.codigo}${geracao ? ' (gerada por IA)' : ''}`);
}
export function tirarMidia(esc, id, { versao, anuncio, por = '' } = {}) {
  const c = lerCampanha(esc, id);
  conferirVersao(c, versao);
  const a = c.anuncios.find((x) => x.codigo === anuncio);
  if (!a?.midia) throw new ErroAdv('Este anúncio não tem mídia');
  rmSync(join(pastaDa(esc, c.id), 'midias', a.midia.arquivo), { force: true });
  a.midia = null;
  a.codigo = codigoDoAnuncio(c.anuncios.indexOf(a) + 1, 'imagem', c.servico);
  return salvar(esc, c, por, `tirou a mídia do ${a.codigo}`);
}
/** Caminho da mídia de um anúncio (para o painel servir), só dentro da pasta da campanha. */
export function caminhoDaMidia(esc, id, arquivo) {
  const c = lerCampanha(esc, id);
  const a = c.anuncios.find((x) => x.midia?.arquivo === arquivo);
  if (!a || basename(arquivo) !== arquivo) throw new ErroAdv('Mídia não encontrada');
  return { caminho: join(pastaDa(esc, id), 'midias', arquivo), mime: a.midia.mime, bytes: a.midia.bytes };
}

/**
 * O que falta para gerar o pacote, na ordem dos passos (o painel mostra a primeira no botão e todas no passo 6).
 * `passo`: 1 serviço, 2 público, 3 anúncios, 4 WhatsApp, 5 verba, 6 revisão.
 */
export function pendencias(c) {
  const p = [];
  const add = (passo, campo, texto) => p.push({ passo, campo, texto });
  if (c.servico === 'outro' && !c.servico_outro) add(1, 'servico_outro', 'Escreva qual é o serviço.');
  if (!c.anuncios.length) add(3, 'anuncios', 'Falta pelo menos um anúncio.');
  const semMidia = c.anuncios.filter((a) => !a.midia).length;
  if (semMidia) add(3, 'midia', semMidia === 1 && c.anuncios.length === 1 ? 'Falta a imagem ou o vídeo do anúncio.' : `${semMidia} anúncio${semMidia > 1 ? 's' : ''} sem imagem ou vídeo.`);
  for (const a of c.anuncios) {
    if (!a.texto) add(3, `texto:${a.codigo}`, `Escreva o texto do anúncio ${Number(a.codigo.slice(4, 7))}.`);
    else if (a.texto.length > LIMITES.texto) add(3, `texto:${a.codigo}`, `O texto do anúncio ${Number(a.codigo.slice(4, 7))} passa de ${LIMITES.texto.toLocaleString('pt-BR')} caracteres.`);
  }
  if (!c.titulo) add(3, 'titulo', 'Escreva o título do anúncio.');
  else if (c.titulo.length > LIMITES.titulo) add(3, 'titulo', `O título passa de ${LIMITES.titulo} caracteres.`);
  if (!c.whatsapp.numero) add(4, 'numero', 'Diga para qual número do WhatsApp vão as conversas.');
  if (!c.whatsapp.mensagem) add(4, 'mensagem', 'Escreva a mensagem pronta.');
  else if (c.whatsapp.mensagem.length > LIMITES.mensagem) add(4, 'mensagem', `A mensagem pronta passa de ${LIMITES.mensagem} caracteres.`);
  if (c.verba_dia_centavos < LIMITES.verba_min_centavos) add(5, 'verba', 'A verba mínima é de R$ 1,00 por dia.');
  else if (c.verba_dia_centavos > LIMITES.verba_max_centavos) add(5, 'verba', 'Acima de R$ 1.000,00 por dia, converse com a equipe antes.');
  if (!c.nome) add(6, 'nome', 'Dê um nome à campanha.');
  else if (c.nome.length > LIMITES.nome) add(6, 'nome', `O nome passa de ${LIMITES.nome} caracteres.`);
  return p;
}

/** JSON canônico (chaves em ordem) para o hash do pacote. */
export function canonico(v) {
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/**
 * Pacote para a conta `claude` publicar (pausado): o que vai ao Meta, as mídias com SHA-256 e o hash do conjunto.
 * Recusa com pendência. Não publica nada. Editar depois volta a campanha a rascunho (o pacote fica, marcado antigo).
 */
export function gerarPacote(esc, id, { versao, por = '', conferi = false } = {}) {
  const c = lerCampanha(esc, id);
  if (c.estado === 'descartada') throw new ErroAdv('Campanha descartada: restaure antes de gerar o pacote');
  conferirVersao(c, versao);
  const p = pendencias(c);
  if (p.length) throw new ErroAdv(`Falta resolver: ${p[0].texto}`, { pendencias: p });
  if (!conferi) throw new ErroAdv('Falta a conferência da publicidade (OAB): confirme os itens antes de gerar o pacote (--conferi)');
  const pasta = pastaDa(esc, c.id);
  for (const a of c.anuncios) {
    const b = readFileSync(join(pasta, 'midias', a.midia.arquivo));
    if (sha256(b) !== a.midia.sha256) throw new ErroAdv(`A mídia do ${a.codigo} mudou fora do painel: ponha de novo`);
  }
  const conteudo = {
    formato: 1, campanha: c.id, nome: c.nome, servico: nomeServico(c), objetivo: 'conversas no WhatsApp (Meta: OUTCOME_ENGAGEMENT, destino WhatsApp)',
    publico: { ...c.publico, pais: 'BR' }, verba_dia_centavos: c.verba_dia_centavos, titulo: c.titulo,
    // O canal do atendimento que recebe estas conversas (pelo número); sem canal, a conversa não chega à IA do escritório.
    whatsapp: { numero: c.whatsapp.numero, mensagem_pronta: c.whatsapp.mensagem, saudacao: c.whatsapp.saudacao, canal: canalDoNumero(canaisDoAtendimento(esc), c.whatsapp.numero)?.id || null },
    anuncios: c.anuncios.map((a) => ({ codigo: a.codigo, texto: a.texto, midia: { arquivo: `midias/${a.midia.arquivo}`, tipo: a.midia.tipo, sha256: a.midia.sha256, bytes: a.midia.bytes, origem: a.midia.origem || 'enviada', ...(a.midia.geracao ? { gerada_por: a.midia.geracao.modelo } : {}) } })),
    conferencia_oab: { itens: CONFERENCIA_OAB, por, em: agora(), alertas: alertasDaCampanha(c) },
    // A auditoria da equipe do EMA, se houver: vai como informação (o veredito é dela; quem decide é a advogada).
    auditoria_equipe: (() => { const au = entregasDaEquipe(esc, c.id).auditoria; return au && !au.erro ? { veredito: au.veredito, sha256: au.sha256, em: au.em, atual: au.atual } : null; })(),
    gerado_em: agora(), gerado_por: por, versao_da_campanha: c.versao + 1,
  };
  const hash = sha256(canonico(conteudo));
  const pastaPacote = join(pasta, 'pacote');
  mkdirSync(pastaPacote, { recursive: true });
  gravarJ(join(pastaPacote, 'pacote.json'), { ...conteudo, hash });
  writeFileSync(join(pastaPacote, 'PUBLICAR.md'), [
    `# Publicar ${c.nome}`, '',
    'Pacote gerado pelo painel do ADV. **Esta conta (claude1) não publica.** A conta `claude` sobe ao Meta, sempre **pausado**:', '',
    `1. Confira o hash: o SHA-256 do JSON canônico de \`pacote.json\` (sem o campo \`hash\`) tem de ser \`${hash}\`.`,
    '2. Confira o SHA-256 de cada mídia de `midias/` contra o pacote.',
    '3. Crie a campanha, o conjunto e os anúncios pausados (objetivo de conversas, destino WhatsApp, Brasil, o público e a verba do pacote).',
    '4. Não ative: a advogada ativa no Gerenciador depois de ver os anúncios lá.',
    ...(c.anuncios.some((a) => a.midia?.origem === 'gerada') ? ['5. Há imagem gerada por IA (`origem: gerada` no pacote): siga a regra de divulgação de conteúdo de IA do Meta vigente no dia.'] : []), '',
    `Gerado em ${conteudo.gerado_em} por ${por || '—'}.`, '',
  ].join('\n'));
  c.pacote = { em: conteudo.gerado_em, por, hash, versao: c.versao + 1 };
  const r = salvar(esc, c, por, `gerou o pacote ${hash.slice(0, 12)}`);
  r.estado = 'pacote';
  gravarJ(join(pasta, 'campanha.json'), r);
  return r;
}

export function descartarCampanha(esc, id, { versao, por = '', restaurar = false } = {}) {
  const c = lerCampanha(esc, id);
  conferirVersao(c, versao);
  if (restaurar ? c.estado !== 'descartada' : c.estado === 'descartada') throw new ErroAdv(restaurar ? 'A campanha não está descartada' : 'A campanha já está descartada');
  const r = salvar(esc, c, por, restaurar ? 'restaurou' : 'descartou');
  r.estado = restaurar ? 'rascunho' : 'descartada';
  gravarJ(join(pastaDa(esc, id), 'campanha.json'), r);
  return r;
}

/** O que a tela precisa para montar o assistente (temas, limites, verbas, conferência e os alertas da OAB). */
export const opcoesDoMarketing = () => ({ servicos: Object.entries(SERVICOS).map(([id, s]) => ({ id, ...s })), sexos: SEXOS, faixas_idade: FAIXAS_IDADE, limites: LIMITES, verbas_prontas: VERBAS_PRONTAS, conferencia_oab: CONFERENCIA_OAB, alertas_oab: ALERTAS_OAB, termos_da_lei: TERMOS_DA_LEI, geracao: { ...GERADOR_IMAGEM, ...GERACAO }, tarefas_equipe: tarefasDaEquipe() });

/**
 * Campanha fictícia (protótipo e testes): o mesmo formato do `criarCampanha`, sem gravar nada. `anuncios`: textos (o
 * padrão do tema quando vazio) e, se `midia`, uma mídia fictícia com hash fixo.
 */
export function campanhaFicticia({ id, servico, estado = 'rascunho', em, por = '', anuncios = [{}], numero = '', verba = VERBAS_PRONTAS[0], versao = 3, pacote = false }) {
  const s = SERVICOS[servico];
  const c = { formato: 1, id, versao, estado, servico, servico_outro: '', publico: { onde: 'brasil', ...s.publico }, titulo: '', anuncios: [], whatsapp: { numero, mensagem: '', saudacao: SAUDACAO_PADRAO },
    verba_dia_centavos: verba, nome: '', criada_em: em, criada_por: por, atualizada_em: em, atualizada_por: por, pacote: null, historico: [{ em, por, o_que: 'criou' }] };
  c.titulo = tituloPadrao(c);
  anuncios.forEach((a, i) => {
    const codigo = codigoDoAnuncio(i + 1, 'imagem', servico);
    const h = createHash('sha256').update(`${id}:${codigo}`).digest('hex');
    c.anuncios.push({ codigo, texto: a.texto ?? s.texto, midia: a.midia ? { arquivo: `${codigo}.png`, tipo: 'imagem', mime: 'image/png', bytes: 182_344 + i * 1000, sha256: h, origem: 'enviada', em } : null });
  });
  c.whatsapp.mensagem = mensagemPadrao(c, c.anuncios[0].codigo);
  c.nome = nomePadrao(c);
  if (pacote) c.pacote = { em, por, hash: createHash('sha256').update(`pacote:${id}`).digest('hex'), versao };
  return c;
}

/** A campanha para a tela: tudo, mais as pendências. */
export const campanhaParaTela = (c) => ({ ...c, servico_nome: nomeServico(c), pendencias: pendencias(c), alertas: alertasDaCampanha(c), pacote_atual: Boolean(c.pacote && c.pacote.versao === c.versao) });

// ---------- Equipe do EMA (lote 2) ----------
//
// O painel pede, a equipe do EMA (plugin ema, `claude -p --agent ema:<nome>` pelo executor do painel) entrega numa
// pasta própria da campanha, `equipe/`, e a pessoa escolhe o que usar: nenhum agente grava o `campanha.json` (o que
// entra na campanha passa pelo `editarCampanha`, com versão, como qualquer edição). Fonte única: TAREFAS_EQUIPE =
// referencias/marketing.md (teste `marketing`).
export const PASTA_EQUIPE = 'equipe';
export const TAREFAS_EQUIPE = {
  texto: { agente: 'copywriter', nome: 'A equipe escreve', faz: 'opções de texto e título para cada anúncio', arquivo: 'texto.json', por_anuncio: false },
  peca: { agente: 'diretor-arte-peca', nome: 'A equipe cria a peça', faz: 'especificação e prompt da imagem ou do vídeo de um anúncio', arquivo: 'peca-<anúncio>.json', por_anuncio: true },
  auditoria: { agente: 'auditor', nome: 'A equipe audita', faz: 'leitura do texto e da peça pelas políticas do Meta e pela publicidade da OAB', arquivo: 'auditoria.md', por_anuncio: false },
};
export const MAX_OPCOES_TEXTO = 15;
const MAX_ENTREGA = 200_000;

const arquivoDaTarefa = (tarefa, anuncio) => (tarefa === 'peca' ? `peca-${anuncio}.json` : TAREFAS_EQUIPE[tarefa].arquivo);

/**
 * O pedido à equipe (texto do prompt), com o caminho de saída relativo ao escritório. A regra da OAB vai escrita: o
 * agente do EMA conhece o Meta, não a publicidade da advocacia.
 */
export function pedidoDaEquipe(esc, id, { tarefa, anuncio = '', referencia = 'referencias/marketing.md' } = {}) {
  const t = TAREFAS_EQUIPE[tarefa];
  if (!t) throw new ErroAdv(`Tarefa inválida: ${Object.keys(TAREFAS_EQUIPE).join(', ')}`);
  const c = lerCampanha(esc, id);
  if (c.estado === 'descartada') throw new ErroAdv('Campanha descartada: restaure antes de pedir à equipe');
  if (t.por_anuncio && !c.anuncios.some((a) => a.codigo === anuncio)) throw new ErroAdv('Diga o anúncio (--anuncio ADS.001.IMG.BPC)');
  const pasta = `${PASTA_MARKETING}/${CLIENTE_EMA}/${c.id}`;
  const saida = `${pasta}/${PASTA_EQUIPE}/${arquivoDaTarefa(tarefa, anuncio)}`;
  const comum = [
    `Campanha de anúncio de um escritório de advocacia previdenciária: ${pasta}/campanha.json (leia inteiro; não grave nele).`,
    `O cliente do EMA é o próprio escritório: ${PASTA_MARKETING}/${CLIENTE_EMA}/cliente.md e memoria.md.`,
    `Publicidade da advocacia: leia ${referencia} (Código de Ética da OAB, art. 39 a 47, e Provimento 205/2021). Anúncio impulsionado não pode oferecer serviço jurídico: o texto explica o direito e convida a tirar dúvidas; sem promessa de resultado, sem valores, gratuidade ou desconto, sem expressão persuasiva ou de comparação, sem induzir a pessoa a entrar com ação. Os termos de alerta da tabela "Alertas de termos" não podem aparecer.`,
  ];
  const tarefas = {
    texto: [
      `Tema: ${nomeServico(c)}. Escreva opções de texto principal (até ${LIMITES.texto} caracteres; o gancho cabe nos primeiros 125) e de título (até ${LIMITES.titulo}, de preferência até ${LIMITES.titulo_recomendado}) para cada anúncio da campanha (${c.anuncios.map((a) => a.codigo).join(', ')}), com o ângulo diferente entre os anúncios.`,
      `Grave o seu trabalho completo em ${saida.replace(/\.json$/, '.md')} e, junto, ${saida} com este JSON: {"opcoes":[{"anuncio":"<código>","texto":"…","titulo":"…","hipotese":"uma linha"}]} (até 3 opções por anúncio).`,
    ],
    peca: [
      `Anúncio ${anuncio}: crie a especificação da peça (imagem 4:5, 1440×1800, e 9:16, 1440×2560${c.anuncios.find((a) => a.codigo === anuncio)?.codigo.includes('.VID.') ? '; é vídeo' : ''}) a partir do texto e do título desse anúncio. Sem pessoa real identificável, sem cena de sofrimento explorada, sem documento, logotipo ou marca do INSS ou do governo, sem número de benefício nem valor.`,
      `Grave ${saida} no formato JSON da sua skill (um objeto, JSON puro).`,
    ],
    auditoria: [
      `Audite o texto, o título, a mensagem pronta, a resposta automática e as peças (${pasta}/midias/ e ${pasta}/${PASTA_EQUIPE}/peca-*.json, se houver) pelas políticas do Meta e pela publicidade da OAB acima.`,
      `Grave o relatório em ${saida}, no formato da sua skill, com a última linha "VEREDITO: APROVADO" ou "VEREDITO: REPROVADO". Não reescreva a campanha: as correções ficam no relatório.`,
    ],
  };
  return { tarefa, agente: t.agente, anuncio: t.por_anuncio ? anuncio : '', saida, campanha: c.id, versao: c.versao, prompt: [...comum, ...tarefas[tarefa]].join('\n') };
}

const texto = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);

/** O que a equipe entregou na pasta `equipe/` da campanha, conferido e cortado (o arquivo do agente é dado, não ordem). */
export function entregasDaEquipe(esc, id) {
  const c = lerCampanha(esc, id);
  const pasta = join(pastaDa(esc, c.id), PASTA_EQUIPE);
  const desde = Date.parse(c.conteudo_em || c.atualizada_em || c.criada_em || 0);
  return montarEntregas(c, (nome) => {
    const arq = join(pasta, nome);
    if (!existsSync(arq)) return null;
    const st = statSync(arq);
    if (!st.isFile() || st.size > MAX_ENTREGA) return { erro: 'arquivo grande demais ou inválido' };
    const b = readFileSync(arq);
    // O relógio dos arquivos (kernel) anda em passos de milissegundos atrás do Date.now(): 2 s de folga.
    return { bruto: b.toString('utf8'), sha256: sha256(b), em: st.mtime.toISOString(), atual: st.mtimeMs + 2000 >= desde };
  });
}

/** O mesmo, a partir de arquivos em memória (protótipo e testes): `arquivos` = { 'texto.json': '…', … }. */
export const entregasDeArquivos = (c, arquivos, em) => montarEntregas(c, (nome) => (arquivos[nome] == null ? null
  : { bruto: arquivos[nome], sha256: sha256(arquivos[nome]), em, atual: true }));

function montarEntregas(c, ler) {
  const json = (r) => { if (!r || r.erro) return r; try { return { ...r, dados: JSON.parse(r.bruto) }; } catch { return { ...r, erro: 'o JSON da equipe não abriu' }; } };
  const codigos = new Set(c.anuncios.map((a) => a.codigo));
  const t = json(ler('texto.json'));
  const textoE = t && !t.erro ? { em: t.em, atual: t.atual, sha256: t.sha256,
    opcoes: (Array.isArray(t.dados?.opcoes) ? t.dados.opcoes : []).slice(0, MAX_OPCOES_TEXTO).map((o, i) => {
      const op = { n: i + 1, anuncio: codigos.has(o?.anuncio) ? o.anuncio : '', texto: texto(o?.texto, LIMITES.texto * 2), titulo: texto(o?.titulo, LIMITES.titulo * 2), hipotese: texto(o?.hipotese, 300) };
      return { ...op, alertas: alertasDoTexto(`${op.texto}\n${op.titulo}`), fora_do_limite: op.texto.length > LIMITES.texto || op.titulo.length > LIMITES.titulo };
    }).filter((o) => o.texto || o.titulo) } : t;
  const pecas = c.anuncios.map((a) => {
    const p = json(ler(`peca-${a.codigo}.json`));
    if (!p) return null;
    if (p.erro) return { anuncio: a.codigo, erro: p.erro };
    const d = p.dados || {};
    const lista = (v, n) => (Array.isArray(v) ? v.slice(0, n).map((x) => texto(typeof x === 'string' ? x : x?.idea || x?.title || '', 300)).filter(Boolean) : []);
    const prompt = ['style', 'subject', 'scene', 'composition', 'lighting', 'camera', 'mood', 'artDirection'].map((k) => texto(d[k], 600)).filter(Boolean).join('. ');
    return { anuncio: a.codigo, em: p.em, atual: p.atual, sha256: p.sha256, conceito: texto(d.concept, 600), gancho: texto(d.hook, 400),
      texto_na_arte: texto(d.textOverlay?.headline, 120), alertas: alertasDoTexto(d.textOverlay?.headline), faltam: lista(d.missingAssets, 10), cuidados: lista(d.complianceNotes, 10),
      evitar: lista(d.avoid, 15), prompt: prompt ? `${prompt}. Aspect ratio 4:5.` : '', video: Boolean(d.video) };
  }).filter(Boolean);
  const au = ler('auditoria.md');
  const auditoria = au && !au.erro ? { em: au.em, atual: au.atual, sha256: au.sha256, texto: texto(au.bruto, 40_000),
    veredito: /VEREDITO:\s*\**\s*(APROVADO|REPROVADO)/i.exec(au.bruto.trim().split('\n').slice(-3).join('\n'))?.[1]?.toUpperCase() || '' } : au;
  return { campanha: c.id, versao: c.versao, texto: textoE, pecas, auditoria };
}

/** Lista para a tela das tarefas (nome, o que faz, se é por anúncio). */
export const tarefasDaEquipe = () => Object.entries(TAREFAS_EQUIPE).map(([id, t]) => ({ id, ...t }));

/**
 * Entregas fictícias da equipe (protótipo e demonstração): o formato que os agentes do EMA gravam, com textos
 * informativos (sem oferta de serviço) e uma auditoria. Só para ver a tela; nada disso veio de um agente.
 */
export function arquivosFicticiosDaEquipe(c) {
  const tema = nomeServico(c);
  const a1 = c.anuncios[0].codigo;
  const opcoes = c.anuncios.flatMap((a, k) => [
    { anuncio: a.codigo, titulo: `${tema}: quem tem direito?`.slice(0, LIMITES.titulo), hipotese: 'Pergunta sobre a situação, para quem ainda não sabe que o direito existe.',
      texto: `${tema} (fictício, anúncio ${k + 1}): o direito depende de requisitos definidos em lei. Entender quais são evita pedidos negados por falta de documento.\n\nDúvidas sobre as regras podem ser enviadas pelo WhatsApp.` },
    { anuncio: a.codigo, titulo: `Documentos para ${tema}`.slice(0, LIMITES.titulo), hipotese: 'Lista prática, para quem já está decidindo pedir.',
      texto: `Quem vai pedir ${tema} costuma esquecer algum documento (exemplo fictício). Veja quais são exigidos e por que cada um importa.\n\nDúvidas sobre as regras podem ser enviadas pelo WhatsApp.` },
  ]);
  const peca = { concept: 'Mesa de cozinha com papéis organizados em pastas: a ideia de "pôr a vida em ordem" sem mostrar sofrimento (fictício).', technique: 'objeto em cena',
    evidence: 'sem dados de desempenho', testedVariable: '', sourceFiles: [], missingAssets: ['Foto real da equipe do escritório, se quiser trocar a cena por pessoas'],
    hook: 'A pilha de documentos reconhecível no primeiro quadro', hierarchy: ['Documentos', 'Pergunta', 'Contato'],
    deliverables: [{ vaga: `${a1}_4x5`, aspectRatio: '4:5', width: 1440, height: 1800, layout: 'Foco no centro, texto no terço superior' }],
    style: 'natural documentary photography', subject: 'neatly organized paper folders and an open notebook on a wooden kitchen table, no people', scene: 'simple Brazilian home kitchen, morning',
    composition: 'top-down, single focal point, empty space in the upper third for text', lighting: 'soft window light', camera: '35mm, f/4', mood: 'calm, orderly',
    artDirection: 'warm neutral tones, no logos, no government symbols', editPrompt: '', typography: 'sem serifa, peso 700, caixa alta e baixa', palette: ['#1F3A5F', '#F4EFE6'],
    textOverlay: { headline: `${tema}: quais documentos?`, placement: 'terço superior' }, logoPlacement: 'canto inferior direito', avoid: ['people in distress', 'INSS logo', 'money'],
    complianceNotes: ['Sem logotipo do INSS ou do governo', 'Sem valor de benefício na arte'], alternatives: [], video: null };
  const auditoria = [`# Auditoria (exemplo fictício) — ${c.id}`, '', 'Resumo: 0 bloqueantes, 0 altos, 1 baixo. VEREDITO abaixo.', '',
    '| # | Onde | Problema | Regra | Gravidade | Chance de reprovação | Correção (antes → depois) |', '|---|---|---|---|---|---|---|',
    `| 1 | Título | Pergunta pode soar como atributo pessoal | Meta, atributos pessoais | Baixo | baixa | "${c.titulo}" → manter; não afirma nada sobre a pessoa |`, '',
    'Publicidade da advocacia: texto informativo, sem oferta de serviço, promessa, valores ou expressão persuasiva.', '', 'VEREDITO: APROVADO', ''].join('\n');
  return { 'texto.json': JSON.stringify({ opcoes }, null, 2), [`peca-${a1}.json`]: JSON.stringify(peca, null, 2), 'auditoria.md': auditoria };
}

// ---------- Gerador de mídia (lote 3) ----------
//
// Exceção do dono à regra "só APIs gratuitas" (02/12/2026): a imagem de um anúncio gerada por IA (fal,
// lib/fontes/fal.mjs), a partir do prompt que o diretor de arte do EMA escreveu (equipe/peca-<anúncio>.json). Sempre com
// confirmação (`confirmar`, depois de mostrar o preço), só a advogada (painel), com teto de gasto por mês e limite por
// anúncio por dia. O gasto entra no registro quando o fal aceita o envio (dali em diante é cobrado). Fonte única:
// GERACAO = referencias/marketing.md (teste `marketing`).
export const GERACAO = { teto_mes_usd: 10, por_anuncio_dia: 5 };
const arquivoGastos = (esc) => join(resolve(esc), PASTA_MARKETING, 'gastos.json');
const lerGastos = (esc) => { try { return lerJ(arquivoGastos(esc)); } catch { return []; } };

/** Gasto com geração no mês (AAAA-MM; o mês corrente por padrão), em US$. */
export function gastoDoMes(esc, mes = agora().slice(0, 7)) {
  const l = lerGastos(esc).filter((g) => String(g.em).startsWith(mes));
  return { mes, usd: Math.round(l.reduce((t, g) => t + Number(g.usd || 0), 0) * 1000) / 1000, geracoes: l.length };
}

/** O que a tela mostra antes de gerar: preço, gasto do mês, teto, se cabe e o prompt da peça. */
export function estimarGeracao(esc, id, { anuncio } = {}) {
  const c = lerCampanha(esc, id);
  const a = c.anuncios.find((x) => x.codigo === anuncio);
  if (!a) throw new ErroAdv(`Anúncio ${anuncio} não existe nesta campanha`);
  const peca = entregasDaEquipe(esc, id).pecas.find((p) => p.anuncio === anuncio);
  const g = gastoDoMes(esc);
  const hoje = agora().slice(0, 10);
  const hojeAnuncio = lerGastos(esc).filter((x) => x.campanha === c.id && x.anuncio === anuncio && String(x.em).startsWith(hoje)).length;
  const motivo = c.estado === 'descartada' ? 'Campanha descartada.'
    : a.midia?.tipo === 'video' ? 'Este anúncio é de vídeo: o gerador faz só imagem.'
      : !peca || peca.erro || !peca.prompt ? 'Falta a peça da equipe (o prompt): peça antes "A equipe cria a peça".'
        : g.usd + GERADOR_IMAGEM.preco_usd > GERACAO.teto_mes_usd + 1e-9 ? `Passaria do teto do mês (US$ ${GERACAO.teto_mes_usd.toFixed(2)}; já foram US$ ${g.usd.toFixed(2)}).`
          : hojeAnuncio >= GERACAO.por_anuncio_dia ? `Já foram ${GERACAO.por_anuncio_dia} imagens deste anúncio hoje.` : '';
  return { campanha: c.id, anuncio, versao: c.versao, modelo: GERADOR_IMAGEM.modelo, provedor: GERADOR_IMAGEM.provedor, preco_usd: GERADOR_IMAGEM.preco_usd,
    resolucao: GERADOR_IMAGEM.resolucao, teto_mes_usd: GERACAO.teto_mes_usd, gasto_mes_usd: g.usd, geracoes_hoje: hojeAnuncio, prompt: peca?.prompt || '', texto_na_arte: peca?.texto_na_arte || '', alertas_da_arte: peca?.alertas || [], peca_atual: Boolean(peca?.atual), pode: !motivo, motivo };
}

/**
 * Gera a imagem do anúncio e a põe no anúncio. Sem `confirmar`, recusa (o preço tem de ter sido mostrado). A imagem
 * também fica em equipe/geradas/ (histórico). Se a mídia do anúncio mudou durante a geração, não troca: avisa.
 */
export async function gerarMidia(esc, id, { versao, anuncio, por = '', confirmar = false, chave = '', proporcao = '4:5', gerar = gerarImagemFal } = {}) {
  const c0 = lerCampanha(esc, id);
  conferirVersao(c0, versao);
  const e = estimarGeracao(esc, id, { anuncio });
  if (!e.pode) throw new ErroAdv(e.motivo);
  if (!confirmar) throw new ErroAdv(`Confirme o gasto: 1 imagem, US$ ${e.preco_usd.toFixed(2)} (--confirmar)`, e);
  const midiaAntes = c0.anuncios.find((x) => x.codigo === anuncio).midia?.sha256 || null;
  const registro = { em: agora(), campanha: c0.id, anuncio, provedor: e.provedor, modelo: e.modelo, usd: e.preco_usd, por, request_id: '' };
  const r = await gerar({ prompt: e.prompt, proporcao, chave, aoEnviar: (rid) => {
    registro.request_id = rid;
    mkdirSync(join(resolve(esc), PASTA_MARKETING), { recursive: true });
    gravarJ(arquivoGastos(esc), [...lerGastos(esc), registro]);
  } });
  const geradas = join(pastaDa(esc, c0.id), PASTA_EQUIPE, 'geradas');
  mkdirSync(geradas, { recursive: true });
  const arq = join(geradas, `${anuncio}-${registro.em.replace(/[:.]/g, '-')}.img`);
  writeFileSync(arq, r.bytes);
  const ext = tipoDoArquivo(arq);
  if (ext !== '.png' && ext !== '.jpg') throw new ErroAdv('fal: o arquivo devolvido não é imagem PNG ou JPG');
  renameSync(arq, arq.replace(/\.img$/, ext));
  const final = arq.replace(/\.img$/, ext);
  const c = lerCampanha(esc, id);
  const a = c.anuncios.find((x) => x.codigo === anuncio);
  const geracao = { provedor: e.provedor, modelo: e.modelo, usd: e.preco_usd, request_id: r.request_id, prompt_sha256: sha256(e.prompt), ...(e.texto_na_arte ? { texto_na_arte: e.texto_na_arte } : {}) };
  if (!a || (a.midia?.sha256 || null) !== midiaAntes) {
    return { campanha: c, posta: false, arquivo: final, aviso: 'A mídia do anúncio mudou enquanto a imagem era gerada: ela ficou em equipe/geradas/, sem trocar a atual.' };
  }
  return { campanha: definirMidia(esc, id, { versao: c.versao, anuncio, arquivo: final, por, origem: 'gerada', geracao }), posta: true, arquivo: final };
}
