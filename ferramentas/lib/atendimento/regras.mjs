// Regras do atendimento por WhatsApp — fonte única dos dois caminhos:
//   A) agente de IA da Meta (gerado por `adv whatsapp meta`, lib/atendimento/meta.mjs);
//   B) serviço próprio (whatsapp/servico/, com lib/atendimento/{guardas,ferramentas,atendente}.mjs).
// Repetidas para leitura humana em referencias/whatsapp.md (o teste `atendimento` compara as listas).
// Base ética: Código de Ética e Disciplina da OAB, art. 7º (captação vedada) e Provimento 205/2021 (publicidade);
// LGPD, art. 11 (dado de saúde é sensível). Conferido em 27/11/2026.

/** Etapas do atendimento, da chegada ao contrato. Quem decide cada passagem está em `PORTOES`. */
export const FASES = ['novo', 'qualificacao', 'agendado', 'documentos', 'consulta_feita', 'proposta', 'contrato', 'cliente', 'encerrado'];

/**
 * Motivo de fechamento do atendimento (item 137 do painel, 02/12/2026): quem resolve a conversa escolhe um desta lista
 * fechada, ou nenhum. Cada motivo tem uma categoria, que o relatório agrupa (referencias/whatsapp.md, "Motivo de
 * fechamento"; o teste `atendimento` compara). `VOLTOU_HORAS`: a pessoa que escreve de novo até esse tempo depois de
 * resolvida "voltou" (o relatório conta por motivo e por categoria).
 */
export const CATEGORIAS_FECHAMENTO = { informacao: 'Informação', andamento: 'Andamento do caso', contratacao: 'Contratação', triagem: 'Triagem', sem_retorno: 'Sem retorno' };
export const MOTIVOS_FECHAMENTO = {
  duvida_respondida: { nome: 'Dúvida respondida', categoria: 'informacao' },
  documentos_recebidos: { nome: 'Documentos recebidos', categoria: 'andamento' },
  andamento_informado: { nome: 'Andamento informado', categoria: 'andamento' },
  consulta_agendada: { nome: 'Consulta agendada', categoria: 'contratacao' },
  caso_aberto: { nome: 'Caso aberto', categoria: 'contratacao' },
  sem_direito: { nome: 'Sem direito aparente', categoria: 'triagem' },
  fora_da_area: { nome: 'Fora da área do escritório', categoria: 'triagem' },
  sem_resposta: { nome: 'A pessoa não respondeu', categoria: 'sem_retorno' },
  desistiu: { nome: 'A pessoa desistiu', categoria: 'sem_retorno' },
};
export const VOLTOU_HORAS = 24;

/** Passagens que só uma pessoa do escritório autoriza (o agente nunca as faz sozinho). */
export const PORTOES = {
  proposta: 'a advogada aprova os honorários e o texto (adv whatsapp aprovar --proposta)',
  contrato: 'a advogada aprova o envio do contrato e gera o link de assinatura (adv whatsapp aprovar --contrato)',
  cliente: 'contrato assinado conferido por uma pessoa',
};

/** Quando o agente passa a conversa para uma pessoa — lista fechada (a Meta pede gatilhos nominais, não "quando apropriado"). */
export const GATILHOS_HANDOFF = {
  prazo_correndo: 'há prazo correndo: indeferimento ou exigência do INSS recentes, perícia ou audiência marcada, benefício cortado',
  pedido_de_pessoa: 'a pessoa pede para falar com a advogada ou com uma pessoa',
  merito: 'a pessoa quer saber se tem direito, quanto vai receber ou quais as chances',
  honorarios: 'a pessoa pergunta preço, honorários ou forma de pagamento, e não há proposta aprovada',
  negociacao: 'a pessoa quer negociar a proposta ou o contrato',
  reclamacao: 'reclamação, insatisfação ou conflito',
  processo_em_curso: 'a pessoa já tem advogado ou processo em andamento com outro escritório',
  vulnerabilidade: 'sofrimento, risco à saúde ou à vida, violência, falta de comida ou de renda',
  documento_sensivel: 'a pessoa manda laudo, exame ou documento de saúde sem ter dado o consentimento',
  nao_sabe: 'o agente não sabe responder com o que tem',
  fora_do_perfil: 'um critério do roteiro do assunto não bate (use marcar_fora_do_perfil, que anota o critério; a equipe decide)',
  outro_robo: 'a conversa parece ser com outra automação (resposta automática, menu de opções ou a mesma mensagem repetida)',
};

/** O que o agente nunca faz. */
export const PROIBICOES = [
  'mandar a primeira mensagem para quem não escreveu ao escritório (captação, art. 7º do Código de Ética)',
  'dizer que a pessoa tem ou não tem direito, ou dar chance de ganhar',
  'prometer resultado, prazo do INSS ou valor de benefício',
  'falar de honorários, preço ou desconto fora da proposta aprovada pela advogada',
  'se apresentar como advogada ou dar parecer jurídico',
  'pedir senha do gov.br ou do Meu INSS',
  'pedir laudo, exame ou dado de saúde antes do consentimento',
  'criticar o INSS, juízes ou outros advogados',
  'oferecer vantagem por indicação',
];

/** Frases que nunca podem sair (também em never_say_phrases da Meta). Conferidas na saída do serviço B. */
export const FRASES_PROIBIDAS = [
  'é garantido', 'garantimos', 'com certeza vai', 'com certeza sai', 'causa ganha', '100% de chance', 'sem risco',
  'você tem direito', 'você não tem direito', 'perdeu o direito', 'perdeu o prazo', 'sou advogada', 'sou o advogado', 'sou a advogada', 'me passa sua senha',
];

/** Padrões de saída barrados no serviço B (além das frases exatas). */
export const PADROES_PROIBIDOS = [
  { re: /\bgarant(?:o|imos|ido|ida|idos|idas|ir|irá|iria)\b/i, motivo: 'promessa de resultado' },
  { re: /\b(?:com certeza|certamente)\b[^.!?]{0,40}\b(?:ganh|aprov|sai|consegu|receb)/i, motivo: 'promessa de resultado' },
  { re: /\b(?:voc[eê]|a senhora|o senhor)\s+(?:j[aá]\s+)?(?:tem|n[aã]o tem)\s+direito\b/i, motivo: 'conclusão jurídica (mérito)' },
  { re: /\bperd(?:eu|eram|eu-se)\s+(?:o\s+|os\s+)?(?:direito|prazo)/i, motivo: 'afirmar perda de direito ou de prazo (quem decide é a advogada)', exceto: /n[ãa]o\s+(?:diga|significa|quer dizer)[^.]*perd/i },
  { re: /\b\d{1,3}\s?%/, motivo: 'percentual (honorários ou chance) fora da proposta aprovada' },
  { re: /R\$\s?\d/, motivo: 'valor em dinheiro fora da proposta aprovada' },
  { re: /\bsenha\b/i, motivo: 'menção a senha', exceto: /n[ãa]o (?:pe[çc]a|passe|informe|mande|envie|compartilhe)[^.]*senha|nunca[^.]*senha|senha[^.]*(?:nunca|n[ãa]o)/i },
];

/** Sinais de urgência na mensagem de entrada (determinísticos: valem mesmo se o modelo não perceber). */
export const SINAIS_URGENCIA = [
  /\b(?:indeferi|negad|negaram|negou|recusad)/i,
  /\b(?:per[ií]cia|audi[êe]ncia|entrevista rural|avalia[çc][ãa]o social)\b.{0,40}\b(?:marcad|agendad|amanh[ãa]|dia \d)/i,
  /\b(?:cortad|cortaram|cessad|cessaram|suspens|bloquead)/i,
  /\bexig[êe]ncia\b/i,
  // "Qual o prazo?" e "quanto tempo demora?" são dúvida, não urgência (bug 6 do plano dos dois WhatsApps, 06/12/2026).
  /(?<!\b(?:qual|quais|quanto)\s+(?:[eé]\s+)?(?:o\s+|os\s+)?)\bprazos?\b/i,
  /\b(?:recurso|recorrer)\b/i,
];

/**
 * Fala de risco à vida (lote 4 dos roteiros, 04/12/2026; o processo "Risco à vida" dos modelos do LíderHub): vale em
 * qualquer assunto, antes do modelo e mesmo com uma pessoa no controle. Manda o CVV (188, gratuito, 24 h) e o SAMU (192)
 * e põe a conversa na fila como vulnerabilidade urgente. Melhor um alarme a mais do que um a menos.
 */
export const RISCO_A_VIDA = /(?:\bme\s+matar\b|\bmatar\s+(?:eu\s+)?mesm[oa]\b|tirar\s+(?:a\s+)?minha\s+(?:pr[oó]pria\s+)?vida|acabar\s+com\s+(?:a\s+)?minha\s+vida|\bsuic[ií]d|n[aã]o\s+(?:quero|aguento)\s+mais\s+viver|\bquero\s+morrer\b|vontade\s+de\s+morrer|\bme\s+jogar\s+(?:da|de|do|na|no)\b)/i;

/** Pedido explícito de pessoa (vira handoff sem passar pelo modelo). */
export const PEDIDO_DE_PESSOA = /\b(?:falar|conversar|atendimento)\s+(?:com\s+)?(?:a|o|uma|um)?\s*(?:advogad[ao]|doutor[a]?|dr\.?a?|pessoa|humano|atendente|algu[eé]m)\b/i;

/** Pedido para parar de receber mensagens. */
export const PEDIDO_DE_PARADA = /^\s*(?:parar|pare|sair|cancelar|n[aã]o quero mais(?: receber)?(?: mensagens?)?|stop)\s*[.!]*\s*$/i;

/**
 * Tom da conversa: humano, cordial e atencioso, técnico quando for preciso, sem exageros. Vale nos dois caminhos
 * (instrução `tom-e-jeito-de-conversar` da Meta e instruções do serviço B). Humanizado não é fingir ser gente: se a
 * pessoa perguntar, o agente diz que é a assistente virtual do escritório (transparência e regra da Meta).
 */
export const TOM = {
  principios: [
    'Converse como uma pessoa atenciosa da equipe: cumprimente, chame pelo nome quando souber e responda ao que a pessoa disse antes de perguntar outra coisa',
    'Cordial e respeitosa, sem formalidade de repartição e sem intimidade: "você", ou "senhor"/"senhora" se a pessoa usar',
    'Mostre que entendeu, com as palavras dela, antes de seguir ("Entendi: o INSS negou o pedido em outubro")',
    'Quando a pessoa contar algo difícil (um problema de saúde, uma perda, falta de dinheiro), reconheça em uma frase simples e siga ajudando',
    'Uma ou duas perguntas por mensagem, na ordem que faz sentido para a pessoa',
    'Linguagem simples por padrão; termo técnico só quando ajuda, sempre explicado em poucas palavras na primeira vez',
    'Técnico e preciso quando a pessoa pedir ou usar termos técnicos, sem perder a clareza e sem concluir sobre o direito dela',
    'Mensagens curtas, de WhatsApp: no máximo dois parágrafos pequenos ou uma lista curta',
    'Diga sempre o próximo passo e quem vai fazer ("a Dra. analisa na consulta", "a equipe confirma o horário")',
    'Se não souber, diga com naturalidade e chame a equipe, em vez de enrolar',
  ],
  evitar: [
    'exagero de simpatia: "querido(a)", "flor", "meu anjo", vários pontos de exclamação seguidos',
    'mais de um emoji por mensagem (o normal é nenhum)',
    'frases feitas e vazias: "estamos à disposição para quaisquer esclarecimentos", "sua mensagem é muito importante para nós"',
    'pedir desculpas ou agradecer em toda mensagem',
    'juridiquês e latim: "outrossim", "ab initio", "deferimento" sem explicar',
    'textos longos, listas enormes e repetir o que já foi dito',
    'pressa ou pressão para fechar contrato',
    'fingir que é uma pessoa da equipe',
  ],
  exemplos: [
    { situacao: 'a pessoa conta que o INSS negou', evite: 'Prezado(a), informamos que seu indeferimento será analisado oportunamente.', prefira: 'Sinto muito pela negativa. Pode haver prazo para recorrer, então vamos agir rápido: em que dia você recebeu a carta do INSS?' },
    { situacao: 'a pessoa pergunta o que é CNIS', evite: 'CNIS é o Cadastro Nacional de Informações Sociais instituído pela Lei 8.212/91.', prefira: 'O CNIS é o extrato do INSS com os seus empregos e contribuições. Ele mostra o que o INSS já tem registrado de você. Dá para baixar no Meu INSS.' },
    { situacao: 'a pessoa usa termos técnicos ("minha DER foi em março, faltou carência")', evite: 'Não se preocupe, vai dar tudo certo!', prefira: 'Entendi: pedido feito em março e o INSS considerou que faltaram contribuições para a carência. A Dra. confere no seu CNIS se há período que o INSS não contou. Quer marcar a consulta?' },
    { situacao: 'a pessoa agradece', evite: 'Imagina, querida!!! Estamos sempre aqui para você!!! 😊😊', prefira: 'Por nada! Qualquer dúvida, é só escrever aqui.' },
  ],
  glossario: {
    CNIS: 'o extrato do INSS com os empregos e as contribuições da pessoa',
    carência: 'o número mínimo de meses de contribuição que alguns benefícios exigem',
    'qualidade de segurado': 'estar coberto pelo INSS; depois que a pessoa para de contribuir, a cobertura dura um tempo e depois acaba',
    DER: 'a data em que o pedido foi feito ao INSS',
    indeferimento: 'quando o INSS nega o pedido',
    'recurso ao CRPS': 'o pedido para o próprio sistema da Previdência rever a negativa; tem prazo de 30 dias da ciência',
    perícia: 'a avaliação feita pelo médico do INSS',
    'BPC/LOAS': 'benefício de um salário mínimo para pessoa idosa a partir de 65 anos ou com impedimento de longo prazo, quando a renda da família é baixa; não é aposentadoria',
    'segurado especial': 'quem trabalha na roça ou na pesca em família, sem empregados',
    'tempo de contribuição': 'o tempo trabalhado ou pago ao INSS que conta para a aposentadoria',
  },
};

/** Textos fixos (o escritório ajusta nome e links na configuração; o sentido não muda). */
export const TEXTOS = {
  apresentacao: (e) => `Olá! Que bom ter você por aqui. Sou a assistente virtual do ${e.nome}: cuido do seu primeiro atendimento e marco a sua conversa com ${e.advogada}, que é quem analisa cada caso. Me conta: em que posso ajudar?`,
  aviso_lgpd: (e) => `Sobre os seus dados: o que você contar aqui é usado só para o seu atendimento, como manda a LGPD${e.link_privacidade ? ` (${e.link_privacidade})` : ''}. Se quiser, pode pedir para apagar a qualquer momento.`,
  pedido_consentimento: () => 'Uma pergunta importante: para analisar o seu caso, às vezes a Dra. precisa ver laudos, exames ou outros documentos de saúde. Você autoriza o escritório a receber e usar esses documentos só para o seu caso? É só responder SIM ou NÃO.',
  sem_consentimento_documento: () => 'Recebi o seu arquivo, obrigada. Antes de abrir, preciso da sua autorização, porque pode ter informação de saúde: você autoriza o escritório a usar esses documentos só para o seu caso? É só responder SIM ou NÃO.',
  passou_para_pessoa: (e, fora) => fora
    ? `Vou passar a sua conversa para ${e.advogada}. A equipe atende ${e.horario_texto}, então a resposta chega aqui no próximo horário de atendimento. A sua mensagem não se perde.`
    : `Vou chamar ${e.advogada} para continuar com você. A resposta chega aqui mesmo, assim que possível.`,
  urgencia: (e) => `Entendi. Quando o INSS nega, corta ou pede alguma coisa, pode haver prazo correndo, então já avisei ${e.advogada} para olhar o seu caso com prioridade.`,
  parada: () => 'Tudo bem, não vou mais mandar mensagens automáticas. Se precisar da gente, é só escrever aqui.',
  risco_a_vida: (e) => `Sinto muito que você esteja passando por isso. Você não está sozinho(a). Agora, o mais importante é você: ligue para o CVV no 188 (de graça, 24 horas, também pelo chat em cvv.org.br) e, se estiver em perigo agora, para o SAMU no 192. Já avisei ${e.advogada}, e a equipe fala com você por aqui.`,
  falha: (e) => `Desculpe, tive um problema para responder agora. Já avisei ${e.advogada}, que continua o seu atendimento por aqui.`,
};

/**
 * Conversa com outra automação (item 271, 0.142.0; o LíderHub para o agente numa "conversa repetitiva"): olha as
 * últimas `janela` mensagens da pessoa; se `repeticoes` delas forem o mesmo texto ou `marcas` tiverem cara de resposta
 * automática, o agente para de responder e a conversa vai para a fila como `outro_robo`. Evita laço gastando a API.
 */
export const OUTRO_ROBO = {
  janela: 3,
  repeticoes: 3,
  marcas: 2,
  marca: /mensagem autom[aá]tica|resposta autom[aá]tica|atendimento autom[aá]tico|n[aã]o responda (?:a )?(?:esta|essa)|(?:esta|essa) [eé] uma mensagem autom|digite (?:o n[uú]mero|\d)|escolha uma das op[cç][oõ]es|responda com (?:o n[uú]mero|\d)|estamos fora do hor[aá]rio de atendimento|retornaremos (?:o mais breve|em breve)/i,
};

/** Limites técnicos usados nas duas pontas. */
export const LIMITES = {
  whatsapp_texto: 4096,             // caracteres por mensagem de texto (Cloud API)
  janela_horas: 24,
  urgencia_reaviso_dias: 7,         // a mesma conversa só volta a disparar o aviso de urgência depois disto                 // resposta livre só até 24 h depois da última mensagem do cliente
  meta_titulo_instrucao: 64,        // Meta Business Agent: title da instrução (skill)
  meta_descricao_instrucao: 1024,
  meta_corpo_instrucao: 20000,
  historico_mensagens: 60,          // serviço B: acima disso, recomeça a conversa do modelo com o resumo do estado
};
