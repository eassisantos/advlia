#!/usr/bin/env node
// Painel web do ADV (fases 1 e 2: lê e grava pelos comandos `adv`). Node 22, sem dependências: node:http + `adv … --json`.
//   node painel-web/servidor.mjs [--escritorio <pasta>] [--porta 8787] [--rede] [--https]
//   node painel-web/servidor.mjs --demo                       escritório fictício numa pasta temporária
//   … --executor [--orcamento 5] [--teto-dia 30] [--tempo-maximo 30]           a advogada manda a equipe rodar um pedido (claude -p)
//   node painel-web/servidor.mjs usuario novo <login> --nome "…" --papel advogada|equipe   (pede a senha)
//   node painel-web/servidor.mjs usuario remover <login> | usuario listar | usuario duas-etapas-desligar <login>
//   node painel-web/servidor.mjs conferir [--escritorio <pasta>]   números do painel x adv (só contagens; sai 1 se diferem)
// Padrão: só 127.0.0.1. --rede abre na rede local: use atrás de HTTPS (tailscale serve, Caddy) e passe --https.
import http from 'node:http';
import os from 'node:os';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';
import { criarLeitor } from './servidor/adv.mjs';
import { criarAcesso, gravarUsuario, removerUsuario, lerUsuarios, trocarSenha, PAPEIS, desligarDuasEtapas } from './servidor/acesso.mjs';
import { criarAcoesDeUsuarios } from './servidor/usuarios.mjs';
import { modeloDoPainel, NOMES } from './servidor/modelo.mjs';
import { criarAcoes } from './servidor/acoes.mjs';
import { criarExecutor, ORCAMENTO_PADRAO_USD, TEMPO_MAXIMO_MIN, tetoDoDia } from './servidor/executor.mjs';
import { criarPresenca } from './servidor/presenca.mjs';
import { PUBLICO, PORTA_PADRAO, LIMITE_CORPO, CABECALHOS, TIPOS, ESTATICOS, sprite, esc, cookies } from './servidor/rotas/comum.mjs';
import { rotasDeEscrita, NAO_TRATADO } from './servidor/rotas/escrita.mjs';
import { rotasDeLeitura } from './servidor/rotas/leitura.mjs';
export { PORTA_PADRAO, CSP, pedidoLocal } from './servidor/rotas/comum.mjs';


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
  const paginaEsqueci = readFileSync(join(PUBLICO, 'esqueci.html'), 'utf8');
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
  const entrarPagina = (res, status, aviso = '', tom = '') => responder(res, status, paginaEntrar.replace('<!--AVISO-->', aviso ? `<p class="aviso-entrar"${tom ? ` data-tom="${tom}"` : ''} role="alert">${esc(aviso)}</p>` : ''), TIPOS['.html']);
  const esqueciPagina = (res, status, aviso = '', login = '') => responder(res, status, paginaEsqueci.replace('<!--LOGIN-->', () => esc(login))
    .replace('<!--AVISO-->', () => (aviso ? `<p class="aviso-entrar" role="alert">${esc(aviso)}</p>` : '')), TIPOS['.html']);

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

  // O que as rotas de servidor/rotas/ recebem do criarServidor (modularização, 0.145.0).
  const ctx = { escritorio, https, leitor, executor, acesso, presenca, acoes, emFila, feitas, paginaApp, responder, erro, mesmaOrigem, lerCorpo, lerBytes };
  async function rotear(req, res, url, sessao) {
    const caminho = url.pathname;
    if (req.method === 'GET' && caminho === '/entrar') {
      if (sessao) return responder(res, 303, '', 'text/plain', { Location: '/' });
      return url.searchParams.get('senha') === 'nova' ? entrarPagina(res, 200, 'Senha nova gravada. Entre com ela.', 'ok') : entrarPagina(res, 200);
    }
    if (req.method === 'GET' && caminho === '/esqueci') return sessao ? responder(res, 303, '', 'text/plain', { Location: '/trocar-senha' }) : esqueciPagina(res, 200);
    if (req.method === 'POST' && caminho === '/esqueci') {
      if (!mesmaOrigem(req)) return esqueciPagina(res, 403, 'Pedido recusado: abra o painel pelo endereço dele e tente de novo.');
      const f = new URLSearchParams(await lerCorpo(req));
      const login = String(f.get('usuario') || '').trim().slice(0, 32);
      const nova = String(f.get('nova') || '');
      // A senha nova é conferida antes do código: um erro de digitação não gasta o código.
      if (nova.length < 10 || nova.length > 200) return esqueciPagina(res, 400, 'A nova senha precisa de 10 caracteres ou mais.', login);
      if (nova !== String(f.get('repetir') || '')) return esqueciPagina(res, 400, 'As duas novas senhas não conferem.', login);
      const r = await acesso.recuperar(login, String(f.get('codigo') || ''), nova, req.socket.remoteAddress || '');
      if (r.erro === 'bloqueado') return esqueciPagina(res, 429, 'Muitas tentativas erradas. Espere 15 minutos.', login);
      if (r.erro) return esqueciPagina(res, 401, 'Usuário ou código não conferem. Cada código vale uma vez.', login);
      log(`painel: senha recuperada por código (${r.login})`);
      return responder(res, 303, '', 'text/plain', { Location: '/entrar?senha=nova' });
    }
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
    // Rotas que gravam e de leitura moram em servidor/rotas/ (modularização, 0.145.0), com o contexto montado uma vez.
    const escrita = await rotasDeEscrita(ctx, req, res, url, sessao, caminho);
    if (escrita !== NAO_TRATADO) return escrita;
    return rotasDeLeitura(ctx, req, res, url, sessao, caminho);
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
    executor = criarExecutor({ escritorio, leitor, ligado: true, orcamento: Number(opcao('orcamento') || process.env.ADV_ORCAMENTO_USD) || ORCAMENTO_PADRAO_USD, tempoMaximoMin: Number(opcao('tempo-maximo') || TEMPO_MAXIMO_MIN), tetoDia: tetoDoDia(opcao('teto-dia') || process.env.ADV_TETO_DIA_USD) });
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
    if (executor) {
      console.log(`Executor da equipe ligado: um pedido por vez, até US$ ${executor.orcamento} e ${executor.estado().tempo_maximo_min} min por pedido; teto do dia: ${executor.estado().teto_dia_usd ? `US$ ${executor.estado().teto_dia_usd}` : 'sem teto'}.`);
      executor.descreverCaminhos().then((d) => console.log(`IA: ${d}`)).catch(() => {});
    }
    if (rede) {
      for (const l of Object.values(os.networkInterfaces())) for (const i of l || []) if (i.family === 'IPv4' && !i.internal) console.log(`Na rede local: http://${i.address}:${porta}`);
      console.log('Atenção: sem HTTPS, a senha e os dados passam abertos na rede. Use tailscale serve ou Caddy e --https.');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(`painel web: ${e.message}`); process.exit(1); });
