// Ferramentas do atendente do WhatsApp (serviço B). Cada uma tem o esquema para a API do Claude (strict) e a execução,
// que só mexe nos arquivos do escritório: estado do contato, fila, caso (criarCaso/agendar). Nenhuma envia mensagem:
// o que sai para o cliente é decidido no atendente, depois das guardas.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroAdv } from '../nucleo/erro.mjs';
import { paraDia, paraIso, iso, hojeLocal } from '../nucleo/datas.mjs';
import { contarPrazo, criarCalendario, PRAZOS_COMUNS } from '../escritorio/prazos.mjs';
import { criarCaso, agendar, listarCasos, lerCaso, atualizarCampos, alterarCaso, registrarPrazo, pastaPadrao } from '../escritorio/caso.mjs';
import { GATILHOS_HANDOFF } from './regras.mjs';
import { entrarNaFila } from './estado.mjs';
import { cpfValido, faltaDoCliente } from '../escritorio/contratacao.mjs';
import { ROTEIROS, CAMPOS_DOS_ROTEIROS, CRITERIOS_FORA_DO_PERFIL, registrarDados, conferirForaDoPerfil, estimarRendaBpc, estimarCoberturaInss, estimarMaternidade, estimarPrazoTrabalhista, ROTEIROS_TRABALHISTAS, PARENTESCOS, ESTADOS_CIVIS, TIPOS_RENDA, TIPOS_COBERTURA, FATOS_MATERNIDADE, CATEGORIAS_MATERNIDADE } from './roteiros.mjs';
import { propostaVigente } from './propostas.mjs';
import { anotar } from '../escritorio/caso.mjs';
import { casosDoTelefone, ligarAoCaso, situacaoDoCaso, textoDaSituacao } from './cliente.mjs';
import { levarAceiteAoCaso, avisarPreparoDoContrato, migrarDocumentosDoContato } from './fechamento.mjs';

const MENSAGENS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'modelos', 'mensagens');

/** Benefício falado na conversa → benefício do caso e lista de documentos. */
export const BENEFICIOS_ATENDIMENTO = {
  aposentadoria: { caso: 'aposentadoria', lista: 'aposentadoria' },
  bpc_loas: { caso: 'bpc_loas', lista: 'bpc' },
  aposentadoria_rural: { caso: 'aposentadoria_rural', lista: 'rural' },
  salario_maternidade: { caso: 'salario_maternidade', lista: 'maternidade' },
  incapacidade: { caso: 'incapacidade', lista: 'incapacidade' },
  auxilio_acidente: { caso: 'auxilio_acidente', lista: 'incapacidade' },
  pensao_por_morte: { caso: 'pensao_por_morte', lista: null },
  outro: { caso: 'outro', lista: null },
  nao_sabe: { caso: 'outro', lista: null },
};
/** Prazos que o atendente pode estimar (os administrativos que chegam pelo WhatsApp). */
export const PRAZOS_DO_ATENDIMENTO = ['recurso_crps', 'cumprimento_exigencia_inss'];

const texto = { type: 'string' };
const textoOuNulo = { type: ['string', 'null'] };
const esquema = (props) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });

/**
 * Limites da API para esquemas `strict` (platform.claude.com/docs/en/build-with-claude/structured-outputs, "Schema
 * complexity limits", lido em 07/12/2026): por requisição, até 20 ferramentas strict, 24 parâmetros opcionais e 16
 * parâmetros com tipo união (`["string", "null"]`). Acima disso, erro 400 em toda mensagem. O teste `atendimento` conta.
 * Fica sem strict a ferramenta cujas entradas o código já confere (CPF, data, texto).
 */
export const LIMITES_STRICT = { ferramentas: 20, opcionais: 24, unioes: 16 };
export const SEM_STRICT = ['registrar_dados_contrato'];

export const DEFINICOES = [
  {
    name: 'registrar_ficha',
    description: 'Grava o que a pessoa contou (pré-qualificação). Chame sempre que ela der uma informação nova. Campos sem informação vão como null.',
    input_schema: esquema({
      nome: textoOuNulo, cidade_uf: textoOuNulo, idade: { type: ['integer', 'null'] },
      beneficio: { type: ['string', 'null'], enum: [...Object.keys(BENEFICIOS_ATENDIMENTO), null] },
      roteiro: { type: ['string', 'null'], enum: [...Object.keys(ROTEIROS), null], description: 'O roteiro do assunto (ver "Roteiros"); grave assim que o assunto ficar claro.' },
      ja_pediu_ao_inss: { type: ['string', 'null'], enum: ['sim', 'nao', 'nao_sabe', null] },
      numero_beneficio: textoOuNulo,
      resumo: { type: 'string', description: 'O pedido em uma ou duas frases, nas palavras da pessoa.' },
    }),
  },
  {
    name: 'registrar_dados_roteiro',
    description: 'Grava os dados do roteiro escolhido (lista "Dados" do roteiro). Valor sempre como texto: número com dígitos, sim/não/não sabe. Chame a cada informação nova.',
    input_schema: esquema({ dados: { type: 'array', items: esquema({ campo: { type: 'string', enum: CAMPOS_DOS_ROTEIROS }, valor: texto }) } }),
  },
  {
    name: 'estimar_renda_bpc',
    description: 'Estima a renda por pessoa do BPC com o grupo da casa (só quem é do grupo conta; o cálculo decide o que entra). Não conte o resultado à pessoa: use para seguir o roteiro.',
    input_schema: esquema({
      membros: { type: 'array', items: esquema({
        parentesco: { type: 'string', enum: PARENTESCOS, description: 'Em relação a quem vai receber; quem vai receber é "requerente".' },
        estado_civil: { type: ['string', 'null'], enum: [...ESTADOS_CIVIS, null] },
        idade: { type: ['integer', 'null'] }, deficiencia: { type: 'boolean' },
        rendas: { type: 'array', items: esquema({ tipo: { type: 'string', enum: TIPOS_RENDA }, valor: { type: 'number' } }) },
      }) },
      despesas_saude: { type: 'number', description: 'Gastos mensais fixos com saúde que têm recibo; 0 se não houver.' },
    }),
  },
  {
    name: 'estimar_cobertura_inss',
    description: 'Estima se a pessoa estava coberta pelo INSS (qualidade de segurado) na data do fato (início da incapacidade, acidente ou parto), pelo que ela contou. Não conte o resultado: use para seguir o roteiro. Datas como DD/MM/AAAA ou MM/AAAA.',
    input_schema: esquema({
      data_fato: texto,
      ultima_contribuicao: { type: ['string', 'null'], description: 'Último mês com carteira ou contribuição (MM/AAAA); null se não souber.' },
      tipo: { type: 'string', enum: TIPOS_COBERTURA, description: 'Como contribuía nesse último mês.' },
      mais_de_120: { type: 'boolean', description: 'Contribuiu mais de 10 anos sem parar.' },
      desempregado: { type: 'boolean', description: 'Ficou desempregado depois do último trabalho.' },
      beneficio_ate: { type: ['string', 'null'], description: 'Até quando recebeu auxílio-doença (MM/AAAA); null se não recebeu.' },
    }),
  },
  {
    name: 'estimar_prazo_trabalhista',
    description: 'Prazo de 2 anos depois da saída da empresa para a ação trabalhista. Não conte o resultado: use para seguir o roteiro. Perto do fim, avisa a equipe com prioridade.',
    input_schema: esquema({ data_saida: { type: 'string', description: 'Data em que saiu da empresa (DD/MM/AAAA ou MM/AAAA).' } }),
  },
  {
    name: 'estimar_maternidade',
    description: 'Salário-maternidade pelo motor do adv: quem paga, período e se já passaram 5 anos para pedir. Não conte o resultado: use para seguir o roteiro.',
    input_schema: esquema({
      fato: { type: 'string', enum: FATOS_MATERNIDADE },
      data: { type: 'string', description: 'DD/MM/AAAA do parto, da adoção ou da guarda (prevista, se ainda grávida).' },
      categoria: { type: 'string', enum: CATEGORIAS_MATERNIDADE, description: 'Situação da mãe na data.' },
    }),
  },
  {
    name: 'marcar_fora_do_perfil',
    description: 'Um critério do roteiro não bate: anota e passa a conversa à equipe, que decide. Nunca diga que a pessoa não tem direito; depois, só a frase neutra que o resultado indicar.',
    input_schema: esquema({ criterio: { type: 'string', enum: CRITERIOS_FORA_DO_PERFIL }, detalhe: { type: 'string', description: 'O que a pessoa disse que levou ao critério, em uma frase.' } }),
  },
  {
    name: 'apresentar_proposta_padrao',
    description: 'Apresenta a proposta padrão aprovada pela advogada para o roteiro (o sistema manda o texto exato logo depois da sua mensagem e pergunta se fica bom). Só quando o turno disser que há proposta padrão aprovada.',
    input_schema: esquema({}),
  },
  {
    name: 'registrar_resposta_proposta',
    description: 'Registra o que a pessoa respondeu à proposta: aceitou ("sim", "fica bom", "vamos fazer", "o que precisa?"), objecao (hesitou: "vou pensar", "achei caro") ou recusou (depois de a objeção ter sido respondida uma vez). "Entendi", "hum" e "legal" não são aceite.',
    input_schema: esquema({ resposta: { type: 'string', enum: ['aceitou', 'objecao', 'recusou'] }, detalhe: { type: 'string', description: 'O que a pessoa disse, em uma frase.' } }),
  },
  {
    name: 'contar_prazo',
    description: 'Estima o prazo do INSS a partir da data em que a pessoa recebeu a carta (ciência). Avisa a advogada na hora. Use só com a data dita pela pessoa.',
    input_schema: esquema({ tipo: { type: 'string', enum: PRAZOS_DO_ATENDIMENTO }, data_ciencia: { type: 'string', description: 'AAAA-MM-DD' } }),
  },
  {
    name: 'horarios_disponiveis',
    description: 'Lista os próximos horários livres para a consulta com a advogada.',
    input_schema: esquema({}),
  },
  {
    name: 'agendar_consulta',
    description: 'Marca a consulta num horário que horarios_disponiveis devolveu, depois que a pessoa escolheu e confirmou. Precisa do nome na ficha.',
    input_schema: esquema({ data: { type: 'string', description: 'AAAA-MM-DD' }, hora: { type: 'string', description: 'HH:MM' }, modalidade: { type: 'string', enum: ['presencial', 'video'] } }),
  },
  {
    name: 'lista_documentos',
    description: 'Devolve a lista oficial de documentos do benefício para você enviar (com o passo a passo do CNIS).',
    input_schema: esquema({ beneficio: { type: 'string', enum: Object.keys(BENEFICIOS_ATENDIMENTO) } }),
  },
  {
    name: 'registrar_dados_contrato',
    description: 'Grava os dados que entram no contrato e nas procurações (só depois de a proposta aprovada ter sido enviada e a pessoa ter aceitado). Peça poucos por mensagem e só o que falta; campos sem informação vão como null. Não repita o CPF inteiro de volta.',
    input_schema: esquema({
      cpf: textoOuNulo, rg: textoOuNulo, nascimento: { type: ['string', 'null'], description: 'AAAA-MM-DD' }, nacionalidade: textoOuNulo,
      estado_civil: textoOuNulo, profissao: textoOuNulo, endereco: { type: ['string', 'null'], description: 'Rua, número, bairro, CEP.' }, cidade_uf: { type: ['string', 'null'], description: 'Cidade/UF.' }, email: textoOuNulo,
    }),
  },
  {
    name: 'registrar_consentimento',
    description: 'Grava a resposta da pessoa ao pedido de autorização para documentos de saúde (só depois de o pedido ter sido feito).',
    input_schema: esquema({ resposta: { type: 'string', enum: ['sim', 'nao'] } }),
  },
  {
    name: 'situacao_do_caso',
    description: 'Só para quem já é cliente (fase cliente): lê a situação do caso dela (etapa, próximo passo, compromissos, prazos conferidos, documentos que faltam). Responda só com o que voltar.',
    input_schema: esquema({}),
  },
  {
    name: 'chamar_pessoa',
    description: 'Passa a conversa para a advogada ou a equipe. Use em qualquer gatilho da lista. Depois disso, você para de responder nesta conversa.',
    input_schema: esquema({ motivo: { type: 'string', enum: Object.keys(GATILHOS_HANDOFF) }, resumo: { type: 'string', description: 'O que a pessoa precisa, em uma frase, para quem vai assumir.' } }),
  },
].map((d) => (SEM_STRICT.includes(d.name) ? d : { ...d, strict: true }));

const br = (isoData) => isoData.split('-').reverse().join('/');

/** Próximos horários livres para consulta (dias e horários da configuração, menos os já marcados no escritório). */
export function horariosLivres(escritorio, cfg, agora, quantos = 6) {
  const ocupados = new Set(listarCasos(escritorio).flatMap((p) => (lerCaso(p).agenda || []).filter((e) => e.tipo === 'atendimento' && !e.realizado).map((e) => `${e.data} ${e.hora}`)));
  const hoje = paraDia(hojeLocal(agora));
  const cal = criarCalendario({ justica: 'administrativo' });
  const r = [];
  for (let d = hoje + cfg.consultas.antecedencia_dias; d <= hoje + cfg.consultas.janela_dias && r.length < quantos; d++) {
    const data = paraIso(d);
    const sem = new Date(`${data}T12:00:00Z`).getUTCDay();
    if (!cfg.consultas.dias.includes(sem) || cal.motivo(data)) continue;
    for (const hora of cfg.consultas.horarios) if (!ocupados.has(`${data} ${hora}`) && r.length < quantos) r.push({ data, hora });
  }
  return r;
}

/** Abre o caso do contato (etapa contato) na primeira vez que ele precisa existir. */
export function garantirCaso(escritorio, estado) {
  if (estado.caso && existsSync(join(estado.caso, 'caso.json'))) return estado.caso;
  // Já há um caso com este telefone (cadastrado pelo painel, por exemplo): é o dele, sem caso duplicado (Lote 3). Com mais
  // de um, a equipe escolhe (vincular_caso) e um caso novo não é aberto às cegas.
  const doTelefone = casosDoTelefone(escritorio, estado.numero).filter((x) => !x.arquivado);
  if (doTelefone.length === 1) return ligarAoCaso(escritorio, estado, doTelefone[0].pasta);
  if (doTelefone.length > 1) throw new ErroAdv('O telefone desta pessoa está em mais de um caso: chame uma pessoa (nao_sabe) para a equipe escolher o caso.');
  const beneficio = BENEFICIOS_ATENDIMENTO[estado.ficha.beneficio]?.caso || 'outro';
  // Pasta padrão do escritório: <ano>-<nº>-<nome>-<benefício> (o detalhe a equipe acrescenta, se quiser, ao abrir o caso).
  const pasta = pastaPadrao(escritorio, { nome: estado.ficha.nome || estado.nome_perfil || 'contato', beneficio });
  criarCaso(pasta, { beneficio, apelido: estado.ficha.nome || estado.nome_perfil || estado.id });
  atualizarCampos(pasta, 'cliente', {
    nome: estado.ficha.nome || '', telefone: /@lid$/.test(estado.numero) ? '' : estado.numero, cidade_uf: estado.ficha.cidade_uf || '', canal_preferido: 'whatsapp', origem: estado.origem?.canal || 'whatsapp',
    ...(estado.consentimento === true ? { consentimento_lgpd: true, consentimento_em: estado.consentimento_em.slice(0, 10) } : {}),
  });
  if (estado.origem && estado.origem.canal !== 'whatsapp') alterarCaso(pasta, (c) => { c.origem_contato = { canal: estado.origem.canal, anuncio_id: estado.origem.id || '', titulo: estado.origem.titulo || '', url: estado.origem.url || '', em: estado.origem.em || '' }; });
  if (estado.ficha.numero_beneficio) alterarCaso(pasta, (c) => { c.processos = [...(c.processos || []), { numero: estado.ficha.numero_beneficio, tipo: 'administrativo', tribunal: 'inss' }]; });
  estado.caso = pasta;
  migrarDocumentosDoContato(escritorio, estado); // o que veio antes do caso (Lote 4)
  return pasta;
}

const tokensDoNome = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/).filter((t) => t.length > 1 && !['da', 'de', 'do', 'das', 'dos', 'e'].includes(t));
/**
 * O nome novo é da mesma pessoa? ("Maria" → "Maria da Silva" sim; "Maria Souza" → "José Souza" não.) Vale quando todas
 * as palavras do nome mais curto estão no mais longo e o primeiro nome é o mesmo.
 */
export function mesmoTitular(atual, novo) {
  const a = tokensDoNome(atual), b = tokensDoNome(novo);
  if (!a.length || !b.length) return true;
  const [curto, longo] = a.length <= b.length ? [a, b] : [b, a];
  return a[0] === b[0] && curto.every((t) => longo.includes(t));
}

/** Depois do aceite, com o nome: abre o caso (se preciso) e anota o aceite nele, uma vez só. */
function registrarAceiteNoCaso(escritorio, estado) {
  const p = estado.proposta;
  if (!p?.aceita_em || p.aceite_no_caso || !estado.ficha.nome) return null;
  const pasta = garantirCaso(escritorio, estado);
  anotar(pasta, { texto: `Aceitou pelo WhatsApp a proposta ${p.origem === 'padrao' ? `padrão (${p.roteiro})` : 'enviada'}${p.aprovado_por ? ` aprovada por ${p.aprovado_por}` : ''}: "${p.aceite_detalhe || ''}".`, por: 'atendimento do WhatsApp' });
  p.aceite_no_caso = true;
  levarAceiteAoCaso(pasta, p); // honorários aceitos chegam ao contrato (Lote 4)
  return pasta;
}

/**
 * Executa uma ferramenta. Devolve o texto do tool_result. Lança ErroAdv para entrada inválida (vira is_error).
 * `ctx` = { escritorio, cfg, estado, agora, eventos[] } — eventos registra o que aconteceu (handoff, urgência, caso).
 */
export function executar(nome, entrada, ctx) {
  const { escritorio, cfg, estado, agora, eventos } = ctx;
  switch (nome) {
    case 'registrar_ficha': {
      // Telefone compartilhado (bug 4): o titular não troca pela conversa; o CPF de outra pessoa entraria no caso dele.
      if (entrada.nome && estado.ficha.nome && !mesmoTitular(estado.ficha.nome, entrada.nome)) {
        throw new ErroAdv(`Este número já está com ${estado.ficha.nome}. Não troque o nome: pergunte se a pessoa fala por ${estado.ficha.nome.split(' ')[0]}. Se for outra pessoa com assunto próprio, use chamar_pessoa (nao_sabe) dizendo isso no resumo.`);
      }
      for (const [k, v] of Object.entries(entrada)) if (v !== null && v !== '') estado.ficha[k] = v;
      if (estado.fase === 'novo') estado.fase = 'qualificacao';
      if (estado.caso) atualizarCampos(estado.caso, 'cliente', { ...(estado.ficha.nome ? { nome: estado.ficha.nome } : {}), ...(estado.ficha.cidade_uf ? { cidade_uf: estado.ficha.cidade_uf } : {}) });
      // Aceitou antes de dizer o nome (bug 5): com o nome, o caso abre e o aceite vai para ele.
      if (registrarAceiteNoCaso(escritorio, estado)) return `Ficha atualizada e aceite registrado no caso. Agora colha os dados do contrato com registrar_dados_contrato, poucos por mensagem. Ficha: ${JSON.stringify(estado.ficha)}`;
      return `Ficha atualizada: ${JSON.stringify(estado.ficha)}`;
    }
    case 'registrar_dados_contrato': {
      // Só depois do ACEITE registrado (bug 5), ou com o contrato já enviado pela advogada.
      if (!estado.proposta || !(estado.proposta.aceita_em || estado.fase === 'contrato')) throw new ErroAdv('Dados do contrato só depois de a pessoa aceitar a proposta aprovada (registrar_resposta_proposta aceitou). Antes disso, não peça CPF nem endereço.');
      if (!estado.ficha.nome) throw new ErroAdv('Antes dos dados do contrato, pergunte o nome completo e grave com registrar_ficha.');
      if (!estado.caso) registrarAceiteNoCaso(escritorio, estado) || garantirCaso(escritorio, estado);
      const v = Object.fromEntries(Object.entries(entrada).filter(([, x]) => x !== null && String(x).trim() !== '').map(([k, x]) => [k, String(x).trim()]));
      if (v.cpf && !cpfValido(v.cpf)) throw new ErroAdv('Esse CPF não confere (dígitos verificadores). Peça para a pessoa conferir e mandar de novo.');
      if (v.cpf) v.cpf = v.cpf.replace(/\D/g, '').replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
      if (v.nascimento && !/^\d{4}-\d{2}-\d{2}$/.test(v.nascimento)) throw new ErroAdv('nascimento deve ser AAAA-MM-DD');
      if (!lerCaso(estado.caso).cliente?.nome) v.nome = estado.ficha.nome; // caso cadastrado sem o nome (Lote 4)
      atualizarCampos(estado.caso, 'cliente', v);
      const falta = faltaDoCliente(estado.caso);
      if (!falta.length) {
        eventos.push({ tipo: 'dados_contrato_completos' });
        if (avisarPreparoDoContrato(escritorio, estado, agora)) eventos.push({ tipo: 'preparar_contrato' });
      }
      return falta.length ? `Gravado. Ainda faltam: ${falta.join(', ')}. Peça só isso, um ou dois por mensagem.` : 'Todos os dados do contrato estão completos. Agradeça e diga que a advogada confere e envia o contrato para assinatura; não prometa prazo.';
    }
    case 'registrar_dados_roteiro': {
      const g = registrarDados(estado, entrada.dados);
      if (estado.fase === 'novo') estado.fase = 'qualificacao';
      return g.length ? `Gravado: ${g.join(', ')}. Dados do roteiro: ${JSON.stringify(estado.ficha.dados)}` : 'Nada novo para gravar.';
    }
    case 'estimar_renda_bpc': {
      if (estado.ficha.roteiro !== 'bpc') throw new ErroAdv('Só no roteiro bpc.');
      const r = estimarRendaBpc(entrada, agora);
      estado.ficha.dados = { ...(estado.ficha.dados || {}), renda_por_pessoa: r.per_capita_com_despesas, pessoas_na_casa: estado.ficha.dados?.pessoas_na_casa ?? entrada.membros.length };
      estado.renda_bpc = { ...r, em: new Date(agora).toISOString() };
      const acima = r.faixa_com_despesas === 'acima_do_meio';
      return `Estimativa (não diga a faixa nem conclua nada): ${r.pessoas} pessoa(s) no grupo${r.fora_do_grupo ? `, ${r.fora_do_grupo} fora do grupo` : ''}; faixa ${r.faixa}${entrada.despesas_saude > 0 ? `, com gastos de saúde ${r.faixa_com_despesas}` : ''}. ${acima ? (entrada.despesas_saude > 0 ? 'Ainda acima de 1/2: faça o resumo, peça confirmação e use marcar_fora_do_perfil renda_acima.' : 'Acima de 1/2: pergunte os gastos fixos com saúde que têm recibo e rode de novo.') : 'Siga o roteiro.'}`;
    }
    case 'estimar_cobertura_inss': {
      if (!['incapacidade', 'auxilio_acidente', 'maternidade'].includes(estado.ficha.roteiro)) throw new ErroAdv('Só nos roteiros incapacidade, auxilio_acidente e maternidade.');
      const r = estimarCoberturaInss(entrada, agora);
      estado.cobertura_inss = { ...r, em: new Date(agora).toISOString() };
      estado.ficha.dados = { ...(estado.ficha.dados || {}), cobertura_inss: r.coberto ? `coberto (graça até ${br(r.perda || r.data_fato)})` : `fora do período de graça desde ${br(r.perda)}` };
      return r.coberto
        ? 'Estimativa (não conte à pessoa): estava coberta pelo INSS na data. Siga o roteiro.'
        : `Estimativa (não conte à pessoa nem diga que perdeu o direito): pelo que ela contou, a cobertura do INSS acabou em ${br(r.perda)}, antes da data do fato. Confirme as datas (pode ter havido outro trabalho, desemprego ou benefício depois); se confirmar, faça um resumo e use marcar_fora_do_perfil sem_cobertura_inss.`;
    }
    case 'estimar_prazo_trabalhista': {
      if (!ROTEIROS_TRABALHISTAS.includes(estado.ficha.roteiro)) throw new ErroAdv(`Só nos roteiros ${ROTEIROS_TRABALHISTAS.join(', ')}.`);
      const r = estimarPrazoTrabalhista(entrada, agora);
      estado.prazo_trabalhista = { ...r, em: new Date(agora).toISOString() };
      estado.ficha.dados = { ...(estado.ficha.dados || {}), prazo_trabalhista: `${r.passou ? 'passou' : 'dentro'} dos 2 anos (até ${br(r.limite)})` };
      if (r.perto) {
        entrarNaFila(escritorio, estado, { motivo: 'prazo_correndo', resumo: `Ação trabalhista: saída em ${br(r.data_saida)}${r.so_mes ? ' (só mês e ano)' : ''}, prazo de 2 anos até ${br(r.limite)} (estimativa; conferir o aviso prévio)`, urgente: true });
        eventos.push({ tipo: 'prazo', vencimento: r.limite, vencido: false });
      }
      if (r.passou) return `Estimativa (não conte à pessoa nem diga que perdeu o direito): pela data informada, os 2 anos acabaram em ${br(r.limite)}. Confirme a data da saída (o aviso prévio pode estender); se confirmar, faça um resumo e use marcar_fora_do_perfil prescricao_bienal.`;
      return r.perto ? `Prazo perto do fim (${br(r.limite)}): a advogada já foi avisada com prioridade. Diga à pessoa que há prazo e que a advogada vai olhar com prioridade, sem dar a data como certa. Siga o roteiro.` : 'Estimativa (não conte à pessoa): dentro do prazo. Siga o roteiro.';
    }
    case 'estimar_maternidade': {
      if (estado.ficha.roteiro !== 'maternidade') throw new ErroAdv('Só no roteiro maternidade.');
      const r = estimarMaternidade(entrada, agora);
      estado.maternidade = { ...entrada, ...r, em: new Date(agora).toISOString() };
      estado.ficha.dados = { ...(estado.ficha.dados || {}), prazo_maternidade: `${r.passou_5_anos ? 'passou' : 'dentro'} do prazo de 5 anos (até ${br(r.limite_para_pedir)}); paga: ${r.quem_paga}` };
      const empresa = /empresa/.test(r.quem_paga);
      return `Estimativa (não conte à pessoa): ${r.passou_5_anos ? `já passaram 5 anos (o limite era ${br(r.limite_para_pedir)}): pergunte a idade da mãe no parto; com 16 anos ou mais, faça o resumo e use marcar_fora_do_perfil fato_ha_mais_de_5_anos.` : 'dentro do prazo para pedir.'} ${empresa ? 'Empregada com carteira: quem paga é a empresa; pergunte se o contrato continuava e se a empresa pagou.' : 'Quem paga é o INSS.'} Siga o roteiro.`;
    }
    case 'marcar_fora_do_perfil': {
      const desc = conferirForaDoPerfil(estado, entrada.criterio, cfg);
      estado.pessoa_no_controle = true;
      estado.fora_do_perfil = { criterio: entrada.criterio, detalhe: entrada.detalhe, em: new Date(agora).toISOString() };
      entrarNaFila(escritorio, estado, { motivo: 'fora_do_perfil', resumo: `Fora do perfil (${entrada.criterio}: ${desc}). ${entrada.detalhe}`, urgente: false });
      eventos.push({ tipo: 'handoff', motivo: 'fora_do_perfil', criterio: entrada.criterio });
      return `Anotado e passado à equipe. Responda só com uma frase neutra, sem explicar o critério e sem dizer que não tem direito, por exemplo: "Obrigada por me contar tudo isso. Vou passar para ${cfg.escritorio.advogada || 'a advogada'} olhar com atenção, e a resposta chega por aqui."`;
    }
    case 'apresentar_proposta_padrao': {
      if (estado.proposta) throw new ErroAdv('A proposta já foi apresentada: repita o texto dela, sem mudar nada.');
      const v = propostaVigente(escritorio, estado.ficha.roteiro);
      if (!v) throw new ErroAdv('Não há proposta padrão aprovada para este roteiro: quem pergunta preço vai para a advogada (chamar_pessoa honorarios).');
      estado.proposta = { texto: v.texto, sha256: v.sha256, aprovado_por: v.aprovado_por, aprovado_em: v.aprovado_em, origem: 'padrao', roteiro: v.roteiro, apresentada_em: new Date(agora).toISOString(), objecoes: 0 };
      estado.fase = 'proposta';
      ctx.anexar = [...(ctx.anexar || []), v.texto, 'Fica bom assim para você?'];
      eventos.push({ tipo: 'proposta_padrao', roteiro: v.roteiro });
      return 'O sistema manda a proposta exatamente como a advogada aprovou, logo depois da sua mensagem, e pergunta se fica bom. Escreva só uma frase curta de introdução, sem valores e sem perguntas.';
    }
    case 'registrar_resposta_proposta': {
      const p = estado.proposta;
      if (!p) throw new ErroAdv('Nenhuma proposta foi apresentada nesta conversa.');
      p.respostas = [...(p.respostas || []), { resposta: entrada.resposta, detalhe: entrada.detalhe, em: new Date(agora).toISOString() }].slice(-20);
      if (entrada.resposta === 'objecao') {
        p.objecoes = (p.objecoes || 0) + 1;
        if (estado.ficha.roteiro && ROTEIROS[estado.ficha.roteiro]?.campos.objecao) estado.ficha.dados = { ...(estado.ficha.dados || {}), objecao: entrada.detalhe };
        eventos.push({ tipo: 'objecao' });
        return p.objecoes > 1
          ? 'Segunda objeção: não insista. Diga que a pessoa pode pensar com calma e chamar aqui quando quiser; se ela recusar, registre recusou.'
          : 'Responda a objeção uma vez, com a base do roteiro, sem pressionar nem inventar urgência, e pergunte de novo se fica bom.';
      }
      if (entrada.resposta === 'recusou') {
        if (!p.objecoes) throw new ErroAdv('Antes de registrar a recusa, pergunte uma vez o que impede e responda (registre como objecao).');
        estado.pessoa_no_controle = true;
        entrarNaFila(escritorio, estado, { motivo: 'fora_do_perfil', resumo: `Recusou a proposta padrão (${p.roteiro}). ${entrada.detalhe}` });
        eventos.push({ tipo: 'handoff', motivo: 'fora_do_perfil', criterio: 'proposta_recusada' });
        return 'Recusa registrada e passada à equipe. Responda só com uma frase gentil, sem insistir: a pessoa pode chamar aqui quando quiser.';
      }
      p.aceita_em = new Date(agora).toISOString();
      p.aceite_detalhe = entrada.detalhe;
      eventos.push({ tipo: 'proposta_aceita', roteiro: p.roteiro });
      if (!estado.ficha.nome) return 'Aceite registrado. Pergunte o nome completo e grave com registrar_ficha (o caso abre com ele); depois colha os dados do contrato com registrar_dados_contrato.';
      registrarAceiteNoCaso(escritorio, estado);
      if (avisarPreparoDoContrato(escritorio, estado, agora)) { eventos.push({ tipo: 'preparar_contrato' }); return 'Aceite registrado e os dados do contrato já estão completos no cadastro. Agradeça e diga que a advogada prepara o contrato e o envia para assinatura; não prometa data.'; }
      return 'Aceite registrado no caso. Agradeça e colha os dados do contrato com registrar_dados_contrato, poucos por mensagem. Quem gera e envia o contrato é a advogada: não diga que está pronto nem prometa data.';
    }
    case 'contar_prazo': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entrada.data_ciencia)) throw new ErroAdv('data_ciencia deve ser AAAA-MM-DD');
      const tipo = PRAZOS_COMUNS[entrada.tipo];
      const r = contarPrazo({ intimacao: entrada.data_ciencia, dias: tipo.dias, contagem: tipo.contagem, calendario: criarCalendario({ justica: tipo.justica }) });
      const vencido = paraDia(r.vencimento) < paraDia(hojeLocal(agora));
      estado.prazo = { tipo: entrada.tipo, ciencia: iso(entrada.data_ciencia), vencimento: r.vencimento, fonte: tipo.fonte };
      if (estado.caso) registrarPrazo(estado.caso, { descricao: `${entrada.tipo === 'recurso_crps' ? 'Recurso ao CRPS' : 'Cumprir exigência do INSS'} (estimado pelo atendimento do WhatsApp; conferir)`, vencimento: r.vencimento, justica: 'administrativo', origem: 'whatsapp' });
      entrarNaFila(escritorio, estado, { motivo: 'prazo_correndo', resumo: `${entrada.tipo}: ciência ${br(iso(entrada.data_ciencia))}, vence ${br(r.vencimento)} (estimativa)${vencido ? ' — JÁ VENCIDO' : ''}`, urgente: true });
      eventos.push({ tipo: 'prazo', vencimento: r.vencimento, vencido });
      return vencido
        ? `Pela data informada, o prazo estimado venceu em ${br(r.vencimento)}. A advogada já foi avisada e vai ver o que ainda é possível. Não diga à pessoa que perdeu o direito.`
        : `Prazo estimado: ${br(r.vencimento)} (${tipo.dias} dias ${tipo.contagem}). É estimativa: a advogada confere. A advogada já foi avisada com prioridade.`;
    }
    case 'horarios_disponiveis': {
      const h = horariosLivres(escritorio, cfg, agora);
      if (!h.length) return 'Sem horário livre na janela configurada. Chame uma pessoa (motivo nao_sabe) para marcar.';
      return `Horários livres (${cfg.consultas.modalidades.join(' ou ')}): ${h.map((x) => `${br(x.data)} às ${x.hora}`).join('; ')}`;
    }
    case 'agendar_consulta': {
      if (!estado.ficha.nome) throw new ErroAdv('Antes de agendar, pergunte o nome completo e grave com registrar_ficha.');
      if (!cfg.consultas.modalidades.includes(entrada.modalidade)) throw new ErroAdv(`Modalidade indisponível: use ${cfg.consultas.modalidades.join(' ou ')}`);
      const livre = horariosLivres(escritorio, cfg, agora, 50).some((x) => x.data === entrada.data && x.hora === entrada.hora);
      if (!livre) throw new ErroAdv('Esse horário não está livre. Chame horarios_disponiveis de novo.');
      const pasta = garantirCaso(escritorio, estado);
      agendar(pasta, { tipo: 'atendimento', data: entrada.data, hora: entrada.hora, local: entrada.modalidade === 'video' ? 'vídeo (link enviado pela equipe)' : cfg.escritorio.endereco, descricao: `Consulta marcada pelo WhatsApp: ${estado.ficha.resumo || ''}` });
      alterarCaso(pasta, (c) => { c.proxima_acao = { descricao: `Consulta ${entrada.modalidade} em ${br(entrada.data)} às ${entrada.hora}`, data: entrada.data, responsavel: '' }; });
      if (estado.prazo) registrarPrazo(pasta, { descricao: `${estado.prazo.tipo === 'recurso_crps' ? 'Recurso ao CRPS' : 'Cumprir exigência do INSS'} (estimado pelo atendimento do WhatsApp; conferir)`, vencimento: estado.prazo.vencimento, justica: 'administrativo', origem: 'whatsapp' });
      estado.fase = 'agendado';
      estado.consulta = { data: entrada.data, hora: entrada.hora, modalidade: entrada.modalidade };
      eventos.push({ tipo: 'agendado', caso: pasta.split(/[\\/]/).pop() });
      return `Consulta marcada: ${br(entrada.data)} às ${entrada.hora}, ${entrada.modalidade === 'video' ? 'por vídeo (a equipe manda o link)' : `presencial, ${cfg.escritorio.endereco}`}. Confirme com a pessoa e mande a lista de documentos.`;
    }
    case 'lista_documentos': {
      const lista = BENEFICIOS_ATENDIMENTO[entrada.beneficio]?.lista;
      if (!lista) return 'Não há lista padrão para esse benefício: diga que a advogada passa a lista na consulta.';
      const bruto = readFileSync(join(MENSAGENS, `lista-documentos-${lista}.md`), 'utf8');
      const corpo = bruto.split('\n').filter((l) => !l.startsWith('>')).join('\n').replace(/\{\{[^}]+\}\}/g, '').replace(/\[lacuna:[^\]]*\]/g, '').trim();
      return `Lista para enviar (pode resumir, sem tirar itens):\n${corpo}`;
    }
    case 'registrar_consentimento': {
      if (!estado.consentimento_pedido) throw new ErroAdv('O pedido de autorização ainda não foi feito: não registre consentimento.');
      estado.consentimento = entrada.resposta === 'sim';
      estado.consentimento_em = new Date(agora).toISOString();
      if (estado.caso) atualizarCampos(estado.caso, 'cliente', { consentimento_lgpd: estado.consentimento, consentimento_em: estado.consentimento_em.slice(0, 10) });
      return estado.consentimento ? 'Autorização registrada. A pessoa pode mandar os documentos de saúde por aqui.' : 'Recusa registrada. Não peça documentos de saúde; a advogada trata disso na consulta.';
    }
    case 'situacao_do_caso': {
      if (estado.fase !== 'cliente' || !estado.caso) throw new ErroAdv('Só para quem já é cliente com caso ligado. Para leads, siga o roteiro; dúvida sobre processo de outra pessoa: chamar_pessoa (nao_sabe).');
      const s = situacaoDoCaso(estado.caso, agora);
      eventos.push({ tipo: 'situacao_do_caso', etapa: s.etapa });
      return textoDaSituacao(s);
    }
    case 'chamar_pessoa': {
      estado.pessoa_no_controle = true;
      entrarNaFila(escritorio, estado, { motivo: entrada.motivo, resumo: entrada.resumo, urgente: entrada.motivo === 'prazo_correndo' || entrada.motivo === 'vulnerabilidade' });
      eventos.push({ tipo: 'handoff', motivo: entrada.motivo });
      return 'Conversa passada para a equipe. Escreva só uma frase curta de despedida dizendo que a advogada continua por aqui; não faça mais perguntas.';
    }
    default:
      throw new ErroAdv(`Ferramenta desconhecida: ${nome}`);
  }
}

/**
 * Mensagens-modelo do escritório (`modelos/mensagens/`), para a lista do painel: nome, quando usar (as linhas `>` do
 * começo), o texto e os campos `{{…}}`. Só leitura; o painel nunca envia.
 */
export function listarMensagens() {
  return readdirSync(MENSAGENS).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const bruto = readFileSync(join(MENSAGENS, f), 'utf8');
    const linhas = bruto.split('\n');
    const quando = [];
    while (linhas.length && /^>\s?/.test(linhas[0])) quando.push(linhas.shift().replace(/^>\s?/, ''));
    const texto = linhas.join('\n').trim();
    return { nome: f.replace(/\.md$/, ''), quando: quando.join(' ').trim(), texto, campos: [...new Set([...texto.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((m) => m[1]))] };
  });
}
