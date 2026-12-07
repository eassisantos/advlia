#!/usr/bin/env node
// Painel web do ADV (fases 1 e 2: lê e grava pelos comandos `adv`). Node 22, sem dependências: node:http + `adv … --json`.
//   node painel-web/servidor.mjs [--escritorio <pasta>] [--porta 8787] [--rede] [--https]
//   node painel-web/servidor.mjs --demo                       escritório fictício numa pasta temporária
//   … --executor [--orcamento 5] [--tempo-maximo 30]           a advogada manda a equipe rodar um pedido (claude -p)
//   node painel-web/servidor.mjs usuario novo <login> --nome "…" --papel advogada|equipe   (pede a senha)
//   node painel-web/servidor.mjs usuario remover <login> | usuario listar | usuario duas-etapas-desligar <login>
//   node painel-web/servidor.mjs conferir [--escritorio <pasta>]   números do painel x adv (só contagens; sai 1 se diferem)
// Padrão: só 127.0.0.1. --rede abre na rede local: use atrás de HTTPS (tailscale serve, Caddy) e passe --https.
import http from 'node:http';
import os from 'node:os';
import { readFileSync, mkdtempSync, existsSync, mkdirSync, createWriteStream, createReadStream, rmSync, writeFileSync, realpathSync, statSync } from 'node:fs';
import { join, resolve, dirname, extname, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
import { criarLeitor, ID_CAMPANHA } from './servidor/adv.mjs';
import { criarAcesso, gravarUsuario, removerUsuario, lerUsuarios, trocarSenha, PAPEIS, situacaoDuasEtapas, desligarDuasEtapas } from './servidor/acesso.mjs';
import { criarAcoesDeUsuarios } from './servidor/usuarios.mjs';
import { modeloDoPainel, modeloDaConversa, modeloDoCaso, modeloDoArquivo, NOMES } from './servidor/modelo.mjs';
import { criarAcoes } from './servidor/acoes.mjs';
import { criarExecutor, ORCAMENTO_PADRAO_USD, TEMPO_MAXIMO_MIN } from './servidor/executor.mjs';
import { LIMITE_ENVIO_ANEXO } from './servidor/anexos.mjs';
import { criarPresenca } from './servidor/presenca.mjs';
import { lerEquipe, lerReferencia } from './servidor/equipe.mjs';
import { resolverLacunas } from '../ferramentas/lib/escritorio/contratacao.mjs';
import { GUIAS_APIS, CANAIS_WHATSAPP, LINKS_CONFERIDOS_EM } from '../ferramentas/lib/atendimento/guias-de-apis.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PUBLICO = join(AQUI, 'publico');
/** Versão do plugin, para Ajustes › Sobre (package.json do próprio plugin). */
const VERSAO = (() => { try { return JSON.parse(readFileSync(join(AQUI, '..', 'package.json'), 'utf8')).version || ''; } catch { return ''; } })();
/**
 * Item 312 (0.143.0): a versão dos arquivos agora (a tela é servida do disco a cada pedido). Diferente da VERSAO lida na
 * partida, o plugin foi atualizado com o servidor ligado: a tela pede para religar.
 */
const versaoNoDisco = () => { try { return JSON.parse(readFileSync(join(AQUI, '..', 'package.json'), 'utf8')).version || ''; } catch { return VERSAO; } };
/** Fichas da Equipe de IA: arquivos do plugin (não do escritório); lidas uma vez por processo. */
const RAIZ_PLUGIN = join(AQUI, '..');
let EQUIPE = null;
export const PORTA_PADRAO = 8787;
const LIMITE_CORPO = 8 * 1024;
/** Ações do marketing levam os textos dos anúncios (até 10 × 1.200 caracteres): limite próprio. */
const LIMITE_CORPO_ACAO = 64 * 1024;
const LIMITE_CORPO_MODELO = 256 * 1024;
/** Mídia de anúncio enviada pelo painel (o adv confere de novo o tipo pelo conteúdo e o limite de cada tipo). */
const LIMITE_MIDIA = 20 * 1024 * 1024;
const TIPOS_DE_ENVIO = ['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime'];
const LIMITE_DOC_CASO = 15 * 1024 * 1024;
const LIMITE_TIMBRADO = 5 * 1024 * 1024;
const DOCS_MIME = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8' };
function conferenciaDocUpload(nome, bytes) {
  const ext = extname(String(nome || '')).toLowerCase();
  if (!Object.hasOwn(DOCS_MIME, ext)) return 'Aceito apenas PDF, PNG, JPG, WebP, TXT, MD ou CSV.';
  if (!bytes.length) return 'O arquivo está vazio.';
  if (ext === '.pdf' && bytes.subarray(0, 5).toString('latin1') !== '%PDF-') return 'O arquivo .pdf não tem assinatura de PDF válida.';
  if (ext === '.png' && !bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'O arquivo .png não é PNG válido.';
  if ((ext === '.jpg' || ext === '.jpeg') && (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)) return 'O arquivo JPG não é JPEG válido.';
  if (ext === '.webp' && (bytes.subarray(0, 4).toString('latin1') !== 'RIFF' || bytes.subarray(8, 12).toString('latin1') !== 'WEBP')) return 'O arquivo WebP não é válido.';
  if (['.txt', '.md', '.csv'].includes(ext) && bytes.includes(0)) return 'O arquivo de texto contém bytes inválidos.';
  return null;
}
/** Ditado da Lia: WAV de 16 kHz mono gravado no navegador, até 2 min (~3,9 MB). */
const LIMITE_DITADO = 4 * 1024 * 1024;
const CHAVE_IDEMPOTENCIA = /^[A-Za-z0-9_-]{8,80}$/;
const VALIDADE_IDEMPOTENCIA_MS = 10 * 60 * 1000;

export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
/** Item 219: o PDF do caso abre no visor do painel (moldura da mesma origem); nenhuma outra página pode emoldurá-lo. */
const CSP_PDF_NO_VISOR = "default-src 'none'; frame-ancestors 'self'";
const CABECALHOS = {
  'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=()',
};
const TIPOS = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8' };
const ESTATICOS = ['/app.js', '/folha-md.js', '/util.js', '/estilo.css', '/tokens.css', '/tema.js', '/entrar.css'];

/** Sprite só com os ícones do catálogo local (o mesmo do protótipo). */
function sprite() {
  const icones = JSON.parse(readFileSync(join(PUBLICO, 'icones.json'), 'utf8'));
  return '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">'
    + Object.entries(icones).map(([k, s]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${s}</symbol>`).join('') + '</svg>';
}
/**
 * Pedido feito no próprio computador do servidor (localhost, sem proxy na frente)? Só aí o painel aceita colar uma chave:
 * pela rede do escritório o painel é HTTP simples e a chave viajaria aberta.
 */
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
function ipPrivadoDocker(addr) {
  const ip = String(addr || '').replace(/^::ffff:/i, '');
  if (LOOPBACK.has(ip)) return true;
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(ip);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}
export function pedidoLocal(req, { https = false } = {}) {
  if (https) return false;
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  const semProxy = !req.headers['x-forwarded-for'] && !req.headers.forwarded;
  const hostLocal = ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (LOOPBACK.has(req.socket?.remoteAddress) && hostLocal && semProxy) return true;
  // Docker: só com a porta publicada em 127.0.0.1 (ADV_BIND_LOCAL vem do compose). Se o bind for LAN, a regra fica desligada,
  // porque o cabeçalho Host é forjável e qualquer cliente da rede passaria por local.
  if (process.env.ADV_DOCKER === '1' && process.env.ADV_BIND_LOCAL === '127.0.0.1' && semProxy && hostLocal && ipPrivadoDocker(req.socket?.remoteAddress)) return true;
  return false;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p.length === 2));

/** Monta o servidor (os testes usam sem escutar porta). */
export function criarServidor({ escritorio, https = false, log = console.log, leitor = criarLeitor(escritorio), executor = criarExecutor({ escritorio, leitor, log }), fetchFn = fetch } = {}) {
  const acesso = criarAcesso(escritorio);
  // Quem está online (só na memória; padrão do LíderHub, avatares no canto superior direito).
  const presenca = criarPresenca();
  const acoes = criarAcoes(leitor, criarAcoesDeUsuarios(escritorio, acesso), { anexoDaLia: (c, a, s) => executor.anexoDaLia(c, a, s), fetchFn });
  // Escritas uma de cada vez (o caso.json não tem trava) e a mesma Idempotency-Key devolve a mesma resposta.
  let filaDeEscrita = Promise.resolve();
  const emFila = (fn) => { const p = filaDeEscrita.then(fn, fn); filaDeEscrita = p.catch(() => {}); return p; };
  const feitas = new Map();
  // Montada a cada acesso: o app.js é lido do disco a cada pedido, e um ícone novo precisa estar no sprite da mesma
  // versão (antes, montada ao ligar, um servidor antigo com a tela nova deixava o ícone de reduzir vazio, 02/12/2026).
  const paginaApp = () => readFileSync(join(PUBLICO, 'index.html'), 'utf8').replace('<!--SPRITE-->', () => sprite());
  const paginaEntrar = readFileSync(join(PUBLICO, 'entrar.html'), 'utf8');
  const paginaSenha = readFileSync(join(PUBLICO, 'trocar-senha.html'), 'utf8');
  const paginaCodigo = readFileSync(join(PUBLICO, 'codigo.html'), 'utf8');
  const cookieSessao = (token, maxAge) => `adv_sessao=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${https ? '; Secure' : ''}`;

  function responder(res, status, corpo, tipo = 'application/json; charset=utf-8', extra = {}) {
    res.writeHead(status, { ...CABECALHOS, 'Content-Type': tipo, 'Cache-Control': 'no-store', ...extra });
    res.end(typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo));
  }
  const erro = (res, status, code, message) => responder(res, status, { code, message, details: {} });
  /** Criar a senha (primeiro acesso, obrigatório) ou trocar (Minha conta). CSRF no formulário; a senha atual sempre. */
  const senhaPagina = (res, status, sessao, aviso = '') => responder(res, status, paginaSenha
    .replace('<!--TITULO-->', sessao.trocar ? 'Crie a sua senha' : 'Trocar a senha')
    .replace('<!--EXPLICA-->', sessao.trocar ? `Olá, ${esc(sessao.nome)}. Você entrou com a senha provisória que a advogada passou. Antes de usar o painel, crie a sua.` : 'A senha nova vale a partir de agora; as suas outras sessões abertas caem.')
    .replace('<!--ATUAL-->', sessao.trocar ? 'Senha provisória' : 'Senha atual').replace('<!--CSRF-->', esc(sessao.csrf)).replace('<!--LOGIN-->', esc(sessao.login))
    .replace('<!--VOLTAR-->', sessao.trocar ? '' : '<p class="peq"><a href="/#/config/conta">Voltar ao painel</a></p>')
    .replace('<!--AVISO-->', aviso ? `<p class="aviso-entrar" role="alert">${esc(aviso)}</p>` : ''), TIPOS['.html']);
  /** Segundo passo do login (duas etapas ligadas): o `pendente` vale 5 minutos, só deste endereço, uma vez. */
  const codigoPagina = (res, status, pendente, aviso = '') => responder(res, status, paginaCodigo.replace('<!--PENDENTE-->', esc(pendente))
    .replace('<!--AVISO-->', aviso ? `<p class="aviso-entrar" role="alert">${esc(aviso)}</p>` : ''), TIPOS['.html']);
  const entrarPagina = (res, status, aviso = '') => responder(res, status, paginaEntrar.replace('<!--AVISO-->', aviso ? `<p class="aviso-entrar" role="alert">${esc(aviso)}</p>` : ''), TIPOS['.html']);

  /** Pedido vindo do próprio painel (form e fetch): barra CSRF de outro site. Origin quando há; senão Sec-Fetch-Site. */
  function mesmaOrigem(req) {
    const origem = req.headers.origin;
    if (origem && origem !== 'null') { try { return new URL(origem).host === req.headers.host; } catch { return false; } }
    return req.headers['sec-fetch-site'] === 'same-origin';
  }
  function lerCorpo(req, limite = LIMITE_CORPO) {
    return new Promise((ok, falha) => {
      let n = 0; const partes = [];
      req.on('data', (c) => { n += c.length; if (n > limite) { falha(Object.assign(new Error('corpo grande'), { status: 413 })); req.destroy(); } else partes.push(c); });
      req.on('end', () => ok(Buffer.concat(partes).toString('utf8')));
      req.on('error', falha);
    });
  }
  const lerBytes = (req, limite) => new Promise((ok, falha) => {
    let n = 0; const partes = [];
    req.on('data', (c) => { n += c.length; if (n > limite) { falha(Object.assign(new Error('corpo grande'), { status: 413, code: 'tamanho' })); req.destroy(); } else partes.push(c); });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', falha);
  });

  async function rotear(req, res, url, sessao) {
    const caminho = url.pathname;
    if (req.method === 'GET' && caminho === '/entrar') return sessao ? responder(res, 303, '', 'text/plain', { Location: '/' }) : entrarPagina(res, 200);
    if (req.method === 'POST' && caminho === '/entrar') {
      if (!mesmaOrigem(req)) return entrarPagina(res, 403, 'Pedido recusado: abra o painel pelo endereço dele e tente de novo.');
      const f = new URLSearchParams(await lerCorpo(req));
      const r = await acesso.entrar(String(f.get('usuario') || '').trim(), String(f.get('senha') || ''), req.socket.remoteAddress || '', String(req.headers['user-agent'] || '').slice(0, 300));
      if (r.erro === 'bloqueado') return entrarPagina(res, 429, 'Muitas tentativas erradas. Espere 15 minutos.');
      if (r.erro) return entrarPagina(res, 401, 'Usuário ou senha não conferem.');
      if (r.pendente) return codigoPagina(res, 200, r.pendente);
      return responder(res, 303, '', 'text/plain', { Location: '/', 'Set-Cookie': cookieSessao(r.sessao.token, 12 * 3600) });
    }
    if (req.method === 'POST' && caminho === '/entrar/codigo') {
      if (!mesmaOrigem(req)) return entrarPagina(res, 403, 'Pedido recusado: abra o painel pelo endereço dele e tente de novo.');
      const f = new URLSearchParams(await lerCorpo(req));
      const pendente = String(f.get('pendente') || '');
      const r = acesso.codigo(pendente, String(f.get('codigo') || ''), req.socket.remoteAddress || '');
      if (r.erro === 'bloqueado') return entrarPagina(res, 429, 'Muitas tentativas erradas. Espere 15 minutos.');
      if (r.erro === 'expirou') return entrarPagina(res, 401, 'O tempo para o código acabou. Entre de novo.');
      if (r.erro) return codigoPagina(res, 401, pendente, 'O código não confere. Confira a hora do celular e digite o código atual.');
      // Entrou com um código de recuperação: vai para Minha conta, que mostra quantos sobram (e como gerar novos).
      const destino = r.recuperacao ? '/#/config/conta' : '/';
      return responder(res, 303, '', 'text/plain', { Location: destino, 'Set-Cookie': cookieSessao(r.sessao.token, 12 * 3600) });
    }
    if (req.method === 'GET' && caminho === '/favicon.ico') return responder(res, 204, '', 'text/plain');
    if (req.method === 'GET' && ESTATICOS.includes(caminho)) {
      return responder(res, 200, readFileSync(join(PUBLICO, caminho.slice(1))), TIPOS[caminho.slice(caminho.lastIndexOf('.'))], { 'Cache-Control': 'no-cache' });
    }
    // Daqui para baixo, só com sessão.
    if (!sessao) return caminho.startsWith('/api/') ? erro(res, 401, 'sem_sessao', 'Entre de novo.') : responder(res, 303, '', 'text/plain', { Location: '/entrar' });
    if (req.method === 'POST' && caminho === '/sair') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado.');
      acesso.sair(sessao.token);
      presenca.sair(sessao.login);
      return responder(res, 204, '', 'text/plain', { 'Set-Cookie': cookieSessao('', 0) });
    }
    if (caminho === '/trocar-senha' && req.method === 'GET') return senhaPagina(res, 200, sessao);
    if (caminho === '/trocar-senha' && req.method === 'POST') {
      if (!mesmaOrigem(req)) return senhaPagina(res, 403, sessao, 'Pedido recusado: abra o painel pelo endereço dele.');
      const f = new URLSearchParams(await lerCorpo(req));
      if (f.get('csrf') !== sessao.csrf) return senhaPagina(res, 403, sessao, 'Pedido recusado. Recarregue a página.');
      const nova = String(f.get('nova') || '');
      if (nova.length < 10 || nova.length > 200) return senhaPagina(res, 400, sessao, 'A nova senha precisa de 10 caracteres ou mais.');
      if (nova !== String(f.get('repetir') || '')) return senhaPagina(res, 400, sessao, 'As duas novas senhas não conferem.');
      try { await trocarSenha(escritorio, sessao.login, String(f.get('atual') || ''), nova); } catch (e) {
        sessao.errosSenha = (sessao.errosSenha || 0) + 1;
        if (sessao.errosSenha >= 5) { acesso.sair(sessao.token); return responder(res, 303, '', 'text/plain', { Location: '/entrar', 'Set-Cookie': cookieSessao('', 0) }); }
        return senhaPagina(res, 400, sessao, e.code ? e.message : 'Não consegui gravar a senha.');
      }
      acesso.liberar(sessao.token);
      acesso.encerrarDe(sessao.login, sessao.token);
      return responder(res, 303, '', 'text/plain', { Location: '/#/config/conta' });
    }
    // Primeiro acesso: antes de criar a própria senha, só a página da senha e sair.
    if (sessao.trocar) return caminho.startsWith('/api/') ? erro(res, 403, 'trocar_senha', 'Crie a sua senha antes de usar o painel.') : responder(res, 303, '', 'text/plain', { Location: '/trocar-senha' });
    // Modelos editáveis (decisão do dono, 03/12/2026): o texto do modelo (até 256 KB) vai pela entrada padrão do
    // `adv peca modelo salvar`. Só a advogada; CSRF e origem como nas ações.
    if (req.method === 'POST' && caminho === '/api/modelo/salvar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada edita os modelos.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req, LIMITE_CORPO_MODELO) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', e.status === 413 ? 'O modelo passa de 256 KB.' : 'Pedido inválido.'); }
      const id = String(corpo.modelo || '');
      if (!/^[a-z]+\/[a-z0-9-]+$/.test(id) || typeof corpo.texto !== 'string') return erro(res, 400, 'campo', 'Modelo ou texto inválido.');
      try {
        const r = await emFila(() => leitor.escrever(['peca', 'modelo', 'salvar', '--modelo', id, '--por', sessao.nome, '--escritorio', escritorio], { entrada: corpo.texto }));
        return responder(res, 200, { ok: true, mensagem: r.mudou ? 'Modelo salvo. As peças novas já saem com este texto; as já geradas não mudam.' : 'Nada mudou.', resultado: { modelo: id, mudou: r.mudou, origem: r.origem || null, desconhecidos: r.desconhecidos || [] } });
      } catch (e) { return erro(res, e.status && e.status < 500 ? e.status : 400, e.code || 'modelo', e.message); }
    }
    if (req.method === 'POST' && caminho === '/api/proposta-padrao/salvar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada escreve as propostas padrão.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      const rot = String(corpo.roteiro || '');
      if (!/^[a-z_]+$/.test(rot) || (typeof corpo.texto !== 'string' && corpo.modelo !== true)) return erro(res, 400, 'campo', 'Roteiro ou texto inválido.');
      try {
        const args = ['whatsapp', 'proposta-padrao', '--roteiro', rot, '--por', sessao.nome, '--escritorio', escritorio];
        const r = await emFila(() => (corpo.modelo === true ? leitor.escrever([...args, '--modelo']) : leitor.escrever([...args, '--texto', '-'], { entrada: corpo.texto })));
        return responder(res, 200, { ok: true, mensagem: r.mudou ? (r.aprovacao_anterior_perdida ? 'Texto salvo. A aprovação anterior deixou de valer: confira e aprove de novo.' : 'Texto salvo como rascunho. Confira e aprove.') : 'Nada mudou.', resultado: { roteiro: rot, mudou: Boolean(r.mudou), sha256: String(r.sha256 || '') } });
      } catch (e) { return erro(res, e.status && e.status < 500 ? e.status : 400, e.code || 'proposta', e.message); }
    }
    if (req.method === 'POST' && caminho === '/api/acao') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      const chave = String(req.headers['idempotency-key'] || '');
      if (!CHAVE_IDEMPOTENCIA.test(chave)) return erro(res, 400, 'idempotencia', chave ? 'Idempotency-Key em formato inválido (8 a 80 letras, números, - ou _).' : 'Falta a Idempotency-Key.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req, LIMITE_CORPO_ACAO) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', e.status === 413 ? 'Pedido grande demais.' : 'Pedido inválido.'); }
      res.acao = acoes.nomes.includes(corpo.acao) ? corpo.acao : '?';
      for (const [k, v] of feitas) if (Date.now() - v.em > VALIDADE_IDEMPOTENCIA_MS) feitas.delete(k);
      const k = `${sessao.login}|${chave}`;
      if (!feitas.has(k)) {
        // `encerrarOutras`: as ações da própria conta derrubam as outras sessões sem receber o token desta.
        const quem = { nome: sessao.nome, papel: sessao.papel, login: sessao.login, local: pedidoLocal(req, { https }), encerrarOutras: () => acesso.encerrarDe(sessao.login, sessao.token), aparelho: sessao.token.slice(0, 8) };
        const pedido = emFila(() => acoes.executar(corpo.acao, corpo, quem))
          .then((r) => ({ status: 200, corpo: { ok: true, ...r } }))
          .catch((e) => ({ status: e.status || 500, corpo: { code: e.code || 'erro', message: e.status && e.status < 500 ? e.message : 'Não consegui gravar. Nada foi alterado pelo painel; confira no adv.', details: {} } }));
        feitas.set(k, { em: Date.now(), pedido });
      }
      const r = await feitas.get(k).pedido;
      return responder(res, r.status, r.corpo);
    }
    // Mídia de um anúncio (Marketing): o corpo é o arquivo. Vai para um temporário do painel e entra pelo
    // `adv marketing midia` (que confere o tipo pelo conteúdo, o tamanho e a versão); o temporário sai em seguida.
    if (req.method === 'POST' && caminho === '/api/marketing/midia') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      const id = url.searchParams.get('campanha') || '';
      const anuncio = url.searchParams.get('anuncio') || '';
      const versao = Number(url.searchParams.get('versao'));
      if (!ID_CAMPANHA.test(id) || !/^ADS\.\d{3}\.(IMG|VID)\.[A-Z]+$/.test(anuncio) || !Number.isInteger(versao)) return erro(res, 400, 'campo', 'Pedido inválido.');
      const tipo = String(req.headers['content-type'] || '').split(';')[0].trim();
      if (!TIPOS_DE_ENVIO.includes(tipo)) return erro(res, 415, 'tipo', 'Use imagem JPG ou PNG, ou vídeo MP4 ou MOV.');
      if (Number(req.headers['content-length'] || 0) > LIMITE_MIDIA) return erro(res, 413, 'tamanho', 'Arquivo grande demais: imagem até 10 MB, vídeo até 20 MB.');
      res.acao = 'marketing_midia';
      const pasta = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pasta, { recursive: true });
      const tmp = join(pasta, `${randomUUID()}.envio`);
      try {
        await new Promise((ok, falha) => {
          let n = 0;
          const f = createWriteStream(tmp, { mode: 0o600 });
          req.on('data', (c) => { n += c.length; if (n > LIMITE_MIDIA) { req.destroy(); f.destroy(); falha(Object.assign(new Error('Arquivo grande demais: imagem até 10 MB, vídeo até 20 MB.'), { status: 413, code: 'tamanho' })); } });
          req.pipe(f);
          f.on('finish', ok);
          f.on('error', falha);
          req.on('error', falha);
        });
        const r = await emFila(() => leitor.escrever(['marketing', 'midia', id, '--versao', String(versao), '--anuncio', anuncio, '--arquivo', tmp, '--por', sessao.nome, '--escritorio', leitor.escritorio]));
        return responder(res, 200, { ok: true, mensagem: 'Mídia gravada no anúncio.', resultado: r });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui gravar a mídia.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Papel timbrado (pedido do dono, 06/12/2026): o corpo é a imagem; vai a um temporário e entra pelo
    // `adv peca timbrado --definir` (que confere o tipo pelo conteúdo e o tamanho). Só a advogada, com CSRF.
    if (req.method === 'POST' && caminho === '/api/timbrado') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada troca o papel timbrado.');
      const tipo = String(req.headers['content-type'] || '').split(';')[0].trim();
      if (!['image/png', 'image/jpeg'].includes(tipo)) return erro(res, 415, 'tipo', 'Use uma imagem PNG ou JPG da página timbrada (PDF: exporte a página como imagem).');
      if (Number(req.headers['content-length'] || 0) > LIMITE_TIMBRADO) return erro(res, 413, 'tamanho', 'Imagem grande demais: até 5 MB.');
      let bytes;
      try { bytes = await lerBytes(req, LIMITE_TIMBRADO); } catch (e) { return erro(res, e.status || 400, e.code || 'corpo', e.status === 413 ? 'Imagem grande demais: até 5 MB.' : 'Pedido inválido.'); }
      res.acao = 'timbrado_definir';
      const pastaEnvio = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pastaEnvio, { recursive: true, mode: 0o700 });
      const tmp = join(pastaEnvio, `${randomUUID()}.envio`);
      try {
        writeFileSync(tmp, bytes, { mode: 0o600 });
        const nome = String(url.searchParams.get('nome') || '').replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 120);
        const r = await emFila(() => leitor.escrever(['peca', 'timbrado', '--definir', tmp, '--nome', nome || 'timbrado', '--por', sessao.nome, '--escritorio', leitor.escritorio]));
        return responder(res, 200, { ok: true, mensagem: r.aviso ? `Papel timbrado gravado. ${r.aviso}` : 'Papel timbrado gravado.', resultado: r });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui gravar o papel timbrado.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Receber documento no caso (00-recebidos/) direto pela interface web (com CSRF e conferência de tipo real).
    if (req.method === 'POST' && caminho === '/api/caso/documento') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      const id = url.searchParams.get('caso') || '';
      const nomeReq = String(url.searchParams.get('nome') || 'documento.pdf').slice(0, 120);
      if (Number(req.headers['content-length'] || 0) > LIMITE_DOC_CASO) return erro(res, 413, 'tamanho', 'Documento grande demais (máximo 15 MB).');
      let bytes;
      try { bytes = await lerBytes(req, LIMITE_DOC_CASO); } catch (e) { return erro(res, e.status || 400, e.code || 'corpo', e.status === 413 ? 'Documento grande demais (máximo 15 MB).' : 'Pedido inválido.'); }
      const prob = conferenciaDocUpload(nomeReq, bytes);
      if (prob) return erro(res, 415, 'tipo', prob);
      res.acao = 'caso_documento';
      const pastaEnvio = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pastaEnvio, { recursive: true, mode: 0o700 });
      const tmp = join(pastaEnvio, `${randomUUID()}${extname(nomeReq).toLowerCase()}`);
      try {
        const pasta = await leitor.pastaDoCaso(id);
        writeFileSync(tmp, bytes, { mode: 0o600 });
        const r = await emFila(() => leitor.escrever(['documentos', 'receber', '--caso', pasta, '--arquivo', tmp, '--nome', nomeReq, '--por', sessao.nome]));
        return responder(res, 200, { ok: true, mensagem: r.duplicado_de ? `Documento enviado (igual a ${r.duplicado_de}).` : `Documento guardado em documentos/${r.arquivo}.`, resultado: { caso: id, ...r } });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui guardar o documento.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Lia: anexo (o corpo é o arquivo; o tipo é conferido pelo conteúdo) e ditado (WAV transcrito neste computador pelo
    // `adv ditar`, whisper.cpp; o áudio vai a um temporário e é apagado logo depois). Só a advogada, com CSRF.
    if (req.method === 'POST' && (caminho === '/api/lia/anexo' || caminho === '/api/lia/ditado')) {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', caminho.endsWith('anexo') ? 'Só a advogada anexa arquivos à Lia (a leitura gasta).' : 'Só a advogada dita para a Lia.');
      const anexo = caminho === '/api/lia/anexo';
      const limite = anexo ? LIMITE_ENVIO_ANEXO : LIMITE_DITADO;
      const grande = anexo ? 'Arquivo grande demais: PDF até 10 MB, imagem até 3 MB, texto até 200 KB.' : 'Ditado longo demais: até 2 minutos.';
      if (!anexo && String(req.headers['content-type'] || '').split(';')[0].trim() !== 'audio/wav') return erro(res, 415, 'tipo', 'O ditado vai em WAV.');
      if (Number(req.headers['content-length'] || 0) > limite) return erro(res, 413, 'tamanho', grande);
      let bytes;
      try { bytes = await lerBytes(req, limite); } catch (e) { return erro(res, e.status || 400, e.code || 'corpo', e.status === 413 ? grande : 'Pedido inválido.'); }
      if (anexo) {
        res.acao = 'lia_anexo';
        try { return responder(res, 200, { ok: true, anexo: executor.anexar({ nome: url.searchParams.get('nome') || 'anexo', bytes }, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) }); }
        catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui guardar o anexo.'); }
      }
      res.acao = 'lia_ditado';
      if (bytes.subarray(0, 4).toString('latin1') !== 'RIFF' || bytes.subarray(8, 12).toString('latin1') !== 'WAVE') return erro(res, 415, 'tipo', 'O ditado vai em WAV.');
      const pasta = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pasta, { recursive: true, mode: 0o700 });
      const tmp = join(pasta, `${randomUUID()}.wav`);
      try {
        writeFileSync(tmp, bytes, { mode: 0o600 });
        const r = await leitor.escrever(['ditar', '--arquivo', tmp], { timeout: 180_000 });
        return responder(res, 200, { ok: true, texto: String(r.texto || '') });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui transcrever o ditado.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Executor da equipe (claude -p): pôr um pedido da fila para rodar e cancelar. Mesmo cuidado das ações (origem e CSRF).
    // Conversa com um especialista (mesmo executor, mesma fila e mesmo cuidado).
    if (req.method === 'POST' && caminho === '/api/especialista/perguntar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      try {
        return responder(res, 200, { ok: true, ...executor.perguntar(corpo, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui mandar a pergunta.'); }
    }
    // Lia, a assistente do painel (mesmo executor, fila e cuidado). Perguntar só a advogada (gasta); avaliar, responder
    // proposta e apagar só na conversa da própria pessoa. Confirmar uma proposta é feito AQUI (auditoria, 07/12/2026): o
    // servidor reserva a proposta (no prazo, uma vez só), monta a ação da resposta guardada da Lia e roda a ação comum da
    // lista fechada (mesmas travas de /api/acao), por quem está logado. Descartar continua em /api/lia/proposta.
    if (req.method === 'POST' && caminho === '/api/lia/proposta/confirmar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      const quemLia = { nome: sessao.nome, papel: sessao.papel, login: sessao.login };
      let reserva;
      try { reserva = executor.reservarProposta(corpo, quemLia); } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'A Lia não conseguiu fazer isso agora.'); }
      res.acao = reserva.acao.acao;
      const quemAcao = { ...quemLia, local: pedidoLocal(req, { https }), encerrarOutras: () => acesso.encerrarDe(sessao.login, sessao.token), aparelho: sessao.token.slice(0, 8) };
      try {
        const r = await emFila(() => acoes.executar(reserva.acao.acao, reserva.acao, quemAcao));
        return responder(res, 200, { ok: true, mensagem: r.mensagem, conversa: executor.concluirProposta(corpo, quemLia, reserva.chave, true) });
      } catch (e) {
        executor.concluirProposta(corpo, quemLia, reserva.chave, false);
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui gravar. Nada foi alterado pelo painel; confira no adv.');
      }
    }
    const ROTAS_LIA = { '/api/lia/perguntar': (c, q) => executor.perguntar({ ...c, lia: true }, q), '/api/lia/avaliar': (c, q) => ({ conversa: executor.avaliarLia(c, q) }),
      '/api/lia/proposta': (c, q) => { if (String(c.situacao || '') !== 'descartada') throw Object.assign(new Error('Para confirmar, use o botão Confirmar da proposta.'), { status: 400, code: 'situacao' }); return { conversa: executor.marcarProposta(c, q) }; },
      '/api/lia/apagar': (c, q) => executor.apagarLia(c, q) };
    if (req.method === 'POST' && Object.hasOwn(ROTAS_LIA, caminho)) {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      try {
        return responder(res, 200, { ok: true, ...ROTAS_LIA[caminho](corpo, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'A Lia não conseguiu fazer isso agora.'); }
    }
    // Equipe do EMA numa campanha (mesmo executor, fila e cuidado; só a advogada).
    if (req.method === 'POST' && caminho === '/api/marketing/equipe') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      try {
        return responder(res, 200, { ok: true, execucao: await executor.marketing(corpo, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui chamar a equipe.'); }
    }
    if (req.method === 'POST' && (caminho === '/api/executar' || caminho === '/api/executar/cancelar')) {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      const quemPede = { nome: sessao.nome, papel: sessao.papel, login: sessao.login };
      try {
        const x = caminho === '/api/executar' ? await executor.rodar(corpo, quemPede) : executor.cancelar(String(corpo.id || ''), quemPede);
        return responder(res, 200, { ok: true, execucao: x });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui pôr o pedido para rodar.'); }
    }
    if (req.method !== 'GET') return erro(res, 405, 'metodo', 'Método não aceito.');
    if (caminho === '/') return responder(res, 200, paginaApp(), TIPOS['.html']);
    const quem = { nome: sessao.nome, papel: sessao.papel, login: sessao.login, local: pedidoLocal(req, { https }) };
    if (caminho === '/api/painel') {
      const d = await leitor.painel({ fresco: url.searchParams.get('fresco') === '1' });
      return responder(res, 200, { dados: modeloDoPainel(d, { usuario: quem, usuarios: lerUsuarios(escritorio).map((u) => ({ ...u, aparelhos: acesso.sessoesDe(u.login).length })), mascarar: url.searchParams.get('mascara') !== '0' }), nomes: NOMES, sessao: { ...quem, csrf: sessao.csrf }, somente_leitura: false, versao: VERSAO, versao_arquivos: versaoNoDisco(), executor: executor.estado() });
    }
    if (caminho === '/api/equipe') return responder(res, 200, (EQUIPE ||= lerEquipe(RAIZ_PLUGIN, { versao: VERSAO })));
    // Online agora: a tela pergunta a cada 30 s com o status escolhido no menu da conta (só nome, papel e status).
    if (caminho === '/api/online') {
      presenca.ver(sessao, url.searchParams.get('status'));
      return responder(res, 200, { online: presenca.online(sessao) });
    }
    if (caminho === '/api/equipe/referencia') {
      const texto = lerReferencia(RAIZ_PLUGIN, url.searchParams.get('arquivo'));
      return texto == null ? erro(res, 404, 'referencia', 'Referência não encontrada.') : responder(res, 200, { texto });
    }
    if (caminho === '/api/execucoes/todas') return responder(res, 200, { executor: executor.estado(), execucoes: executor.historico(quem) });
    if (caminho === '/api/lia/avaliacoes') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê as avaliações da Lia.');
      return responder(res, 200, { avaliacoes: executor.avaliacoesDaLia() });
    }
    if (caminho === '/api/execucoes') return responder(res, 200, { executor: executor.estado(), execucoes: executor.lista(url.searchParams.get('caso') || '') });
    if (caminho === '/api/execucao') return responder(res, 200, executor.execucao(url.searchParams.get('id') || '', url.searchParams.get('desde') || 0));
    if (caminho === '/api/especialista/conversas') return responder(res, 200, { conversas: executor.conversas(url.searchParams.get('caso') || '') });
    if (caminho === '/api/especialista/conversa') return responder(res, 200, executor.conversa(url.searchParams.get('id') || ''));
    if (caminho === '/api/lia/conversas') return responder(res, 200, { executor: executor.estado(), conversas: executor.conversasDaLia(quem, url.searchParams.get('busca') || '') });
    if (caminho === '/api/lia/conversa') return responder(res, 200, executor.conversaDaLia(url.searchParams.get('id') || '', quem));
    if (caminho === '/api/lia/ditado') {
      if (sessao.papel !== 'advogada') return responder(res, 200, { pronto: false, motivo: 'Só a advogada dita para a Lia.' });
      try { return responder(res, 200, await leitor.ditado()); } catch (e) { return responder(res, 200, { pronto: false, motivo: e.message }); }
    }
    if (caminho === '/api/marketing') {
      const [l, o] = await Promise.all([leitor.campanhas(), leitor.opcoesMarketing()]);
      return responder(res, 200, { campanhas: l.campanhas || [], opcoes: o });
    }
    if (caminho === '/api/marketing/campanha') return responder(res, 200, await leitor.campanha(url.searchParams.get('id') || ''));
    if (caminho === '/api/marketing/geracao') return responder(res, 200, await leitor.estimativaGeracao(url.searchParams.get('campanha') || '', url.searchParams.get('anuncio') || ''));
    if (caminho === '/api/marketing/equipe') {
      const id = url.searchParams.get('campanha') || '';
      const entregas = await leitor.entregasEquipe(id);
      return responder(res, 200, { executor: executor.estado(), execucoes: executor.listaMarketing(id), entregas });
    }
    if (caminho === '/api/timbrado') return responder(res, 200, await leitor.timbrado());
    if (caminho === '/api/timbrado/imagem') {
      const m = await leitor.imagemTimbrado();
      res.writeHead(200, { ...CABECALHOS, 'Content-Type': m.mime, 'Content-Length': m.bytes, 'Cache-Control': 'private, no-cache', 'Content-Disposition': 'inline' });
      return new Promise((ok) => { const f = createReadStream(m.caminho); f.on('error', () => { res.destroy(); ok(); }); f.on('end', ok); f.pipe(res); });
    }
    if (caminho === '/api/marketing/midia') {
      const m = await leitor.midia(url.searchParams.get('campanha') || '', url.searchParams.get('arquivo') || '');
      res.writeHead(200, { ...CABECALHOS, 'Content-Type': m.mime, 'Content-Length': m.bytes, 'Cache-Control': 'private, no-cache', 'Content-Disposition': 'inline' });
      return new Promise((ok) => { const f = createReadStream(m.caminho); f.on('error', () => { res.destroy(); ok(); }); f.on('end', ok); f.pipe(res); });
    }
    if (caminho === '/api/conversa') {
      const id = url.searchParams.get('contato') || '';
      const registro = await leitor.conversa(id);
      const d = await leitor.painel();
      return responder(res, 200, { contato: id, mensagens: modeloDaConversa(registro, { fila: d.fila || [], contato: id, hoje: d.dia?.data, mascarar: url.searchParams.get('mascara') !== '0' }) });
    }
    if (caminho === '/api/chaves') {
      const r = await leitor.chaves();
      // Guias de configuração (06/12/2026): texto e links públicos do módulo guias-de-apis, nunca um valor de chave.
      return responder(res, 200, { existe: Boolean(r.existe), local: quem.local, provedor_whatsapp: r.provedor_whatsapp === 'evolution' ? 'evolution' : 'meta', canais_do_escritorio: (r.canais_whatsapp || []).map((c) => ({ id: c.id, provedor: c.provedor, funcao: c.funcao, nome: c.nome, numero: c.numero, implicito: c.implicito })), canais_whatsapp: CANAIS_WHATSAPP, links_conferidos_em: LINKS_CONFERIDOS_EM,
        apis: (r.apis || []).map((a) => ({ secao: a.secao, api: a.api, situacao: a.situacao, guia: GUIAS_APIS[a.api] || null, variaveis: (a.variaveis || []).map((v) => ({ nome: v.nome, preenchida: Boolean(v.preenchida), origem: ['ambiente', 'arquivo'].includes(v.origem) ? v.origem : '' })) })) });
    }
    // Roteiros do atendimento (lote 5): só a advogada (traz as conversas marcadas fora do perfil).
    if (caminho === '/api/roteiros') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê os roteiros.');
      return responder(res, 200, await leitor.roteiros());
    }
    // Propostas padrão do atendimento (roteiros, lote 2): só a advogada vê o texto e aprova.
    if (caminho === '/api/propostas-padrao') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê as propostas padrão.');
      const l = await leitor.propostasPadrao();
      return responder(res, 200, { propostas: (Array.isArray(l) ? l : []).map((x) => ({ roteiro: String(x.roteiro), nome: String(x.nome), estado: String(x.estado), texto: String(x.texto || ''), sha256: String(x.sha256 || ''),
        atualizado_por: String(x.atualizado_por || ''), atualizado_em: String(x.atualizado_em || ''), aprovada: x.aprovada ? { por: String(x.aprovada.por), em: String(x.aprovada.em) } : null, mudou_depois: Boolean(x.mudou_depois), tem_modelo: Boolean(x.tem_modelo) })) });
    }
    if (caminho === '/api/documentos/todos') {
      const l = await leitor.documentosTodos();
      return responder(res, 200, { documentos: (Array.isArray(l) ? l : []).map((d) => ({ caso: String(d.caso), apelido: String(d.apelido || d.caso), arquivo: String(d.arquivo), tipo: String(d.tipo || ''), nome: String(d.nome || ''), data: String(d.data || ''), titular: String(d.titular || ''),
        legivel: d.legivel !== false, duplicado: Boolean(d.duplicado), vencido: Boolean(d.vencido), origem: String(d.origem || ''), em: String(d.em || ''), organizado: Boolean(d.organizado) })) });
    }
    if (caminho === '/api/modelo') {
      const r = await leitor.modelo(url.searchParams.get('nome') || '');
      let texto = String(r.texto || '');
      // Prévia do contrato (auditoria de 05/12/2026): com ?contratado=1, as [lacuna] que o pacote preenche com os dados de
      // quem contrata (e, com ?caso=, os do cliente) já vêm preenchidas, como sairão. Só a advogada: CPF e endereço.
      let preenchido = false;
      if (url.searchParams.get('contratado') === '1' && sessao.papel === 'advogada') {
        const contratado = await leitor.contratadoDoContrato().catch(() => ({}));
        const id = url.searchParams.get('caso');
        const cliente = id ? (await leitor.caso(id).catch(() => null))?.caso?.cliente || {} : {};
        texto = resolverLacunas(texto, { cliente, contratado }); preenchido = true;
      }
      return responder(res, 200, { modelo: r.modelo, texto, campos: (r.campos || []).map(String), origem: r.origem || 'plugin', preenchido });
    }
    if (caminho === '/api/exigencias') {
      const r = await leitor.exigencias(url.searchParams.get('caso') || '', url.searchParams.get('para') || '');
      return responder(res, 200, { de: r.de, para: r.para, faltam: r.faltam || [], puladas: r.puladas || [], bloqueio: r.bloqueio || null, portao: r.portao || null });
    }
    // Lote B: endereço e e-mail do escritório e os dados de quem contrata (CPF, endereço…), só para a advogada, só nesta
    // rota (o /api/painel, relido a cada 30 s, continua sem dado pessoal).
    if (caminho === '/api/escritorio/dados') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê os dados do escritório.');
      const cfg = (await leitor.dadosDoEscritorio()).config || {};
      const k = cfg.contratado || {};
      return responder(res, 200, { escritorio: { endereco: cfg.escritorio?.endereco || '', email: cfg.escritorio?.email || '' },
        contratado: Object.fromEntries(['nome', 'oab', 'cpf', 'cnpj', 'endereco', 'email', 'foro', 'guarda_dados', 'despesas', 'validade_procuracao', 'encarregado'].map((x) => [x, String(k[x] || '')])) });
    }
    // Segurança da própria conta: duas etapas (só a situação, nunca o segredo) e os aparelhos conectados.
    if (caminho === '/api/conta/seguranca') {
      const u = lerUsuarios(escritorio).find((x) => x.login === sessao.login);
      return responder(res, 200, { duas_etapas: situacaoDuasEtapas(u), aparelhos: acesso.sessoesDe(sessao.login, sessao.token) });
    }
    if (caminho === '/api/lixeira') {
      const r = await leitor.lixeira();
      return responder(res, 200, { itens: (r.itens || []).map((x) => ({ id: x.id, tipo: x.tipo, caso: x.caso, apelido: x.apelido || x.caso, lista: x.lista || '', rel: x.rel || '', por: x.por || '', em: x.em, motivo: x.motivo || '',
        resumo: x.tipo === 'item' ? resumoDoItem(x.lista, x.item || {}) : '' })),
        historico: (r.historico || []).map((h) => ({ em: h.em, por: h.por || '', acao: h.acao, alvo: h.alvo || '', motivo: h.motivo || '' })), pode_apagar: sessao.papel === 'advogada' });
    }
    if (caminho === '/api/caso') {
      const id = url.searchParams.get('id') || '';
      const [status, conferir, aOrganizar, arquivos] = await Promise.all([leitor.caso(id), leitor.documentos(id).catch(() => null), leitor.aOrganizar(id).catch(() => []), leitor.arquivos(id).catch(() => null)]);
      return responder(res, 200, modeloDoCaso(status, conferir, aOrganizar, arquivos, { papel: sessao.papel }));
    }
    // Leitura de um arquivo de trabalho do caso (aba Arquivos): só pelo adv caso ler, só a lista fechada.
    if (caminho === '/api/caso/arquivo') {
      const r = await leitor.lerArquivo(url.searchParams.get('caso') || '', url.searchParams.get('arquivo') || '');
      return responder(res, 200, modeloDoArquivo(r));
    }
    const enviarArquivoDoCaso = (pasta, baseRel, rel, { baixar = false } = {}) => {
      if (!rel.startsWith(`${baseRel}/`) || rel.includes('..') || rel.includes('\\') || rel.includes('\0')) {
        return erro(res, 400, 'arquivo', `Documento fora de ${baseRel}/ do caso.`);
      }
      let baseDocs;
      let alvoReal;
      try {
        baseDocs = realpathSync(join(pasta, baseRel));
        alvoReal = realpathSync(join(pasta, rel));
      } catch {
        return erro(res, 404, 'nao_encontrado', 'Documento não encontrado no caso.');
      }
      if (!alvoReal.startsWith(`${baseDocs}${sep}`) || !statSync(alvoReal).isFile()) {
        return erro(res, 403, 'arquivo', `Caminho fora da pasta ${baseRel}/ do caso.`);
      }
      const ext = extname(alvoReal).toLowerCase();
      const mimeSeguro = Object.hasOwn(DOCS_MIME, ext) ? DOCS_MIME[ext] : null;
      const anexo = baixar || !mimeSeguro;
      const nomeHeader = basename(alvoReal).replace(/["\r\n]/g, '_');
      const st = statSync(alvoReal);
      const pdfNoVisor = !anexo && mimeSeguro === 'application/pdf';
      res.writeHead(200, {
        ...CABECALHOS,
        ...(pdfNoVisor ? { 'Content-Security-Policy': CSP_PDF_NO_VISOR, 'X-Frame-Options': 'SAMEORIGIN' } : {}),
        'Content-Type': mimeSeguro || 'application/octet-stream',
        'Content-Length': st.size,
        'Cache-Control': 'private, no-store',
        'Content-Disposition': `${anexo ? 'attachment' : 'inline'}; filename="${nomeHeader}"`,
      });
      return new Promise((ok) => { const f = createReadStream(alvoReal); f.on('error', () => { res.destroy(); ok(); }); f.on('end', ok); f.pipe(res); });
    };
    // Abrir/baixar um documento da pasta documentos/ do caso (protegido contra travessia e symlink fora do caso).
    if (caminho === '/api/caso/documento') {
      const id = url.searchParams.get('caso') || '';
      const rel = String(url.searchParams.get('arquivo') || '');
      if (!rel.startsWith('documentos/') || rel.includes('..') || rel.includes('\\') || rel.includes('\0')) {
        return erro(res, 400, 'arquivo', 'Documento fora de documentos/ do caso.');
      }
      const pasta = await leitor.pastaDoCaso(id);
      return enviarArquivoDoCaso(pasta, 'documentos', rel, { baixar: url.searchParams.get('baixar') === '1' });
    }
    // Download direto do PDF assinado do contrato na linha da lista de Contratos (sem expor caminho no /api/painel).
    if (caminho === '/api/caso/contrato/pdf') {
      const id = url.searchParams.get('caso') || '';
      const pasta = await leitor.pastaDoCaso(id);
      let ass = [];
      try {
        const casoJson = JSON.parse(readFileSync(join(pasta, 'caso.json'), 'utf8'));
        ass = Array.isArray(casoJson?.contrato?.assinatura) ? casoJson.contrato.assinatura : [];
      } catch {
        return erro(res, 404, 'nao_encontrado', 'Dados do contrato não encontrados.');
      }
      const escolhido = ass.find((a) => a?.arquivo_assinado && /contrato/i.test(String(a.documento || '')))
        || ass.find((a) => Boolean(a?.arquivo_assinado));
      const rel = String(escolhido?.arquivo_assinado || '').replace(/\\/g, '/');
      if (!rel || !rel.toLowerCase().endsWith('.pdf')) {
        return erro(res, 404, 'nao_encontrado', 'PDF assinado ainda não foi baixado para este caso.');
      }
      const baseRel = rel.startsWith('documentos/') ? 'documentos' : rel.startsWith('adv/contratos/') ? 'adv/contratos' : '';
      if (!baseRel) return erro(res, 403, 'arquivo', 'PDF do contrato fora das pastas permitidas.');
      return enviarArquivoDoCaso(pasta, baseRel, rel, { baixar: true });
    }
    return erro(res, 404, 'nao_encontrado', 'Não encontrado.');
  }

  return http.createServer(async (req, res) => {
    const inicio = Date.now();
    let url;
    try { url = new URL(req.url || '/', 'http://local'); } catch { url = new URL('http://local/'); }
    const sessao = acesso.sessao(cookies(req).adv_sessao);
    if (sessao && url.pathname.startsWith('/api/')) presenca.ver(sessao);
    try { await rotear(req, res, url, sessao); } catch (e) {
      if (!res.headersSent) erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui ler os dados do escritório.');
    } finally {
      // Log sem dado de cliente: método, caminho (sem a consulta), status, login e tempo.
      log(`${new Date().toISOString().slice(11, 19)} ${req.method} ${url.pathname}${res.acao ? ` ${res.acao}` : ''} ${res.statusCode} ${sessao?.login || '-'} ${Date.now() - inicio}ms`);
    }
  });
}

/**
 * Confere o painel com o adv no escritório (prova da fase 1): as mesmas contagens pelos dois caminhos. Só números, sem
 * nome de cliente, para poder colar a saída numa conversa ou num relatório.
 */
export async function conferirEscritorio(escritorio) {
  const leitor = criarLeitor(escritorio);
  const d = await leitor.painel({ fresco: true });
  const m = modeloDoPainel(d);
  const linhas = [];
  const comparar = (nome, adv, painel) => linhas.push({ nome, adv, painel, ok: adv === painel });
  comparar('casos', d.painel.total, m.casos.length);
  for (const e of Object.keys(NOMES.ETAPAS)) comparar(`  etapa ${e}`, (d.painel.porEtapa[e] || []).length, m.casos.filter((c) => c.etapa === e).length);
  comparar('prazos abertos (14 dias)', d.painel.prazos.filter((p) => !p.cumprido).length, m.prazos.length);
  comparar('prazos urgentes (adv dia)', new Set(d.dia.urgentes.map((p) => `${p.caso}|${p.descricao}`)).size, m.prazos.filter((p) => p.nivel === 'urgente' && p.faltam >= 0).length);
  comparar('compromissos (14 dias)', d.painel.agenda.length, m.agenda.length);
  comparar('contatos do WhatsApp', d.contatos.length, m.contatos.length);
  comparar('esperando uma pessoa', new Set(d.fila.filter((f) => !f.resolvido && f.motivo !== 'assumido').map((f) => f.contato)).size, m.contatos.filter((c) => c.estado === 'pessoa').length);
  comparar('aprovações pendentes', d.web.aprovacoes.length, m.aprovacoes.length);
  comparar('etapas na produção', (d.producao?.etapas || []).length, m.producao?.etapas.length ?? 0);
  return { ok: linhas.every((l) => l.ok), linhas };
}

/** Senha sem eco no terminal (ou a primeira linha da entrada, quando não é terminal). */
function pedirSenha(pergunta) {
  return new Promise((ok) => {
    if (!process.stdin.isTTY) { const rl = createInterface({ input: process.stdin }); rl.once('line', (l) => { rl.close(); ok(l); }); return; }
    process.stdout.write(pergunta);
    const rl = createInterface({ input: process.stdin, output: null, terminal: true });
    rl.question('', (s) => { rl.close(); process.stdout.write('\n'); ok(s); });
  });
}
/** Item da lixeira em uma linha: anotação pelo texto; prazo pela descrição e o fatal; compromisso pelo tipo e a data. */
const dataBR = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const resumoDoItem = (lista, i) => String(lista === 'anotacoes' ? i.texto || ''
  : lista === 'prazos' ? `${i.descricao || 'prazo'}${i.vencimento ? `, fatal ${dataBR(i.vencimento)}` : ''}`
    : `${NOMES.COMPROMISSOS?.[i.tipo] || i.tipo || 'compromisso'}${i.data ? ` em ${dataBR(i.data)}` : ''}${i.hora ? ` às ${i.hora}` : ''}`).slice(0, 160);
const opcao = (nome) => { const i = process.argv.indexOf(`--${nome}`); return i > 0 ? process.argv[i + 1] : undefined; };
async function pastaDoEscritorio() {
  if (opcao('escritorio')) return resolve(opcao('escritorio'));
  const { carregarConfig } = await import('../ferramentas/lib/fontes/apis.mjs');
  const e = carregarConfig().escritorio;
  if (!e) throw new Error('Escritório não definido: use --escritorio <pasta> ou adv config --escritorio <pasta>');
  return resolve(e);
}

async function principal() {
  const [cmd, sub, login] = process.argv.slice(2).filter((a, i, l) => !a.startsWith('--') && !(l[i - 1] || '').startsWith('--'));
  if (cmd === 'conferir') {
    const r = await conferirEscritorio(await pastaDoEscritorio());
    for (const l of r.linhas) console.log(`${l.ok ? 'ok ' : 'DIFERENTE'} ${l.nome.padEnd(30)} adv ${String(l.adv).padStart(4)}  painel ${String(l.painel).padStart(4)}`);
    console.log(r.ok ? 'Tudo bate.' : 'Há diferença: veja as linhas DIFERENTE.');
    process.exitCode = r.ok ? 0 : 1;
    return;
  }
  if (cmd === 'usuario') {
    const escritorio = await pastaDoEscritorio();
    if (sub === 'listar') { for (const u of lerUsuarios(escritorio)) console.log(`${u.login} · ${u.papel} · ${u.nome}`); return; }
    if (sub === 'remover') { removerUsuario(escritorio, login); console.log(`Usuário ${login} removido.`); return; }
    // Perdeu o celular e os códigos de recuperação (inclusive a advogada): desliga pelo terminal, no computador do escritório.
    if (sub === 'duas-etapas-desligar') { const r = desligarDuasEtapas(escritorio, login, { semCodigo: true }); console.log(r.desligada ? `Verificação em duas etapas de ${login} desligada. Ligue o servidor de novo para derrubar as sessões abertas.` : `${login} não tinha a verificação ligada.`); return; }
    if (sub === 'novo') {
      const papel = opcao('papel');
      if (!PAPEIS.includes(papel)) throw new Error(`Informe --papel ${PAPEIS.join('|')}`);
      const senha = await pedirSenha('Senha (10 caracteres ou mais): ');
      if (process.stdin.isTTY && (await pedirSenha('Repita a senha: ')) !== senha) throw new Error('As senhas não conferem');
      await gravarUsuario(escritorio, { login, nome: opcao('nome') || login, papel, senha });
      console.log(`Usuário ${login} (${papel}) gravado em ${escritorio}/.painel-web/usuarios.json`);
      return;
    }
    throw new Error('Use: usuario novo <login> --nome "…" --papel advogada|equipe | usuario remover <login> | usuario listar | usuario duas-etapas-desligar <login>');
  }
  let escritorio;
  let senhaDemo = '';
  if (process.argv.includes('--demo')) {
    const { montarDemonstracao, configDaDemonstracao } = await import('./demonstracao.mjs');
    escritorio = montarDemonstracao(join(mkdtempSync(join(os.tmpdir(), 'adv-painel-demo-')), 'escritorio'));
    process.env.ADV_CONFIG = configDaDemonstracao(escritorio);   // o adv que o leitor chama herda (ambienteMinimo mantém ADV_*)
    senhaDemo = randomBytes(9).toString('base64url');
    await gravarUsuario(escritorio, { login: 'advogada', nome: 'Advogada responsável (fictício)', papel: 'advogada', senha: senhaDemo });
  } else {
    escritorio = await pastaDoEscritorio();
    if (!existsSync(join(escritorio, 'casos'))) throw new Error(`${escritorio} não parece um escritório do ADV (falta casos/)`);
    if (!lerUsuarios(escritorio).length) throw new Error('Nenhum usuário ainda. Crie: node painel-web/servidor.mjs usuario novo <login> --nome "…" --papel advogada');
  }
  const rede = process.argv.includes('--rede');
  const porta = Number(opcao('porta') || PORTA_PADRAO);
  const https = process.argv.includes('--https');
  const leitor = criarLeitor(escritorio);
  let executor;
  if (process.argv.includes('--executor')) {
    // Pela rede sem HTTPS, a sessão (que manda gastar com IA) viajaria aberta: o executor só liga em localhost ou com HTTPS.
    if (rede && !https) throw new Error('--executor com --rede pede --https (tailscale serve ou Caddy na frente)');
    executor = criarExecutor({ escritorio, leitor, ligado: true, orcamento: Number(opcao('orcamento') || ORCAMENTO_PADRAO_USD), tempoMaximoMin: Number(opcao('tempo-maximo') || TEMPO_MAXIMO_MIN) });
  }
  // Automações (Lote C): com o executor ligado, o laço roda o passo; a advogada liga e desliga em Ajustes › Automações.
  if (executor && process.argv.includes('--automacoes')) {
    const { criarLacoDasAutomacoes } = await import('./servidor/automacoes.mjs');
    criarLacoDasAutomacoes({ leitor, executor, intervaloMs: Number(process.env.ADV_AUTOMACOES_INTERVALO_S || 60) * 1000, log: (l) => console.log(l) });
  }
  const servidor = criarServidor({ escritorio, https, leitor, ...(executor ? { executor } : {}) });
  servidor.listen(porta, rede ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`Painel web do ADV: http://127.0.0.1:${porta}`);
    if (senhaDemo) console.log(`Demonstração (dados fictícios): entre com advogada / ${senhaDemo}`);
    if (executor) console.log(`Executor da equipe ligado: claude -p, um pedido por vez, até US$ ${executor.orcamento} e ${executor.estado().tempo_maximo_min} min por pedido.`);
    if (rede) {
      for (const l of Object.values(os.networkInterfaces())) for (const i of l || []) if (i.family === 'IPv4' && !i.internal) console.log(`Na rede local: http://${i.address}:${porta}`);
      console.log('Atenção: sem HTTPS, a senha e os dados passam abertos na rede. Use tailscale serve ou Caddy e --https.');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(`painel web: ${e.message}`); process.exit(1); });
