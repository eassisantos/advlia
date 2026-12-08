// Quem entra no painel: usuário e senha por pessoa (scrypt), sessão em memória com cookie HttpOnly e SameSite=Strict.
// Arquivo de usuários: <escritorio>/.painel-web/usuarios.json (0600), fora do repositório. Papéis: advogada aprova;
// equipe lê, assume e devolve (as ações entram na fase 2).
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { conferirCodigo, conferirRecuperacao, novoSegredo, novosCodigosDeRecuperacao, chaveLegivel, enderecoOtpauth } from './duas-etapas.mjs';

export const PAPEIS = ['advogada', 'equipe'];
export const LOGIN = /^[a-z][a-z0-9._-]{1,31}$/;
export const DURACAO_SESSAO_MS = 12 * 60 * 60 * 1000;
export const TENTATIVAS = { maximo: 5, janela_ms: 15 * 60 * 1000 };
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

const derivar = (senha, sal) => new Promise((ok, falha) => scrypt(String(senha).normalize('NFC'), Buffer.from(sal, 'hex'), SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p }, (e, k) => (e ? falha(e) : ok(k))));
export const arquivoUsuarios = (escritorio) => join(escritorio, '.painel-web', 'usuarios.json');

export function lerUsuarios(escritorio) {
  const arq = arquivoUsuarios(escritorio);
  return existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : [];
}
function gravarUsuarios(escritorio, lista) {
  const dir = join(escritorio, '.painel-web');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  const tmp = `${arquivoUsuarios(escritorio)}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(lista, null, 2) + '\n', { mode: 0o600 });
  renameSync(tmp, arquivoUsuarios(escritorio));
  chmodSync(arquivoUsuarios(escritorio), 0o600);
}

/** Cria ou troca a senha de um usuário. Senha com pelo menos 10 caracteres. `trocar`: a pessoa cria a dela no primeiro acesso. */
export async function gravarUsuario(escritorio, { login, nome, papel, senha, trocar = false, por = '', manterCodigos = false }) {
  if (!LOGIN.test(String(login))) throw new Error('Login: letras minúsculas, números, ponto, hífen ou sublinhado (2 a 32), começando por letra');
  if (!PAPEIS.includes(papel)) throw new Error(`Papel: ${PAPEIS.join(' ou ')}`);
  if (String(senha || '').length < 10) throw new Error('A senha precisa de pelo menos 10 caracteres');
  const sal = randomBytes(16).toString('hex');
  const hash = (await derivar(senha, sal)).toString('hex');
  const antes = lerUsuarios(escritorio).find((u) => u.login === login);
  const lista = lerUsuarios(escritorio).filter((u) => u.login !== login);
  lista.push({ login, nome: String(nome || login).trim().slice(0, 80), papel, sal, hash, criado_em: antes?.criado_em || new Date().toISOString(),
    ...(por || antes?.criado_por ? { criado_por: antes?.criado_por || String(por).slice(0, 80) } : {}), ...(trocar ? { trocar_senha: true } : {}), senha_em: new Date().toISOString(),
    // Trocar a senha não desliga a verificação em duas etapas (senão ela sumiria sem ninguém ver).
    ...(antes?.duas_etapas ? { duas_etapas: antes.duas_etapas } : {}),
    // Códigos de recuperação da senha: ficam quando a própria pessoa troca; caem quando outra define a senha (a advogada
    // ou o terminal), para um código gerado por quem invadiu a conta não continuar valendo.
    ...(manterCodigos && antes?.recuperacao_senha ? { recuperacao_senha: antes.recuperacao_senha } : {}),
    ...(antes?.desativado_em ? { desativado_em: antes.desativado_em } : {}), ...(antes?.ultimo_acesso ? { ultimo_acesso: antes.ultimo_acesso } : {}) });
  gravarUsuarios(escritorio, lista);
  return { login, papel };
}
/**
 * Muda campos que não são a senha (nome, papel) e a desativação (item 333, 0.143.0: a pessoa desativada não entra,
 * mas o cadastro e o nome nos registros ficam; reativar devolve o acesso com a mesma senha).
 */
export function alterarUsuario(escritorio, login, { nome, papel, desativado } = {}) {
  const lista = lerUsuarios(escritorio);
  const u = lista.find((x) => x.login === login);
  if (!u) throw new Error(`Não há usuário ${login}`);
  if (papel != null) { if (!PAPEIS.includes(papel)) throw new Error(`Papel: ${PAPEIS.join(' ou ')}`); u.papel = papel; }
  if (nome != null) u.nome = String(nome).trim().slice(0, 80) || u.nome;
  if (desativado === true) u.desativado_em = new Date().toISOString();
  if (desativado === false) delete u.desativado_em;
  gravarUsuarios(escritorio, lista);
  return u;
}
/** A própria pessoa troca a senha: confere a atual e tira a marca de primeiro acesso. */
export async function trocarSenha(escritorio, login, atual, nova) {
  const u = lerUsuarios(escritorio).find((x) => x.login === login);
  if (!u) throw new Error('Usuário não encontrado');
  if (!timingSafeEqual(await derivar(String(atual || ''), u.sal), Buffer.from(u.hash, 'hex'))) throw Object.assign(new Error('A senha atual não confere.'), { code: 'senha_atual' });
  if (String(nova || '') === String(atual || '')) throw Object.assign(new Error('A nova senha precisa ser diferente da atual.'), { code: 'senha_igual' });
  await gravarUsuario(escritorio, { login, nome: u.nome, papel: u.papel, senha: nova, manterCodigos: true });
}
export function removerUsuario(escritorio, login) {
  const antes = lerUsuarios(escritorio);
  const depois = antes.filter((u) => u.login !== login);
  if (depois.length === antes.length) throw new Error(`Não há usuário ${login}`);
  gravarUsuarios(escritorio, depois);
}

/**
 * Verificação em duas etapas (opcional para todos, decisão do dono de 03/12/2026). Guardado no usuário:
 * duas_etapas = { segredo, ativa, desde, ultimo_passo, recuperacao: [{ sal, hash }] } e, durante a ativação,
 * duas_etapas_nova = { segredo, criada } (ainda não vale no login).
 */
export const PRAZO_ATIVACAO_MS = 10 * 60 * 1000;
function comUsuario(escritorio, login, mudar) {
  const lista = lerUsuarios(escritorio);
  const u = lista.find((x) => x.login === login);
  if (!u) throw new Error('Usuário não encontrado');
  const r = mudar(u);
  gravarUsuarios(escritorio, lista);
  return r;
}
/** Começa a ativação: segredo novo, ainda não ativo. Devolve a chave (para digitar no aplicativo) e o otpauth://. */
export function iniciarDuasEtapas(escritorio, login, { agora = Date.now() } = {}) {
  return comUsuario(escritorio, login, (u) => {
    if (u.duas_etapas?.ativa) throw Object.assign(new Error('A verificação em duas etapas já está ligada.'), { code: 'ja_ativa' });
    const segredo = novoSegredo();
    u.duas_etapas_nova = { segredo, criada: new Date(agora).toISOString() };
    return { chave: chaveLegivel(segredo), endereco: enderecoOtpauth(u.login, segredo) };
  });
}
/** Confirma com o primeiro código do aplicativo: liga e devolve os códigos de recuperação (só agora, uma vez). */
export function ativarDuasEtapas(escritorio, login, codigo, { agora = Date.now() } = {}) {
  return comUsuario(escritorio, login, (u) => {
    const n = u.duas_etapas_nova;
    if (!n || agora - Date.parse(n.criada) > PRAZO_ATIVACAO_MS) throw Object.assign(new Error('A ativação expirou: comece de novo.'), { code: 'expirou' });
    const passo = conferirCodigo(n.segredo, codigo, { agora });
    if (passo == null) throw Object.assign(new Error('O código não confere. Confira a hora do celular e digite o código atual.'), { code: 'codigo' });
    const { codigos, guardados } = novosCodigosDeRecuperacao();
    u.duas_etapas = { segredo: n.segredo, ativa: true, desde: new Date(agora).toISOString(), ultimo_passo: passo, recuperacao: guardados };
    delete u.duas_etapas_nova;
    return { codigos };
  });
}
/**
 * Confere um código (do aplicativo ou de recuperação) de quem tem a verificação ligada e grava o uso (o mesmo código
 * não vale duas vezes; o de recuperação sai da lista). Devolve { ok, recuperacao, restantes }.
 */
export function usarCodigo(escritorio, login, codigo, { agora = Date.now() } = {}) {
  return comUsuario(escritorio, login, (u) => {
    const d = u.duas_etapas;
    if (!d?.ativa) return { ok: false };
    const passo = conferirCodigo(d.segredo, codigo, { agora, ultimoPasso: d.ultimo_passo ?? -1 });
    if (passo != null) { d.ultimo_passo = passo; return { ok: true, recuperacao: false, restantes: (d.recuperacao || []).length }; }
    const i = conferirRecuperacao(d.recuperacao, codigo);
    if (i >= 0) { d.recuperacao.splice(i, 1); return { ok: true, recuperacao: true, restantes: d.recuperacao.length }; }
    return { ok: false };
  });
}
/** Desliga. A própria pessoa, com um código válido (aplicativo ou recuperação); a advogada, por outra pessoa, sem código. */
export function desligarDuasEtapas(escritorio, login, { codigo = null, semCodigo = false, agora = Date.now() } = {}) {
  if (!semCodigo) {
    const r = usarCodigo(escritorio, login, codigo, { agora });
    if (!r.ok) throw Object.assign(new Error('O código não confere.'), { code: 'codigo' });
  }
  return comUsuario(escritorio, login, (u) => { const tinha = Boolean(u.duas_etapas?.ativa); delete u.duas_etapas; delete u.duas_etapas_nova; return { desligada: tinha }; });
}
/** Situação para a tela (nunca o segredo). */
export function situacaoDuasEtapas(u) {
  const d = u?.duas_etapas;
  return { ativa: Boolean(d?.ativa), desde: d?.desde || '', recuperacao_restantes: d?.ativa ? (d.recuperacao || []).length : 0 };
}
/** Aparelho em poucas palavras, a partir do User-Agent (só para a pessoa reconhecer a sessão). */
export function nomeDoAparelho(ua = '') {
  const t = String(ua);
  const nav = /Edg\//.test(t) ? 'Edge' : /OPR\/|Opera/.test(t) ? 'Opera' : /Firefox\//.test(t) ? 'Firefox' : /Chrome\//.test(t) ? 'Chrome' : /Safari\//.test(t) ? 'Safari' : 'Navegador';
  const so = /Android/.test(t) ? 'Android' : /iPhone|iPad/.test(t) ? 'iPhone/iPad' : /Windows/.test(t) ? 'Windows' : /Mac OS X/.test(t) ? 'Mac' : /Linux/.test(t) ? 'Linux' : 'outro sistema';
  return `${nav} no ${so}`;
}

/** Sessões e tentativas, só em memória (reiniciar o servidor desconecta todos). */
export function criarAcesso(escritorio, { agora = () => Date.now() } = {}) {
  const sessoes = new Map();
  const erros = new Map();
  /** Senha certa de quem tem as duas etapas ligadas: falta o código (5 minutos, 1 uso). */
  const pendentes = new Map();
  const PRAZO_CODIGO_MS = 5 * 60 * 1000;
  const novaSessao = (u, { ip = '', ua = '' } = {}) => {
    const token = randomBytes(32).toString('hex');
    const s = { token, login: u.login, nome: u.nome, papel: u.papel, csrf: randomBytes(24).toString('hex'), expira: agora() + DURACAO_SESSAO_MS,
      criada: agora(), ultimo: agora(), aparelho: nomeDoAparelho(ua), ip: String(ip || ''), ...(u.trocar_senha ? { trocar: true } : {}) };
    sessoes.set(token, s);
    return s;
  };
  const falso = { sal: '00'.repeat(16), hash: '00'.repeat(SCRYPT.keylen) };
  /** Item 334: guarda quando a pessoa entrou por último (para a coluna "Último acesso" de Pessoas e papéis). */
  const marcarAcesso = (login) => { try { comUsuario(escritorio, login, (u) => { u.ultimo_acesso = new Date(agora()).toISOString(); }); } catch { /* não impede o login */ } };

  function bloqueado(chave) {
    const t = (erros.get(chave) || []).filter((x) => agora() - x < TENTATIVAS.janela_ms);
    erros.set(chave, t);
    return t.length >= TENTATIVAS.maximo;
  }
  const errar = (chave) => erros.set(chave, [...(erros.get(chave) || []), agora()]);

  return {
    /** Confere login e senha. Devolve { sessao } ou { erro: 'bloqueado' | 'invalido' }. O tempo não denuncia se o login existe. */
    async entrar(login, senha, ip, ua = '') {
      const chaves = [`ip:${ip}`, `login:${String(login).toLowerCase()}`];
      if (chaves.some(bloqueado)) return { erro: 'bloqueado' };
      const u = lerUsuarios(escritorio).find((x) => x.login === String(login).toLowerCase());
      const alvo = u || falso;
      const k = await derivar(String(senha || ''), alvo.sal);
      // Desativada (item 333): a senha nem chega a valer; a resposta é a mesma do erro de senha (não denuncia o cadastro).
      const ok = timingSafeEqual(k, Buffer.from(alvo.hash, 'hex')) && Boolean(u) && !u.desativado_em;
      if (!ok) { chaves.forEach(errar); return { erro: 'invalido' }; }
      // Duas etapas ligadas: a senha conferiu, mas a sessão só nasce com o código (as tentativas erradas continuam contando).
      if (u.duas_etapas?.ativa) {
        const pendente = randomBytes(32).toString('hex');
        pendentes.set(pendente, { login: u.login, ip, ua, expira: agora() + PRAZO_CODIGO_MS });
        return { pendente };
      }
      chaves.forEach((c) => erros.delete(c));
      marcarAcesso(u.login);
      return { sessao: novaSessao(u, { ip, ua }) };
    },
    /** Segundo passo do login: o código do aplicativo (ou de recuperação). Erro conta nas mesmas tentativas da senha. */
    codigo(pendente, codigo, ip) {
      const p = /^[0-9a-f]{64}$/.test(String(pendente || '')) ? pendentes.get(pendente) : null;
      if (!p || p.expira < agora() || p.ip !== ip) { if (p) pendentes.delete(pendente); return { erro: 'expirou' }; }
      const chaves = [`ip:${ip}`, `login:${p.login}`];
      if (chaves.some(bloqueado)) { pendentes.delete(pendente); return { erro: 'bloqueado' }; }
      const r = usarCodigo(escritorio, p.login, codigo, { agora: agora() });
      if (!r.ok) { chaves.forEach(errar); return { erro: 'invalido' }; }
      pendentes.delete(pendente);
      chaves.forEach((c) => erros.delete(c));
      const u = lerUsuarios(escritorio).find((x) => x.login === p.login);
      if (!u || u.desativado_em) return { erro: 'invalido' };
      marcarAcesso(u.login);
      return { sessao: novaSessao(u, { ip: p.ip, ua: p.ua }), recuperacao: r.recuperacao, restantes: r.restantes };
    },
    /**
     * Códigos de recuperação da senha (0.148.0): a própria pessoa gera em Minha conta, com a senha atual (uma sessão
     * esquecida aberta não basta). Substituem os anteriores e aparecem uma vez só; ficam guardados como hash.
     */
    async codigosDeSenha(login, senhaAtual) {
      const chave = `login:${login}`;
      if (bloqueado(chave)) throw Object.assign(new Error('Muitas tentativas erradas. Espere 15 minutos.'), { code: 'bloqueado' });
      const u = lerUsuarios(escritorio).find((x) => x.login === login);
      const k = await derivar(String(senhaAtual || ''), (u || falso).sal);
      if (!u || !timingSafeEqual(k, Buffer.from(u.hash, 'hex'))) { errar(chave); throw Object.assign(new Error('A senha atual não confere.'), { code: 'senha_atual' }); }
      const { codigos, guardados } = novosCodigosDeRecuperacao();
      comUsuario(escritorio, login, (x) => { x.recuperacao_senha = guardados; });
      return { codigos };
    },
    /**
     * "Esqueci minha senha": login + um código de recuperação (uso único) + a senha nova, já conferida pela rota. Sem
     * e-mail nem SMS (o ADV não envia mensagem). A resposta de erro não diz se o login existe, e as tentativas contam
     * junto com as do login. A verificação em duas etapas continua: o próximo login ainda pede o código do celular.
     */
    async recuperar(login, codigo, nova, ip) {
      const nome = String(login || '').toLowerCase();
      const chaves = [`ip:${ip}`, `login:${nome}`];
      if (chaves.some(bloqueado)) return { erro: 'bloqueado' };
      const u = lerUsuarios(escritorio).find((x) => x.login === nome && !x.desativado_em);
      // Conferir e gastar o código no mesmo passo síncrono: dois pedidos juntos não usam o mesmo.
      const gasto = u ? comUsuario(escritorio, u.login, (x) => {
        const i = conferirRecuperacao(x.recuperacao_senha, codigo);
        if (i < 0) return false;
        x.recuperacao_senha.splice(i, 1);
        return true;
      }) : false;
      if (!gasto) { chaves.forEach(errar); return { erro: 'invalido' }; }
      await gravarUsuario(escritorio, { login: u.login, nome: u.nome, papel: u.papel, senha: nova, manterCodigos: true });
      for (const [t, s] of sessoes) if (s.login === u.login) sessoes.delete(t);
      for (const [t, p] of pendentes) if (p.login === u.login) pendentes.delete(t);
      chaves.forEach((c) => erros.delete(c));
      return { login: u.login };
    },
    /** As sessões abertas de uma pessoa, para "Aparelhos conectados" (sem o token; `id` é só um apelido). */
    sessoesDe(login, atual = '') {
      return [...sessoes.values()].filter((s) => s.login === login && s.expira >= agora())
        .map((s) => ({ id: s.token.slice(0, 8), atual: s.token === atual, aparelho: s.aparelho || 'Navegador', ip: s.ip || '', criada: new Date(s.criada || agora()).toISOString(), ultimo: new Date(s.ultimo || agora()).toISOString() }))
        .sort((a, b) => Number(b.atual) - Number(a.atual) || b.ultimo.localeCompare(a.ultimo));
    },
    sessao(token) {
      if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
      const s = sessoes.get(token);
      if (!s) return null;
      if (s.expira < agora()) { sessoes.delete(token); return null; }
      s.ultimo = agora();
      return s;
    },
    sair(token) { sessoes.delete(token); },
    /** Derruba as sessões de uma pessoa (removida, senha redefinida ou papel mudado), menos `exceto`. */
    encerrarDe(login, exceto = '') { let n = 0; for (const [t, s] of sessoes) if (s.login === login && t !== exceto) { sessoes.delete(t); n++; } return n; },
    /** Item 328: derruba uma sessão da própria pessoa pelo apelido (`id` de `sessoesDe`); nunca a de outra pessoa. */
    encerrarPorId(login, id) { for (const [t, s] of sessoes) if (s.login === login && t.slice(0, 8) === String(id || '')) { sessoes.delete(t); return true; } return false; },
    /** Depois de trocar a senha: a sessão segue, sem a marca de primeiro acesso. */
    liberar(token) { const s = sessoes.get(token); if (s) delete s.trocar; },
    get ativas() { return sessoes.size; },
  };
}
