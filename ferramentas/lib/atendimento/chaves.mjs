// Arquivo das chaves das APIs (atendimento do WhatsApp, Google Agenda e as do catálogo): onde está e, se não existir, um modelo gerado
// dentro da pasta do escritório. Nunca lê nem mostra o conteúdo: só confere se o arquivo existe. O modelo traz só os
// nomes das variáveis, sem valor, com permissão 600 (pasta 700). O `adv backup` deixa a pasta PASTA_CHAVES de fora.
// Quem preenche é a pessoa da conta claude; o serviço do WhatsApp o lê como EnvironmentFile do systemd.
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { ErroAdv } from '../nucleo/erro.mjs';

/** Onde a pessoa guarda os segredos (regra das contas): procurado antes do escritório. */
export const ARQUIVO_PADRAO = '~/segredos/adv.env';
/** Pasta, dentro do escritório, do arquivo gerado (fora do backup). */
export const PASTA_CHAVES = 'chaves';
export const NOME_ARQUIVO = 'adv.env';
/** Nome antigo (até a 0.27.0): ainda achado, se for o único que existe. */
export const NOME_ANTIGO = 'adv-whatsapp.env';

/**
 * Todas as APIs que o escritório pode conectar, na ordem do arquivo. `situacao`: em uso (o ADV lê), opcional (o ADV lê
 * se houver), catálogo (existe e está em referencias/catalogo-de-apis.md, mas o ADV ainda não usa: fica vazia).
 * `fonte`: o nome como aparece no catálogo (o teste `chaves` confere). Só nomes: nunca um valor de chave.
 */
export const APIS_DO_ARQUIVO = [
  { secao: 'ADV', api: 'Pasta do escritório', situacao: 'em uso', onde: 'adv config --escritorio', variaveis: ['ADV_ESCRITORIO'] },
  { secao: 'ADV', api: 'DataJud (CNJ)', fonte: 'DataJud API Pública', situacao: 'opcional', onde: 'só se o CNJ trocar a chave pública: https://datajud-wiki.cnj.jus.br/api-publica/acesso/', variaveis: ['ADV_DATAJUD_CHAVE'] },
  { secao: 'ADV', api: 'Google Agenda (perícias e audiências na agenda da equipe)', fonte: 'Google Agenda', situacao: 'opcional', onde: 'passo a passo em referencias/google-agenda.md (agenda ADV teste, app publicado em produção, refresh token pelo OAuth Playground: https://developers.google.com/oauthplayground); GOOGLE_AGENDA_ID vazio = agenda principal; agenda real só com contrato de operador com o Google', variaveis: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'GOOGLE_AGENDA_ID'] },
  { secao: 'ADV', api: 'Ditado no painel (modelo Whisper local)', situacao: 'opcional', onde: 'arquivo ggml-*.bin multilíngue do whisper.cpp', variaveis: ['ADV_WHISPER_MODELO'] },
  { secao: 'Atendimento do WhatsApp (serviço B)', api: 'WhatsApp Business Cloud API (Meta)', fonte: 'WhatsApp Business Cloud API (Meta)', situacao: 'em uso', onde: 'https://developers.facebook.com/apps/ e usuário do sistema no Business', variaveis: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN'] },
  { secao: 'Atendimento do WhatsApp (serviço B)', api: 'Evolution API (WhatsApp não oficial, alternativo à Meta)', situacao: 'opcional', onde: 'container evolution no docker-compose.yml ou URL da instância (WHATSAPP_PROVEDOR=evolution)', variaveis: ['WHATSAPP_PROVEDOR', 'EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE', 'EVOLUTION_WEBHOOK_TOKEN'] },
  { secao: 'Atendimento do WhatsApp (serviço B)', api: 'API do Claude (Anthropic · Lia e especialistas)', situacao: 'em uso', onde: 'https://console.anthropic.com/settings/keys', variaveis: ['ANTHROPIC_API_KEY'] },
  { secao: 'Atendimento do WhatsApp (serviço B)', api: 'Serviço do WhatsApp (fuso, porta, Graph e áudio Whisper)', situacao: 'em uso', onde: 'whatsapp/servico/LEIA-ME.md', variaveis: ['TZ', 'PORTA', 'WHATSAPP_GRAPH_VERSAO', 'WHISPER_MODELO'] },
  { secao: 'Marketing', api: 'fal (imagem do anúncio por IA, pago; teto por mês)', situacao: 'opcional', onde: 'https://fal.ai/dashboard/keys (referencias/marketing.md, gerador de mídia)', variaveis: ['FAL_KEY'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'Portal da Transparência (CGU)', fonte: 'Portal da Transparência', situacao: 'catálogo', onde: 'chave gratuita por e-mail: https://portaldatransparencia.gov.br/api-de-dados (dado pessoal: só com contrato e finalidade)', variaveis: ['PORTAL_TRANSPARENCIA_CHAVE'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'dados.gov.br', fonte: 'dados.gov.br', situacao: 'catálogo', onde: 'token do portal dados.gov.br', variaveis: ['DADOS_GOV_TOKEN'] },
  { secao: 'ADV', api: 'ZapSign (assinatura, pago)', fonte: 'ZapSign', situacao: 'opcional', onde: 'token da API nos planos Equipe ou Enterprise; `adv assinatura` usa sandbox por padrão (ZAPSIGN_AMBIENTE=sandbox|producao); ZAPSIGN_WEBHOOK_SEGREDO ativa /zapsign no serviço do WhatsApp', variaveis: ['ZAPSIGN_API_TOKEN', 'ZAPSIGN_WEBHOOK_SEGREDO', 'ZAPSIGN_AMBIENTE'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'Clicksign (assinatura, pago)', fonte: 'Clicksign', situacao: 'catálogo', onde: 'token de acesso (há sandbox grátis)', variaveis: ['CLICKSIGN_ACCESS_TOKEN'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'Escavador (monitoramento, pago)', fonte: 'Escavador API', situacao: 'catálogo', onde: 'token em escavador.com/business/api', variaveis: ['ESCAVADOR_API_TOKEN'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'Judit (monitoramento, pago)', fonte: 'Judit', situacao: 'catálogo', onde: 'chave em judit.io', variaveis: ['JUDIT_API_KEY'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'INLABS (Diário Oficial da União)', fonte: 'DOU / INLABS', situacao: 'catálogo', onde: 'cadastro gratuito em inlabs.in.gov.br', variaveis: ['INLABS_EMAIL', 'INLABS_SENHA'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'ICD API da OMS (CID-11 e CID-10)', fonte: 'ICD API (CID-11 e CID-10)', situacao: 'catálogo', onde: 'cadastro e OAuth2 em icd.who.int/icdapi', variaveis: ['ICD_CLIENT_ID', 'ICD_CLIENT_SECRET'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'SERPRO Consulta CPF (pago)', fonte: 'SERPRO Consulta CPF', situacao: 'catálogo', onde: 'contrato na loja.serpro.gov.br', variaveis: ['SERPRO_CONSUMER_KEY', 'SERPRO_CONSUMER_SECRET'] },
  { secao: 'Catálogo (existem; o ADV ainda não usa)', api: 'Correios (CEP, rastreio de AR)', fonte: 'Correios', situacao: 'catálogo', onde: 'login e contrato em correios.com.br/atendimento/developers', variaveis: ['CORREIOS_USUARIO', 'CORREIOS_CODIGO_ACESSO'] },
];

/** APIs sem chave (só para saber que existem; nada a preencher). Nomes do catálogo. */
export const APIS_SEM_CHAVE = [
  'DJEN (Comunica PJe)', 'Banco Central SGS', 'STJ Dados Abertos (CKAN)', 'INSS Dados Abertos (CKAN)', 'IBGE SIDRA',
  'IBGE Localidades', 'ViaCEP', 'Senado Dados Abertos', 'Câmara Dados Abertos', 'Minha Receita (CNPJ)', 'BrasilAPI CNPJ',
];

/** Sem variável de ambiente: o acesso é por outro meio. */
export const APIS_SEM_VARIAVEL = [
  'PJe MNI: certificado digital ou credencial do advogado, por tribunal',
  'Jusbrasil: sem API pública (só por contato comercial)',
];

/** Variáveis do arquivo, na ordem (o painel não repete: pede o modelo ao `adv chaves --modelo`). */
export const VARIAVEIS_CHAVES = APIS_DO_ARQUIVO.flatMap((a) => a.variaveis);

const PADROES = { ADV_ESCRITORIO: null, TZ: 'America/Sao_Paulo', PORTA: '8788' };

const expandir = (c, home) => (c === '~' || c.startsWith('~/') ? join(home, c.slice(1)) : c);

/** Texto do modelo: todas as APIs, só nomes, nenhum valor de chave. */
export function modeloDasChaves(escritorio) {
  const l = [
    '# Chaves das APIs do ADV. Gerado pelo `adv chaves --gerar`: só os nomes, sem valores.',
    '# Preencha na conta claude; permissão 600; nunca cole estes valores no chat, no painel ou em arquivo do projeto.',
    '# O serviço do WhatsApp lê este arquivo como EnvironmentFile do systemd. Vazia = não conectada.',
  ];
  let secao = '';
  for (const a of APIS_DO_ARQUIVO) {
    if (a.secao !== secao) { secao = a.secao; l.push('', `# ==== ${secao} ====`); }
    l.push(`# ${a.api} [${a.situacao}] — ${a.onde}`);
    for (const v of a.variaveis) l.push(`${v}=${v === 'ADV_ESCRITORIO' ? escritorio : PADROES[v] ?? ''}`);
  }
  l.push('', '# ==== Sem chave (nada a preencher) ====', `# ${APIS_SEM_CHAVE.join(' · ')}`);
  l.push('', '# ==== Sem variável (outro meio de acesso) ====', ...APIS_SEM_VARIAVEL.map((x) => `# ${x}`), '');
  return l.join('\n');
}

/**
 * Acha o arquivo das chaves: `arquivo` (escolhido no painel) ou o padrão em ~/segredos; se nenhum existir, o do
 * escritório (<escritório>/chaves/adv.env; aceita o nome antigo adv-whatsapp.env), gerado com `gerar`. Devolve
 * { caminho, existe, gerado, origem: 'escolhido'|'segredos'|'escritorio', procurado }.
 */
export function acharChaves({ arquivo = '', escritorio = '', gerar = false, home = homedir() } = {}) {
  const escolhido = String(arquivo || '').trim();
  const procurado = expandir(escolhido || ARQUIVO_PADRAO, home);
  if (existsSync(procurado)) return { caminho: procurado, existe: true, gerado: false, origem: escolhido ? 'escolhido' : 'segredos', procurado };
  const antigoSegredos = join(home, 'segredos', NOME_ANTIGO);
  if (!escolhido && existsSync(antigoSegredos)) return { caminho: antigoSegredos, existe: true, gerado: false, origem: 'segredos', procurado, nome_antigo: true };
  if (!escritorio) throw new ErroAdv(`Arquivo das chaves não existe (${procurado}) e o escritório não está configurado: "adv config --escritorio <pasta>"`);
  const esc = resolve(escritorio);
  if (!existsSync(join(esc, 'casos'))) throw new ErroAdv(`Não parece a pasta do escritório (sem casos/): ${esc}`);
  const pasta = join(esc, PASTA_CHAVES);
  const caminho = join(pasta, NOME_ARQUIVO);
  if (existsSync(caminho)) return { caminho, existe: true, gerado: false, origem: 'escritorio', procurado };
  const antigo = join(pasta, NOME_ANTIGO);
  if (existsSync(antigo)) return { caminho: antigo, existe: true, gerado: false, origem: 'escritorio', procurado, nome_antigo: true };
  if (!gerar) return { caminho, existe: false, gerado: false, origem: 'escritorio', procurado };
  mkdirSync(pasta, { recursive: true, mode: 0o700 });
  chmodSync(pasta, 0o700);
  // flag 'wx': nunca sobrescreve um arquivo que apareceu entre a conferência e a escrita.
  writeFileSync(caminho, modeloDasChaves(esc), { mode: 0o600, flag: 'wx' });
  chmodSync(caminho, 0o600);
  return { caminho, existe: true, gerado: true, origem: 'escritorio', procurado };
}

/**
 * Valores de `nomes` para o próprio ADV usar (nunca imprimir): o ambiente primeiro, depois o arquivo das chaves.
 * Lê só as linhas `NOME=valor` pedidas; o resto do arquivo é ignorado. Sem arquivo, só o ambiente.
 */
export function lerVariaveis(nomes, { arquivo = '', env = process.env } = {}) {
  const r = {};
  let linhas = [];
  if (arquivo && existsSync(arquivo)) linhas = readFileSync(arquivo, 'utf8').split('\n');
  for (const nome of nomes) {
    if (String(env[nome] || '').trim()) { r[nome] = String(env[nome]).trim(); continue; }
    const linha = linhas.find((l) => l.startsWith(`${nome}=`));
    const valor = linha ? linha.slice(nome.length + 1).trim().replace(/^(['"])(.*)\1$/, '$2') : '';
    if (valor) r[nome] = valor;
  }
  return r;
}

/**
 * Valores de `nomes` vindos do arquivo das chaves que o ADV acharia sozinho (~/segredos/adv.env ou o do escritório), sem
 * gerar nada e sem erro quando não há arquivo. O ambiente continua primeiro (lerVariaveis). Nunca imprimir o resultado.
 */
export function lerDasChaves(nomes, { escritorio = '', env = process.env, home = homedir() } = {}) {
  let arquivo = '';
  try { const r = acharChaves({ escritorio, home }); arquivo = r.existe ? r.caminho : ''; } catch { /* sem arquivo e sem escritório: só o ambiente */ }
  return lerVariaveis(nomes, { arquivo, env });
}

/** Variáveis que o serviço do WhatsApp lê ao iniciar (gravar uma delas pede para reiniciá-lo). */
export const VARIAVEIS_DO_SERVICO = new Set([
  'WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN',
  'WHATSAPP_PROVEDOR', 'EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE', 'EVOLUTION_WEBHOOK_TOKEN',
  'ANTHROPIC_API_KEY', 'TZ', 'PORTA', 'WHATSAPP_GRAPH_VERSAO', 'WHISPER_MODELO', 'ZAPSIGN_WEBHOOK_SEGREDO', 'ADV_ESCRITORIO',
]);

/**
 * Situação de cada variável: só se está preenchida (nunca o valor) e de onde vem. O ambiente vale antes do arquivo
 * (como em lerVariaveis): `origem` 'ambiente' | 'arquivo' | ''.
 */
export function situacaoDasChaves(arquivo, { env = process.env } = {}) {
  const linhas = arquivo && existsSync(arquivo) ? readFileSync(arquivo, 'utf8').split('\n') : [];
  const noArquivo = (v) => { const l = linhas.find((x) => x.startsWith(`${v}=`)); return Boolean(l && l.slice(v.length + 1).trim().replace(/^(['"])(.*)\1$/, '$2')); };
  const origem = (v) => (String(env[v] || '').trim() ? 'ambiente' : noArquivo(v) ? 'arquivo' : '');
  return APIS_DO_ARQUIVO.map((a) => ({ secao: a.secao, api: a.api, situacao: a.situacao, variaveis: a.variaveis.map((v) => ({ nome: v, preenchida: Boolean(origem(v)), origem: origem(v) })) }));
}

/**
 * Grava (ou apaga, com valor vazio) uma variável no arquivo das chaves, sem tocar nas outras linhas. Só nomes do modelo;
 * valor de uma linha, sem quebra, até 4096 caracteres. Escrita atômica, permissão 600. Nunca devolve nem imprime o valor.
 * Quem chama: `adv chaves --definir` (valor pela entrada padrão) e o painel web aberto no próprio computador.
 */
export function gravarChave(arquivo, nome, valor) {
  if (!VARIAVEIS_CHAVES.includes(nome)) throw new ErroAdv(`Variável "${nome}" não é do arquivo das chaves`, { variaveis: VARIAVEIS_CHAVES });
  const v = String(valor ?? '').trim();
  if (/[\r\n\0]/.test(v)) throw new ErroAdv('O valor tem quebra de linha: cole só a chave');
  if (v.length > 4096) throw new ErroAdv('O valor passa de 4096 caracteres');
  if (!existsSync(arquivo)) throw new ErroAdv(`Arquivo das chaves não existe: ${arquivo} (adv chaves --gerar)`);
  const linhas = readFileSync(arquivo, 'utf8').split('\n');
  const i = linhas.findIndex((l) => l.startsWith(`${nome}=`));
  const linha = `${nome}=${v}`;
  if (i >= 0) linhas[i] = linha; else linhas.splice(linhas.at(-1) === '' ? linhas.length - 1 : linhas.length, 0, linha);
  const tmp = `${arquivo}.${process.pid}.tmp`;
  writeFileSync(tmp, linhas.join('\n'), { mode: 0o600 });
  chmodSync(tmp, 0o600);
  renameSync(tmp, arquivo);
  return { nome, preenchida: Boolean(v) };
}
