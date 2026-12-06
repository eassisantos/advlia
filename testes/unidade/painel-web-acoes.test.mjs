// Painel web, fase 2 (POST /api/acao): grava só pelos comandos adv, com o mesmo registro do terminal. Só a advogada
// aprova; CSRF, origem e Idempotency-Key obrigatórios; hash vencido é recusado sem gravar; o painel não envia mensagem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, appendFileSync, statSync, existsSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';
import { lerCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { sha256 } from '../../ferramentas/lib/nucleo/hash.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-painel-acoes-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
// Nenhum teste toca o arquivo de chaves de verdade: o adv (filho) procura ~/segredos/adv.env num HOME de teste.
process.env.HOME = join(TMP, 'home');
const SENHA = 'senha-de-teste-123';
const ADVOGADA = 'Advogada responsável (fictício)';
const pasta = (id) => join(ESC, 'casos', id);
const ADV_CLI = (...a) => execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), ...a], { encoding: 'utf8' });
const logs = [];
let base;
let servidor;
const sessoes = {};
let n = 0;
const chave = () => `teste-${Date.now()}-${n++}`;

test.before(async () => {
  await gravarUsuario(ESC, { login: 'advogada', nome: ADVOGADA, papel: 'advogada', senha: SENHA });
  await gravarUsuario(ESC, { login: 'recepcao', nome: 'Atendente (fictício)', papel: 'equipe', senha: SENHA });
  await gravarUsuario(ESC, { login: 'estagiaria', nome: 'Estagiária (fictício)', papel: 'equipe', senha: SENHA });
  servidor = criarServidor({ escritorio: ESC, log: (l) => logs.push(l) });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
  for (const login of ['advogada', 'recepcao', 'estagiaria']) {
    const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario: login, senha: SENHA }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    const p = await (await fetch(`${base}/api/painel`, { headers: { Cookie: cookie } })).json();
    sessoes[login] = { cookie, csrf: p.sessao.csrf };
  }
});
test.after(() => { servidor?.close(); rmSync(TMP, { recursive: true, force: true }); });

async function acao(login, corpo, { k = chave(), cab = {} } = {}) {
  const s = sessoes[login];
  const r = await fetch(`${base}/api/acao`, { method: 'POST', body: JSON.stringify(corpo), headers: { Cookie: s.cookie, Origin: base, 'X-CSRF': s.csrf, 'Idempotency-Key': k, 'Content-Type': 'application/json', ...cab } });
  return { status: r.status, corpo: await r.json() };
}
const painel = async () => (await (await fetch(`${base}/api/painel?fresco=1`, { headers: { Cookie: sessoes.advogada.cookie } })).json()).dados;
const aprovacao = async (id) => (await painel()).aprovacoes.find((a) => a.id === id);

test('fase 2: sem CSRF, de outra origem ou sem Idempotency-Key, nada é gravado', async () => {
  const corpo = { acao: 'anotar', casos: ['2026-001-joana'], texto: 'não pode gravar' };
  assert.equal((await acao('advogada', corpo, { cab: { 'X-CSRF': 'errado' } })).status, 403);
  assert.equal((await acao('advogada', corpo, { cab: { Origin: 'http://outro.exemplo' } })).status, 403);
  const curta = await acao('advogada', corpo, { k: 'x' });
  assert.equal(curta.status, 400);
  assert.match(JSON.stringify(curta.corpo), /formato inválido/, 'chave curta: diz que o formato é inválido, não que falta');
  assert.match(JSON.stringify((await acao('advogada', corpo, { k: '' })).corpo), /Falta a Idempotency-Key/);
  assert.equal((await acao('advogada', { acao: 'apagar_tudo' })).status, 400);
  assert.ok(!(lerCaso(pasta('2026-001-joana')).anotacoes || []).some((a) => a.texto === 'não pode gravar'));
});

test('fase 2: a equipe não aprova (403); a advogada aprova o portão 2 e o registro é igual ao do terminal', async () => {
  const a = await aprovacao('portao2:2026-007-raimundo');
  assert.equal((await acao('recepcao', { acao: 'aprovar', id: a.id, decisao: 'aprovar', hash: a.pacote })).status, 403);
  const r = await acao('advogada', { acao: 'aprovar', id: a.id, decisao: 'aprovar', hash: a.pacote });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const pelo_painel = lerCaso(pasta('2026-007-raimundo')).aprovacoes.at(-1);
  assert.deepEqual({ ...pelo_painel, data: '', em: '' }, { portao: 2, etapa: 'estrategia', decisao: 'aprovar', por: ADVOGADA, data: '', em: '', motivo: '', arquivos: [{ nome: 'adv/estrategia.md', sha256: a.pacote }], pacote: a.pacote });
  // O mesmo portão pelo terminal (portão 3 do Cícero): mesmos campos.
  execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'caso', 'aprovar', '--caso', pasta('2026-005-cicero'), '--portao', '3', '--decisao', 'assinar', '--por', ADVOGADA, '--json'], { stdio: 'pipe' });
  assert.deepEqual(Object.keys(lerCaso(pasta('2026-005-cicero')).aprovacoes.at(-1)), Object.keys(pelo_painel));
  assert.ok(!(await painel()).aprovacoes.some((x) => x.id === a.id), 'aprovado sai da fila');
  const reg = (await painel()).registro.find((x) => x.caso === '2026-007-raimundo');
  assert.equal(reg.pacote, a.pacote);
});

test('fase 2: arquivo mudou depois de mostrado → 409 e nada gravado', async () => {
  const a = await aprovacao('portao1:2026-009-benedito');
  appendFileSync(join(pasta('2026-009-benedito'), 'adv', 'viabilidade.md'), '\nMudança depois de mostrar.\n');
  const r = await acao('advogada', { acao: 'aprovar', id: a.id, decisao: 'aceitar', hash: a.pacote });
  assert.equal(r.status, 409);
  assert.match(r.corpo.message, /mudou/);
  assert.equal(lerCaso(pasta('2026-009-benedito')).decisao_viabilidade ?? null, null);
  const nova = await aprovacao('portao1:2026-009-benedito');
  assert.equal(nova.pacote, sha256(readFileSync(join(pasta('2026-009-benedito'), 'adv', 'viabilidade.md'))));
});

test('fase 2: a mesma Idempotency-Key grava uma vez só (pacote de contratação)', async () => {
  const a = await aprovacao('contrato:2026-012-jose');
  const k = chave();
  const [r1, r2] = await Promise.all([1, 2].map(() => acao('advogada', { acao: 'aprovar', id: a.id, decisao: 'aprovar', hash: a.pacote }, { k })));
  assert.equal(r1.status, 200);
  assert.deepEqual(r2, r1);
  const c = lerCaso(pasta('2026-012-jose'));
  assert.equal(c.aprovacoes.filter((x) => x.tipo === 'contrato').length, 1);
  assert.equal(c.contrato.pacote_hash, a.pacote);
});

test('fase 2: WhatsApp — assumir, sugestão (com as guardas do adv) e devolver; nada é enviado', async () => {
  const { contatos } = await painel();
  const c = contatos.find((x) => x.nome.startsWith('Contato novo'));
  const estado = () => JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', c.id, 'estado.json'), 'utf8'));
  assert.equal((await acao('recepcao', { acao: 'whatsapp', sub: 'assumir', contato: c.id })).status, 200);
  assert.equal(estado().pessoa_no_controle, true);
  const barrada = await acao('recepcao', { acao: 'sugestao', contato: c.id, texto: 'Fique tranquilo, o benefício é garantido.' });
  assert.equal(barrada.status, 409);
  assert.equal((await acao('recepcao', { acao: 'sugestao', contato: c.id, texto: 'Pode me dizer a sua data de nascimento?' })).status, 200);
  assert.equal(estado().sugestao.texto, 'Pode me dizer a sua data de nascimento?');
  assert.equal(estado().sugestao.por, 'Atendente (fictício)');
  assert.deepEqual(estado().envios_pendentes, [], 'sugestão não vira envio');
  assert.equal((await acao('recepcao', { acao: 'whatsapp', sub: 'devolver', contato: c.id })).status, 200);
  assert.equal(estado().pessoa_no_controle, false);
  assert.equal((await acao('recepcao', { acao: 'whatsapp', sub: 'enviar', contato: c.id })).status, 400);
});

test('Lista: trocar o responsável pela célula, só com pessoa do escritório e com registro', async () => {
  const id = '2026-021-antonio';
  assert.equal((await acao('recepcao', { acao: 'caso_responsavel', caso: id, nome: 'Fulano de Fora' })).status, 400);
  const antes = lerCaso(pasta(id)).responsavel || '';
  assert.equal((await acao('recepcao', { acao: 'caso_responsavel', caso: id, nome: '' })).status, 200);
  assert.equal(lerCaso(pasta(id)).responsavel || '', '');
  if (antes) assert.equal(lerCaso(pasta(id)).alteracoes.at(-1).de, antes);
});

test('fase 2: anotar e remarcar em lote, com quem fez sendo a pessoa logada', async () => {
  const ids = ['2026-001-joana', '2026-008-francisca'];
  assert.equal((await acao('recepcao', { acao: 'anotar', casos: ids, texto: 'Cliente ligou (fictício).', por: 'Outra pessoa' })).status, 200);
  for (const id of ids) assert.deepEqual(lerCaso(pasta(id)).anotacoes.at(-1).por, 'Atendente (fictício)');
  assert.equal((await acao('recepcao', { acao: 'remarcar', casos: ids, data: '31/12/2026' })).status, 400);
  const r = await acao('recepcao', { acao: 'remarcar', casos: [...ids, '2026-021-antonio'], data: '2026-12-30' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpo.resultado.sem_acao, ['2026-021-antonio']);
  for (const id of ids) assert.equal(lerCaso(pasta(id)).proxima_acao.data, '2026-12-30');
  assert.equal((await acao('recepcao', { acao: 'anotar', casos: ['../../etc'], texto: 'x' })).status, 400);
});

test('fase 2: o log diz a ação, não o conteúdo', () => {
  const tudo = logs.join('\n');
  assert.match(tudo, /POST \/api\/acao aprovar 200 advogada/);
  assert.match(tudo, /POST \/api\/acao aprovar 403 recepcao/);
  assert.doesNotMatch(tudo, /Cliente ligou|nascimento|garantido|fictício|2026-0\d\d-/);
});

test('agenda: confirmar data da vigia, aviso ao cliente e realizado, pelo adv agenda', async () => {
  const { agenda } = await painel();
  const aud = agenda.find((e) => e.a_confirmar);
  assert.ok(aud, 'a demonstração tem compromisso a confirmar');
  assert.equal((await acao('recepcao', { acao: 'agenda', sub: 'confirmar', caso: aud.caso, data: aud.data, tipo: aud.tipo_id })).status, 200);
  const doCaso = () => lerCaso(pasta(aud.caso)).agenda.find((e) => e.data === aud.data && e.tipo === aud.tipo_id);
  assert.equal(doCaso().a_confirmar, false);
  assert.equal(doCaso().confirmado_por, 'Atendente (fictício)');
  const dirce = agenda.find((e) => e.caso === '2026-020-dirce');
  assert.equal((await acao('recepcao', { acao: 'agenda', sub: 'avisado', caso: dirce.caso, data: dirce.data, tipo: dirce.tipo_id, quando: '1d' })).status, 200);
  assert.equal(lerCaso(pasta('2026-020-dirce')).agenda[0].avisado_1d, true);
  assert.equal((await acao('recepcao', { acao: 'agenda', sub: 'avisado', caso: dirce.caso, data: dirce.data, tipo: dirce.tipo_id, quando: '3d' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'agenda', sub: 'feito', caso: dirce.caso, data: dirce.data, tipo: 'tipo_inventado' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'agenda', sub: 'feito', caso: dirce.caso, data: dirce.data, tipo: dirce.tipo_id })).status, 200);
  assert.ok(!(await painel()).agenda.some((e) => e.caso === dirce.caso && e.data === dirce.data), 'realizado sai da agenda');
});

test('prazo: conferir e cumprir com protocolo, com quem fez sendo a pessoa logada', async () => {
  const { prazos } = await painel();
  const rosa = prazos.find((p) => !p.conferido);
  assert.equal((await acao('advogada', { acao: 'prazo', sub: 'conferir', caso: rosa.caso, descricao: rosa.descricao })).status, 200);
  assert.equal(lerCaso(pasta(rosa.caso)).prazos.find((p) => p.descricao === rosa.descricao).conferido_por, ADVOGADA);
  assert.equal((await acao('advogada', { acao: 'prazo', sub: 'cumprir', caso: rosa.caso, descricao: rosa.descricao, protocolo: '123456 (fictício)' })).status, 200);
  const p = lerCaso(pasta(rosa.caso)).prazos.find((x) => x.descricao === rosa.descricao);
  assert.equal(p.cumprido, true);
  assert.equal(p.protocolo, '123456 (fictício)');
  assert.equal((await acao('advogada', { acao: 'prazo', sub: 'cumprir', caso: rosa.caso, descricao: 'prazo que não existe' })).status, 409);
});

test('Google Agenda: a prévia não sai da máquina; enviar só a advogada', async () => {
  const r = await acao('recepcao', { acao: 'google', sub: 'previa' });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.resultado.confirmado, false);
  assert.ok(r.corpo.resultado.plano.every((x) => !/CPF|\d{3}\.\d{3}/.test(x.titulo)));
  assert.equal((await acao('recepcao', { acao: 'google', sub: 'enviar' })).status, 403);
});

test('produção, agenda e prazos servidos batem com o adv', async () => {
  const real = JSON.parse(execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'painel', '--web', '--escritorio', ESC, '--json'], { encoding: 'utf8' }));
  const d = await painel();
  assert.equal(d.agenda.length, real.painel.agenda.length);
  assert.equal(d.prazos.length, real.painel.prazos.filter((p) => !p.cumprido).length);
  assert.deepEqual(d.producao.etapas.map((e) => [e.etapa, e.em_andamento]), real.producao.etapas.map((e) => [e.etapa, e.em_andamento]));
  assert.equal(d.producao.gargalo?.etapa, real.producao.gargalo?.etapa);
  assert.deepEqual(d.producao.atrasados.map((a) => a.caso), real.producao.atrasados.map((a) => a.caso));
});

test('mover etapa (item 102): o adv diz o que falta; portão sem decisão é recusado; voltar pede nota; quem moveu fica no histórico', async () => {
  const ex = await (await fetch(`${base}/api/exigencias?caso=2026-009-benedito&para=contratacao`, { headers: { Cookie: sessoes.recepcao.cookie } })).json();
  assert.match(ex.bloqueio, /não decidiu a viabilidade/);
  assert.equal(ex.portao, 1);
  const r1 = await acao('recepcao', { acao: 'etapa', caso: '2026-009-benedito', para: 'contratacao' });
  assert.equal(r1.status, 409);
  assert.equal(lerCaso(pasta('2026-009-benedito')).etapa, 'viabilidade');
  const livre = await (await fetch(`${base}/api/exigencias?caso=2026-020-dirce&para=triagem`, { headers: { Cookie: sessoes.recepcao.cookie } })).json();
  assert.equal(livre.bloqueio, null);
  const r2 = await acao('recepcao', { acao: 'etapa', caso: '2026-020-dirce', para: 'triagem', nota: 'consulta feita' });
  assert.equal(r2.status, 200, JSON.stringify(r2.corpo));
  const h = lerCaso(pasta('2026-020-dirce')).historico.at(-1);
  assert.deepEqual([h.de, h.para, h.por, h.nota], ['contato', 'triagem', 'Atendente (fictício)', 'consulta feita']);
  assert.equal((await acao('recepcao', { acao: 'etapa', caso: '2026-020-dirce', para: 'contato' })).status, 400); // voltar sem nota
  assert.equal((await acao('recepcao', { acao: 'etapa', caso: '2026-020-dirce', para: 'contato', nota: 'Desfeito' })).status, 200);
  assert.equal((await acao('recepcao', { acao: 'etapa', caso: '2026-020-dirce', para: 'encerrado' })).status, 400); // encerrar é pelo desfecho
  assert.equal((await acao('recepcao', { acao: 'etapa', caso: '2026-020-dirce', para: '../x' })).status, 400);
  assert.equal((await fetch(`${base}/api/exigencias?caso=2026-020-dirce&para=..`, { headers: { Cookie: sessoes.recepcao.cookie } })).status, 400);
});

test('pessoas no painel: só a advogada cadastra; a senha provisória não volta nem vai ao log; primeiro acesso cria a senha; travas', async () => {
  const SENHA_P = 'abcd-efgh-jkmn-pqrs';
  const logar = async (usuario, senha) => {
    const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario, senha }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
    return r.status === 303 ? r.headers.get('set-cookie').split(';')[0] : null;
  };
  assert.equal((await acao('recepcao', { acao: 'usuario_novo', login: 'maria.teste', nome: 'Maria (fictício)', papel: 'equipe', senha: SENHA_P })).status, 403);
  const n = await acao('advogada', { acao: 'usuario_novo', login: 'maria.teste', nome: 'Maria (fictício)', papel: 'equipe', senha: SENHA_P });
  assert.equal(n.status, 200, JSON.stringify(n.corpo));
  assert.doesNotMatch(JSON.stringify(n.corpo), new RegExp(SENHA_P));
  assert.doesNotMatch(logs.join('\n'), new RegExp(SENHA_P));
  const arq = readFileSync(join(ESC, '.painel-web', 'usuarios.json'), 'utf8');
  assert.doesNotMatch(arq, new RegExp(SENHA_P));
  assert.equal(JSON.parse(arq).find((u) => u.login === 'maria.teste').trocar_senha, true);
  assert.equal((await acao('advogada', { acao: 'usuario_novo', login: 'maria.teste', nome: 'Outra', papel: 'equipe', senha: SENHA_P })).status, 409);
  assert.equal((await acao('advogada', { acao: 'usuario_novo', login: 'x', nome: 'Curto', papel: 'equipe', senha: SENHA_P })).status, 400);
  assert.equal((await acao('advogada', { acao: 'usuario_novo', login: 'joao.teste', nome: 'João', papel: 'equipe', senha: 'curta' })).status, 400);
  // primeiro acesso: só a página da senha
  const ck = await logar('maria.teste', SENHA_P);
  assert.ok(ck);
  assert.equal((await fetch(`${base}/api/painel`, { headers: { Cookie: ck } })).status, 403);
  const raiz = await fetch(`${base}/`, { headers: { Cookie: ck }, redirect: 'manual' });
  assert.equal(raiz.headers.get('location'), '/trocar-senha');
  const pag = await (await fetch(`${base}/trocar-senha`, { headers: { Cookie: ck } })).text();
  const csrf = pag.match(/name="csrf" value="([0-9a-f]+)"/)[1];
  const trocar = (campos, c = csrf) => fetch(`${base}/trocar-senha`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ csrf: c, ...campos }), headers: { Cookie: ck, Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
  assert.equal((await trocar({ atual: SENHA_P, nova: 'uma frase longa nova', repetir: 'uma frase longa nova' }, 'errado')).status, 403);
  assert.equal((await trocar({ atual: 'errada-errada', nova: 'uma frase longa nova', repetir: 'uma frase longa nova' })).status, 400);
  assert.equal((await trocar({ atual: SENHA_P, nova: 'uma frase longa nova', repetir: 'outra coisa qualquer' })).status, 400);
  assert.equal((await trocar({ atual: SENHA_P, nova: 'uma frase longa nova', repetir: 'uma frase longa nova' })).status, 303);
  assert.equal((await fetch(`${base}/api/painel`, { headers: { Cookie: ck } })).status, 200);
  assert.equal(await logar('maria.teste', SENHA_P), null); // a provisória não vale mais
  // travas: a advogada não remove nem rebaixa a si mesma; é a única advogada
  assert.equal((await acao('advogada', { acao: 'usuario_remover', login: 'advogada' })).status, 400);
  assert.equal((await acao('advogada', { acao: 'usuario_papel', login: 'advogada', papel: 'equipe' })).status, 400);
  // mudar o papel derruba as sessões da pessoa
  assert.equal((await acao('advogada', { acao: 'usuario_papel', login: 'maria.teste', papel: 'advogada' })).status, 200);
  assert.equal((await fetch(`${base}/api/painel`, { headers: { Cookie: ck } })).status, 401);
  // redefinir: volta a pedir a senha no primeiro acesso
  assert.equal((await acao('advogada', { acao: 'usuario_senha', login: 'maria.teste', senha: 'nova-prov-isor-iaaa' })).status, 200);
  assert.equal(JSON.parse(readFileSync(join(ESC, '.painel-web', 'usuarios.json'), 'utf8')).find((u) => u.login === 'maria.teste').trocar_senha, true);
  // remover
  assert.equal((await acao('advogada', { acao: 'usuario_remover', login: 'maria.teste' })).status, 200);
  assert.equal(await logar('maria.teste', 'nova-prov-isor-iaaa'), null);
  const p = await painel();
  assert.ok(p.usuarios.every((u) => !('hash' in u) && !('sal' in u)));
});

test('pedido à equipe (item 101 B): fica no caso com quem pediu, aparece no painel e se cancela; método inventado é recusado', async () => {
  const r = await acao('recepcao', { acao: 'pedido', caso: '2026-002-damiana', metodo: 'acompanhar', texto: 'conferir a réplica' });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const ped = (await painel()).pedidos.find((p) => p.caso === '2026-002-damiana');
  assert.equal(ped.por, 'Atendente (fictício)');
  assert.equal(ped.metodo, 'acompanhar');
  assert.equal('para_sessao' in ped, false); // o caminho da pasta não vai para o navegador
  assert.equal((await acao('recepcao', { acao: 'pedido', caso: '2026-002-damiana', metodo: 'inventado' })).status, 409);
  assert.equal((await acao('recepcao', { acao: 'pedido_fechar', caso: '2026-002-damiana', id: ped.id, estado: 'cancelado' })).status, 200);
  assert.equal((await painel()).pedidos.some((p) => p.id === ped.id), false);
  assert.equal(lerCaso(pasta('2026-002-damiana')).pedidos.at(-1).estado, 'cancelado');
});


test('enviar ao cliente: só em conversa assumida; guardas pelo papel; fila do serviço com quem enviou; desfazer tira da fila', async () => {
  const { contatos } = await painel();
  const c = contatos.find((x) => x.nome.startsWith('Contato novo'));
  const estado = () => JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', c.id, 'estado.json'), 'utf8'));
  assert.equal((await acao('recepcao', { acao: 'enviar', contato: c.id, texto: 'Bom dia! Recebemos seus documentos.' })).status, 409); // sem assumir
  assert.equal((await acao('recepcao', { acao: 'whatsapp', sub: 'assumir', contato: c.id })).status, 200);
  assert.equal((await acao('recepcao', { acao: 'enviar', contato: c.id, texto: 'Os honorários são R$ 1.500.' })).status, 409); // equipe não fala de valor
  assert.equal((await acao('recepcao', { acao: 'enviar', contato: c.id, texto: 'Olá, [lacuna: nome]' })).status, 409);
  const ok = await acao('recepcao', { acao: 'enviar', contato: c.id, texto: 'Bom dia! Recebemos seus documentos.' });
  assert.equal(ok.status, 200, JSON.stringify(ok.corpo));
  const item = estado().envios_pendentes.at(-1);
  assert.deepEqual([item.tipo, item.aprovado_por, item.papel, item.texto], ['resposta', 'Atendente (fictício)', 'equipe', 'Bom dia! Recebemos seus documentos.']);
  assert.ok(Date.parse(item.liberar_em) - Date.parse(item.aprovado_em) >= 59_000, 'há 1 minuto para desfazer');
  const tela = (await painel()).contatos.find((x) => x.id === c.id);
  assert.equal(tela.envios.length, 1);
  // O número real do contato (procurar só "55" falhava ao acaso: um horário ou um código com 55 bastava).
  const numero = estado().numero;
  assert.match(numero, /^5500000000\d{3}$/);
  assert.equal(JSON.stringify(tela).includes(numero), false, 'sem número do cliente na tela');
  assert.doesNotMatch(JSON.stringify(tela), /5500000000\d{3}/, 'nem o de outro contato');
  // a advogada pode falar de valor, mas nunca prometer resultado; antes, toma a conversa (está com a recepção)
  assert.equal((await acao('advogada', { acao: 'enviar', contato: c.id, texto: 'A proposta é de R$ 1.500, como combinamos.' })).status, 409);
  assert.equal((await acao('advogada', { acao: 'whatsapp', sub: 'assumir', contato: c.id, forcar: true })).status, 200);
  assert.equal((await acao('advogada', { acao: 'enviar', contato: c.id, texto: 'A proposta é de R$ 1.500, como combinamos.' })).status, 200);
  assert.equal((await acao('advogada', { acao: 'enviar', contato: c.id, texto: 'Garantimos que o benefício sai.' })).status, 409);
  // desfazer
  assert.equal((await acao('recepcao', { acao: 'enviar_cancelar', contato: c.id, id: item.id })).status, 200);
  assert.equal(estado().envios_pendentes.some((x) => x.id === item.id), false);
  assert.doesNotMatch(logs.join('\n'), /Recebemos seus documentos/);
});

test('chaves: só a advogada e só no próprio computador; o valor vai ao arquivo 600 e não volta nem vai ao log', async () => {
  const VALOR = 'chave-de-teste-123abc';
  assert.equal((await acao('recepcao', { acao: 'chave', nome: 'ADV_DATAJUD_CHAVE', valor: VALOR })).status, 403);
  assert.equal((await acao('advogada', { acao: 'chave', nome: 'ADV_DATAJUD_CHAVE', valor: VALOR }, { cab: { 'X-Forwarded-For': '10.0.0.5' } })).status, 403); // atrás de proxy: não é local
  const r = await acao('advogada', { acao: 'chave', nome: 'ADV_DATAJUD_CHAVE', valor: VALOR });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.doesNotMatch(JSON.stringify(r.corpo), new RegExp(VALOR));
  assert.doesNotMatch(logs.join('\n'), new RegExp(VALOR));
  const arq = join(ESC, 'chaves', 'adv.env');
  assert.ok(existsSync(arq));
  assert.equal(statSync(arq).mode & 0o777, 0o600);
  assert.match(readFileSync(arq, 'utf8'), new RegExp(`^ADV_DATAJUD_CHAVE=${VALOR}$`, 'm'));
  assert.equal((await acao('advogada', { acao: 'chave', nome: 'NAO_EXISTE', valor: 'x' })).status, 409);
  assert.equal((await acao('advogada', { acao: 'chave', nome: 'ADV_DATAJUD_CHAVE', valor: 'a\nB=c' })).status, 400);
  const sit = await (await fetch(`${base}/api/chaves`, { headers: { Cookie: sessoes.advogada.cookie } })).json();
  assert.equal(sit.local, true);
  assert.doesNotMatch(JSON.stringify(sit), new RegExp(VALOR));
  assert.equal(sit.apis.flatMap((a) => a.variaveis).find((v) => v.nome === 'ADV_DATAJUD_CHAVE').preenchida, true);
  assert.equal(existsSync(join(TMP, 'home', 'segredos')), false);
});

test('agendar pelo painel e resolver pedindo a avaliação (com a avaliação ligada no escritório)', async () => {
  const { contatos } = await painel();
  const c = contatos.find((x) => x.nome.startsWith('Rosa'));
  const estado = () => JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', c.id, 'estado.json'), 'utf8'));
  assert.equal((await acao('recepcao', { acao: 'whatsapp', sub: 'assumir', contato: c.id })).status, 200);
  const quando = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const ag = await acao('recepcao', { acao: 'enviar', contato: c.id, texto: 'Lembrete: amanhã traga o RG.', quando });
  assert.equal(ag.status, 200, JSON.stringify(ag.corpo));
  assert.equal(ag.corpo.resultado.agendada, true);
  const it = estado().envios_pendentes.at(-1);
  assert.equal(it.agendada, true);
  assert.equal(it.liberar_em, quando);
  assert.equal((await acao('recepcao', { acao: 'enviar', contato: c.id, texto: 'x', quando: 'amanhã' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'enviar_cancelar', contato: c.id, id: it.id })).status, 200);
  // avaliação desligada: resolver não pede
  const r0 = await acao('recepcao', { acao: 'whatsapp', sub: 'resolver', contato: c.id, avaliar: true });
  assert.equal(r0.status, 200);
  assert.equal(r0.corpo.resultado.avaliacao, false);
  ADV_CLI('whatsapp', 'config', '--campo', 'avaliacao.pedir', '--valor', 'sim', '--escritorio', ESC);
  const r = await acao('recepcao', { acao: 'whatsapp', sub: 'resolver', contato: c.id, avaliar: true });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.resultado.avaliacao, Boolean(estado().avaliacao_pendente), 'pedida só com a janela aberta');
  assert.equal((await painel()).atendimento.avaliacao, true);
});

test('resolver com motivo (item 137): só da lista fechada; o relatório do atendimento chega ao painel sem número nem texto de mensagem', async () => {
  const { contatos } = await painel();
  const c = contatos.find((x) => x.nome.startsWith('José'));
  const estado = () => JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', c.id, 'estado.json'), 'utf8'));
  assert.equal((await acao('recepcao', { acao: 'whatsapp', sub: 'resolver', contato: c.id, motivo: 'inventado' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'whatsapp', sub: 'resolver', contato: c.id, motivo: '__proto__' })).status, 400);
  const r = await acao('recepcao', { acao: 'whatsapp', sub: 'resolver', contato: c.id, motivo: 'caso_aberto' });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.resultado.motivo, 'caso_aberto');
  assert.deepEqual([estado().resolucoes.at(-1).motivo, estado().resolucoes.at(-1).por], ['caso_aberto', 'Atendente (fictício)']);
  const d = await painel();
  const tela = d.contatos.find((x) => x.id === c.id);
  assert.equal(tela.resolucoes.at(-1).motivo, 'caso_aberto');
  const ra = d.relatorio_atendimento;
  assert.ok(ra && ra.chegadas.length === 7 && ra.chegadas.every((l) => l.length === 24));
  assert.ok(ra.chegadas.flat().reduce((t, n) => t + n, 0) > 0, 'a demonstração tem mensagens nos últimos 30 dias');
  assert.ok(ra.resolucoes.some((x) => x.contato === c.id && x.motivo === 'caso_aberto'));
  assert.ok(ra.eventos[c.id].some((x) => x.tipo === 'resolvida'));
  for (const k of ['primeira_resposta', 'resposta_pessoa', 'resolucao']) assert.deepEqual(Object.keys(ra.tempos[k]).sort(), ['media', 'n', 'p50', 'p75', 'p90', 'p95', 'pendentes'], k);
  assert.ok(ra.tempos.primeira_resposta.n > 0, 'a demonstração tem respostas da assistente');
  assert.doesNotMatch(JSON.stringify(ra), /5500000000\d{3}|Me explicaram|Recebemos/, 'sem número e sem texto das mensagens');
});

test('apagar contato a pedido (LGPD): só a advogada; prévia não apaga; sem a palavra APAGAR é recusado; o log não leva o id', async () => {
  const { contatos } = await painel();
  const c = contatos.find((x) => !x.caso) || contatos[0];
  const dir = join(ESC, 'atendimento', 'whatsapp', c.id);
  assert.ok(existsSync(dir));
  assert.equal((await acao('recepcao', { acao: 'contato_apagar', contato: c.id, confirmacao: 'APAGAR' })).status, 403);
  const pr = await acao('advogada', { acao: 'contato_apagar', contato: c.id, previa: true });
  assert.equal(pr.status, 200);
  assert.equal(pr.corpo.resultado.previa, true);
  assert.ok(pr.corpo.resultado.mensagens >= 0);
  assert.ok(existsSync(dir), 'a prévia não apaga');
  assert.equal((await acao('advogada', { acao: 'contato_apagar', contato: c.id, confirmacao: 'sim' })).status, 400);
  assert.ok(existsSync(dir));
  const r = await acao('advogada', { acao: 'contato_apagar', contato: c.id, confirmacao: 'apagar' });
  assert.equal(r.status, 200);
  assert.equal(existsSync(dir), false);
  assert.equal((await painel()).contatos.some((x) => x.id === c.id), false);
  assert.ok(!logs.join('\n').includes(c.id), 'o log diz a ação, não o contato');
});

test('cadastro do caso pelo painel: novo (equipe até a triagem; parecido pede "mesmo assim"), campos (contrato só a advogada; a tela recebe pessoais mascarados), arquivar e excluir', async () => {
  // Novo caso
  const novo = { acao: 'caso_novo', nome: 'Cadastro Teste (fictício)', beneficio: 'bpc_loas', fase: 'administrativa' };
  assert.equal((await acao('recepcao', { ...novo, etapa: 'estrategia' })).status, 403);
  assert.equal((await acao('recepcao', { ...novo, nome: '--confirmar' })).status, 400);
  assert.equal((await acao('recepcao', { ...novo, beneficio: 'inventado' })).status, 400);
  const r = await acao('recepcao', { ...novo, etapa: 'contato', telefone: '(82) 90000-1111' });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const id = r.corpo.resultado.caso;
  assert.equal(lerCaso(pasta(id)).criado_por, 'Atendente (fictício)');
  assert.equal((await acao('recepcao', { ...novo, etapa: 'contato' })).status, 409, 'parecido');
  const r2 = await acao('advogada', { ...novo, beneficio: 'revisao', etapa: 'estrategia', mesmo_assim: true });
  assert.equal(r2.status, 200);
  // Campos
  assert.equal((await acao('recepcao', { acao: 'caso_campos', caso: id, grupo: 'contrato', valores: { honorarios_percentual: '30' } })).status, 403);
  assert.equal((await acao('recepcao', { acao: 'caso_campos', caso: id, grupo: 'cliente', valores: { senha: 'x' } })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'caso_campos', caso: id, grupo: 'cliente', valores: { cpf: '529.982.247-25', profissao: 'agricultora', consentimento_lgpd: true } })).status, 200);
  const c = lerCaso(pasta(id));
  assert.equal(c.cliente.profissao, 'agricultora');
  assert.equal(c.cliente.consentimento_lgpd, true);
  assert.equal(c.alteracoes.find((a) => a.campo === 'cpf').por, 'Atendente (fictício)');
  // Lote B: a advogada vê os campos pessoais; a equipe continua com a máscara.
  const ficha = async (login) => (await fetch(`${base}/api/caso?id=${encodeURIComponent(id)}`, { headers: { Cookie: sessoes[login].cookie } })).json();
  const det = await ficha('recepcao');
  assert.equal(det.dados.cliente.cpf, '•••25');
  assert.equal(det.dados.cliente.nome, 'preenchido');
  assert.equal(det.dados.cliente.telefone, '•••11');
  assert.equal(det.dados.cliente.profissao, 'agricultora');
  assert.equal(det.dados_completos, false);
  assert.doesNotMatch(JSON.stringify(det), /529\.982|Cadastro Teste|90000/);
  const daAdvogada = await ficha('advogada');
  assert.equal(daAdvogada.dados_completos, true);
  assert.equal(daAdvogada.dados.cliente.cpf, '529.982.247-25');
  assert.equal(daAdvogada.dados.cliente.nome, 'Cadastro Teste (fictício)');
  // Arquivar e excluir
  assert.equal((await acao('recepcao', { acao: 'caso_arquivar', caso: id, motivo: 'teste' })).status, 403);
  assert.equal((await acao('advogada', { acao: 'caso_arquivar', caso: id })).status, 400, 'falta o motivo');
  assert.equal((await acao('advogada', { acao: 'caso_arquivar', caso: id, motivo: 'desistiu' })).status, 200);
  const p = await painel();
  assert.equal(p.casos.some((x) => x.id === id), false);
  assert.equal(p.arquivados.find((x) => x.id === id).motivo, 'desistiu');
  assert.equal((await acao('advogada', { acao: 'caso_arquivar', caso: id, desfazer: true })).status, 200);
  assert.ok((await painel()).casos.some((x) => x.id === id));
  // Lote B: qualquer caso se exclui, para a lixeira; a prévia avisa o que vai junto.
  const pr = await acao('advogada', { acao: 'caso_excluir', caso: id, previa: true });
  assert.equal(pr.corpo.resultado.pode, true);
  assert.ok(Array.isArray(pr.corpo.resultado.avisos));
  const id2 = r2.corpo.resultado.caso;
  assert.equal((await acao('recepcao', { acao: 'caso_excluir', caso: id2, confirmacao: 'Cadastro' })).status, 403);
  assert.equal((await acao('advogada', { acao: 'caso_excluir', caso: id2, previa: true })).corpo.resultado.pode, true);
  const ex = await acao('advogada', { acao: 'caso_excluir', caso: id2, confirmacao: 'Cadastro' });
  assert.equal(ex.status, 200);
  assert.equal(existsSync(pasta(id2)), false);
  assert.ok(existsSync(join(ESC, 'lixeira', ex.corpo.resultado.lixeira, 'caso', 'caso.json')), 'foi para a lixeira');
});

test('editar, excluir e a lixeira pelo painel (Lote B): item pela impressão, documento, restaurar; apagar de vez só a advogada', async () => {
  const id = '2026-002-damiana';
  const ficha = async () => (await fetch(`${base}/api/caso?id=${id}`, { headers: { Cookie: sessoes.recepcao.cookie } })).json();
  await acao('recepcao', { acao: 'anotar', casos: [id], texto: 'Anotação para editar (fictício)' });
  const nota = (await ficha()).anotacoes.find((a) => a.texto === 'Anotação para editar (fictício)');
  assert.equal((await acao('recepcao', { acao: 'item_editar', caso: id, ...nota.item, chave: '0000000000', campos: { texto: 'x' } })).status >= 400, true, 'impressão errada');
  assert.equal((await acao('recepcao', { acao: 'item_editar', caso: id, ...nota.item, lista: 'caso', campos: { texto: 'x' } })).status, 400);
  const ed = await acao('recepcao', { acao: 'item_editar', caso: id, ...nota.item, campos: { texto: 'Anotação editada (fictício)' } });
  assert.equal(ed.status, 200, JSON.stringify(ed.corpo));
  const f2 = await ficha();
  const editada = f2.anotacoes.find((a) => a.texto === 'Anotação editada (fictício)');
  assert.ok(editada);
  assert.equal(f2.edicoes[0].campo, 'texto');
  const ex = await acao('recepcao', { acao: 'item_excluir', caso: id, ...editada.item, motivo: 'teste' });
  assert.equal(ex.status, 200, JSON.stringify(ex.corpo));
  const lx = await (await fetch(`${base}/api/lixeira`, { headers: { Cookie: sessoes.recepcao.cookie } })).json();
  const naLixeira = lx.itens.find((x) => x.id === ex.corpo.resultado.lixeira);
  assert.deepEqual([naLixeira.tipo, naLixeira.lista, naLixeira.resumo], ['item', 'anotacoes', 'Anotação editada (fictício)']);
  assert.equal(lx.pode_apagar, false);
  assert.equal((await acao('recepcao', { acao: 'lixeira_restaurar', id: naLixeira.id })).status, 200);
  assert.ok((await ficha()).anotacoes.some((a) => a.texto === 'Anotação editada (fictício)'), 'restaurada');
  // Documento: só dentro de documentos/; para a lixeira; apagar de vez só a advogada, com APAGAR.
  mkdirSync(join(pasta(id), 'documentos', '00-recebidos'), { recursive: true });
  writeFileSync(join(pasta(id), 'documentos', '00-recebidos', 'foto-teste.jpg'), 'foto fictícia');
  assert.equal((await acao('recepcao', { acao: 'documento', caso: id, op: 'excluir', arquivo: '../caso.json' })).status, 400);
  const rn = await acao('recepcao', { acao: 'documento', caso: id, op: 'renomear', arquivo: 'documentos/00-recebidos/foto-teste.jpg', nome: 'rg-frente' });
  assert.equal(rn.status, 200, JSON.stringify(rn.corpo));
  const dx = await acao('recepcao', { acao: 'documento', caso: id, op: 'excluir', arquivo: 'documentos/00-recebidos/rg-frente.jpg' });
  assert.equal(dx.status, 200, JSON.stringify(dx.corpo));
  assert.equal((await acao('recepcao', { acao: 'lixeira_apagar', id: dx.corpo.resultado.lixeira, confirmacao: 'APAGAR' })).status, 403);
  assert.equal((await acao('advogada', { acao: 'lixeira_apagar', id: dx.corpo.resultado.lixeira, confirmacao: 'apagar' })).status, 400);
  assert.equal((await acao('advogada', { acao: 'lixeira_apagar', id: dx.corpo.resultado.lixeira, confirmacao: 'APAGAR' })).status, 200);
  assert.equal(existsSync(join(ESC, 'lixeira', dx.corpo.resultado.lixeira)), false);
});

test('portões (Lote C): assumir pela tela mantém o portão na lista; devolver para uma pessoa da equipe solta a etapa', async () => {
  // O portão 3 foi assinado num teste acima: a revisão muda e ele volta a pedir decisão (hash novo).
  appendFileSync(join(pasta('2026-005-cicero'), 'adv', 'revisao.md'), '\nNota acrescentada depois da assinatura (fictício).\n');
  const a = await aprovacao('portao3:2026-005-cicero');
  assert.ok(a, 'o portão 3 volta a pedir decisão');
  assert.equal((await acao('recepcao', { acao: 'aprovar', id: a.id, decisao: 'assumir', hash: a.pacote })).status, 403);
  const ass = await acao('advogada', { acao: 'aprovar', id: a.id, decisao: 'assumir', hash: a.pacote });
  assert.equal(ass.status, 200, JSON.stringify(ass.corpo));
  const k = (await painel()).casos.find((x) => x.id === '2026-005-cicero');
  assert.equal(k.assumido.por, ADVOGADA);
  const depois = await aprovacao('portao3:2026-005-cicero');
  assert.ok(depois, 'assumir não é decisão final: o portão continua na lista');
  assert.equal(depois.assumido.por, ADVOGADA);
  const fora = await acao('advogada', { acao: 'devolver', id: a.id, motivo: 'rever o pedido', hash: a.pacote, para: 'pessoa', pessoa: 'Alguém de fora' });
  assert.equal(fora.status, 400);
  const r = await acao('advogada', { acao: 'devolver', id: a.id, motivo: 'rever o pedido', hash: a.pacote, para: 'pessoa', pessoa: 'Atendente (fictício)' });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.match(r.corpo.mensagem, /para Atendente/);
  const c = JSON.parse(readFileSync(join(pasta('2026-005-cicero'), 'caso.json'), 'utf8'));
  const p = c.pedidos.at(-1);
  assert.deepEqual([p.pessoa, p.origem, p.estado], ['Atendente (fictício)', 'devolucao', 'aberto']);
  assert.equal(c.assumido, undefined, 'devolver solta a etapa');
  assert.equal(await aprovacao('portao3:2026-005-cicero'), undefined, 'devolvido sai da lista até o arquivo mudar');
});

test('automações (Lote C): só a advogada liga e ajusta; os ajustes aparecem no painel', async () => {
  assert.equal((await acao('recepcao', { acao: 'automacoes_config', ligado: true })).status, 403);
  assert.equal((await acao('advogada', { acao: 'automacoes_config', gatilhos: { inventado: true } })).status, 400);
  assert.equal((await acao('advogada', { acao: 'automacoes_config', teto_dia_usd: -3 })).status, 400);
  assert.equal((await acao('advogada', { acao: 'automacoes_config' })).status, 400);
  const r = await acao('advogada', { acao: 'automacoes_config', ligado: true, gatilhos: { documentos: false }, teto_dia_usd: 12.5 });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const a = (await painel()).config.automacoes;
  assert.deepEqual([a.ligado, a.gatilhos.documentos, a.gatilhos.etapas, a.teto_dia_usd], [true, false, true, 12.5]);
  assert.equal(a.gatilhos_lista.length, 6);
  await acao('advogada', { acao: 'automacoes_config', ligado: false });
  assert.equal((await painel()).config.automacoes.ligado, false);
});

test('dados do escritório (Lote B): só a advogada lê e grava; o /api/painel continua sem eles', async () => {
  assert.equal((await fetch(`${base}/api/escritorio/dados`, { headers: { Cookie: sessoes.recepcao.cookie } })).status, 403);
  assert.equal((await acao('recepcao', { acao: 'ajuste_atendimento', campos: { 'contratado.cpf': '000.000.000-00' } })).status, 403);
  const r = await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'contratado.cpf': '000.111.222-33', 'escritorio.email': 'contato@exemplo.invalid' } });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const d = await (await fetch(`${base}/api/escritorio/dados`, { headers: { Cookie: sessoes.advogada.cookie } })).json();
  assert.equal(d.contratado.cpf, '000.111.222-33');
  assert.equal(d.escritorio.email, 'contato@exemplo.invalid');
  assert.doesNotMatch(JSON.stringify(await painel()), /000\.111\.222|contato@exemplo/);
});

test('modelos editáveis: só a advogada salva (rota com CSRF e origem), cria, etiqueta e arquiva; o do plugin fica intacto', async () => {
  const plugin = join(RAIZ, 'modelos', 'pecas', 'bpc', 'requerimento.md');
  const antes = readFileSync(plugin, 'utf8');
  const salvar = (login, corpo, cab = {}) => fetch(`${base}/api/modelo/salvar`, { method: 'POST', body: JSON.stringify(corpo), headers: { Cookie: sessoes[login].cookie, Origin: base, 'X-CSRF': sessoes[login].csrf, 'Content-Type': 'application/json', ...cab } });
  const lido = await (await fetch(`${base}/api/modelo?nome=bpc/requerimento`, { headers: { Cookie: sessoes.advogada.cookie } })).json();
  assert.equal(lido.origem, 'plugin');
  const texto = `${lido.texto}\nCláusula do escritório (fictício).\n`;
  assert.equal((await salvar('recepcao', { modelo: 'bpc/requerimento', texto })).status, 403);
  assert.equal((await salvar('advogada', { modelo: 'bpc/requerimento', texto }, { 'X-CSRF': 'errado' })).status, 403);
  assert.equal((await salvar('advogada', { modelo: 'bpc/requerimento', texto }, { Origin: 'http://outro.exemplo' })).status, 403);
  assert.equal((await salvar('advogada', { modelo: '../fora', texto })).status, 400);
  const r = await salvar('advogada', { modelo: 'bpc/requerimento', texto });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).resultado.origem, 'alterado');
  assert.equal(readFileSync(plugin, 'utf8'), antes, 'o modelo do plugin não muda');
  assert.match(readFileSync(join(ESC, 'modelos', 'bpc', 'requerimento.md'), 'utf8'), /Cláusula do escritório \(fictício\)/);
  assert.equal((await (await fetch(`${base}/api/modelo?nome=bpc/requerimento`, { headers: { Cookie: sessoes.advogada.cookie } })).json()).origem, 'alterado');
  assert.equal((await acao('recepcao', { acao: 'modelo_novo', nome: 'Termo (fictício)' })).status, 403);
  const novo = await acao('advogada', { acao: 'modelo_novo', nome: 'Termo (fictício)', de: 'bpc/requerimento' });
  assert.equal(novo.status, 200, JSON.stringify(novo.corpo));
  assert.equal(novo.corpo.resultado.modelo, 'escritorio/termo-ficticio');
  assert.equal((await acao('advogada', { acao: 'modelo_etiquetas', modelo: 'escritorio/termo-ficticio', etiquetas: ['BPC'] })).status, 200);
  assert.equal((await acao('advogada', { acao: 'modelo_arquivar', modelo: 'documentos/contrato-honorarios' })).status, 409, 'documento do pacote não se arquiva');
  assert.equal((await acao('advogada', { acao: 'modelo_arquivar', modelo: 'escritorio/termo-ficticio' })).status, 200);
  const d = (await painel()).modelos_detalhe.find((m) => m.id === 'escritorio/termo-ficticio');
  assert.deepEqual([d.origem, d.etiquetas, d.arquivado], ['escritorio', ['BPC'], true]);
  assert.equal((await acao('advogada', { acao: 'modelo_original', modelo: 'bpc/requerimento' })).status, 200);
  assert.equal((await painel()).modelos_detalhe.find((m) => m.id === 'bpc/requerimento').origem, 'plugin');
  assert.ok(!logs.some((l) => l.includes('Cláusula do escritório')), 'o log não leva o texto do modelo');
});

test('copiar virou rodar: agendar, lançar prazo, gerar pacote, prévia do ZapSign, peça nova, simular e rotina, pelo adv e por quem está logado', async () => {
  // Compromisso novo (equipe).
  const ag = await acao('recepcao', { acao: 'agenda_novo', caso: '2026-011-rosa', tipo: 'atendimento', data: '2026-12-20', hora: '14:30', local: 'Escritório (fictício)' });
  assert.equal(ag.status, 200, JSON.stringify(ag.corpo));
  assert.ok((lerCaso(pasta('2026-011-rosa')).agenda || []).some((x) => x.data === '2026-12-20' && x.hora === '14:30'));
  assert.equal((await acao('recepcao', { acao: 'agenda_novo', caso: '2026-011-rosa', tipo: 'inventado', data: '2026-12-20' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'agenda_novo', caso: '../fora', tipo: 'atendimento', data: '2026-12-20' })).status, 400);
  // Prazo num clique: o vencimento é o do adv prazo, e o prazo fica a conferir.
  const pz = await acao('recepcao', { acao: 'prazo_lancar', caso: '2026-011-rosa', intimacao: '2026-12-01', tipo: 'replica', descricao: 'Réplica (fictício)' });
  assert.equal(pz.status, 200, JSON.stringify(pz.corpo));
  const conta = JSON.parse(ADV_CLI('prazo', '--intimacao', '2026-12-01', '--tipo', 'replica', '--justica', 'federal', '--json'));
  assert.equal(pz.corpo.resultado.vencimento, conta.vencimento);
  const lancado = lerCaso(pasta('2026-011-rosa')).prazos.find((p) => p.descricao === 'Réplica (fictício)');
  assert.equal(lancado.vencimento, conta.vencimento);
  assert.ok(!lancado.conferido_por, 'fica a conferir');
  assert.equal((await acao('recepcao', { acao: 'prazo_lancar', caso: '2026-011-rosa', intimacao: '2026-12-01', dias: 900, contagem: 'uteis', descricao: 'x' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'prazo_lancar', caso: '2026-011-rosa', intimacao: '2026-12-01', tipo: 'inventado', descricao: 'x' })).status, 400);
  // Pacote de contratação gerado pela equipe: na Triagem, fica na pasta e a mensagem diz quando entra nas Aprovações.
  const pc = await acao('recepcao', { acao: 'contratacao_gerar', caso: '2026-011-rosa' });
  assert.equal(pc.status, 200, JSON.stringify(pc.corpo));
  assert.equal(pc.corpo.resultado.nas_aprovacoes, false);
  assert.match(pc.corpo.mensagem, /quando o caso chegar à Contratação/);
  assert.ok(readdirSync(join(pasta('2026-011-rosa'), 'adv', 'contratos')).some((f) => /^contrato-honorarios-/.test(f)));
  // Prévia do ZapSign (pacote do José, aprovado no teste da Idempotency-Key): sem nome de quem assina. Sem o cadastro
  // de quem assina, o adv recusa com a frase para a tela; o teste completa o cadastro (fictício) direto no caso.
  const r0 = await acao('recepcao', { acao: 'assinatura_preparar', caso: '2026-012-jose' });
  assert.deepEqual([r0.status, r0.corpo.message], [409, 'Signatário sem nome']);
  const arqJose = join(pasta('2026-012-jose'), 'caso.json');
  const cj = JSON.parse(readFileSync(arqJose, 'utf8'));
  cj.cliente = { ...cj.cliente, nome: 'José Ribamar Teste Fictício', cpf: '529.982.247-25', email: 'jose@exemplo.invalid', telefone: '5582900000000' };
  writeFileSync(arqJose, JSON.stringify(cj, null, 2));
  const pv = await acao('recepcao', { acao: 'assinatura_preparar', caso: '2026-012-jose' });
  assert.equal(pv.status, 200, JSON.stringify(pv.corpo));
  assert.ok(pv.corpo.resultado.documentos.length >= 4 && pv.corpo.resultado.documentos.every((d) => Object.keys(d).join() === 'nome,assinantes'));
  assert.ok(!JSON.stringify(pv.corpo).includes('Ribamar Teste'), 'o nome do cliente não vai para a tela');
  assert.equal((await acao('recepcao', { acao: 'assinatura_preparar', caso: '2026-011-rosa' })).status, 409, 'sem pacote aprovado, o adv recusa');
  // Peça nova a partir de um modelo.
  const pn = await acao('recepcao', { acao: 'peca_nova', caso: '2026-005-cicero', modelo: 'bpc/requerimento' });
  assert.equal(pn.status, 200, JSON.stringify(pn.corpo));
  assert.match(pn.corpo.resultado.arquivo, /requerimento/);
  assert.equal((await acao('recepcao', { acao: 'peca_nova', caso: '2026-005-cicero', modelo: '../../etc' })).status, 400);
  // Simular: sem os dados do escritório o adv recusa; com eles, responde e não deixa contato "Simulação".
  const sem = await acao('recepcao', { acao: 'simular', texto: 'Oi (fictício)' });
  assert.equal(sem.status, 409);
  assert.match(sem.corpo.message, /^Falta preencher em Ajustes › Atendimento \(WhatsApp\): escritorio\.nome/);
  assert.ok(!sem.corpo.message.includes(ESC), 'sem caminho do servidor na tela');
  assert.equal((await acao('advogada', { acao: 'ajuste_atendimento', campos: { 'escritorio.nome': 'Escritório (fictício)', 'escritorio.advogada': 'Dra. Teste (fictício)', 'escritorio.cidade_uf': 'Maceió/AL' } })).status, 200);
  const antes = JSON.parse(ADV_CLI('whatsapp', 'contatos', '--escritorio', ESC, '--json')).length;
  const sm = await acao('recepcao', { acao: 'simular', texto: 'Oi, minha mãe tem 70 anos (fictício)' });
  assert.equal(sm.status, 200, JSON.stringify(sm.corpo));
  assert.ok(sm.corpo.resultado.enviar.length >= 1);
  assert.equal(JSON.parse(ADV_CLI('whatsapp', 'contatos', '--escritorio', ESC, '--json')).length, antes, 'a simulação não grava contato');
  // Rotina agora: só a advogada, só as da lista.
  assert.equal((await acao('recepcao', { acao: 'rotina_rodar', rotina: 'prazos' })).status, 403);
  assert.equal((await acao('advogada', { acao: 'rotina_rodar', rotina: 'rm' })).status, 400);
  const rt = await acao('advogada', { acao: 'rotina_rodar', rotina: 'prazos' });
  assert.equal(rt.status, 200, JSON.stringify(rt.corpo));
});

test('onda 1: desfecho encerra caso, caso_processo vincula CNJ, organizar e lote executam pelo painel, assinatura_enviar exige papel e confirmação', async () => {
  // caso_processo: valida CNJ e vincula no caso.json
  assert.equal((await acao('recepcao', { acao: 'caso_processo', caso: '2026-011-rosa', tipo: 'judicial', numero: '123' })).status, 400);
  const proc = await acao('recepcao', { acao: 'caso_processo', caso: '2026-011-rosa', tipo: 'judicial', numero: '0000001-54.2026.4.05.8000' });
  assert.equal(proc.status, 200, JSON.stringify(proc.corpo));
  assert.ok((lerCaso(pasta('2026-011-rosa')).processos || []).some((p) => p.numero === '0000001-54.2026.4.05.8000'));

  // lote: documentos e resumo em lote; recusa subcomando desconhecido
  assert.equal((await acao('recepcao', { acao: 'lote', sub: 'apagar', casos: ['2026-011-rosa'] })).status, 400);
  const lt = await acao('recepcao', { acao: 'lote', sub: 'resumo', casos: ['2026-011-rosa'] });
  assert.equal(lt.status, 200, JSON.stringify(lt.corpo));
  assert.equal(lt.corpo.resultado.feitos, 1);

  // organizar: roda adv organizar --escritorio sem erro
  const org = await acao('recepcao', { acao: 'organizar' });
  assert.equal(org.status, 200, JSON.stringify(org.corpo));

  // assinatura_enviar: só advogada (403 equipe) e exige confirmar === true
  assert.equal((await acao('recepcao', { acao: 'assinatura_enviar', caso: '2026-012-jose', confirmar: true })).status, 403);
  assert.equal((await acao('advogada', { acao: 'assinatura_enviar', caso: '2026-012-jose', confirmar: false })).status, 400);
  // Sem ZAPSIGN_API_TOKEN no arquivo de chaves de teste, adv assinatura enviar/status recusa com 409 sem derrubar o servidor
  const envSemChave = await acao('advogada', { acao: 'assinatura_enviar', caso: '2026-012-jose', confirmar: true });
  assert.equal(envSemChave.status, 409);
  const stZap = await acao('recepcao', { acao: 'assinatura_status', caso: '2026-012-jose' });
  assert.equal(stZap.status, 409);
  assert.match(stZap.corpo.message, /Nada foi enviado/);

  // desfecho: valida resultado, grava desfecho e move para encerrado
  assert.equal((await acao('recepcao', { acao: 'desfecho', caso: '2026-005-cicero', resultado: 'inventado' })).status, 400);
  const desf = await acao('recepcao', { acao: 'desfecho', caso: '2026-005-cicero', resultado: 'procedente', em: '2026-12-04', valor: '18500.50', nota: 'Sentença procedente (fictício)' });
  assert.equal(desf.status, 200, JSON.stringify(desf.corpo));
  const cEnc = lerCaso(pasta('2026-005-cicero'));
  assert.equal(cEnc.etapa, 'encerrado');
  assert.equal(cEnc.desfecho.resultado, 'procedente');
  assert.equal(cEnc.desfecho.valor, 18500.5);
});

test('Intimação sem caso: a equipe liga a um caso pelo painel, com prazo provisório e sem repetir', async () => {
  const id = '2026-021-antonio';
  assert.equal((await acao('recepcao', { acao: 'intimacao_ligar', intimacao: '../x', caso: id })).status, 400);
  const r = await acao('recepcao', { acao: 'intimacao_ligar', intimacao: 'demo-sem-caso', caso: id });
  assert.equal(r.status, 200);
  const k = lerCaso(pasta(id));
  assert.ok(k.prazos.some((p) => p.intimacao_id === 'demo-sem-caso' && p.provisorio));
  assert.ok(k.anotacoes.some((a) => a.tipo === 'intimacao' && a.por === 'Atendente (fictício)'));
  assert.notEqual((await acao('recepcao', { acao: 'intimacao_ligar', intimacao: 'demo-sem-caso', caso: id })).status, 200, 'não liga duas vezes');
});

test('Recusa por papel diz o que só a advogada faz naquela ação (não "aprova, decide e devolve" para tudo)', async () => {
  const msg = async (corpo) => { const r = await acao('recepcao', corpo); assert.equal(r.status, 403); return JSON.stringify(r.corpo); };
  assert.match(await msg({ acao: 'caso_excluir', caso: '2026-021-antonio', confirmacao: 'x' }), /Só a advogada exclui um caso/);
  assert.match(await msg({ acao: 'rotina_rodar', rotina: 'backup' }), /Só a advogada manda rodar uma rotina/);
  assert.match(await msg({ acao: 'ajuste_escritorio', campos: { nome: 'x' } }), /Só a advogada muda os ajustes do escritório/);
  assert.match(await msg({ acao: 'modelo_novo', nome: 'x' }), /Só a advogada cria e muda os modelos de peça/);
});

test('várias pessoas: conversa assumida é de quem assumiu; outra da equipe é recusada; a advogada toma confirmando', async () => {
  const lista = (await painel()).contatos.filter((x) => x.estado !== 'equipe');
  const c = lista.at(-1);
  const estado = () => JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', c.id, 'estado.json'), 'utf8'));
  const wa = (login, sub, extra = {}) => acao(login, { acao: 'whatsapp', sub, contato: c.id, ...extra });
  assert.equal((await wa('recepcao', 'assumir')).status, 200);
  assert.equal(estado().controle.por, 'Atendente (fictício)');
  const visto = (await painel()).contatos.find((x) => x.id === c.id);
  assert.equal(visto.com, 'Atendente (fictício)');
  assert.equal(visto.com_dono, true);
  assert.ok(visto.com_desde);
  // Outra pessoa da equipe: não assume, não devolve, não resolve, não envia; a mensagem diz com quem está.
  for (const [sub, extra] of [['assumir'], ['devolver'], ['resolver'], ['enviar', { texto: 'oi (fictício)' }]]) {
    const r = await acao('estagiaria', { acao: sub === 'enviar' ? 'enviar' : 'whatsapp', ...(sub === 'enviar' ? {} : { sub }), contato: c.id, ...extra });
    assert.equal(r.status, 409, sub);
    assert.equal(r.corpo.code, 'com_outra', sub);
    assert.match(r.corpo.message, /está com Atendente \(fictício\) desde \d\d:\d\d/, sub);
  }
  // A equipe não toma nem com forcar; a advogada sem forcar também é avisada.
  assert.equal((await wa('estagiaria', 'assumir', { forcar: true })).status, 409);
  const sem = await wa('advogada', 'assumir');
  assert.equal(sem.status, 409);
  assert.match(sem.corpo.message, /tome a conversa/);
  assert.equal(estado().controle.por, 'Atendente (fictício)', 'nada mudou com as recusas');
  // A advogada toma: fica com ela e registra de quem tomou; quem estava antes passa a ser recusada.
  const tomou = await wa('advogada', 'assumir', { forcar: true });
  assert.equal(tomou.status, 200);
  assert.match(tomou.corpo.mensagem, /tomada/);
  assert.equal(estado().controle.por, ADVOGADA);
  assert.equal(estado().controle.tomada_de, 'Atendente (fictício)');
  assert.equal((await wa('recepcao', 'devolver')).status, 409);
  // Quem está com a conversa devolve; aí qualquer um assume de novo.
  assert.equal((await wa('advogada', 'devolver')).status, 200);
  assert.equal(estado().controle, undefined);
  assert.equal((await wa('estagiaria', 'assumir')).status, 200);
  assert.equal((await wa('estagiaria', 'devolver')).status, 200);
});

test('várias pessoas: o comando também recusa (segunda barreira, mesmo fora do painel)', () => {
  const c = JSON.parse(ADV_CLI('whatsapp', 'contatos', '--escritorio', ESC, '--json')).at(0);
  ADV_CLI('whatsapp', 'assumir', '--contato', c.id, '--por', 'Atendente (fictício)', '--escritorio', ESC);
  assert.throws(() => execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'whatsapp', 'devolver', '--contato', c.id, '--por', 'Estagiária (fictício)', '--escritorio', ESC], { encoding: 'utf8', stdio: 'pipe' }),
    (e) => /está com Atendente \(fictício\)/.test(String(e.stderr)));
  ADV_CLI('whatsapp', 'devolver', '--contato', c.id, '--por', 'Atendente (fictício)', '--escritorio', ESC);
});

test('Lote 4: proposta individual pelo painel (só a advogada, prévia com o hash, hash diferente recusa) e mudar fase', async () => {
  const { contatos } = await painel();
  const c = contatos[0];
  const textoP = 'Os honorários são 30% dos atrasados, só se o benefício sair.\nContrato digital, assinado pelo celular.';
  assert.equal((await acao('recepcao', { acao: 'whatsapp_aprovar', contato: c.id, tipo: 'proposta', texto: textoP, previa: true })).status, 403);
  const pr = await acao('advogada', { acao: 'whatsapp_aprovar', contato: c.id, tipo: 'proposta', texto: textoP, previa: true });
  assert.equal(pr.status, 200);
  assert.equal(pr.corpo.resultado.texto, textoP, 'as quebras de linha ficam');
  assert.equal(pr.corpo.resultado.sha256, sha256(Buffer.from(textoP)));
  const est = () => JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', c.id, 'estado.json'), 'utf8'));
  assert.ok(!est().proposta || est().proposta.texto !== textoP, 'a prévia não aprova');
  assert.equal((await acao('advogada', { acao: 'whatsapp_aprovar', contato: c.id, tipo: 'proposta', texto: `${textoP} mudou`, hash: pr.corpo.resultado.sha256 })).status, 409);
  const ok = await acao('advogada', { acao: 'whatsapp_aprovar', contato: c.id, tipo: 'proposta', texto: textoP, hash: pr.corpo.resultado.sha256 });
  assert.equal(ok.status, 200, JSON.stringify(ok.corpo));
  assert.equal(est().proposta.texto, textoP);
  assert.equal(est().proposta.aprovado_por, ADVOGADA);
  assert.ok(est().envios_pendentes.some((i) => i.tipo === 'proposta' && i.sha256 === pr.corpo.resultado.sha256));
  // Promessa de resultado é recusada pelo adv (as mesmas guardas do terminal).
  const ruim = 'Com certeza você vai ganhar, é garantido.';
  const pr2 = await acao('advogada', { acao: 'whatsapp_aprovar', contato: c.id, tipo: 'proposta', texto: ruim, previa: true });
  assert.notEqual((await acao('advogada', { acao: 'whatsapp_aprovar', contato: c.id, tipo: 'proposta', texto: ruim, hash: pr2.corpo.resultado.sha256 })).status, 200);
  // Mudar fase: equipe pode, fase fora da lista não; fica quem mudou.
  assert.equal((await acao('recepcao', { acao: 'whatsapp_fase', contato: c.id, fase: 'inventada' })).status, 400);
  assert.equal((await acao('recepcao', { acao: 'whatsapp_fase', contato: c.id, fase: 'contrato' })).status, 200);
  assert.equal(est().fase, 'contrato');
  assert.equal(est().fases.at(-1).por, 'Atendente (fictício)');
});
