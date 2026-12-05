// Verificação em duas etapas do painel (backlog 93; decisão do dono, 03/12/2026: opcional para todos). TOTP da RFC 6238
// (vetores oficiais), janela de ±1 passo, código repetido recusado, recuperação de uso único, login em dois passos,
// trocar a senha não desliga, aparelhos conectados e "sair dos outros".
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { base32, codigoDoPasso, conferirCodigo, passoDe, novosCodigosDeRecuperacao, conferirRecuperacao, deBase32 } from '../../painel-web/servidor/duas-etapas.mjs';
import { gravarUsuario, lerUsuarios, criarAcesso, iniciarDuasEtapas, ativarDuasEtapas, desligarDuasEtapas, trocarSenha, situacaoDuasEtapas, nomeDoAparelho } from '../../painel-web/servidor/acesso.mjs';

const SENHA = 'senha-de-teste-123';
const segredoDe = (esc, login) => lerUsuarios(esc).find((u) => u.login === login).duas_etapas?.segredo;

test('TOTP: vetores da RFC 6238 (SHA1, 8 dígitos) e base32', () => {
  const s = base32(Buffer.from('12345678901234567890'));
  assert.equal(deBase32(s).toString(), '12345678901234567890');
  for (const [t, cod] of [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']]) {
    assert.equal(codigoDoPasso(s, Math.floor(t / 30), 8), cod, `T=${t}`);
  }
});

test('TOTP: aceita o passo vizinho (relógio), recusa fora da janela e o código já usado', () => {
  const s = base32(Buffer.from('segredo-de-teste-160b'));
  const agora = 1_765_000_000_000;
  const p = passoDe(agora);
  assert.equal(conferirCodigo(s, codigoDoPasso(s, p), { agora }), p);
  assert.equal(conferirCodigo(s, codigoDoPasso(s, p - 1), { agora }), p - 1);
  assert.equal(conferirCodigo(s, codigoDoPasso(s, p + 1), { agora }), p + 1);
  assert.equal(conferirCodigo(s, codigoDoPasso(s, p - 3), { agora }), null);
  assert.equal(conferirCodigo(s, codigoDoPasso(s, p), { agora, ultimoPasso: p }), null, 'o mesmo código não vale duas vezes');
  assert.equal(conferirCodigo(s, '12345', { agora }), null);
  const r = novosCodigosDeRecuperacao();
  assert.equal(r.codigos.length, 8);
  assert.match(r.codigos[0], /^[A-Z2-7]{5}-[A-Z2-7]{5}$/);
  assert.ok(!JSON.stringify(r.guardados).includes(r.codigos[0].replace('-', '')), 'guardado só o hash');
  assert.equal(conferirRecuperacao(r.guardados, r.codigos[5].toLowerCase().replace('-', ' ')), 5);
});

test('conta: ligar, entrar em dois passos, recuperação de uso único, trocar a senha não desliga, desligar', async () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-duas-etapas-'));
  try {
    await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: SENHA });
    let t = 1_765_000_000_000;
    const acesso = criarAcesso(esc, { agora: () => t });
    // Desligada: a senha basta.
    assert.ok((await acesso.entrar('advogada', SENHA, '1.1.1.1')).sessao);
    // Ligar: chave, código errado recusado, código certo liga e devolve 8 códigos de recuperação.
    const ini = iniciarDuasEtapas(esc, 'advogada', { agora: t });
    assert.match(ini.chave, /^([A-Z2-7]{4} ){7}[A-Z2-7]{4}$/);
    assert.match(ini.endereco, /^otpauth:\/\/totp\/ADV%3Aadvogada\?secret=[A-Z2-7]{32}&issuer=ADV/);
    const novo = lerUsuarios(esc)[0].duas_etapas_nova.segredo;
    assert.throws(() => ativarDuasEtapas(esc, 'advogada', '000000', { agora: t }), /não confere/);
    const { codigos } = ativarDuasEtapas(esc, 'advogada', codigoDoPasso(novo, passoDe(t)), { agora: t });
    assert.equal(codigos.length, 8);
    assert.deepEqual(situacaoDuasEtapas(lerUsuarios(esc)[0]), { ativa: true, desde: new Date(t).toISOString(), recuperacao_restantes: 8 });
    assert.ok(!readFileSync(join(esc, '.painel-web', 'usuarios.json'), 'utf8').includes(codigos[0]), 'códigos de recuperação só como hash');
    // Entrar: a senha dá um "pendente"; o código certo dá a sessão.
    t += 60_000;
    const e1 = await acesso.entrar('advogada', SENHA, '1.1.1.1', 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0');
    assert.ok(e1.pendente && !e1.sessao);
    assert.equal(acesso.codigo(e1.pendente, '000000', '1.1.1.1').erro, 'invalido');
    assert.equal(acesso.codigo(e1.pendente, codigoDoPasso(novo, passoDe(t)), '2.2.2.2').erro, 'expirou', 'outro endereço não usa o pendente');
    const e2 = await acesso.entrar('advogada', SENHA, '1.1.1.1', 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0');
    const ok = acesso.codigo(e2.pendente, codigoDoPasso(novo, passoDe(t)), '1.1.1.1');
    assert.ok(ok.sessao);
    assert.equal(ok.sessao.aparelho, 'Chrome no Windows');
    // O mesmo código, de novo: recusado (alguém que viu o código não entra com ele).
    const e3 = await acesso.entrar('advogada', SENHA, '1.1.1.1');
    assert.equal(acesso.codigo(e3.pendente, codigoDoPasso(novo, passoDe(t)), '1.1.1.1').erro, 'invalido');
    // Recuperação: vale uma vez.
    const r1 = acesso.codigo(e3.pendente, codigos[0], '1.1.1.1');
    assert.deepEqual([Boolean(r1.sessao), r1.recuperacao, r1.restantes], [true, true, 7]);
    const e4 = await acesso.entrar('advogada', SENHA, '1.1.1.1');
    assert.equal(acesso.codigo(e4.pendente, codigos[0], '1.1.1.1').erro, 'invalido');
    // O pendente expira em 5 minutos.
    t += 6 * 60_000;
    assert.equal(acesso.codigo(e4.pendente, codigoDoPasso(novo, passoDe(t)), '1.1.1.1').erro, 'expirou');
    // Trocar a senha não desliga.
    await trocarSenha(esc, 'advogada', SENHA, 'outra-senha-de-teste-9');
    assert.equal(segredoDe(esc, 'advogada'), novo);
    // Aparelhos e "sair dos outros".
    assert.ok(acesso.sessoesDe('advogada', ok.sessao.token).some((a) => a.atual && a.aparelho === 'Chrome no Windows'));
    assert.ok(!JSON.stringify(acesso.sessoesDe('advogada')).includes(ok.sessao.token), 'sem o token');
    const n = acesso.encerrarDe('advogada', ok.sessao.token);
    assert.ok(n >= 2);
    assert.deepEqual(acesso.sessoesDe('advogada', ok.sessao.token).map((a) => a.atual), [true]);
    // Desligar: com código; sem código, só pela advogada (outra pessoa) ou pelo terminal.
    assert.throws(() => desligarDuasEtapas(esc, 'advogada', { codigo: '000000', agora: t }), /não confere/);
    assert.equal(desligarDuasEtapas(esc, 'advogada', { codigo: codigos[1], agora: t }).desligada, true);
    assert.equal(situacaoDuasEtapas(lerUsuarios(esc)[0]).ativa, false);
    assert.ok((await acesso.entrar('advogada', 'outra-senha-de-teste-9', '1.1.1.1')).sessao, 'desligada: volta a só senha');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('aparelho em poucas palavras', () => {
  assert.equal(nomeDoAparelho('Mozilla/5.0 (Linux; Android 14) AppleWebKit Chrome/130 Mobile Safari/537.36'), 'Chrome no Android');
  assert.equal(nomeDoAparelho('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit Version/18.0 Mobile Safari/604.1'), 'Safari no iPhone/iPad');
  assert.equal(nomeDoAparelho('Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36 Edg/130'), 'Edge no Windows');
});

test('servidor: senha → página do código → sessão; segurança da conta e sair dos outros; desligar de outra pessoa', async () => {
  const { montarDemonstracao } = await import('../../painel-web/demonstracao.mjs');
  const { criarServidor } = await import('../../painel-web/servidor.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'adv-duas-etapas-srv-'));
  const esc = montarDemonstracao(join(tmp, 'escritorio'));
  await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: SENHA });
  await gravarUsuario(esc, { login: 'equipe', nome: 'Equipe (fictício)', papel: 'equipe', senha: SENHA });
  iniciarDuasEtapas(esc, 'equipe');
  const seg = lerUsuarios(esc).find((u) => u.login === 'equipe').duas_etapas_nova.segredo;
  ativarDuasEtapas(esc, 'equipe', codigoDoPasso(seg, passoDe(Date.now()) - 1));
  const srv = criarServidor({ escritorio: esc, log: () => {} });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (caminho, corpo, cab = {}) => fetch(base + caminho, { method: 'POST', redirect: 'manual', body: corpo, headers: { Origin: base, ...cab } });
  try {
    const r1 = await post('/entrar', new URLSearchParams({ usuario: 'equipe', senha: SENHA }), { 'Content-Type': 'application/x-www-form-urlencoded' });
    const html = await r1.text();
    assert.equal(r1.status, 200);
    assert.match(html, /Verificação em duas etapas/);
    assert.equal(r1.headers.get('set-cookie'), null, 'sem sessão antes do código');
    const pendente = /name="pendente" value="([0-9a-f]{64})"/.exec(html)[1];
    const errado = await post('/entrar/codigo', new URLSearchParams({ pendente, codigo: '000000' }), { 'Content-Type': 'application/x-www-form-urlencoded' });
    assert.equal(errado.status, 401);
    const certo = await post('/entrar/codigo', new URLSearchParams({ pendente, codigo: codigoDoPasso(seg, passoDe(Date.now())) }), { 'Content-Type': 'application/x-www-form-urlencoded' });
    assert.equal(certo.status, 303);
    const cookie = (certo.headers.get('set-cookie') || '').split(';')[0];
    assert.match(cookie, /^adv_sessao=[0-9a-f]{64}$/);
    const sg = await (await fetch(`${base}/api/conta/seguranca`, { headers: { Cookie: cookie } })).json();
    assert.equal(sg.duas_etapas.ativa, true);
    assert.equal(sg.duas_etapas.recuperacao_restantes, 8);
    assert.equal(sg.aparelhos.length, 1);
    assert.ok(!JSON.stringify(sg).includes(seg), 'o segredo nunca volta');
    // A advogada (sem duas etapas) entra só com a senha e desliga a da equipe; a equipe não desliga a de ninguém.
    const ra = await post('/entrar', new URLSearchParams({ usuario: 'advogada', senha: SENHA }), { 'Content-Type': 'application/x-www-form-urlencoded' });
    const cAdv = (ra.headers.get('set-cookie') || '').split(';')[0];
    const csrf = async (c) => (await (await fetch(`${base}/api/painel`, { headers: { Cookie: c } })).json()).sessao.csrf;
    const acao = async (c, corpo) => { const r = await post('/api/acao', JSON.stringify(corpo), { Cookie: c, 'X-CSRF': await csrf(c), 'Idempotency-Key': `teste-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, 'Content-Type': 'application/json' }); return { status: r.status, corpo: await r.json() }; };
    assert.equal((await acao(cookie, { acao: 'usuario_duas_etapas_desligar', login: 'advogada' })).status, 403);
    assert.equal((await acao(cookie, { acao: 'conta_sair_outros' })).corpo.resultado.encerradas, 0);
    assert.equal((await acao(cAdv, { acao: 'usuario_duas_etapas_desligar', login: 'equipe' })).status, 200);
    assert.equal(situacaoDuasEtapas(lerUsuarios(esc).find((u) => u.login === 'equipe')).ativa, false);
    assert.equal((await fetch(`${base}/api/conta/seguranca`, { headers: { Cookie: cookie } })).status, 401, 'as sessões da pessoa caem');
  } finally { srv.close(); rmSync(tmp, { recursive: true, force: true }); }
});
