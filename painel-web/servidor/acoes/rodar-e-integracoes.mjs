// Ações do painel: rodar e integracoes (modularização, 0.145.0). Mesmo código de antes: recebe o contexto do
// criarAcoes e o mapa ACOES, e põe as suas ações nele.
import { TIPOS_AGENDA, DESFECHOS } from '../../../ferramentas/lib/escritorio/caso.mjs';
import { lerNumeroCnj } from '../../../ferramentas/lib/nucleo/cnj.mjs';
import { TIPOS_INTEGRACAO, testarIntegracao, evolutionConectar } from '../integracoes.mjs';
import { VARIAVEIS_DO_SERVICO } from '../../../ferramentas/lib/atendimento/chaves.mjs';
import { PRAZOS_COMUNS } from '../../../ferramentas/lib/escritorio/prazos.mjs';
import { DATA, HORA, ID_MODELO, ROTINAS_RODAR, TEMPO_ROTINA_MS, recusa, texto, idsDeCasos, canalDoPedido } from './comum.mjs';

export function acoesDeRodarEIntegracoes(ctx, ACOES) {
  const { leitor, fetchFn, esc } = ctx;
  /**
   * "Copiar comando" virou "Rodar" (decisão do dono, 03/12/2026): cada uma é um comando adv fixo, com quem pode e
   * quem fez. Ficam no terminal: pastas, chaves, envio ao ZapSign e o que usa chave (regras em referencias/escritorio.md).
   */
  // Compromisso novo na agenda do caso (adv agenda add).
  ACOES.agenda_novo = {
    async executar(c) {
      if (!TIPOS_AGENDA.includes(c.tipo)) throw recusa(400, 'tipo', 'Tipo de compromisso inválido.');
      const data = String(c.data || '');
      if (!DATA.test(data)) throw recusa(400, 'data', 'Data inválida.');
      const hora = String(c.hora || '');
      if (hora && !HORA.test(hora)) throw recusa(400, 'hora', 'Hora inválida.');
      const local = texto(c.local, 'o local', { max: 120, obrigatorio: false });
      const descricao = texto(c.descricao, 'a descrição', { max: 200, obrigatorio: false });
      const pasta = await leitor.pastaDoCaso(c.caso);
      await leitor.escrever(['agenda', 'add', '--caso', pasta, '--tipo', c.tipo, '--data', data, ...(hora ? ['--hora', hora] : []), ...(local ? ['--local', local] : []), ...(descricao ? ['--descricao', descricao] : [])]);
      return { mensagem: 'Compromisso agendado. Os avisos ao cliente (7 e 1 dia antes) ficam com o adv.', resultado: { caso: c.caso, data, tipo: c.tipo } };
    },
  };
  // Prazo lançado num clique: o adv calcula o vencimento (adv prazo) e lança no caso (adv caso prazo), a conferir.
  ACOES.prazo_lancar = {
    async executar(c, s) {
      const intimacao = String(c.intimacao || '');
      if (!DATA.test(intimacao)) throw recusa(400, 'intimacao', 'Data da intimação inválida.');
      const tipo = c.tipo ? String(c.tipo) : '';
      if (tipo && !Object.hasOwn(PRAZOS_COMUNS, tipo)) throw recusa(400, 'tipo', 'Prazo desconhecido.');
      let conta;
      if (tipo) conta = ['--tipo', tipo];
      else {
        const dias = Number(c.dias);
        if (!Number.isInteger(dias) || dias < 1 || dias > 365) throw recusa(400, 'dias', 'Dias de 1 a 365.');
        if (!['uteis', 'corridos'].includes(c.contagem)) throw recusa(400, 'contagem', 'Contagem: úteis ou corridos.');
        conta = ['--dias', String(dias), '--contagem', c.contagem];
      }
      const justica = c.justica ? String(c.justica) : (tipo ? PRAZOS_COMUNS[tipo].justica : '');
      if (justica && !['federal', 'estadual', 'administrativo'].includes(justica)) throw recusa(400, 'justica', 'Justiça inválida.');
      const descricao = texto(c.descricao, 'o que é o prazo', { max: 200 });
      const pasta = await leitor.pastaDoCaso(c.caso);
      const conta0 = await leitor.escrever(['prazo', '--intimacao', intimacao, ...conta, ...(justica ? ['--justica', justica] : [])]);
      if (!DATA.test(String(conta0.vencimento || ''))) throw recusa(502, 'prazo', 'O adv não devolveu o vencimento.');
      await leitor.escrever(['caso', 'prazo', '--caso', pasta, '--descricao', descricao, '--vencimento', conta0.vencimento, ...(justica ? ['--justica', justica] : []), '--origem', `intimação de ${intimacao.split('-').reverse().join('/')}`, '--por', s.nome]);
      return { mensagem: `Prazo lançado: vence em ${conta0.vencimento.split('-').reverse().join('/')}. Fica "a conferir" até alguém conferir (feriado local e suspensão não entram na conta).`,
        resultado: { caso: c.caso, vencimento: conta0.vencimento, dias_nao_uteis: (conta0.dias_nao_uteis_no_caminho || []).length } };
    },
  };
  // Pacote de contratação (adv peca contratacao): cai em Aprovações para a advogada.
  ACOES.contratacao_gerar = {
    async executar(c) {
      const data = c.data ? String(c.data) : '';
      if (data && !DATA.test(data)) throw recusa(400, 'data', 'Data inválida.');
      const pasta = await leitor.pastaDoCaso(c.caso);
      const etapa = ((await leitor.painel()).casos || []).find((x) => x.id === c.caso)?.etapa;
      await leitor.escrever(['peca', 'contratacao', '--caso', pasta, ...(c.judicial ? ['--judicial'] : []), ...(data ? ['--data', data] : [])]);
      // O pacote só entra nas Aprovações com o caso na Contratação (painel-web.mjs, aprovacaoDoCaso).
      return { mensagem: etapa === 'contratacao' ? 'Pacote gerado. Está em Aprovações para a advogada ler e aprovar.' : 'Pacote gerado na pasta do caso. Entra em Aprovações quando o caso chegar à Contratação.', resultado: { caso: c.caso, nas_aprovacoes: etapa === 'contratacao' } };
    },
  };
  // Prévia do que iria para o ZapSign: só leitura, sem rede e sem chave; sem o nome de quem assina (dado pessoal).
  ACOES.assinatura_preparar = {
    async executar(c) {
      const pasta = await leitor.pastaDoCaso(c.caso);
      const p = await leitor.escrever(['assinatura', 'preparar', '--caso', pasta]);
      return { mensagem: 'Prévia pronta: nada foi enviado.', resultado: { caso: c.caso, documentos: (p.documentos || []).map((d) => ({ nome: String(d.nome), assinantes: (d.signatarios || []).length })), avisos: (p.avisos || []).map(String) } };
    },
  };
  /** Enviar o pacote aprovado ao ZapSign (só a advogada, com confirmação explícita). Sandbox por padrão, salvo ZAPSIGN_AMBIENTE=producao ou `producao: true`. */
  ACOES.assinatura_enviar = {
    papel: 'advogada',
    async executar(c) {
      if (c.confirmar !== true) throw recusa(400, 'confirmar', 'Confirme o envio para assinatura antes de mandar ao ZapSign.');
      const pasta = await leitor.pastaDoCaso(c.caso);
      const r = await leitor.escrever(['assinatura', 'enviar', '--caso', pasta, '--confirmar', ...(c.producao === true ? ['--producao'] : []), '--escritorio', esc], { timeout: 60_000 });
      const env = Array.isArray(r.enviados) ? r.enviados : [];
      const ja = Array.isArray(r.ja_existiam) ? r.ja_existiam : [];
      return {
        mensagem: env.length
          ? `${env.length} documento(s) enviado(s) ao ZapSign (${c.producao === true ? 'produção' : 'conforme ambiente configurado'}).`
          : ja.length ? 'Todos os documentos deste pacote já tinham sido enviados ao ZapSign.' : 'Nada novo para enviar ao ZapSign.',
        resultado: { caso: c.caso, enviados: env.map((e) => ({ documento: String(e.documento), sandbox: Boolean(e.sandbox) })), ja_existiam: ja.map(String), avisos: (r.avisos || []).map(String) },
      };
    },
  };
  /** Atualizar o status da assinatura no ZapSign e baixar o PDF assinado quando concluído. */
  ACOES.assinatura_status = {
    async executar(c) {
      const pasta = await leitor.pastaDoCaso(c.caso);
      const r = await leitor.escrever(['assinatura', 'status', '--caso', pasta, '--baixar', '--escritorio', esc], { timeout: 60_000 });
      const itens = Array.isArray(r) ? r : [];
      const assinados = itens.filter((x) => x.status === 'signed').length;
      return {
        mensagem: itens.length ? `Status atualizado no ZapSign: ${assinados} de ${itens.length} assinado(s).` : 'Nenhum envio ao ZapSign registrado neste caso.',
        resultado: { caso: c.caso, documentos: itens.map((x) => ({ documento: String(x.documento), status: String(x.status), sandbox: Boolean(x.sandbox), arquivo_assinado: Boolean(x.arquivo_assinado) })) },
      };
    },
  };
  /** Registrar o desfecho e encerrar o caso pela interface (sem precisar ir ao terminal). */
  ACOES.desfecho = {
    async executar(c, s) {
      const [id] = idsDeCasos(c.caso);
      const resultado = String(c.resultado || '');
      if (!Object.hasOwn(DESFECHOS, resultado)) throw recusa(400, 'resultado', 'Desfecho fora da lista.');
      const em = c.em ? String(c.em) : '';
      if (em && !DATA.test(em)) throw recusa(400, 'em', 'Data do desfecho inválida.');
      const valorBruto = c.valor !== undefined && c.valor !== null && c.valor !== '' ? String(c.valor).replace(',', '.').trim() : '';
      if (valorBruto && (!Number.isFinite(Number(valorBruto)) || Number(valorBruto) < 0)) throw recusa(400, 'valor', 'Valor recuperado inválido (use reais positivos).');
      const nota = texto(c.nota, 'a nota', { max: 300, obrigatorio: false });
      const pasta = await leitor.pastaDoCaso(id);
      const casoAtual = ((await leitor.painel()).painel?.casos || []).find((x) => x.id === id);
      const args = ['caso', 'desfecho', '--caso', pasta, '--resultado', resultado, ...(em ? ['--em', em] : []), ...(valorBruto ? ['--valor', valorBruto] : []), ...(nota ? ['--nota', nota] : []), '--por', s.nome];
      const d = await leitor.escrever(args);
      if (c.encerrar !== false && casoAtual && casoAtual.etapa !== 'encerrado') {
        const motivo = `Desfecho: ${resultado}${nota ? ` — ${nota}` : ''}`.slice(0, 300);
        await leitor.escrever(['caso', 'etapa', 'encerrado', '--caso', pasta, '--por', s.nome, '--nota', motivo, '--pular-motivo', motivo]);
      }
      return { mensagem: c.encerrar !== false ? `Desfecho registrado (${resultado}) e caso encerrado.` : `Desfecho registrado: ${resultado}.`, resultado: { caso: id, desfecho: d } };
    },
  };
  /** Vincular um número de processo judicial (CNJ) ou administrativo ao caso (inclusive a partir de intimações sem caso). */
  ACOES.caso_processo = {
    async executar(c) {
      const [id] = idsDeCasos(c.caso);
      const tipo = String(c.tipo || 'judicial');
      if (!['judicial', 'administrativo'].includes(tipo)) throw recusa(400, 'tipo', 'Tipo de processo: judicial ou administrativo.');
      let numero = texto(c.numero, 'o número do processo', { max: 60 });
      if (tipo === 'judicial') {
        try { numero = lerNumeroCnj(numero).formatado; } catch (e) { throw recusa(400, 'numero', e.message); }
      }
      const pasta = await leitor.pastaDoCaso(id);
      const procs = await leitor.escrever(['caso', 'processo', '--caso', pasta, '--tipo', tipo, '--numero', numero]);
      return { mensagem: `Processo ${numero} vinculado ao caso.`, resultado: { caso: id, tipo, numero, processos: Array.isArray(procs) ? procs : [] } };
    },
  };
  /** Organizar arquivos novos recebidos nas pastas do escritório (00-entrada / 00-recebidos). */
  ACOES.organizar = {
    async executar() {
      const r = await leitor.escrever(['organizar', '--escritorio', esc], { timeout: 60_000 });
      const mov = (r.movidos || []).length;
      const cri = (r.casos_criados || []).length;
      return {
        mensagem: mov || cri ? `Organização concluída: ${mov} arquivo(s) movido(s), ${cri} caso(s) criado(s).` : 'Tudo já estava organizado.',
        resultado: { movidos: mov, casos_criados: cri, a_classificar: (r.a_classificar || []).length },
      };
    },
  };
  /** Ações em lote faltantes no painel: conferir documentos e gerar resumo de vários casos marcados. */
  ACOES.lote = {
    async executar(c) {
      const sub = String(c.sub || '');
      if (!['documentos', 'resumo'].includes(sub)) throw recusa(400, 'sub', 'Lote: documentos ou resumo.');
      const ids = idsDeCasos(c.casos);
      for (const id of ids) await leitor.pastaDoCaso(id);
      const r = await leitor.escrever(['lote', sub, '--casos', ids.join(','), '--escritorio', esc], { timeout: 60_000 });
      return {
        mensagem: `${r.feitos || 0} de ${ids.length} caso(s) concluído(s) (${sub === 'documentos' ? 'conferência de documentos' : 'resumo'}).`,
        resultado: r,
      };
    },
  };
  /** Testar conexão real de uma integração (DataJud, Google Agenda, ZapSign, Evolution API), sem expor chaves. */
  ACOES.integracao_testar = {
    papel: 'advogada',
    async executar(c) {
      const tipo = String(c.tipo || '');
      if (!TIPOS_INTEGRACAO.includes(tipo)) throw recusa(400, 'tipo', 'Integração desconhecida.');
      const r = await testarIntegracao(tipo, { escritorio: esc, fetchFn, canal: canalDoPedido(c) });
      return { mensagem: r.mensagem, resultado: r };
    },
  };
  /** Gerar QR Code / conferir pareamento da instância Evolution API no painel (só a advogada). */
  ACOES.evolution_conectar = {
    papel: 'advogada',
    async executar(c) {
      const r = await evolutionConectar({ escritorio: esc, fetchFn, canal: canalDoPedido(c) });
      return { mensagem: r.mensagem, resultado: r };
    },
  };
  // Peça nova a partir de um modelo (adv peca nova): campos preenchidos, [lacuna] no que faltar.
  ACOES.peca_nova = {
    async executar(c) {
      const modelo = String(c.modelo || '');
      if (!ID_MODELO.test(modelo)) throw recusa(400, 'modelo', 'Modelo inválido.');
      const pasta = await leitor.pastaDoCaso(c.caso);
      const r = await leitor.escrever(['peca', 'nova', '--caso', pasta, '--modelo', modelo]);
      const lacunas = Array.isArray(r.lacunas) ? r.lacunas.length : Number(r.lacunas) || 0;
      return { mensagem: lacunas ? `Peça criada no caso, com ${lacunas} lacuna(s) para completar.` : 'Peça criada no caso.', resultado: { caso: c.caso, modelo, arquivo: String(r.destino || '').split(/[\\/]/).slice(-3).join('/'), lacunas } };
    },
  };
  // Teste da assistente: modelo falso, sem rede e sem gravar (--sem-gravar não deixa o contato "Simulação").
  ACOES.simular = {
    async executar(c) {
      const t = texto(c.texto, 'a mensagem do cliente', { max: 600 });
      let r;
      try { r = await leitor.escrever(['whatsapp', 'simular', t, '--sem-gravar', '--escritorio', esc]); } catch (e) {
        // A recusa do adv fala do arquivo (terminal); na tela, diz onde preencher no painel, sem caminho do servidor.
        if (/^Preencha em /.test(e.message)) throw recusa(409, 'atendimento', `Falta preencher em Ajustes › Atendimento (WhatsApp): ${e.message.replace(/^Preencha em [^:]+: /, '').replace(/\s*\(modelo:.*$/, '')}.`);
        throw e;
      }
      return { mensagem: 'Simulação feita: nada foi enviado nem gravado.', resultado: { enviar: (r.enviar || []).map(String), eventos: (r.eventos || []).map((e) => ({ tipo: String(e.tipo), motivo: e.motivo ? String(e.motivo) : '' })) } };
    },
  };
  // Rotina agora (vigia ou backup), só a advogada: lê o DJEN e o DataJud ou copia o escritório.
  ACOES.rotina_rodar = {
    papel: 'advogada',
    async executar(c) {
      const id = String(c.rotina || '');
      if (!Object.hasOwn(ROTINAS_RODAR, id)) throw recusa(400, 'rotina', 'Rotina desconhecida.');
      await leitor.escrever([...ROTINAS_RODAR[id], '--escritorio', esc], { timeout: TEMPO_ROTINA_MS });
      return { mensagem: id === 'backup' ? 'Backup feito e conferido.' : 'Rotina rodada. O que ela achou já está no painel.', resultado: { rotina: id } };
    },
  };
  ACOES.chave = {
    papel: 'advogada',
    async executar(c, s) {
      if (!s.local) throw recusa(403, 'local', 'Chave só se grava no próprio computador do escritório (abra o painel em http://localhost).');
      const nome = String(c.nome || '');
      if (!/^[A-Z][A-Z0-9_]{1,40}$/.test(nome)) throw recusa(400, 'nome', 'Variável inválida.');
      const valor = String(c.valor ?? '');
      if (valor.length > 4096 || /[\r\n\0]/.test(valor)) throw recusa(400, 'valor', 'Cole só a chave, numa linha (até 4.096 caracteres).');
      const r = await leitor.gravarChave(nome, valor);
      return { mensagem: `${nome} ${r.preenchida ? 'gravada no' : 'apagada do'} arquivo das chaves.${VARIAVEIS_DO_SERVICO.has(nome) ? ' O serviço do WhatsApp lê ao iniciar: reinicie-o para valer lá.' : ''}`, resultado: { nome, preenchida: Boolean(r.preenchida) } };
    },
  };
}
