// Roteiros do atendimento por WhatsApp (serviço B): um por assunto, com quando usar, dados que anota, etapas, critérios
// de "fora do perfil" do escritório e a base de conhecimento (o que informa, não o que decide). Decisão do dono,
// 04/12/2026: trazer a inteligência dos agentes do LíderHub (estudo em conhecendomike/agente-bpc-loas/), reescrita para o
// ADV e com as regras dele: nunca dizer que a pessoa tem ou não tem direito; quando um critério não bate, anota e passa
// à equipe com uma frase neutra (marcar_fora_do_perfil); preço só com proposta aprovada pela advogada.
// Fonte única: `ROTEIROS` = referencias/roteiros-de-atendimento.md (o teste `roteiros-atendimento` compara).
// Fatos do BPC conferidos em 27/11/2026 (referencias/bpc.md) e 04/12/2026 (Decreto 6.214, arts. 12 §2º, 22 e 23).
import { ErroAdv } from '../nucleo/erro.mjs';
import { hojeLocal, somarAnos, paraDia, somarMeses } from '../nucleo/datas.mjs';
import { analisarBpc, PARENTESCOS, ESTADOS_CIVIS, TIPOS_RENDA } from '../beneficios/bpc.mjs';
import { analisarMaternidade, FATOS as FATOS_MATERNIDADE, CATEGORIAS as CATEGORIAS_MATERNIDADE } from '../beneficios/maternidade.mjs';
import { qualidadeEm } from '../calculo/qualidade.mjs';
import { ROTEIROS_OUTRAS_AREAS } from './roteiros-outras-areas.mjs';

/** Data falada → AAAA-MM-DD (dia) ou AAAA-MM (só mês e ano). Aceita DD/MM/AAAA, MM/AAAA, AAAA-MM-DD e AAAA-MM. */
export function normalizarData(v) {
  const t = String(v).trim();
  let m;
  if ((m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(t))) return m[3] ? `${m[1]}-${m[2]}-${m[3]}` : `${m[1]}-${m[2]}`;
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = /^(\d{1,2})\/(\d{4})$/.exec(t))) return `${m[2]}-${m[1].padStart(2, '0')}`;
  throw new ErroAdv(`"${v}": use DD/MM/AAAA ou MM/AAAA`);
}

/** Tipos de dado que um roteiro anota. O valor chega como texto e é convertido aqui. */
export const TIPOS_DADO = {
  texto: (v) => String(v).trim().slice(0, 300),
  numero: (v) => { const n = Number(String(v).replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')); if (!Number.isFinite(n)) throw new ErroAdv(`"${v}" não é número`); return n; },
  data: (v) => { const d = normalizarData(v); paraDia(d.length === 7 ? `${d}-01` : d); return d; },
  sim_nao: (v) => { const t = String(v).trim().toLowerCase(); if (/^(sim|s|true)$/.test(t)) return true; if (/^(n[aã]o|n|false)$/.test(t)) return false; if (/^n[aã]o sabe$/.test(t)) return null; throw new ErroAdv(`"${v}": use sim, não ou não sabe`); },
};

/** Critérios do escritório que podem mudar (atendimento/config.json › roteiros, `adv whatsapp config --campo roteiros.<k>`). Padrão = o que o escritório usava. */
export const CRITERIOS_PADRAO = {
  bpc_idade_minima: 64,              // a partir de quantos anos o escritório já atende o BPC do idoso (a lei pede 65; a véspera prepara o pedido)
  bpc_condicao_unica_adulto: true,   // adulto abaixo da idade mínima cuja única condição é autismo, ansiedade ou pânico vai para a equipe
};

/**
 * Os roteiros. `campos`: dado → [tipo, rótulo]. `fora_do_perfil`: critério → quando se aplica (vai para a equipe, nunca
 * vira "não tem direito"). `etapas`: o passo a passo, em linguagem natural, que o modelo segue. `base`: fatos com fonte,
 * perguntas frequentes e objeções (responder em 1 ou 2 frases e voltar à pergunta pendente).
 */
export const ROTEIROS = {
  triagem: {
    nome: 'Triagem',
    area: 'atendimento',
    quando: 'Ainda não se sabe o assunto, ou o assunto não tem roteiro próprio.',
    campos: { assunto: ['texto', 'Assunto, nas palavras da pessoa'], urgente: ['sim_nao', 'Tem algo com data marcada ou prazo'] },
    fora_do_perfil: { fora_da_area: 'o assunto não é de nenhuma área que o escritório atende' },
    etapas: [
      'Pergunte em que pode ajudar e escute; não faça lista de assuntos.',
      'Assim que o assunto ficar claro, grave o roteiro certo com registrar_ficha (campo roteiro) e siga as etapas dele.',
      'Se houver data marcada (perícia, audiência) ou carta do INSS negando, cortando ou pedindo algo, trate o prazo primeiro.',
      'Assunto de área que o escritório não atende (inclusive assunto de outra área sem roteiro na lista "Roteiros"): marcar_fora_do_perfil com fora_da_area.',
    ],
    base: { fatos: [], perguntas: [], objecoes: [] },
  },
  bpc: {
    nome: 'BPC/LOAS',
    area: 'previdenciario',
    beneficio: 'bpc_loas',
    quando: 'Pergunta sobre BPC, LOAS ou benefício para idoso, criança ou pessoa com deficiência de família com pouca renda; ou chega pelo anúncio do BPC.',
    campos: {
      para_quem: ['texto', 'Para quem é (a própria pessoa, mãe, filho…)'],
      nome_beneficiario: ['texto', 'Nome de quem vai receber, se não for quem escreve'],
      ja_recebe_beneficio: ['sim_nao', 'Já recebe aposentadoria, pensão ou BPC'],
      ja_tem_advogado: ['sim_nao', 'Já tem advogado cuidando disso agora'],
      idade_beneficiario: ['numero', 'Idade de quem vai receber'],
      doenca_ou_deficiencia: ['sim_nao', 'Tem doença ou deficiência que limita o dia a dia'],
      doenca: ['texto', 'Doença ou deficiência, nas palavras da pessoa'],
      doenca_da_lista: ['sim_nao', 'A condição está na lista de atenção do escritório'],
      tem_limitacao: ['sim_nao', 'Atrapalha andar, falar, comer, entender, aprender ou trabalhar'],
      tempo_limitacao: ['texto', 'Há quanto tempo e se tem previsão de melhora'],
      pessoas_na_casa: ['numero', 'Quantas pessoas moram na casa'],
      quem_ganha_o_que: ['texto', 'Quem ganha o quê, de onde vem cada renda'],
      mei_ou_empresa: ['sim_nao', 'Quem vai receber tem MEI ou CNPJ ativo'],
      cadunico: ['sim_nao', 'Tem CadÚnico'],
      renda_por_pessoa: ['numero', 'Renda por pessoa estimada (estimar_renda_bpc)'],
      tem_laudo: ['sim_nao', 'Tem laudo ou documento médico com CID'],
      vai_pegar_laudo: ['sim_nao', 'Tem consulta marcada ou laudo para pegar'],
      pedido_no_inss: ['texto', 'Já pediu ao INSS e como está (negado, em análise, perícia marcada)'],
      objecao: ['texto', 'O que faz a pessoa hesitar'],
    },
    fora_do_perfil: {
      ja_recebe_beneficio: 'quem vai receber já tem aposentadoria, pensão ou BPC (o BPC não se acumula: Lei 8.742, art. 20 §4º)',
      sem_idade_nem_doenca: 'abaixo da idade mínima do escritório e sem doença ou deficiência',
      condicao_unica_adulto: 'adulto (18 anos até a idade mínima) cuja única condição é autismo, ansiedade ou pânico (critério do escritório)',
      fora_da_lista_sem_limitacao: 'condição fora da lista de atenção e sem limitação no dia a dia',
      tratamento_curto: 'condição que se resolve com cirurgia ou tratamento curto, ou limitação que o médico diz que passa em menos de 2 anos (Lei 8.742, art. 20 §10)',
      mei_ativo: 'quem vai receber tem MEI ou CNPJ ativo (critério do escritório)',
      renda_acima: 'renda por pessoa acima de 1/2 salário mínimo mesmo descontando os gastos com saúde (estimar_renda_bpc)',
      terceiro_fora_da_familia: 'quem escreve pergunta por alguém de fora da família (vizinha, amiga): peça que a pessoa ou a família escreva',
    },
    etapas: [
      'Identificação: nome de quem escreve; para quem é (sendo outra pessoa, adapte as perguntas: "a idade da sua mãe" e guarde o nome dela). Criança: quem conversa e assina é o responsável.',
      'Já recebe aposentadoria, pensão ou BPC? Sim: marcar_fora_do_perfil ja_recebe_beneficio. Tem advogado cuidando disso agora (advogado antigo que não cuida mais não conta)? Sim: chamar_pessoa processo_em_curso.',
      'Idade de quem vai receber. A partir da idade mínima do escritório: vá direto à renda da casa. Abaixo dela: saúde.',
      'Saúde: tem doença ou deficiência que limita o dia a dia (criança: atrapalha brincar, aprender, conviver; vale sequela)? Não: marcar_fora_do_perfil sem_idade_nem_doenca. Só suspeita, sem diagnóstico: anote tem_laudo = não e siga.',
      'Qual a condição. Lista de atenção (anote doenca_da_lista = sim): autismo (TEA), TDAH, TOD, deficiência intelectual, síndrome de Down, visão monocular, cegueira, doença renal crônica, câncer, esquizofrenia, fibromialgia com outra doença grave, obesidade mórbida, cardiopatia grave.',
      'Adulto entre 18 anos e a idade mínima cuja única condição é autismo, ansiedade ou pânico, se o critério estiver ligado: marcar_fora_do_perfil condicao_unica_adulto.',
      'Fora da lista: pergunte se atrapalha andar, falar, comer, entender, aprender ou trabalhar e há quanto tempo. Sem limitação: marcar_fora_do_perfil fora_da_lista_sem_limitacao. Resolve com cirurgia ou tratamento curto (hérnia, mioma, catarata, fratura) ou o médico diz que passa em menos de 2 anos: marcar_fora_do_perfil tratamento_curto. Não sabe se melhora: anote e siga.',
      'Renda da casa: quantas pessoas moram juntas e quem são. O grupo do BPC é: quem vai receber, cônjuge ou companheiro, pais (e padrasto ou madrasta), irmãos, filhos e enteados solteiros e menores tutelados, morando na mesma casa. Não entram: filho casado, neto, avô, tio, sobrinho, cunhado, quem mora em outra casa (puxadinho só conta se dividem as contas).',
      'Pergunte a renda de cada um uma vez, com a origem (carteira, bico, aposentadoria, pensão, Bolsa Família, ajuda). Sem valor exato, aceite o aproximado; sem saber, anote e siga (nunca pare esperando um número). De benefício de outro morador, pergunte também se essa pessoa é idosa (65 ou mais) ou tem deficiência.',
      'MEI ou CNPJ ativo de quem vai receber: marcar_fora_do_perfil mei_ativo. Não pergunte do CadÚnico; se a pessoa disser que não tem, anote e explique em uma frase que é obrigatório e se faz no CRAS (não para o atendimento).',
      'Use estimar_renda_bpc com o grupo e as rendas. Até 1/4 do salário mínimo por pessoa ou entre 1/4 e 1/2: siga (não diga a faixa nem conclua nada). Acima de 1/2: pergunte gastos fixos com remédio, consulta, terapia, fralda ou alimentação especial que tenham recibo e rode de novo; se ainda passar, faça um resumo, peça confirmação e marcar_fora_do_perfil renda_acima.',
      'Resumo: repita o que entendeu (sem dizer que dá certo) e peça confirmação.',
      'Laudo (pedido por doença): peça uma vez a foto do laudo ou documento médico com CID, só depois da autorização para documentos de saúde; qualquer documento com CID serve. Não comente o diagnóstico nem ensine a conseguir laudo. Sem laudo: anote, diga que pode ser juntado depois e siga; a falta de laudo não para o atendimento.',
      'Pedido no INSS: já pediu? Negado: trate o prazo (contar_prazo). Em análise há mais de 90 dias, perícia ou avaliação social marcada: anote; com data marcada, é prazo correndo.',
      'Proposta: com proposta padrão aprovada para o roteiro, use apresentar_proposta_padrao e registre a resposta (registrar_resposta_proposta). Aceitou: colha os dados do contrato. Hesitou: responda a objeção uma vez com a base. Sem proposta padrão aprovada, siga para a consulta.',
      'Fechamento: marque a consulta com a advogada (horarios_disponiveis, agendar_consulta) e mande a lista de documentos do BPC. Preço e honorários só com proposta aprovada.',
    ],
    base: {
      fatos: [
        'Valor: um salário mínimo por mês (Lei 8.742, art. 20).',
        'Não exige ter contribuído ao INSS: é assistência social, não aposentadoria.',
        'Não tem 13º (Decreto 6.214, art. 22) e não deixa pensão por morte; o que ficou sem receber em vida vai aos herdeiros (art. 23).',
        'Não se acumula com aposentadoria, pensão, outro BPC ou seguro-desemprego da mesma pessoa (Lei 8.742, art. 20 §4º).',
        'Mais de uma pessoa da mesma casa pode receber; o BPC de um idoso ou pessoa com deficiência não entra na conta da renda do outro (art. 20 §14).',
        'Precisa de CPF e CadÚnico de todos da casa, atualizado há no máximo 24 meses (Decreto 6.214, art. 12 §2º); o CadÚnico se faz no CRAS. O CRAS faz o cadastro; quem concede o BPC é o INSS.',
        'Na deficiência há perícia médica e avaliação social; o impedimento precisa ser de longo prazo, de pelo menos 2 anos (art. 20 §10). Pelo idoso não há perícia médica.',
        'O benefício é revisto a cada 2 anos (art. 21).',
        'Desde o Decreto 12.534/2025, o Bolsa Família entra na renda da casa; há decisões judiciais afastando isso, e quem avalia é a advogada.',
      ],
      perguntas: [
        { p: 'Autismo dá direito ao BPC?', r: 'O autismo é considerado deficiência e pode entrar no BPC, mas a renda da casa também conta. A Dra. avalia o caso inteiro na consulta.' },
        { p: 'Quanto tempo demora?', r: 'Depende do INSS e de cada caso; ninguém consegue prometer prazo. A Dra. explica o caminho na consulta.' },
        { p: 'Recebe atrasado?', r: 'Quando sai, o BPC é pago desde a data do pedido. O cálculo é feito pela Dra.' },
        { p: 'Posso trabalhar recebendo?', r: 'Há regras próprias para quem começa a trabalhar; a Dra. explica o seu caso na consulta.' },
        { p: 'O laudo é antigo, serve?', r: 'Serve para começar. Na consulta a Dra. diz se precisa de um mais recente.' },
        { p: 'Já fui negado, adianta tentar de novo?', r: 'Muitas negativas podem ser revistas. Em que dia você recebeu a carta do INSS? Pode haver prazo.' },
      ],
      objecoes: [
        { situacao: 'acha que é golpe', resposta: 'Acolha a desconfiança; diga o nome do escritório, a cidade e o endereço da configuração; nunca peça senha, Pix ou dado bancário.' },
        { situacao: 'vou fazer sozinho / no CRAS / pelo 135', resposta: 'Não diga que não pode. Explique que o CRAS faz o cadastro e quem concede é o INSS, e que muitos pedidos feitos sem orientação são negados por detalhe de renda ou de laudo.' },
        { situacao: 'vou pensar / falar com a família', resposta: 'Respeite; ofereça mandar um resumo para a pessoa mostrar à família e diga que é só chamar aqui.' },
        { situacao: 'vocês garantem?', resposta: 'Ninguém consegue prometer o resultado; com orientação, o pedido sai mais bem feito.' },
        { situacao: 'quanto custa', resposta: 'Antes do fim das perguntas: diga que explica tudo ao final e siga. Com proposta padrão aprovada e o roteiro adiantado: apresentar_proposta_padrao. Sem ela: chamar_pessoa honorarios. Proposta já apresentada: repita o texto, sem mudar nada.' },
        { situacao: 'achei caro / não tenho como pagar', resposta: 'Lembre, com as palavras da proposta aprovada, quando e como se paga; nada de desconto nem valor novo (negociação = chamar_pessoa negociacao).' },
      ],
    },
  },
  // Lote 3 (04/12/2026). Fontes conferidas no Planalto em 04/12/2026: Lei 8.213, arts. 15 (I, II, §§1º e 2º), 18 §1º,
  // 25 I, 26 I e II, 42, 59, 60 (§§3º, 8º, 9º), 61, 86 (caput e §§1º a 3º), 124 (I, IV e V) e 151; Decreto 3.048,
  // arts. 13 II e 78 (§§2º e 4º). Salário-maternidade: referencias/salario-maternidade.md (conferida em 27/11/2026).
  incapacidade: {
    nome: 'Auxílio-doença e aposentadoria por invalidez',
    area: 'previdenciario',
    beneficio: 'incapacidade',
    quando: 'Doença ou lesão que impede de trabalhar; auxílio-doença negado, cortado ou com data para acabar; perícia marcada; pedido de aposentadoria por invalidez.',
    campos: {
      situacao: ['texto', 'Nunca pediu, pedido negado, benefício cortado, recebe com data para acabar ou recebe auxílio e quer a aposentadoria'],
      ja_aposentado: ['sim_nao', 'Já é aposentado'],
      ja_tem_advogado: ['sim_nao', 'Já tem advogado cuidando disso agora'],
      profissao: ['texto', 'Trabalho que fazia (o habitual)'],
      vinculo: ['texto', 'Como trabalhava: carteira, autônomo, MEI, roça, doméstica, desempregado'],
      doenca: ['texto', 'Doença ou lesão, nas palavras da pessoa'],
      desde_quando: ['data', 'Desde quando não consegue trabalhar'],
      afastado_mais_15_dias: ['sim_nao', 'Está ou ficará sem conseguir trabalhar por mais de 15 dias seguidos'],
      foi_acidente: ['sim_nao', 'Começou com um acidente (de trabalho ou não)'],
      doenca_grave_lista: ['sim_nao', 'A doença está na lista do art. 151 (dispensa as 12 contribuições)'],
      ultima_contribuicao: ['data', 'Último mês com carteira ou contribuição ao INSS'],
      mais_de_120: ['sim_nao', 'Contribuiu mais de 10 anos sem parar'],
      desempregado: ['sim_nao', 'Ficou desempregado depois do último trabalho'],
      beneficio_ate: ['data', 'Até quando recebeu (ou recebe) o auxílio-doença'],
      data_carta_inss: ['data', 'Data em que recebeu a carta do INSS negando ou cortando'],
      pericia_marcada: ['data', 'Perícia marcada para quando'],
      cobertura_inss: ['texto', 'Resultado de estimar_cobertura_inss (interno)'],
      tem_laudo: ['sim_nao', 'Tem laudo ou relatório médico com CID e data'],
      precisa_de_ajuda_constante: ['sim_nao', 'Precisa de outra pessoa para as atividades do dia a dia'],
      objecao: ['texto', 'O que faz a pessoa hesitar'],
    },
    fora_do_perfil: {
      ja_aposentado: 'já é aposentado: aposentadoria e auxílio-doença não se acumulam (Lei 8.213, art. 124, I); a advogada vê se há outro caminho',
      sem_afastamento: 'a condição não impede o trabalho habitual por mais de 15 dias seguidos (art. 59)',
      sem_cobertura_inss: 'pela estimativa, na data em que deixou de trabalhar a pessoa já tinha passado do período de graça (estimar_cobertura_inss); a advogada confere o CNIS, o desemprego e se a incapacidade começou antes',
      doenca_antes_de_contribuir: 'a doença já existia quando a pessoa começou a contribuir e não piorou depois (art. 59 §1º e art. 42 §2º)',
      terceiro_fora_da_familia: 'quem escreve pergunta por alguém de fora da família: peça que a pessoa ou a família escreva',
    },
    etapas: [
      'Situação: nunca pediu, pedido negado, benefício cortado, recebe com data para acabar ou já recebe e quer a aposentadoria por invalidez. Já é aposentado: marcar_fora_do_perfil ja_aposentado. Tem advogado cuidando disso agora: chamar_pessoa processo_em_curso.',
      'Prazo antes de tudo. Negado ou cortado: pergunte a data da carta do INSS e use contar_prazo recurso_crps. Recebe com data para acabar e ainda não melhorou: diga que a prorrogação se pede ao INSS antes dessa data e chamar_pessoa prazo_correndo (é urgente). Perícia marcada: anote a data.',
      'Trabalho: o que fazia e como (carteira, autônomo, MEI, roça, doméstica, desempregado). Na roça: anote; o tempo rural se prova com documentos, e a advogada avalia.',
      'Saúde: qual a doença ou lesão (nas palavras da pessoa, sem comentar), desde quando não consegue trabalhar e se fica mais de 15 dias seguidos sem trabalhar. Não fica: marcar_fora_do_perfil sem_afastamento. Começou com acidente: anote foi_acidente (com sequela que ficou depois da alta, veja também o roteiro auxilio_acidente).',
      'Lista do art. 151 (anote doenca_grave_lista = sim): tuberculose ativa, hanseníase, alienação mental, esclerose múltipla, hepatopatia grave, câncer, cegueira, paralisia irreversível, cardiopatia grave, Parkinson, espondiloartrose anquilosante, nefropatia grave, doença de Paget avançada, aids e contaminação por radiação.',
      'Cobertura do INSS: último mês com carteira ou contribuição, se contribuiu mais de 10 anos sem parar e se ficou desempregado depois. Benefício cortado: até quando recebeu. Use estimar_cobertura_inss com a data em que deixou de trabalhar (não conte o resultado). Fora do período de graça: faça um resumo, peça confirmação e marcar_fora_do_perfil sem_cobertura_inss. Não sabe as datas: anote e siga; a advogada confere no CNIS.',
      'Doença que já existia antes de começar a contribuir e não piorou: marcar_fora_do_perfil doenca_antes_de_contribuir. Piorou depois: anote e siga.',
      'Precisa de outra pessoa para comer, tomar banho ou se vestir: anote precisa_de_ajuda_constante (a advogada avalia o acréscimo da aposentadoria por invalidez).',
      'Resumo: repita o que entendeu (sem dizer que dá certo) e peça confirmação.',
      'Laudo: peça uma vez a foto do laudo ou relatório médico com CID e data, só depois da autorização para documentos de saúde. Não comente o diagnóstico nem ensine a conseguir laudo. Sem laudo: anote e siga.',
      'Proposta: com proposta padrão aprovada para o roteiro, apresentar_proposta_padrao e registrar_resposta_proposta. Sem ela, siga para a consulta.',
      'Fechamento: marque a consulta (horarios_disponiveis, agendar_consulta) e mande a lista de documentos de incapacidade. Preço só com proposta aprovada.',
    ],
    base: {
      fatos: [
        'O auxílio-doença (hoje "auxílio por incapacidade temporária") é para quem fica mais de 15 dias seguidos sem conseguir fazer o trabalho habitual (Lei 8.213, art. 59). Na carteira, os primeiros 15 dias são pagos pela empresa (art. 60 §3º).',
        'Pede 12 contribuições, menos em acidente, doença do trabalho e nas doenças da lista do art. 151 (art. 25, I e art. 26, II).',
        'A pessoa precisa estar coberta pelo INSS quando a incapacidade começa: contribuindo ou no período de graça, em regra até 12 meses depois da última contribuição ou do fim do benefício, que pode chegar a 24 ou 36 meses (art. 15; Decreto 3.048, art. 13, II).',
        'Doença que já existia quando a pessoa começou a contribuir só conta se piorou depois (art. 59 §1º).',
        'Sem data marcada para acabar, o benefício termina em 120 dias, a não ser que a pessoa peça a prorrogação ao INSS antes (art. 60 §9º; Decreto 3.048, art. 78 §4º).',
        'A aposentadoria por invalidez (hoje "por incapacidade permanente") é para quem não consegue mais trabalhar em nada e não pode ser reabilitado (art. 42). Quem precisa de ajuda permanente de outra pessoa tem um acréscimo (art. 45).',
        'Não se acumula com aposentadoria nem com salário-maternidade (art. 124, I e IV). O valor é calculado pela média das contribuições; quem calcula é a advogada.',
      ],
      perguntas: [
        { p: 'O INSS cortou meu benefício, e agora?', r: 'Pode haver recurso ou novo pedido, e há prazo. Em que dia você recebeu a carta do INSS?' },
        { p: 'Fui negado na perícia, adianta?', r: 'Muitas negativas podem ser revistas, por recurso ou na Justiça. Em que dia saiu o resultado? Pode haver prazo.' },
        { p: 'Quanto vou receber?', r: 'O valor depende da média das suas contribuições, e quem calcula é a Dra. na consulta.' },
        { p: 'Posso trabalhar recebendo?', r: 'Recebendo por incapacidade, a regra é não trabalhar na mesma atividade. A Dra. explica o seu caso.' },
        { p: 'Meu laudo serve?', r: 'Serve para começar. Na consulta a Dra. diz se precisa de algo mais recente.' },
      ],
      objecoes: [
        { situacao: 'acha que é golpe', resposta: 'Acolha a desconfiança; diga o nome do escritório, a cidade e o endereço da configuração; nunca peça senha, Pix ou dado bancário.' },
        { situacao: 'vou fazer sozinho pelo Meu INSS', resposta: 'Não diga que não pode. Explique que a perícia decide pelo que está nos documentos e que muitos pedidos são negados por falta de prova da data em que a incapacidade começou.' },
        { situacao: 'vou pensar / falar com a família', resposta: 'Respeite; se houver prazo correndo, lembre a data uma vez, sem pressionar, e diga que é só chamar aqui.' },
        { situacao: 'vocês garantem?', resposta: 'Ninguém consegue prometer o resultado; com orientação, o pedido sai mais bem feito.' },
        { situacao: 'quanto custa', resposta: 'Antes do fim das perguntas: diga que explica tudo ao final e siga. Com proposta padrão aprovada: apresentar_proposta_padrao. Sem ela: chamar_pessoa honorarios.' },
      ],
    },
  },
  auxilio_acidente: {
    nome: 'Auxílio-acidente',
    area: 'previdenciario',
    beneficio: 'auxilio_acidente',
    quando: 'Sofreu acidente (de trabalho, de trânsito, em casa ou qualquer outro), já voltou ou pode voltar a trabalhar, mas ficou com sequela que atrapalha o trabalho.',
    campos: {
      tipo_acidente: ['texto', 'Que acidente foi e onde (trabalho, trânsito, casa…)'],
      data_acidente: ['data', 'Data do acidente'],
      vinculo_no_acidente: ['texto', 'Como trabalhava na data do acidente: carteira, doméstica, avulso, roça, autônomo, MEI, sem trabalho'],
      ja_aposentado: ['sim_nao', 'Já é aposentado'],
      ja_recebe_auxilio_acidente: ['sim_nao', 'Já recebe auxílio-acidente'],
      ja_tem_advogado: ['sim_nao', 'Já tem advogado cuidando disso agora'],
      sequela: ['texto', 'Que sequela ficou, nas palavras da pessoa'],
      sequela_atrapalha: ['sim_nao', 'A sequela atrapalha ou exige mais esforço no trabalho que fazia'],
      recebeu_auxilio_doenca: ['sim_nao', 'Recebeu auxílio-doença por causa do acidente'],
      beneficio_ate: ['data', 'Até quando recebeu o auxílio-doença'],
      ultima_contribuicao: ['data', 'Último mês com carteira ou contribuição antes do acidente'],
      cobertura_inss: ['texto', 'Resultado de estimar_cobertura_inss (interno)'],
      tem_cat: ['sim_nao', 'Tem CAT (acidente de trabalho)'],
      tem_laudo: ['sim_nao', 'Tem laudo, exame ou relatório médico da sequela'],
      data_carta_inss: ['data', 'Data da carta do INSS negando, se houver'],
      objecao: ['texto', 'O que faz a pessoa hesitar'],
    },
    fora_do_perfil: {
      categoria_sem_cobertura: 'na data do acidente era contribuinte individual (autônomo ou MEI) ou facultativo: o auxílio-acidente é só de empregado, doméstico, avulso e segurado especial (Lei 8.213, art. 18 §1º)',
      ja_aposentado: 'já é aposentado: o auxílio-acidente não se acumula com aposentadoria (art. 86 §2º)',
      ja_recebe_auxilio_acidente: 'já recebe auxílio-acidente: não se recebe mais de um (art. 124, V)',
      sem_sequela: 'recuperou-se sem sequela que reduza a capacidade para o trabalho que fazia (art. 86)',
      sem_cobertura_inss: 'pela estimativa, na data do acidente a pessoa já tinha passado do período de graça (estimar_cobertura_inss); a advogada confere',
      terceiro_fora_da_familia: 'quem escreve pergunta por alguém de fora da família: peça que a pessoa ou a família escreva',
    },
    etapas: [
      'O acidente: o que aconteceu, onde e quando. Ainda não consegue trabalhar de jeito nenhum: siga o roteiro incapacidade (registrar_ficha com roteiro incapacidade).',
      'Já é aposentado: marcar_fora_do_perfil ja_aposentado. Já recebe auxílio-acidente: marcar_fora_do_perfil ja_recebe_auxilio_acidente. Tem advogado cuidando disso agora: chamar_pessoa processo_em_curso.',
      'Como trabalhava na data do acidente. Carteira, doméstica, avulso ou roça: siga. Só autônomo, MEI ou contribuindo por conta própria, sem carteira: marcar_fora_do_perfil categoria_sem_cobertura. Sem trabalho na data: pergunte o último mês com carteira e siga para a cobertura.',
      'Sequela: o que ficou (perda de movimento, dor, encurtamento, perda de dedo, visão ou audição…) e se atrapalha ou exige mais esforço no trabalho que fazia. Ficou bom, sem sequela: marcar_fora_do_perfil sem_sequela. Não comente a sequela nem diga se ela "dá" o benefício.',
      'Recebeu auxílio-doença pelo acidente? Até quando? Use estimar_cobertura_inss com a data do acidente (não conte o resultado). Fora do período de graça: resumo, confirmação e marcar_fora_do_perfil sem_cobertura_inss.',
      'Pedido negado pelo INSS: data da carta e contar_prazo recurso_crps.',
      'Resumo: repita o que entendeu (sem dizer que dá certo) e peça confirmação.',
      'Documentos: CAT (no acidente de trabalho), boletim de ocorrência (trânsito) e laudo ou exame da sequela, só depois da autorização para documentos de saúde. Sem eles: anote e siga.',
      'Proposta: com proposta padrão aprovada para o roteiro, apresentar_proposta_padrao e registrar_resposta_proposta. Sem ela, siga para a consulta.',
      'Fechamento: marque a consulta e mande a lista de documentos de incapacidade. Preço só com proposta aprovada.',
    ],
    base: {
      fatos: [
        'O auxílio-acidente é uma indenização para quem ficou com sequela de acidente de qualquer natureza que reduz a capacidade para o trabalho que fazia (Lei 8.213, art. 86).',
        'Não pede número mínimo de contribuições (art. 26, I), mas a pessoa precisa estar coberta pelo INSS na data do acidente.',
        'É de quem trabalha com carteira, doméstica, avulso e segurado especial da roça; não de contribuinte individual (autônomo, MEI) nem de facultativo (art. 18 §1º).',
        'Começa no dia seguinte ao fim do auxílio-doença e a pessoa pode trabalhar e receber salário ao mesmo tempo (art. 86 §§2º e 3º).',
        'Vai até a véspera de uma aposentadoria e não se acumula com ela; não se recebe mais de um (art. 86 §§1º e 2º; art. 124, V).',
        'O valor é uma parte do salário de benefício, calculado pela média das contribuições; quem calcula é a advogada.',
      ],
      perguntas: [
        { p: 'Posso trabalhar recebendo?', r: 'Sim: o auxílio-acidente é pago junto com o salário. A Dra. confere o seu caso.' },
        { p: 'Vale acidente de moto fora do trabalho?', r: 'O auxílio-acidente vale para acidente de qualquer natureza, não só de trabalho. A Dra. avalia a sequela e a sua situação no INSS.' },
        { p: 'O acidente foi há anos, ainda dá?', r: 'Depende da data e do que aconteceu depois; a Dra. confere na consulta. Você recebeu auxílio-doença na época?' },
        { p: 'Quanto vou receber?', r: 'O valor depende da média das suas contribuições, e quem calcula é a Dra. na consulta.' },
      ],
      objecoes: [
        { situacao: 'acha que é golpe', resposta: 'Acolha a desconfiança; diga o nome do escritório, a cidade e o endereço da configuração; nunca peça senha, Pix ou dado bancário.' },
        { situacao: 'nunca ouvi falar desse benefício', resposta: 'Explique em uma frase que é uma indenização do INSS para quem ficou com sequela e voltou a trabalhar, e que a Dra. explica na consulta.' },
        { situacao: 'vou pensar / falar com a família', resposta: 'Respeite; diga que é só chamar aqui quando quiser.' },
        { situacao: 'vocês garantem?', resposta: 'Ninguém consegue prometer o resultado; com orientação, o pedido sai mais bem feito.' },
        { situacao: 'quanto custa', resposta: 'Antes do fim das perguntas: diga que explica tudo ao final e siga. Com proposta padrão aprovada: apresentar_proposta_padrao. Sem ela: chamar_pessoa honorarios.' },
      ],
    },
  },
  maternidade: {
    nome: 'Salário-maternidade',
    area: 'previdenciario',
    beneficio: 'salario_maternidade',
    quando: 'Gravidez, parto, adoção ou guarda para adoção, e a mãe (ou quem adotou) não recebeu ou teve o salário-maternidade negado; desempregada, autônoma, MEI ou da roça que teve filho.',
    campos: {
      fato: ['texto', 'O que aconteceu: parto, bebê sem vida, adoção, guarda ou aborto'],
      data_fato: ['data', 'Data do parto, da adoção ou da guarda (prevista, se ainda grávida)'],
      ja_recebeu: ['sim_nao', 'Já recebeu salário-maternidade por esse filho'],
      ja_tem_advogado: ['sim_nao', 'Já tem advogado cuidando disso agora'],
      categoria: ['texto', 'Situação na data: carteira, doméstica, avulsa, autônoma, dona de casa que contribui, roça, desempregada, empregada de MEI ou intermitente'],
      carteira_ativa: ['sim_nao', 'Estava com carteira assinada e o contrato continuava no parto'],
      empresa_pagou: ['sim_nao', 'A empresa pagou a licença'],
      ultima_contribuicao: ['data', 'Último mês com carteira ou contribuição antes do parto'],
      mais_de_120: ['sim_nao', 'Contribuiu mais de 10 anos sem parar'],
      desempregada: ['sim_nao', 'Estava desempregada no parto'],
      trabalho_rural: ['texto', 'Trabalho na roça: o que fazia, onde e com quem (segurada especial)'],
      idade_mae_no_fato: ['numero', 'Idade da mãe no parto'],
      internacao: ['sim_nao', 'Mãe ou bebê ficaram internados mais de 2 semanas'],
      pedido_no_inss: ['texto', 'Já pediu ao INSS e como está'],
      data_carta_inss: ['data', 'Data da carta do INSS negando, se houver'],
      cobertura_inss: ['texto', 'Resultado de estimar_cobertura_inss (interno)'],
      prazo_maternidade: ['texto', 'Resultado de estimar_maternidade (interno)'],
      objecao: ['texto', 'O que faz a pessoa hesitar'],
    },
    fora_do_perfil: {
      ja_recebeu: 'já recebeu o salário-maternidade por esse filho',
      paga_pela_empresa: 'empregada com carteira ativa no parto e a empresa pagou a licença: quem paga é a empresa (Lei 8.213, art. 72 §1º)',
      fato_ha_mais_de_5_anos: 'o parto, a adoção ou a guarda foi há mais de 5 anos (IN 128, art. 357 §5º); a advogada confere (mãe menor de 16 anos no parto tem regra própria)',
      sem_cobertura_inss: 'pela estimativa, no parto a mãe já tinha passado do período de graça (estimar_cobertura_inss) e não é da roça; a advogada confere',
      terceiro_fora_da_familia: 'quem escreve pergunta por alguém de fora da família: peça que a mãe escreva',
    },
    etapas: [
      'O que aconteceu e quando: parto (ou ainda grávida, com a data prevista), adoção, guarda para adoção, bebê que nasceu sem vida ou aborto não criminoso. Grave o fato e a data. Já recebeu por esse filho: marcar_fora_do_perfil ja_recebeu. Tem advogado cuidando disso agora: chamar_pessoa processo_em_curso.',
      'Situação da mãe na data: carteira assinada, doméstica, desempregada, autônoma, MEI (dona ou empregada de MEI), contribuindo por conta própria, dona de casa contribuindo, trabalhando na roça, intermitente.',
      'Carteira assinada e o contrato continuava no parto: a empresa pagou a licença? Pagou: marcar_fora_do_perfil paga_pela_empresa. Não pagou ou foi mandada embora: anote e siga.',
      'Use estimar_maternidade com o fato, a data e a categoria (não conte o resultado). Passou de 5 anos: anote a idade da mãe no parto; se ela tinha 16 anos ou mais, faça um resumo, peça confirmação e marcar_fora_do_perfil fato_ha_mais_de_5_anos.',
      'Roça (segurada especial): o que fazia, onde, com quem, desde quando; não pergunte de contribuição. Anote em trabalho_rural e siga; quem avalia a prova é a advogada.',
      'Fora da roça: último mês com carteira ou contribuição, se contribuiu mais de 10 anos sem parar e se estava desempregada. Use estimar_cobertura_inss com a data do parto. Fora do período de graça: resumo, confirmação e marcar_fora_do_perfil sem_cobertura_inss. Não sabe: anote e siga.',
      'Mãe ou bebê internados mais de 2 semanas depois do parto: anote (o período pode ser maior).',
      'Pedido no INSS: já pediu? Negado: data da carta e contar_prazo recurso_crps. Em análise: anote.',
      'Resumo: repita o que entendeu (sem dizer que dá certo) e peça confirmação.',
      'Proposta: com proposta padrão aprovada para o roteiro, apresentar_proposta_padrao e registrar_resposta_proposta. Sem ela, siga para a consulta.',
      'Fechamento: marque a consulta e mande a lista de documentos do salário-maternidade. Preço só com proposta aprovada.',
    ],
    base: {
      fatos: [
        'Dura 120 dias no parto (inclusive bebê que nasceu sem vida), na adoção e na guarda para adoção, e 2 semanas no aborto não criminoso (Lei 8.213, arts. 71 e 71-A; Decreto 3.048, art. 93 §5º).',
        'Mãe ou bebê internados por mais de 2 semanas: o benefício cobre a internação e mais 120 dias depois da alta (art. 71 §3º, Lei 15.222/2025).',
        'Não exige número mínimo de contribuições desde a decisão do STF nas ADIs 2110 e 2111 (IN 128, art. 195, VI); basta estar coberta pelo INSS na data do parto.',
        'A desempregada no período de graça tem direito, inclusive se foi dispensada sem justa causa; quem paga é o INSS (Decreto 3.048, art. 97, parágrafo único).',
        'Da empregada com carteira quem paga é a empresa, que desconta do INSS (art. 72 §1º); da empregada de MEI, doméstica, autônoma, desempregada e da roça, paga o INSS.',
        'A trabalhadora da roça precisa provar o trabalho rural; não precisa ter contribuído.',
        'Pode ser pedido em até 5 anos do parto (IN 128, art. 357 §5º). O INSS deve decidir em até 30 dias; depois disso a concessão é provisória e automática (art. 73-A, Lei 15.415/2026).',
        'Não se acumula com auxílio-doença (art. 124, IV).',
      ],
      perguntas: [
        { p: 'Estou desempregada, posso receber?', r: 'A desempregada pode receber se ainda estava coberta pelo INSS no parto. A Dra. confere as datas na consulta. Qual foi o seu último mês de carteira?' },
        { p: 'Sou MEI, recebo?', r: 'Quem é MEI e está em dia pode receber pelo INSS. A Dra. confere as suas contribuições.' },
        { p: 'Trabalho na roça e nunca paguei INSS.', r: 'A trabalhadora da roça não precisa ter contribuído, mas precisa provar o trabalho rural. A Dra. vê os documentos com você.' },
        { p: 'Meu filho já tem 2 anos, ainda dá?', r: 'Pode ser pedido em até 5 anos do parto. A Dra. confere o seu caso.' },
        { p: 'Quanto vou receber?', r: 'Depende da sua situação no parto e das contribuições; quem calcula é a Dra.' },
      ],
      objecoes: [
        { situacao: 'acha que é golpe', resposta: 'Acolha a desconfiança; diga o nome do escritório, a cidade e o endereço da configuração; nunca peça senha, Pix ou dado bancário.' },
        { situacao: 'vou pedir sozinha pelo Meu INSS', resposta: 'Não diga que não pode. Explique que muitos pedidos são negados por detalhe na prova do trabalho ou da data da última contribuição, e que a Dra. orienta o pedido.' },
        { situacao: 'vou pensar / falar com o marido', resposta: 'Respeite; diga que é só chamar aqui quando quiser.' },
        { situacao: 'vocês garantem?', resposta: 'Ninguém consegue prometer o resultado; com orientação, o pedido sai mais bem feito.' },
        { situacao: 'quanto custa', resposta: 'Antes do fim das perguntas: diga que explica tudo ao final e siga. Com proposta padrão aprovada: apresentar_proposta_padrao. Sem ela: chamar_pessoa honorarios.' },
      ],
    },
  },
  // Lote 4: outras áreas (trabalhista, bancário, consumidor), em roteiros-outras-areas.mjs.
  ...ROTEIROS_OUTRAS_AREAS,
};

/** Áreas ligadas por padrão. As outras (trabalhista, bancário, consumidor) só valem se o escritório as listar em `roteiros.ativos`. */
export const AREAS_PADRAO = ['atendimento', 'previdenciario'];

/**
 * Roteiros ligados no escritório. `roteiros.ativos` vazio: os previdenciários. Com lista: os da lista. A triagem fica
 * sempre ligada. Roteiro de outra área só entra se estiver na lista (decisão de 04/12/2026: escritório previdenciário
 * não passa a atender trabalhista sem ligar).
 */
export function roteirosAtivos(cfg) {
  const ativos = Array.isArray(cfg?.roteiros?.ativos) ? cfg.roteiros.ativos : [];
  return Object.keys(ROTEIROS).filter((id) => id === 'triagem' || (ativos.length ? ativos.includes(id) : AREAS_PADRAO.includes(ROTEIROS[id].area)));
}

/** Prazo de 2 anos depois da saída da empresa para a ação trabalhista (Constituição, art. 7º, XXIX; CLT, art. 11). */
export const ROTEIROS_TRABALHISTAS = Object.keys(ROTEIROS).filter((id) => ROTEIROS[id].campos.prazo_trabalhista);
export const PRAZO_TRABALHISTA = { anos: 2, avisar_dias: 90, fonte: 'Constituição, art. 7º, XXIX; CLT, art. 11' };
export function estimarPrazoTrabalhista({ data_saida }, agora) {
  const d = normalizarData(data_saida);
  const dia = d.length === 7 ? `${d}-01` : d;
  const limite = somarAnos(dia, PRAZO_TRABALHISTA.anos);
  const faltam = paraDia(limite) - paraDia(hojeLocal(agora));
  return { data_saida: dia, so_mes: d.length === 7, limite, faltam_dias: faltam, passou: faltam < 0, perto: faltam >= 0 && faltam <= PRAZO_TRABALHISTA.avisar_dias };
}

export const criterios = (cfg) => Object.fromEntries(Object.entries(CRITERIOS_PADRAO).map(([k, v]) => [k, cfg?.roteiros?.[k] ?? v]));

/** Todos os nomes de campo de todos os roteiros (enum da ferramenta). */
export const CAMPOS_DOS_ROTEIROS = [...new Set(Object.values(ROTEIROS).flatMap((r) => Object.keys(r.campos)))];
export const CRITERIOS_FORA_DO_PERFIL = [...new Set(Object.values(ROTEIROS).flatMap((r) => Object.keys(r.fora_do_perfil)))];

/** Grava dados do roteiro na ficha (`ficha.dados`), conferindo o campo e convertendo o tipo. */
export function registrarDados(estado, dados) {
  const id = estado.ficha.roteiro;
  const r = ROTEIROS[id];
  if (!r) throw new ErroAdv('Escolha o roteiro antes (registrar_ficha com o campo roteiro).');
  estado.ficha.dados = estado.ficha.dados || {};
  const gravados = [];
  for (const { campo, valor } of dados) {
    if (!r.campos[campo]) throw new ErroAdv(`O roteiro ${r.nome} não tem o campo "${campo}". Campos: ${Object.keys(r.campos).join(', ')}`);
    if (valor === null || String(valor).trim() === '') continue;
    estado.ficha.dados[campo] = TIPOS_DADO[r.campos[campo][0]](valor);
    gravados.push(campo);
  }
  return gravados;
}

/** Confere se o critério de fora do perfil pertence ao roteiro e está ligado no escritório. */
export function conferirForaDoPerfil(estado, criterio, cfg) {
  const r = ROTEIROS[estado.ficha.roteiro] || ROTEIROS.triagem;
  if (!r.fora_do_perfil[criterio]) throw new ErroAdv(`"${criterio}" não é critério do roteiro ${r.nome}. Critérios: ${Object.keys(r.fora_do_perfil).join(', ')}`);
  if (criterio === 'condicao_unica_adulto' && !criterios(cfg).bpc_condicao_unica_adulto) throw new ErroAdv('Esse critério está desligado no escritório: siga o roteiro.');
  // Critérios que dependem de uma estimativa do adv: só depois dela, e só se ela confirmar.
  if (criterio === 'sem_cobertura_inss' && estado.cobertura_inss?.coberto !== false) throw new ErroAdv('Use estimar_cobertura_inss antes; só marque se a estimativa der fora do período de graça.');
  if (criterio === 'prescricao_bienal' && estado.prazo_trabalhista?.passou !== true) throw new ErroAdv('Use estimar_prazo_trabalhista antes; só marque se já passaram 2 anos da saída.');
  if (criterio === 'fato_ha_mais_de_5_anos') {
    if (estado.maternidade?.passou_5_anos !== true) throw new ErroAdv('Use estimar_maternidade antes; só marque se já passaram 5 anos.');
    const idadeMae = estado.ficha.dados?.idade_mae_no_fato;
    if (!(idadeMae >= 16)) throw new ErroAdv('Pergunte e grave a idade da mãe no parto (idade_mae_no_fato): menor de 16 anos tem regra própria e segue o roteiro.');
  }
  return r.fora_do_perfil[criterio];
}

/**
 * Estimativa da renda por pessoa do BPC com o motor do adv (analisarBpc), a partir do que a pessoa contou. A idade vira
 * uma data de nascimento aproximada (só para saber quem é idoso). Devolve a faixa: ate_um_quarto, ate_meio ou acima_do_meio.
 */
export function estimarRendaBpc({ membros, despesas_saude }, agora) {
  const ref = hojeLocal(agora);
  if (!membros?.some((m) => m.parentesco === 'requerente')) throw new ErroAdv('Inclua quem vai receber, com parentesco "requerente".');
  const familia = {
    referencia: ref,
    membros: membros.map((m, i) => ({
      id: `m${i + 1}`, parentesco: m.parentesco, estado_civil: m.estado_civil || undefined, mora_junto: true,
      deficiencia: m.deficiencia === true, ...(Number.isFinite(m.idade) ? { nascimento: somarAnos(ref, -Math.floor(m.idade)) } : {}),
      rendas: (m.rendas || []).map((x) => ({ tipo: x.tipo, valor: Number(x.valor) || 0 })),
    })),
    despesas: despesas_saude > 0 ? [{ descricao: 'gastos com saúde informados', valor: despesas_saude, comprovada: true }] : [],
  };
  const a = analisarBpc(familia, { referencia: ref });
  const faixa = (v) => (v <= a.limite_um_quarto ? 'ate_um_quarto' : v <= a.limite_meio ? 'ate_meio' : 'acima_do_meio');
  return { pessoas: a.pessoas, fora_do_grupo: a.fora_do_grupo.length, per_capita: a.per_capita, per_capita_com_despesas: a.per_capita_com_deducoes, faixa: faixa(a.per_capita), faixa_com_despesas: faixa(a.per_capita_com_deducoes), salario_minimo: a.salario_minimo };
}
export { PARENTESCOS, ESTADOS_CIVIS, TIPOS_RENDA, FATOS_MATERNIDADE, CATEGORIAS_MATERNIDADE };

/** Tipo da última filiação, para a cobertura (o facultativo tem graça de 6 meses: Lei 8.213, art. 15, VI). */
export const TIPOS_COBERTURA = ['empregado', 'domestico', 'avulso', 'contribuinte_individual', 'facultativo', 'segurado_especial'];
const mesDe = (d) => normalizarData(d).slice(0, 7);

/**
 * Cobertura do INSS (qualidade de segurado) na data do fato, pelo motor do adv (qualidadeEm), a partir do que a pessoa
 * contou: último mês com contribuição, se passou de 120 contribuições sem perder a qualidade (art. 15 §1º), desemprego
 * (§2º) e, no benefício cortado, até quando recebeu (graça a partir da cessação: Decreto 3.048, art. 13, II). É estimativa:
 * a advogada confere no CNIS. Devolve `coberto` (true/false) e a data da perda.
 */
export function estimarCoberturaInss({ data_fato, ultima_contribuicao, tipo, mais_de_120, desempregado, beneficio_ate }, agora) {
  const fato = normalizarData(data_fato);
  const dataFato = fato.length === 7 ? `${fato}-01` : fato;
  if (!ultima_contribuicao && !beneficio_ate) throw new ErroAdv('Informe o último mês com contribuição ou até quando recebeu o benefício.');
  if (!TIPOS_COBERTURA.includes(tipo)) throw new ErroAdv(`Tipo "${tipo}" inválido`, { tipos: TIPOS_COBERTURA });
  const candidatos = [ultima_contribuicao, beneficio_ate].filter(Boolean).map(mesDe).sort();
  const ultima = candidatos.at(-1);
  // Benefício por incapacidade por último: 12 meses de graça da cessação para qualquer segurado (Decreto 3.048, art. 13, II).
  const tipoUltima = beneficio_ate && mesDe(beneficio_ate) === ultima && tipo === 'facultativo' ? 'contribuinte_individual' : tipo;
  const fim = `${ultima}-01`;
  const inicio = somarMeses(fim, mais_de_120 ? -121 : 0);
  const q = qualidadeEm({ periodos: [{ id: 'p1', tipo: tipoUltima, inicio, fim }] }, { data: dataFato, cenario: 'pretendido', desempregoRegistrado: Boolean(desempregado) });
  const futuro = paraDia(dataFato) > paraDia(hojeLocal(agora));
  return { coberto: q.segurado, perda: q.perda || null, motivo: q.motivo, ultima_competencia: ultima, data_fato: dataFato, futuro };
}

/** Salário-maternidade pelo motor do adv (analisarMaternidade): quem paga, período e prazo de 5 anos para pedir. */
export function estimarMaternidade({ fato, data, categoria }, agora) {
  const d = normalizarData(data);
  if (d.length === 7) throw new ErroAdv('Informe o dia do parto, da adoção ou da guarda (DD/MM/AAAA).');
  const r = analisarMaternidade(null, { fato, data: d, categoria });
  const limite = somarMeses(d, 60);
  return { quem_paga: r.quem_paga, inicio: r.inicio, fim: r.fim, dias: r.dias, limite_para_pedir: limite, passou_5_anos: paraDia(hojeLocal(agora)) > paraDia(limite) };
}

/** Texto dos roteiros para as instruções do atendente (estável por escritório: fica no cache da API). */
export function textoDosRoteiros(cfg) {
  const c = criterios(cfg);
  const ids = roteirosAtivos(cfg);
  const sub = (t) => t.replace(/idade mínima( do escritório)?/g, `idade mínima do escritório (${c.bpc_idade_minima} anos)`);
  return ids.map((id) => {
    const r = ROTEIROS[id];
    const fora = Object.entries(r.fora_do_perfil).filter(([k]) => k !== 'condicao_unica_adulto' || c.bpc_condicao_unica_adulto);
    return [
      `## Roteiro ${id}: ${r.nome}`,
      `Quando usar: ${r.quando}`,
      `Dados (registrar_dados_roteiro): ${Object.entries(r.campos).map(([k, [t, rot]]) => `${k} (${t}: ${rot})`).join('; ')}.`,
      'Etapas:', ...r.etapas.map((e, i) => `${i + 1}. ${sub(e)}`),
      fora.length ? `Fora do perfil (marcar_fora_do_perfil): ${fora.map(([k, v]) => `${k} = ${sub(v)}`).join('; ')}.` : '',
      r.base.fatos.length ? `O que vale saber (responda em 1 ou 2 frases e volte à pergunta pendente; isto informa, não decide):\n${r.base.fatos.map((f) => `- ${f}`).join('\n')}` : '',
      r.base.perguntas.length ? `Perguntas frequentes:\n${r.base.perguntas.map((x) => `- "${x.p}" → ${x.r}`).join('\n')}` : '',
      r.base.objecoes.length ? `Objeções (responda uma vez, sem pressionar nem inventar urgência):\n${r.base.objecoes.map((x) => `- ${x.situacao}: ${x.resposta}`).join('\n')}` : '',
    ].filter(Boolean).join('\n');
  }).join('\n\n');
}
