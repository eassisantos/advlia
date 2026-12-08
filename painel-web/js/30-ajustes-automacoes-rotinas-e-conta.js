  /**
   * Automações (Lote C; referencias/automacoes.md): a IA anda sozinha até o próximo portão e para. Só a advogada liga,
   * desliga e muda os tetos (ação automacoes_config → adv automacoes config); a equipe vê. Roda no adv servidor.
   */
  function telaConfigAutomacoes() {
    const a = D.config?.automacoes;
    if (!a) return semConfig('Automações');
    const usd = (n) => `US$ ${Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const salvar = (campos, cmd) => fazer(cmd, { acao: 'automacoes_config', ...campos });
    const abrirTetos = () => {
      const dia = el('input', { type: 'number', min: 0, max: 1000, step: '0.5', value: a.teto_dia_usd, required: true });
      const porCaso = el('input', { type: 'number', min: 0, max: 1000, step: '0.5', value: a.teto_caso_dia_usd, required: true });
      dialogo({ titulo: 'Tetos de gasto', descricao: 'Gasto com IA automática, em dólares. Passou, a automação pausa até o dia seguinte e avisa.',
        campos: [campo('Por dia, no escritório', dia), campo('Por dia, em cada caso', porCaso)], confirmar: 'Salvar',
        comando: () => `adv automacoes config --teto-dia ${dia.value} --teto-caso ${porCaso.value}`,
        pedido: () => {
          if (Number(porCaso.value) > Number(dia.value)) throw new Error('O teto de cada caso não pode passar do teto do dia no escritório.');
          return { acao: 'automacoes_config', teto_dia_usd: Number(dia.value), teto_caso_dia_usd: Number(porCaso.value) };
        } });
    };
    const ultimo = a.ultimo_passo ? `${dataBR(a.ultimo_passo)}, ${new Date(a.ultimo_passo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'ainda não rodou';
    return paginaAjuste('Automações', 'A equipe de IA trabalha sozinha até o próximo portão e para: a decisão da advogada no portão é o que libera a etapa seguinte. Nada protocola, assina, decide portão nem manda mensagem.',
      notaEquipeAjustes(),
      secaoAjuste('Ligar', 'Desligadas, nada roda sozinho: os pedidos esperam alguém mandar rodar.',
        linhaValor('bot', 'Automações', a.ligado ? 'Ligadas' : 'Desligadas', interruptor('Automações', a.ligado, (v) => salvar({ ligado: v }, `adv automacoes config ${v ? '--ligar' : '--desligar'}`))),
        linhaValor('gauge', 'Gasto automático hoje', `${usd(a.gasto_hoje_usd)} de ${usd(a.teto_dia_usd)}`),
        a.pausado ? linhaValor('bot', 'Pausada hoje', selo(a.pausado.motivo, 'pendente', 'circle-dashed')) : null,
        linhaValor('clock', 'Último passo', ultimo)),
      // Com o geral desligado, os de baixo ficam esmaecidos e a frase diz que esperam (auditoria visual, 07/12/2026).
      ((sec) => { if (!a.ligado) sec.setAttribute('data-em-espera', ''); return sec; })(secaoAjuste('O que roda sozinho', a.ligado ? 'Cada um tem o seu interruptor. Os marcados com IA gastam; os outros só organizam.' : 'As automações estão desligadas: nada abaixo roda até você ligar em cima. Dá para deixar escolhido o que vai rodar.',
        ...(a.gatilhos_lista || []).map((g) => linhaValor(g.ia ? 'sparkles' : 'list-checks', `${g.nome}${g.ia ? ' (IA)' : ''}`, g.faz,
          interruptor(g.nome, a.gatilhos?.[g.id], (v) => salvar({ gatilhos: { [g.id]: v } }, `adv automacoes config --gatilho ${g.id}=${v ? 'sim' : 'nao'}`)))))),
      secaoEditavel('Tetos de gasto', 'Cada pedido continua com o teto de US$ 5 e 30 minutos.', abrirTetos,
        linhaValor('gauge', 'Por dia, no escritório', usd(a.teto_dia_usd)),
        linhaValor('gauge', 'Por dia, em cada caso', usd(a.teto_caso_dia_usd))),
      el('p', { class: 'peq suave', style: 'padding:0 16px 24px', text: 'Roda no servidor do escritório, a cada minuto, um pedido por vez; o pedido de uma pessoa passa na frente. Cada execução aparece em Execuções, marcada como automática. Regras: referencias/automacoes.md.' }));
  }
  /** Backup mora com as rotinas (04/12/2026; era Ajustes › Escritório). */
  function secaoDoBackup() {
    const c = D.config;
    if (!c) return null;
    const salvarE = (campos) => gravarAjuste('escritorio', campos, comandoEscritorio(campos));
    const backup = () => {
      const n = entrada(c.backup_manter ?? 14, { type: 'number', min: 1, max: 365, required: true, style: 'max-width:120px' });
      painelAjuste({ titulo: 'Backup', descricao: 'Quantas cópias da pasta do escritório o adv guarda (as mais antigas saem). A pasta de destino muda no terminal.',
        campos: [campoAj('Cópias guardadas', n, 'De 1 a 365.', true)], ler: () => ({ backup_manter: Number(n.value) }), salvar: salvarE });
    };
    return secaoEditavel('Backup', 'Cópia da pasta do escritório.', c.backup ? backup : null,
        linhaAjuste('cloud-check', 'Pasta de backup', c.backup || '', c.backup ? null : 'adv config --backup <pasta>'),
        linhaValor('copy', 'Cópias guardadas', c.backup_manter ? String(c.backup_manter) : ''),
        linhaValor('clock', 'Último backup', c.ultimo_backup ? `${dataBR(c.ultimo_backup)}, ${new Date(c.ultimo_backup).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : (c.backup ? 'nenhum registrado' : '')));
  }
  function telaConfigRotinas() {
    const r = D.rotinas || {}; const c = D.config || {};
    const quandoFoi = (iso) => (iso ? `${dataBR(iso)} ${new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '—');
    const tabela = el('table', { slot: 'table', 'data-cartoes': true, 'aria-label': 'Rotinas do escritório' },
      el('thead', {}, el('tr', {}, ['Rotina', 'Quando', 'Então', 'Última vez', '7 dias', ''].map((t) => el('th', { text: t })))),
      el('tbody', {}, ROTINAS.map((R) => el('tr', { tabindex: '0', 'data-clicavel': true, on: { click: (e) => { if (!e.target.closest('button,a')) previaRotina(R); }, keydown: (e) => { if (e.key === 'Enter') previaRotina(R); } } },
        el('td', {}, el('div', { class: 'linha' }, icone(R.ic), el('strong', { text: R.nome }))),
        el('td', { class: 'peq', text: R.quando }), el('td', { class: 'peq', text: R.entao }),
        el('td', {}, el('div', { class: 'linha', style: 'flex-wrap:wrap;gap:6px' }, el('span', { class: 'peq', text: quandoFoi(r[R.id]) }), estadoRotina(R, r))),
        el('td', { text: r.em_7_dias ? String(r.em_7_dias[R.id] ?? 0) : '—' }),
        el('td', {}, el('div', { class: 'linha', style: 'gap:6px;flex-wrap:wrap' }, botaoRodarRotina(R.id), botao('Ver como funciona', { variante: 'fantasma', compacto: true, icone: 'eye', on: { click: () => previaRotina(R) } })))))));
    return paginaAjuste('Rotinas', 'O que o painel faz sozinho, quando rodou por último e quantas vezes na semana. Clique numa rotina para ver como ela funciona. O horário fica no agendador do computador do escritório; "Rodar agora" roda uma vez (só a advogada).',
      secaoAjuste('Vigia e backup', null, tabela),
      // Interruptores da rotina (lembretes também em Ajustes › Atendimento) (só a advogada).
      secaoAjuste('Ao abrir e avisos', null,
        linhaValor('file-text', 'Relatório do dia ao abrir', c.relatorio_diario ? 'Sim' : 'Não', interruptor('Relatório do dia ao abrir', c.relatorio_diario, (v) => gravarAjuste('escritorio', { relatorio_diario: v }, comandoEscritorio({ relatorio_diario: v })))),
        linhaValor('files', 'Organizar os casos ao ligar', c.organizar_ao_ligar ? 'Sim' : 'Não', interruptor('Organizar os casos ao ligar', c.organizar_ao_ligar, (v) => gravarAjuste('escritorio', { organizar_ao_ligar: v }, comandoEscritorio({ organizar_ao_ligar: v })))),
        linhaValor('bell', 'Lembretes de compromisso', D.atendimento?.lembretes ? 'Sim' : 'Não', interruptor('Lembretes de compromisso', D.atendimento?.lembretes, (v) => gravarAjuste('atendimento', { 'lembretes.compromissos': v }, comandoAtendimento({ 'lembretes.compromissos': v }))))),
      secaoDoBackup(),
      MODO_API ? notaEquipeAjustes() : notaSoLeitura());
  }
  function telaConfigConta() {
    const u = D.usuario || {}; const papel = SESSAO?.papel || u.papel;
    return paginaAjuste('Minha conta', 'Quem está usando o painel neste navegador.',
      secaoAjuste('Você', null,
        el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('user'), 'Nome'), el('div', { slot: 'settings-row-valor' }, avatar(u.nome || '?', { p: true }), ...fict(u.nome || '')), el('span')),
        linhaAjuste('badge', 'Papel', papel === 'advogada' ? 'Advogada (aprova e decide)' : 'Equipe (não aprova)', null),
        linhaAjuste('hash', 'Login', SESSAO?.login || u.login || '', null)),
      secaoAjuste('Senha', 'A senha fica guardada cifrada no computador do escritório. Trocar pede a atual; as suas outras sessões abertas caem.',
        el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('lock'), 'Trocar a senha'),
          el('div', { slot: 'settings-row-valor' }, MODO_API ? el('a', { slot: 'button', 'data-variante': 'contorno', href: '/trocar-senha' }, icone('key-round'), 'Trocar a senha') : el('span', { class: 'suave', text: 'no servidor: /trocar-senha' })), el('span'))),
      secaoAjuste('Privacidade na tela (LGPD)', 'Preferências visuais deste navegador para proteger documentos e dados ao atender ou compartilhar a tela.',
        // Item 329 (LíderHub: dois cartões de prévia, Borrar e Não borrar): a escolha vê como a imagem do caso aparece.
        el('div', { slot: 'settings-row', 'data-escolha-borrar': '' },
          el('div', { slot: 'settings-row-rotulo' }, icone('eye-off'), 'Imagens dos documentos'),
          el('div', { slot: 'escolha-previa', role: 'radiogroup', 'aria-label': 'Imagens sensíveis' }, [[true, 'Borrar', 'Abrem borradas até clicar em Revelar.'], [false, 'Não borrar', 'Abrem como são.']].map(([v, t, d]) =>
            el('label', { slot: 'escolha-previa-item', 'data-borrada': v ? '' : null },
              el('span', { class: 'linha', style: 'gap:6px' }, el('input', { type: 'radio', name: 'lgpd-borrar', checked: Boolean(E.lgpdBorrar) === v,
                on: { change: () => { E.lgpdBorrar = v; try { v ? localStorage.setItem('adv-lgpd-borrar', '1') : localStorage.removeItem('adv-lgpd-borrar'); } catch {} E.reveladosDoc.clear(); conteudo(rota()); } } }), el('strong', { text: t })),
              el('span', { slot: 'escolha-previa-img', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), v ? el('span', { text: 'Revelar' }) : null),
              el('span', { class: 'peq suave', text: d }))))),
        linhaValor('shield-check', 'Mascarar dados pessoais na tela', E.lgpdMascarar ? 'Ligado (CPF, RG, telefone, e-mail e senhas mascarados na ficha e nas conversas)' : 'Desligado',
          el('button', { type: 'button', slot: 'switch', role: 'switch', 'aria-checked': String(Boolean(E.lgpdMascarar)), 'aria-label': 'Mascarar dados pessoais na tela',
            on: { click: () => { E.lgpdMascarar = !E.lgpdMascarar; E.revelarPII = false; try { E.lgpdMascarar ? localStorage.setItem('adv-lgpd-mascarar', '1') : localStorage.removeItem('adv-lgpd-mascarar'); } catch {} REVELADOS.clear(); ASSINATURA = null; atualizar(true); conteudo(rota()); } } }, el('span', { slot: 'switch-thumb' })))),
      ...(MODO_API ? secoesDeSeguranca() : []));
  }
  /**
   * Segurança da conta (backlog 93; decisão do dono, 03/12/2026: verificação em duas etapas opcional para todos).
   * Código de 6 dígitos de um aplicativo autenticador; códigos de recuperação mostrados uma vez; aparelhos conectados
   * com "Sair dos outros aparelhos". O segredo nunca volta do servidor depois da ativação.
   */
  function secoesDeSeguranca() {
    if (E.seguranca === undefined) { carregar('seguranca', '/api/conta/seguranca', (r) => { E.seguranca = r; }); return [secaoAjuste('Segurança', null, esqueleto('Lendo…', 2))]; }
    const sg = E.seguranca; const d = sg.duas_etapas || {};
    const reler = () => { E.seguranca = undefined; conteudo(rota()); };
    const acaoConta = async (pedido) => { const r = await postarAcao(pedido); avisar(r.mensagem || 'Feito.'); return r.resultado || {}; };
    const duas = secaoAjuste('Verificação em duas etapas', 'Depois da senha, o painel pede um código de 6 dígitos do aplicativo autenticador do seu celular (Google Authenticator, Microsoft Authenticator, Authy). Opcional.',
      linhaValor(d.ativa ? 'shield-check' : 'shield', 'Situação', d.ativa ? el('span', {}, selo('Ligada', 'assinado', 'shield-check'), el('span', { class: 'peq suave', text: ` desde ${dataBR(d.desde)} · ${plural(d.recuperacao_restantes, 'código')} de recuperação` }))
        : selo('Desligada', null, 'shield'),
      d.ativa ? botao('Desligar…', { icone: 'shield', variante: 'fantasma', on: { click: () => desligarDuasEtapas() } }) : botao('Ligar…', { icone: 'shield-check', variante: 'primario', on: { click: () => ligarDuasEtapas(acaoConta, reler) } })),
      d.ativa && d.recuperacao_restantes <= 2 ? el('p', { class: 'peq', 'data-estado': 'pendente', style: 'padding:0 16px 8px', text: `${d.recuperacao_restantes === 1 ? 'Resta' : 'Restam'} ${plural(d.recuperacao_restantes, 'código')} de recuperação. Para gerar novos, desligue e ligue de novo (o aplicativo ganha uma chave nova).` }) : null);
    const aps = sg.aparelhos || [];
    // Itens 327 e 328 (LíderHub: "Último acesso: ontem · IP", [Desconectar] por linha e [Sair dos outros aparelhos] no
    // cabeçalho da seção): o aparelho atual só com o selo; os outros com [Desconectar].
    const outros = aps.filter((a) => !a.atual).length;
    const aparelhos = secaoAjuste('Aparelhos conectados', 'Onde a sua conta está aberta agora. A sessão dura 12 horas; reiniciar o servidor do escritório desconecta todos.',
      ...aps.map((a) => linhaValor(/Android|iPhone/.test(a.aparelho) ? 'smartphone' : 'monitor', a.aparelho,
        el('span', { 'data-aparelho': '' }, a.atual ? selo('Este aparelho', 'assinado', 'check') : null,
          el('span', { class: 'peq suave' }, a.atual ? ' usando agora' : ' último uso ', a.atual ? null : el('time', { datetime: a.ultimo, title: dataHoraCompleta(a.ultimo), text: haQuantoTempo(a.ultimo) }),
            a.ip ? ` · IP ${a.ip}` : '', ' · entrou ', el('time', { datetime: a.criada, title: dataHoraCompleta(a.criada), text: haQuantoTempo(a.criada) }))),
        a.atual ? null : el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-perigo-texto': '', 'aria-label': `Desconectar ${a.aparelho}`,
          on: { click: () => acaoConta({ acao: 'conta_desconectar', id: a.id }).then(reler).catch((e) => avisar(`Não deu: ${e.message}`, null, null, true)) } }, 'Desconectar'))));
    const meta = aparelhos.querySelector('[data-slot="settings-section-meta"]');
    meta.setAttribute('data-com-acao', '');
    meta.replaceChildren(el('div', {}, ...meta.childNodes), botao('Sair dos outros aparelhos', { icone: 'log-out', variante: 'contorno', disabled: outros === 0,
      on: { click: () => acaoConta({ acao: 'conta_sair_outros' }).then(reler).catch((e) => avisar(`Não deu: ${e.message}`, null, null, true)) } }));
    const n = sg.codigos_senha || 0;
    const senha = secaoAjuste('Recuperar a senha', 'Se esquecer a senha, um código de recuperação troca por uma nova na tela de entrada ("Esqueci minha senha"). O painel não envia e-mail nem SMS. Não desliga a verificação em duas etapas.',
      linhaValor('key-round', 'Códigos guardados', n ? el('span', {}, selo(plural(n, 'código'), n <= 2 ? 'pendente' : 'assinado', 'key-round')) : selo('Nenhum', 'pendente', 'triangle-exclamation-point'),
        botao(n ? 'Gerar novos…' : 'Gerar códigos…', { icone: 'key-round', variante: n ? 'contorno' : 'primario', on: { click: () => gerarCodigosDeSenha(acaoConta, reler) } })),
      n ? null : el('p', { class: 'peq', 'data-estado': 'pendente', style: 'padding:0 16px 8px', text: 'Sem códigos, só outra advogada ou o terminal do computador do escritório redefinem a sua senha.' }));
    return [senha, duas, aparelhos];
  }
  /** Códigos para recuperar a senha: pede a senha atual e mostra os códigos uma vez. */
  function gerarCodigosDeSenha(acaoConta, reler) {
    const atual = el('input', { type: 'password', autocomplete: 'current-password', maxlength: '200', required: true });
    const erroEl = el('p', { class: 'peq', 'data-estado': 'urgente', role: 'alert', hidden: true });
    const gerar = el('button', { slot: 'button', type: 'submit', 'data-variante': 'primario' }, icone('key-round'), 'Gerar códigos');
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'cs-t' });
    const form = el('form', { on: { submit: async (e) => {
      e.preventDefault(); gerar.disabled = true; erroEl.hidden = true;
      try {
        const r = await acaoConta({ acao: 'conta_codigos_senha', senha: atual.value });
        d.close(); mostrarCodigosDeRecuperacao(r.codigos || [], reler, 'senha');
      } catch (x) { erroEl.textContent = x.message; erroEl.hidden = false; gerar.disabled = false; atual.select(); }
    } } },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'cs-t', text: 'Gerar códigos de recuperação da senha' }),
        el('p', { text: 'São 8 códigos de uso único. Os que você tinha deixam de valer.' }), campo('Sua senha atual', atual), erroEl),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => d.close() } }, 'Cancelar'), gerar));
    d.append(form);
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal(); atual.focus();
  }
  /** Ligar: 1) chave para o aplicativo; 2) o primeiro código confirma; 3) os códigos de recuperação, uma vez. */
  async function ligarDuasEtapas(acaoConta, reler) {
    let ini;
    try { ini = await acaoConta({ acao: 'conta_duas_etapas_iniciar' }); } catch (e) { avisar(`Não deu: ${e.message}`, null, null, true); return; }
    const codigo = el('input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '\\d{6}', required: true, placeholder: '000000', style: 'font-size:1.4em;letter-spacing:.3em;max-width:10em' });
    const erroEl = el('p', { class: 'peq', 'data-estado': 'urgente', role: 'alert', hidden: true });
    const corpo = el('div', { slot: 'dialog-corpo' },
      el('h2', { id: 'de-t', text: 'Ligar a verificação em duas etapas' }),
      el('p', { text: '1. No aplicativo autenticador, toque em adicionar conta e escolha "Inserir chave de configuração" (ou "Digitar chave").' }),
      el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, el('code', { style: 'font-size:1.1em;padding:6px 10px;border:1px solid var(--borda);border-radius:var(--raio-p)', text: ini.chave }),
        botao('Copiar a chave', { icone: 'copy', variante: 'fantasma', on: { click: () => copiar(ini.chave.replace(/\s/g, ''), 'Chave copiada.') } })),
      el('p', { class: 'peq suave', text: 'Nome da conta: ADV. Tipo: baseado em tempo. Se o seu gerenciador de senhas aceita endereço otpauth://, copie o endereço completo.' }),
      botao('Copiar o endereço otpauth://', { icone: 'copy', variante: 'fantasma', on: { click: () => copiar(ini.endereco, 'Endereço copiado.') } }),
      campo('2. Digite o código de 6 dígitos que o aplicativo mostra', codigo), erroEl);
    const confirmar = el('button', { slot: 'button', type: 'button', 'data-variante': 'primario' }, icone('shield-check'), 'Confirmar e ligar');
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'de-t' }, corpo, el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => d.close() } }, 'Cancelar'), confirmar));
    confirmar.addEventListener('click', async () => {
      confirmar.disabled = true; erroEl.hidden = true;
      try {
        const r = await acaoConta({ acao: 'conta_duas_etapas_ativar', codigo: codigo.value.trim() });
        d.close(); mostrarCodigosDeRecuperacao(r.codigos || [], reler);
      } catch (e) { erroEl.textContent = e.message; erroEl.hidden = false; confirmar.disabled = false; codigo.select(); }
    });
    d.addEventListener('close', () => { d.remove(); reler(); });
    document.body.append(d); d.showModal(); codigo.focus();
  }
  function mostrarCodigosDeRecuperacao(codigos, reler, tipo = 'celular') {
    const daSenha = tipo === 'senha';
    const texto = `ADV · códigos de recuperação ${daSenha ? 'da SENHA' : 'do CELULAR (duas etapas)'} de ${SESSAO?.login || ''} (${dataBR(new Date().toISOString())})\nCada código vale uma vez, ${daSenha ? 'se você esquecer a senha' : 'se você estiver sem o celular'}.\n\n${codigos.join('\n')}\n`;
    const guardei = el('input', { type: 'checkbox' });
    const avisoMarcar = el('span', { slot: 'pendencia', 'aria-live': 'polite', text: 'Marque “Guardei os códigos” para concluir.' });
    const pronto = el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: true, on: { click: () => d.close() } }, icone('check'), 'Pronto');
    guardei.addEventListener('change', () => { pronto.disabled = !guardei.checked; avisoMarcar.textContent = guardei.checked ? '' : 'Marque “Guardei os códigos” para concluir.'; });
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rec-t' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'rec-t', text: daSenha ? 'Guarde os códigos de recuperação da senha' : 'Guarde os códigos de recuperação' }),
        el('p', { text: `${daSenha ? 'Se esquecer a senha, cada código serve uma vez em "Esqueci minha senha".' : 'Se perder o celular, cada código abre o painel uma vez.'} Eles não aparecem de novo: guarde num lugar seguro, fora do computador do escritório.` }),
        el('pre', { style: 'font-size:1.1em;line-height:1.7;padding:10px 14px;border:1px solid var(--borda);border-radius:var(--raio-p);user-select:all', text: codigos.join('\n') }),
        el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' },
          botao('Copiar', { icone: 'copy', variante: 'fantasma', on: { click: () => copiar(texto, 'Códigos copiados.') } }),
          botao('Baixar .txt', { icone: 'download', variante: 'fantasma', on: { click: () => { const a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: 'text/plain' })), download: daSenha ? 'adv-codigos-da-senha.txt' : 'adv-codigos-de-recuperacao.txt' }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } } })),
        el('label', { slot: 'checkbox-rotulo' }, guardei, 'Guardei os códigos')),
      el('div', { slot: 'dialog-pe' }, avisoMarcar, pronto));
    // Sem fechar por fora nem pelo Esc antes de marcar "Guardei": os códigos não voltam.
    d.addEventListener('cancel', (e) => { if (!guardei.checked) { e.preventDefault(); avisar('Guarde os códigos e marque "Guardei" antes de fechar: eles não aparecem de novo.'); } });
    d.addEventListener('close', () => { d.remove(); reler(); });
    document.body.append(d); d.showModal();
  }
  function desligarDuasEtapas() {
    const codigo = el('input', { autocomplete: 'one-time-code', maxlength: '11', required: true, placeholder: 'código do aplicativo ou de recuperação' });
    dialogo({ titulo: 'Desligar a verificação em duas etapas?', descricao: 'Para confirmar que é você, digite o código atual do aplicativo (ou um código de recuperação). Depois, o login pede só a senha.', confirmar: 'Desligar',
      campos: [campo('Código', codigo)], comando: () => 'no painel: Minha conta › Verificação em duas etapas',
      pedido: () => { E.seguranca = undefined; return { acao: 'conta_duas_etapas_desligar', codigo: codigo.value.trim() }; } });
  }
  function telaConfigSobre() {
    return paginaAjuste('Sobre o painel', 'Versão e de onde vêm os dados.',
      secaoAjuste('Versão', null,
        linhaAjuste('cpu', 'Servidor (ligado com)', VERSAO || (MODO_API ? '—' : 'protótipo'), null),
        MODO_API ? linhaAjuste('monitor', 'Tela (arquivos do plugin)', VERSAO_ARQUIVOS || '—', null) : null,
        // Item 312: o plugin mudou com o servidor ligado; a tela é a nova, o servidor ainda roda a anterior.
        MODO_API && VERSAO && VERSAO_ARQUIVOS && VERSAO !== VERSAO_ARQUIVOS ? el('div', { slot: 'aviso-conectar', role: 'note', 'data-versao-diferente': '' }, icone('refresh-cw'),
          el('div', {}, el('strong', { text: `O painel foi atualizado para ${VERSAO_ARQUIVOS}: religue o servidor` }),
            el('p', { class: 'peq', text: `O servidor ainda roda a ${VERSAO}. No computador do escritório, feche o painel e abra de novo pelo /adv (ou rode adv servidor parar e depois adv servidor). Até lá, algumas telas novas podem não ter dados.` }))) : null,
        linhaAjuste('refresh-cw', 'Última leitura', D.atualizado_em ? `${dataBR(D.atualizado_em)} ${new Date(D.atualizado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '', null)),
      secaoAjuste('Dados', 'O painel lê só pelo adv (nunca os arquivos direto) e grava só pela lista fechada de ações, cada uma um comando adv.',
        linhaAjuste('folder-open', 'Pasta do escritório', D.config?.escritorio || '', null),
        linhaAjuste('lock', 'Guardado no navegador', 'visualizações, filtros salvos, alertas, notificações e colunas (só referências, sem texto de cliente)', null)),
      secaoAjuste('Atalhos', null, el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('type'), 'Teclado'), el('div', { slot: 'settings-row-valor', class: 'suave', text: 'aperte ? em qualquer tela' }), el('span'))));
  }
