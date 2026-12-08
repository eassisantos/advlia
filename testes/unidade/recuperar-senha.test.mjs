// "Esqueci minha senha" (0.148.0): códigos de recuperação de uso único, sem e-mail nem SMS. Não desliga as duas etapas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gravarUsuario, lerUsuarios, criarAcesso, trocarSenha, arquivoUsuarios, TENTATIVAS } from '../../painel-web/servidor/acesso.mjs';

const SENHA = 'senha-de-teste-123';
const NOVA = 'frase-nova-de-teste-456';

const montar = async () => {
  const esc = mkdtempSync(join(tmpdir(), 'adv-senha-'));
  await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: SENHA });
  return { esc, acesso: criarAcesso(esc), u: () => lerUsuarios(esc)[0] };
};

test('códigos: pedem a senha atual, ficam só como hash, valem uma vez e derrubam as sessões', async () => {
  const { esc, acesso, u } = await montar();
  try {
    await assert.rejects(() => acesso.codigosDeSenha('advogada', 'errada-errada'), /senha atual/);
    const { codigos } = await acesso.codigosDeSenha('advogada', SENHA);
    assert.equal(codigos.length, 8);
    const arquivo = readFileSync(arquivoUsuarios(esc), 'utf8');
    for (const c of codigos) assert.ok(!arquivo.includes(c) && !arquivo.includes(c.replace('-', '')), 'código em texto no arquivo');
    const { sessao } = await acesso.entrar('advogada', SENHA, '1.1.1.1');
    assert.deepEqual(await acesso.recuperar('Advogada', codigos[0].toLowerCase(), NOVA, '1.1.1.1'), { login: 'advogada' });
    assert.equal(acesso.sessao(sessao.token), null, 'as sessões abertas caem');
    assert.equal(u().recuperacao_senha.length, 7);
    assert.equal((await acesso.entrar('advogada', SENHA, '1.1.1.1')).erro, 'invalido');
    assert.ok((await acesso.entrar('advogada', NOVA, '1.1.1.1')).sessao);
    assert.equal((await acesso.recuperar('advogada', codigos[0], SENHA, '1.1.1.1')).erro, 'invalido', 'o mesmo código não vale duas vezes');
    // dois pedidos juntos com o mesmo código: só um passa
    const juntos = await Promise.all([1, 2].map(() => acesso.recuperar('advogada', codigos[1], NOVA, '2.2.2.2')));
    assert.equal(juntos.filter((r) => r.login).length, 1);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('erros: login que não existe responde igual, tentativas bloqueiam; desativada não recupera', async () => {
  const { esc, acesso } = await montar();
  try {
    const { codigos } = await acesso.codigosDeSenha('advogada', SENHA);
    assert.deepEqual(await acesso.recuperar('ninguem', codigos[0], NOVA, '9.9.9.9'), await acesso.recuperar('advogada', 'AAAAA-AAAAA', NOVA, '8.8.8.8'));
    for (let i = 0; i < TENTATIVAS.maximo; i++) await acesso.recuperar('advogada', 'AAAAA-AAAAA', NOVA, '7.7.7.7');
    assert.equal((await acesso.recuperar('advogada', codigos[0], NOVA, '7.7.7.7')).erro, 'bloqueado');
    const { alterarUsuario } = await import('../../painel-web/servidor/acesso.mjs');
    alterarUsuario(esc, 'advogada', { desativado: true });
    assert.equal((await criarAcesso(esc).recuperar('advogada', codigos[0], NOVA, '6.6.6.6')).erro, 'invalido');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('os códigos ficam quando a própria pessoa troca a senha e caem quando outra pessoa define', async () => {
  const { esc, acesso, u } = await montar();
  try {
    await acesso.codigosDeSenha('advogada', SENHA);
    await trocarSenha(esc, 'advogada', SENHA, NOVA);
    assert.equal(u().recuperacao_senha.length, 8);
    await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: SENHA, trocar: true });
    assert.equal(u().recuperacao_senha, undefined);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('servidor: link na entrada, páginas sem sessão, código gasto só com senha válida, duas etapas continuam', async () => {
  const { montarDemonstracao } = await import('../../painel-web/demonstracao.mjs');
  const { criarServidor } = await import('../../painel-web/servidor.mjs');
  const { iniciarDuasEtapas, ativarDuasEtapas } = await import('../../painel-web/servidor/acesso.mjs');
  const { codigoDoPasso, passoDe } = await import('../../painel-web/servidor/duas-etapas.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'adv-senha-srv-'));
  const esc = montarDemonstracao(join(tmp, 'escritorio'));
  await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: SENHA });
  iniciarDuasEtapas(esc, 'advogada');
  ativarDuasEtapas(esc, 'advogada', codigoDoPasso(lerUsuarios(esc).find((x) => x.login === 'advogada').duas_etapas_nova.segredo, passoDe(Date.now()) - 1));
  const { codigos } = await criarAcesso(esc).codigosDeSenha('advogada', SENHA);
  const linhas = [];
  const srv = criarServidor({ escritorio: esc, log: (t) => linhas.push(String(t)) });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (campos, cab = {}) => fetch(`${base}/esqueci`, { method: 'POST', redirect: 'manual', body: new URLSearchParams(campos), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded', ...cab } });
  try {
    assert.match(await (await fetch(`${base}/entrar`)).text(), /href="\/esqueci">Esqueci minha senha/);
    const pagina = await (await fetch(`${base}/esqueci`)).text();
    assert.match(pagina, /Recuperar a senha/);
    assert.match(pagina, /Não tenho código/);
    assert.equal((await fetch(`${base}/entrar.js`)).status, 200);
    assert.equal((await post({ usuario: 'advogada', codigo: codigos[0], nova: NOVA, repetir: NOVA }, { Origin: 'http://outro.exemplo' })).status, 403);
    assert.equal((await post({ usuario: 'advogada', codigo: codigos[0], nova: 'curta', repetir: 'curta' })).status, 400);
    assert.equal((await post({ usuario: 'advogada', codigo: codigos[0], nova: NOVA, repetir: `${NOVA}x` })).status, 400);
    const injecao = await (await post({ usuario: '"><script>', codigo: 'x', nova: NOVA, repetir: NOVA })).text();
    assert.ok(!injecao.includes('"><script>'));
    const ok = await post({ usuario: 'advogada', codigo: codigos[0], nova: NOVA, repetir: NOVA });
    assert.equal(ok.status, 303);
    assert.equal(ok.headers.get('location'), '/entrar?senha=nova');
    assert.equal(ok.headers.get('set-cookie'), null, 'recuperar não entra sozinho');
    assert.match(await (await fetch(`${base}/entrar?senha=nova`)).text(), /Senha nova gravada/);
    const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario: 'advogada', senha: NOVA }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
    assert.match(await r.text(), /name="pendente"/, 'a verificação em duas etapas continua pedindo o código');
    const log = linhas.join('\n');
    assert.ok(!log.includes(NOVA) && !log.includes(codigos[0]), 'nem a senha nem o código vão para o log');
  } finally { srv.close(); rmSync(tmp, { recursive: true, force: true }); }
});
