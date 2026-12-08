// Escritório de demonstração do painel web: casos em todas as partes do funil, prazos, agenda, portões e conversas do
// WhatsApp, tudo fictício e com datas contadas a partir de hoje. Montado pela lib/ do ADV (mesmo formato do real).
//   node painel-web/demonstracao.mjs <pasta>       monta (a pasta não pode existir)
// O servidor usa com --demo (numa pasta temporária); os testes também.
import { appendFileSync, existsSync, mkdirSync, writeFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { criarCaso, lerCaso, gravarJson, registrarPrazo, ETAPAS } from '../ferramentas/lib/escritorio/caso.mjs';
import { novoEstado, gravarEstado, pastaDoContato, entrarNaFila, lerEstado, registrarResolucao } from '../ferramentas/lib/atendimento/estado.mjs';
import { alertar, vigiarIntimacoes } from '../ferramentas/lib/escritorio/vigia.mjs';
import { montarNumeroCnj } from '../ferramentas/lib/nucleo/cnj.mjs';
import { deflateSync, crc32 } from 'node:zlib';
import { criarCampanha, definirMidia, editarCampanha, mudarAnuncios, gerarPacote, descartarCampanha, arquivosFicticiosDaEquipe } from '../ferramentas/lib/escritorio/marketing.mjs';

const ADVOGADA = 'Advogada responsável (fictício)';

/** PNG de demonstração (listras de duas cores), sem dependência: a mídia fictícia dos anúncios. */
export function pngFicticio(cor1, cor2, lado = 540) {
  const bloco = (tipo, dados) => { const t = Buffer.from(tipo, 'latin1'); const n = Buffer.alloc(4); n.writeUInt32BE(dados.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(Buffer.concat([t, dados]))); return Buffer.concat([n, t, dados, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(lado, 0); ihdr.writeUInt32BE(lado, 4); ihdr[8] = 8; ihdr[9] = 2;
  const linha = (y) => { const b = Buffer.alloc(1 + lado * 3); for (let x = 0; x < lado; x++) { const c = Math.floor((x + y) / 45) % 2 ? cor1 : cor2; b[1 + x * 3] = c[0]; b[2 + x * 3] = c[1]; b[3 + x * 3] = c[2]; } return b; };
  const bruto = Buffer.concat(Array.from({ length: lado }, (_, y) => linha(y)));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(bruto)), bloco('IEND', Buffer.alloc(0))]);
}
/** Campanhas de anúncio de demonstração (Marketing): uma com pacote, um rascunho com pendência e alerta, uma descartada. */
function marketingDemonstracao(esc) {
  const tmp = join(esc, '.painel-web', 'demo-midias');
  mkdirSync(tmp, { recursive: true });
  const png = (n, a, b) => { const f = join(tmp, `${n}.png`); writeFileSync(f, pngFicticio(a, b)); return f; };
  const hoje = dia(0);
  let c = criarCampanha(esc, { servico: 'bpc_loas', por: ADVOGADA, nomeEscritorio: 'Escritório de demonstração (fictício)', hoje: dia(-6) });
  c = mudarAnuncios(esc, c.id, { versao: c.versao, adicionar: true, por: ADVOGADA });
  c = definirMidia(esc, c.id, { versao: c.versao, anuncio: c.anuncios[0].codigo, arquivo: png('a', [37, 99, 235], [219, 234, 254]), por: ADVOGADA });
  c = definirMidia(esc, c.id, { versao: c.versao, anuncio: c.anuncios[1].codigo, arquivo: png('b', [22, 163, 74], [220, 252, 231]), por: ADVOGADA });
  c = editarCampanha(esc, c.id, { versao: c.versao, por: ADVOGADA, mudancas: { whatsapp: { numero: '+55 11 90000-0000' }, verba_dia_centavos: 5000,
    anuncios: [{ codigo: c.anuncios[1].codigo, texto: 'Quem recebe o BPC/LOAS precisa manter o CadÚnico atualizado. A renda considerada é a de todas as pessoas que moram na casa. Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' }] } });
  // O que a equipe do EMA entregaria (fictício): texto, peça do anúncio 1 e auditoria, na pasta equipe/ da campanha.
  const pastaEquipe = join(esc, 'marketing', 'escritorio', c.id, 'equipe');
  mkdirSync(pastaEquipe, { recursive: true });
  for (const [nome, conteudo] of Object.entries(arquivosFicticiosDaEquipe(c))) writeFileSync(join(pastaEquipe, nome), conteudo);
  gerarPacote(esc, c.id, { versao: c.versao, por: ADVOGADA, conferi: true });
  c = criarCampanha(esc, { servico: 'salario_maternidade', por: ANALISTA, hoje });
  editarCampanha(esc, c.id, { versao: c.versao, por: ANALISTA, mudancas: { anuncios: [{ codigo: c.anuncios[0].codigo, texto: 'O salário-maternidade é pago à segurada do INSS no nascimento, na adoção ou na guarda para adoção. Primeira consulta grátis! Dúvidas sobre as regras podem ser enviadas pelo WhatsApp.' }] } });
  c = criarCampanha(esc, { servico: 'aposentadoria', por: ADVOGADA, hoje: dia(-12) });
  descartarCampanha(esc, c.id, { versao: c.versao, por: ADVOGADA });
}

const ANALISTA = 'Analista (fictício)';
const ATENDENTE = 'Atendente (fictício)';

/** AAAA-MM-DD a n dias de hoje (data local, como o adv). */
function dia(n, base = new Date()) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/**
 * Data e hora ISO a n dias de hoje, na hora dada (HH:MM, local). As conversas de "hoje" vão até 10h; montada antes das
 * 10h30, a demonstração ancora as conversas no dia anterior para nada ficar no futuro (o relatório ignora o futuro).
 */
function instante(n, hora) {
  const [h, m] = hora.split(':').map(Number);
  const b = new Date();
  const recuo = b.getHours() * 60 + b.getMinutes() < 10 * 60 + 30 ? 1 : 0;
  return new Date(b.getFullYear(), b.getMonth(), b.getDate() + n - recuo, h, m).toISOString();
}

const TEXTOS = {
  viabilidade: 'VIABILIDADE (fictício, demonstração)\n\nBenefício: aposentadoria especial (vigilante armado, 1996–2021).\nTempo especial provável: 25 anos e 2 meses, se o PPP da empresa B for aceito.\nRisco principal: PPP sem responsável técnico entre 1996 e 2003.\nRecomendação do estrategista: aceitar, com prova pericial por similaridade como reserva.\n\nFora do escopo do adv: tempo como autônomo antes de 1996.\n',
  estrategia: 'ESTRATÉGIA (fictício, demonstração)\n\nVia: requerimento administrativo com justificação administrativa (3 testemunhas).\nPedidos: aposentadoria por idade rural; DER na data do protocolo.\nProvas: autodeclaração, notas do produtor 2009–2025, ficha do sindicato, entrevista rural.\nRiscos: lacuna de 2014 a 2015 sem início de prova material (14 meses).\n',
  revisao: 'REVISÃO (fictício, demonstração)\n\nVeredito do revisor: APROVADO.\nContas refeitas: renda per capita R$ 352,00, abaixo de 1/4 do salário mínimo de 2026 (R$ 405,25). Confere.\nObservação: conferir o endereço do autor na qualificação.\n',
};

const PACOTE = {
  'contrato-honorarios': 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS (fictício, demonstração)\n\nCONTRATANTE: {apelido}.\nCONTRATADA: Escritório Exemplo (fictício).\n\n1. Objeto: requerimento administrativo e, se preciso, ação judicial para concessão de auxílio por incapacidade.\n2. Honorários: 30% sobre os valores atrasados recebidos, só em caso de êxito.\n3. Sem êxito, não há honorários.\n',
  'procuracao-inss': 'PROCURAÇÃO (fictício, demonstração)\n\nOutorgante: {apelido}.\nOutorgada: Advogada responsável (fictício).\nPoderes: representar o outorgante perante o INSS, com poderes para requerer, recorrer e receber intimações.\n',
  'declaracao-hipossuficiencia': 'DECLARAÇÃO DE HIPOSSUFICIÊNCIA (fictício, demonstração)\n\n{apelido} declara não ter condições de pagar as custas do processo sem prejuízo do próprio sustento.\n',
  'termo-lgpd': 'TERMO DE CONSENTIMENTO (LGPD) (fictício, demonstração)\n\nAutorizo o tratamento dos meus dados pessoais e de saúde só para o pedido descrito no contrato.\n',
};

// [id, apelido, benefício, fase, etapa, responsável, próxima ação [descrição, dias, quem], dias parado, extras]
const CASOS = [
  ['2026-020-dirce', 'Dirce (fictício)', 'bpc_loas', 'administrativa', 'contato', ATENDENTE, ['marcar consulta e pedir CadÚnico', 1, ATENDENTE], 0,
    { agenda: [{ tipo: 'atendimento', data: 1, hora: '14:00', local: 'escritório', avisado_7d: true, avisado_1d: false }] }],
  ['2026-021-antonio', 'Antônio (fictício)', 'aposentadoria_rural', 'administrativa', 'contato', '', null, 0, {}],
  ['2026-022-lia', 'Lia (fictício)', 'salario_maternidade', 'administrativa', 'contato', '', null, 0, {}],
  ['2026-011-rosa', 'Rosa Helena (fictício)', 'revisao', 'administrativa', 'triagem', ADVOGADA, ['ler a carta do INSS e responder hoje', 0, ADVOGADA], 0,
    { prazos: [{ descricao: 'defesa contra suspensão do benefício (carta do INSS)', vencimento: 4, origem: 'carta do INSS' }],
      agenda: [{ tipo: 'retorno', data: 0, hora: '16:30', local: 'por telefone', avisado_7d: true, avisado_1d: true }] }],
  ['2026-009-benedito', 'Benedito (fictício)', 'aposentadoria_especial', 'administrativa', 'viabilidade', ADVOGADA, ['decidir viabilidade (portão 1)', 1, ADVOGADA], 3, { arquivos: ['viabilidade'] }],
  ['2026-012-jose', 'José Ribamar (fictício)', 'incapacidade', 'administrativa', 'contratacao', ADVOGADA, ['aprovar o pacote de contratação', 0, ADVOGADA], 1, { decidido: true, pacote: true }],
  ['2026-001-joana', 'Joana (fictício)', 'aposentadoria', 'administrativa', 'documentos', ADVOGADA, ['conferir PPP do Hospital Exemplo', 0, ANALISTA], 4,
    { decidido: true, assinado: true, zapsign: 'assinado', pendentes: ['PPP do Hospital Exemplo (1988–1995)'] }],
  ['2026-010-antonio-carlos', 'Antônio Carlos (fictício)', 'aposentadoria_especial', 'administrativa', 'documentos', ANALISTA, ['organizar CNIS e conta de luz recebidos', 2, ANALISTA], 0,
    { decidido: true, assinado: true, pendentes: ['PPP da Metalúrgica Exemplo', 'CTPS: páginas de contrato'] }],
  ['2026-008-francisca', 'Francisca (fictício)', 'planejamento', 'administrativa', 'calculo', ANALISTA, ['refazer o planejamento com o CNIS novo', 3, ANALISTA], 2, { decidido: true, assinado: true }],
  ['2026-007-raimundo', 'Raimundo (fictício)', 'aposentadoria_rural', 'administrativa', 'estrategia', ADVOGADA, ['aprovar via e pedidos (portão 2)', -3, ADVOGADA], 6, { decidido: true, assinado: true, arquivos: ['estrategia'] }],
  ['2026-006-luzia', 'Luzia (fictício)', 'pensao_por_morte', 'judicial', 'redacao', ADVOGADA, ['petição inicial a partir do modelo', 4, ADVOGADA], 1, { decidido: true, assinado: true, atrasados: [15300, 30] }],
  ['2026-005-cicero', 'Cícero (fictício)', 'bpc_loas', 'judicial', 'revisao', ADVOGADA, ['ler a inicial revisada e assinar (portão 3)', 1, ADVOGADA], 2, { decidido: true, assinado: true, arquivos: ['revisao'] }],
  ['2026-004-terezinha', 'Terezinha (fictício)', 'aposentadoria', 'administrativa', 'protocolo', ANALISTA, ['juntar a declaração pedida na exigência', 1, ANALISTA], 0,
    { decidido: true, assinado: true, prazos: [{ descricao: 'cumprir exigência do INSS', vencimento: 2, origem: 'carta de exigência', conferido_por: ADVOGADA }] }],
  ['2026-003-manoel', 'Manoel (fictício)', 'incapacidade', 'judicial', 'acompanhamento', ADVOGADA, ['orientar o cliente sobre a perícia', 6, ATENDENTE], 5,
    { decidido: true, assinado: true, agenda: [{ tipo: 'pericia_medica', data: 6, hora: '09:30', local: 'Justiça Federal (fictício)', avisado_7d: false, avisado_1d: false }] }],
  ['2026-002-damiana', 'Damiana (fictício)', 'bpc_loas', 'judicial', 'acompanhamento', ADVOGADA, ['réplica à contestação do INSS', -1, ADVOGADA], 12,
    { decidido: true, assinado: true, processo: 11, atrasados: [21890.4, 30], prazos: [{ descricao: 'réplica (intimação do DJEN)', vencimento: 1, origem: 'DJEN', conferido_por: ADVOGADA }],
      agenda: [{ tipo: 'audiencia', data: 9, hora: '10:00', local: 'JEF (fictício), sala 2', a_confirmar: true, origem: 'vigia (DJEN)', avisado_7d: false, avisado_1d: false }] }],
  ['2026-001-geraldo', 'Geraldo (fictício)', 'aposentadoria_rural', 'judicial', 'pagamento', ADVOGADA, ['acompanhar expedição da RPV', 9, ANALISTA], 9, { decidido: true, assinado: true, atrasados: [48500, 30] }],
  ['2025-031-expedito', 'Expedito (fictício)', 'auxilio_acidente', 'judicial', 'encerrado', ADVOGADA, null, 0, { decidido: true, assinado: true, desfecho: { resultado: 'procedente', valor: 18432.5 } }],
  ['2025-029-sebastiana', 'Sebastiana (fictício)', 'aposentadoria', 'administrativa', 'encerrado', ADVOGADA, null, 6, { decidido: true, assinado: true, desfecho: { resultado: 'indeferido' } }],
  ['2025-026-benedita', 'Benedita (fictício)', 'bpc_loas', 'administrativa', 'encerrado', ANALISTA, null, 11, { decidido: true, assinado: true, desfecho: { resultado: 'concedido', valor: 9120 } }],
  ['2025-024-otacilio', 'Otacílio (fictício)', 'incapacidade', 'administrativa', 'encerrado', ATENDENTE, null, 20, { decidido: true }],
];

// [apelido do caso ou null, nome, fase, quem conduz (ia|pessoa|equipe), fila [motivo, urgente, resumo] ou null, mensagens [dias, hora, quem, texto, extra]]
const CONTATOS = [
  ['2026-011-rosa', 'Rosa Helena (fictício)', 'cliente', 'ia', ['prazo_correndo', true, 'carta do INSS fala em corte do benefício'], [
    [0, '09:02', 'cliente', 'Bom dia. Chegou uma carta do INSS dizendo que meu benefício vai ser cortado. O que eu faço?'],
    [0, '09:02', 'atendente', 'Bom dia, Rosa. Recebi sua mensagem. Pode mandar uma foto da carta, frente e verso?'],
    [0, '09:05', 'cliente', '[imagem]', { tipo: 'image', midia: 'carta-inss-frente.jpg' }],
    [0, '09:05', 'cliente', '[imagem]', { tipo: 'image', midia: 'carta-inss-verso.jpg' }],
    [0, '09:06', 'atendente', 'Obrigado. Como a carta fala de prazo, já passei para a equipe do escritório. Alguém fala com você ainda hoje.'],
  ]],
  [null, 'Contato de anúncio (fictício)', 'qualificacao', 'ia', ['audio', false, 'mandou áudio sobre BPC da mãe'], [
    [0, '08:50', 'cliente', 'Vi o anúncio de vocês sobre BPC. Minha mãe tem 66 anos, ela tem direito?'],
    [0, '08:50', 'atendente', 'Olá! Posso ajudar a entender. Quantas pessoas moram com a sua mãe?'],
    [0, '08:52', 'cliente', '[áudio]', { tipo: 'audio' }],
  ]],
  ['2026-012-jose', 'José Ribamar (fictício)', 'contrato', 'ia', null, [
    [-1, '17:40', 'atendente', 'José, a proposta de honorários aprovada pela advogada segue abaixo. Qualquer dúvida, pode perguntar.', { aprovado_por: ADVOGADA, tipo: 'proposta' }],
    [0, '08:31', 'cliente', 'Li a proposta e está tudo certo. Pode mandar o contrato.'],
    [0, '08:32', 'atendente', 'Ótimo, José. A advogada confere o contrato e as procurações, e enviamos em seguida para assinatura digital.'],
  ]],
  ['2026-010-antonio-carlos', 'Antônio Carlos (fictício)', 'documentos', 'ia', null, [
    [0, '08:09', 'cliente', '[documento]', { tipo: 'document', midia: 'cnis.pdf' }],
    [0, '08:10', 'cliente', 'Mandei o CNIS e a conta de luz. O PPP a empresa ainda não entregou.'],
    [0, '08:11', 'atendente', 'Recebidos, Antônio. Falta o PPP e as páginas de contrato da carteira de trabalho.'],
  ]],
  [null, 'Contato novo (fictício)', 'qualificacao', 'ia', null, [
    [0, '07:47', 'cliente', 'Olá, trabalhei 28 anos registrado. Já posso me aposentar?'],
    [0, '07:48', 'atendente', 'Olá! Para responder com segurança, preciso de algumas informações. Qual a sua data de nascimento?'],
  ]],
  ['2026-002-damiana', 'Damiana (fictício)', 'cliente', 'equipe', ['assumido', false, `assumido por ${ATENDENTE}`], [
    [-1, '10:15', 'cliente', 'Tem alguma novidade do meu processo?'],
  ]],
];

/** Resoluções e notas fictícias por contato: [dia, hora, quem, motivo, nota, comentário]. */
const RESOLUCOES_DEMO = {
  'José': [[-1, '18:00', ATENDENTE, 'documentos_recebidos', 5, 'Me explicaram tudo com calma.']],
  'Antônio': [[-1, '10:00', ATENDENTE, null, 3, '']],
  'Damiana': [[-6, '16:00', ADVOGADA, 'andamento_informado', 4, 'Gostei de saber do processo.'], [-3, '11:00', ATENDENTE, 'duvida_respondida', 0, '']],
  'Rosa': [[-8, '15:30', ATENDENTE, 'consulta_agendada', 0, '']],
};

/** Monta o escritório de demonstração em `destino` (que não pode existir) e devolve o caminho. */
/**
 * Configuração fictícia do `adv` para a demonstração (advogada, OAB de teste e equipe marcadas), ao lado da pasta do
 * escritório. O servidor --demo aponta ADV_CONFIG para ela: a demonstração nunca mostra a configuração real da conta.
 */
export function configDaDemonstracao(esc) {
  const arq = join(dirname(resolve(esc)), 'config-demo.json');
  writeFileSync(arq, JSON.stringify({ escritorio: resolve(esc), advogado: ADVOGADA, oab: '000000/SE', justica: 'federal', equipe: [ADVOGADA, ANALISTA, ATENDENTE], relatorio_diario: true }, null, 2) + '\n');
  return arq;
}

export function montarDemonstracao(destino) {
  const esc = resolve(destino);
  if (existsSync(join(esc, 'casos'))) throw new Error(`${esc} já tem casos: escolha uma pasta nova`);
  const pastas = {};
  for (const [id, apelido, beneficio, fase, etapa, resp, acao, parado, x] of CASOS) {
    const pasta = join(esc, 'casos', id);
    pastas[id] = pasta;
    criarCaso(pasta, { beneficio, fase, apelido, etapa });
    const c = lerCaso(pasta);
    c.responsavel = resp;
    if (acao) c.proxima_acao = { descricao: acao[0], data: dia(acao[1]), responsavel: acao[2] };
    const pos = ETAPAS.indexOf(etapa);
    c.historico = ETAPAS.slice(0, pos).map((de, i) => ({ data: dia(-parado - (pos - 1 - i) * 4), de, para: ETAPAS[i + 1], nota: de === 'viabilidade' ? 'advogada decidiu aceitar' : '' }));
    if (x.decidido) c.decisao_viabilidade = { decisao: 'aceitar', data: dia(-parado - 20), por: ADVOGADA, motivo: 'viável (demonstração)' };
    if (x.assinado) c.contrato = { ...(c.contrato || {}), modelo: 'contrato-honorarios', honorarios_percentual: 30, assinado_em: dia(-parado - 15), meio_assinatura: 'gov.br' };
    // Envio ao ZapSign de demonstração (sandbox; token fictício): um assinado, um esperando o cliente.
    if (x.zapsign) {
      const docs = ['contrato-honorarios.md', 'procuracao-inss.md', 'declaracao-hipossuficiencia.md', 'termo-lgpd.md'];
      c.contrato = { ...(c.contrato || {}), pacote_aprovado_por: ADVOGADA, pacote_aprovado_em: dia(-parado - 18), pacote_documentos: docs, pacote_hash: 'a3f1c9e07b2d4458f6e1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9',
        assinatura: docs.map((d) => ({ documento: d, token: 'demo-token-ficticio', criado_em: dia(-parado - 17), sandbox: true, status: x.zapsign === 'assinado' ? 'signed' : 'pending', ...(x.zapsign === 'assinado' ? { assinado_em: dia(-parado - 15), arquivo_assinado: `adv/contratos/assinado-${d.replace('.md', '.pdf')}` } : {}) })) };
      if (x.zapsign !== 'assinado') delete c.contrato.assinado_em;
    }
    if (x.pendentes) c.documentos_pendentes = x.pendentes;
    for (const a of x.agenda || []) (c.agenda ||= []).push({ ...a, data: dia(a.data), descricao: '' });
    if (x.processo) c.processos = [{ numero: montarNumeroCnj({ n: x.processo, a: '2026', j: '4', tr: '05', o: '8300' }), tipo: 'judicial', tribunal: 'TRF5' }];
    c.criado_em = dia(-parado - pos * 4 - 1);
    if (x.desfecho) c.desfecho = { ...x.desfecho, em: dia(-parado), nota: '', por: ADVOGADA };
    c.atualizado_em = dia(-parado);
    gravarJson(join(pasta, 'caso.json'), c);
    // Prazos pela lib (calcula o interno); depois volta a data de atualização do caso.
    for (const p of x.prazos || []) registrarPrazo(pasta, { ...p, vencimento: dia(p.vencimento) });
    if (x.prazos) gravarJson(join(pasta, 'caso.json'), { ...lerCaso(pasta), atualizado_em: dia(-parado) });
    mkdirSync(join(pasta, 'adv'), { recursive: true });
    // Cálculo de atrasados de demonstração (o que o adv atrasados --gravar guarda), para os honorários estimados.
    if (x.atrasados) { const [corrigido, pct] = x.atrasados; writeFileSync(join(pasta, 'adv', 'atrasados.json'), JSON.stringify({ corrigido, honorarios_percentual: pct, honorarios: Math.round(corrigido * pct) / 100, liquido_cliente: Math.round(corrigido * (100 - pct)) / 100, requisicao: 'RPV', gerado_por: 'demonstração' }, null, 2)); }
    for (const a of x.arquivos || []) writeFileSync(join(pasta, 'adv', `${a}.md`), TEXTOS[a]);
    if (x.pacote) {
      const dir = join(pasta, 'adv', 'contratos');
      mkdirSync(dir, { recursive: true });
      for (const [nome, texto] of Object.entries(PACOTE)) writeFileSync(join(dir, `${nome}-${dia(0)}.md`), texto.replace('{apelido}', apelido));
      writeFileSync(join(dir, `PACOTE-${dia(0)}.md`), `# Pacote de contratação (fictício, demonstração)\n\n${Object.keys(PACOTE).map((k) => `- ${k}-${dia(0)}.md`).join('\n')}\n`);
    }
  }
  let n = 1;
  for (const [casoId, nome, fase, quem, fila, msgs] of CONTATOS) {
    const e = novoEstado(`5500000000${String(n++).padStart(3, '0')}`, nome);
    Object.assign(e, { fase, ficha: { nome }, consentimento: true, pessoa_no_controle: quem === 'equipe', caso: casoId ? pastas[casoId] : null });
    const dir = pastaDoContato(esc, e.id);
    mkdirSync(dir, { recursive: true });
    for (const [d, hora, q, texto, extra] of msgs) {
      appendFileSync(join(dir, 'conversa.jsonl'), JSON.stringify({ em: instante(d, hora), quem: q, texto, ...(extra || {}) }) + '\n');
      if (q === 'cliente') e.ultima_entrada = instante(d, hora); else e.ultima_saida = instante(d, hora);
    }
    // Relatório do atendimento (itens 133 a 138): resoluções com motivo e avaliações, para as abas terem o que mostrar.
    e.criado_em = instante(msgs[0][0] - 2, '08:00');
    for (const [d, hora, por, motivo, nota, comentario] of RESOLUCOES_DEMO[nome.split(' ')[0]] || []) {
      registrarResolucao(e, { por, motivo, em: instante(d, hora) });
      if (nota) e.avaliacoes = [...(e.avaliacoes || []), { nota, comentario, em: instante(d, `${String(Number(hora.slice(0, 2)) + 1).padStart(2, '0')}:00`), pedida_por: por }];
    }
    gravarEstado(esc, e);
    if (fila) {
      // Na fila desde a última mensagem (entrarNaFila marca agora; a demonstração volta a hora para a conversa).
      const lista = entrarNaFila(esc, lerEstado(esc, e.id), { motivo: fila[0], urgente: fila[1], resumo: fila[2] });
      const ultimo = msgs.at(-1);
      lista.at(-1).em = instante(ultimo[0], ultimo[1]);
      writeFileSync(join(esc, 'atendimento', 'fila.json'), JSON.stringify(lista, null, 2) + '\n');
    }
  }
  // Um aviso da vigia (movimento no processo), como o que a vigia agendada grava.
  alertar(esc, [{ chave: 'demo:movimento:geraldo', tipo: 'movimento', nivel: 'alto', caso: '2026-001-geraldo', texto: 'Geraldo (fictício): RPV expedida no processo (movimento do DataJud, demonstração).' }]);
  // A vigia leu o DJEN hoje: uma intimação ligada a um caso e uma SEM CASO (número de teste, partes fictícias).
  vigiarIntimacoes(esc, [], { soMarcar: true });
  const NUM_SEM_CASO = montarNumeroCnj({ n: 7, a: '2026', j: '4', tr: '05', o: '8300' });
  const hojeIso = new Date().toLocaleDateString('sv');
  const hojeBR = hojeIso.split('-').reverse().join('/');
  alertar(esc, [
    { chave: 'demo:intimacao:damiana', tipo: 'intimacao', nivel: 'alto', caso: '2026-002-damiana', texto: 'Damiana (fictício): intimação nova (réplica à contestação). Prazo PROVISÓRIO: confira o prazo real.' },
    // Com os dados da comunicação, como a vigia grava: "Ligar a um caso" abre o prazo provisório (número CNJ de teste).
    { chave: 'intimacao:demo-sem-caso', tipo: 'intimacao', nivel: 'alto', caso: null, texto: `Intimação SEM CASO: TRF5 ${NUM_SEM_CASO} — Intimação, disponibilizada ${hojeBR}, parte Fulano (fictício). Ligue a um caso ou crie o caso.`,
      intimacao: { id: 'demo-sem-caso', processo: NUM_SEM_CASO, tribunal: 'TRF5', tipo: 'Intimação', disponibilizacao: hojeIso, texto: 'Intimação fictícia para manifestação (demonstração).' } },
  ]);
  marketingDemonstracao(esc);
  return esc;
}

if (process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(import.meta.filename)) {
  if (!process.argv[2]) { console.error('uso: node painel-web/demonstracao.mjs <pasta nova>'); process.exit(1); }
  console.log(montarDemonstracao(process.argv[2]));
}
