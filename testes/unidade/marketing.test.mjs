// Marketing (adv marketing e as rotas do painel web): campanha com versão, mídia conferida pelo conteúdo, pendências,
// alertas e conferência da OAB, pacote com hash do JSON canônico; tabelas iguais às de referencias/marketing.md; no
// servidor, só a advogada gera o pacote, o envio de mídia confere tipo e versão e a mídia só sai pelo caminho do adv.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SERVICOS, LIMITES, ALERTAS_OAB, CONFERENCIA_OAB, TAREFAS_EQUIPE, TERMOS_DA_LEI, criarCampanha, editarCampanha, mudarAnuncios, definirMidia, tirarMidia,
  descartarCampanha, gerarPacote, listarCampanhas, lerCampanha, pendencias, alertasDoTexto, alertasDaCampanha, canonico, campanhaFicticia, campanhaParaTela,
} from '../../ferramentas/lib/escritorio/marketing.mjs';
import { montarDemonstracao, pngFicticio } from '../../painel-web/demonstracao.mjs';
import { criarServidor } from '../../painel-web/servidor.mjs';
import { gravarUsuario } from '../../painel-web/servidor/acesso.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-marketing-'));
test.after(() => rmSync(TMP, { recursive: true, force: true }));
const PNG = join(TMP, 'a.png');
writeFileSync(PNG, pngFicticio([200, 0, 0], [255, 255, 255], 32));

test('referência: temas, alertas, conferência e limites iguais aos da lib', () => {
  const ref = readFileSync(join(RAIZ, 'referencias', 'marketing.md'), 'utf8');
  for (const g of ALERTAS_OAB) assert.ok(ref.includes(`| ${g.regra} | ${g.motivo} | ${g.como} | ${g.termos.join(', ')} |`), `alertas ${g.regra}`);
  CONFERENCIA_OAB.forEach((t, i) => assert.ok(ref.includes(`${i + 1}. ${t}`), `conferência ${i + 1}`));
  for (const [k, s] of Object.entries(SERVICOS)) assert.ok(ref.includes(`| \`${k}\` | ${s.codigo} | ${s.nome} | ${s.publico.sexo}, ${s.publico.idade_min} a ${s.publico.idade_max} |`), `tema ${k}`);
  assert.ok(ref.includes(`| Título | ${LIMITES.titulo} (até ${LIMITES.titulo_recomendado}`));
  assert.ok(ref.includes(`| Texto principal | ${LIMITES.texto} |`));
  assert.ok(ref.includes(TERMOS_DA_LEI[0]));
  for (const [k, t] of Object.entries(TAREFAS_EQUIPE)) assert.ok(ref.includes(`| \`${k}\` | \`ema:${t.agente}\` | ${t.nome} | ${t.faz} | \`${t.arquivo}\` |`), `tarefa ${k}`);
});

test('temas: o texto padrão informa, cabe no limite e não dispara alerta da OAB', () => {
  for (const [k, s] of Object.entries(SERVICOS)) {
    if (k === 'outro') continue;
    assert.ok(s.texto.length > 0 && s.texto.length <= LIMITES.texto, k);
    assert.deepEqual(alertasDoTexto(s.texto), [], k);
    assert.doesNotMatch(s.texto, /escritório (faz|cuida|entra)|contrat/i, k);
  }
  assert.deepEqual(alertasDoTexto('Aposentadoria GARANTIDA e consulta grátis!').map((a) => a.regra), ['art. 6º', 'art. 3º, I']);
  assert.deepEqual(alertasDoTexto('Garantias do segurado'), [], 'palavra inteira, não pedaço');
  assert.deepEqual(alertasDoTexto('Durante o período de graça a proteção continua.'), [], 'termo da lei');
  // Texto escrito na imagem gerada também é conferido (LíderHub não confere; referencia-ui/24).
  const comArte = { titulo: 'ok', whatsapp: { mensagem: 'ok', saudacao: '' }, anuncios: [
    { codigo: 'ADS.001.IMG.BPC', texto: 'ok', midia: { origem: 'gerada', geracao: { texto_na_arte: 'GESTANTE: fale com um advogado e contrate já' } } },
    { codigo: 'ADS.002.IMG.BPC', texto: 'ok', midia: { origem: 'enviada' } }] };
  assert.deepEqual(alertasDaCampanha(comArte).map((a) => [a.onde, a.termo]), [['texto na arte do anúncio 1', 'contrate']]);
  assert.equal(alertasDoTexto('Período de graça e consulta de graça').length, 1);
});

test('campanha: cria com o padrão, confere a versão, renumera anúncios e acompanha o tema', () => {
  const esc = join(TMP, 'e1');
  const c = criarCampanha(esc, { servico: 'bpc_loas', por: 'Ana (fictício)', hoje: '2026-12-02' });
  assert.equal(c.id, '2026-12-02-bpc-1');
  assert.equal(c.titulo, 'Dúvidas sobre BPC/LOAS?');
  assert.equal(c.anuncios[0].codigo, 'ADS.001.IMG.BPC');
  assert.match(c.whatsapp.mensagem, /\(ADS\.001\)$/);
  assert.ok(existsSync(join(esc, 'marketing', 'escritorio', 'cliente.md')));
  assert.throws(() => editarCampanha(esc, c.id, { versao: 9, mudancas: { titulo: 'x' } }), /mudou depois de aberta/);
  assert.throws(() => editarCampanha(esc, c.id, { versao: 1, mudancas: { segredo: 1 } }), /Campo desconhecido/);
  assert.throws(() => editarCampanha(esc, c.id, { versao: 1, mudancas: { publico: { idade_min: 10 } } }), /Idade/);
  let x = editarCampanha(esc, c.id, { versao: 1, mudancas: { servico: 'revisao' } });
  assert.equal(x.titulo, 'Dúvidas sobre Revisão de benefício?');
  assert.equal(x.anuncios[0].codigo, 'ADS.001.IMG.REV');
  x = mudarAnuncios(esc, c.id, { versao: x.versao, adicionar: true });
  x = mudarAnuncios(esc, c.id, { versao: x.versao, adicionar: true });
  x = mudarAnuncios(esc, c.id, { versao: x.versao, remover: 'ADS.002.IMG.REV' });
  assert.deepEqual(x.anuncios.map((a) => a.codigo), ['ADS.001.IMG.REV', 'ADS.002.IMG.REV']);
  assert.equal(criarCampanha(esc, { servico: 'bpc_loas', hoje: '2026-12-02' }).id, '2026-12-02-bpc-2');
});

test('mídia: tipo pelo conteúdo, hash gravado; pendências e pacote com hash do JSON canônico; descartar e restaurar', () => {
  const esc = join(TMP, 'e2');
  let c = criarCampanha(esc, { servico: 'salario_maternidade', hoje: '2026-12-02' });
  const falso = join(TMP, 'falso.png'); writeFileSync(falso, 'não é imagem');
  assert.throws(() => definirMidia(esc, c.id, { versao: c.versao, anuncio: c.anuncios[0].codigo, arquivo: falso }), /JPG ou PNG/);
  assert.deepEqual(pendencias(c).map((p) => p.campo), ['midia', 'numero']);
  c = definirMidia(esc, c.id, { versao: c.versao, anuncio: c.anuncios[0].codigo, arquivo: PNG });
  assert.equal(c.anuncios[0].midia.sha256, createHash('sha256').update(readFileSync(PNG)).digest('hex'));
  assert.ok(existsSync(join(esc, 'marketing', 'escritorio', c.id, 'midias', 'ADS.001.IMG.MAT.png')));
  assert.throws(() => gerarPacote(esc, c.id, { versao: c.versao, conferi: true }), /número do WhatsApp/);
  c = editarCampanha(esc, c.id, { versao: c.versao, mudancas: { whatsapp: { numero: '+55 11 90000-0000' }, verba_dia_centavos: 200_000 } });
  assert.throws(() => gerarPacote(esc, c.id, { versao: c.versao, conferi: true }), /R\$ 1\.000,00/);
  c = editarCampanha(esc, c.id, { versao: c.versao, mudancas: { verba_dia_centavos: 5000 } });
  assert.throws(() => gerarPacote(esc, c.id, { versao: c.versao }), /conferência da publicidade/);
  c = gerarPacote(esc, c.id, { versao: c.versao, por: 'Advogada (fictício)', conferi: true });
  assert.equal(c.estado, 'pacote');
  assert.ok(campanhaParaTela(c).pacote_atual);
  const p = JSON.parse(readFileSync(join(esc, 'marketing', 'escritorio', c.id, 'pacote', 'pacote.json'), 'utf8'));
  const { hash, ...sem } = p;
  assert.equal(hash, createHash('sha256').update(canonico(sem)).digest('hex'));
  assert.equal(p.anuncios[0].midia.sha256, c.anuncios[0].midia.sha256);
  assert.deepEqual(p.conferencia_oab.itens, CONFERENCIA_OAB);
  assert.match(readFileSync(join(esc, 'marketing', 'escritorio', c.id, 'pacote', 'PUBLICAR.md'), 'utf8'), /pausado/);
  // Editar depois do pacote volta a rascunho; o pacote fica, marcado antigo.
  c = editarCampanha(esc, c.id, { versao: c.versao, mudancas: { titulo: 'Outro título' } });
  assert.equal(c.estado, 'rascunho');
  assert.equal(campanhaParaTela(c).pacote_atual, false);
  c = tirarMidia(esc, c.id, { versao: c.versao, anuncio: 'ADS.001.IMG.MAT' });
  assert.equal(readdirSync(join(esc, 'marketing', 'escritorio', c.id, 'midias')).length, 0);
  c = descartarCampanha(esc, c.id, { versao: c.versao });
  assert.throws(() => editarCampanha(esc, c.id, { versao: c.versao, mudancas: { titulo: 'x' } }), /descartada/);
  c = descartarCampanha(esc, c.id, { versao: c.versao, restaurar: true });
  assert.equal(lerCampanha(esc, c.id).estado, 'rascunho');
  assert.equal(listarCampanhas(esc)[0].id, c.id);
  assert.throws(() => lerCampanha(esc, '../../etc'), /inválida/);
});

test('campanha fictícia (protótipo): mesmo formato, pendências calculadas', () => {
  const c = campanhaParaTela(campanhaFicticia({ id: '2026-12-01-bpc-1', servico: 'bpc_loas', em: '2026-12-01T12:00:00.000Z', anuncios: [{ midia: true }], numero: '+55 11 90000-0000' }));
  assert.deepEqual(c.pendencias, []);
  assert.deepEqual(c.alertas, []);
});

test('servidor: lista, só a advogada gera o pacote, envio de mídia conferido, mídia só pelo caminho do adv', async () => {
  const esc = montarDemonstracao(join(TMP, 'demo'));
  await gravarUsuario(esc, { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada', senha: 'senha-de-teste-123' });
  await gravarUsuario(esc, { login: 'equipe', nome: 'Equipe (fictício)', papel: 'equipe', senha: 'senha-de-teste-456' });
  const srv = criarServidor({ escritorio: esc, log: () => {} });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const entrar = async (usuario, senha) => {
      const r = await fetch(`${base}/entrar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ usuario, senha }), headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' } });
      const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
      const p = await (await fetch(`${base}/api/painel`, { headers: { Cookie: cookie } })).json();
      return { cookie, csrf: p.sessao.csrf };
    };
    const adv = await entrar('advogada', 'senha-de-teste-123');
    const eq = await entrar('equipe', 'senha-de-teste-456');
    const acao = (s, corpo) => fetch(`${base}/api/acao`, { method: 'POST', headers: { Cookie: s.cookie, Origin: base, 'X-CSRF': s.csrf, 'Idempotency-Key': `k${Math.random().toString(36).slice(2, 12)}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    const l = await (await fetch(`${base}/api/marketing`, { headers: { Cookie: adv.cookie } })).json();
    assert.equal(l.campanhas.length, 3);
    assert.equal(l.opcoes.servicos.length, Object.keys(SERVICOS).length);
    const nova = await (await acao(eq, { acao: 'marketing_nova', servico: 'bpc_loas' })).json();
    const id = nova.resultado.id;
    // Versão velha: o adv recusa (409).
    assert.equal((await acao(eq, { acao: 'marketing_editar', campanha: id, versao: 99, mudancas: { titulo: 'x' } })).status, 409);
    // Envio de mídia: tipo errado (415), CSRF (403), certo (200, e a mídia sai pela rota, só com o nome que o adv gerou).
    const url = (v) => `${base}/api/marketing/midia?campanha=${id}&anuncio=ADS.001.IMG.BPC&versao=${v}`;
    assert.equal((await fetch(url(1), { method: 'POST', headers: { Cookie: eq.cookie, Origin: base, 'X-CSRF': eq.csrf, 'Content-Type': 'text/html' }, body: 'x' })).status, 415);
    assert.equal((await fetch(url(1), { method: 'POST', headers: { Cookie: eq.cookie, Origin: base, 'Content-Type': 'image/png' }, body: readFileSync(PNG) })).status, 403);
    const up = await fetch(url(1), { method: 'POST', headers: { Cookie: eq.cookie, Origin: base, 'X-CSRF': eq.csrf, 'Content-Type': 'image/png' }, body: readFileSync(PNG) });
    assert.equal(up.status, 200);
    const c = (await up.json()).resultado;
    assert.equal(readdirSync(join(esc, '.painel-web', 'envios')).length, 0, 'o temporário do envio sai');
    const m = await fetch(`${base}/api/marketing/midia?campanha=${id}&arquivo=${c.anuncios[0].midia.arquivo}`, { headers: { Cookie: eq.cookie } });
    assert.equal(m.status, 200);
    assert.equal(m.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await m.arrayBuffer()), readFileSync(PNG));
    assert.equal((await fetch(`${base}/api/marketing/midia?campanha=${id}&arquivo=..%2Fcampanha.json`, { headers: { Cookie: eq.cookie } })).status, 400);
    assert.equal((await fetch(`${base}/api/marketing/campanha?id=..%2F..`, { headers: { Cookie: eq.cookie } })).status, 400);
    const e = await (await acao(eq, { acao: 'marketing_editar', campanha: id, versao: c.versao, mudancas: { whatsapp: { numero: '+55 11 90000-0000' } } })).json();
    // Pacote: a equipe não gera (403); a advogada sem conferir, recusa (400); conferido, gera.
    assert.equal((await acao(eq, { acao: 'marketing_pacote', campanha: id, versao: e.resultado.versao, conferi: true })).status, 403);
    assert.equal((await acao(adv, { acao: 'marketing_pacote', campanha: id, versao: e.resultado.versao })).status, 400);
    const p = await acao(adv, { acao: 'marketing_pacote', campanha: id, versao: e.resultado.versao, conferi: true });
    assert.equal(p.status, 200);
    assert.equal((await p.json()).resultado.estado, 'pacote');
    // Equipe do EMA: o que entregou (a demonstração tem texto, peça e auditoria no BPC); sem executor, pedir recusa (409).
    const bpc = l.campanhas.find((x) => x.servico === 'bpc_loas').id;
    const eqp = await (await fetch(`${base}/api/marketing/equipe?campanha=${bpc}`, { headers: { Cookie: eq.cookie } })).json();
    assert.equal(eqp.entregas.auditoria.veredito, 'APROVADO');
    assert.equal(eqp.entregas.pecas.length, 1);
    assert.ok(eqp.entregas.texto.opcoes.length >= 2);
    const pedir = (s, h = {}) => fetch(`${base}/api/marketing/equipe`, { method: 'POST', headers: { Cookie: s.cookie, Origin: base, 'Content-Type': 'application/json', ...h }, body: JSON.stringify({ campanha: bpc, tarefa: 'texto' }) });
    assert.equal((await pedir(adv)).status, 403, 'sem CSRF');
    assert.equal((await pedir(adv, { 'X-CSRF': adv.csrf })).status, 409, 'executor desligado');
    assert.equal((await fetch(`${base}/api/marketing/equipe?campanha=..%2F`, { headers: { Cookie: eq.cookie } })).status, 400);
    // Gerar imagem (pago): o preço antes; só a advogada; só com confirmação; sem chave, o adv recusa e nada vai ao fal.
    const cb = await (await fetch(`${base}/api/marketing/campanha?id=${bpc}`, { headers: { Cookie: adv.cookie } })).json();
    const est = await (await fetch(`${base}/api/marketing/geracao?campanha=${bpc}&anuncio=${cb.anuncios[0].codigo}`, { headers: { Cookie: adv.cookie } })).json();
    assert.deepEqual([est.pode, est.preco_usd > 0, Boolean(est.prompt)], [true, true, true]);
    assert.equal((await fetch(`${base}/api/marketing/geracao?campanha=${bpc}&anuncio=..`, { headers: { Cookie: adv.cookie } })).status, 400);
    const gerar = (s2, extra) => acao(s2, { acao: 'marketing_gerar', campanha: bpc, versao: cb.versao, anuncio: cb.anuncios[0].codigo, ...extra });
    assert.equal((await gerar(eq, { confirmar: true })).status, 403);
    assert.equal((await gerar(adv, {})).status, 400);
    const semChave = await gerar(adv, { confirmar: true });
    assert.equal(semChave.status, 409);
    assert.match((await semChave.json()).message, /FAL_KEY/);
  } finally { srv.close(); }
});

test('gerador de mídia (fal, pago): preço antes, confirmação, teto do mês, limite por dia, gasto registrado no envio, chave só para o fal', async () => {
  const { createServer } = await import('node:http');
  const { arquivosFicticiosDaEquipe, gerarMidia, estimarGeracao, gastoDoMes, GERACAO, entregasDaEquipe } = await import('../../ferramentas/lib/escritorio/marketing.mjs');
  const { GERADOR_IMAGEM } = await import('../../ferramentas/lib/fontes/fal.mjs');
  const { mkdirSync } = await import('node:fs');
  const vistos = [];
  const img = pngFicticio([10, 20, 200], [250, 250, 250], 24);
  const srv = createServer((req, res) => {
    vistos.push({ metodo: req.method, url: req.url, chave: req.headers.authorization || '' });
    const base = `http://127.0.0.1:${srv.address().port}`;
    const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.method === 'POST' && req.url === `/${GERADOR_IMAGEM.modelo}`) {
      let corpo = ''; req.on('data', (b) => { corpo += b; }); req.on('end', () => { vistos.at(-1).corpo = JSON.parse(corpo); j({ request_id: 'r1', status_url: `${base}/r/r1/status`, response_url: `${base}/r/r1` }); });
      return;
    }
    if (req.url === '/r/r1/status') return j({ status: 'COMPLETED' });
    if (req.url === '/r/r1') return j({ images: [{ url: `${base}/imagem.png` }] });
    if (req.url === '/imagem.png') { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(img); }
    res.writeHead(404); res.end();
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  process.env.ADV_FAL_BASE = `http://127.0.0.1:${srv.address().port}`;
  process.env.ADV_FAL_ESPERA_MS = '1';
  try {
    const esc = join(TMP, 'ger');
    let c = criarCampanha(esc, { servico: 'bpc_loas', hoje: '2026-12-02' });
    const a = c.anuncios[0].codigo;
    assert.match(estimarGeracao(esc, c.id, { anuncio: a }).motivo, /peça da equipe/);
    const pasta = join(esc, 'marketing', 'escritorio', c.id, 'equipe');
    mkdirSync(pasta, { recursive: true });
    for (const [n, t] of Object.entries(arquivosFicticiosDaEquipe(c))) writeFileSync(join(pasta, n), t);
    const est = estimarGeracao(esc, c.id, { anuncio: a });
    assert.deepEqual([est.pode, est.preco_usd, est.modelo, est.teto_mes_usd], [true, GERADOR_IMAGEM.preco_usd, GERADOR_IMAGEM.modelo, GERACAO.teto_mes_usd]);
    await assert.rejects(gerarMidia(esc, c.id, { versao: c.versao, anuncio: a, chave: 'k-teste' }), /Confirme o gasto/);
    await assert.rejects(gerarMidia(esc, c.id, { versao: c.versao, anuncio: a, confirmar: true }), /FAL_KEY/);
    assert.equal(vistos.length, 0, 'nada foi ao fal sem confirmação e sem chave');
    const g = await gerarMidia(esc, c.id, { versao: c.versao, anuncio: a, confirmar: true, chave: 'k-teste', por: 'Advogada (fictício)' });
    assert.equal(g.posta, true);
    const m = g.campanha.anuncios[0].midia;
    assert.deepEqual([m.origem, m.geracao.modelo, m.geracao.request_id], ['gerada', GERADOR_IMAGEM.modelo, 'r1']);
    // O texto da arte fica guardado com a imagem gerada e entra nos alertas da campanha (0.137.0).
    assert.equal(m.geracao.texto_na_arte, entregasDaEquipe(esc, c.id).pecas[0].texto_na_arte);
    assert.ok(m.geracao.texto_na_arte);
    assert.deepEqual(readFileSync(join(esc, 'marketing', 'escritorio', c.id, 'midias', m.arquivo)), img);
    assert.equal(vistos[0].corpo.aspect_ratio, '4:5');
    assert.equal(vistos[0].corpo.prompt, entregasDaEquipe(esc, c.id).pecas[0].prompt);
    assert.ok(vistos.filter((v) => v.url !== '/imagem.png').every((v) => v.chave === 'Key k-teste'));
    assert.equal(vistos.find((v) => v.url === '/imagem.png').chave, '', 'o download não leva a chave');
    assert.equal(gastoDoMes(esc).usd, GERADOR_IMAGEM.preco_usd);
    // Teto do mês e limite por anúncio por dia.
    const gastos = join(esc, 'marketing', 'gastos.json');
    const hoje = new Date().toISOString();
    writeFileSync(gastos, JSON.stringify([{ em: hoje, campanha: 'x', anuncio: 'y', usd: GERACAO.teto_mes_usd - 0.05 }]));
    assert.match(estimarGeracao(esc, c.id, { anuncio: a }).motivo, /teto do mês/);
    writeFileSync(gastos, JSON.stringify(Array.from({ length: GERACAO.por_anuncio_dia }, () => ({ em: hoje, campanha: c.id, anuncio: a, usd: 0 }))));
    assert.match(estimarGeracao(esc, c.id, { anuncio: a }).motivo, /hoje/);
    // O pacote diz que a imagem foi gerada por IA.
    writeFileSync(gastos, '[]');
    c = editarCampanha(esc, c.id, { versao: g.campanha.versao, mudancas: { whatsapp: { numero: '+55 11 90000-0000' } } });
    c = gerarPacote(esc, c.id, { versao: c.versao, conferi: true });
    const pk = JSON.parse(readFileSync(join(esc, 'marketing', 'escritorio', c.id, 'pacote', 'pacote.json'), 'utf8'));
    assert.deepEqual([pk.anuncios[0].midia.origem, pk.anuncios[0].midia.gerada_por], ['gerada', GERADOR_IMAGEM.modelo]);
    assert.match(readFileSync(join(esc, 'marketing', 'escritorio', c.id, 'pacote', 'PUBLICAR.md'), 'utf8'), /gerada por IA/);
  } finally { srv.close(); delete process.env.ADV_FAL_BASE; delete process.env.ADV_FAL_ESPERA_MS; }
});

test('referências: gerador (modelo, preço, data) e teto iguais aos da lib', async () => {
  const { GERADOR_IMAGEM } = await import('../../ferramentas/lib/fontes/fal.mjs');
  const { GERACAO } = await import('../../ferramentas/lib/escritorio/marketing.mjs');
  const apis = readFileSync(join(RAIZ, 'referencias', 'apis.md'), 'utf8');
  const mkt = readFileSync(join(RAIZ, 'referencias', 'marketing.md'), 'utf8');
  for (const t of [GERADOR_IMAGEM.modelo, `US$ ${GERADOR_IMAGEM.preco_usd.toFixed(2)}`, GERADOR_IMAGEM.fonte, '02/12/2026', 'FAL_KEY']) assert.ok(apis.includes(t), `apis.md: ${t}`);
  assert.ok(mkt.includes(`US$ ${GERACAO.teto_mes_usd.toFixed(2)} por mês`) && mkt.includes(`${GERACAO.por_anuncio_dia} imagens por anúncio por dia`));
});
