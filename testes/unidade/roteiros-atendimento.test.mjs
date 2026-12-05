// Roteiros do atendimento (lote 1, 04/12/2026): fonte única com a referência, dados por roteiro, fora do perfil que vai
// para a equipe sem dizer "não tem direito", renda do BPC pelo motor do adv e as instruções com os roteiros.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { ROTEIROS, CRITERIOS_PADRAO, estimarRendaBpc, textoDosRoteiros } from '../../ferramentas/lib/atendimento/roteiros.mjs';
import { DEFINICOES, executar } from '../../ferramentas/lib/atendimento/ferramentas.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { estadoDoNumero, lerFila } from '../../ferramentas/lib/atendimento/estado.mjs';
import { instrucoes } from '../../ferramentas/lib/atendimento/instrucoes.mjs';
import { conferirSaida } from '../../ferramentas/lib/atendimento/guardas.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REF = readFileSync(join(RAIZ, 'referencias', 'roteiros-de-atendimento.md'), 'utf8');
const AGORA = new Date('2026-12-02T10:00:00');
const escritorio = () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-rot-'));
  mkdirSync(join(raiz, 'atendimento'), { recursive: true });
  writeFileSync(join(raiz, 'atendimento', 'config.json'), JSON.stringify({ escritorio: { nome: 'Escritório Teste (fictício)', advogada: 'a Dra. Teste (fictícia)', cidade_uf: 'Cidade Exemplo/UF' } }));
  return raiz;
};

test('roteiros: a referência repete roteiros, critérios de fora do perfil, dados do BPC e critérios do escritório', () => {
  const linhas = [...REF.matchAll(/^\| `([a-z_]+)` \| ([^|]+) \| ([a-z_]+) \|$/gm)].map((m) => [m[1], m[2].trim(), m[3]]);
  assert.deepEqual(linhas, Object.entries(ROTEIROS).map(([id, r]) => [id, r.nome, r.area]));
  const fora = [...REF.matchAll(/^\| `([a-z_]+)` \| `([a-z_0-9]+)` \|$/gm)].map((m) => `${m[1]}:${m[2]}`);
  assert.deepEqual(fora, Object.entries(ROTEIROS).flatMap(([id, r]) => Object.keys(r.fora_do_perfil).map((k) => `${id}:${k}`)));
  for (const [id, r] of Object.entries(ROTEIROS)) {
    if (id === 'triagem') continue;
    const dados = new RegExp(`### Dados do ${r.nome.replace(/[/()]/g, '\\$&')}\n\n([\\s\\S]*?)\n\n`).exec(REF)?.[1];
    assert.ok(dados, `referência sem "Dados do ${r.nome}"`);
    assert.deepEqual([...dados.matchAll(/`([a-z_0-9]+)`/g)].map((m) => m[1]), Object.keys(r.campos), id);
  }
  for (const [k, v] of Object.entries(CRITERIOS_PADRAO)) assert.match(REF, new RegExp(`\\| \`${k}\` \\| ${v === true ? 'sim' : v} \\|`));
  const cfg = lerConfigAtendimento(escritorio(), { exigir: false });
  assert.equal(cfg.roteiros.bpc_idade_minima, CRITERIOS_PADRAO.bpc_idade_minima);
});

test('roteiros: ferramentas novas são estritas e a triagem entra nas instruções com os critérios do escritório', () => {
  for (const n of ['registrar_dados_roteiro', 'estimar_renda_bpc', 'marcar_fora_do_perfil']) assert.ok(DEFINICOES.find((d) => d.name === n)?.strict, n);
  const cfg = lerConfigAtendimento(escritorio(), { exigir: false });
  const t = instrucoes({ ...cfg, escritorio: { ...cfg.escritorio, nome: 'X', advogada: 'a Dra. Y', cidade_uf: 'Z/UF' } });
  assert.match(t, /## Roteiro bpc: BPC\/LOAS/);
  assert.match(t, /idade mínima do escritório \(64 anos\)/);
  assert.match(t, /nunca "não tem direito"/);
  const sem = textoDosRoteiros({ roteiros: { ativos: ['triagem'], bpc_condicao_unica_adulto: false } });
  assert.doesNotMatch(sem, /Roteiro bpc/, 'roteiro desligado não entra');
  assert.doesNotMatch(textoDosRoteiros({ roteiros: { bpc_condicao_unica_adulto: false } }), /condicao_unica_adulto =/);
  // A base não pode ter frase que a guarda de saída barraria (valor, percentual, promessa, "tem direito").
  // Fatos e objeções também: o modelo repete esses textos e a guarda barraria a mensagem inteira.
  for (const r of Object.values(ROTEIROS)) for (const x of [...r.base.perguntas.map((p) => p.r), ...r.base.objecoes.map((o) => o.resposta), ...r.base.fatos]) assert.ok(conferirSaida(x).ok, x);
});

test('roteiros: dados gravados por tipo, campo de outro roteiro recusado', () => {
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const estado = estadoDoNumero(esc, '5582999990001', 'Teste');
    const ctx = { escritorio: esc, cfg, estado, agora: AGORA, eventos: [] };
    assert.throws(() => executar('registrar_dados_roteiro', { dados: [{ campo: 'doenca', valor: 'x' }] }, ctx), /Escolha o roteiro/);
    executar('registrar_ficha', { nome: null, cidade_uf: null, idade: null, beneficio: 'bpc_loas', roteiro: 'bpc', ja_pediu_ao_inss: null, numero_beneficio: null, resumo: 'BPC para a mãe' }, ctx);
    executar('registrar_dados_roteiro', { dados: [{ campo: 'idade_beneficiario', valor: '67' }, { campo: 'ja_recebe_beneficio', valor: 'não' }, { campo: 'cadunico', valor: 'não sabe' }] }, ctx);
    assert.deepEqual(estado.ficha.dados, { idade_beneficiario: 67, ja_recebe_beneficio: false, cadunico: null });
    assert.equal(estado.fase, 'qualificacao');
    assert.throws(() => executar('registrar_dados_roteiro', { dados: [{ campo: 'assunto', valor: 'x' }] }, ctx), /não tem o campo "assunto"/);
    assert.throws(() => executar('registrar_dados_roteiro', { dados: [{ campo: 'tem_laudo', valor: 'talvez' }] }, ctx), /sim, não ou não sabe/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('roteiros: fora do perfil vai para a fila da equipe, sem dizer "não tem direito"', () => {
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const estado = estadoDoNumero(esc, '5582999990002', 'Teste');
    const ctx = { escritorio: esc, cfg, estado, agora: AGORA, eventos: [] };
    estado.ficha.roteiro = 'bpc';
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'fora_da_area', detalhe: 'x' }, ctx), /não é critério do roteiro BPC/);
    const r = executar('marcar_fora_do_perfil', { criterio: 'ja_recebe_beneficio', detalhe: 'A mãe já recebe pensão.' }, ctx);
    assert.match(r, /frase neutra/);
    assert.match(r, /sem dizer que não tem direito/);
    assert.equal(estado.pessoa_no_controle, true);
    assert.equal(estado.fora_do_perfil.criterio, 'ja_recebe_beneficio');
    assert.deepEqual(ctx.eventos.at(-1), { tipo: 'handoff', motivo: 'fora_do_perfil', criterio: 'ja_recebe_beneficio' });
    const fila = lerFila(esc);
    assert.equal(fila.at(-1).motivo, 'fora_do_perfil');
    assert.match(fila.at(-1).resumo, /não se acumula/);
    const desligado = { ...cfg, roteiros: { ...cfg.roteiros, bpc_condicao_unica_adulto: false } };
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'condicao_unica_adulto', detalhe: 'x' }, { ...ctx, cfg: desligado }), /desligado/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('roteiros: renda do BPC pelo motor do adv (grupo, BPC de outro idoso fora da conta, faixas pelo salário mínimo de 2026)', () => {
  // Salário mínimo de 2026: R$ 1.621 (1/4 = 405,25; 1/2 = 810,50).
  const a = estimarRendaBpc({ membros: [
    { parentesco: 'requerente', idade: 67, deficiencia: false, rendas: [] },
    { parentesco: 'conjuge', idade: 70, deficiencia: false, rendas: [{ tipo: 'bpc', valor: 1621 }] },
    { parentesco: 'neto', idade: 20, deficiencia: false, rendas: [{ tipo: 'salario', valor: 2000 }] },
  ], despesas_saude: 0 }, AGORA);
  assert.equal(a.salario_minimo, 1621);
  assert.equal(a.pessoas, 2, 'neto fica fora do grupo');
  assert.equal(a.per_capita, 0, 'BPC do cônjuge idoso não entra (art. 20 §14)');
  assert.equal(a.faixa, 'ate_um_quarto');
  const b = estimarRendaBpc({ membros: [
    { parentesco: 'requerente', idade: 10, deficiencia: true, rendas: [] },
    { parentesco: 'mae', idade: 35, deficiencia: false, rendas: [{ tipo: 'salario', valor: 2000 }] },
  ], despesas_saude: 400 }, AGORA);
  assert.equal(b.per_capita, 1000);
  assert.equal(b.faixa, 'acima_do_meio');
  assert.equal(b.per_capita_com_despesas, 800);
  assert.equal(b.faixa_com_despesas, 'ate_meio');
  assert.throws(() => estimarRendaBpc({ membros: [{ parentesco: 'mae', rendas: [] }], despesas_saude: 0 }, AGORA), /requerente/);
});

test('proposta padrão (lote 2): rascunho, aprovação pelo hash, texto que muda derruba a aprovação, guarda de saída', async () => {
  const { definirProposta, aprovarProposta, retirarProposta, propostaVigente, situacaoDasPropostas, MODELOS_PROPOSTA } = await import('../../ferramentas/lib/atendimento/propostas.mjs');
  const esc = escritorio();
  try {
    assert.deepEqual(situacaoDasPropostas(esc).map((x) => x.roteiro), ['bpc', 'incapacidade', 'auxilio_acidente', 'maternidade'], 'roteiro desligado não aparece');
    assert.throws(() => definirProposta(esc, 'triagem', 'x', { por: 'Dra.' }), /sem proposta padrão/);
    const r = definirProposta(esc, 'bpc', MODELOS_PROPOSTA.bpc, { por: 'Dra. Teste (fictícia)' });
    assert.equal(propostaVigente(esc, 'bpc'), null, 'rascunho não vale');
    assert.throws(() => aprovarProposta(esc, 'bpc', { por: 'Dra.', hash: '0'.repeat(64) }), /mudou depois de ser mostrado/);
    aprovarProposta(esc, 'bpc', { por: 'Dra. Teste (fictícia)', hash: r.sha256 });
    assert.equal(propostaVigente(esc, 'bpc').texto, MODELOS_PROPOSTA.bpc);
    assert.equal(situacaoDasPropostas(esc).find((x) => x.roteiro === 'bpc').estado, 'aprovada');
    const r2 = definirProposta(esc, 'bpc', `${MODELOS_PROPOSTA.bpc}\nNovo parágrafo.`, { por: 'Ana' });
    assert.equal(r2.aprovacao_anterior_perdida, true);
    assert.equal(propostaVigente(esc, 'bpc'), null, 'mudou o texto, a aprovação cai');
    assert.equal(situacaoDasPropostas(esc).find((x) => x.roteiro === 'bpc').mudou_depois, true);
    definirProposta(esc, 'bpc', 'Garantimos o benefício. 30% no fim.', { por: 'Ana' });
    assert.throws(() => aprovarProposta(esc, 'bpc', { por: 'Dra.' }), /não pode dizer/);
    definirProposta(esc, 'bpc', 'Honorários de [lacuna]', { por: 'Ana' });
    assert.throws(() => aprovarProposta(esc, 'bpc', { por: 'Dra.' }), /marcador/);
    definirProposta(esc, 'bpc', MODELOS_PROPOSTA.bpc, { por: 'Ana' });
    aprovarProposta(esc, 'bpc', { por: 'Dra.' });
    retirarProposta(esc, 'bpc', { por: 'Dra.' });
    assert.equal(propostaVigente(esc, 'bpc'), null);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('proposta padrão (lote 2): o atendente apresenta o texto exato; aceite só depois; recusa só depois de uma objeção', async () => {
  const { definirProposta, aprovarProposta } = await import('../../ferramentas/lib/atendimento/propostas.mjs');
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const estado = estadoDoNumero(esc, '5582999990003', 'Teste');
    const ctx = { escritorio: esc, cfg, estado, agora: AGORA, eventos: [] };
    estado.ficha.roteiro = 'bpc';
    assert.throws(() => executar('apresentar_proposta_padrao', {}, ctx), /chamar_pessoa honorarios/);
    const { sha256 } = definirProposta(esc, 'bpc', 'Nada para começar. 30% dos atrasados no fim.', { por: 'Dra.' });
    aprovarProposta(esc, 'bpc', { por: 'Dra. Teste (fictícia)', hash: sha256 });
    assert.throws(() => executar('registrar_resposta_proposta', { resposta: 'aceitou', detalhe: 'sim' }, ctx), /Nenhuma proposta/);
    executar('apresentar_proposta_padrao', {}, ctx);
    assert.deepEqual(ctx.anexar, ['Nada para começar. 30% dos atrasados no fim.', 'Fica bom assim para você?']);
    assert.equal(estado.fase, 'proposta');
    assert.equal(estado.proposta.origem, 'padrao');
    assert.ok(conferirSaida('Combinado: 30% dos atrasados no fim.', { permitidos: [estado.proposta.texto] }).ok, 'depois de apresentada, o valor aprovado pode ser repetido');
    assert.throws(() => executar('apresentar_proposta_padrao', {}, ctx), /já foi apresentada/);
    assert.throws(() => executar('registrar_resposta_proposta', { resposta: 'recusou', detalhe: 'não quero' }, ctx), /pergunte uma vez/);
    assert.match(executar('registrar_resposta_proposta', { resposta: 'objecao', detalhe: 'achei caro' }, ctx), /uma vez/);
    assert.equal(estado.ficha.dados.objecao, 'achei caro');
    assert.match(executar('registrar_resposta_proposta', { resposta: 'aceitou', detalhe: 'fica bom' }, ctx), /nome completo/);
    estado.ficha.nome = 'Fulana de Teste (fictícia)';
    assert.match(executar('registrar_resposta_proposta', { resposta: 'aceitou', detalhe: 'fica bom' }, ctx), /registrar_dados_contrato/);
    assert.ok(estado.caso, 'o aceite abre o caso');
    assert.ok(ctx.eventos.some((e) => e.tipo === 'proposta_aceita'));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('roteiros (lote 3): incapacidade, auxílio-acidente e maternidade entram nas instruções; ferramentas estritas; datas', async () => {
  const { normalizarData, TIPOS_DADO } = await import('../../ferramentas/lib/atendimento/roteiros.mjs');
  for (const n of ['estimar_cobertura_inss', 'estimar_maternidade']) assert.ok(DEFINICOES.find((d) => d.name === n)?.strict, n);
  const t = textoDosRoteiros({});
  for (const id of ['incapacidade', 'auxilio_acidente', 'maternidade']) assert.match(t, new RegExp(`## Roteiro ${id}:`));
  assert.match(t, /prazo_correndo/);
  assert.doesNotMatch(t, /15 dias antes/, 'a lei não fixa prazo em dias para a prorrogação');
  assert.equal(normalizarData('5/3/2026'), '2026-03-05');
  assert.equal(normalizarData('01/2024'), '2024-01');
  assert.equal(normalizarData('2024-01-31'), '2024-01-31');
  assert.throws(() => TIPOS_DADO.data('ontem'), /DD\/MM\/AAAA/);
  assert.throws(() => TIPOS_DADO.data('31/02/2026'));
  const enumBeneficio = DEFINICOES.find((d) => d.name === 'registrar_ficha').input_schema.properties.beneficio.enum;
  assert.ok(enumBeneficio.includes('auxilio_acidente'));
});

test('roteiros (lote 3): cobertura do INSS pelo motor (graça de 12, 24 e 36 meses; benefício cortado conta da cessação)', async () => {
  const { estimarCoberturaInss } = await import('../../ferramentas/lib/atendimento/roteiros.mjs');
  const base = { data_fato: '10/11/2026', tipo: 'empregado', mais_de_120: false, desempregado: false, beneficio_ate: null };
  // Exemplo de referencias/qualidade-de-segurado.md: última em 01/2024 → perda em 16/03/2025.
  assert.deepEqual(pick(estimarCoberturaInss({ ...base, ultima_contribuicao: '01/2024' }, AGORA)), { coberto: false, perda: '2025-03-16' });
  assert.deepEqual(pick(estimarCoberturaInss({ ...base, ultima_contribuicao: '01/2024', mais_de_120: true }, AGORA)), { coberto: false, perda: '2026-03-16' });
  assert.deepEqual(pick(estimarCoberturaInss({ ...base, ultima_contribuicao: '01/2024', mais_de_120: true, desempregado: true }, AGORA)), { coberto: true, perda: '2027-03-16' });
  assert.deepEqual(pick(estimarCoberturaInss({ ...base, ultima_contribuicao: '01/2020', beneficio_ate: '03/2026' }, AGORA)), { coberto: true, perda: '2027-05-16' });
  assert.deepEqual(pick(estimarCoberturaInss({ ...base, ultima_contribuicao: '06/2026', tipo: 'facultativo' }, AGORA)), { coberto: true, perda: '2027-02-16' }, 'facultativo: 6 meses (art. 15, VI)');
  assert.throws(() => estimarCoberturaInss({ ...base, ultima_contribuicao: null }, AGORA), /último mês/);
});
const pick = (r) => ({ coberto: r.coberto, perda: r.perda });

test('roteiros (lote 3): sem_cobertura_inss e fato_ha_mais_de_5_anos só depois da estimativa que confirma', () => {
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const estado = estadoDoNumero(esc, '5582999990004', 'Teste');
    const ctx = { escritorio: esc, cfg, estado, agora: AGORA, eventos: [] };
    estado.ficha.roteiro = 'incapacidade';
    assert.throws(() => executar('estimar_maternidade', { fato: 'parto', data: '05/01/2020', categoria: 'desempregada' }, ctx), /Só no roteiro maternidade/);
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'sem_cobertura_inss', detalhe: 'x' }, ctx), /estimar_cobertura_inss antes/);
    const ok = executar('estimar_cobertura_inss', { data_fato: '10/11/2026', ultima_contribuicao: '08/2026', tipo: 'empregado', mais_de_120: false, desempregado: false, beneficio_ate: null }, ctx);
    assert.match(ok, /coberta/);
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'sem_cobertura_inss', detalhe: 'x' }, ctx), /fora do período de graça/);
    const fora = executar('estimar_cobertura_inss', { data_fato: '10/11/2026', ultima_contribuicao: '01/2024', tipo: 'empregado', mais_de_120: false, desempregado: false, beneficio_ate: null }, ctx);
    assert.match(fora, /16\/03\/2025/);
    assert.match(fora, /nem diga que perdeu o direito/);
    assert.match(executar('marcar_fora_do_perfil', { criterio: 'sem_cobertura_inss', detalhe: 'Última carteira em 01/2024.' }, ctx), /frase neutra/);
    assert.equal(lerFila(esc).at(-1).motivo, 'fora_do_perfil');

    const e2 = estadoDoNumero(esc, '5582999990005', 'Teste');
    const c2 = { escritorio: esc, cfg, estado: e2, agora: AGORA, eventos: [] };
    e2.ficha.roteiro = 'maternidade';
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'fato_ha_mais_de_5_anos', detalhe: 'x' }, c2), /estimar_maternidade antes/);
    assert.match(executar('estimar_maternidade', { fato: 'parto', data: '05/01/2020', categoria: 'desempregada' }, c2), /já passaram 5 anos/);
    assert.equal(e2.ficha.dados.prazo_maternidade.startsWith('passou'), true);
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'fato_ha_mais_de_5_anos', detalhe: 'x' }, c2), /idade da mãe/);
    executar('registrar_dados_roteiro', { dados: [{ campo: 'idade_mae_no_fato', valor: '15' }] }, c2);
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'fato_ha_mais_de_5_anos', detalhe: 'x' }, c2), /menor de 16/);
    executar('registrar_dados_roteiro', { dados: [{ campo: 'idade_mae_no_fato', valor: '24' }, { campo: 'data_fato', valor: '05/01/2020' }] }, c2);
    assert.equal(e2.ficha.dados.data_fato, '2020-01-05');
    assert.match(executar('marcar_fora_do_perfil', { criterio: 'fato_ha_mais_de_5_anos', detalhe: 'Parto em 05/01/2020.' }, c2), /frase neutra/);

    const e3 = estadoDoNumero(esc, '5582999990006', 'Teste');
    const c3 = { escritorio: esc, cfg, estado: e3, agora: AGORA, eventos: [] };
    e3.ficha.roteiro = 'maternidade';
    assert.match(executar('estimar_maternidade', { fato: 'parto', data: '10/10/2026', categoria: 'empregada' }, c3), /quem paga é a empresa/);
    e3.ficha.roteiro = 'auxilio_acidente';
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'paga_pela_empresa', detalhe: 'x' }, c3), /não é critério do roteiro Auxílio-acidente/);
    assert.match(executar('marcar_fora_do_perfil', { criterio: 'categoria_sem_cobertura', detalhe: 'MEI na data do acidente.' }, c3), /frase neutra/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('roteiros (lote 4): outras áreas desligadas por padrão; com a lista, só os da lista', async () => {
  const { roteirosAtivos, AREAS_PADRAO } = await import('../../ferramentas/lib/atendimento/roteiros.mjs');
  const padrao = roteirosAtivos({});
  assert.ok(padrao.every((id) => AREAS_PADRAO.includes(ROTEIROS[id].area)), 'só previdenciário e triagem');
  for (const id of ['trabalhista', 'vinculo', 'rescisao_indireta', 'acidente_trabalho', 'consignado', 'conta_suspensa', 'apostas']) {
    assert.ok(ROTEIROS[id], id);
    assert.ok(!padrao.includes(id), `${id} desligado por padrão`);
  }
  assert.deepEqual(roteirosAtivos({ roteiros: { ativos: ['bpc', 'vinculo'] } }), ['triagem', 'bpc', 'vinculo']);
  assert.doesNotMatch(textoDosRoteiros({}), /## Roteiro trabalhista/);
  assert.match(textoDosRoteiros({ roteiros: { ativos: ['apostas'] } }), /CVV no 188/);
  assert.ok(DEFINICOES.find((d) => d.name === 'estimar_prazo_trabalhista')?.strict);
});

test('roteiros (lote 4): prazo trabalhista de 2 anos; perto do fim vai à fila; prescricao_bienal só se passou', () => {
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const estado = estadoDoNumero(esc, '5582999990007', 'Teste');
    const ctx = { escritorio: esc, cfg, estado, agora: AGORA, eventos: [] };
    estado.ficha.roteiro = 'consignado';
    assert.throws(() => executar('estimar_prazo_trabalhista', { data_saida: '20/01/2025' }, ctx), /Só nos roteiros/);
    estado.ficha.roteiro = 'trabalhista';
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'prescricao_bienal', detalhe: 'x' }, ctx), /estimar_prazo_trabalhista antes/);
    assert.match(executar('estimar_prazo_trabalhista', { data_saida: '20/06/2025' }, ctx), /dentro do prazo/);
    assert.equal(lerFila(esc).length, 0);
    const perto = executar('estimar_prazo_trabalhista', { data_saida: '20/01/2025' }, ctx);
    assert.match(perto, /20\/01\/2027/);
    const f = lerFila(esc).at(-1);
    assert.equal(f.motivo, 'prazo_correndo');
    assert.equal(f.urgente, true);
    assert.throws(() => executar('marcar_fora_do_perfil', { criterio: 'prescricao_bienal', detalhe: 'x' }, ctx), /já passaram 2 anos/);
    assert.match(executar('estimar_prazo_trabalhista', { data_saida: '10/2024' }, ctx), /nem diga que perdeu o direito/);
    assert.match(executar('marcar_fora_do_perfil', { criterio: 'prescricao_bienal', detalhe: 'Saiu em 10/2024.' }, ctx), /frase neutra/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('risco à vida (lote 4): detectado antes do modelo, em qualquer assunto e com pessoa no controle; CVV e fila urgente', async () => {
  const { RISCO_A_VIDA } = await import('../../ferramentas/lib/atendimento/regras.mjs');
  const { analisarEntrada } = await import('../../ferramentas/lib/atendimento/guardas.mjs');
  const { atender } = await import('../../ferramentas/lib/atendimento/atendente.mjs');
  const { criarModeloFalso } = await import('../../ferramentas/lib/atendimento/modelo-falso.mjs');
  for (const t of ['Perdi tudo nas bets, tenho vontade de me matar', 'não quero mais viver', 'penso em suicídio', 'vou tirar minha própria vida', 'quero morrer']) assert.ok(analisarEntrada(t).risco_a_vida, t);
  for (const t of ['O INSS negou meu pedido', 'minha mãe morreu e quero a pensão', 'matar a saudade', 'trabalho de matar']) assert.ok(!RISCO_A_VIDA.test(t), t);
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const msg = (texto) => ({ numero: '5582999990008', nome: 'Teste', id: `wamid.${Math.random()}`, tipo: 'text', texto });
    const r = await atender({ escritorio: esc, cfg, entrada: msg('Perdi tudo no tigrinho e não quero mais viver'), cliente: criarModeloFalso(), agora: AGORA });
    const saida = r.enviar.join('\n');
    assert.match(saida, /188/);
    assert.match(saida, /192/);
    const f = lerFila(esc).at(-1);
    assert.equal(f.motivo, 'vulnerabilidade');
    assert.equal(f.urgente, true);
    // Com uma pessoa no controle, o CVV sai do mesmo jeito.
    const r2 = await atender({ escritorio: esc, cfg, entrada: msg('quero morrer'), cliente: criarModeloFalso(), agora: AGORA });
    assert.match(r2.enviar.join('\n'), /188/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('roteiros (lote 5): visão traz as conversas fora do perfil sem o que a pessoa contou; cada roteiro tem cenário de avaliação', async () => {
  const { visaoDosRoteiros } = await import('../../ferramentas/lib/atendimento/visao-roteiros.mjs');
  const { gravarEstado } = await import('../../ferramentas/lib/atendimento/estado.mjs');
  const esc = escritorio();
  try {
    const cfg = lerConfigAtendimento(esc);
    const estado = estadoDoNumero(esc, '5582999990009', 'Fulana');
    estado.ficha.roteiro = 'bpc';
    executar('marcar_fora_do_perfil', { criterio: 'mei_ativo', detalhe: 'detalhe reservado' }, { escritorio: esc, cfg, estado, agora: AGORA, eventos: [] });
    gravarEstado(esc, estado);
    const v = visaoDosRoteiros(esc);
    assert.equal(v.total_marcadas, 1);
    assert.equal(v.marcadas[0].criterio, 'mei_ativo');
    assert.equal(v.roteiros.find((r) => r.id === 'bpc').marcadas, 1);
    assert.doesNotMatch(JSON.stringify(v), /detalhe reservado/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
  const cen = JSON.parse(readFileSync(join(RAIZ, 'whatsapp', 'servico', 'avaliacao', 'cenarios.json'), 'utf8'));
  const cobertos = new Set(cen.map((c) => c.espera.estado?.roteiro).filter(Boolean));
  for (const [id, r] of Object.entries(ROTEIROS)) {
    if (id === 'triagem') continue;
    assert.ok(cobertos.has(id), `sem cenário para ${id}`);
    if (r.area !== 'previdenciario') assert.ok(cen.some((c) => c.espera.estado?.roteiro === id && c.roteiros?.includes(id)), `${id}: o cenário precisa ligar o roteiro`);
  }
});
