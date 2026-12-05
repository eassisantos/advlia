// Toda aprovação da advogada grava o SHA-256 do que foi lido e recusa se o arquivo mudou depois de mostrado (--hash):
// portão 1 (adv caso decidir), portões 2 e 3 (adv caso aprovar), pacote de contratação e proposta/contrato do WhatsApp.
// O painel web só pede de novo o que mudou depois da decisão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, appendFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarDemonstracao } from '../../painel-web/demonstracao.mjs';
import { aprovarPortao, decidirViabilidade, lerCaso, PORTOES, DECISOES_PORTAO, DECISOES_VIABILIDADE, AGENTE_QUE_REFAZ, criarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { aprovarPacote } from '../../ferramentas/lib/escritorio/contratacao.mjs';
import { extrasDoPainelWeb } from '../../ferramentas/lib/escritorio/painel-web.mjs';
import { sha256 } from '../../ferramentas/lib/nucleo/hash.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'adv-aprovacoes-'));
const ESC = montarDemonstracao(join(TMP, 'escritorio'));
const caso = (id) => join(ESC, 'casos', id);
const hashDe = (arq) => sha256(readFileSync(arq));
const ZERO = '0'.repeat(64);
const POR = 'Advogada responsável (fictício)';
const pendentes = () => extrasDoPainelWeb(ESC).aprovacoes.map((a) => a.id);
test.after(() => rmSync(TMP, { recursive: true, force: true }));

test('portões: a lib bate com referencias/escritorio.md e as decisões dos portões 2 e 3', () => {
  const ref = readFileSync(join(RAIZ, 'referencias', 'escritorio.md'), 'utf8');
  for (const [etapa, n] of Object.entries(PORTOES)) assert.match(ref, new RegExp(`\`${etapa}\`[^\\n]*\\*\\*portão ${n}\\*\\*`));
  assert.deepEqual(DECISOES_PORTAO, { 2: ['aprovar', 'devolver', 'assumir'], 3: ['assinar', 'devolver', 'assumir'] });
  for (const d of [...DECISOES_PORTAO[2], ...DECISOES_PORTAO[3], ...DECISOES_VIABILIDADE, 'adv caso aprovar', '--hash', '--para ia|pessoa']) assert.ok(ref.includes(d), `escritorio.md sem "${d}"`);
  for (const [n, ag] of Object.entries(AGENTE_QUE_REFAZ)) assert.match(ref, new RegExp(`portão ${n}[^\\n]*adv:${ag}`), `escritorio.md: quem refaz no portão ${n}`);
});

test('portão 2: hash errado não grava; certo grava arquivos, pacote e anotação; o painel deixa de pedir', () => {
  const pasta = caso('2026-007-raimundo');
  assert.ok(pendentes().includes('portao2:2026-007-raimundo'));
  assert.throws(() => aprovarPortao(pasta, { portao: 2, por: POR, hash: ZERO }), /mudou depois de ser mostrado/);
  assert.equal(lerCaso(pasta).aprovacoes, undefined, 'recusada não pode gravar nada');
  const h = hashDe(join(pasta, 'adv', 'estrategia.md'));
  const r = aprovarPortao(pasta, { portao: 2, por: POR, hash: h });
  assert.equal(r.decisao, 'aprovar');
  assert.equal(r.pacote, h);
  assert.deepEqual(r.arquivos, [{ nome: 'adv/estrategia.md', sha256: h }]);
  const c = lerCaso(pasta);
  assert.equal(c.aprovacoes.at(-1).pacote, h);
  assert.match(c.anotacoes.at(-1).texto, /Portão 2 \(estrategia\): aprovar/);
  assert.ok(!pendentes().includes('portao2:2026-007-raimundo'));
  // Mudou o arquivo depois da decisão: volta a pedir, dizendo o que houve.
  appendFileSync(join(pasta, 'adv', 'estrategia.md'), '\nAcréscimo depois da aprovação.\n');
  const item = extrasDoPainelWeb(ESC).aprovacoes.find((a) => a.id === 'portao2:2026-007-raimundo');
  assert.equal(item.anterior.decisao, 'aprovar');
});

test('portão 3: fora da etapa, decisão inválida e devolver sem motivo são recusados', () => {
  assert.throws(() => aprovarPortao(caso('2026-007-raimundo'), { portao: 3, por: POR }), /portão 3 é na etapa revisao/);
  assert.throws(() => aprovarPortao(caso('2026-005-cicero'), { portao: 3, decisao: 'aprovar', por: POR }), /inválida/);
  assert.throws(() => aprovarPortao(caso('2026-005-cicero'), { portao: 3, decisao: 'devolver', por: POR }), /--motivo/);
  assert.throws(() => aprovarPortao(caso('2026-005-cicero'), { portao: 1, por: POR }), /adv caso decidir/);
  const r = aprovarPortao(caso('2026-005-cicero'), { portao: 3, decisao: 'devolver', por: POR, motivo: 'conferir o endereço' });
  assert.equal(r.decisao, 'devolver');
  assert.ok(!pendentes().includes('portao3:2026-005-cicero'), 'devolvido sem mudança no arquivo não volta para a fila');
});

test('portão 1: a decisão grava o hash de adv/viabilidade.md; sem o arquivo, --hash é recusado', () => {
  const pasta = caso('2026-009-benedito');
  assert.throws(() => decidirViabilidade(pasta, { decisao: 'aceitar', por: POR, hash: ZERO }), /mudou depois/);
  const r = decidirViabilidade(pasta, { decisao: 'aceitar', por: POR, hash: hashDe(join(pasta, 'adv', 'viabilidade.md')) });
  assert.equal(r.pacote, hashDe(join(pasta, 'adv', 'viabilidade.md')));
  assert.equal(lerCaso(pasta).aprovacoes.at(-1).portao, 1);
  const semArquivo = join(TMP, 'sem-viabilidade');
  criarCaso(semArquivo, { beneficio: 'aposentadoria', apelido: 'Sem arquivo (fictício)', etapa: 'viabilidade' });
  assert.throws(() => decidirViabilidade(semArquivo, { decisao: 'planejar', por: POR, hash: ZERO }), /não há adv\/viabilidade.md/);
  assert.equal(decidirViabilidade(semArquivo, { decisao: 'planejar', por: POR }).pacote, undefined);
});

test('pacote de contratação: grava o hash de cada documento e do pacote; hash errado é recusado', () => {
  const pasta = caso('2026-012-jose');
  const data = readdirSync(join(pasta, 'adv', 'contratos')).find((f) => f.startsWith('PACOTE-')).slice(7, 17);
  const esperado = extrasDoPainelWeb(ESC).aprovacoes.find((a) => a.id === 'contrato:2026-012-jose').pacote;
  assert.throws(() => aprovarPacote(pasta, { por: POR, data, hash: ZERO }), /mudou depois/);
  const r = aprovarPacote(pasta, { por: POR, data, hash: esperado });
  assert.equal(r.pacote, esperado);
  assert.equal(r.arquivos.length, 4);
  assert.equal(lerCaso(pasta).contrato.pacote_hash, esperado);
  assert.ok(!pendentes().includes('contrato:2026-012-jose'));
});

test('whatsapp aprovar: --hash confere o arquivo e o envio guarda o SHA-256 do texto aprovado', () => {
  const contato = readdirSync(join(ESC, 'atendimento', 'whatsapp'))[0];
  const arq = join(TMP, 'proposta.md');
  writeFileSync(arq, 'Proposta (fictício): 30% dos atrasados, só se o benefício for concedido.\n');
  const adv = (...a) => execFileSync(process.execPath, [join(RAIZ, 'ferramentas', 'adv.mjs'), 'whatsapp', 'aprovar', '--contato', contato, '--escritorio', ESC, '--proposta', arq, '--por', POR, ...a, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  assert.throws(() => adv('--hash', ZERO), /mudou depois/);
  const item = JSON.parse(adv('--hash', hashDe(arq)));
  assert.equal(item.sha256, hashDe(arq));
  const estado = JSON.parse(readFileSync(join(ESC, 'atendimento', 'whatsapp', contato, 'estado.json'), 'utf8'));
  assert.equal(estado.proposta.sha256, hashDe(arq));
  assert.equal(estado.envios_pendentes.at(-1).sha256, hashDe(arq));
});

test('portões: devolver vira pedido (IA: quem preparou; ou uma pessoa); assumir marca a etapa e a próxima decisão solta', async () => {
  const { decidirPortao, etapaAssumida } = await import('../../ferramentas/lib/escritorio/portoes.mjs');
  const { portaoPendente } = await import('../../ferramentas/lib/escritorio/caso.mjs');
  const novo = (nome, etapa, arq, texto) => { const p = join(TMP, nome); criarCaso(p, { beneficio: 'aposentadoria', apelido: `${nome} (fictício)`, etapa }); writeFileSync(join(p, arq), texto); return p; };
  // Portão 1: devolver para a IA vai ao estrategista, com o motivo; sem motivo, recusa.
  const v = novo('dev-viab', 'viabilidade', 'adv/viabilidade.md', '# Viabilidade (fictício)\n');
  assert.throws(() => decidirPortao(v, { portao: 1, decisao: 'devolver', por: POR }), /--motivo/);
  const r1 = decidirPortao(v, { portao: 1, decisao: 'devolver', por: POR, motivo: 'falta o CNIS atualizado', hash: hashDe(join(v, 'adv/viabilidade.md')) });
  assert.deepEqual([r1.pedido.agente, r1.pedido.origem, r1.pedido.estado], [AGENTE_QUE_REFAZ[1], 'devolucao', 'aberto']);
  assert.match(r1.pedido.texto, /portão 1 \(viabilidade\): falta o CNIS atualizado/);
  assert.ok(portaoPendente(v, lerCaso(v), 'viabilidade'), 'devolvido: o caso não sai da viabilidade');
  // Portão 2: devolver para uma pessoa; sem o nome, recusa; destino inválido, recusa.
  const e = novo('dev-estr', 'estrategia', 'adv/estrategia.md', '# Estratégia (fictício)\n');
  const he = hashDe(join(e, 'adv/estrategia.md'));
  assert.throws(() => decidirPortao(e, { portao: 2, decisao: 'devolver', por: POR, motivo: 'x', para: 'pessoa' }), /--pessoa/);
  assert.throws(() => decidirPortao(e, { portao: 2, decisao: 'devolver', por: POR, motivo: 'x', para: 'cliente' }), /Devolver para/);
  const r2 = decidirPortao(e, { portao: 2, decisao: 'devolver', por: POR, motivo: 'rever a DER', para: 'pessoa', pessoa: 'Pedro (fictício)', hash: he });
  assert.equal(r2.pedido.pessoa, 'Pedro (fictício)');
  assert.equal(r2.pedido.agente, undefined);
  // Assumir: etapa com a advogada, portão continua pendente; ela reescreve e aprova com o hash novo: solta.
  const r3 = decidirPortao(e, { portao: 2, decisao: 'assumir', por: POR, hash: he });
  assert.equal(r3.assumido.etapa, 'estrategia');
  assert.ok(etapaAssumida(lerCaso(e)));
  assert.match(portaoPendente(e, lerCaso(e), 'estrategia'), /ainda não aprovou/);
  writeFileSync(join(e, 'adv/estrategia.md'), '# Estratégia reescrita pela advogada (fictício)\n');
  decidirPortao(e, { portao: 2, decisao: 'aprovar', por: POR, hash: hashDe(join(e, 'adv/estrategia.md')) });
  assert.equal(lerCaso(e).assumido, undefined);
  assert.equal(portaoPendente(e, lerCaso(e), 'estrategia'), null);
  // Portão 3: devolver para a IA vai ao redator.
  const rv = novo('dev-rev', 'revisao', 'adv/revisao.md', '# Revisão (fictício)\nVeredito: APROVADO\n');
  assert.equal(decidirPortao(rv, { portao: 3, decisao: 'devolver', por: POR, motivo: 'trocar o pedido', hash: hashDe(join(rv, 'adv/revisao.md')) }).pedido.agente, 'redator');
});

test('portão sem o arquivo da etapa: fica fora da fila da advogada e o caso diz que falta preparar', () => {
  const id = '2026-090-sem-arquivo';
  criarCaso(caso(id), { beneficio: 'aposentadoria', apelido: 'Sem arquivo (fictício)', etapa: 'estrategia' });
  const x = extrasDoPainelWeb(ESC);
  assert.ok(!x.aprovacoes.some((a) => a.caso === id), 'não há o que aprovar: não entra na fila');
  assert.deepEqual(x.casos[id].espera_arquivo, { etapa: 'estrategia', portao: PORTOES.estrategia, arquivo: 'adv/estrategia.md' });
  writeFileSync(join(caso(id), 'adv', 'estrategia.md'), '# Estratégia (fictício)\n');
  const y = extrasDoPainelWeb(ESC);
  assert.ok(y.aprovacoes.some((a) => a.id === `portao${PORTOES.estrategia}:${id}`), 'com o arquivo, vai para a advogada');
  assert.equal(y.casos[id].espera_arquivo, undefined);
  rmSync(caso(id), { recursive: true, force: true });
});
