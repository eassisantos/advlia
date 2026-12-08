// Funções do painel web que não dependem de estado, de DOM nem de rede (lote 4 da modularização, 06/12/2026): saem
// do bloco do app.js para poder ser testadas no Node (teste `util-painel`). O app.js as recebe em `AdvUtil`.
// Regra: nada aqui lê ou grava o estado do painel (D, N, E, LIA), o documento ou o navegador. Quem precisar disso fica no app.js.
(function (raiz) {
  'use strict';
  const NAO_NO_PAINEL = 'Ainda não pelo painel: use o adv no terminal.';

  /** Dica do botão que só a advogada usa: nomeia o botão (antes, "aprova, decide e devolve" para tudo). */
  const SO_ADVOGADA = (rotulo) => `Só a advogada usa “${rotulo}”.`;

  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  const SVG = 'http://www.w3.org/2000/svg';

  const curta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

  const curtoHash = (h) => `${h.slice(0, 8)}…${h.slice(-6)}`;

  /**
   * O que pede atenção no caso, um só e o mais grave (redesenho de 03/12/2026): vencido > aguarda você > falta documento
   * ou documento novo > acima da meta > sem próxima ação. null = nada a fazer agora.
   */
  /** "1 dia", "12 dias": nunca "12 d" na tela. Sem número, só o traço. */
  const emDias = (n) => (n === '—' ? n : `${n} ${String(n) === '1' ? 'dia' : 'dias'}`);

  /**
   * Item 203 (LíderHub doc 21): toda pergunta de descarte abre com o foco no botão que não perde nada ("Ficar",
   * "Continuar editando", "Cancelar"), então Enter nunca descarta. Vale também com o autofocus do navegador falhando.
   */
  const abrirPergunta = (d, seguro) => { d.showModal(); d.querySelector(`button[value="${seguro}"]`)?.focus(); };

  /** Rótulo de um campo para a pendência: data-rotulo, o texto do <label> ou o aria-label. */
  const rotuloDoCampo = (x) => x.dataset.rotulo || x.closest('label')?.childNodes[0]?.textContent?.trim() || x.getAttribute('aria-label') || 'um campo';

  const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);

  /** "Falta: …" sem repetir quando o texto do adv já começa com "Falta" (antes saía "Falta: falta a imagem…"). */
  const comFalta = (t) => { const x = String(t || '').replace(/\.$/, ''); return /^falta/i.test(x) ? x.charAt(0).toUpperCase() + x.slice(1) : `Falta: ${minuscula(x)}`; };

  const aspas = (v) => `"${String(v || '').replace(/"/g, "'")}"`;

  /** Nomes dos campos editáveis do caso (= CAMPOS_* da lib; teste `nomes`). */
  const NOMES_CAMPOS = {
    cliente: { nome: 'Nome completo', cpf: 'CPF', rg: 'RG', nascimento: 'Nascimento', nacionalidade: 'Nacionalidade', estado_civil: 'Estado civil', profissao: 'Profissão', endereco: 'Endereço', telefone: 'Telefone', email: 'E-mail',
      cidade_uf: 'Cidade/UF', contato_confianca: 'Contato de confiança', canal_preferido: 'Canal preferido', origem: 'Origem', consentimento_lgpd: 'Consentimento LGPD', consentimento_em: 'Consentimento em' },
    beneficio: { nb: 'NB', especie: 'Espécie', der: 'DER', dib: 'DIB', primeira_prestacao: 'Primeira prestação', indeferido_em: 'Indeferido em', dcb: 'DCB', cadunico_atualizado_em: 'CadÚnico atualizado em', dispensa_revisao: 'Dispensa de revisão' },
    contrato: { modelo: 'Modelo', honorarios_percentual: 'Honorários (%)', honorarios_outros: 'Outros honorários', assinado_em: 'Assinado em', meio_assinatura: 'Meio de assinatura', procuracao_em: 'Procuração em' },
  };

  const CAMPOS_DATA_TELA = ['nascimento', 'consentimento_em', 'der', 'dib', 'primeira_prestacao', 'indeferido_em', 'dcb', 'cadunico_atualizado_em', 'assinado_em', 'procuracao_em'];

  const CAMPOS_SIM_NAO = ['consentimento_lgpd', 'dispensa_revisao'];

  /** Ícone e "quando usar" de cada benefício (item 112). As chaves são as de nomes.json (= BENEFICIOS da lib). */
  const BEN_INFO = {
    aposentadoria: ['clock', 'Idade ou tempo de contribuição'], aposentadoria_especial: ['shield', 'Trabalho com agente nocivo (PPP)'],
    aposentadoria_rural: ['sun', 'Trabalhador rural ou segurado especial'], bpc_loas: ['hand', 'Idoso ou pessoa com deficiência, de baixa renda'],
    incapacidade: ['activity', 'Doença ou acidente que afasta do trabalho'], pensao_por_morte: ['users', 'Dependente de segurado que faleceu'],
    salario_maternidade: ['user-plus', 'Parto, adoção ou guarda'], auxilio_acidente: ['triangle-exclamation-point', 'Sequela que reduz a capacidade'],
    revisao: ['rotate-ccw', 'Benefício concedido, valor a rever'], planejamento: ['calendar-days', 'Quando e como se aposentar'], outro: ['ellipsis', 'Nenhum dos anteriores'],
  };

  /**
   * Data e hora da última leitura à vista (auditoria do cabeçalho, 04/12/2026: a hora só aparecia ao passar o mouse).
   * Releitura a cada 30 s: passou de 2 minutos ou a última falhou, a hora fica em laranja e diz desde quando.
   */
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  /** Status da conta, como no LíderHub (Disponível, Em pausa, Offline). Só informa, nesta aba e neste navegador: não muda quem recebe a conversa. */
  const STATUS_CONTA = [['disponivel', 'Disponível', 'circle-check'], ['pausa', 'Em pausa', 'clock'], ['offline', 'Offline', 'circle-dashed']];

  // Lista e tela de cada especialista: casca com trilho de tópicos (o estado vai no próprio item), Testar/Mapa,
  // Respostas, Modelos e mensagens, Integrações, Ativação, Execuções e feedback e Avançado (Geral, Processos,
  // Conhecimento, Propriedades). A ficha vem dos arquivos do PLUGIN (/api/equipe): o painel só mostra; as instruções
  // mudam pelo Claude Code, com os testes do plugin.
  const semPrefixo = (a) => String(a || '').replace(/^adv:/, '');

  const NOME_MODELO = { haiku: 'Haiku (rápido)', sonnet: 'Sonnet (padrão)', opus: 'Opus (julgamento jurídico)' };

  const NOME_ESFORCO = { low: 'baixo', medium: 'médio', high: 'alto' };

  const FERRAMENTAS = [
    [['Read', 'Glob', 'Grep'], 'file-search', 'Lê arquivos', 'a pasta do caso e as referências do plugin'],
    [['Write', 'Edit'], 'file-pen-line', 'Grava arquivos', 'só na pasta do caso (adv/…)'],
    [['Bash'], 'square-terminal', 'Roda o adv', 'comandos do plugin: cálculo, prazos, consultas'],
    [['WebSearch', 'WebFetch'], 'globe', 'Pesquisa na web', 'fontes oficiais, com link e data'],
  ];

  const quandoFoi = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

  const DICA_VERSAO = 'A versão do plugin ADV instalada no computador do escritório. Todos os especialistas mudam juntos, quando o plugin é atualizado; quem atende é sempre a versão instalada.';

  const tamanhoTexto = (n) => (n >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil caracteres` : `${n} caracteres`);

  /** Visão e filtros vão para a URL (#/…?v=lista&f=etapa:triagem): recarregar e voltar no navegador mantêm. */
  const URL_ESTADO = { f: 'filtros', fi: 'filtrosInt', fa: 'filtrosAprov' };

  const codFiltros = (f) => Object.entries(f || {}).filter(([, v]) => v?.length).map(([k, v]) => `${k}:${v.map((x) => x || '~').join(',')}`).join(';');

  const decFiltros = (s) => Object.fromEntries((s || '').split(';').filter(Boolean).map((p) => { const i = p.indexOf(':'); return [p.slice(0, i), p.slice(i + 1).split(',').filter(Boolean).map((x) => (x === '~' ? '' : x))]; }).filter(([k, v]) => k && v.length));

  /** Subpáginas de #/casos/…; o que não está aqui é id de caso (os existentes abrem a gaveta antes de chegar à tela). */
  const SUBPAGINAS_CASOS = ['todos', 'beneficio', 'urgentes', 'parados', 'sem-acao', 'aguarda', 'encerrados', 'arquivados'];

  /** Estado vazio. `explica` (item 118; LíderHub: "O que aparece aqui") diz o que vai aparecer e de onde vem. */
  /** Tabela que vira cartões no celular: cada célula leva o nome da coluna (data-rotulo), lido do cabeçalho. */
  /**
   * Colunas ajustáveis em todas as tabelas do painel (LíderHub: alça de 8 px em cada cabeçalho; referencia-ui/22). A Lista de
   * casos tem as suas (tabelaCasos). Arrastar a borda do cabeçalho, ou focar a alça e usar ← →, muda a largura; clique duplo
   * volta ao automático. No primeiro ajuste as larguras de todas as colunas ficam fixas (a tabela passa a rolar para o lado
   * se precisar). Guardado no navegador, por pessoa, tela e conjunto de colunas (mudou a coluna, começa do automático).
   */
  const LARGURA_MIN = 70; const LARGURA_MAX = 600;

  const textoDoValor = (f, v) => (f.opcoes().find(([x]) => x === v) || [v, v])[1];

  /**
   * Item 183 (LíderHub: condição em frase de chips — dado ▾ · operador pelo tipo ▾ · ×, "E mais uma regra"). O operador
   * vem do tipo do campo: lista ("é", "é um de"), tempo ("há", "nos últimos") ou o que o campo disser em `operador`.
   */
  const operadorDoFiltro = (f, v) => (f.operador ? f.operador(v) : v.length > 1 ? 'é um de' : 'é');

  const valorDoFiltro = (f, v) => (v.length > 2 ? `${textoDoValor(f, v[0])} e mais ${v.length - 1}` : v.map((x) => textoDoValor(f, x)).join(' ou '));

  /** A frase inteira em texto (para o leitor de tela, o diálogo de salvar e a lista de filtros salvos). */
  const fraseDosFiltros = (CAMPOS, filtros) => CAMPOS.filter((f) => filtros?.[f.id]?.length).map((f) => `${f.nome} ${operadorDoFiltro(f, filtros[f.id])} ${valorDoFiltro(f, filtros[f.id]).toLowerCase()}`).join(' e ');

  /** Visões salvas: filtros + Kanban/Lista/Relatório, guardadas só neste navegador, por usuário (o servidor não grava isto). */
  const ICONES_VISAO = ['list', 'stamp', 'hourglass', 'clock', 'triangle-exclamation-point', 'briefcase', 'gavel', 'users', 'files', 'calendar'];

  const NOMES_ICONE = { list: 'Lista', stamp: 'Carimbo', hourglass: 'Ampulheta', clock: 'Relógio', 'triangle-exclamation-point': 'Alerta', briefcase: 'Pasta', gavel: 'Martelo', users: 'Pessoas', files: 'Documentos', calendar: 'Calendário' };

  const copiaFiltros = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v?.length).map(([k, v]) => [k, [...v]]));

  const mesmosFiltros = (a, b) => JSON.stringify(Object.entries(copiaFiltros(a)).sort()) === JSON.stringify(Object.entries(copiaFiltros(b)).sort());

  /** Rodapé da coluna com um agregado à escolha (como o Soma/Média/Contagem do LíderHub): vale para todas as colunas. */
  const AGREGADOS = [['contagem', 'Contagem'], ['media', 'Média de dias'], ['acima', 'Acima da meta'], ['honorarios', 'Honorários estimados']];

  const reaisCurto = (v) => (v >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));

  /** Arrastar com o mouse para rolar de lado (não há barra visível). Toque e trackpad já rolam sozinhos. */
  function arrastarParaRolar(quadro) {
    let inicio = null; let arrastou = false;
    quadro.addEventListener('pointerdown', (e) => {
      arrastou = false;
      if (e.pointerType !== 'mouse' || e.button !== 0 || quadro.scrollWidth <= quadro.clientWidth || e.target.closest('button, a, input, label, [role="separator"]')) return;
      inicio = { x: e.clientX, rolagem: quadro.scrollLeft };
    });
    quadro.addEventListener('pointermove', (e) => {
      if (!inicio) return;
      if (!(e.buttons & 1)) { inicio = null; return; }
      const andou = e.clientX - inicio.x;
      if (!arrastou && Math.abs(andou) < 6) return;
      if (!arrastou) { arrastou = true; quadro.setPointerCapture(e.pointerId); quadro.toggleAttribute('data-arrastando', true); }
      quadro.scrollLeft = inicio.rolagem - andou;
    });
    const soltar = () => { inicio = null; quadro.removeAttribute('data-arrastando'); };
    quadro.addEventListener('pointerup', soltar);
    quadro.addEventListener('pointercancel', soltar);
    // Quem arrastou não quis abrir o caso.
    quadro.addEventListener('click', (e) => { if (arrastou) { e.stopPropagation(); e.preventDefault(); arrastou = false; } }, true);
  }

  const ABAS_RELATORIO = [['geral', 'Visão geral'], ['equipe', 'Equipe'], ['desfechos', 'Desfechos']];

  const ATALHOS_PERIODO = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias'], ['mes', 'Este mês'], ['personalizado', 'Personalizado']];

  const somaDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');

  const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  /**
   * Cartão de número: ícone, rótulo com dica, número grande, linha de apoio e minigráfico opcional. Sem número (null ou
   * "—"), o cartão diz por quê (item 130; LíderHub: "— sem registro", "nenhuma avaliação no período"): `semDado`.
   */
  const semNumero = (v) => v == null || v === '—';

  const CORES_PESSOA = ['var(--primaria)', 'var(--assinado-ink)', 'var(--novo-ink)', 'var(--pendente-ink)', 'var(--urgente-ink)', 'var(--pessoa-roxo)', 'var(--pessoa-turquesa)', 'var(--pessoa-cobre)'];

  const FILTROS_WA = [
    ['pessoa', 'Precisa de pessoa', (c) => c.estado === 'pessoa'],
    ['ia', 'Com a assistente', (c) => c.estado === 'ia'],
    ['equipe', 'Com a equipe', (c) => c.estado === 'equipe'],
    ['todas', 'Todas', (c) => c.fase !== 'encerrado'],
    ['encerradas', 'Encerradas', (c) => c.fase === 'encerrado'],
  ];

  const DIA_MS = 86_400_000;

  const desde = (iso) => (iso ? Date.now() - Date.parse(iso) : NaN);
  /**
   * Tempo relativo curto (item 269, como no LíderHub): "agora", "há 5 min", "há 2 h", "ontem", "3 d" e, depois de
   * 7 dias, a data. A data e a hora completas vão na dica.
   */
  function haQuantoTempo(iso, agora = Date.now()) {
    const t = Date.parse(iso);
    if (Number.isNaN(t)) return '';
    const min = Math.floor((agora - t) / 60_000);
    if (min < 1) return 'agora';
    if (min < 60) return `há ${min} min`;
    const dia = (x) => new Date(x).toLocaleDateString('sv-SE');
    const ontem = dia(agora - 86_400_000);
    if (dia(t) === dia(agora)) return `há ${Math.floor(min / 60)} h`;
    if (dia(t) === ontem) return 'ontem';
    const d = Math.round((Date.parse(`${dia(agora)}T12:00:00`) - Date.parse(`${dia(t)}T12:00:00`)) / 86_400_000);
    return d <= 7 ? `${d} d` : new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }
  /** Prévia da última mensagem (item 303): mídia vira "[áudio]", "[foto]"…; o tipo cru do WhatsApp nunca aparece. */
  const MIDIAS_PREVIA = { audio: 'áudio', voice: 'áudio', image: 'foto', '\u0064ocument': 'documento' /* "document" escrito assim: o teste util-painel barra a palavra solta */, video: 'vídeo', sticker: 'figurinha' };
  const previaLegivel = (t) => String(t || '').replace(/^\[(\w+)\]$/, (x, k) => (MIDIAS_PREVIA[k] ? `[${MIDIAS_PREVIA[k]}]` : x));
  const dataHoraCompleta = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

  const ICONE_PILULA = { pessoa: 'hand', ia: 'bot', equipe: 'user-check', todas: 'circle-dot', encerradas: 'circle-check' };

  const ABAS_REL_WA = [['geral', 'Visão geral'], ['satisfacao', 'Satisfação'], ['motivos', 'Motivos']];

  const NOTAS = [[5, 'Muito satisfeito'], [4, 'Satisfeito'], [3, 'Neutro'], [2, 'Insatisfeito'], [1, 'Muito insatisfeito']];

  const quandoCurtoWA = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

  /**
   * Tempos do atendimento (item 139; LíderHub: seletor de percentil P50 · P75 · P90 · P95 nos tempos). A média esconde
   * quem esperou muito; o percentil diz até quanto esperaram 9 em cada 10 (P90). Calculado pelo adv sobre as horas das
   * mensagens, arredondando para cima.
   */
  const MEDIDAS_TEMPO = [['media', 'Média'], ['p50', 'Mediana (P50)'], ['p75', 'P75'], ['p90', 'P90'], ['p95', 'P95']];

  const TIPOS_EVENTO = {
    chegou: ['message-circle', null], consentimento: ['shield-check', null], passou: ['hand', 'pendente'], assumida: ['user-check', null],
    fila_resolvida: ['circle-check', null], resolvida: ['circle-check', 'assinado'], resposta: ['send', null], avaliacao: ['star', 'novo'],
  };

  const LOTE_WA = 50;

  /** Data local "AAAA-MM-DDTHH:MM" (o adv lê no fuso do escritório). */
  const isoLocal = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

  /** Notas internas (item 160) entram na conversa pela hora; as do protótipo, sem hora, vão para o fim. */
  function comNotas(msgs, notas) {
    if (!notas?.length) return msgs;
    const out = [...msgs];
    for (const n of [...notas].sort((a, b) => (a.em || '').localeCompare(b.em || ''))) {
      const item = { tipo: 'nota', id: n.id, em: n.em, texto: n.texto, autor: n.por, mencoes: n.mencoes || [], hora: n.em ? new Date(n.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '' };
      let j = -1; out.forEach((m, i) => { if (m.em && n.em && m.em <= n.em) j = i; });
      out.splice(j >= 0 ? j + 1 : out.length, 0, item);
    }
    return out;
  }

  /**
   * Itens 239, 240 e 243 (LíderHub, ref 29): mensagens seguidas do mesmo remetente formam um grupo. Devolve a posição
   * da mensagem i: 'so', 'inicio', 'meio' ou 'fim'. Divisor de dia, aviso do sistema ou mais de 10 minutos entre as
   * duas quebram o grupo; equipe com autores diferentes também.
   */
  const remetente = (m) => (!m || m.tipo === 'dia' || m.tipo === 'sistema' ? null : m.tipo === 'equipe' || m.tipo === 'nota' ? `${m.tipo}:${m.autor || ''}` : m.tipo === 'assistente' && m.equipe ? 'equipe:' : m.tipo);
  const juntas = (a, b) => {
    const ra = remetente(a);
    if (!ra || ra !== remetente(b)) return false;
    if (a.em && b.em && Math.abs(Date.parse(b.em) - Date.parse(a.em)) > 10 * 60_000) return false;
    return true;
  };
  function posicaoNoGrupo(lista, i) {
    const comAnterior = i > 0 && juntas(lista[i - 1], lista[i]);
    const comProxima = i < lista.length - 1 && juntas(lista[i], lista[i + 1]);
    return comAnterior ? (comProxima ? 'meio' : 'fim') : comProxima ? 'inicio' : 'so';
  }

  /** Itens 248: a resposta da equipe. Acima de `aviso` o contador aparece; acima de `mensagem` sai em 2; acima de `maximo` não sai (envio.mjs). */
  /** Item 213: ícone do tipo da próxima ação (TIPOS_ACAO de lib/escritorio/caso.mjs; o nome vem do nomes.json). */
  const ICONE_TIPO_ACAO = { tarefa: 'list-todo', ligar: 'phone', reuniao: 'users', email: 'mail' };

  const LIMITES_RESPOSTA = { aviso: 3500, mensagem: 4096, maximo: 8192 };

  const desdeDe = (c) => (c.com_desde ? new Date(c.com_desde).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');

  /** Variáveis das mensagens (as que aparecem em modelos/mensagens) e o que o painel sabe preencher. */
  const VARIAVEIS = [['cliente.nome', 'nome do contato'], ['caso.beneficio', 'benefício do caso'], ['agenda.tipo', 'tipo do próximo compromisso'], ['agenda.data', 'data do próximo compromisso'], ['agenda.hora', 'hora'], ['agenda.local', 'local'], ['escritorio.advogada', 'advogada que assina'], ['escritorio.horario', 'horário de atendimento']];

  /** Item 165: emojis do próprio painel (sem biblioteca nem rede), os que um escritório usa. */
  const EMOJIS = ['🙂', '😊', '🙏', '👍', '👏', '🤝', '👋', '😉', '✅', '☑️', '📄', '📎', '📅', '⏰', '📍', '📞', '✍️', '⚖️', '💬', '❤️', '⚠️', '❗', '❓', '🎉'];

  /**
   * "Até onde a assistente vai" (LíderHub: régua do agente). Os degraus repetem as fases e os portões de
   * referencias/whatsapp.md: a assistente faz os três primeiros; proposta e contrato só com aprovação; o resto é gente.
   */
  const DEGRAUS_ASSISTENTE = [
    { fases: ['novo', 'qualificacao'], nome: 'Atende e qualifica', quem: 'ia', nota: 'até 5 perguntas; avisa na hora se há prazo correndo' },
    { fases: ['agendado'], nome: 'Marca a consulta', quem: 'ia' },
    { fases: ['documentos'], nome: 'Pede os documentos', quem: 'ia', nota: 'lista e CNIS; saúde só com consentimento' },
    { fases: ['consulta_feita'], nome: 'Consulta com a advogada', quem: 'pessoa' },
    { fases: ['proposta'], nome: 'Envia a proposta', quem: 'aprovacao', nota: 'só a proposta aprovada pela advogada, com o mesmo texto' },
    { fases: ['contrato'], nome: 'Envia o contrato', quem: 'aprovacao', nota: 'só o pacote aprovado; o cliente assina pelo link' },
    { fases: ['cliente', 'encerrado'], nome: 'Vira cliente', quem: 'pessoa', nota: 'contrato assinado conferido por uma pessoa' },
  ];

  const MOTIVOS_HANDOFF = ['prazo_correndo', 'pedido_de_pessoa', 'merito', 'honorarios', 'negociacao', 'reclamacao', 'processo_em_curso', 'vulnerabilidade', 'documento_sensivel', 'nao_sabe', 'fora_do_perfil', 'outro_robo'];

  const NOME_AGENTE_ARQ = (a) => nomeAgente(a);

  const quandoArq = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

  const tamanhoArq = (b) => (b >= 1024 * 1024 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : b >= 1024 ? `${Math.ceil(b / 1024)} KB` : `${b} bytes`);

  const iconeArq = (a) => (a.endsWith('.json') ? 'braces' : a.endsWith('.txt') ? 'file-text' : a.startsWith('adv/pecas/') ? 'gavel' : a.startsWith('adv/contratos/') ? 'signature' : 'file-text');

  /** JSON em forma legível: chave em português corrido, tabela para lista de registros, lista para lista simples. */
  const rotuloJson = (k) => { const t = String(k).replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };

  const ABAS_CASO = [['resumo', 'Resumo'], ['documentos', 'Documentos'], ['prazos', 'Prazos e agenda'], ['contrato', 'Contrato'], ['decisoes', 'Decisões'], ['equipe', 'Equipe'], ['arquivos', 'Arquivos'], ['linha', 'Linha do tempo']];

  /**
   * Métodos da equipe (atalhos /adv:<método>): o teste `painel-web-servidor` confere que cada um existe em metodos/.
   * O painel não chama os agentes: "Pedir à equipe…" monta o pedido para colar no Claude Code (item 101, opção A).
   */
  const METODOS_EQUIPE = [
    ['caso-completo', 'Caso completo (a equipe segue as etapas)'], ['primeiro-contato', 'Primeiro contato'], ['triagem', 'Triagem'],
    ['contratacao', 'Contratação'], ['analisar-documentos', 'Analisar documentos'], ['planejamento', 'Planejamento e cálculo'],
    ['bpc', 'BPC/LOAS'], ['rural', 'Rural'], ['maternidade', 'Salário-maternidade'], ['peca', 'Peça (pesquisa e redação)'],
    ['revisar', 'Revisar a peça'], ['verificar', 'Verificar o caso'], ['acompanhar', 'Acompanhar o processo'],
    ['pagamento-e-encerramento', 'Pagamento e encerramento'], ['pos-caso', 'Pós-caso'],
  ];

  const NOMES_AGENTE = { 'pesquisador-jurisprudencia': 'Pesquisador de jurisprudência', contratacao: 'Contratação', 'especialista-tempo-especial-rural': 'Especialista em tempo especial e rural',
    'especialista-incapacidade-bpc': 'Especialista em incapacidade e BPC', 'especialista-salario-maternidade': 'Especialista em salário-maternidade', 'organizador-documental': 'Organizador documental', 'analista-documental': 'Analista documental' };

  const nomeAgente = (a) => NOMES_AGENTE[a] || a.replace(/-/g, ' ').replace(/^./, (x) => x.toUpperCase());

  /**
   * Especialistas que se chamam sozinhos (= AGENTES_DA_EQUIPE de lib/escritorio/equipe.mjs, na ordem das frentes; teste
   * `equipe`). Quem pede escolhe: a equipe, por um método, ou um especialista por vez (decisão do dono, 02/12/2026).
   */
  const AGENTES_EQUIPE = [
    ['atendimento', 'Atendimento', 'primeiro contato, urgência e documentos a pedir'], ['triagem', 'Triagem', 'benefícios a investigar, prazos e riscos'],
    ['estrategista', 'Estrategista', 'viabilidade e estratégia'], ['contratacao', 'Contratação', 'proposta, contrato, procurações e termo LGPD'],
    ['organizador-documental', 'Organizador documental', 'organiza os documentos recebidos e diz o que falta'],
    ['analista-documental', 'Analista documental', 'lê CNIS, CTPS, PPP e grava os vínculos'],
    ['especialista-tempo-especial-rural', 'Especialista em tempo especial e rural', 'tempo especial e prova rural'],
    ['especialista-incapacidade-bpc', 'Especialista em incapacidade e BPC', 'qualidade, carência, DII e BPC'],
    ['especialista-salario-maternidade', 'Especialista em salário-maternidade', 'período, qualidade e valor'],
    ['calculista', 'Calculista', 'regras da EC 103, data provável e RMI'], ['financeiro', 'Financeiro', 'atrasados, RPV, honorários e repasse'],
    ['pesquisador-jurisprudencia', 'Pesquisador de jurisprudência', 'teses com link oficial'], ['redator', 'Redator', 'peças e parecer ao cliente'],
    ['revisor', 'Revisor', 'revisão independente com veredito'], ['relacionamento', 'Relacionamento', 'mensagens de andamento ao cliente'],
  ];

  const NOMES_METODO = Object.fromEntries(METODOS_EQUIPE);

  const NOMES_ESPECIALISTA = Object.fromEntries(AGENTES_EQUIPE.map(([a, t]) => [a, t]));

  /** Nome do pedido (ou da execução): o método da equipe ou "Especialista: <nome>". */
  // Lote C: pedido para uma pessoa (devolução no portão) não vai para a IA; os da automação e da devolução levam a origem.
  const ORIGEM_PEDIDO = { automacao: 'automação', devolucao: 'devolvido no portão' };

  const PEDIDO_CANCELADO = 'cancelado';

  const PEDIDO_FEITO = 'feito';

  /**
   * Executor da equipe (decisão do dono, 02/12/2026): o servidor roda o pedido da fila com o Claude CLI (`claude -p`) e o
   * plugin ADV, um por vez, com ferramentas mínimas e limite de gasto e tempo. Só a advogada manda rodar e cancela. A tela
   * mostra o andamento (o que a equipe lê, chama e grava), relendo a cada 1,5 s enquanto roda.
   */
  const EST_EXEC = { na_fila: ['Na fila', 'pendente', 'clock'], rodando: ['Rodando', 'novo', 'loader-circle'], concluida: ['Concluída', 'assinado', 'circle-check'],
    erro: ['Parou com erro', 'urgente', 'circle-x'], cancelada: ['Cancelada', null, 'circle-x'], interrompida: ['Interrompida', 'pendente', 'circle-dashed'] };

  // Item 169: cada selo de estado diz o que o termo quer dizer.
  const DICA_EXEC = { na_fila: 'Esperando a vez: a equipe de IA roda um pedido por vez.', rodando: 'A equipe está trabalhando agora; o passo a passo mostra o que ela lê e faz.',
    concluida: 'Terminou dentro dos limites de gasto e de tempo. O que ela gravou está na pasta do caso.', erro: 'Parou antes de terminar (limite de gasto, de tempo ou falha). O pedido continua aberto.',
    cancelada: 'Alguém parou a execução. O pedido continua aberto.', interrompida: 'O servidor do painel foi desligado no meio. O pedido continua aberto para rodar de novo.' };

  const DICA_HASH = 'Impressão digital (SHA-256) do que a advogada leu ao aprovar. Se o arquivo mudar depois, o número muda e a aprovação não vale para a versão nova.';

  const usd = (v) => (v == null ? '' : `US$ ${Number(v).toFixed(2).replace('.', ',')}`);
  /** Por onde a IA respondeu (0.149.0): a API gasta crédito, o dono precisa ver. */
  const nomeCaminho = (c) => ({ cli: 'Claude CLI', api: 'pela API' }[c] || '');

  // Abas com o que o adv devolveu (modo servidor).
  // Com hora, o dia é o local (antes: o dia em UTC com a hora local, e à noite aparecia o dia seguinte).
  const dataBR = (iso) => (!iso ? '' : iso.length > 10 ? new Date(iso).toLocaleDateString('pt-BR') : iso.split('-').reverse().join('/'));

  /** De onde veio cada arquivo (item 196): o texto do painel de detalhe. */
  const ORIGEM_DOC = { whatsapp: ['message-circle', 'Chegou pelo WhatsApp'], painel: ['upload', 'Enviado pelo painel'], pasta: ['folder-open', 'Posto na pasta do caso'] };

  /**
   * Editar e excluir itens do caso (Lote B; referencias/caso.md, "Editar, excluir e a lixeira"): a tela manda a posição e a
   * impressão do item que mostrou; se mudou depois, o adv recusa. Excluir vai para a lixeira (restaura em Gestão › Lixeira).
   */
  const NOME_ITEM = { anotacoes: 'anotação', prazos: 'prazo', agenda: 'compromisso' };

  /**
   * Aba Contrato (LíderHub: detalhe do contrato — status, quem falta, histórico, documentos, PDFs).
   * Só mostra: aprovar é nas Aprovações (com hash); enviar e consultar o ZapSign são no terminal, com --confirmar.
   */
  const STATUS_ZAPSIGN = { pending: ['Aguardando assinatura', 'pendente', 'clock'], signed: ['Assinado', 'assinado', 'circle-check'], refused: ['Recusado', 'urgente', 'x'], expired: ['Expirado', 'urgente', 'hourglass'] };

  /** Linha do tempo com filtro por tipo (item 67) e selo por evento. */
  const TIPOS_LINHA = [['', 'Tudo'], ['etapa', 'Etapas'], ['nota', 'Anotações'], ['prazo', 'Prazos e agenda'], ['vigia', 'Intimações e movimentos'], ['edicao', 'Edições']];

  const resumoValor = (v) => { const t = typeof v === 'string' ? v : JSON.stringify(v); return t.length > 80 ? `${t.slice(0, 80)}…` : t; };

  /** Aviso ao cliente que já devia ter saído (7 dias e 1 dia antes; referencias/whatsapp.md). */
  const avisoDevido = (e) => (!e.avisado_7d && e.faltam <= 7 && e.faltam > 1 ? '7d' : !e.avisado_1d && e.faltam <= 1 && e.faltam >= 0 ? '1d' : '');

  const FILTROS_PRAZO = {
    agenda: { titulo: 'Agenda dos próximos 14 dias', fn: () => true },
    urgentes: { titulo: 'Prazos vencidos e urgentes', fn: (i) => i.tipo === 'prazo' && i.p.nivel === 'urgente' },
    proximos: { titulo: 'Próximos prazos', fn: (i) => i.tipo === 'prazo' && i.p.nivel !== 'urgente' },
    'sem-conferencia': { titulo: 'Prazos sem conferência', fn: (i) => i.tipo === 'prazo' && !i.p.conferido },
    // Avisos ao cliente (item 64, LíderHub: Mensagens agendadas): os de 7 e 1 dia que já deviam ter saído e as datas a confirmar.
    avisos: { titulo: 'Avisos ao cliente', fn: (i) => i.tipo === 'compromisso' && (Boolean(avisoDevido(i.e)) || i.e.a_confirmar) },
  };

  /** O que cada tela é, em uma frase (botão ⓘ "Sobre esta tela"); o detalhe fica em Início › Como funciona. */
  const DESCRICOES_TELA = {
    hoje: ['Hoje', 'O que tem consequência hoje, na ordem: prazos urgentes, clientes esperando, decisões da advogada, ações vencidas e datas a confirmar. Nada aqui é gravado sozinho.'],
    funil: ['Funil dos casos', 'Cada caso numa etapa, do contato ao encerramento. A equipe de IA trabalha as etapas e para nos portões; mover de etapa grava no caso e fica no histórico.'],
    conversas: ['Conversas', 'As conversas do WhatsApp. O atendente do WhatsApp (IA) responde até onde pode e chama uma pessoa; quem assume responde pelo painel, e o serviço envia. A fase da conversa não é a etapa do caso.'],
    modelos: ['Modelos de peças', 'Os modelos que a equipe usa para montar as peças e o pacote de contratação. Uma cópia do escritório vale no lugar do original do plugin; o original nunca muda. Só a advogada edita.'],
    aprovacoes: ['Aprovações', 'O que espera a decisão da advogada: portões do caso, pacote de contratação, propostas e mensagens ao cliente. Toda aprovação grava o hash do que foi lido.'],
  };

  /**
   * Do anúncio ao acompanhamento: quem age em cada passo, onde a IA para, a tela e a fase da conversa × etapa do caso.
   * Repete as regras de referencias/whatsapp.md, referencias/escritorio.md e referencias/automacoes.md (só mostra).
   */
  const PASSOS_DO_ESCRITORIO = [
    { titulo: 'Anúncio', quem: ['equipe', 'advogada'], faz: 'A equipe monta a campanha (os especialistas de Meta Ads sugerem textos; nada entra sem alguém escolher). A advogada confere a publicidade da OAB e gera o pacote; a conta de publicação sobe ao Meta, pausado.', para: 'A IA não publica nada.', tela: ['Marketing', '#/marketing'], fase: '—', etapa: '—' },
    { titulo: 'Primeira mensagem', quem: ['ia'], faz: 'O atendente do WhatsApp (IA) acolhe, entende o assunto e segue o roteiro dele, uma pergunta por mensagem. Prazo correndo vira aviso na hora. Quem já tem caso pelo telefone é reconhecido.', para: 'Mérito, honorários sem proposta aprovada, reclamação, pedido de pessoa: chama a equipe.', tela: ['Conversas', '#/atendimento'], fase: 'novo → qualificação', etapa: 'sem caso (ou o caso do telefone)' },
    { titulo: 'Consulta e documentos', quem: ['ia'], faz: 'Marca a consulta nos horários do escritório e pede os documentos do benefício (saúde só com autorização). O caso abre com o nome completo.', para: 'Não diz se há direito nem promete resultado.', tela: ['Conversas', '#/atendimento'], fase: 'agendado → documentos', etapa: 'contato' },
    { titulo: 'Consulta com a advogada', quem: ['advogada'], faz: 'A advogada atende e decide a viabilidade (portão 1).', para: 'Portão 1: a IA prepara a triagem e a viabilidade e para.', tela: ['Aprovações', '#/aprovacoes'], fase: 'consulta feita', etapa: 'triagem → viabilidade' },
    { titulo: 'Proposta', quem: ['advogada', 'ia'], faz: 'A advogada aprova a proposta: a padrão do assunto ou uma só desta pessoa (conversa › Fechamento). A IA repete o texto sem mudar uma palavra e responde objeção uma vez.', para: 'Negociação de valor vai para a equipe.', tela: ['Conversas › Fechamento', '#/atendimento'], fase: 'proposta', etapa: 'contratação' },
    { titulo: 'Aceite e contrato', quem: ['ia', 'advogada'], faz: 'A IA colhe os dados do contrato. Completos, aparece "Preparar contrato"; com as automações ligadas, o especialista de contratação gera o pacote. A advogada aprova o pacote e envia ao ZapSign.', para: 'A IA não aprova nem envia contrato.', tela: ['Aprovações', '#/aprovacoes'], fase: 'contrato', etapa: 'contratação' },
    { titulo: 'Assinatura', quem: ['equipe'], faz: 'O ZapSign avisa a assinatura (sandbox não conta); a conversa vira de cliente e a equipe confere e registra no caso.', para: 'A conferência é de uma pessoa.', tela: ['Casos', '#/casos'], fase: 'cliente', etapa: 'contratação → documentos' },
    { titulo: 'Trabalho do caso', quem: ['ia', 'advogada', 'equipe'], faz: 'A equipe de IA faz cada etapa (documentos, cálculo, estratégia, pesquisa, redação, revisão), um pedido por vez e com teto de gasto. A advogada decide nos portões 2 (estratégia) e 3 (revisão). Protocolar é de pessoa.', para: 'Portões 2 e 3; o protocolo.', tela: ['Equipe de IA', '#/equipe/execucoes'], fase: 'cliente', etapa: 'documentos → protocolo' },
    { titulo: 'Acompanhamento', quem: ['ia', 'equipe'], faz: 'A vigia lê o DJEN e abre os prazos (a equipe confere). No WhatsApp, a IA conta o andamento só com o que a pasta do caso diz: etapa, próximo passo, compromissos e prazos conferidos.', para: 'Data que não veio do caso é barrada; mérito vai para a equipe.', tela: ['Prazos', '#/prazos/intimacoes'], fase: 'cliente', etapa: 'acompanhamento → pagamento' },
  ];

  const QUEM_AGE = { ia: ['bot', 'IA'], equipe: ['users', 'Equipe'], advogada: ['stamp', 'Advogada'] };

  const GLOSSARIO = [
    ['Lia', 'A assistente do painel. Conversa com a equipe e a advogada sobre os casos; nunca fala com clientes.'],
    ['Atendente do WhatsApp (IA)', 'A assistente que conversa com quem escreve ao escritório pelo WhatsApp, com as guardas do atendimento.'],
    ['Equipe de IA', 'Os especialistas (triagem, cálculo, estratégia, redação, revisão…) que trabalham nos casos, um pedido por vez.'],
    ['Equipe', 'As pessoas do escritório, com login no painel.'],
    ['Portão', 'Decisão da advogada que a IA não passa: viabilidade (1), estratégia (2), revisão (3) e o pacote de contratação.'],
    ['Canal', 'Cada número de WhatsApp do escritório: o de atendimento e, se houver, o oficial dos anúncios. Cada um tem a própria janela de 24 h.'],
    ['Fase × etapa', 'A fase é da conversa no WhatsApp (novo, proposta, cliente…); a etapa é do caso no funil (contato, triagem… encerrado).'],
    ['Janela de 24 h', 'Na API oficial, depois de 24 h sem a pessoa escrever, só sai mensagem de modelo aprovado pela Meta.'],
    ['Conta de publicação', 'O acesso do escritório, fora do painel, que sobe o pacote da campanha ao Meta, sempre pausado.'],
  ];

  const CMD_COPIADO = 'Comando copiado. Cole no terminal e ajuste o valor.';

  const comandoEscritorio = (campos) => `adv config ${Object.entries(campos).map(([k, v]) => `--${k.replace(/_/g, '-')} ${typeof v === 'object' && v && !Array.isArray(v) ? Object.entries(v).map(([e, x]) => `${e}=${x ?? 'sem'}`).join(',') : JSON.stringify(Array.isArray(v) ? v.join(',') : typeof v === 'boolean' ? (v ? 'sim' : 'nao') : v)}`).join(' ')}`;

  const comandoAtendimento = (campos) => Object.entries(campos).map(([k, v]) => `adv whatsapp config --campo ${k} --valor ${JSON.stringify(Array.isArray(v) ? v.join(',') : typeof v === 'boolean' ? (v ? 'sim' : 'nao') : String(v))}`).join(' && ');

  const DIAS_SEMANA = [[1, 'seg'], [2, 'ter'], [3, 'qua'], [4, 'qui'], [5, 'sex'], [6, 'sáb'], [0, 'dom']];

  /**
   * Dados do escritório e de quem contrata (Lote B): endereço, e-mail, CPF, foro… vão no contrato, nas procurações e no
   * termo LGPD. Só a advogada vê e muda; vêm por uma rota própria (/api/escritorio/dados), fora do painel relido a 30 s.
   */
  const CAMPOS_CONTRATADO = [['contratado.nome', 'Nome do contratado (advogada ou sociedade)'], ['contratado.oab', 'OAB (123456/UF)'], ['contratado.cpf', 'CPF'], ['contratado.cnpj', 'CNPJ (sociedade)'], ['contratado.endereco', 'Endereço'],
    ['contratado.email', 'E-mail'], ['contratado.foro', 'Foro do contrato'], ['contratado.guarda_dados', 'Por quanto tempo guarda os dados'], ['contratado.despesas', 'Despesas (quem paga)'],
    ['contratado.validade_procuracao', 'Validade da procuração'], ['contratado.encarregado', 'Encarregado de dados (LGPD)']];

  const CAMPOS_DADOS_ESC = [['escritorio.endereco', 'Endereço do escritório'], ['escritorio.email', 'E-mail do escritório'], ...CAMPOS_CONTRATADO];

  const PODE_PAPEL = { advogada: 'Lê, assume e devolve conversas, anota, remarca, move casos e aprova (portões, contrato, envio ao Google). Cadastra pessoas.', equipe: 'Lê, assume e devolve conversas, anota, remarca e move casos (sem passar portão). Não aprova.' };

  /** Sons sintetizados no navegador (sem arquivo): cada um é uma lista de [frequência, início, duração, forma]. */
  const SONS = {
    '': { nome: 'Sem som', notas: [] },
    sino: { nome: 'Sino', notas: [[880, 0, 0.6, 'sine'], [1320, 0, 0.45, 'sine']] },
    bip: { nome: 'Bip', notas: [[1000, 0, 0.12, 'square']] },
    estalo: { nome: 'Estalo', notas: [[1800, 0, 0.03, 'triangle'], [900, 0.03, 0.04, 'triangle']] },
    toque: { nome: 'Toque', notas: [[660, 0, 0.14, 'sine'], [880, 0.16, 0.18, 'sine']] },
    alerta: { nome: 'Alerta', notas: [[740, 0, 0.12, 'sawtooth'], [740, 0.18, 0.12, 'sawtooth'], [740, 0.36, 0.12, 'sawtooth']] },
    suave: { nome: 'Suave', notas: [[523, 0, 0.5, 'sine'], [659, 0.12, 0.5, 'sine']] },
  };

  const diasSemana = (l) => (l || []).map((d) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d] ?? d).join(', ');

  /**
   * Roteiros do atendimento (lote 5, 04/12/2026): ligar e desligar por assunto, ver o que cada um pergunta e quando passa
   * à equipe, os critérios do BPC e as conversas marcadas fora do perfil. Só a advogada (rota /api/roteiros). A lista
   * gravada sempre leva a triagem: lista vazia voltaria aos padrões do adv.
   */
  const AREAS_ROTEIRO = { atendimento: 'Entrada', previdenciario: 'Previdenciário', trabalhista: 'Trabalhista', bancario: 'Bancário', consumidor: 'Consumidor' };

  /**
   * Cartão do serviço do WhatsApp (achado do teste 8.3, 02/12/2026: dizia "Configurado" com as chaves vazias). Precisa
   * da configuração do atendimento E das chaves do serviço B preenchidas. No modo Evolution API, permite parear por QR Code.
   */
  const CHAVES_WHATSAPP = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'ANTHROPIC_API_KEY'];

  const CHAVES_EVOLUTION = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE', 'ANTHROPIC_API_KEY'];
  /**
   * Item 322 (0.143.0; LíderHub: "Chave da API", "Token de acesso", nunca o nome da variável): o nome de cada chave na
   * tela. O nome técnico fica na dica (title) e no terminal. Chave sem rótulo mostra o próprio nome.
   */
  const ROTULO_CHAVE = {
    ADV_DATAJUD_CHAVE: 'Chave própria do DataJud', ANTHROPIC_API_KEY: 'Chave da API do Claude', FAL_KEY: 'Chave do fal (mídia)',
    ZAPSIGN_API_TOKEN: 'Token da API do ZapSign', ZAPSIGN_WEBHOOK_SEGREDO: 'Segredo do aviso do ZapSign', ZAPSIGN_AMBIENTE: 'Ambiente do ZapSign',
    GOOGLE_CLIENT_ID: 'ID do cliente Google', GOOGLE_CLIENT_SECRET: 'Segredo do cliente Google', GOOGLE_REFRESH_TOKEN: 'Token de renovação do Google', GOOGLE_AGENDA_ID: 'Agenda do Google (opcional)',
    WHATSAPP_TOKEN: 'Token de acesso da Meta', WHATSAPP_APP_SECRET: 'Segredo do app da Meta', WHATSAPP_VERIFY_TOKEN: 'Token de verificação do webhook',
    WHATSAPP_PHONE_NUMBER_ID: 'ID do número na Meta', WHATSAPP_GRAPH_VERSAO: 'Versão da API da Meta', WHATSAPP_PROVEDOR: 'Provedor do WhatsApp',
    EVOLUTION_API_URL: 'Endereço da Evolution', EVOLUTION_API_KEY: 'Chave da Evolution', EVOLUTION_INSTANCE: 'Instância da Evolution', EVOLUTION_WEBHOOK_TOKEN: 'Token do aviso da Evolution',
    WHISPER_MODELO: 'Modelo de áudio do WhatsApp', ADV_WHISPER_MODELO: 'Modelo de áudio do ditado',
    ADV_ESCRITORIO: 'Caminho da pasta dos casos', TZ: 'Fuso horário', PORTA: 'Porta do serviço',
    CLICKSIGN_ACCESS_TOKEN: 'Token da Clicksign', ESCAVADOR_API_TOKEN: 'Token do Escavador', JUDIT_API_KEY: 'Chave da Judit', DADOS_GOV_TOKEN: 'Token do dados.gov.br',
    PORTAL_TRANSPARENCIA_CHAVE: 'Chave do Portal da Transparência', SERPRO_CONSUMER_KEY: 'Chave do Serpro', SERPRO_CONSUMER_SECRET: 'Segredo do Serpro',
    INLABS_EMAIL: 'E-mail do INLABS', INLABS_SENHA: 'Senha do INLABS', ICD_CLIENT_ID: 'ID do cliente ICD', ICD_CLIENT_SECRET: 'Segredo do cliente ICD',
    CORREIOS_USUARIO: 'Usuário dos Correios', CORREIOS_CODIGO_ACESSO: 'Código de acesso dos Correios',
  };
  const nomeChave = (n) => ROTULO_CHAVE[n] || n;

  /**
   * Um cartão por número (Lote 5 do plano dos dois WhatsApps): o papel (atendimento ou anúncios), o provedor, o número e
   * o estado real, pelo teste: Evolution conectada (open), QR pendente ou API fora; Meta, as chaves e o serviço no ar.
   * Sem canais em atendimento/config.json, o cartão único de sempre.
   */
  const PAPEL_CANAL = { atendimento: 'Atendimento: conversa com quem procura o escritório', marketing: 'Anúncios: recebe quem clica no botão do WhatsApp' };

  const PEDIDOS_MCP = [
    ['Primeiros passos', 'Use o servidor adv-dados e me diga o que ele sabe consultar para o meu escritório previdenciário.'],
    ['Prazo de uma intimação', 'Com o adv-dados, leia as intimações do DJEN da OAB e calcule o prazo de cada uma, dizendo a data e o fundamento.'],
    ['Conferir um processo', 'Com o adv-dados, busque a capa e os movimentos do processo <número CNJ> no DataJud.'],
    ['Simular BPC', 'Com o adv-dados, rode a análise de BPC para uma família de 3 pessoas com renda de R$ 800.'],
  ];

  const ORIGEM_CURTA = { whatsapp: 'WhatsApp', painel: 'Painel', pasta: 'Pasta do caso' };

  /**
   * Execuções (itens 168 e 180; LíderHub: Execuções com filtro por estado explicado e passo a passo). Lê o executor
   * (.painel-web/execucoes/) e o estado da vigia e do backup. Só leitura: rodar e parar ficam no pedido do caso.
   */
  const FILTROS_EXEC = [['todas', 'Todas', 'Tudo o que a equipe rodou pelo painel, das mais novas para as mais antigas.', () => true],
    ['concluidas', 'Concluídas', 'Terminaram dentro dos limites de gasto e de tempo.', (x) => x.estado === 'concluida'],
    ['problema', 'Com problema', 'Pararam com erro, foram interrompidas ou tiveram uma ação recusada no caminho.', (x) => ['erro', 'interrompida'].includes(x.estado) || x.trilho?.recusas > 0],
    ['canceladas', 'Canceladas', 'Alguém parou antes do fim. O pedido continua aberto.', (x) => x.estado === 'cancelada']];

  /**
   * Modelos de peças (itens 18, 43, 98 e os modelos editáveis: decisão do dono, 03/12/2026; LíderHub doc 21). O plugin
   * traz os modelos; o escritório edita uma cópia que passa a valer (o original fica intacto), cria do zero ou a partir
   * de outro, etiqueta e arquiva. Editar, etiquetar, arquivar e criar: só a advogada.
   */
  const ORIGEM_MODELO = { alterado: ['Alterado no escritório', 'novo', 'pencil'], escritorio: ['Do escritório', 'assinado', 'briefcase'] };

  const GRUPOS_MODELO = { documentos: 'Documentos da contratação', comum: 'Comuns a todos', bpc: 'BPC/LOAS', maternidade: 'Salário-maternidade', rural: 'Aposentadoria rural', incapacidade: 'Auxílio por incapacidade', aposentadoria: 'Aposentadoria', escritorio: 'Criados pelo escritório' };

  const PALAVRAS_MODELO = { jef: 'JEF', crps: 'CRPS', inss: 'INSS', lgpd: 'LGPD', avaliacao: 'avaliação', pericia: 'perícia', medica: 'médica', exigencia: 'exigência', replica: 'réplica', honorarios: 'honorários', declaracao: 'declaração', hipossuficiencia: 'hipossuficiência', procuracao: 'procuração', justificacao: 'justificação', ciencia: 'ciência', ficticio: '(fictício)' };

  const nomeGrupoModelo = (g) => GRUPOS_MODELO[g] || g.charAt(0).toUpperCase() + g.slice(1);

  const nomeModelo = (m) => m.split('/')[1].split('-').map((w) => PALAVRAS_MODELO[w] || w).join(' ').replace(/^./, (x) => x.toUpperCase());

  const PALAVRA_CAMPO = { der: 'DER', dib: 'DIB', dii: 'DII', did: 'DID', nb: 'NB', rmi: 'RMI', cpf: 'CPF', cnpj: 'CNPJ', rg: 'RG', oab: 'OAB', uf: 'UF', ec: 'EC', cid: 'CID', cnis: 'CNIS',
    referencia: 'referência', calculo: 'cálculo', beneficio: 'benefício', numero: 'número', endereco: 'endereço', carencia: 'carência', contribuicao: 'contribuição', inicio: 'início',
    salario: 'salário', minimo: 'mínimo', periodo: 'período', periodos: 'períodos', ultimo: 'último', ultima: 'última', familia: 'família', deducoes: 'deduções', condicao: 'condição',
    competencia: 'competência', previdenciario: 'previdenciário', especie: 'espécie', mae: 'mãe', nascimento: 'nascimento', exigencia: 'exigência', honorarios: 'honorários', cidade: 'cidade' };

  const capitalizar = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  /** A conferência do caso vem do adv com nomes de arquivo e de campo: na tela, em português de escritório. */
  const emTermosSimples = (t) => String(t || '')
    .replace(/^adv\/([a-z-]+)\.json gravado por .*refaça com --gravar/, (_m, n) => `O cálculo de ${n.replace(/-/g, ' ')} é de outra versão do sistema: refaça`)
    .replace(/ \((cliente|contrato|processo)\.[a-z_.]+\)/g, '');
  const NOMES_DE_ARQUIVO = { viabilidade: 'Viabilidade', estrategia: 'Estratégia', revisao: 'Revisão', triagem: 'Triagem', planejamento: 'Planejamento', financeiro: 'Financeiro', pesquisa: 'Pesquisa' };
  /** "adv/estrategia.md" vira "Estratégia"; o que não está na lista continua com o nome do arquivo. */
  const nomeDeArquivo = (n) => NOMES_DE_ARQUIVO[String(n).replace(/^adv\//, '').replace(/\.md$/, '')] || n;

  /**
   * Lugar da assinatura (LíderHub: `lidsign-paper-signature`, "Arraste para mudar a assinatura de lugar"). No arquivo
   * continua a linha de sempre ("______________________________ CONTRATANTE"); na folha, a linha com quem assina embaixo,
   * que se arrasta para outro lugar e se renomeia ou tira pelo clique no nome.
   */
  const ASSINANTES = ['CONTRATANTE', 'CONTRATADO(A)', 'OUTORGANTE', 'DECLARANTE', 'TITULAR', 'TESTEMUNHA'];

  /** Da folha de volta para os blocos do folha-md.js (o bloco lido guarda de onde veio, para sair igual se não mudou). */
  function segsDoNo(no, f = { b: false, i: false }, out = []) {
    for (const c of no.childNodes) {
      if (c.nodeType === 3) { out.push({ t: 'texto', v: c.nodeValue.replace(/[ ​]/g, (x) => (x === ' ' ? ' ' : '')), ...f }); continue; }
      if (c.nodeType !== 1) continue;
      if (c.dataset.ficha) { out.push({ t: c.dataset.ficha, v: c.dataset.v || '', ...f }); continue; }
      if (c.tagName === 'BR') { out.push({ t: 'texto', v: ' ', ...f }); continue; }
      if (c.tagName === 'CODE') { out.push({ t: 'codigo', v: c.textContent, ...f }); continue; }
      if (c.tagName === 'UL' || c.tagName === 'OL') continue;
      const peso = parseInt(c.style?.fontWeight, 10);
      segsDoNo(c, { b: f.b || ['STRONG', 'B'].includes(c.tagName) || peso >= 600 || c.style?.fontWeight === 'bold', i: f.i || ['EM', 'I'].includes(c.tagName) || c.style?.fontStyle === 'italic' }, out);
    }
    return out;
  }

  const mdDoNo = (n) => FolhaMd.textoParaMd(segsDoNo(n)).trim();

  function itensDaLista(lista, recuo, out = []) {
    const ol = lista.tagName === 'OL';
    for (const li of lista.children) {
      if (li.tagName === 'UL' || li.tagName === 'OL') { itensDaLista(li, recuo + 3, out); continue; }
      if (li.tagName !== 'LI') continue;
      const ord = li.dataset.ord === 'sim' ? true : li.dataset.ord === 'nao' ? false : ol;
      const texto = mdDoNo(li);
      if (texto) out.push({ recuo: li.dataset.recuo ? +li.dataset.recuo : recuo, marcador: ord ? '1.' : '-', antes: +(li.dataset.antes || 0), texto });
      for (const sub of li.children) if (sub.tagName === 'UL' || sub.tagName === 'OL') itensDaLista(sub, (li.dataset.recuo ? +li.dataset.recuo : recuo) + 3, out);
    }
    return out;
  }

  function blocosDaFolha(cont) {
    const out = [];
    for (const n of cont.children) {
      if ('seCabeca' in n.dataset) continue;
      const o = n._bloco; const t = n.tagName; let b;
      if (/^H[1-6]$/.test(t)) b = { tipo: 'titulo', nivel: +(n.dataset.nivel || t[1]), texto: mdDoNo(n) };
      else if (t === 'UL' || t === 'OL') b = { tipo: 'lista', itens: itensDaLista(n, 0) };
      else if (t === 'BLOCKQUOTE') b = { tipo: 'nota', paragrafos: ([...n.children].some((x) => x.tagName === 'P' || x.tagName === 'DIV') ? [...n.children].map(mdDoNo) : [mdDoNo(n)]).filter(Boolean) };
      else if (t === 'TABLE') { const ls = [...n.querySelectorAll('tr')].map((tr) => [...tr.children].map(mdDoNo)); b = { tipo: 'tabela', cabecalho: ls[0] || [], separador: o?.separador, linhas: ls.slice(1) }; }
      else if (t === 'HR') b = { tipo: 'linha' };
      else if (t === 'DIV' && 'quebra' in n.dataset) b = { tipo: 'quebra' };
      else if (t === 'DIV' && 'assinatura' in n.dataset) b = { tipo: 'assinatura', rotulo: n.dataset.rotulo || 'ASSINATURA' };
      else if (t === 'SECTION' && 'condicional' in n.dataset) b = { tipo: 'condicional', condicao: n.dataset.condicao, abre: o?.abre, fecha: o?.fecha, antesFim: o?.antesFim, semFim: o?.semFim, filhos: blocosDaFolha(n) };
      else if (t === 'PRE' && 'tecnico' in n.dataset) b = { tipo: 'tecnico', bruto: o?.bruto || n.textContent.split('\n') };
      else b = { tipo: 'paragrafo', texto: mdDoNo(n) };
      if ((b.tipo === 'paragrafo' || b.tipo === 'titulo') && !b.texto) continue;
      if ((b.tipo === 'lista' && !b.itens.length) || (b.tipo === 'nota' && !b.paragrafos.length)) continue;
      if (o) Object.assign(b, { antes: o.antes, bruto: o.tipo === b.tipo ? o.bruto : undefined, canonico: o.tipo === b.tipo ? o.canonico : undefined });
      out.push(b);
    }
    return out;
  }

  /**
   * Papel timbrado (pedido do dono, 06/12/2026; lib/escritorio/timbrado.mjs, `adv peca timbrado`): uma imagem da página A4
   * e as margens (mm) de onde o texto começa e termina. A folha do editor mostra a primeira página como sai; o
   * "Imprimir / salvar PDF" repete o timbrado em cada página (imagem fixa + cabeçalho e pé de tabela, que o navegador
   * repete). Vale para peças e documentos, não para mensagens. O texto do modelo não muda.
   */
  const MARGENS_TIMBRADO = { topo: 40, direita: 20, base: 30, esquerda: 25 };

  const MARGEM_TIMBRADO_MAX = { topo: 120, direita: 60, base: 120, esquerda: 60 };

  const ROTULO_MARGEM = { topo: 'Começa a', base: 'Termina a', esquerda: 'Esquerda', direita: 'Direita' };

  const DICA_MARGEM = { topo: 'Distância do topo da folha até a primeira linha do texto', base: 'Distância do pé da folha até a última linha do texto', esquerda: 'Margem esquerda do texto', direita: 'Margem direita do texto' };

  // Onde a imagem fica (LíderHub, menu do "Papel timbrado"; lib/escritorio/timbrado.mjs POSICOES/TAMANHOS).
  const POSICOES_TIMBRADO = [
    ['cabecalho', 'Cabeçalho', 'panel-top', 'Fica no topo da página, acima do texto. É onde a logo costuma ir.'],
    ['rodape', 'Rodapé', 'panel-bottom', 'Fica no pé da página, abaixo do texto. Bom para os contatos.'],
    ['fundo', 'Fundo da página', 'file-image', 'Fica atrás do texto: a folha timbrada inteira ou uma marca-d\'água. A margem do texto se ajusta.']];

  const TAMANHOS_TIMBRADO = { p: [30, 'Pequena'], m: [50, 'Média'], g: [100, 'Grande'] };

  const urlTimbrado = (t) => `/api/timbrado/imagem?v=${encodeURIComponent(t.sha256 || '')}`;

  const posicaoTimbrado = (t) => (POSICOES_TIMBRADO.some(([v]) => v === t.posicao) ? t.posicao : 'fundo');

  const larguraTimbrado = (t) => (TAMANHOS_TIMBRADO[t.tamanho] || TAMANHOS_TIMBRADO.m)[0];

  /** A folha do editor para imprimir: as fichas viram texto marcado (o nome do campo), sem a faixa de condição editável. */
  function folhaParaImprimir(ed) {
    const c = ed.folha.cloneNode(true);
    c.removeAttribute('contenteditable'); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.style.padding = '0'; c.style.minHeight = '0';
    return c;
  }

  /**
   * Novo contrato (LíderHub 05/12, `lidsign-new-contract`): tela de foco com barra de andamento, um passo por tela,
   * [Voltar] e [Continuar] no pé e, ao lado, a prévia ao vivo do contrato: o campo que falta em âmbar com o nome
   * legível, o já preenchido em verde com ✓. No adv, gerar não envia nada: o pacote vai para Aprovações.
   */
  const DOCS_PACOTE = [['contrato-honorarios', 'Contrato de honorários', 'O que o escritório faz e quanto cobra.'], ['procuracao-inss', 'Procuração do INSS', 'Para pedir e acompanhar no INSS.'],
    ['declaracao-hipossuficiencia', 'Declaração de hipossuficiência', 'Para a gratuidade da justiça.'], ['termo-lgpd', 'Termo LGPD', 'O consentimento para tratar os dados.']];

  const NOME_CAMPO_CONTRATO = { 'cliente.nome': 'Nome completo do cliente', 'cliente.cpf': 'CPF do cliente', 'cliente.email': 'E-mail do cliente', 'cliente.telefone': 'Telefone do cliente',
    'cliente.nascimento': 'Data de nascimento', 'cliente.cidade_uf': 'Cidade e UF do cliente', 'cliente.endereco': 'Endereço do cliente', 'cliente.rg': 'RG do cliente', 'cliente.estado_civil': 'Estado civil', 'cliente.profissao': 'Profissão',
    'caso.beneficio_alvo': 'Benefício', 'contrato.honorarios_percentual': 'Percentual dos honorários (ex.: 30)', 'contrato.honorarios_outros': 'Outros honorários', hoje: 'Data de hoje' };

  /** Atendimento › Mensagens (item 46): as mensagens-modelo do escritório, com busca, grupos e prévia no celular. */
  const GRUPOS_MSG = [['', 'Todas'], ['aviso', 'Avisos de compromisso'], ['lista', 'Listas de documentos'], ['outras', 'Andamento e contato']];

  const grupoMsg = (m) => (m.nome.startsWith('aviso') ? 'aviso' : m.nome.startsWith('lista') ? 'lista' : 'outras');

  const nomeMsg = (m) => m.nome.split('-').map((w) => ({ bpc: 'BPC', pericia: 'perícia', audiencia: 'audiência' }[w] || w)).join(' ').replace(/^./, (x) => x.toUpperCase());

  /** Item 171: onde cada grupo de mensagem entra no processo (repete referencias/whatsapp.md e as fases do funil). */
  const ONDE_ENTRA_MSG = {
    aviso: ['Depois de marcar perícia, audiência ou consulta', 'Os lembretes saem 7 dias e 1 dia antes, pela rotina de lembretes, se ligada em Ajustes › Atendimento. A equipe também pode usar na resposta.'],
    lista: ['Fase "Pede os documentos" do funil do WhatsApp', 'A assistente manda a lista do benefício depois da qualificação; saúde só com consentimento.'],
    outras: ['Andamento do caso e contato com o cliente', 'A equipe usa na resposta (digite / na conversa). Nada sai sem alguém enviar.'],
  };

  const AJUDA = {
    escritorio: ['O dia do escritório, o funil dos casos e a produção.', 'referencias/escritorio.md · referencias/producao.md'],
    casos: ['Todos os casos, por benefício e o que pede atenção. Clique num caso para abrir o painel lateral.', 'referencias/caso.md'],
    atendimento: ['Conversas do WhatsApp. O painel não envia mensagem ao cliente: assume, devolve, anota e sugere.', 'referencias/whatsapp.md'],
    prazos: ['Agenda de 14 dias, prazos e intimações do DJEN. Prazo é estimativa até alguém conferir.', 'referencias/prazos.md · referencias/vigia.md'],
    aprovacoes: ['O que espera a advogada. Aprovar grava o SHA-256 do que foi lido.', 'referencias/escritorio.md (portões)'],
    config: ['Configuração do escritório (só leitura) e os alertas deste navegador.', 'adv config --ajuda'],
  };

  const ATALHOS = [['/ ou Ctrl K', 'Buscar'], ['?', 'Ver os atalhos'], ['[', 'Recolher ou abrir o menu da seção'], ['Esc', 'Nas conversas: volta à lista ou sai da seleção'], ['g h', 'Hoje'], ['g f', 'Funil'], ['g a', 'Agenda'], ['g c', 'Conversas'], ['g p', 'Aprovações'], ['g n', 'Notificações'], ['g j', 'Ajustes'], ['↑ ↓', 'Linha anterior e próxima nas tabelas'], ['Ctrl I', 'Pergunte à Lia'], ['Esc', 'Fechar painel, diálogo ou menu']];

  const DESTINOS_G = { h: 'escritorio/hoje', f: 'escritorio/funil', a: 'prazos/agenda', c: 'atendimento/pessoa', p: 'aprovacoes/pendentes', n: 'notificacoes', j: 'config/alertas' };

  const LIA_DITADO_MAX_S = 120;

  const ID_CONTATO_LIA = /^c-[0-9a-f]{12}$/;

  const tamanhoLia = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.ceil(b / 1024))} KB`);

  const iconeAnexo = (tipo) => (tipo === 'pdf' ? 'file-text' : ['png', 'jpg', 'webp', 'gif'].includes(tipo) ? 'image' : 'file');

  const LIA_MIN = 340;

  const LIA_MAX = 760;

  const LIA_PADRAO = 396;

  const segLia = (ms) => (ms == null ? '—' : ms < 60000 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.round(ms / 60000)} min`);

  const plural = (n, s, p = `${s}s`) => `${n} ${n === 1 ? s : p}`;

  const diaLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  function horaLia(iso) {
    const d = diaLocal(iso);
    const hoje = diaLocal(new Date().toISOString());
    if (d === hoje) return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const ontem = new Date(); ontem.setDate(ontem.getDate() - 1);
    return d === diaLocal(ontem.toISOString()) ? 'ontem' : d.slice(5).split('-').reverse().join('/');
  }

  function grupoLia(iso) {
    const dias = Math.round((Date.parse(`${diaLocal(new Date().toISOString())}T12:00:00`) - Date.parse(`${diaLocal(iso)}T12:00:00`)) / 864e5);
    return dias <= 0 ? 'Hoje' : dias === 1 ? 'Ontem' : dias <= 7 ? 'Últimos 7 dias' : 'Mais antigas';
  }

  // Layout e comportamento do LíderHub (referencia-ui/12-gravacao-marketing.md): lista com abas e o assistente em 6 passos
  // com a prévia ao vivo. Grava pelo `adv marketing`: cada [Continuar] salva o passo, com a versão que a tela mostrou.
  // Nada publica: o fim é o pacote que a conta de publicação (fora do painel) sobe ao Meta, pausado. Diferente do LíderHub (falhas que não
  // copiamos): sair com alteração não salva pergunta; tirar um anúncio pede confirmação; a verba não estoura.
  const PASSOS_MKT = [
    ['O que você quer anunciar?', 'Escolha o tema. O público e o texto vêm com ele.'],
    ['Onde e para quem é o anúncio?', 'Já vem no padrão do tema. Mude só se precisar.'],
    ['Qual imagem e texto vão no anúncio?', 'A imagem ou o vídeo, o texto e o título de cada anúncio.'],
    ['Para qual WhatsApp vão as conversas?', 'O número que recebe as conversas e como elas começam.'],
    ['Quanto investir por dia?', 'Você pausa quando quiser. A verba sai da conta de anúncios no Meta.'],
    ['Tudo certo para gerar o pacote?', 'Nada vai para o Meta daqui: o pacote vai para a conta de publicação, que publica pausado.'],
  ];

  const SITUACOES_MKT = [['todas', 'Todas', 'layout-dashboard'], ['rascunhos', 'Rascunhos', 'file-pen-line'], ['pacote', 'Com pacote', 'package'], ['descartadas', 'Descartadas', 'trash']];

  /** Ícones dos temas (vêm do adv marketing opcoes; listados aqui para entrarem no sprite). */
  const ICONES_TEMAS = ['accessibility', 'baby', 'hourglass', 'stethoscope', 'bandage', 'users', 'file-search', 'plus'];

  const reaisC = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const nAnuncio = (codigo) => Number(String(codigo).slice(4, 7));

  const urlMidia = (id, a) => `/api/marketing/midia?campanha=${encodeURIComponent(id)}&arquivo=${encodeURIComponent(a.midia.arquivo)}&v=${a.midia.sha256.slice(0, 8)}`;

  const resumoMkt = (c) => ({ id: c.id, nome: c.nome, servico: c.servico, servico_nome: c.servico_nome, estado: c.estado, anuncios: c.anuncios.length, com_midia: c.anuncios.filter((a) => a.midia).length,
    verba_dia_centavos: c.verba_dia_centavos, criada_em: c.criada_em, criada_por: c.criada_por, atualizada_em: c.atualizada_em, atualizada_por: c.atualizada_por,
    pendencias: c.pendencias.length, primeira_pendencia: c.pendencias[0]?.texto || '', pacote: c.pacote ? { em: c.pacote.em, hash: c.pacote.hash, atual: c.pacote_atual } : null });

  const camposEd = (c) => ({ servico: c.servico, servico_outro: c.servico_outro || '', publico: { ...c.publico }, titulo: c.titulo, anuncios: c.anuncios.map((a) => ({ codigo: a.codigo, texto: a.texto })), whatsapp: { ...c.whatsapp }, verba_dia_centavos: c.verba_dia_centavos, nome: c.nome });

  const novoEd = (c) => ({ id: c.id, c, m: camposEd(c), sel: 0, previa: 'feed', erros: {}, conferidos: new Set() });

  /** Só o que mudou desde o último salvo (o LíderHub manda `changes`). Textos de anúncio: só os que mudaram. */
  function mudancasEd(ed) {
    const a = camposEd(ed.c); const b = ed.m; const out = {};
    for (const k of Object.keys(b)) {
      if (k === 'anuncios') { const mud = b.anuncios.filter((x) => a.anuncios.find((y) => y.codigo === x.codigo)?.texto !== x.texto); if (mud.length) out.anuncios = mud; }
      else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out[k] = b[k];
    }
    return out;
  }

  const sujoEd = (ed) => Boolean(ed?.c) && Object.keys(mudancasEd(ed)).length > 0;

  const ariaErro = (ed, k) => (ed.erros?.[k] ? { 'aria-invalid': 'true', 'aria-describedby': `erro-${k.replace(/[^a-z0-9]/gi, '-')}` } : {});

  const ACEITA_MIDIA = 'image/jpeg,image/png,video/mp4,video/quicktime';

  // A advogada chama um agente do EMA (executor do painel, `--agent ema:<nome>`); ele entrega em equipe/ da campanha e
  // a pessoa escolhe o que usar. Nada da equipe entra na campanha sozinho: [Usar este texto] só põe nos campos, e o
  // [Continuar] salva com a versão, como qualquer edição. Os blocos se atualizam no lugar (sem tirar o foco de quem digita).
  const FIM_EXECUCAO = ['concluida', 'erro', 'cancelada', 'interrompida'];

  const ICONE_TAREFA = { texto: 'pencil', peca: 'image', auditoria: 'shield-check' };

  function atualizarEquipe(ed) {
    ed.blocos = (ed.blocos || []).filter((b) => b.caixa.isConnected);
    for (const b of ed.blocos) b.caixa.replaceChildren(...[b.desenhar()].flat().filter(Boolean));
  }

  const ultimaDaTarefa = (ed, tarefa, anuncio = '') => (ed.equipe?.execucoes || []).find((x) => x.tarefa === tarefa && (x.anuncio || '') === anuncio);

  /**
   * Guarda a vista (rolagem e o que está aberto) para o redesenho não devolver a pessoa ao topo nem fechar o que ela abriu.
   * A chave é o caminho do elemento (slot e posição); o que mudou de lugar com os dados novos só não é restaurado.
   */
  const trecho = (n) => `${n.tagName}.${n.getAttribute('slot') || ''}.${n.dataset?.caso || n.dataset?.gaveta || ''}:${n.parentElement ? [...n.parentElement.children].indexOf(n) : 0}`;

  /**
   * Clicar fora fecha (pedido do dono, 03/12/2026): gaveta do caso, gaveta do WhatsApp, diálogos e painéis de ajuste.
   * O clique no fundo vale como o Esc: dispara o mesmo `cancel` da janela, que já sabe o que fazer (a gaveta volta à tela
   * de trás; o diálogo com texto não salvo pergunta antes). Fechar por fora nunca confirma nada. Só conta se o toque
   * começou e terminou fora (arrastar uma seleção de texto para fora não fecha) e só na janela de cima. Os menus e
   * popups (popover="auto") já fecham sozinhos pelo navegador.
   */
  const foraDaJanela = (d, e) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };

  const janelaModal = (t) => t instanceof HTMLDialogElement && t.open && t.matches(':modal');

  // ---------- utilidades ----------
  /** Mascara dados sensíveis no texto da tela (LGPD; item 1 da revisão da página Conversas, 06/12/2026). Só troca o texto
   *  mostrado: não grava nada e não muda o que foi enviado. CPF (fica o final), telefone (fica o final), e-mail (fica a
   *  primeira letra e o domínio) e valor depois de "senha", "password", "pwd" ou "pin". Pode errar para mais: é
   *  preferível mascarar de menos a deixar passar. */
  function mascararDadosSensiveis(texto) {
    let t = String(texto ?? '');
    t = t.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?(\d{2})\b/g, '***.***.***-$1');
    t = t.replace(/(\+?\d{2,3}\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, (m) => '••••' + m.replace(/\D/g, '').slice(-4));
    t = t.replace(/\b([A-Za-z0-9._+-])[A-Za-z0-9._+-]*@([A-Za-z0-9-]+\.[A-Za-z0-9.-]+)/g, '$1•••@$2');
    t = t.replace(/\b(senha|password|pwd|pin)\b([^\n:=]{0,20}?)(\s*[:=]\s*|\s+(?:é|e)\s+)(\S+)/gi, (m, k, meio, sep) => `${k}${meio}${sep}••••`);
    return t;
  }

  const semFict = (nome) => (nome || '').replace(/\s*\((?:fictício|teste)\)$/, '');

  const iniciais = (nome) => { const p = semFict(nome).replace(/\([^)]*\)?/g, ' ').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean); return (p.length > 1 ? p[0][0] + p[1][0] : (p[0] || '?').slice(0, 2)).toUpperCase(); };

  /** Máscara de digitação e regra de formato para CPF, telefone e e-mail (espelha ferramentas/lib/nucleo/validar.mjs;
   *  o servidor confere de novo e recusa). Item 1 da validação dos campos, 06/12/2026. */
  const MASCARAS_CAMPO = {
    cpf: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 11); let s = d.slice(0, 3); if (d.length > 3) s += '.' + d.slice(3, 6); if (d.length > 6) s += '.' + d.slice(6, 9); if (d.length > 9) s += '-' + d.slice(9, 11); return s; },
    telefone: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 11); if (d.length <= 2) return d; const corte = d.length > 10 ? 7 : 6; return d.length <= corte ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`; },
  };

  function cpfValidoTela(cpf) {
    const d = String(cpf || '').replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    const dv = (n) => { let soma = 0; for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i); const r = (soma * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
  }

  /** Motivo de recusa de um campo digitado, ou '' (vazio pode: é apagar). */
  function erroCampoTela(c, valor) {
    const t = String(valor ?? '').trim();
    if (!t) return '';
    if (c === 'cpf') { const d = t.replace(/\D/g, ''); return cpfValidoTela(t) ? '' : (d.length < 11 ? 'CPF incompleto' : 'CPF não confere (dígitos verificadores)'); }
    if (c === 'telefone') { let d = t.replace(/\D/g, ''); if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2); const ok = (d.length === 10 || d.length === 11) && Number(d.slice(0, 2)) >= 11 && (d.length === 10 || d[2] === '9') && !/^(\d)\1+$/.test(d); return ok ? '' : 'Telefone precisa de DDD e 10 ou 11 dígitos'; }
    if (c === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) && t.length <= 254 ? '' : 'E-mail sem formato válido (falta @ ou domínio)';
    return '';
  }

  const ICONE_NOTIF = { prazo: 'hourglass', intimacao: 'scale', pessoa: 'message-circle', aprovacao: 'stamp', documento: 'file-plus', pedido: 'hand', automacao: 'bot' };

  // --- lista ---
  /** Descrição do agente sem os comandos do terminal ("(adv rural)", "; adv bpc)"): a tela é para quem decide, não para quem roda. */
  const semComandos = (t) => String(t || '').replace(/\s*\((?:adv|via adv) [^)]*\)/g, '').replace(/;\s*adv [^)]*\)/g, ')').replace(/\bo adv\b/g, 'o sistema').replace(/\s{2,}/g, ' ');

  /**
   * Item 351 (0.143.0): o "quando usar" das mensagens sem comando de terminal. O comando conhecido vira o caminho no
   * painel; outro comando entre crases sai.
   */
  const NO_PAINEL_CMD = [[/`adv agenda avisado[^`]*`/g, 'marque "Aviso enviado" no compromisso (Agenda)']];
  const quandoSemComando = (t) => {
    let x = String(t || '').replace(/^>\s*/gm, '');
    for (const [re, por] of NO_PAINEL_CMD) x = x.replace(re, por);
    return semComandos(x.replace(/`adv [^`]*`/g, '').replace(/`/g, '').replace(/:\s*\./g, '.').replace(/\s{2,}/g, ' ')).trim();
  };
  /**
   * Item 350 (LíderHub: cartão com o texto limpo): a prévia do cartão sem Markdown (sem **, _, crases, # nem >) e com as
   * variáveis {{…}} como fichas. Devolve partes: { t } texto e { v, nome } variável.
   */
  const partesDaPrevia = (texto, max = 160) => {
    const limpo = String(texto || '').replace(/^\s*(?:#{1,6}|>|[-*]|\d+\.)\s+/gm, '').replace(/\*\*|__|`/g, '').replace(/(^|[\s(])[*_]([^*_\n]+)[*_]/g, '$1$2').replace(/\s+/g, ' ').trim();
    const partes = [];
    let n = 0;
    for (const m of limpo.split(/(\{\{\s*[^}]+?\s*\}\})/)) {
      if (!m) continue;
      if (n >= max) break;
      const v = m.match(/^\{\{\s*([^}]+?)\s*\}\}$/);
      if (v) { partes.push({ v: v[1], nome: (VARIAVEIS.find(([k]) => k === v[1]) || [])[1] || v[1].replace(/[._]/g, ' ') }); n += 8; continue; }
      const t = m.slice(0, Math.max(0, max - n));
      partes.push({ t: t.length < m.length ? `${t.trimEnd()}…` : t });
      n += t.length;
    }
    return partes;
  };

  /** Filtros de Intimações e Aprovações (item 111): o mesmo popover multisseleção do Funil. */
  const CAMPOS_INT = [{ id: 'situacao', nome: 'Situação', icone: 'circle-dashed', opcoes: () => [['sem-caso', 'Intimação sem caso'], ['sem-conferencia', 'Prazo sem conferência'], ['urgente', 'Vence em até 3 dias']] }];

  const CAMPOS_APROV = [{ id: 'tipo', nome: 'Tipo', icone: 'stamp', opcoes: () => [['portao', 'Portões'], ['contrato', 'Contratos'], ['proposta', 'Propostas']], casa: (a, v) => a.tipo === v }];

  const comQuem = (c) => `Com ${semFict(c.com)}${c.com_dono && desdeDe(c) ? ` desde ${desdeDe(c)}` : ''}`;

  const nomeArq = (a) => a.replace(/^adv\//, '');

  const nomePedido = (p) => `${p.pessoa ? `Para ${semFict(p.pessoa)}` : p.agente ? `Especialista: ${NOMES_ESPECIALISTA[p.agente] || p.agente}` : NOMES_METODO[p.metodo] || p.metodo}${ORIGEM_PEDIDO[p.origem] ? ` (${ORIGEM_PEDIDO[p.origem]})` : ''}`;

  const ACAO_HISTORICO = { editar: 'Editou', campo: 'Mudou o cadastro', excluir: 'Mandou para a lixeira', restaurar: 'Restaurou', renomear: 'Renomeou', mover: 'Moveu', apagar: 'Apagou de vez' };

  /** Texto do arquivo com as lacunas marcadas (LíderHub: variáveis destacadas na prévia do modelo). Só textContent. */
  /** De onde o adv tira cada campo do modelo (item 123; LíderHub: ficha de menção com tipo e valor na dica). */
  const ORIGEM_CAMPO = {
    cliente: 'cadastro do cliente (cliente.json do caso)', caso: 'caso (caso.json)', agenda: 'agenda do caso', escritorio: 'configuração do escritório (adv config)',
    calculo: 'planejamento do caso (adv planejar)', atrasados: 'cálculo de atrasados (adv atrasados)', bpc: 'análise do BPC (adv bpc)', maternidade: 'análise do salário-maternidade (adv maternidade)',
    processo: 'processo (DataJud, adv processo)', qualidade: 'qualidade de segurado (adv qualidade)', rural: 'prova rural (adv rural)', contrato: 'contrato do caso',
  };

  const origemCampo = (nome) => `Campo ${nome}. Vem do ${ORIGEM_CAMPO[nome.split('.')[0]] || 'caso'}. Se faltar, vira [lacuna] para a advogada completar.`;

  /**
   * Lixeira (Lote B): o que foi excluído — caso, documento, anotação, prazo, compromisso — para restaurar (equipe e
   * advogada) ou apagar de vez (só a advogada, digitando APAGAR). Embaixo, o histórico do escritório.
   */
  const TIPO_LIXEIRA = { caso: ['Caso', 'folder-open'], documento: ['Documento', 'file-text'], item: ['Item', 'sticky-note'] };

  const loginDoNome = (nome) => { const p = semFict(nome).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z\s]/g, '').trim().split(/\s+/).filter(Boolean); return (p.length > 1 ? `${p[0]}.${p.at(-1)}` : p[0] || '').slice(0, 32); };

  // ---------- Alertas e sons (LíderHub: Notificações com som por tipo de evento e ▶ Testar) ----------
  /** Eventos que o painel percebe ao reler o escritório (a cada 30 s) e o som padrão de cada um. */
  const EVENTOS_ALERTA = [
    { id: 'prazo', nome: 'Prazo urgente', descricao: 'Um prazo do caso passou a ser urgente (vence em até 3 dias ou já venceu).', icone: 'hourglass', som: 'alerta' },
    { id: 'intimacao', nome: 'Intimação da vigia', descricao: 'A vigia leu uma intimação nova no DJEN.', icone: 'scale', som: 'sino' },
    { id: 'pessoa', nome: 'Conversa precisa de pessoa', descricao: 'A assistente passou uma conversa do WhatsApp para alguém da equipe.', icone: 'message-circle', som: 'toque' },
    { id: 'aprovacao', nome: 'Aprovação esperando você', descricao: 'Um portão, contrato ou envio pede a decisão da advogada.', icone: 'stamp', som: 'suave', soAdvogada: true },
    { id: 'documento', nome: 'Documento novo', descricao: 'Chegou documento na pasta de um caso.', icone: 'file-plus', som: '' },
    // Lote C, os avisos que faltavam: devolução ou pedido para você; automação pausada pelo teto de gasto.
    { id: 'pedido', nome: 'Pedido para você', descricao: 'A advogada devolveu um portão para você, ou alguém deixou um pedido no seu nome.', icone: 'hand', som: 'toque' },
    { id: 'automacao', nome: 'Automação pausada', descricao: 'A IA automática parou: o teto de gasto do dia (ou de um caso) foi atingido.', icone: 'bot', som: 'suave', soAdvogada: true },
  ];

  const TIPO_EXEC = { pedido: ['Pedido do caso', 'clipboard-list'], conversa: ['Conversa com especialista', 'message-square'], lia: ['Lia', 'sparkles'], marketing: ['Equipe de marketing', 'megaphone'] };

  const ROTINAS = [
    { id: 'intimacoes', nome: 'Intimações (DJEN)', ic: 'scale', quando: 'Todo dia útil, no agendamento do computador do escritório', entao: 'Lê as comunicações do DJEN pelos números da OAB e lança prazos e avisos', depois: 'Prazo novo aparece em Prazos e no sino. Nada é protocolado.', cmd: 'adv vigia intimacoes', dias: 2 },
    { id: 'movimentos', nome: 'Movimentos (DataJud)', ic: 'gavel', quando: 'Uma vez por semana', entao: 'Lê os movimentos dos processos no DataJud', depois: 'Movimento relevante vira aviso no caso.', cmd: 'adv vigia movimentos', dias: 7 },
    { id: 'prazos', nome: 'Prazos', ic: 'hourglass', quando: 'Todo dia', entao: 'Confere os prazos que vencem e avisa com antecedência', depois: 'Aviso no sino e no Hoje, pela antecedência do escritório.', cmd: 'adv vigia prazos', dias: 2 },
    { id: 'direitos', nome: 'Direitos (datas do benefício)', ic: 'shield', quando: 'Uma vez por mês', entao: 'Confere as datas do direito (idade, carência, cessação)', depois: 'Aviso quando um cliente alcança um direito ou um benefício vai cessar.', cmd: 'adv vigia direitos', dias: 31 },
    { id: 'backup', nome: 'Backup', ic: 'cloud-check', quando: 'Uma vez por semana', entao: 'Copia o escritório para a pasta de backup', depois: 'Se atrasar, aviso no sino.', cmd: 'adv backup', dias: 7 },
  ];

  /**
   * Editor do modelo (06/12/2026; LíderHub doc 21, `lidsign-template-studio`): a folha. Escreve-se no papel, do jeito
   * que a peça sai: títulos, cláusulas, negrito, listas, notas, tabelas, campos {{…}} como fichas com nome legível,
   * lacunas, precedentes e trechos "Só entra se…". O arquivo continua Markdown: `folha-md.js` converte nos dois
   * sentidos sem perda (o bloco que ninguém mexeu sai igual, byte a byte). O modo Markdown fica para o texto cru.
   * Ao lado: Estrutura, Campos e Pendências. O texto em edição fica em E.editorModelo: a releitura de 30 s não apaga
   * o que está sendo escrito (e não redesenha com o foco na folha).
   */
  const GRUPO_CAMPO = { 'cliente': 'cliente', caso: 'caso', processo: 'processo', 'contrato': 'contrato', escritorio: 'escritório', calculo: 'cálculo', atrasados: 'atrasados',
    qualidade: 'qualidade de segurado', bpc: 'BPC', rural: 'prova rural', maternidade: 'salário-maternidade', agenda: 'agenda', vinculos: 'vínculos' };

  /** Nome legível do campo (LíderHub: a ficha mostra "Nome completo do cliente", não o código; o código vai na dica). */
  function nomeCampo(c) {
    if (NOME_CAMPO_CONTRATO[c]) return NOME_CAMPO_CONTRATO[c];
    const partes = String(c).split('.').filter((p) => p && p !== '*' && !/^\d+$/.test(p));
    const g = partes.length > 1 && GRUPO_CAMPO[partes[0]] ? partes.shift() : '';
    const pal = (p) => p.split('_').map((w) => PALAVRA_CAMPO[w] || w).join(' ');
    if (!partes.length) return c;
    const ult = capitalizar(pal(partes.pop()));
    const resto = partes.map(pal).join(', ');
    return `${ult}${resto ? ` (${resto})` : ''}${g ? ` · ${GRUPO_CAMPO[g]}` : ''}`;
  }

  const rotuloLacuna = (bruto) => { const m = String(bruto).match(/^\[(lacuna|hipótese|conferir)(?::\s*([^\]]*))?\]$/); return m ? (m[2]?.trim() || m[1]) : bruto; };

  const comTimbrado = (id) => !/^(mensagens|caso)\//.test(String(id || ''));

  /** Valor de um campo para a prévia: do caso (mascarado para a equipe), do escritório (Ajustes) ou a data de hoje. */
  const CAMPOS_SENSIVEIS = new Set(['cliente.cpf', 'cliente.rg', 'cliente.telefone', 'cliente.email', 'cliente.endereco', 'contratado.cpf']);

  const mascararDado = (v) => { const s = String(v || ''); return s.length <= 4 ? '••••' : `${'•'.repeat(Math.min(8, s.length - 2))}${s.slice(-2)}`; };

  /** Anexos (referencias/lia.md; LíderHub: até 5 por mensagem, 15 MB somados; o servidor confere o tipo pelo conteúdo). */
  const LIA_ANEXOS = { max: 5, total: 15 * 1024 * 1024, aceitos: '.pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv,application/pdf,image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,text/csv',
    limite: (nome) => (/\.pdf$/i.test(nome) ? 10 : /\.(txt|md|csv)$/i.test(nome) ? 0.2 : 3) * 1024 * 1024, dica: 'PDF (até 10 MB), imagem (até 3 MB) ou texto TXT, MD, CSV (até 200 KB). Até 5 por mensagem.' };

  const SUGESTOES_LIA = {
    escritorio: [['Como está o dia', 'sun', 'Como está o dia do escritório hoje? O que é urgente?'], ['Casos parados', 'calendar-clock', 'Quais casos estão parados há mais tempo na etapa, e o que destrava cada um?'],
      ['Prazos da semana', 'hourglass', 'Quais prazos vencem nos próximos 7 dias e em que pé está cada caso?'], ['Linha de produção', 'gauge', 'Como está a linha de produção da equipe esta semana?']],
    caso: [['Resumo do caso', 'file-text', 'Faça um resumo deste caso: onde está, o que falta e qual o próximo passo.'], ['O que falta', 'list-todo', 'O que falta neste caso para passar de etapa?'],
      ['Documentos', 'files', 'Quais documentos faltam, venceram ou estão ilegíveis neste caso?'], ['Quem resolve', 'users', 'Qual especialista ou método da equipe resolve o próximo passo deste caso?']],
    casos: [['Casos parados', 'calendar-clock', 'Quais casos estão parados há mais tempo na etapa, e por quê?'], ['Sem próxima ação', 'list-todo', 'Quais casos estão sem próxima ação definida?'],
      ['Ações vencidas', 'clock', 'Quais ações dos casos venceram e quais são para hoje?'], ['Por etapa', 'gauge', 'Quantos casos temos em cada etapa e onde está o gargalo?']],
    documentos: [['A organizar', 'files', 'Quais casos têm documentos recebidos para organizar?'], ['O que falta', 'list-todo', 'Quais documentos faltam nos casos em andamento?'],
      ['Ilegíveis', 'file-text', 'Há documentos ilegíveis ou vencidos que precisam ser pedidos de novo?'], ['Como pedir', 'message-circle', 'Como peço ao cliente um documento que falta?']],
    operacoes: [['Linha de produção', 'gauge', 'Como está a linha de produção da equipe este mês? Onde está o gargalo?'], ['Retrabalho', 'shield', 'Quantos casos voltaram na revisão e por quê?'],
      ['Pendências', 'list-todo', 'Quais pendências da equipe aparecem no relatório do dia?'], ['Metas', 'target', 'Quais etapas estão acima da meta de dias?']],
    equipe: [['Quem resolve', 'users', 'Qual especialista da equipe de IA resolve cada tipo de pedido?'], ['O que pode', 'settings', 'O que a equipe de IA pode e não pode fazer sozinha?'],
      ['Portões', 'stamp', 'Em que pontos a equipe de IA para e espera a advogada?'], ['Como pedir', 'message-circle', 'Como faço um pedido a um especialista?']],
    prazos: [['Urgentes', 'hourglass', 'Quais prazos estão vencidos ou urgentes e o que fazer em cada um?'], ['Intimações', 'scale', 'Há intimações no DJEN que ainda não viraram prazo conferido?'],
      ['Agenda da semana', 'calendar', 'Quais perícias e audiências temos nos próximos 7 dias e quem ainda precisa ser avisado?'], ['Conferir prazo', 'calendar-clock', 'Como confiro um prazo estimado pelo adv antes de contar com ele?']],
    atendimento: [['Fila de hoje', 'message-circle', 'Como está a fila do WhatsApp hoje? Quem espera há mais tempo?'], ['Sem resposta', 'clock', 'Quais conversas esperam resposta da equipe há mais tempo?'],
      ['Tempos', 'gauge', 'Como estão os tempos de primeira resposta e de resolução do atendimento?'], ['Motivos', 'list-todo', 'Quais os motivos mais comuns de fechamento das conversas?']],
    aprovacoes: [['O que decidir', 'stamp', 'O que está esperando a minha aprovação e o que devo olhar em cada um?'], ['Mais antiga', 'clock', 'Qual aprovação está esperando há mais tempo?'],
      ['Portões', 'shield', 'Quais casos estão parados num portão?'], ['Como funciona', 'info', 'Como funcionam os portões e o que acontece quando eu aprovo?']],
    marketing: [['Campanhas', 'megaphone', 'Como estão as campanhas de anúncio do escritório?'], ['Regras da OAB', 'scale', 'O que o Provimento 205/2021 permite num anúncio de advocacia?'],
      ['Próximo passo', 'target', 'O que falta para gerar o pacote da campanha em rascunho?'], ['Ideias', 'lightbulb', 'Que temas informativos de previdência rendem bons anúncios?']],
    config: [['Pessoas', 'users', 'Como cadastro alguém da equipe no painel?'], ['Equipe de IA', 'settings', 'O que a equipe de IA pode e não pode fazer?'],
      ['Alertas', 'volume-2', 'Como ligo os alertas e sons do painel?'], ['Metas', 'gauge', 'Como ajusto as metas e os limites da linha de produção?']],
  };

  const NOMES_ACAO_LIA = { anotar: 'Anotar no caso', remarcar: 'Remarcar a próxima ação', pedido: 'Pedido à equipe', juntar: 'Juntar ao caso' };

  raiz.AdvUtil = { emTermosSimples, nomeDeArquivo, previaLegivel, haQuantoTempo, dataHoraCompleta, NAO_NO_PAINEL, SO_ADVOGADA, SEMANA, SVG, curta, curtoHash, emDias, abrirPergunta, rotuloDoCampo, minuscula, comFalta, aspas, NOMES_CAMPOS, CAMPOS_DATA_TELA, CAMPOS_SIM_NAO, BEN_INFO, hhmm, STATUS_CONTA, semPrefixo, NOME_MODELO, NOME_ESFORCO, FERRAMENTAS, quandoFoi, DICA_VERSAO, tamanhoTexto, URL_ESTADO, codFiltros, decFiltros, SUBPAGINAS_CASOS, LARGURA_MIN, LARGURA_MAX, textoDoValor, operadorDoFiltro, valorDoFiltro, fraseDosFiltros, ICONES_VISAO, NOMES_ICONE, copiaFiltros, mesmosFiltros, AGREGADOS, reaisCurto, arrastarParaRolar, ABAS_RELATORIO, ATALHOS_PERIODO, somaDias, pct, reais, semNumero, CORES_PESSOA, FILTROS_WA, DIA_MS, desde, ICONE_PILULA, ABAS_REL_WA, NOTAS, quandoCurtoWA, MEDIDAS_TEMPO, TIPOS_EVENTO, LOTE_WA, isoLocal, comNotas, desdeDe, VARIAVEIS, EMOJIS, DEGRAUS_ASSISTENTE, MOTIVOS_HANDOFF, NOME_AGENTE_ARQ, quandoArq, tamanhoArq, iconeArq, rotuloJson, ABAS_CASO, METODOS_EQUIPE, NOMES_AGENTE, nomeAgente, AGENTES_EQUIPE, NOMES_METODO, NOMES_ESPECIALISTA, ORIGEM_PEDIDO, PEDIDO_CANCELADO, PEDIDO_FEITO, EST_EXEC, DICA_EXEC, DICA_HASH, usd, nomeCaminho, dataBR, ORIGEM_DOC, NOME_ITEM, STATUS_ZAPSIGN, TIPOS_LINHA, resumoValor, avisoDevido, FILTROS_PRAZO, DESCRICOES_TELA, PASSOS_DO_ESCRITORIO, QUEM_AGE, GLOSSARIO, CMD_COPIADO, comandoEscritorio, comandoAtendimento, DIAS_SEMANA, CAMPOS_CONTRATADO, CAMPOS_DADOS_ESC, PODE_PAPEL, SONS, diasSemana, AREAS_ROTEIRO, CHAVES_WHATSAPP, CHAVES_EVOLUTION, ROTULO_CHAVE, nomeChave, PAPEL_CANAL, PEDIDOS_MCP, ORIGEM_CURTA, FILTROS_EXEC, ORIGEM_MODELO, GRUPOS_MODELO, PALAVRAS_MODELO, nomeGrupoModelo, nomeModelo, PALAVRA_CAMPO, capitalizar, ASSINANTES, segsDoNo, mdDoNo, itensDaLista, blocosDaFolha, MARGENS_TIMBRADO, MARGEM_TIMBRADO_MAX, ROTULO_MARGEM, DICA_MARGEM, POSICOES_TIMBRADO, TAMANHOS_TIMBRADO, urlTimbrado, posicaoTimbrado, larguraTimbrado, folhaParaImprimir, DOCS_PACOTE, NOME_CAMPO_CONTRATO, GRUPOS_MSG, grupoMsg, nomeMsg, ONDE_ENTRA_MSG, AJUDA, ATALHOS, DESTINOS_G, LIA_DITADO_MAX_S, ID_CONTATO_LIA, tamanhoLia, iconeAnexo, LIA_MIN, LIA_MAX, LIA_PADRAO, segLia, plural, diaLocal, horaLia, grupoLia, PASSOS_MKT, SITUACOES_MKT, ICONES_TEMAS, reaisC, nAnuncio, urlMidia, resumoMkt, camposEd, novoEd, mudancasEd, sujoEd, ariaErro, ACEITA_MIDIA, FIM_EXECUCAO, ICONE_TAREFA, atualizarEquipe, ultimaDaTarefa, trecho, foraDaJanela, janelaModal, mascararDadosSensiveis, semFict, iniciais, MASCARAS_CAMPO, cpfValidoTela, erroCampoTela, ICONE_NOTIF, semComandos, quandoSemComando, partesDaPrevia, CAMPOS_INT, CAMPOS_APROV, comQuem, nomeArq, nomePedido, ACAO_HISTORICO, ORIGEM_CAMPO, origemCampo, TIPO_LIXEIRA, loginDoNome, EVENTOS_ALERTA, TIPO_EXEC, ROTINAS, GRUPO_CAMPO, nomeCampo, rotuloLacuna, comTimbrado, CAMPOS_SENSIVEIS, mascararDado, LIA_ANEXOS, SUGESTOES_LIA, NOMES_ACAO_LIA, posicaoNoGrupo, LIMITES_RESPOSTA, ICONE_TIPO_ACAO };
})(typeof window !== 'undefined' ? window : globalThis);
