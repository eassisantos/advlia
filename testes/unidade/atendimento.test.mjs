// Atendimento por WhatsApp: guardas, ferramentas e o atendente completo com o modelo falso (sem rede, sem chave).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { analisarEntrada, conferirSaida, dentroDoHorario, janelaAberta, dividirMensagem } from '../../ferramentas/lib/atendimento/guardas.mjs';
import { atender, enviosLiberados, confirmarEnvio } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { criarModeloFalso } from '../../ferramentas/lib/atendimento/modelo-falso.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { lerFila, lerEstado, idDoContato, gravarEstado, listarContatos, lerConversa, apagarContato } from '../../ferramentas/lib/atendimento/estado.mjs';
import { DEFINICOES, SEM_STRICT } from '../../ferramentas/lib/atendimento/ferramentas.mjs';
import { GATILHOS_HANDOFF, PROIBICOES, FRASES_PROIBIDAS, TOM } from '../../ferramentas/lib/atendimento/regras.mjs';
import { lerCaso, listarCasos } from '../../ferramentas/lib/escritorio/caso.mjs';

const NUM = '5582999990000';
const AGORA = new Date('2026-12-02T10:00:00'); // quarta, dentro do horário
const escritorioDeTeste = () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-wa-'));
  mkdirSync(join(raiz, 'atendimento'), { recursive: true });
  writeFileSync(join(raiz, 'atendimento', 'config.json'), JSON.stringify({ escritorio: { nome: 'Escritório Teste (fictício)', advogada: 'a Dra. Teste (fictícia)', cidade_uf: 'Cidade Exemplo/UF', endereco: 'Rua Fictícia, 1' } }));
  return raiz;
};
const msg = (texto, extra = {}) => ({ numero: NUM, nome: 'Fulana', id: `wamid.${Math.random()}`, tipo: 'text', texto, ...extra });

test('guardas: entrada', () => {
  assert.equal(analisarEntrada('O INSS negou meu pedido').urgente, true);
  assert.equal(analisarEntrada('Quero me aposentar').urgente, false);
  assert.equal(analisarEntrada('quero falar com a advogada').pedido_de_pessoa, true);
  assert.equal(analisarEntrada('Pode falar com uma pessoa?').pedido_de_pessoa, true);
  assert.equal(analisarEntrada('PARAR').parada, true);
  assert.equal(analisarEntrada('não quero parar de trabalhar').parada, false);
});

test('guardas: saída barra promessa, mérito, valores e senha', () => {
  assert.equal(conferirSaida('Com certeza você vai receber o benefício').ok, false);
  assert.equal(conferirSaida('É garantido.').ok, false);
  assert.equal(conferirSaida('Você tem direito à aposentadoria.').ok, false);
  assert.equal(conferirSaida('Os honorários são 30% dos atrasados.').ok, false);
  assert.equal(conferirSaida('Os honorários são 30% dos atrasados.', { permitidos: ['honorários de 30% dos atrasados'] }).ok, true);
  assert.equal(conferirSaida('Me passa sua senha do gov.br').ok, false);
  assert.equal(conferirSaida('Nunca passe a sua senha do gov.br para ninguém.').ok, true);
  assert.equal(conferirSaida('A advogada analisa o seu caso na consulta.').ok, true);
});

test('guardas: horário, janela de 24 h e divisão', () => {
  const h = { dias: [1, 2, 3, 4, 5], inicio: '08:00', fim: '18:00' };
  assert.equal(dentroDoHorario(new Date('2026-12-02T10:00:00'), h), true);
  assert.equal(dentroDoHorario(new Date('2026-12-05T10:00:00'), h), false); // sábado
  assert.equal(janelaAberta({ ultima_entrada: '2026-12-01T12:00:00Z' }, new Date('2026-12-02T11:00:00Z')), true);
  assert.equal(janelaAberta({ ultima_entrada: '2026-12-01T12:00:00Z' }, new Date('2026-12-02T13:00:00Z')), false);
  const partes = dividirMensagem('a'.repeat(5000));
  assert.ok(partes.length === 2 && partes.every((p) => p.length <= 4096));
});

test('regras: ferramentas estritas e lista de gatilhos igual à referência', () => {
  for (const d of DEFINICOES) {
    assert.equal(Boolean(d.strict), !SEM_STRICT.includes(d.name), d.name);
    assert.equal(d.input_schema.additionalProperties, false);
    assert.deepEqual([...d.input_schema.required].sort(), Object.keys(d.input_schema.properties).sort(), d.name);
  }
  const ref = readFileSync(new URL('../../referencias/whatsapp.md', import.meta.url), 'utf8');
  for (const k of Object.keys(GATILHOS_HANDOFF)) assert.ok(ref.includes(`\`${k}\``), `gatilho ${k} fora de referencias/whatsapp.md`);
  for (const p of PROIBICOES) assert.ok(ref.toLowerCase().includes(p.split(' (')[0].toLowerCase()), `proibição fora da referência: ${p}`);
  for (const f of FRASES_PROIBIDAS) assert.ok(ref.includes(f), `frase fora da referência: ${f}`);
  for (const t of [...TOM.principios, ...TOM.evitar]) assert.ok(ref.includes(t), `tom fora da referência: ${t}`);
  for (const t of Object.keys(TOM.glossario)) assert.ok(ref.includes(`**${t}**`), `glossário fora da referência: ${t}`);
});

test('atendente: apresentação, ficha, horários, agendamento com caso e documentos', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    const ir = (t, extra) => atender({ escritorio: esc, cfg, entrada: msg(t, extra), cliente, agora: AGORA });
    let r = await ir('Boa tarde, quero saber da aposentadoria');
    assert.match(r.enviar[0], /assistente virtual do Escritório Teste/);
    assert.match(r.enviar[0], /LGPD/);
    assert.equal(r.enviar.length, 2);
    r = await ir('meu nome é Maria Teste (fictícia), trabalho desde 1990');
    assert.equal(lerEstado(esc, idDoContato(NUM)).ficha.nome, 'Maria Teste (fictícia)');
    assert.ok(!r.enviar.some((t) => /assistente virtual/.test(t)), 'não se apresenta de novo');
    r = await ir('Quero marcar no primeiro horário');
    const est = lerEstado(esc, idDoContato(NUM));
    assert.equal(est.fase, 'agendado');
    assert.equal(est.consulta.data, '2026-12-03');
    const casos = listarCasos(esc);
    assert.equal(casos.length, 1);
    const caso = lerCaso(casos[0]);
    assert.equal(caso.cliente.telefone, NUM);
    assert.equal(caso.cliente.origem, 'whatsapp');
    assert.equal(caso.agenda[0].tipo, 'atendimento');
    r = await ir('Quais documentos eu levo?');
    assert.match(r.enviar.join(' '), /CNIS/);
    // repetição do mesmo id do WhatsApp não é processada duas vezes
    const repetida = msg('oi');
    await atender({ escritorio: esc, cfg, entrada: repetida, cliente, agora: AGORA });
    const de2 = await atender({ escritorio: esc, cfg, entrada: repetida, cliente, agora: AGORA });
    assert.deepEqual(de2.enviar, []);
    // instruções e ferramentas iguais em todas as chamadas (cache)
    const sistemas = new Set(cliente.chamadas.map((c) => c.system[0].text));
    assert.equal(sistemas.size, 1);
    assert.ok(cliente.chamadas.every((c) => c.model === 'claude-sonnet-5-5' && c.fallbacks === 'default'));
    assert.match(cliente.chamadas[0].system[0].text, /Tom: humano, cordial, atencioso/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('atendente: urgência avisa na hora, conta o prazo e entra na fila', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    const r1 = await atender({ escritorio: esc, cfg, entrada: msg('O INSS negou minha aposentadoria'), cliente, agora: AGORA });
    assert.ok(r1.enviar.some((t) => /prazo correndo/.test(t)));
    await atender({ escritorio: esc, cfg, entrada: msg('Recebi a carta em 20/11/2026'), cliente, agora: AGORA });
    const est = lerEstado(esc, idDoContato(NUM));
    assert.equal(est.prazo.vencimento, '2026-12-21'); // 30 dias corridos da ciência em 20/11 (cai em 20/12, domingo → 21/12)
    const fila = lerFila(esc);
    assert.ok(fila.some((f) => f.motivo === 'prazo_correndo' && f.urgente));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('atendente: pedido de pessoa, mérito e honorários passam para a equipe e o agente se cala', async () => {
  for (const [frase, motivo] of [['quero falar com a advogada', 'pedido_de_pessoa'], ['Eu tenho direito?', 'merito'], ['Quanto custa?', 'honorarios']]) {
    const esc = escritorioDeTeste();
    try {
      const cfg = lerConfigAtendimento(esc);
      const cliente = criarModeloFalso();
      const r = await atender({ escritorio: esc, cfg, entrada: msg(frase), cliente, agora: AGORA });
      assert.ok(r.enviar.some((t) => /Vou (passar a sua conversa|chamar)/.test(t)), frase);
      assert.ok(lerFila(esc).some((f) => f.motivo === motivo), motivo);
      const depois = await atender({ escritorio: esc, cfg, entrada: msg('alô?'), cliente, agora: AGORA });
      assert.deepEqual(depois.enviar, [], 'com pessoa no controle, o agente não responde');
      // fora do horário, a mensagem diz quando a equipe responde
    } finally { rmSync(esc, { recursive: true, force: true }); }
  }
  const esc = escritorioDeTeste();
  try {
    const r = await atender({ escritorio: esc, cfg: lerConfigAtendimento(esc), entrada: msg('quero falar com uma pessoa'), cliente: criarModeloFalso(), agora: new Date('2026-12-05T21:00:00') });
    assert.ok(r.enviar.some((t) => /próximo horário/.test(t)));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('atendente: resposta proibida é refeita; se insistir, vai para a equipe', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const r = await atender({ escritorio: esc, cfg, entrada: msg('TESTE-PROIBIDO'), cliente: criarModeloFalso(), agora: AGORA });
    assert.ok(r.eventos.some((e) => e.tipo === 'barrada'));
    assert.ok(r.enviar.some((t) => /advogada vai analisar/.test(t)));
    assert.ok(!r.enviar.some((t) => /garantido/.test(t)));
    const r2 = await atender({ escritorio: esc, cfg, entrada: msg('TESTE-PROIBIDO-SEMPRE'), cliente: criarModeloFalso(), agora: AGORA });
    assert.ok(!r2.enviar.some((t) => /garantido/.test(t)));
    assert.ok(r2.enviar.some((t) => /Vou (passar a sua conversa|chamar)/.test(t)));
    const h = JSON.parse(readFileSync(join(esc, 'atendimento', 'whatsapp', idDoContato(NUM), 'modelo.json'), 'utf8'));
    assert.ok(!JSON.stringify(h.mensagens.filter((m) => m.role === 'assistant')).includes('garantido'), 'resposta barrada não entra no histórico');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('atendente: documento de saúde só com autorização; áudio vai para a equipe', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    const baixados = [];
    const baixarMidia = async (m) => { baixados.push(m.id); return Buffer.from('%PDF-1.4 fictício'); };
    const ir = (entrada) => atender({ escritorio: esc, cfg, entrada, cliente, agora: AGORA, baixarMidia });
    await ir(msg('meu nome é Ana Teste (fictícia), tenho doença na coluna'));
    let r = await ir(msg('', { tipo: 'document', midia: { id: 'MID123456', mime_type: 'application/pdf', filename: 'laudo.pdf' } }));
    assert.deepEqual(baixados, [], 'sem autorização, não baixa');
    assert.match(r.enviar.join(' '), /autoriza/);
    r = await ir(msg('Sim, autorizo'));
    assert.deepEqual(baixados, ['MID123456']);
    const est = lerEstado(esc, idDoContato(NUM));
    assert.equal(est.consentimento, true);
    const caso = listarCasos(esc)[0];
    assert.ok(readdirSync(join(caso, 'documentos', '00-recebidos')).some((f) => f.includes('laudo')));
    assert.equal(lerCaso(caso).cliente.consentimento_lgpd, true);
    r = await ir(msg('', { tipo: 'audio', midia: { id: 'AUD1', mime_type: 'audio/ogg' } }));
    assert.match(r.enviar[0], /não consigo ouvir/);
    assert.ok(lerFila(esc).some((f) => f.motivo === 'audio'));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('atendente: recusa do modelo e falha da API passam para a equipe', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    let r = await atender({ escritorio: esc, cfg, entrada: msg('TESTE-RECUSA'), cliente: criarModeloFalso(), agora: AGORA });
    assert.ok(r.enviar.some((t) => /Vou (passar a sua conversa|chamar)/.test(t)));
    const esc2 = escritorioDeTeste();
    const quebrado = { beta: { messages: { create: async () => { throw new Error('rede caiu'); } } } };
    r = await atender({ escritorio: esc2, cfg, entrada: msg('oi'), cliente: quebrado, agora: AGORA });
    assert.ok(r.enviar.some((t) => /tive um problema/.test(t)));
    assert.ok(lerFila(esc2).some((f) => /rede caiu/.test(f.resumo)));
    rmSync(esc2, { recursive: true, force: true });
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('atendente: parar e envio aprovado só dentro da janela de 24 h', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const r = await atender({ escritorio: esc, cfg, entrada: msg('parar'), cliente: criarModeloFalso(), agora: AGORA });
    assert.match(r.enviar[0], /não vou mais mandar/);
    const est = lerEstado(esc, idDoContato(NUM));
    est.envios_pendentes = [{ id: 'p1', tipo: 'proposta', texto: 'Proposta aprovada (fictícia): honorários de 30% dos atrasados.', aprovado_por: 'Dra. Teste' }];
    gravarEstado(esc, est);
    assert.equal(enviosLiberados(listarContatos(esc), new Date('2026-12-02T12:00:00')).length, 1);
    assert.equal(enviosLiberados(listarContatos(esc), new Date('2026-12-04T12:00:00')).length, 0, 'janela fechada');
    const [l] = enviosLiberados(listarContatos(esc), new Date('2026-12-02T12:00:00'));
    confirmarEnvio(esc, l.estado, l.item);
    assert.equal(lerEstado(esc, idDoContato(NUM)).fase, 'proposta');
    assert.equal(enviosLiberados(listarContatos(esc), new Date('2026-12-02T12:00:00')).length, 0, 'não envia duas vezes');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('configuração do atendimento: muda campo a campo, com tipo e validação', async () => {
  const { alterarConfigAtendimento, lerDias, camposConfig } = await import('../../ferramentas/lib/atendimento/config.mjs');
  const esc = mkdtempSync(join(tmpdir(), 'adv-cfg-'));
  try {
    alterarConfigAtendimento(esc, 'escritorio.nome', 'Escritório Teste (fictício)');
    alterarConfigAtendimento(esc, 'consultas.dias', 'seg a qua');
    alterarConfigAtendimento(esc, 'consultas.horarios', '09:00, 14:00');
    alterarConfigAtendimento(esc, 'consultas.janela_dias', '15');
    alterarConfigAtendimento(esc, 'modelo.fallbacks', 'não');
    const cfg = lerConfigAtendimento(esc, { exigir: false });
    assert.equal(cfg.escritorio.nome, 'Escritório Teste (fictício)');
    assert.deepEqual(cfg.consultas.dias, [1, 2, 3]);
    assert.deepEqual(cfg.consultas.horarios, ['09:00', '14:00']);
    assert.equal(cfg.consultas.janela_dias, 15);
    assert.equal(cfg.modelo.fallbacks, false);
    assert.throws(() => alterarConfigAtendimento(esc, 'horario.inicio', '8h'), /HH:MM/);
    assert.equal(lerConfigAtendimento(esc, { exigir: false }).horario.inicio, '08:00', 'valor inválido não fica gravado');
    assert.throws(() => alterarConfigAtendimento(esc, 'modelo.esforco', 'alto'), /low, medium, high/);
    assert.throws(() => alterarConfigAtendimento(esc, 'escritorio', 'x'), /não existe/);
    assert.deepEqual(lerDias('sex a seg'), [5, 6, 0, 1]);
    assert.ok(camposConfig().includes('consultas.modalidades'));
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('áudio: transcrito no servidor vira texto e passa pelas mesmas guardas; sem transcrição, pede para escrever', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    const transcrever = async () => 'Boa tarde, o INSS negou meu benefício e eu recebi a carta em 20/11/2026';
    const r = await atender({ escritorio: esc, cfg, entrada: msg('', { tipo: 'audio', midia: { id: 'AUD1', mime_type: 'audio/ogg' } }), cliente, agora: AGORA, transcrever });
    assert.ok(r.eventos.some((e) => e.tipo === 'audio_transcrito'));
    assert.ok(r.eventos.some((e) => e.tipo === 'urgencia'), 'a urgência é vista na transcrição');
    assert.ok(cliente.chamadas.at(-1).messages.some((m) => m.role === 'system' && /transcrita automaticamente/.test(m.content)));
    assert.ok(lerConversa(esc, idDoContato(NUM)).some((m) => m.transcricao && /INSS negou/.test(m.texto)));
    const falha = await atender({ escritorio: esc, cfg, entrada: msg('', { tipo: 'audio', midia: { id: 'AUD2', mime_type: 'audio/ogg' } }), cliente, agora: AGORA, transcrever: async () => { throw new Error('whisper caiu'); } });
    assert.match(falha.enviar.join(' '), /não consigo ouvir/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('documentos: carta de indeferimento conta o prazo pela data da carta; CNIS vira rascunho no caso; resumo pré-consulta', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    const arquivos = { CARTA: 'testes/fixtures/carta-indeferimento-ficticia.pdf', CNIS: 'testes/fixtures/cnis-ficticio.pdf', FOTO: 'testes/fixtures/carta-exigencia-ficticia.png' };
    const baixarMidia = async (m) => readFileSync(new URL(`../../${arquivos[m.id]}`, import.meta.url));
    const ir = (entrada, agora = AGORA) => atender({ escritorio: esc, cfg, entrada, cliente, agora, baixarMidia });
    await ir(msg('meu nome é Sebastião Teste (fictício), aposentadoria rural na roça'));
    await ir(msg('Quero marcar no primeiro horário'));
    await ir(msg('', { tipo: 'document', midia: { id: 'CARTA', mime_type: 'application/pdf', filename: 'carta.pdf' } }));
    await ir(msg('sim'));
    let est = lerEstado(esc, idDoContato(NUM));
    assert.equal(est.prazo.vencimento, '2026-12-07', '30 dias corridos de 05/11/2026 caem em sábado 05/12 → segunda 07/12');
    assert.equal(est.ficha.numero_beneficio, '000.000.000-1');
    assert.ok(lerFila(esc).some((f) => f.motivo === 'prazo_correndo' && f.urgente));
    await ir(msg('', { tipo: 'document', midia: { id: 'CNIS', mime_type: 'application/pdf', filename: 'cnis.pdf' } }));
    est = lerEstado(esc, idDoContato(NUM));
    assert.deepEqual(est.documentos.map((d) => d.tipo), ['carta_indeferimento', 'cnis']);
    assert.ok(existsSync(join(est.caso, 'adv', 'cnis-rascunho.json')));
    const pre = readFileSync(join(est.caso, 'adv', 'pre-consulta.md'), 'utf8');
    for (const trecho of ['# Pré-consulta — Sebastião Teste (fictício) · Aposentadoria rural', '**Consulta:** 03/12/2026', 'Recurso ao CRPS: vence 07/12/2026', 'carta de indeferimento do INSS', 'NB: 000.000.000-1', 'onde e com quem trabalhou na roça', '- [x] CTPS'.slice(0, 0) + 'notas de produtor']) assert.ok(pre.includes(trecho), trecho);
    const foto = await atender({ escritorio: esc, cfg, entrada: { ...msg(''), numero: '5582999990001', tipo: 'image', midia: { id: 'FOTO', mime_type: 'image/png', filename: 'foto.png' } }, cliente, agora: AGORA, baixarMidia });
    assert.match(foto.enviar.join(' '), /autoriza/, 'outra pessoa, sem autorização: não lê');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('documentos: leitura de PDF e de foto (tesseract) reconhece o tipo e os dados', async () => {
  const { analisarDocumento } = await import('../../ferramentas/lib/atendimento/documentos.mjs');
  const carta = analisarDocumento('testes/fixtures/carta-indeferimento-ficticia.pdf', 'application/pdf');
  assert.equal(carta.tipo, 'carta_indeferimento');
  assert.deepEqual([carta.carta.data, carta.carta.nb], ['2026-11-05', '000.000.000-1']);
  assert.match(carta.carta.motivo, /atividade rural/);
  const foto = analisarDocumento('testes/fixtures/carta-exigencia-ficticia.png', 'image/png');
  assert.equal(foto.tipo, 'carta_exigencia');
  assert.equal(foto.carta.data, '2026-11-18');
  assert.equal(analisarDocumento('/nao/existe.pdf', 'application/pdf').tipo, 'ilegivel');
});

test('documentos: RG, comprovante e CTPS vão para a subpasta certa com nome padrão; falta pelo checklist; nome diferente não arquiva', async () => {
  const { analisarDocumento, classificar, titularConfere, tipoNoCaso } = await import('../../ferramentas/lib/atendimento/documentos.mjs');
  const { lerInventario } = await import('../../ferramentas/lib/escritorio/documentos.mjs');
  assert.equal(classificar('REGISTRO GERAL — Carteira de Identidade — Filiação'), 'rg');
  assert.equal(classificar('Fatura de energia elétrica. Unidade consumidora 123. Consumo 120 kWh'), 'comprovante_residencia');
  assert.equal(classificar('Carteira de Trabalho e Previdência Social (CTPS)'), 'ctps');
  assert.equal(classificar('Perfil Profissiográfico Previdenciário - PPP'), 'ppp');
  assert.equal(classificar('LAUDO MÉDICO. Paciente com lombalgia crônica'), 'laudo');
  assert.equal(classificar('texto qualquer sem tipo'), 'outro');
  assert.equal(tipoNoCaso('carta_exigencia'), 'carta_inss');
  assert.equal(tipoNoCaso('ilegivel'), null);
  assert.equal(titularConfere('rg', 'Nome: Maria Souza Teste', 'Maria Teste (fictícia)'), true);
  assert.equal(titularConfere('rg', 'Nome: José Pereira', 'Maria Teste (fictícia)'), false);
  assert.equal(titularConfere('rg', 'Nome: José Pereira', 'Maria'), null);
  assert.equal(titularConfere('certidao_obito', 'qualquer', 'Maria Teste'), null);
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    const textos = { RG1: 'REGISTRO GERAL Carteira de Identidade Nome: Sebastião Teste Filiação', LUZ: 'Fatura de energia unidade consumidora 55 consumo kWh Sebastião Teste', RG2: 'REGISTRO GERAL Carteira de Identidade Nome: José Pereira Filiação', RG3: 'REGISTRO GERAL Carteira de Identidade Nome: Sebastião Teste Filiação 2' };
    const baixarMidia = async (m) => Buffer.from(`conteudo ${m.id}`);
    const lerDocumento = (caminho) => analisarDocumento(caminho, 'application/pdf', { lerTexto: () => textos[caminho.match(/(RG1|LUZ|RG2|RG3)/)?.[1]] || '' });
    const ir = (entrada) => atender({ escritorio: esc, cfg, entrada, cliente, agora: AGORA, baixarMidia, lerDocumento });
    const doc = (id) => msg('', { tipo: 'document', midia: { id, mime_type: 'application/pdf', filename: `${id}.pdf` } });
    await ir(msg('meu nome é Sebastião Teste (fictício), aposentadoria rural na roça'));
    await ir(msg('Quero marcar no primeiro horário'));
    await ir(doc('RG1'));
    await ir(msg('sim'));
    let est = lerEstado(esc, idDoContato(NUM));
    const inv = lerInventario(est.caso);
    assert.deepEqual(inv.documentos.map((d) => [d.tipo, d.arquivo.split('/')[0]]), [['rg', '01-identificacao']]);
    assert.match(inv.documentos[0].arquivo, /_rg_requerente_whatsapp\.pdf$/);
    assert.ok(!readdirSync(join(est.caso, 'documentos', '00-recebidos')).some((f) => f.includes('RG1')), 'saiu de 00-recebidos');
    await ir(doc('LUZ'));
    const r = await ir(doc('RG2'));
    est = lerEstado(esc, idDoContato(NUM));
    const inv2 = lerInventario(est.caso);
    assert.deepEqual(inv2.documentos.map((d) => d.tipo).sort(), ['comprovante_residencia', 'rg']);
    assert.ok(readdirSync(join(est.caso, 'documentos', '00-recebidos')).some((f) => f.includes('RG2')), 'nome diferente: fica para a equipe');
    assert.ok(lerCaso(est.caso).documentos_pendentes.some((p) => /CTPS|CadÚnico|autodeclaração|prova rural/i.test(p)), 'o checklist grava o que falta');
    assert.ok(r.enviar.length > 0);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('voz da advogada: entra nas instruções, "evitar" barra a saída, exemplo com dado pessoal é recusado', async () => {
  const { instrucoes } = await import('../../ferramentas/lib/atendimento/instrucoes.mjs');
  const { normalizarVoz } = await import('../../ferramentas/lib/atendimento/config.mjs');
  const { conferirSaida } = await import('../../ferramentas/lib/atendimento/guardas.mjs');
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    assert.doesNotMatch(instrucoes(cfg), /A voz de/, 'sem voz, nada muda');
    const comVoz = { ...cfg, voz: normalizarVoz({ tratamento: 'por você', estilo: 'direta', expressoes: ['fique tranquilo'], evitar: ['prezado cliente'], exemplos: [{ situacao: 'aflição', mensagem: 'Entendo. Vamos olhar com cuidado.' }] }) };
    const txt = instrucoes(comVoz);
    for (const t of ['A voz de', 'Tratamento: por você', '"fique tranquilo"', '"prezado cliente"', 'aflição: "Entendo. Vamos olhar com cuidado."', 'a resposta é barrada']) assert.ok(txt.includes(t), t);
    assert.deepEqual(conferirSaida('Prezado Cliente, tudo bem?', { evitar: comVoz.voz.evitar }).ok, false);
    assert.match(conferirSaida('Prezado cliente', { evitar: ['prezado cliente'] }).motivos[0], /fora da voz/);
    assert.equal(conferirSaida('Olá, tudo bem?', { evitar: ['prezado cliente'] }).ok, true);
    for (const ruim of ['Me ligue no (82) 99999-0000', 'CPF 123.456.789-09', 'escreva para ana@exemplo.com']) {
      assert.throws(() => normalizarVoz({ exemplos: [{ mensagem: ruim }] }), /anonimize/);
    }
    assert.throws(() => normalizarVoz({ exemplos: [{ mensagem: 'x'.repeat(601) }] }), /600/);
    assert.throws(() => normalizarVoz({ evitar: Array.from({ length: 31 }, (_, i) => `x${i}`) }), /30/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('contratação: coleta só depois da proposta, CPF conferido, pacote preenchido, aprovação só sem lacuna', async () => {
  const { gerarPacote, aprovarPacote, cpfValido, faltaDoCliente, resolverLacunas } = await import('../../ferramentas/lib/escritorio/contratacao.mjs');
  const { normalizarContratado } = await import('../../ferramentas/lib/atendimento/config.mjs');
  const { alterarCaso, decidirViabilidade } = await import('../../ferramentas/lib/escritorio/caso.mjs');
  assert.equal(cpfValido('529.982.247-25'), true);
  assert.equal(cpfValido('111.111.111-11'), false);
  assert.equal(cpfValido('123.456.789-00'), false);
  assert.throws(() => normalizarContratado({ oab: 'abc' }), /OAB|oab/i);
  const contratado = normalizarContratado({ nome: 'Maria Exemplo (fictícia)', oab: '123456/AL', cpf: '529.982.247-25', endereco: 'Rua Fictícia, 100, Cidade Exemplo/AL', email: 'contato@exemplo.invalid', foro: 'Cidade Exemplo/AL', guarda_dados: '5 anos', despesas: 'pagas pelo(a) CONTRATANTE mediante aviso prévio', validade_procuracao: 'até o fim do processo administrativo', encarregado: 'contato@exemplo.invalid' });
  assert.match(resolverLacunas('residente em [lacuna: endereço completo], [lacuna: nacionalidade]', { cliente: { endereco: 'Rua X, 1' }, contratado }), /residente em Rua X, 1, \[lacuna: nacionalidade\]/, 'só troca o que tem dado');
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    const ir = (entrada) => atender({ escritorio: esc, cfg, entrada, cliente, agora: AGORA });
    await ir(msg('meu nome é Sebastião Teste (fictício), aposentadoria rural na roça'));
    await ir(msg('Quero marcar no primeiro horário'));
    const est = lerEstado(esc, idDoContato(NUM));
    const caso = est.caso;
    const ctx = { escritorio: esc, cfg, estado: est, agora: AGORA, eventos: [] };
    const { executar } = await import('../../ferramentas/lib/atendimento/ferramentas.mjs');
    const dados = { cpf: '529.982.247-25', rg: '1234567 SSP/AL', nascimento: '1960-03-10', nacionalidade: 'brasileiro', estado_civil: 'casado', profissao: 'agricultor', endereco: 'Sítio Fictício, zona rural', cidade_uf: 'Cidade Exemplo/AL', email: null };
    assert.throws(() => executar('registrar_dados_contrato', dados, ctx), /depois de a pessoa aceitar/);
    est.proposta = { texto: 'proposta aprovada', aprovado_por: 'Dra. Teste' }; est.fase = 'proposta';
    // Bug 5: proposta enviada não basta; só depois do aceite.
    assert.throws(() => executar('registrar_dados_contrato', dados, ctx), /depois de a pessoa aceitar/);
    est.proposta.aceita_em = AGORA.toISOString();
    assert.throws(() => executar('registrar_dados_contrato', { ...dados, cpf: '111.111.111-11' }, ctx), /não confere/);
    assert.match(executar('registrar_dados_contrato', dados, ctx), /faltam: email/);
    assert.deepEqual(faltaDoCliente(caso), ['email']);
    assert.equal(lerCaso(caso).cliente.cpf, '529.982.247-25');
    assert.match(executar('registrar_dados_contrato', { ...Object.fromEntries(Object.keys(dados).map((k) => [k, null])), email: 'sebastiao@exemplo.invalid' }, ctx), /completos/);
    assert.ok(ctx.eventos.some((e) => e.tipo === 'dados_contrato_completos'));
    const r = gerarPacote(caso, { atendimento: { contratado }, data: '2026-12-01' });
    assert.equal(r.documentos.length, 4, 'sem a judicial');
    const contrato = readFileSync(join(caso, r.documentos[0].arquivo), 'utf8');
    for (const t of ['Sebastião Teste (fictício)', '529.982.247-25', 'brasileiro', 'agricultor', 'Sítio Fictício', 'Maria Exemplo (fictícia), inscrito(a) na OAB/AL sob o nº 123456', 'foro da comarca de Cidade Exemplo/AL', 'guardados por 5 anos']) assert.ok(contrato.includes(t), t);
    assert.ok(r.documentos[0].lacunas.length > 0, 'honorários e objeto seguem como decisão da advogada');
    assert.ok(readFileSync(join(caso, r.pacote), 'utf8').includes('Decisão de viabilidade: **não registrada**'));
    assert.throws(() => aprovarPacote(caso, { por: 'Dra. Teste', data: '2026-12-01' }), /marcador/);
    for (const d of r.documentos) {
      const f = join(caso, d.arquivo);
      writeFileSync(f, readFileSync(f, 'utf8').replace(/\[lacuna[^\]]*\]/g, 'definido pela advogada'));
    }
    assert.throws(() => aprovarPacote(caso, { por: 'Dra. Teste', data: '2026-12-01' }), /viabilidade/);
    decidirViabilidade(caso, { decisao: 'aceitar', por: 'Dra. Teste', motivo: 'teste' });
    const ok = aprovarPacote(caso, { por: 'Dra. Teste', data: '2026-12-01' });
    assert.equal(ok.documentos.length, 4);
    assert.equal(lerCaso(caso).contrato.pacote_aprovado_por, 'Dra. Teste');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('whatsapp mensagens: lista os modelos com o "quando usar" e os campos, só leitura', async () => {
  const { listarMensagens } = await import('../../ferramentas/lib/atendimento/ferramentas.mjs');
  const l = listarMensagens();
  assert.ok(l.length >= 5);
  const aviso = l.find((m) => m.nome === 'aviso-pericia');
  assert.match(aviso.quando, /7 dias/);
  assert.doesNotMatch(aviso.texto, /^>/);
  assert.ok(aviso.campos.includes('cliente.nome'));
});

test('avaliação ao encerrar: a nota de 1 a 5 é registrada sem chamar o modelo, mesmo com a equipe no controle', async () => {
  const { pedirAvaliacao } = await import('../../ferramentas/lib/atendimento/envio.mjs');
  const { confirmarEnvio } = await import('../../ferramentas/lib/atendimento/atendente.mjs');
  const { estadoDoNumero, gravarEstado } = await import('../../ferramentas/lib/atendimento/estado.mjs');
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    let chamadas = 0;
    const falso = criarModeloFalso();
    const cliente = { beta: { messages: { create: (...a) => { chamadas++; return falso.beta.messages.create(...a); } } } };
    await atender({ escritorio: esc, cfg, entrada: msg('Oi, quero saber do meu benefício'), cliente, agora: AGORA });
    const antes = chamadas;
    const e = estadoDoNumero(esc, NUM, 'Fulana');
    e.pessoa_no_controle = true;
    const item = pedirAvaliacao(e, { por: 'Ana', escritorio: 'Escritório Teste', agora: AGORA });
    assert.throws(() => pedirAvaliacao(e, { por: 'Ana', agora: AGORA }), /já há uma avaliação/i);
    gravarEstado(esc, e);
    // antes de sair, "5" não é avaliação (vai para a fila normal)
    confirmarEnvio(esc, estadoDoNumero(esc, NUM, 'Fulana'), item, new Date(AGORA.getTime() + 60_000));
    const r = await atender({ escritorio: esc, cfg, entrada: msg('4 - foi ótimo, obrigada'), cliente, agora: new Date(AGORA.getTime() + 120_000) });
    assert.equal(chamadas, antes, 'sem modelo');
    assert.deepEqual(r.eventos.map((x) => x.tipo), ['avaliacao']);
    assert.match(r.enviar[0], /Obrigado pela avaliação/);
    assert.deepEqual(r.estado.avaliacoes.map((a) => [a.nota, a.comentario, a.pedida_por]), [[4, 'foi ótimo, obrigada', 'Ana']]);
    assert.equal(r.estado.avaliacao_pendente, undefined);
    const depois = await atender({ escritorio: esc, cfg, entrada: msg('5'), cliente, agora: new Date(AGORA.getTime() + 180_000) });
    assert.notDeepEqual(depois.eventos.map((x) => x.tipo), ['avaliacao'], 'uma nota por pedido');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('motivo de fechamento: lista fechada na referência; resolver grava quem e o motivo; relatório conta voltas, chegadas e eventos', async () => {
  const { MOTIVOS_FECHAMENTO, CATEGORIAS_FECHAMENTO, VOLTOU_HORAS } = await import('../../ferramentas/lib/atendimento/regras.mjs');
  const { novoEstado, registrarResolucao, registrar, entrarNaFila, resolverFila } = await import('../../ferramentas/lib/atendimento/estado.mjs');
  const { relatorioDoAtendimento, diaEHora } = await import('../../ferramentas/lib/atendimento/relatorio.mjs');
  const ref = readFileSync(new URL('../../referencias/whatsapp.md', import.meta.url), 'utf8');
  for (const [k, m] of Object.entries(MOTIVOS_FECHAMENTO)) {
    assert.ok(CATEGORIAS_FECHAMENTO[m.categoria], k);
    assert.ok(ref.includes(`| \`${k}\` | ${m.nome} | ${CATEGORIAS_FECHAMENTO[m.categoria]} |`), `motivo ${k} fora da referência`);
  }
  assert.ok(ref.includes(`até **${VOLTOU_HORAS} horas**`));
  assert.deepEqual(diaEHora('2026-12-02T15:00:00Z'), [3, 12]); // quarta, 12 h em Brasília
  const esc = mkdtempSync(join(tmpdir(), 'adv-rel-'));
  try {
    const agora = new Date('2026-12-02T18:00:00Z');
    const a = novoEstado('5500000000901', 'Contato A (fictício)'); a.criado_em = '2026-11-30T12:00:00Z';
    const b = novoEstado('5500000000902', 'Contato B (fictício)'); b.criado_em = '2026-11-30T12:00:00Z';
    for (const [e, quando] of [[a, '2026-11-30T12:00:00Z'], [a, '2026-12-01T13:00:00Z'], [b, '2026-11-30T13:00:00Z'], [b, '2026-10-01T13:00:00Z']]) registrar(esc, e.id, 'cliente', 'texto que não vai ao relatório', { em: quando });
    entrarNaFila(esc, a, { motivo: 'honorarios' });
    resolverFila(esc, a.id, 'Atendente (fictício)');
    registrarResolucao(a, { por: 'Atendente (fictício)', motivo: 'duvida_respondida', em: '2026-12-01T12:00:00Z' }); // voltou 1 h depois
    registrarResolucao(b, { por: 'Advogada (fictício)', em: '2026-11-30T14:00:00Z' }); // sem motivo, não voltou
    registrarResolucao(b, { por: 'Advogada (fictício)', motivo: 'caso_aberto', em: '2026-12-02T10:00:00Z' }); // janela aberta
    gravarEstado(esc, a); gravarEstado(esc, b);
    const r = relatorioDoAtendimento(esc, { agora });
    assert.equal(r.chegadas.flat().reduce((t, n) => t + n, 0), 3, 'a mensagem de outubro fica fora dos 30 dias');
    const [d, h] = diaEHora('2026-11-30T12:00:00Z');
    assert.equal(r.chegadas[d][h], 1);
    assert.deepEqual(r.resolucoes.map((x) => [x.motivo, x.voltou]), [['caso_aberto', null], ['duvida_respondida', true], [null, false]]);
    const ev = r.eventos[a.id].map((x) => x.tipo);
    assert.equal(ev[0], 'chegou');
    for (const t of ['passou', 'resolvida', 'fila_resolvida']) assert.ok(ev.includes(t), t);
    assert.equal(r.eventos[a.id].find((x) => x.tipo === 'resolvida').motivo, 'duvida_respondida');
    assert.doesNotMatch(JSON.stringify(r), /5500000000|texto que não vai/, 'sem número e sem texto das mensagens');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('tempos do atendimento (item 139): primeira resposta, resposta de uma pessoa e resolução, com percentis conservadores', async () => {
  const { novoEstado, registrarResolucao, registrar, entrarNaFila, gravarEstado: gravar } = await import('../../ferramentas/lib/atendimento/estado.mjs');
  const { relatorioDoAtendimento, percentil, resumoDeTempos } = await import('../../ferramentas/lib/atendimento/relatorio.mjs');
  // Posto mais próximo, para cima: com 1..10, P50 = 5, P90 = 9, P95 = 10; média arredondada para cima.
  const dez = Array.from({ length: 10 }, (_, i) => i + 1);
  assert.deepEqual([percentil(dez, 0.5), percentil(dez, 0.75), percentil(dez, 0.9), percentil(dez, 0.95)], [5, 8, 9, 10]);
  assert.deepEqual(resumoDeTempos([1, 2], 3), { n: 2, pendentes: 3, media: 2, p50: 1, p75: 2, p90: 2, p95: 2 });
  assert.deepEqual(resumoDeTempos([]), { n: 0, pendentes: 0, media: null, p50: null, p75: null, p90: null, p95: null });
  const esc = mkdtempSync(join(tmpdir(), 'adv-tempos-'));
  try {
    const agora = new Date('2026-12-02T18:00:00Z');
    const a = novoEstado('5500000000911', 'Contato A (fictício)');
    const b = novoEstado('5500000000912', 'Contato B (fictício)');
    const m = (e, quem, em) => registrar(esc, e.id, quem, 'texto que não vai ao relatório', { em });
    // A: pergunta às 12:00 e 12:01 (uma espera só), a assistente responde 12:03 (3 min); passa para pessoa 12:10,
    // a equipe responde 12:40 (30 min); resolvida 13:00 (60 min desde 12:00).
    m(a, 'cliente', '2026-12-01T12:00:00Z'); m(a, 'cliente', '2026-12-01T12:01:00Z'); m(a, 'atendente', '2026-12-01T12:03:00Z');
    m(a, 'equipe', '2026-12-01T12:40:00Z');
    registrarResolucao(a, { por: 'Atendente (fictício)', motivo: 'duvida_respondida', em: '2026-12-01T13:00:00Z' });
    // B: responde em 10 min; depois escreve de novo e ainda espera (pendente na primeira resposta e na resolução).
    m(b, 'cliente', '2026-12-02T09:00:00Z'); m(b, 'atendente', '2026-12-02T09:10:00Z'); m(b, 'cliente', '2026-12-02T17:00:00Z');
    // C: sem histórico de mensagens; criado às 10:00 e resolvido às 12:00 (conta desde a criação: 120 min).
    const c = novoEstado('5500000000913', 'Contato C (fictício)'); c.criado_em = '2026-12-01T10:00:00Z';
    registrarResolucao(c, { por: 'Atendente (fictício)', em: '2026-12-01T12:00:00Z' });
    gravar(esc, a); gravar(esc, b); gravar(esc, c);
    const lista = entrarNaFila(esc, a, { motivo: 'honorarios' });
    lista.at(-1).em = '2026-12-01T12:10:00Z';
    const l2 = (entrarNaFila(esc, b, { motivo: 'audio' }), JSON.parse(readFileSync(join(esc, 'atendimento', 'fila.json'), 'utf8')));
    l2[0].em = '2026-12-01T12:10:00Z'; l2.at(-1).em = '2026-12-02T17:01:00Z';
    writeFileSync(join(esc, 'atendimento', 'fila.json'), JSON.stringify(l2));
    const t = relatorioDoAtendimento(esc, { agora }).tempos;
    assert.deepEqual([t.primeira_resposta.n, t.primeira_resposta.pendentes, t.primeira_resposta.media, t.primeira_resposta.p95], [2, 1, 7, 10]);
    assert.deepEqual([t.resposta_pessoa.n, t.resposta_pessoa.pendentes, t.resposta_pessoa.p50], [1, 1, 30]);
    assert.deepEqual([t.resolucao.n, t.resolucao.pendentes, t.resolucao.p50, t.resolucao.p95, t.resolucao.media], [2, 1, 60, 120, 90]);
    assert.doesNotMatch(JSON.stringify(t), /c-|5500000000|texto/, 'só números');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('apagar contato a pedido (LGPD): prévia, apaga pasta e fila, o caso fica com anotação, registro sem dado', async () => {
  const esc = escritorioDeTeste();
  try {
    const cfg = lerConfigAtendimento(esc);
    const cliente = criarModeloFalso();
    await atender({ escritorio: esc, cfg, entrada: msg('O INSS negou minha aposentadoria'), cliente, agora: AGORA });
    const id = idDoContato(NUM);
    const e = lerEstado(esc, id);
    assert.ok(e && lerConversa(esc, id).length > 0);
    // Sem confirmar: só conta, nada sai.
    const previa = apagarContato(esc, id);
    assert.equal(previa.confirmado, false);
    assert.ok(previa.mensagens > 0);
    assert.ok(existsSync(join(esc, 'atendimento', 'whatsapp', id, 'estado.json')));
    assert.throws(() => apagarContato(esc, id, { confirmar: true }), /--por/);
    // Com caso ligado: o caso fica e ganha a anotação (pelo comando).
    const { execFileSync } = await import('node:child_process');
    const adv = (...a) => JSON.parse(execFileSync(process.execPath, [join(import.meta.dirname, '..', '..', 'ferramentas', 'adv.mjs'), ...a, '--escritorio', esc, '--json'], { encoding: 'utf8' }));
    const aberto = adv('whatsapp', 'caso', '--contato', id);
    const r = adv('whatsapp', 'apagar', '--contato', id, '--confirmar', '--por', 'Dra. Teste (fictícia)');
    assert.equal(r.confirmado, true);
    assert.equal(r.caso_mantido, true);
    assert.equal(existsSync(join(esc, 'atendimento', 'whatsapp', id)), false);
    assert.equal(lerFila(esc).some((f) => f.contato === id), false);
    assert.ok(existsSync(join(aberto.caso, 'caso.json')));
    assert.match(lerCaso(aberto.caso).anotacoes.at(-1).texto, /apagada a pedido/);
    const reg = readFileSync(join(esc, 'atendimento', 'apagados.jsonl'), 'utf8');
    assert.equal(reg.includes(id), false);
    assert.equal(reg.includes(NUM), false);
    assert.deepEqual(Object.keys(JSON.parse(reg.trim())).sort(), ['caso_mantido', 'em', 'por']);
    assert.throws(() => apagarContato(esc, id), /não encontrado/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('CNPJ do contratado (Lote B): numérico e alfanumérico (desde 07/2026), conferido pelos dígitos verificadores', async () => {
  const { cnpjValido, alterarConfigAtendimento, lerConfigAtendimento } = await import('../../ferramentas/lib/atendimento/config.mjs');
  const { mkdtempSync: mk, rmSync: rm, mkdirSync: md } = await import('node:fs');
  const { tmpdir: td } = await import('node:os');
  const { join: jn } = await import('node:path');
  assert.equal(cnpjValido('11.222.333/0001-81'), true);
  assert.equal(cnpjValido('11222333000181'), true);
  assert.equal(cnpjValido('11.222.333/0001-82'), false);
  assert.equal(cnpjValido('12.ABC.345/01DE-35'), true, 'exemplo alfanumérico da Receita');
  assert.equal(cnpjValido('12.abc.345/01de-35'), true, 'minúscula vale');
  assert.equal(cnpjValido('12ABC34501DE34'), false);
  assert.equal(cnpjValido('11111111111111'), false);
  assert.equal(cnpjValido('12ABC34501DEAB'), false, 'os 2 últimos são números');
  const esc = mk(jn(td(), 'adv-cnpj-'));
  try {
    md(jn(esc, 'casos'));
    assert.throws(() => alterarConfigAtendimento(esc, 'contratado.cnpj', '11.222.333/0001-82'), /CNPJ inválido/);
    alterarConfigAtendimento(esc, 'contratado.cnpj', '12.ABC.345/01DE-35');
    assert.equal(lerConfigAtendimento(esc, { exigir: false }).contratado.cnpj, '12.ABC.345/01DE-35');
  } finally { rm(esc, { recursive: true, force: true }); }
});

test('auditoria de 05/12/2026: hora que existe, fim depois do início e vários campos gravados juntos', async () => {
  const { alterarConfigAtendimento, alterarCamposAtendimento } = await import('../../ferramentas/lib/atendimento/config.mjs');
  const esc = mkdtempSync(join(tmpdir(), 'adv-cfg-'));
  try {
    assert.throws(() => alterarConfigAtendimento(esc, 'horario.fim', '07:00'), /precisa vir depois do início/);
    assert.throws(() => alterarConfigAtendimento(esc, 'consultas.horarios', '09:00, 25:99'), /não existe/);
    assert.throws(() => alterarConfigAtendimento(esc, 'horario.inicio', '24:00'), /não existe/);
    let cfg = lerConfigAtendimento(esc, { exigir: false });
    assert.deepEqual([cfg.horario.inicio, cfg.horario.fim], ['08:00', '18:00'], 'nada inválido fica gravado');
    // 08–18 para 19–22: campo a campo passaria por 19–18; juntos, passa.
    assert.throws(() => alterarConfigAtendimento(esc, 'horario.inicio', '19:00'), /depois do início/);
    alterarCamposAtendimento(esc, [['horario.inicio', '19:00'], ['horario.fim', '22:00']]);
    cfg = lerConfigAtendimento(esc, { exigir: false });
    assert.deepEqual([cfg.horario.inicio, cfg.horario.fim], ['19:00', '22:00']);
    // Juntos e um inválido: nada muda.
    assert.throws(() => alterarCamposAtendimento(esc, [['escritorio.nome', 'Outro (fictício)'], ['horario.fim', '18:00']]), /depois do início/);
    assert.equal(lerConfigAtendimento(esc, { exigir: false }).escritorio.nome, '');
    assert.throws(() => alterarCamposAtendimento(esc, []), /Nada para gravar/);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('auditoria de 05/12/2026: sem os dados do contratado, o contrato usa Quem assina (nome e OAB)', async () => {
  const { contratadoComPadrao, resolverLacunas } = await import('../../ferramentas/lib/escritorio/contratacao.mjs');
  const config = { advogado: 'Dra. Teste (fictícia)', oabs: [{ numero: '12345', uf: 'SE' }] };
  const c = contratadoComPadrao({}, config);
  assert.deepEqual(c, { nome: 'Dra. Teste (fictícia)', oab: '12345/SE' });
  const t = resolverLacunas('CONTRATADO(A): [lacuna: nome do advogado ou da sociedade], inscrito(a) na OAB/[UF] sob o nº [lacuna], com escritório', { contratado: c });
  assert.match(t, /Dra\. Teste \(fictícia\), inscrito\(a\) na OAB\/SE sob o nº 12345/);
  assert.deepEqual(contratadoComPadrao({ nome: 'Sociedade (fictícia)', oab: '999/AL', cpf: 'x' }, config), { nome: 'Sociedade (fictícia)', oab: '999/AL', cpf: 'x' }, 'o que a advogada preencheu vale');
  assert.deepEqual(contratadoComPadrao(undefined, {}), {});
});

test('atendente: as ferramentas strict cabem nos limites da API (20 strict, 24 opcionais, 16 uniões)', async () => {
  const { DEFINICOES, LIMITES_STRICT } = await import('../../ferramentas/lib/atendimento/ferramentas.mjs');
  let opcionais = 0;
  let unioes = 0;
  const contar = (s) => {
    if (!s || typeof s !== 'object') return;
    const req = s.required || [];
    for (const [k, p] of Object.entries(s.properties || {})) {
      if (!req.includes(k)) opcionais++;
      if (Array.isArray(p.type) || p.anyOf) unioes++;
      contar(p);
    }
    if (s.items) contar(s.items);
  };
  const strict = DEFINICOES.filter((d) => d.strict);
  for (const d of strict) contar(d.input_schema);
  assert.ok(strict.length <= LIMITES_STRICT.ferramentas, `${strict.length} ferramentas strict`);
  assert.ok(opcionais <= LIMITES_STRICT.opcionais, `${opcionais} parâmetros opcionais`);
  assert.ok(unioes <= LIMITES_STRICT.unioes, `${unioes} parâmetros com tipo união (a API recusa acima de ${LIMITES_STRICT.unioes})`);
});

test('atendente: resposta barrada depois de uma ferramenta é refeita sem rodar a ferramenta de novo (auditoria 07/12/2026)', async () => {
  const { horariosLivres } = await import('../../ferramentas/lib/atendimento/ferramentas.mjs');
  const esc = mkdtempSync(join(tmpdir(), 'adv-barrada-'));
  try {
    mkdirSync(join(esc, 'casos'));
    const cfg = lerConfigAtendimento(esc, { exigir: false });
    Object.assign(cfg.escritorio, { nome: 'Escritório Fictício', advogada: 'Dra. Fictícia', cidade_uf: 'X/UF' });
    const agora = new Date('2026-12-07T10:00:00-03:00');
    const h = horariosLivres(esc, cfg, agora)[0];
    const uso = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: `t-${name}`, name, input }] });
    const diz = (text) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });
    const ficha = { nome: 'Maria Fictícia', cidade_uf: null, idade: null, beneficio: 'aposentadoria', roteiro: null, ja_pediu_ao_inss: null, numero_beneficio: null, resumo: 'teste' };
    const fila = [uso('registrar_ficha', ficha), uso('agendar_consulta', { data: h.data, hora: h.hora, modalidade: 'video' }),
      diz('Marcado! Eu garanto que vai dar certo.'), diz('Consulta marcada. Até lá!')];
    const chamadas = [];
    const cliente = { beta: { messages: { create: async (p) => { chamadas.push({ messages: structuredClone(p.messages) }); return fila.shift(); } } } };
    const r = await atender({ escritorio: esc, cfg, cliente, agora, entrada: { numero: '5500999990000', nome: 'Maria Fictícia', id: 'm1', tipo: 'text', texto: 'quero marcar' } });
    assert.equal(r.enviar.at(-1), 'Consulta marcada. Até lá!');
    assert.deepEqual(r.estado.consulta, { data: h.data, hora: h.hora, modalidade: 'video' });
    assert.ok(r.eventos.some((e) => e.tipo === 'barrada'), '"garanto" é barrado');
    // A correção vem depois do resultado da ferramenta, sem recomeçar o turno.
    const ultima = chamadas.at(-1).messages;
    assert.equal(ultima.at(-1).role, 'system');
    assert.match(ultima.at(-1).content, /já está feito/);
    assert.ok(ultima.some((m) => Array.isArray(m.content) && m.content.some((c) => c.type === 'tool_result' && !c.is_error && /Consulta marcada/.test(c.content))));
    assert.ok(!JSON.stringify(ultima.filter((m) => m.role === 'assistant')).includes('garanto'), 'a resposta barrada não volta para o modelo');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('0.151.0: o que a pessoa disse vai na mensagem dela, nunca na de sistema (M4)', async () => {
  const raiz = escritorioDeTeste();
  const modelo = criarModeloFalso();
  const cfg = lerConfigAtendimento(raiz);
  await atender({ escritorio: raiz, cfg, cliente: modelo, agora: AGORA, entrada: msg('meu nome é Joana Fictícia e quero me aposentar') });
  await atender({ escritorio: raiz, cfg, cliente: modelo, agora: AGORA, entrada: msg('bom dia') });
  const ultimas = modelo.chamadas.at(-1).messages;
  assert.ok(!ultimas.filter((m) => m.role === 'system').some((m) => String(m.content).includes('Joana')), 'nome fora do canal do operador');
  const dela = ultimas.filter((m) => m.role === 'user' && Array.isArray(m.content) && m.content[0].type === 'text').at(-1);
  assert.match(dela.content[0].text, /^DADOS DO ATENDIMENTO .*Joana Fictícia/);
  assert.equal(dela.content.at(-1).text, 'bom dia');
  rmSync(raiz, { recursive: true, force: true });
});

test('0.151.0: mudou a configuração, a conversa do modelo recomeça (M5)', async () => {
  const raiz = escritorioDeTeste();
  const modelo = criarModeloFalso();
  const cfg = lerConfigAtendimento(raiz);
  const diz = (c, t) => atender({ escritorio: raiz, cfg: c, cliente: modelo, agora: AGORA, entrada: msg(t) });
  await diz(cfg, 'quero informação');
  await diz(cfg, 'outra coisa');
  const antes = modelo.chamadas.at(-1).messages.length;
  assert.ok(antes > 3, 'a mesma configuração mantém o histórico');
  await diz({ ...cfg, modelo: { ...cfg.modelo, id: 'claude-haiku-5-5' } }, 'e agora');
  assert.equal(modelo.chamadas.at(-1).messages.length, 3, 'só o turno de agora (pessoa, sistema e a resposta)');
  rmSync(raiz, { recursive: true, force: true });
});

test('0.151.0: teto de gasto — por contato e por dia; avisa uma vez, vai para a fila e volta no dia seguinte (M3)', async () => {
  const raiz = escritorioDeTeste();
  const modelo = criarModeloFalso();
  const base = lerConfigAtendimento(raiz);
  assert.deepEqual(base.limites, { teto_dia_usd: 10, respostas_por_contato_dia: 40 });
  const cfg = { ...base, limites: { teto_dia_usd: 10, respostas_por_contato_dia: 1 } };
  const diz = (t, agora = AGORA, c = cfg) => atender({ escritorio: raiz, cfg: c, cliente: modelo, agora, entrada: msg(t) });
  await diz('quero informação');
  const n = modelo.chamadas.length;
  const r = await diz('mais uma pergunta');
  assert.equal(modelo.chamadas.length, n, 'não chama o modelo');
  assert.equal(r.eventos.find((x) => x.tipo === 'limite_de_uso').teto, 'contato');
  assert.equal(r.enviar.length, 1);
  assert.equal((await diz('e então?')).enviar.length, 0, 'avisa uma vez por dia');
  assert.ok(lerFila(raiz).some((f) => f.motivo === 'limite_de_uso'));
  await diz('bom dia', new Date('2026-12-03T10:00:00'));
  assert.equal(modelo.chamadas.length, n + 1, 'no dia seguinte a IA volta');
  // Por dia, em dólares: o gasto vem do usage da API.
  const { registrarChamada, lerUso } = await import('../../ferramentas/lib/atendimento/uso.mjs');
  const { custoDoUso } = await import('../../ferramentas/lib/nucleo/precos.mjs');
  assert.equal(custoDoUso('claude-sonnet-5-5', { input_tokens: 1_000_000, output_tokens: 100_000, cache_read_input_tokens: 1_000_000 }), 3.2);
  registrarChamada(raiz, 11, AGORA);
  assert.equal((await diz('oi', AGORA, base)).eventos.find((x) => x.tipo === 'limite_de_uso').teto, 'dia');
  // LGPD: apagar o contato tira o id da contagem.
  apagarContato(raiz, idDoContato(NUM), { por: 'Advogada (fictício)', confirmar: true });
  assert.ok(!JSON.stringify(lerUso(raiz)).includes(idDoContato(NUM)));
  rmSync(raiz, { recursive: true, force: true });
});
