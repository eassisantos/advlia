  function painelContato(c) {
    const k = caso(c.caso);
    const linha = (rot, ic, valor) => el('div', { slot: 'panel-row' }, el('span', {}, icone(ic), rot), el('span', {}, valor));
    const alcaWA = el('div', { slot: 'inbox-painel-alca', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Ajustar largura do resumo do caso', title: 'Arraste para ajustar a largura · Clique duplo volta ao padrão (340 px)',
      on: {
        dblclick: () => { try { localStorage.removeItem('adv-inbox-painel-largura'); } catch {} p.closest('[data-slot="inbox-shell"]')?.style.setProperty('--painel-wa', '340px'); },
        pointerdown: (e) => {
          e.preventDefault();
          const sh = p.closest('[data-slot="inbox-shell"]');
          if (!sh) return;
          const iniX = e.clientX;
          const iniW = p.getBoundingClientRect().width || larguraPainelWA();
          let ult = iniW;
          document.documentElement.setAttribute('data-lia-arrastando', '');
          const mover = (ev) => { ult = Math.max(300, Math.min(560, Math.round(iniW + (iniX - ev.clientX)))); sh.style.setProperty('--painel-wa', `${ult}px`); };
          const soltar = () => {
            document.documentElement.removeAttribute('data-lia-arrastando');
            window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar);
            try { localStorage.setItem('adv-inbox-painel-largura', String(ult)); } catch {}
          };
          window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar);
        },
      } });
    const p = el('aside', { slot: 'contact-panel', 'aria-label': 'Resumo do caso' },
      alcaWA,
      el('div', { slot: 'panel-header' }, avatar(c.nome), el('div', {}, el('strong', {}, ...fict(c.nome)), el('div', { class: 'peq suave', text: k ? k.id : 'sem caso aberto' })),
        el('span', { class: 'espaco' }), botao('Fechar resumo', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => {
          if (window.innerWidth <= 1280) E.painelAberto = false;
          else { E.painelWAOculto = true; try { localStorage.setItem('adv-inbox-painel-oculto', '1'); } catch {} }
          conteudo(rota());
        } } })),
      el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Atendimento' }),
        linha('Fase', 'milestone', N.FASES_WA[c.fase] || c.fase),
        linha('Situação', 'user-check', c.estado === 'ia' ? 'com a assistente' : c.estado === 'equipe' ? `com ${semFict(c.com)}` : 'esperando uma pessoa'),
        c.motivo ? linha('Motivo', 'hand', N.MOTIVOS[c.motivo] || c.motivo) : null,
        linha('Origem', 'megaphone', c.origem || 'WhatsApp do escritório'),
        linha('Última', 'clock', c.ultima)),
      reguaAssistente(c), secaoFechamento(c));
    // Item 221: telefone com copiar, só para quem vê o número inteiro (a advogada); vem da ficha do caso.
    if (MODO_API && k && !k.detalhe) carregar(`caso:${k.id}`, `/api/caso?id=${encodeURIComponent(k.id)}`, (r) => { k.detalhe = r; });
    const tel = k?.detalhe?.dados?.cliente?.telefone || '';
    if (tel) p.querySelector('[data-slot="panel-section"]')?.append(linha('Telefone', 'phone', el('span', { class: 'linha' }, el('span', { text: tel }), telefoneComCopiar(k.detalhe))));
    if (k) {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Caso' }),
        linha('Benefício', 'briefcase', nomeBeneficio(k.beneficio)),
        linha('Etapa', 'square-kanban', `${nomeEtapa(k.etapa)} · ${k.fase}`),
        linha('Próxima ação', 'clock', k.proxima_acao?.descricao ? `${k.proxima_acao.descricao} (${quando(k.proxima_acao.data)})` : '—'),
        k.prazo ? linha('Prazo', 'hourglass', selo(`${quando(k.prazo.data)}: ${k.prazo.descricao}`, k.prazo.nivel === 'urgente' ? 'urgente' : null)) : null,
        k.documentos_pendentes?.length ? linha('Faltam', 'files', k.documentos_pendentes.join('; ')) : null,
        k.documento_novo ? linha('Chegaram', 'file-plus', selo(`${k.documento_novo} documento${k.documento_novo > 1 ? 's' : ''} para organizar`, 'novo')) : null,
        el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/casos/${encodeURIComponent(k.id)}/documentos`, style: 'justify-self:start' }, icone('files'), 'Documentos do caso'),
        el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}`, style: 'justify-self:start' }, icone('folder-open'), 'Abrir caso')),
      el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Resumo' }),
        el('p', { class: 'peq', text: resumo(k) })));
      // Item 225: a mesma pessoa com mais de um caso (pelo telefone do cadastro): etapa, há quanto tempo parado e abrir.
      const outros = (c.casos || []).filter((id) => id !== k.id).map(caso).filter(Boolean);
      if (outros.length) p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: `Outros casos desta pessoa (${outros.length})` }),
        el('ul', { slot: 'lista-linhas' }, outros.map((o) => el('li', {}, icone('folder-open'), el('div', { style: 'flex:1;min-width:0' }, el('div', {}, ...fict(o.apelido)),
          el('div', { class: 'peq suave', text: `${nomeEtapa(o.etapa)} · parado há ${emDias(o.parado_dias || 0)}` })),
          el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/casos/${encodeURIComponent(o.id)}` }, 'Abrir o caso'))))));
    } else {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Caso' }),
        el('p', { class: 'peq suave', text: 'Ainda sem caso. Abra quando a consulta confirmar o benefício.' }),
        botao('Novo caso', { escrita: true, icone: 'plus', on: { click: () => novoCaso('contato', { contato: c }) } })));
    }
    // Abas do resumo do contato (itens 52 e 53, LíderHub: Contexto · Histórico · Log): Atendimento · Caso · Registro.
    const secoesP = [...p.children].filter((x) => x.matches('section'));
    const grupos = { atendimento: secoesP.slice(0, 3), caso: secoesP.slice(3) }; // Atendimento, régua e Fechamento (Lote 4)
    const registro = (c.mensagens || []).filter((m) => m.tipo === 'sistema' || m.tipo === 'nota');
    const abaP = ['atendimento', 'caso', 'registro'].includes(E.abaContato) ? E.abaContato : 'atendimento';
    const abasP = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do resumo', style: 'position:static;padding:0 8px' }, [['atendimento', 'Atendimento'], ['caso', 'Caso'], ['registro', 'Registro']].map(([a, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === abaP), on: { click: () => { E.abaContato = a; conteudo(rota()); } } }, t, a === 'registro' && registro.length ? el('span', {}, ' ', contagem(registro.length)) : null)));
    for (const [g, l] of Object.entries(grupos)) for (const x of l) x.hidden = g !== abaP;
    p.children[0].after(abasP);
    // Apagar a pedido da pessoa (LGPD; decisão do dono, 03/12/2026): só a advogada; o caso, se existe, fica.
    if (abaP === 'atendimento') p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Privacidade' }),
      el('p', { class: 'peq suave', text: 'Se a pessoa pedir para apagar os dados, apague aqui: conversa, ficha e documentos recebidos.' }),
      botao('Apagar contato…', { escrita: true, advogada: true, variante: 'fantasma', icone: 'trash', on: { click: () => apagarContato(c, k) } })));
    if (abaP === 'registro') {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Registro do atendimento' }),
        !c.mensagens ? esqueleto('Lendo a conversa…', 3)
          : registro.length ? el('ol', { slot: 'timeline' }, [...registro].reverse().map((m) => el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: m.hora }), el('b', { 'aria-hidden': 'true' }),
            el('div', {}, el('div', { class: 'linha' }, icone(m.tipo === 'nota' ? 'sticky-note' : 'info'), m.tipo === 'nota' ? 'Nota interna' : m.texto), m.tipo === 'nota' ? el('div', { class: 'peq suave', text: `${semFict(m.autor)}` }) : null))))
            : el('p', { class: 'peq suave', text: 'Sem passagens, notas nem eventos registrados nesta conversa.' })));
    }
    return p;
  }
  /**
   * Fechamento pela conversa (Lote 4 do plano dos dois WhatsApps): mudar a fase (equipe e advogada) e, só a advogada,
   * aprovar a proposta individual ou a mensagem do contrato. Duas etapas: o servidor mostra o texto e o hash; a
   * aprovação vai com esse hash. O serviço envia com a janela de 24 h aberta; o painel não envia.
   */
  function secaoFechamento(c) {
    const fase = () => {
      const sel = el('select', { required: true }, Object.entries(N.FASES_WA).map(([v, n]) => el('option', { value: v, selected: v === c.fase || null }, n)));
      dialogo({ titulo: 'Mudar a fase da conversa', descricao: 'A fase muda o que a assistente faz (por exemplo, "cliente": conta o andamento pelo caso). Fica registrado quem mudou.',
        campos: [campo('Fase', sel)], confirmar: 'Mudar fase',
        comando: () => `adv whatsapp fase --contato ${c.id} --fase ${sel.value} --por "<seu nome>"`,
        pedido: () => ({ acao: 'whatsapp_fase', contato: c.id, fase: sel.value }) });
    };
    const aprovar = (tipo) => {
      const nome = tipo === 'proposta' ? 'proposta' : 'mensagem do contrato';
      const ta = el('textarea', { required: true, rows: 9, maxlength: 4000, placeholder: tipo === 'proposta' ? 'Honorários e condições, como o cliente vai ler.' : 'Ex.: o contrato chegou no link de assinatura; confira os dados e assine pelo celular.' });
      dialogo({ titulo: tipo === 'proposta' ? 'Proposta para esta pessoa' : 'Mensagem do contrato', rascunho: `aprovar:${tipo}:${c.id}`,
        descricao: `A assistente repete a ${nome} sem mudar uma palavra. Sem promessa de resultado nem de prazo (o adv recusa).`,
        campos: [campo('Texto', ta)], confirmar: 'Conferir…',
        comando: () => `adv whatsapp aprovar --contato ${c.id} --${tipo} - --por "<seu nome>"`,
        pedido: () => ({ acao: 'whatsapp_aprovar', contato: c.id, tipo, texto: ta.value, previa: true }),
        depois: (r) => {
          const pr = r?.resultado;
          if (!pr?.previa) return;
          dialogo({ titulo: `Aprovar a ${nome}?`, confirmar: 'Aprovar e pôr na fila',
            descricao: 'É este texto, exatamente, que vai ao cliente quando a janela de 24 h estiver aberta. Mudou alguma coisa? Cancele e escreva de novo.',
            campos: [el('pre', { class: 'peq', style: 'white-space:pre-wrap;max-height:40vh;overflow:auto', text: pr.texto }), el('p', { class: 'peq suave', text: `SHA-256 ${pr.sha256.slice(0, 12)}…` })],
            comando: () => `adv whatsapp aprovar --contato ${c.id} --${tipo} - --hash ${pr.sha256} --por "<seu nome>"`,
            pedido: () => ({ acao: 'whatsapp_aprovar', contato: c.id, tipo, texto: pr.texto, hash: pr.sha256 }) });
        } });
    };
    return el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Fechamento' }),
      c.motivo === 'preparar_contrato' ? el('p', { class: 'peq', 'data-estado': 'pendente', text: 'Aceitou a proposta e mandou os dados: preparar o contrato (pacote na ficha do caso).' }) : null,
      el('div', { class: 'linha', style: 'flex-wrap:wrap;gap:6px' },
        botao('Mudar fase…', { escrita: true, variante: 'contorno', icone: 'milestone', on: { click: fase } }),
        botao('Proposta…', { escrita: true, advogada: true, variante: 'contorno', icone: 'file-pen-line', on: { click: () => aprovar('proposta') } }),
        botao('Mensagem do contrato…', { escrita: true, advogada: true, variante: 'contorno', icone: 'stamp', on: { click: () => aprovar('contrato') } })));
  }
  /**
   * Apagar um contato a pedido (referencias/whatsapp.md, "Apagar um contato"): primeiro a prévia do que sai (o adv conta),
   * depois a palavra APAGAR digitada. Não há desfazer; o caso, se existe, fica com uma anotação.
   */
  async function apagarContato(c, k) {
    if (!MODO_API) return fazer(`adv whatsapp apagar --contato ${c.id} --confirmar --por "<seu nome>"`);
    let pr;
    try { pr = (await api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify({ acao: 'contato_apagar', contato: c.id, previa: true }) })).resultado; }
    catch (e) { avisar(`Não consegui ler o contato: ${e.message}`, null, null, true); return; }
    const conf = el('input', { required: true, pattern: '[Aa][Pp][Aa][Gg][Aa][Rr]', autocomplete: 'off', placeholder: 'APAGAR', 'aria-describedby': 'apagar-ajuda' });
    const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;
    dialogo({
      titulo: `Apagar ${semFict(c.nome) || 'o contato'}?`, perigo: true, confirmar: 'Apagar de vez',
      descricao: 'Use quando a pessoa pedir para apagar os dados dela (LGPD). Não tem desfazer.',
      campos: [
        el('ul', { class: 'peq', style: 'display:grid;gap:4px;padding-left:18px;list-style:disc' },
          el('li', { text: `${n(pr.mensagens, 'mensagem', 'mensagens')} da conversa e a ficha do atendimento` }),
          el('li', { text: `${n(pr.documentos, 'documento recebido', 'documentos recebidos')} antes de existir caso` }),
          pr.envios_pendentes ? el('li', { text: `${n(pr.envios_pendentes, 'mensagem na fila', 'mensagens na fila')} de envio (não sai mais)` }) : null,
          pr.na_fila ? el('li', { text: 'a entrada na fila de atendimento' }) : null),
        pr.caso_mantido ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `O caso ${k ? semFict(k.apelido) : ''} fica: a guarda do caso é obrigação do escritório. Ele ganha uma anotação do pedido.` }) : null,
        el('p', { class: 'peq suave', text: 'Depois, apague também a conversa no aplicativo do WhatsApp do escritório: o painel não mexe no celular.' }),
        campo('Para confirmar, digite APAGAR', conf),
        el('span', { id: 'apagar-ajuda', class: 'sr', text: 'Digite a palavra APAGAR para liberar o botão.' })],
      comando: () => `adv whatsapp apagar --contato ${c.id} --confirmar --por "<seu nome>"`,
      pedido: () => ({ acao: 'contato_apagar', contato: c.id, confirmacao: conf.value }),
    });
  }
