// Lote 0.143.0 do LíderHub (itens 306 a 355, ref 34): configurações, ajustes e contratos. Diálogos que não se
// empilham, erro embaixo do campo, aviso de saída, versão do servidor e da tela, Integrações em abas com painel,
// Pessoas com desativar e último acesso, aparelhos, Atendimento em abas, Uso de IA por período e origem, Contratos
// com painel e filtros, Mensagens prontas sem Markdown nem comando. Valores fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { gravarUsuario, lerUsuarios } from '../../painel-web/servidor/acesso.mjs';
import { medirIa } from '../../ferramentas/lib/escritorio/indicadores.mjs';
import { fonteDoServidor } from '../dados/fonte-do-painel.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');
const ctx = {};
vm.runInNewContext(ler('painel-web/publico/util.js'), ctx);
const U = ctx.AdvUtil;
const APP = ler('painel-web/publico/app.js');
const CSS = ler('painel-web/publico/estilo.css');

test('itens 306 e 307: diálogos com id único e fechados ao mudar de tela (menos alerta, com mudança ou marcado para ficar)', () => {
  assert.match(APP, /HTMLDialogElement\.prototype\.showModal = function \(\)/);
  assert.match(APP, /const novo = `\$\{id\}-\$\{\+\+nDialogo\}`/);
  assert.match(APP, /d\.getAttribute\('role'\) === 'alertdialog' \|\| d\.hasAttribute\('data-fica'\) \|\| d\.querySelector\('dialog\[open\]'\) \|\| dialogoMudou\(d\)/);
  assert.match(APP, /dialog\[open\]\[data-guarda-saida\]/, 'a pergunta de saída não se empilha');
});

test('item 308: o interruptor do celular é pílula (a regra do celular vence a base)', () => {
  assert.match(CSS, /:root \[data-slot="switch"\] \{ width: 44px; height: 26px; min-height: 0; \}/);
  assert.match(CSS, /:root \[data-slot="switch"\]\[aria-checked="true"\] \[data-slot="switch-thumb"\] \{ transform: translateX\(18px\); \}/);
});

test('item 310: erro em português embaixo do campo, com aria-invalid e aria-describedby', () => {
  assert.match(APP, /function mensagemDoCampo\(c\)/);
  assert.match(APP, /if \(v\.valueMissing\) return c\.type === 'checkbox' \? 'Marque para continuar\.' : `Preencha \$\{nome\}\.`/);
  assert.match(APP, /c\.setAttribute\('aria-invalid', 'true'\)/);
  assert.match(APP, /document\.addEventListener\('invalid', \(e\) => \{ const c = e\.target; if \(!campoDeDialogo\(c\)\) return; e\.preventDefault\(\)/);
  assert.match(CSS, /dialog \[aria-invalid="true"\] \{ border-color: var\(--urgente-ink\)/);
});

test('item 311: aviso do navegador ao sair de Ajustes com mudança', () => {
  assert.match(APP, /window\.addEventListener\('beforeunload', \(e\) => \{ if \(ajusteSujo\(\)\) e\.preventDefault\(\); \}\)/);
  assert.match(APP, /E\.metasMudadas > 0\)\)\n?\s*\|\| \[\.\.\.document\.querySelectorAll\('dialog\[open\]\[data-slot="painel-ajuste"\]'\)\]\.some\(\(d\) => dialogoMudou\(d\)\)/);
});

test('itens 313 a 315 e 336: largura única, [Ajuda] em toda página e comandos só da advogada e fora do celular', () => {
  assert.match(CSS, /\[data-slot="conteudo"\], \[data-slot="settings-page"\] \{ scrollbar-gutter: stable; \}/);
  for (const p of ['conta', 'alertas', 'escritorio', 'pessoas', 'metas', 'atendimento', 'lia', 'integracoes', 'mcp', 'sobre']) assert.match(APP, new RegExp(`\\b${p}: \\['`), `ajuda de ${p}`);
  assert.match(APP, /const podeVerComandos = \(\) => !MODO_API \|\| SESSAO\?\.papel === 'advogada';/);
  assert.match(APP, /const b = botaoComandos\(\); b\.classList\.add\('so-largo'\)/);
  assert.match(APP, /pelo\.setAttribute\('data-so-comandos', ''\)/);
});

test('item 322: chaves com nome legível; o técnico fica na dica', () => {
  assert.equal(U.nomeChave('WHATSAPP_TOKEN'), 'Token de acesso da Meta');
  assert.equal(U.nomeChave('ANTHROPIC_API_KEY'), 'Chave da API do Claude');
  assert.equal(U.nomeChave('CHAVE_QUE_NAO_EXISTE'), 'CHAVE_QUE_NAO_EXISTE');
  for (const n of [...U.CHAVES_WHATSAPP, ...U.CHAVES_EVOLUTION]) assert.notEqual(U.nomeChave(n), n, `rótulo de ${n}`);
  assert.match(APP, /el\('strong', \{ title: faltam\.join\(', '\), text: `Falta conectar: \$\{faltam\.map\(nomeChave\)\.join\(', '\)\}` \}\)/);
});

test('itens 309 e 317 a 321 e 355: Integrações em abas, busca, cartão curto, painel do serviço e teste com a hora', () => {
  assert.match(APP, /\[\['servicos', 'Serviços', faltando\], \['chaves', 'Chaves', 0\]\]/);
  assert.match(APP, /placeholder: 'Buscar serviço'/);
  assert.match(APP, /function painelServico\(sv\)/);
  assert.match(APP, /'Como configurar a Meta'/);
  assert.match(APP, /'Como configurar a Evolution'/);
  assert.match(APP, /testado às \$\{hora\}/);
  assert.match(APP, /em: new Date\(\)\.toISOString\(\) \}/);
  assert.match(CSS, /\[data-slot="integracoes-grade"\] \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
});

test('item 312: o servidor manda a versão dos arquivos e a tela pede para religar quando difere', () => {
  assert.match(fonteDoServidor(), /versao: VERSAO, versao_arquivos: versaoNoDisco\(\)/);
  assert.match(APP, /VERSAO !== VERSAO_ARQUIVOS/);
  assert.match(APP, /O painel foi atualizado para \$\{VERSAO_ARQUIVOS\}: religue o servidor/);
});

test('itens 316 e 323 a 326: Atendimento em 5 abas, canais em tabela, motivos só leitura, prévia da avaliação e atalho das mensagens', () => {
  assert.match(APP, /const ABAS_AT = \[\['assistente', 'Assistente'\], \['roteiros', 'Roteiros e propostas'\], \['avisos', 'Avisos e avaliação'\], \['contrato', 'Contrato e canais'\], \['testar', 'Testar'\]\]/);
  assert.match(APP, /function secaoCanaisAtendimento\(\)/);
  assert.match(APP, /function secaoMotivosFechamento\(\)/);
  assert.match(APP, /'Prévia · como o cliente recebe'/);
  assert.match(APP, /href: '#\/atendimento\/mensagens' \}, icone\('arrow-right'\), 'Abrir'/);
});

test('item 341: medirIa devolve cada chamada (dia, modelo, agente) para escolher o período', () => {
  const casos = [{ id: 'a', ia: [{ em: '2026-11-10', agente: 'redator', modelo: 'opus', etapa: 'redacao' }, { em: '2026-12-01', agente: 'triagem', modelo: 'sonnet', etapa: 'triagem' }, { em: '2026-01-01', agente: 'redator', modelo: 'opus' }] }];
  const r = medirIa(casos, { desde: '2026-09-08', data: '2026-12-07' });
  assert.deepEqual(r.registros, [['2026-11-10', 'opus', 'redator'], ['2026-12-01', 'sonnet', 'triagem']]);
  // Resultado conhecido: nos últimos 7 dias (desde 30/11), só a chamada de 01/12.
  assert.equal(r.registros.filter(([em]) => em >= '2026-11-30').length, 1);
  assert.match(APP, /\[7, 30, 90\]\.map\(\(n\) =>/);
  assert.match(APP, /`#\/escritorio\/ia\$\{n === 30 \? '' : `\?periodo=\$\{n\}`\}`/);
  assert.match(APP, /const origemDoUso = \(x\) => \(x\.tipo === 'pedido' && x\.origem === 'automacao' \? 'automacao' : x\.tipo\)/);
});

test('itens 342 a 349: contrato em painel com o id na URL, período, ambiente, assinantes e histórico', () => {
  assert.match(APP, /location\.hash = `#\/documentos\/contratos\?id=\$\{encodeURIComponent\(c\.id\)\}`/);
  assert.match(APP, /function painelContrato\(c\)/);
  assert.match(APP, /\['mes-passado', 'Mês passado'\]/);
  assert.match(APP, /\['sandbox', `Teste \(/); // 07/12/2026: "Sandbox" virou "Teste" (jargão)
  assert.match(APP, /link vale até \$\{dataBR\(a\.prazo\)\}/);
  assert.match(APP, /'Ainda não abriu'/);
  // O nome de quem assina não vai para o caso nem para a tela: só o estado e quando abriu.
  const ass = ler('ferramentas/lib/escritorio/assinatura.mjs');
  assert.match(ass, /const signatarios = \(r\.signers \|\| \[\]\)\.map\(\(x\) => \(\{ status: String\(x\.status \|\| ''\), visto_em: String\(x\.last_view_at \|\| ''\) \}\)\)/);
  assert.doesNotMatch(ass.match(/const signatarios = [^\n]+/)[0], /name/);
  assert.match(ler('painel-web/servidor/modelo.mjs'), /signatarios: \(a\.signatarios \|\| \[\]\)\.map\(\(x\) => \(\{ status: String\(x\.status \|\| ''\), visto_em: String\(x\.visto_em \|\| ''\) \}\)\), prazo: a\.prazo \|\| ''/);
});

test('itens 350 a 352: prévia da mensagem sem Markdown, variáveis em fichas e "quando usar" sem comando', () => {
  const partes = U.partesDaPrevia('**Olá, {{cliente.nome}}!** Sua perícia é `amanhã`.\n> Traga os _documentos_.');
  assert.deepEqual(JSON.parse(JSON.stringify(partes)), [{ t: 'Olá, ' }, { v: 'cliente.nome', nome: 'nome do contato' }, { t: '! Sua perícia é amanhã. Traga os documentos.' }]);
  assert.ok(U.partesDaPrevia('x'.repeat(400), 50)[0].t.endsWith('…'), 'corta com reticências');
  const q = U.quandoSemComando('> Enviar ao marcar, 7 dias antes e 1 dia antes. Depois de enviar: `adv agenda avisado --quando 7d|1d`.');
  assert.doesNotMatch(q, /adv |`|^>/);
  assert.match(q, /Aviso enviado/);
  assert.match(APP, /'Copiar o texto'/);
  assert.match(APP, /'Ver inteira'/);
});

test('itens 353 e 354: rótulo inteiro no celular e selo de pendência na coluna de Ajustes', () => {
  assert.match(APP, /text: 'Com quem fica a bola' \}\)/);
  assert.match(APP, /function pendenciaAjuste\(id\)/);
  assert.match(APP, /icone: 'blocks', \.\.\.pendenciaAjuste\('integracoes'\)/);
});

test('itens 327 a 335 e 339: desativar sem apagar, último acesso, aparelhos e desconectar um (servidor de verdade)', async () => {
  const TMP = mkdtempSync(join(tmpdir(), 'adv-lote0143-'));
  const ESC = montarDemonstracao(join(TMP, 'escritorio'));
  const SENHA = 'senha-de-teste-123';
  process.env.HOME = join(TMP, 'home');
  await gravarUsuario(ESC, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: SENHA });
  await gravarUsuario(ESC, { login: 'recepcao', nome: 'Atendente (fictício)', papel: 'equipe', senha: SENHA });
  const servidor = criarServidor({ escritorio: ESC, log: () => {} });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const entrar = async (usuario, ua = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0') => {
    const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario, senha: SENHA }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': ua } });
    if (r.status !== 303 || !r.headers.get('set-cookie')) return null;
    const cookie = r.headers.get('set-cookie').split(';')[0];
    const p = await (await fetch(`${base}/api/painel`, { headers: { Cookie: cookie } })).json();
    return { cookie, csrf: p.sessao.csrf, p };
  };
  let k = 0;
  const acao = async (s, corpo) => {
    const r = await fetch(`${base}/api/acao`, { method: 'POST', body: JSON.stringify(corpo), headers: { Cookie: s.cookie, Origin: base, 'X-CSRF': s.csrf, 'Idempotency-Key': `lote0143-${Date.now()}-${k++}`, 'Content-Type': 'application/json' } });
    return { status: r.status, corpo: await r.json() };
  };
  try {
    const adv = await entrar('advogada');
    const rec = await entrar('recepcao');
    assert.ok(adv && rec);
    // 334: o login grava o último acesso; 331: o painel conta os aparelhos abertos de cada pessoa
    assert.ok(lerUsuarios(ESC).find((u) => u.login === 'recepcao').ultimo_acesso);
    const u0 = (await (await fetch(`${base}/api/painel`, { headers: { Cookie: adv.cookie } })).json()).dados.usuarios;
    assert.equal(u0.find((u) => u.login === 'recepcao').aparelhos, 1);
    assert.ok(u0.every((u) => !('hash' in u) && !('sal' in u)));
    // 312: a versão dos arquivos vem junto
    assert.equal(typeof adv.p.versao_arquivos, 'string');
    // 333: só a advogada desativa; ninguém desativa a si mesma
    assert.equal((await acao(rec, { acao: 'usuario_desativar', login: 'advogada' })).status, 403);
    assert.equal((await acao(adv, { acao: 'usuario_desativar', login: 'advogada' })).status, 400);
    const d = await acao(adv, { acao: 'usuario_desativar', login: 'recepcao' });
    assert.equal(d.status, 200, JSON.stringify(d.corpo));
    assert.equal((await fetch(`${base}/api/painel`, { headers: { Cookie: rec.cookie } })).status, 401, 'a sessão aberta cai na hora');
    assert.equal(await entrar('recepcao'), null, 'desativada não entra');
    const u1 = lerUsuarios(ESC).find((u) => u.login === 'recepcao');
    assert.ok(u1.desativado_em && u1.hash, 'o cadastro fica');
    const u2 = (await (await fetch(`${base}/api/painel`, { headers: { Cookie: adv.cookie } })).json()).dados.usuarios.find((u) => u.login === 'recepcao');
    assert.ok(u2.desativada_em);
    // reativar: entra de novo com a mesma senha
    assert.equal((await acao(adv, { acao: 'usuario_desativar', login: 'recepcao', desativar: false })).status, 200);
    assert.ok(await entrar('recepcao'));
    // 328: desconectar um aparelho da própria conta; este aparelho não sai por aqui
    const outra = await entrar('advogada', 'Mozilla/5.0 (Linux; Android 14) Chrome/140.0');
    const sg = await (await fetch(`${base}/api/conta/seguranca`, { headers: { Cookie: adv.cookie } })).json();
    const atual = sg.aparelhos.find((a) => a.atual);
    const celular = sg.aparelhos.find((a) => !a.atual && /Android/.test(a.aparelho));
    assert.ok(atual && celular);
    assert.equal((await acao(adv, { acao: 'conta_desconectar', id: atual.id })).status, 400);
    assert.equal((await acao(adv, { acao: 'conta_desconectar', id: 'zzzz' })).status, 400);
    assert.equal((await acao(adv, { acao: 'conta_desconectar', id: celular.id })).status, 200);
    assert.equal((await fetch(`${base}/api/painel`, { headers: { Cookie: outra.cookie } })).status, 401);
    assert.equal((await fetch(`${base}/api/painel`, { headers: { Cookie: adv.cookie } })).status, 200);
  } finally {
    servidor.close();
    rmSync(TMP, { recursive: true, force: true });
  }
});
