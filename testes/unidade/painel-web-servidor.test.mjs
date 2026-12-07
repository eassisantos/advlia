// Painel web, fase 1 (painel-web/servidor.mjs): os números servidos batem com o `adv painel`, só entra quem tem senha,
// CSRF e origem conferidos, ids de caminho barrados, nada de dado de cliente no log nem número de telefone na resposta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync, readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { criarServidor, CSP, conferirEscritorio, pedidoLocal } from '../../painel-web/servidor.mjs';
import { gravarUsuario, arquivoUsuarios, TENTATIVAS } from '../../painel-web/servidor/acesso.mjs';
import { extrasDoPainelWeb } from '../../ferramentas/lib/escritorio/painel-web.mjs';
import { ETAPAS } from '../../ferramentas/lib/escritorio/caso.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-painel-web-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
const SENHA = 'senha-de-teste-123';
const ADV = (...a) => JSON.parse(execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), ...a, '--json'], { encoding: 'utf8' }));
const REAL = ADV('painel', '--web', '--escritorio', ESC);

const logs = [];
let base;
let servidor;
test.before(async () => {
  await gravarUsuario(ESC, { login: 'advogada', nome: 'Advogada responsável (fictício)', papel: 'advogada', senha: SENHA });
  servidor = criarServidor({ escritorio: ESC, log: (l) => logs.push(l) });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
test.after(() => { servidor?.close(); rmSync(TMP, { recursive: true, force: true }); });

const pedir = (caminho, { metodo = 'GET', cookie = '', corpo, cab = {} } = {}) =>
  fetch(base + caminho, { method: metodo, redirect: 'manual', body: corpo, headers: { ...(cookie ? { Cookie: cookie } : {}), ...cab } });
async function entrar(senha = SENHA, cab = { Origin: base }) {
  const r = await pedir('/entrar', { metodo: 'POST', corpo: new URLSearchParams({ usuario: 'advogada', senha }), cab: { 'Content-Type': 'application/x-www-form-urlencoded', ...cab } });
  return { r, cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
}

test('lib: extras do painel web — dias na etapa e o que espera a advogada, com o hash do arquivo', () => {
  const x = extrasDoPainelWeb(ESC, { data: REAL.dia.data });
  assert.equal(x.casos['2026-002-damiana'].dias_na_etapa, 12);
  assert.deepEqual(x.aprovacoes.map((a) => a.id).sort(), ['contrato:2026-012-jose', 'portao1:2026-009-benedito', 'portao2:2026-007-raimundo', 'portao3:2026-005-cicero']);
  const p1 = x.aprovacoes.find((a) => a.portao === 1);
  assert.equal(p1.arquivos[0].sha256, createHash('sha256').update(readFileSync(join(ESC, 'casos', '2026-009-benedito', 'adv', 'viabilidade.md'))).digest('hex'));
  const pacote = x.aprovacoes.find((a) => a.tipo === 'contrato');
  assert.equal(pacote.arquivos.length, 4);
  assert.match(pacote.pacote, /^[0-9a-f]{64}$/);
});

test('acesso: senha curta recusada; arquivo de usuários 0600, sem a senha em texto', async () => {
  await assert.rejects(gravarUsuario(ESC, { login: 'curta', papel: 'equipe', senha: '123' }), /10 caracteres/);
  assert.equal(statSync(arquivoUsuarios(ESC)).mode & 0o777, 0o600);
  assert.doesNotMatch(readFileSync(arquivoUsuarios(ESC), 'utf8'), new RegExp(SENHA));
});

test('servidor: sem sessão, a página manda para /entrar e a API responde 401 no formato {code, message, details}', async () => {
  const r = await pedir('/');
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/entrar');
  const a = await pedir('/api/painel');
  assert.equal(a.status, 401);
  const j = await a.json();
  assert.deepEqual(Object.keys(j).sort(), ['code', 'details', 'message']);
  assert.equal(r.headers.get('content-security-policy'), CSP);
  assert.doesNotMatch(CSP.split(';').find((d) => d.trim().startsWith('script-src')), /unsafe/);
});

test('servidor: login de outra origem é recusado; senha errada 401; certa dá cookie HttpOnly e SameSite=Strict', async () => {
  assert.equal((await entrar(SENHA, { Origin: 'http://outro.exemplo' })).r.status, 403);
  assert.equal((await entrar('errada-errada-1')).r.status, 401);
  const { r } = await entrar();
  assert.equal(r.status, 303);
  const c = r.headers.get('set-cookie');
  assert.match(c, /HttpOnly/);
  assert.match(c, /SameSite=Strict/);
});

test('servidor: /api/painel bate com o adv painel (casos por etapa, prazos, fila, aprovações) e não leva telefone', async () => {
  const { cookie } = await entrar();
  const r = await pedir('/api/painel', { cookie });
  assert.equal(r.status, 200);
  const texto = await r.text();
  const { dados } = JSON.parse(texto);
  assert.equal(dados.casos.length, REAL.painel.total);
  for (const e of ETAPAS) assert.equal(dados.casos.filter((c) => c.etapa === e).length, REAL.painel.porEtapa[e].length, `etapa ${e}`);
  const comPrazo = new Set(REAL.painel.prazos.filter((p) => !p.cumprido).map((p) => p.caso));
  assert.deepEqual(dados.casos.filter((c) => c.prazo).map((c) => c.id).sort(), [...comPrazo].sort());
  const urgentes = new Set(REAL.dia.urgentes.map((p) => p.caso));
  for (const c of dados.casos.filter((x) => urgentes.has(x.id))) assert.equal(c.prazo.nivel, 'urgente', c.id);
  assert.equal(dados.contatos.length, REAL.contatos.length);
  assert.equal(dados.contatos.filter((c) => c.estado === 'pessoa').length, new Set(REAL.fila.filter((f) => !f.resolvido && f.motivo !== 'assumido').map((f) => f.contato)).size);
  assert.equal(dados.aprovacoes.length, REAL.web.aprovacoes.length);
  // Comando da fase 2 é o real e leva o hash mostrado; os portões já não têm lacuna.
  for (const a of dados.aprovacoes) {
    assert.ok(a.comando.includes(`--hash ${a.pacote}`), `${a.id}: ${a.comando}`);
    assert.equal(a.lacuna, undefined, `${a.id}: ${a.lacuna}`);
  }
  assert.match(dados.aprovacoes.find((a) => a.portao === 2).comando, /^adv caso aprovar --caso casos\/\S+ --portao 2 --decisao aprovar/);
  assert.doesNotMatch(texto, /5500000000\d{3}/, 'número de telefone na resposta');
  assert.doesNotMatch(texto, /"nascimento"|"cpf"/);
});

test('servidor: conversa e ficha só por id conhecido; caminho na URL é barrado', async () => {
  const { cookie } = await entrar();
  const rosa = REAL.contatos.find((c) => c.ficha?.nome?.startsWith('Rosa'));
  const conv = await (await pedir(`/api/conversa?contato=${rosa.id}`, { cookie })).json();
  assert.ok(conv.mensagens.some((m) => m.tipo === 'cliente'));
  assert.ok(conv.mensagens.some((m) => m.tipo === 'sistema' && /prazo correndo/.test(m.texto)));
  const caso = await (await pedir('/api/caso?id=2026-002-damiana', { cookie })).json();
  assert.equal(caso.prazos.length, 1);
  assert.ok(caso.historico.length > 5);
  assert.equal(caso.cliente, undefined);
  assert.equal(caso.equipe.metodo, 'acompanhar');
  assert.ok(caso.equipe.frentes.length >= 9 && caso.equipe.frentes.every((f) => f.entregas.every((e) => !e.arquivo.startsWith('/'))));
  assert.equal((await pedir(`/api/caso?id=${encodeURIComponent('../../etc')}`, { cookie })).status, 400);
  assert.equal((await pedir('/api/caso?id=nao-existe', { cookie })).status, 404);
  assert.equal((await pedir('/api/conversa?contato=c-000000000000', { cookie })).status, 404);
  assert.equal((await pedir('/api/painel', { cookie, metodo: 'POST', cab: { Origin: base } })).status, 405);
});

test('servidor: sair exige o token CSRF; depois disso a sessão não vale', async () => {
  const { cookie } = await entrar();
  const { sessao } = await (await pedir('/api/painel', { cookie })).json();
  assert.equal((await pedir('/sair', { metodo: 'POST', cookie, cab: { Origin: base } })).status, 403);
  assert.equal((await pedir('/sair', { metodo: 'POST', cookie, cab: { Origin: base, 'X-CSRF': sessao.csrf } })).status, 204);
  assert.equal((await pedir('/api/painel', { cookie })).status, 401);
});

test('servidor: tentativas erradas bloqueiam o login (429) mesmo com a senha certa depois', async () => {
  const s = criarServidor({ escritorio: ESC, log: () => {} });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const b = `http://127.0.0.1:${s.address().port}`;
  const tentar = (senha) => fetch(`${b}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario: 'advogada', senha }), headers: { Origin: b, 'Content-Type': 'application/x-www-form-urlencoded' } });
  for (let i = 0; i < TENTATIVAS.maximo; i++) await tentar(`errada-${i}-xxxxx`);
  assert.equal((await tentar(SENHA)).status, 429);
  s.close();
});

test('servidor: o log tem método, caminho, status e login, sem consulta nem nome de cliente', () => {
  assert.ok(logs.length > 10);
  const tudo = logs.join('\n');
  assert.doesNotMatch(tudo, /\?|fictício|Rosa|Damiana|c-[0-9a-f]{12}|2026-0\d\d-/);
  assert.match(tudo, /GET \/api\/painel 200 advogada/);
});

test('front: o mesmo app serve protótipo e servidor; todo botão que grava é marcado e o que só a advogada faz também', () => {
  const app = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  for (const rot of ['Remarcar ação', 'Nova anotação', 'Assumir', 'Resolver', 'Devolver à assistente', 'Devolver com observação', 'Organizar os novos', 'Confirmar']) {
    for (const m of app.matchAll(new RegExp(`botao\\('${rot}', \\{([^}]*)`, 'g'))) assert.match(m[1], /escrita: true/, `${rot} sem escrita: true`);
  }
  for (const rot of ['Confirmar', 'Devolver com observação']) for (const m of app.matchAll(new RegExp(`botao\\('${rot}', \\{([^}]*)`, 'g'))) assert.match(m[1], /advogada: true/, `${rot} sem advogada: true`);
  assert.match(app, /decisoes\.map\(\(\[v, t, variante\]\) => botao\(t, \{ escrita: true, advogada: true/);
  // "Copiar comando" virou "Rodar" (decisão do dono, 03/12/2026): cada diálogo grava só pela sua ação da lista
  // fechada (no protótipo, o mesmo diálogo mostra o comando). O novo caso grava pelo novoCasoNoPainel.
  const ACAO_DO_DIALOGO = { novoCompromisso: 'agenda_novo', lancarPrazo: 'prazo_lancar', usarModelo: 'peca_nova', gerarPacote: 'contratacao_gerar', testarAssistente: 'simular' };
  for (const fn of ['novoCaso', ...Object.keys(ACAO_DO_DIALOGO)]) {
    const corpo = new RegExp(`function ${fn}\\([^)]*\\) \\{([\\s\\S]*?)\\n  \\}`).exec(app)[1];
    assert.match(corpo, /dialogoComando\(/, `${fn} sem dialogoComando`);
    const acoes = [...corpo.matchAll(/acao: '([a-z_]+)'/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(acoes)].filter((a) => a !== 'pedido'), fn === 'novoCaso' ? [] : [ACAO_DO_DIALOGO[fn]], `${fn} grava só pela sua ação`);
    assert.doesNotMatch(corpo.replace(/fazer\('', \{ acao: 'pedido'/g, ''), /gravar\(/, `${fn} não grava por fora da ação`);
  }
  assert.match(app, /const roda = Boolean\(rodar && MODO_API\)/, 'no protótipo, o diálogo só mostra o comando');
  // Escolher mensagem (item 124) só põe o texto na caixa de resposta: não grava nem envia.
  const escolher = /function escolherMensagem\([^)]*\) \{([\s\S]*?)\n {2}\}/.exec(app)[1];
  assert.doesNotMatch(escolher, /fazer\(|gravar\(|api\(/, 'escolherMensagem não pode gravar nem enviar');
  // Rascunho (item 114): só nesta aba (sessionStorage), nunca no localStorage nem no servidor.
  for (const fn of ['lerRascunho', 'gravarRascunho', 'apagarRascunho']) {
    const corpo = new RegExp(`function ${fn}\\([^)]*\\) \\{(.*)\\}`).exec(app)[1];
    assert.match(corpo, /sessionStorage\./, `${fn} fora do sessionStorage`);
    assert.doesNotMatch(corpo, /localStorage|api\(|fetch\(/, `${fn} não pode sair da aba`);
  }
  // Filtros na URL (item 119): só visão e filtros; nada de busca (pode ter nome) nem conteúdo.
  const naUrl = /function gravarNaUrl\([^)]*\) \{([\s\S]*?)\n {2}\}/.exec(app)[1];
  assert.doesNotMatch(naUrl, /busca|apelido|nome/, 'a URL só leva visão e filtros');
  assert.ok(existsSync(join(RAIZ, 'painel-web', 'publico', 'tema.js')));
  assert.doesNotMatch(readFileSync(join(RAIZ, 'painel-web', 'publico', 'index.html'), 'utf8'), /<script>(?!<\/script>)/, 'script embutido no index.html (a CSP não deixa)');
});

test('conferir: o painel e o adv dão as mesmas contagens no escritório (prova da fase 1)', async () => {
  const r = await conferirEscritorio(ESC);
  assert.ok(r.ok, r.linhas.filter((l) => !l.ok).map((l) => `${l.nome}: adv ${l.adv} x painel ${l.painel}`).join('; '));
  assert.ok(r.linhas.length > 15);
});

test('Hoje: o dia (saudação, data, avisos da vigia) chega à tela, com o caso só se for conhecido', async () => {
  const { cookie } = await entrar();
  const { dados } = await (await pedir('/api/painel', { cookie })).json();
  assert.equal(dados.dia.extenso, REAL.dia.extenso);
  assert.equal(dados.dia.vigia.length, 3);
  assert.equal(dados.dia.vigia.find((a) => a.tipo === 'movimento').caso, '2026-001-geraldo');
  assert.equal(dados.dia.vigia.find((a) => /SEM CASO/.test(a.texto)).caso, null);
  assert.equal(dados.dia.intimacoes_lidas, false);
});

test('Intimações: o que a vigia leu (sem rede), com os prazos abertos vindos do DJEN e as intimações sem caso', async () => {
  const { cookie } = await entrar();
  const { dados } = await (await pedir('/api/painel', { cookie })).json();
  const im = dados.intimacoes;
  assert.match(im.ultima_leitura, /^\d{4}-\d{2}-\d{2}T/, 'a demonstração marca a leitura da vigia');
  assert.equal(im.janela_dias, 30);
  assert.deepEqual(im.avisos.map((a) => a.sem_caso).sort(), [false, true]);
  assert.equal(im.avisos.find((a) => !a.sem_caso).caso, '2026-002-damiana');
  assert.equal(im.avisos.find((a) => a.sem_caso).intimacao_id, 'demo-sem-caso', 'a sem caso traz o id para "Ligar a um caso"');
  assert.ok(im.avisos.every((a) => !('intimacao' in a)), 'o texto guardado da comunicação não vai para a tela');
  const abertos = REAL.painel.casos.length && Object.keys(REAL.web.casos).length;
  assert.ok(abertos);
  assert.ok(im.prazos.length >= 1 && im.prazos.every((p) => p.caso && p.vencimento && typeof p.faltam === 'number'));
  assert.ok(im.prazos.every((p) => p.apelido.endsWith('(fictício)')));
});

test('Ajustes: configuração do escritório e usuários só para ler, sem chave nem hash de senha', async () => {
  const { cookie } = await entrar();
  const corpo = await (await pedir('/api/painel', { cookie })).text();
  const { dados } = JSON.parse(corpo);
  assert.equal(dados.config.escritorio, ESC);
  assert.ok(Array.isArray(dados.config.oabs) && Array.isArray(dados.config.equipe));
  assert.equal(dados.config.metas.contato, REAL.producao.regras.metas.contato);
  assert.equal(dados.config.limites.revisao, REAL.producao.regras.limites.revisao);
  assert.ok(dados.usuarios.length >= 1 && dados.usuarios.every((u) => Object.keys(u).filter((k) => !['desativada_em', 'ultimo_acesso', 'aparelhos'].includes(k)).sort().join() === 'criado_em,criado_por,duas_etapas,login,nome,papel,primeiro_acesso'));
  assert.ok(dados.usuarios.every((u) => typeof u.duas_etapas === 'boolean'), 'das duas etapas, só se está ligada');
  assert.doesNotMatch(corpo, /scrypt|"(hash|sal|senha|segredo|recuperacao|datajudChave|datajud_chave)"/i);
});

test('Relatório por período: cada caso traz a data de entrada e, se encerrado, a de encerramento', async () => {
  const { cookie } = await entrar();
  const { dados } = await (await pedir('/api/painel', { cookie })).json();
  assert.ok(dados.casos.every((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.criado_em)));
  assert.ok(dados.casos.filter((c) => c.etapa === 'encerrado').every((c) => c.encerrado_em));
  assert.ok(dados.casos.filter((c) => c.etapa !== 'encerrado').every((c) => !c.encerrado_em));
});

test('Relatório › Desfechos: o desfecho do caso chega ao painel (resultado, data, valor, nota até 300 e quem; item 193), e só ele', async () => {
  const { cookie } = await entrar();
  const { dados, nomes } = await (await pedir('/api/painel', { cookie })).json();
  const com = dados.casos.filter((c) => c.desfecho);
  assert.ok(com.length >= 2, 'a demonstração tem encerrados com desfecho');
  for (const c of com) {
    assert.ok(nomes.DESFECHOS[c.desfecho.resultado], c.desfecho.resultado);
    assert.match(c.desfecho.em, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(Object.keys(c.desfecho).filter((k) => !['resultado', 'em', 'valor', 'nota', 'por'].includes(k)), []);
    assert.ok(String(c.desfecho.nota || '').length <= 300);
  }
  assert.ok(dados.casos.some((c) => c.etapa === 'encerrado' && !c.desfecho), 'e um encerrado sem desfecho, para o cartão "Sem desfecho"');
});

test('Modelos de peças: o painel recebe a lista do adv peca modelos (só nomes, nada de texto)', async () => {
  const { cookie } = await entrar();
  const { dados } = await (await pedir('/api/painel', { cookie })).json();
  assert.ok(Array.isArray(dados.modelos) && dados.modelos.length >= 10);
  assert.ok(dados.modelos.every((m) => /^[a-z]+\/[a-z0-9-]+$/.test(m)));
  assert.ok(dados.modelos.includes('documentos/contrato-honorarios'));
});

test('Prévia de modelo e lista de contratos: /api/modelo só para nome listado; contrato sem token', async () => {
  const { cookie } = await entrar();
  const r = await (await pedir('/api/modelo?nome=documentos/contrato-honorarios', { cookie })).json();
  assert.ok(r.texto.length > 100 && r.campos.length > 0);
  assert.equal((await pedir('/api/modelo?nome=../../etc/passwd', { cookie })).status, 404);
  const corpo = await (await pedir('/api/painel', { cookie })).text();
  assert.doesNotMatch(corpo, /demo-token-ficticio|"token"/);
  const { dados } = JSON.parse(corpo);
  const joana = dados.casos.find((c) => c.id === '2026-001-joana');
  assert.equal(joana.contrato.assinados, 4);
  assert.equal(joana.contrato.sandbox, true);
});

test('Lote 7: mensagens-modelo, atendimento sem dado pessoal, rotinas, honorários, etapa antes do encerramento e versão', async () => {
  const { cookie } = await entrar();
  const r = await (await pedir('/api/painel', { cookie })).json();
  const { dados } = r;
  assert.match(r.versao, /^\d+\.\d+\.\d+$/);
  assert.ok(dados.mensagens.length >= 5 && dados.mensagens.every((m) => m.nome && typeof m.texto === 'string' && Array.isArray(m.campos)));
  assert.ok(dados.mensagens.find((m) => m.nome === 'aviso-audiencia').campos.includes('cliente.nome'));
  const corpo = JSON.stringify(dados.atendimento || {});
  assert.doesNotMatch(corpo, /"cpf"|"email"|"endereco"|"encarregado"|token|chave/i);
  assert.ok(dados.rotinas && 'intimacoes' in dados.rotinas && 'backup' in dados.rotinas);
  const geraldo = dados.casos.find((c) => c.id === '2026-001-geraldo');
  assert.equal(geraldo.honorarios.valor, 14550);
  assert.equal(geraldo.honorarios.percentual, 30);
  const enc = dados.casos.filter((c) => c.etapa === 'encerrado');
  assert.ok(enc.length && enc.every((c) => c.etapa_antes_encerrar));
  assert.ok(dados.casos.filter((c) => c.etapa !== 'encerrado').every((c) => !c.etapa_antes_encerrar));
});

test('Onda 3: upload (POST /api/caso/documento) e leitura segura (GET /api/caso/documento) de documentos do caso', async () => {
  const { cookie } = await entrar();
  const painel = await (await pedir('/api/painel', { cookie })).json();
  const csrf = painel.sessao.csrf;

  // Sem CSRF -> 403
  assert.equal((await pedir('/api/caso/documento?caso=2026-011-rosa&nome=cnis.pdf', {
    metodo: 'POST', cookie, corpo: Buffer.from('%PDF-1.4 ok'), cab: { Origin: base },
  })).status, 403);

  // Extensão falsa (PDF inválido) -> 415
  assert.equal((await pedir('/api/caso/documento?caso=2026-011-rosa&nome=falso.pdf', {
    metodo: 'POST', cookie, corpo: Buffer.from('MZ executable'), cab: { Origin: base, 'X-CSRF': csrf },
  })).status, 415);

  // Upload válido de PDF -> 200 e grava em documentos/00-recebidos/
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
  const up = await pedir('/api/caso/documento?caso=2026-011-rosa&nome=cnis-enviado.pdf', {
    metodo: 'POST', cookie, corpo: pdfBytes, cab: { Origin: base, 'X-CSRF': csrf, 'Content-Type': 'application/pdf' },
  });
  assert.equal(up.status, 200);
  const upJson = await up.json();
  assert.match(upJson.resultado.arquivo, /^00-recebidos\/cnis-enviado\.pdf$/);

  // Travessia / arquivo fora de documentos/ bloqueados
  assert.equal((await pedir('/api/caso/documento?caso=2026-011-rosa&arquivo=caso.json', { cookie })).status, 400);
  assert.equal((await pedir('/api/caso/documento?caso=2026-011-rosa&arquivo=documentos/../caso.json', { cookie })).status, 400);

  // Leitura inline e download como anexo
  const rel = `documentos/${upJson.resultado.arquivo}`;
  const rd = await pedir(`/api/caso/documento?caso=2026-011-rosa&arquivo=${encodeURIComponent(rel)}`, { cookie });
  assert.equal(rd.status, 200);
  assert.equal(rd.headers.get('content-type'), 'application/pdf');
  assert.equal(rd.headers.get('x-content-type-options'), 'nosniff');
  assert.match(rd.headers.get('content-disposition'), /^inline;/);
  assert.deepEqual(Buffer.from(await rd.arrayBuffer()), pdfBytes);

  const dl = await pedir(`/api/caso/documento?caso=2026-011-rosa&arquivo=${encodeURIComponent(rel)}&baixar=1`, { cookie });
  assert.equal(dl.status, 200);
  assert.match(dl.headers.get('content-disposition'), /^attachment;/);
});

test('Fase 1 (item 204): download direto do PDF assinado do contrato (/api/caso/contrato/pdf)', async () => {
  const { cookie } = await entrar();
  // Caso sem contrato assinado -> 404
  assert.equal((await pedir('/api/caso/contrato/pdf?caso=2026-011-rosa', { cookie })).status, 404);

  // Grava um PDF assinado em documentos/07-contrato-e-procuracao/ e aponta em caso.json
  const pasta = join(ESC, 'casos', '2026-011-rosa');
  const dirContrato = join(pasta, 'documentos', '07-contrato-e-procuracao');
  mkdirSync(dirContrato, { recursive: true });
  const pdfContrato = Buffer.from('%PDF-1.4\n%%contrato-assinado\n%%EOF\n');
  writeFileSync(join(dirContrato, 'contrato-assinado.pdf'), pdfContrato);
  const cj = JSON.parse(readFileSync(join(pasta, 'caso.json'), 'utf8'));
  cj.contrato = { ...(cj.contrato || {}), assinatura: [{ documento: 'contrato-honorarios.md', status: 'signed', arquivo_assinado: 'documentos/07-contrato-e-procuracao/contrato-assinado.pdf' }] };
  writeFileSync(join(pasta, 'caso.json'), JSON.stringify(cj, null, 2));

  const res = await pedir('/api/caso/contrato/pdf?caso=2026-011-rosa', { cookie });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  assert.match(res.headers.get('content-disposition'), /^attachment; filename="contrato-assinado\.pdf"/);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), pdfContrato);
});

test('Segurança: pedidoLocal no Docker só com a porta publicada em 127.0.0.1 (ADV_BIND_LOCAL)', () => {
  const antes = { d: process.env.ADV_DOCKER, b: process.env.ADV_BIND_LOCAL };
  process.env.ADV_DOCKER = '1';
  try {
    const req = { headers: { host: 'localhost:8790' }, socket: { remoteAddress: '172.17.0.1' } };
    process.env.ADV_BIND_LOCAL = '127.0.0.1';
    assert.equal(pedidoLocal(req, { https: false }), true);
    process.env.ADV_BIND_LOCAL = '0.0.0.0';
    assert.equal(pedidoLocal(req, { https: false }), false); // LAN: Host forjável, regra desligada
    delete process.env.ADV_BIND_LOCAL;
    assert.equal(pedidoLocal(req, { https: false }), false);
  } finally {
    if (antes.d === undefined) delete process.env.ADV_DOCKER; else process.env.ADV_DOCKER = antes.d;
    if (antes.b === undefined) delete process.env.ADV_BIND_LOCAL; else process.env.ADV_BIND_LOCAL = antes.b;
  }
});

test('Segurança: pedidoLocal recusa sempre em modo HTTPS (mesmo com ADV_DOCKER=1 e host localhost)', () => {
  const antes = process.env.ADV_DOCKER;
  process.env.ADV_DOCKER = '1';
  process.env.ADV_BIND_LOCAL = '127.0.0.1';
  try {
    const reqLocal = { headers: { host: 'localhost:8790' }, socket: { remoteAddress: '172.31.0.1' } };
    assert.equal(pedidoLocal(reqLocal, { https: false }), true);
    assert.equal(pedidoLocal(reqLocal, { https: true }), false);
    const reqProxy = { headers: { host: 'localhost:8790', 'x-forwarded-for': '1.2.3.4' }, socket: { remoteAddress: '172.31.0.1' } };
    assert.equal(pedidoLocal(reqProxy, { https: false }), false);
  } finally {
    if (antes === undefined) delete process.env.ADV_DOCKER; else process.env.ADV_DOCKER = antes;
    delete process.env.ADV_BIND_LOCAL;
  }
});
