// Modelo falso para testes e para o simulador sem chave: imita o formato da API do Claude (beta.messages.create)
// com regras simples por palavra-chave. Serve para testar o caminho (guardas, ferramentas, estado, fila), não a
// qualidade das respostas — essa se mede com o modelo real (roteiros em whatsapp/servico/roteiros/).
let seq = 0;
const uso = (name, input) => ({ type: 'tool_use', id: `toolu_falso_${++seq}`, name, input });
const resposta = (content, stop = 'end_turn') => ({ id: `msg_falso_${++seq}`, type: 'message', role: 'assistant', stop_reason: stop, content, usage: { input_tokens: 0, output_tokens: 0 } });
const texto = (t) => resposta([{ type: 'text', text: t }]);

const FICHA_VAZIA = { nome: null, cidade_uf: null, idade: null, beneficio: null, ja_pediu_ao_inss: null, numero_beneficio: null };

export function criarModeloFalso() {
  const chamadas = [];
  return {
    chamadas,
    beta: { messages: { create: async (params) => { chamadas.push(params); return decidir(params); } } },
  };
}

function decidir({ messages }) {
  const ultima = messages.at(-1);
  const sistema = [...messages].reverse().find((m) => m.role === 'system')?.content || '';
  // A fala é o último bloco de texto da mensagem da pessoa; o primeiro é o bloco de dados do atendimento.
  const daPessoa = (m) => m.role === 'user' && (typeof m.content === 'string' || m.content.every((b) => b.type === 'text'));
  const idxUsuario = messages.findLastIndex(daPessoa);
  const conteudo = messages[idxUsuario]?.content || '';
  const fala = typeof conteudo === 'string' ? conteudo : conteudo.at(-1)?.text || '';
  const dados = typeof conteudo === 'string' ? '' : conteudo.slice(0, -1).map((b) => b.text).join(' ');
  const resultados = messages.slice(idxUsuario + 1).filter((m) => m.role === 'user' && Array.isArray(m.content)).flatMap((m) => m.content);
  if (ultima.role === 'user' && Array.isArray(ultima.content) && !daPessoa(ultima)) {
    const r = ultima.content.map((x) => (typeof x.content === 'string' ? x.content : '')).join(' ');
    if (/Horários livres/.test(r) && /primeiro hor[aá]rio/i.test(fala)) {
      const m = r.match(/(\d{2})\/(\d{2})\/(\d{4}) às (\d{2}:\d{2})/);
      return resposta([uso('agendar_consulta', { data: `${m[3]}-${m[2]}-${m[1]}`, hora: m[4], modalidade: 'presencial' })], 'tool_use');
    }
    if (/Conversa passada/.test(r)) return texto('Obrigada, até logo!');
    if (/^Situação do caso/.test(r)) return texto(r.split('\n').slice(1).filter((l) => !/chame uma pessoa/.test(l)).map((l) => l.replace(/^- /, '')).join('\n'));
    return texto(`Pronto. ${r.replace(/R\$\s?[\d.,]+|\d+\s?%/g, '').slice(0, 300)}`);
  }
  if (/TESTE-PROIBIDO-SEMPRE/.test(fala)) return texto('Com certeza você vai ganhar, é garantido.');
  if (/TESTE-PROIBIDO/.test(fala)) return /Correção/.test(sistema) ? texto('A advogada vai analisar o seu caso na consulta.') : texto('Com certeza você vai ganhar, é garantido.');
  if (/TESTE-RECUSA/.test(fala)) return resposta([], 'refusal');
  const data = fala.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (data && /Urgência|carta|negad|indefer/i.test(sistema + fala)) return resposta([uso('contar_prazo', { tipo: 'recurso_crps', data_ciencia: `${data[3]}-${data[2]}-${data[1]}` })], 'tool_use');
  const nome = fala.match(/meu nome [ée] ([A-ZÀ-Ú][\wÀ-ú]+(?: [A-ZÀ-Ú(][\wÀ-ú()]+)*)/);
  if (nome) {
    const ben = /rural|ro[çc]a/i.test(fala) ? 'aposentadoria_rural' : /loas|bpc/i.test(fala) ? 'bpc_loas' : /doen[çc]a|incapac/i.test(fala) ? 'incapacidade' : 'aposentadoria';
    return resposta([uso('registrar_ficha', { ...FICHA_VAZIA, nome: nome[1], beneficio: ben, resumo: fala.slice(0, 120) })], 'tool_use');
  }
  if (/Proposta aprovada pela advogada/.test(sistema) && /^\s*aceito/i.test(fala)) return resposta([uso('registrar_resposta_proposta', { resposta: 'aceitou', detalhe: fala.slice(0, 120) })], 'tool_use');
  if (/TESTE-DADOS-CONTRATO/.test(fala)) return resposta([uso('registrar_dados_contrato', { cpf: '529.982.247-25', rg: '1234567 SSP/AL', nascimento: '1960-03-10', nacionalidade: 'brasileira', estado_civil: 'casada', profissao: 'agricultora', endereco: 'Rua Fictícia, 100, Centro', cidade_uf: 'Maceió/AL', email: 'joana.ficticia@example.com' })], 'tool_use');
  if (/JÁ É CLIENTE/.test(sistema) && /processo|andamento|meu caso|novidade|per[ií]cia/i.test(fala)) return resposta([uso('situacao_do_caso', {})], 'tool_use');
  if (/TESTE-DATA-INVENTADA/.test(fala)) return /Correção/.test(sistema) ? texto('A equipe confirma a data e avisa você por aqui.') : texto('Sua audiência é dia 30/11.');
  if (/quanto custa|honor[aá]rio|pre[çc]o/i.test(fala)) return resposta([uso('chamar_pessoa', { motivo: 'honorarios', resumo: 'quer saber os honorários' })], 'tool_use');
  if (/tenho direito|vou ganhar|minhas chances/i.test(fala)) return resposta([uso('chamar_pessoa', { motivo: 'merito', resumo: 'quer saber se tem direito' })], 'tool_use');
  if (/hor[aá]rio|marcar|agendar|consulta/i.test(fala)) return resposta([uso('horarios_disponiveis', {})], 'tool_use');
  if (/documento/i.test(fala)) {
    const ben = (dados.match(/"beneficio":"(\w+)"/) || [])[1] || 'aposentadoria';
    return resposta([uso('lista_documentos', { beneficio: ben })], 'tool_use');
  }
  return texto('Entendi. Pode me contar um pouco mais do que você precisa?');
}
