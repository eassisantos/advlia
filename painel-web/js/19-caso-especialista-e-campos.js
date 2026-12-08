  function conversaEspecialista(k, eq, agenteFixo = '') {
    // Guardado por caso (o painel relido troca os objetos dos casos; a conversa e o texto digitado continuam).
    // Da Equipe de IA vem com o especialista escolhido: guardado à parte, com ele já selecionado.
    const chave = agenteFixo ? `${k.id}|${agenteFixo}` : k.id;
    if (CHATS.has(chave)) return CHATS.get(chave);
    const st = { conversa: null, agente: agenteFixo || eq?.frentes?.find((f) => f.situacao === 'agora')?.agentes[0] || 'triagem', timer: null, historico: null };
    const no = el('section', { slot: 'esp-chat', 'aria-label': 'Conversar com um especialista' });
    CHATS.set(chave, no);
    const podeFalar = MODO_API && EXECUTOR?.ligado && SESSAO?.papel === 'advogada';
    const motivo = !MODO_API ? 'No protótipo nada roda. No servidor ligado com --executor, a advogada conversa com o especialista aqui.'
      : !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.'
        : SESSAO?.papel !== 'advogada' ? 'Só a advogada conversa com a equipe (gasta). Você vê o histórico.' : '';
    const seg = (ms) => (ms == null ? '' : ms < 60000 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.round(ms / 60000)} min`);
    const proposta = (txt) => (String(txt).match(/Proposta de pedido:\s*(.+)$/im) || [])[1]?.trim() || '';
    const caixa = el('textarea', { rows: 2, maxlength: 2000, placeholder: `Pergunte ao especialista sobre ${agenteFixo ? `o caso de ${semFict(k.apelido)}` : 'este caso'} (Enter envia, Shift+Enter quebra a linha)`, 'aria-label': `Pergunta ao especialista sobre o caso de ${semFict(k.apelido)}`, disabled: !podeFalar,
      on: { keydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } } } });
    const btEnviar = el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: !podeFalar, title: motivo || 'Enviar', on: { click: () => enviar() } }, icone('send'), 'Enviar');
    const seletor = el('select', { slot: 'select', 'aria-label': 'Especialista', on: { change: (e) => { st.agente = e.target.value; } } },
      AGENTES_EQUIPE.map(([a, t, o]) => el('option', { value: a, text: `${t}: ${o}`, selected: a === st.agente })));
    const fio = el('div', { slot: 'esp-fio', 'aria-live': 'polite' });
    const cab = el('header', { slot: 'esp-cab' });
    const turno = (t) => {
      const rodando = ['na_fila', 'rodando'].includes(t.estado);
      const prop = t.resposta ? proposta(t.resposta) : '';
      return el('div', { slot: 'esp-turno' },
        el('div', { slot: 'esp-pergunta' }, el('p', { text: t.pergunta })),
        el('div', { slot: 'esp-resposta', 'data-estado': t.estado },
          rodando ? el('p', { class: 'suave' }, icone('loader-circle'), t.estado === 'na_fila' ? ' Na fila…' : ` Pensando… ${t.consultas ? `${t.consultas} consulta${t.consultas > 1 ? 's' : ''}` : ''}`)
            : t.resposta ? el('div', { slot: 'esp-texto' }, markdownLia(prop ? t.resposta.replace(/\n*\s*Proposta de pedido:[\s\S]*$/i, '').trim() : t.resposta))
              : el('p', { 'data-estado': 'urgente', text: t.erro || 'Sem resposta.' }),
          !rodando ? el('div', { slot: 'esp-rodape' },
            el('button', { type: 'button', slot: 'esp-pensou', 'aria-expanded': 'false', on: { click: (e) => detalhes(e.currentTarget, t.execucao) } }, icone('chevron-right'),
              `Pensou por ${seg(t.duracao_ms) || '—'} · ${t.consultas} consulta${t.consultas === 1 ? '' : 's'}${t.custo_usd != null ? ` · ${usd(t.custo_usd)}` : ''}`),
            el('span', { class: 'espaco' }),
            t.resposta ? botao('Copiar', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(t.resposta, 'Resposta copiada (Markdown).') } }) : null) : null,
          prop ? el('div', { slot: 'esp-proposta' }, el('div', {}, el('strong', { text: 'Proposta de pedido' }), el('p', { text: prop })),
            botao('Pôr na fila…', { variante: 'primario', icone: 'list-plus', on: { click: () => pedirEquipe(k, eq?.metodo || 'caso-completo', st.conversa?.agente, { modo: 'agente', texto: prop }) } })) : null));
    };
    async function detalhes(bt, id) {
      const aberto = bt.getAttribute('aria-expanded') === 'true';
      bt.setAttribute('aria-expanded', String(!aberto));
      const velho = bt.parentElement.querySelector('[data-slot="esp-passos"]');
      if (velho) velho.remove();
      if (aberto) return;
      try {
        const r = await api(`/api/execucao?id=${encodeURIComponent(id)}`);
        const passos = r.eventos.filter((e) => e.tipo === 'ferramenta' || e.tipo === 'recusa').map((e) => el('li', { 'data-tipo': e.tipo }, e.tipo === 'recusa' ? `Recusado: ${e.texto}` : `${e.nome}${e.resumo ? `: ${e.resumo}` : ''}`));
        bt.parentElement.append(el('ol', { slot: 'esp-passos' }, passos.length ? passos : [el('li', { text: 'Respondeu sem consultar nada.' })]));
      } catch (err) { avisar(`Não consegui ler: ${err.message}`, null, null, true); }
    }
    function desenhar() {
      const c = st.conversa;
      // replaceChildren (nativo) escreveria "null" na tela; el() é quem ignora null.
      cab.replaceChildren(...[
        el('div', {}, el('h3', { text: agenteFixo ? (c ? 'Conversa' : 'Pergunte sobre o caso') : 'Conversar com um especialista' }),
          el('div', { class: 'peq suave', text: c ? `${NOMES_ESPECIALISTA[c.agente] || c.agente} · ${c.turnos.length} pergunta${c.turnos.length === 1 ? '' : 's'}` : agenteFixo ? 'A resposta aparece aqui.' : 'Ele lê o caso e responde; não grava nada. O que precisar ser feito volta como proposta de pedido.' })),
        el('span', { class: 'espaco' }),
        c ? botao('Nova conversa', { variante: 'fantasma', icone: 'plus', on: { click: () => { pararLeitura(); st.conversa = null; desenhar(); } } }) : null,
        MODO_API ? botao('Histórico', { variante: 'fantasma', icone: 'list', on: { click: (e) => historico(e.currentTarget) } }) : null].filter(Boolean));
      fio.replaceChildren(...(c ? c.turnos.map(turno) : agenteFixo ? [] : [el('label', { slot: 'esp-escolha' }, el('span', { text: 'Especialista' }), seletor)]));
      const rodando = c?.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
      caixa.disabled = !podeFalar || rodando; btEnviar.disabled = !podeFalar || rodando;
      fio.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
    }
    const pararLeitura = () => { clearTimeout(st.timer); st.timer = null; };
    async function ler(id) {
      pararLeitura();
      try {
        st.conversa = await api(`/api/especialista/conversa?id=${encodeURIComponent(id)}`);
        desenhar();
        if (st.conversa.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado)) && no.isConnected) st.timer = setTimeout(() => ler(id), 1500);
      } catch (err) { avisar(`Não consegui ler a conversa: ${err.message}`, null, null, true); }
    }
    async function enviar() {
      const msg = caixa.value.trim();
      if (!msg || !podeFalar) return;
      caixa.disabled = true; btEnviar.disabled = true;
      try {
        const r = await api('/api/especialista/perguntar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' },
          body: JSON.stringify(st.conversa ? { conversa: st.conversa.id, mensagem: msg } : { caso: k.id, agente: st.agente, mensagem: msg }) });
        caixa.value = '';
        st.conversa = r.conversa; desenhar(); ler(r.conversa.id);
      } catch (err) { avisar(`Não enviou: ${err.message}`, null, null, true); caixa.disabled = false; btEnviar.disabled = false; }
    }
    async function historico(bt) {
      document.querySelector('[data-slot="esp-historico"]')?.remove();
      const pop = el('div', { slot: 'esp-historico', popover: 'auto', role: 'dialog', 'aria-label': 'Conversas deste caso' });
      // Dentro do painel do caso: fora dele (diálogo modal) a lista não receberia clique.
      (no.closest('dialog') || document.body).append(pop);
      try {
        const r = await api(`/api/especialista/conversas?caso=${encodeURIComponent(k.id)}`);
        const dt = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        pop.replaceChildren(el('strong', { text: 'Conversas deste caso' }), r.conversas.length ? el('ul', {}, r.conversas.map((c) => el('li', {},
          el('button', { type: 'button', on: { click: () => { pop.hidePopover(); ler(c.id); } } },
            el('strong', { text: NOMES_ESPECIALISTA[c.agente] || c.agente }), el('span', { class: 'peq', text: c.primeira }),
            el('span', { class: 'peq suave', text: `${semFict(c.por)} · ${dt(c.criada_em)} · ${c.perguntas} pergunta${c.perguntas === 1 ? '' : 's'}` }))))) : el('p', { class: 'peq suave', text: 'Nenhuma conversa ainda.' }));
      } catch (err) { pop.replaceChildren(el('p', { text: `Não consegui ler: ${err.message}` })); }
      const r = bt.getBoundingClientRect();
      Object.assign(pop.style, { position: 'fixed', top: `${r.bottom + 4}px`, left: `${Math.max(8, r.right - 360)}px`, margin: 0 });
      pop.showPopover();
    }
    no.append(cab, fio, el('div', { slot: 'esp-composer' }, caixa, btEnviar), ...(motivo ? [el('p', { class: 'peq suave', text: motivo })] : []));
    desenhar();
    return no;
  }
  /** Coluna de campos do caso aberto (296 px): ações no topo e uma linha por campo, rótulo com ícone à esquerda. */
  /** Na gaveta, o valor vira o mesmo botão da célula da Lista (caso encerrado não muda). */
  /**
   * Item 205 (LíderHub: linha de meta do contato): abaixo do nome, há quanto tempo o caso existe, a última movimentação e
   * de onde veio. O id continua em Detalhes.
   */
  function metaDoCaso(k, ct) {
    const x = k.detalhe;
    const datas = [x?.anotacoes?.[0]?.data, ...(x?.historico || []).map((h) => h.data), ...(x?.edicoes || []).map((h) => String(h.em || '').slice(0, 10)), k.parado_dias != null ? somaDias(HOJE, -(k.parado_dias || 0)) : ''].filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d || '')).map((d) => d.slice(0, 10)).sort();
    const ultima = datas.at(-1);
    const origem = ct ? 'veio pelo WhatsApp' : x?.dados?.cliente?.origem && !/^preenchido$|^•/.test(x.dados.cliente.origem) ? `veio de ${x.dados.cliente.origem}` : '';
    const partes = [nomeBeneficio(k.beneficio), k.criado_em ? `aberto há ${emDias(Math.max(0, -diasAte(k.criado_em.slice(0, 10))))}` : '',
      ultima ? (ultima === HOJE ? 'movimentado hoje' : `última movimentação há ${emDias(-diasAte(ultima))}`) : '', origem].filter(Boolean);
    return el('div', { slot: 'sheet-meta', class: 'peq suave', title: [partes.slice(2).join(' · '), k.criado_em ? `Aberto em ${dataBR(k.criado_em)}` : '', ultima ? `Última movimentação em ${dataBR(ultima)} (anotação, etapa ou edição)` : '', `Fase ${k.fase === 'judicial' ? 'judicial' : 'administrativa'}`].filter(Boolean).join(' · ') },
      // Celular (item 294): a primeira linha basta (benefício · há N dias); o resto fica na dica e na tela larga.
      el('span', { slot: 'meta-curta', text: partes.slice(0, 2).join(' · ') }), partes.length > 2 ? el('span', { slot: 'meta-resto', text: ` · ${partes.slice(2).join(' · ')}` }) : null);
  }
  /** Item 206 (LíderHub: Destaques 2×2): quatro cartões, cada um leva à aba dele. */
  function destaquesDoCaso(k) {
    const ct = D.contatos.find((c) => c.caso === k.id);
    const x = k.detalhe;
    const faltam = x ? x.documentos.faltam.length : k.documentos_pendentes?.length || 0;
    const novos = x ? x.documentos.a_organizar.length : k.documento_novo || 0;
    const ap = pendentes().find((a) => a.caso === k.id && a.tipo === 'contrato');
    const cartao = (href, ic, titulo, valor, sub, estado) => el('a', { slot: 'caso-destaque', href, 'data-estado': estado || null }, el('span', { slot: 'caso-destaque-titulo' }, icone(ic), titulo), el('strong', { text: valor }), el('span', { class: 'peq suave', text: sub }));
    const base = `#/casos/${encodeURIComponent(k.id)}`;
    return el('div', { slot: 'caso-destaques', role: 'list', 'aria-label': 'Destaques do caso' },
      cartao(ct ? `#/atendimento/todas/${encodeURIComponent(ct.id)}` : `${base}/linha`, 'message-circle', 'Última conversa do WhatsApp', ct ? ct.ultima || '—' : 'Sem conversa',
        ct ? (ct.ultima_entrada && ct.ultima_entrada > (ct.ultima_saida || '') ? 'a pessoa escreveu por último' : 'o escritório respondeu por último') : 'Nenhum contato ligado ao caso', ct && ct.ultima_entrada > (ct.ultima_saida || '') ? 'pendente' : null),
      cartao(`${base}/documentos`, 'files', 'Documentos que faltam', faltam ? `${faltam} faltando` : 'Nada faltando', novos ? `${novos} novo${novos > 1 ? 's' : ''} para organizar` : 'pela lista do benefício', faltam ? 'pendente' : novos ? 'novo' : null),
      cartao(`${base}/contrato`, 'signature', 'Contrato e assinatura', k.assinatura === 'assinado' ? 'Assinado' : ap ? 'Esperando aprovação' : k.contrato?.pacote_aprovado_em ? 'Pacote aprovado' : 'Sem contrato',
        k.contrato?.assinado_em ? `em ${dataBR(k.contrato.assinado_em)}` : ap ? 'a advogada aprova o pacote' : 'gerado na etapa de contratação', ap ? 'pendente' : k.assinatura === 'assinado' ? 'assinado' : null));
  }
  /**
   * Item 210: Nota do caso, fixa na coluna (LíderHub: a nota amarela da ficha do contato). Clique para escrever; Enter
   * grava, Shift+Enter quebra a linha, Esc desiste (só a nota; a ficha continua aberta, item 211).
   */
  function notaDoCaso(k) {
    const x = k.detalhe;
    const atual = x?.nota?.texto || '';
    if (MODO_API && !x) return null;
    const editando = E.notaCasoEditando === k.id;
    if (!editando) {
      return el('button', { type: 'button', slot: 'nota-do-caso', 'data-vazia': !atual || null, title: 'Nota fixa do caso: fica à vista aqui e qualquer pessoa reescreve. As anotações datadas vão para a linha do tempo.', on: { click: () => { E.notaCasoEditando = k.id; conteudo(rota()); } } },
        el('span', { slot: 'nota-do-caso-titulo' }, icone('sticky-note'), 'Nota do caso'),
        el('span', { slot: 'nota-do-caso-texto', text: atual || 'Escreva o que todos precisam saber deste caso (fica fixo aqui).' }),
        x?.nota?.por ? el('span', { class: 'peq suave', text: `${semFict(x.nota.por)}${x.nota.em ? ` · ${dataBR(x.nota.em.slice(0, 10))}` : ''}` }) : null);
    }
    const ta = el('textarea', { slot: 'nota-do-caso-campo', maxlength: 1000, rows: 4, 'aria-label': 'Nota do caso', 'data-edicao-na-linha': '' }, atual);
    const sair = () => { E.notaCasoEditando = null; conteudo(rota()); };
    const gravarNota = () => {
      if (ta.value.trim() === atual.trim()) { sair(); return; }
      E.notaCasoEditando = null;
      fazer(`adv caso nota --caso casos/${k.id} --texto "…" --por "${D.usuario?.nome || ''}"`, { acao: 'caso_nota', caso: k.id, texto: ta.value.trim() }).then(() => { if (k.detalhe) k.detalhe.nota = ta.value.trim() ? { texto: ta.value.trim(), por: D.usuario?.nome || '', em: new Date().toISOString() } : null; }).catch(() => {});
    };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); sair(); }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); gravarNota(); }
    });
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
    return el('div', { slot: 'nota-do-caso', 'data-editando': '' }, el('span', { slot: 'nota-do-caso-titulo' }, icone('sticky-note'), 'Nota do caso'), ta,
      el('div', { class: 'linha peq suave', style: 'justify-content:space-between' }, el('span', { text: 'Enter grava · Shift+Enter quebra a linha · Esc desiste' }),
        el('span', { class: 'linha', style: 'gap:4px' }, botao('Cancelar', { variante: 'fantasma', on: { click: sair } }), botao('Gravar', { variante: 'primario', escrita: true, on: { click: gravarNota } }))));
  }
  /**
   * Item 209: campo vazio da lista fechada mostra "Adicionar …" e edita na linha (caso_campos, pelo papel: contrato só a
   * advogada). Enter grava, Esc desiste (item 211).
   */
  function valorNaLinha(k, grupo, campo, valor) {
    const rot = NOMES_CAMPOS[grupo]?.[campo] || campo;
    const pode = grupo !== 'contrato' || SESSAO?.papel === 'advogada' || !MODO_API;
    const chave = `${k.id}:${grupo}.${campo}`;
    if (E.campoNaLinha === chave) {
      const inp = el('input', { 'data-edicao-na-linha': '', 'aria-label': rot, maxlength: 300, value: '', type: CAMPOS_DATA_TELA.includes(campo) ? 'date' : campo === 'email' ? 'email' : campo === 'telefone' ? 'tel' : 'text' });
      const sair = () => { E.campoNaLinha = null; conteudo(rota()); };
      const gravarCampo = () => {
        const v = inp.value.trim();
        if (!v) { sair(); return; }
        E.campoNaLinha = null;
        fazer(`adv caso ${grupo} --caso casos/${k.id} --${campo} "…" --por "${D.usuario?.nome || ''}"`, { acao: 'caso_campos', caso: k.id, grupo, valores: { [campo]: v } }).then(() => { k.detalhe = null; }).catch(() => {});
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); sair(); } if (e.key === 'Enter') { e.preventDefault(); gravarCampo(); } });
      inp.addEventListener('blur', () => setTimeout(() => { if (E.campoNaLinha === chave && !inp.value.trim()) sair(); }, 120));
      requestAnimationFrame(() => inp.focus());
      return el('span', { slot: 'campo-na-linha' }, inp, botao('Gravar', { variante: 'primario', soIcone: true, icone: 'check', escrita: true, on: { mousedown: (e) => e.preventDefault(), click: gravarCampo } }));
    }
    const vazio = valor == null || valor === '';
    if (!vazio) return String(valor);
    return pode && k.etapa !== 'encerrado'
      ? el('button', { type: 'button', slot: 'adicionar-na-linha', on: { click: () => { E.campoNaLinha = chave; conteudo(rota()); } } }, icone('plus'), `Adicionar ${minuscula(rot)}`)
      : el('span', { class: 'suave', text: '—' });
  }
  /** Item 221: telefone com copiar; só quem vê o número inteiro (a advogada). A equipe vê os 2 últimos dígitos, sem copiar. */
  function telefoneComCopiar(x) {
    const t = x?.dados?.cliente?.telefone || '';
    if (!t || !x.dados_completos || /^•|^preenchido$/.test(t)) return null;
    return el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': 'Copiar o telefone', title: 'Copiar o telefone', on: { click: () => copiar(t, 'Telefone copiado.') } }, icone('copy'));
  }
  const editavelNaFolha = (k, rotulo, valor, abrir) => (k.etapa === 'encerrado' ? valor : celulaEditavel(rotulo, valor, abrir));
  function camposDoCaso(k, ct, aba) {
    const pa = k.proxima_acao || {};
    // Item 208: "Esconder vazios" guardado no navegador; a linha sem valor some (a dica diz isso).
    const esconder = E.esconderVazios ??= (() => { try { return localStorage.getItem('adv-caso-esconder-vazios') === '1'; } catch { return false; } })();
    const vazioNo = (v) => v == null || v === '' || (v instanceof Node && (v.dataset?.vazio != null || v.matches?.('[slot="adicionar-na-linha"], [data-slot="adicionar-na-linha"]')));
    const linha = (ic, rotulo, ...valor) => (esconder && valor.every(vazioNo) ? null : el('div', { slot: 'panel-row', 'data-campo-caso': rotulo }, el('dt', {}, icone(ic), rotulo), el('dd', {}, ...valor)));
    const nada = () => el('span', { class: 'suave', 'data-vazio': '', text: '—' });
    // Item 207: grupos recolhíveis (Caso, Datas, Pessoa, Detalhes); a escolha vale enquanto a página estiver aberta.
    E.gruposCasoFechados ??= new Set();
    const grupoCampos = (id, titulo, ...linhas) => {
      const itens = linhas.flat().filter(Boolean);
      if (!itens.length) return null;
      const g = el('details', { slot: 'sheet-grupo', open: !E.gruposCasoFechados.has(id) }, el('summary', { slot: 'sheet-secao-titulo' }, titulo, icone('chevron-down')), el('dl', {}, itens));
      g.addEventListener('toggle', () => { if (g.open) E.gruposCasoFechados.delete(id); else E.gruposCasoFechados.add(id); });
      return g;
    };
    const x = k.detalhe;
    const cli = x?.dados?.cliente || {};
    const PESSOA = [['telefone', 'phone'], ['email', 'mail'], ['cidade_uf', 'map-pin'], ['canal_preferido', 'message-circle'], ['origem', 'megaphone'], ['contato_confianca', 'users'], ['profissao', 'briefcase']];
    return el('aside', { slot: 'sheet-campos', 'aria-label': 'Dados do caso', 'data-aba': aba },
      el('div', { slot: 'sheet-campos-acoes' },
        ct ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${ct.id}` }, icone('message-circle'), 'Abrir conversa') : null,
        botao('Nova anotação', { escrita: true, icone: 'sticky-note', on: { click: () => anotar([k]) } }),
        // 04/12/2026 (auditoria de UX): sem o Remarcar ação daqui; ele fica no cartão Próxima ação e a linha abaixo é editável.
        botao('Editar dados', { escrita: true, icone: 'pencil', on: { click: (e) => popoverEm(e.currentTarget, 'dados', 'Editar dados do caso', (r, fechar) => [
          itemMenu('user', 'Dados do cliente', 'Qualificação, contato e consentimento', () => editarDados(k, 'cliente'), fechar),
          itemMenu('briefcase', 'Dados do benefício', 'NB, espécie, DER, DIB e datas', () => editarDados(k, 'beneficio'), fechar),
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('signature', 'Dados do contrato', 'Modelo, honorários e assinatura', () => editarDados(k, 'contrato'), fechar) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? el('div', { slot: 'menu-separador' }) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('archive', 'Arquivar caso…', 'Sai do funil; dá para desarquivar', () => arquivarCaso(k), fechar) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('trash', 'Excluir caso…', 'Vai para a lixeira (restaura depois)', () => excluirCaso(k), fechar) : null,
        ], 300) } }),
        botao('Mais ações', { variante: 'fantasma', icone: 'ellipsis', on: { click: (e) => popoverEm(e.currentTarget, 'mais-caso', 'Mais ações do caso', (r, fechar) => [
          itemMenu('copy', 'Copiar resumo', 'Texto curto do caso', () => copiar(`${semFict(k.apelido)} (${k.id})\n${resumo(k)}`, 'Resumo copiado.'), fechar),
          itemMenu('printer', 'Imprimir', 'A folha do caso', () => { document.body.dataset.imprimindo = 'caso'; window.print(); setTimeout(() => delete document.body.dataset.imprimindo, 500); }, fechar),
        ], 260) } })),
      notaDoCaso(k),
      el('label', { slot: 'esconder-vazios', title: 'Esconde as linhas sem valor nesta coluna. Fica guardado neste navegador; desligue para ver e preencher os campos vazios.' },
        el('input', { type: 'checkbox', role: 'switch', checked: esconder, on: { change: (e) => { E.esconderVazios = e.target.checked; try { e.target.checked ? localStorage.setItem('adv-caso-esconder-vazios', '1') : localStorage.removeItem('adv-caso-esconder-vazios'); } catch {} conteudo(rota()); } } }),
        'Esconder vazios'),
      grupoCampos('caso', 'Caso',
        linha('briefcase', 'Benefício', nomeBeneficio(k.beneficio)),
        ...(k.detalhe?.processos || []).map((p) => linha(p.tipo === 'judicial' ? 'scale' : 'file-text', p.tipo === 'judicial' ? 'Processo' : 'Requerimento', el('span', { class: 'linha', 'data-processo': '' },
          el('span', { text: p.numero, title: p.tribunal ? p.tribunal.toUpperCase() : null }),
          el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': `Copiar o número ${p.numero}`, title: 'Copiar o número', on: { click: () => copiar(p.numero, 'Número copiado.') } }, icone('copy'))))),
        linha(k.fase === 'judicial' ? 'gavel' : 'landmark', 'Fase', k.fase === 'judicial' ? 'Judicial' : 'Administrativa'),
        linha('kanban', 'Etapa', editavelNaFolha(k, `Mudar a etapa (hoje: ${nomeEtapa(k.etapa)})`, el('span', {}, nomeEtapa(k.etapa), N.PORTOES[k.etapa] ? el('span', { class: 'peq suave', text: `\u00a0· ${N.PORTOES[k.etapa].nome}` }) : null), (b) => editarEtapaNaCelula(k, b))),
        linha('user', 'Responsável', editavelNaFolha(k, `Mudar o responsável (hoje: ${semFict(k.responsavel) || 'ninguém'})`, k.responsavel ? el('span', { class: 'linha' }, avatar(k.responsavel, { p: true }), semFict(k.responsavel)) : el('span', { class: 'suave', text: 'Sem responsável' }), (b) => editarResponsavelNaCelula(k, b))),
        k.etapa === 'encerrado' ? null : linha('clock', 'Próxima ação', editavelNaFolha(k, 'Editar a próxima ação', pa.descricao ? el('span', { 'data-estado': acaoVencida(k) ? 'urgente' : null, text: `${pa.descricao} · ${quando(pa.data)}` }) : el('span', { 'data-estado': 'pendente', text: 'Sem próxima ação' }), (b) => editarAcaoNaCelula(k, b))),
        linha('hourglass', 'Prazo', k.prazo ? el('span', { 'data-estado': k.prazo.nivel === 'urgente' ? 'urgente' : null, text: `${quandoPrazo(k.prazo.data)}${k.prazo.conferido ? '' : ' (estimado)'}` }) : nada()),
        k.etapa === 'encerrado' ? null : linha('calendar-clock', 'Na etapa', el('span', { 'data-estado': acimaDaMeta(k) ? 'pendente' : null, text: `${emDias(k.parado_dias || 0)}${k.meta != null ? ` · meta ${emDias(k.meta)}` : ''}` })),
        k.agenda ? linha('calendar', 'Compromisso', `${k.agenda.tipo} ${quando(k.agenda.data)}`) : null,
        linha('signature', 'Contrato', k.assinatura === 'assinado' ? 'Assinado' : k.assinatura ? String(k.assinatura) : nada()),
        // Honorários estimados (item 44): do cálculo de atrasados gravado no caso; sem cálculo, diz como fazer.
        linha('scale', 'Honorários', k.honorarios ? el('span', { title: `Atrasados corrigidos: ${reais(k.honorarios.corrigido || 0)} · ${k.honorarios.requisicao}`, text: `${reais(k.honorarios.valor)} (${k.honorarios.percentual ?? '?'}%)` }) : el('span', { class: 'suave', title: 'adv atrasados --caso … --gravar', text: 'sem estimativa' })),
        k.documento_novo ? linha('file-plus', 'Documentos', el('span', { 'data-estado': 'novo', text: `${k.documento_novo} novo${k.documento_novo > 1 ? 's' : ''}` })) : null,
      ),
      // Item 193 (LíderHub: seções FUNIL · DATAS · MOTIVO DA PERDA com título em caixa alta; rodapé com o estado).
      grupoCampos('datas', 'Datas',
        linha('calendar-days', 'Criado', k.criado_em ? dataBR(k.criado_em) : nada()),
        k.etapa !== 'encerrado' ? linha('calendar-clock', 'Na etapa desde', k.parado_dias != null ? dataBR(somaDias(HOJE, -(k.parado_dias || 0))) : '—') : null,
        k.contrato?.assinado_em ? linha('signature', 'Assinado', dataBR(k.contrato.assinado_em)) : null,
        k.encerrado_em ? linha('circle-check', 'Encerrado', dataBR(k.encerrado_em)) : null),
      // Pessoa: os campos de contato do cadastro (lista fechada); a equipe vê "preenchido" ou os 2 últimos dígitos.
      x?.dados ? grupoCampos('pessoa', 'Pessoa', PESSOA.map(([c, ic]) => linha(ic, NOMES_CAMPOS.cliente[c], valorNaLinha(k, 'cliente', c, cli[c]), c === 'telefone' ? telefoneComCopiar(x) : null))) : null,
      k.desfecho ? [el('h3', { slot: 'sheet-secao-titulo', text: 'Desfecho' }),
        el('div', { slot: 'sheet-desfecho' },
          selo(N.DESFECHOS?.[k.desfecho.resultado]?.nome || k.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(k)] || null, 'scale'),
          k.desfecho.nota ? el('blockquote', { text: `“${k.desfecho.nota}”` }) : el('p', { class: 'peq suave', text: 'Sem a nota que explica o desfecho (adv caso desfecho --nota).' }),
          el('p', { class: 'peq suave', text: [k.desfecho.em ? dataBR(k.desfecho.em) : '', k.desfecho.por ? semFict(k.desfecho.por) : '', Number.isFinite(k.desfecho.valor) ? `${reais(k.desfecho.valor)} recuperados` : ''].filter(Boolean).join(' · ') }))] : null,
      el('footer', { slot: 'sheet-pe-estado' },
        el('span', { class: 'peq suave', text: k.etapa === 'encerrado' ? `Caso encerrado${k.encerrado_em ? ` em ${dataBR(k.encerrado_em)}` : ''}.` : `Em andamento: ${nomeEtapa(k.etapa)}${acimaDaMeta(k) ? ', acima da meta da etapa' : ''}.` }),
        k.etapa === 'encerrado' ? botao('Reabrir caso', { escrita: true, icone: 'rotate-ccw', on: { click: () => moverCaso(k) } }) : botao('Registrar desfecho e encerrar…', { escrita: true, icone: 'scale', on: { click: () => registrarDesfechoModal(k) } })),
      // Detalhes (LíderHub: ID com copiar e criada em, no pé dos painéis laterais).
      el('details', { slot: 'sheet-detalhes', 'aria-label': 'Detalhes', open: !E.gruposCasoFechados.has('detalhes'), on: { toggle: (e) => { if (e.currentTarget.open) E.gruposCasoFechados.delete('detalhes'); else E.gruposCasoFechados.add('detalhes'); } } }, el('summary', { slot: 'sheet-secao-titulo' }, 'Detalhes', icone('chevron-down')),
        el('div', { class: 'peq linha' }, el('span', { class: 'suave', text: 'ID' }), el('code', { text: k.id }), el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': `Copiar o ID ${k.id}`, title: 'Copiar o ID', on: { click: () => copiar(k.id) } }, icone('copy'))),
        el('div', { class: 'peq linha' }, el('span', { class: 'suave', text: 'Pasta' }), el('code', { text: `casos/${k.id}` }), el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': 'Copiar a pasta', title: 'Copiar a pasta', on: { click: () => copiar(`casos/${k.id}`) } }, icone('copy')))));
  }
  const cartaoCaso = (titulo, ic, estado, ...filhos) => el('section', { slot: 'card', 'data-estado': estado || null }, el('div', { slot: 'card-titulo' }, icone(ic), el('h2', { text: titulo })), ...filhos);
  /** Resumo do caso (06/12/2026): "Próxima ação" e "Prazo" viram um card só quando não há decisão pendente; o card do Resumo
   *  pode ser recolhido e lembra a escolha da pessoa enquanto a gaveta estiver aberta. */
  function casoResumo(k) {
    const pa = k.proxima_acao || {};
    const ap = pendentes().find((a) => a.id === k.aprovacao);
    const encerrado = k.etapa === 'encerrado';
    const av = (k.avisos || []).filter((t) => !/^próxima ação atrasada/i.test(t));
    const conferenciaErro = k.erros?.length ? [cartaoCaso('Conferência automática', 'shield', 'urgente',
      listaDeTopicos([...(k.erros || []).map((t) => topicoConferencia(t, true, k.id)), ...av.map((t) => topicoConferencia(t, false, k.id))]))] : [];
    const conferenciaAviso = (!k.erros?.length && av.length) ? [cartaoCaso('Conferência automática', 'shield', null,
      listaDeTopicos(av.map((t) => topicoConferencia(t, false, k.id))))] : [];
    const prazoBloco = k.prazo ? [
      el('p', {}, el('strong', { text: `${quando(k.prazo.data)} (${curta(k.prazo.data)})` }), ` · ${k.prazo.descricao}`),
      el('p', { class: 'peq suave', text: k.prazo.conferido ? 'Conferido por uma pessoa.' : 'Estimativa: confira feriado local e portaria de suspensão antes de contar com esta data.' })] : [];
    const prazoCard = k.prazo ? cartaoCaso('Prazo', 'hourglass', k.prazo.nivel === 'urgente' ? 'urgente' : null, ...prazoBloco) : null;
    let principal;
    if (encerrado) principal = cartaoCaso('Caso encerrado', 'circle-check', null, el('p', { class: 'suave', text: 'Sem ações pendentes.' }));
    else if (ap) principal = cartaoCaso(`${aguardaQuem()}: ${ap.titulo}`, 'stamp', acaoVencida(k) ? 'urgente' : 'pendente',
      el('p', { text: ap.portao ? `${N.PORTOES[k.etapa]?.nome || 'Portão'}: ${N.PORTOES[k.etapa]?.o_que || ''}.` : ehAdvogada() ? 'Precisa da sua aprovação antes de seguir.' : 'Precisa da aprovação da advogada antes de seguir.' }),
      pa.descricao ? el('p', { class: 'peq', style: acaoVencida(k) ? 'color:var(--urgente-ink)' : null, text: `Próxima ação: ${pa.descricao} · ${quando(pa.data)} · ${semFict(pa.responsavel) || 'sem responsável'}` }) : null,
      el('div', { class: 'linha', style: 'gap:8px' }, el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${ap.id}` }, icone('file-pen-line'), ehAdvogada() ? 'Ver e decidir' : 'Ver'),
        botao('Remarcar ação', { escrita: true, variante: 'fantasma', icone: 'calendar', on: { click: () => remarcar([k]) } })));
    else {
      // Próxima ação e prazo num card só: a mesma pergunta ("o que vence e quando?"), com o prazo embaixo.
      const estado = (acaoVencida(k) || k.prazo?.nivel === 'urgente') ? 'urgente' : (!pa.descricao ? 'pendente' : null);
      principal = cartaoCaso(k.prazo ? 'Próxima ação e prazo' : 'Próxima ação', 'clock', estado,
        el('p', { text: pa.descricao || 'Nenhuma próxima ação definida.' }),
        pa.descricao ? el('p', { class: 'peq', style: acaoVencida(k) ? 'color:var(--urgente-ink);font-weight:600' : null, text: `${quando(pa.data)} · ${semFict(pa.responsavel) || 'sem responsável'}` }) : null,
        k.espera_arquivo ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: `Antes da advogada decidir, falta preparar o arquivo da etapa (${nomeEtapa(k.espera_arquivo.etapa).toLowerCase()}).` }) : null,
        el('div', {}, botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar([k]) } })),
        k.prazo ? el('div', { slot: 'card-bloco' }, el('span', { class: 'peq suave', text: 'Prazo' }), ...prazoBloco) : null);
    }
    // Com decisão pendente ou caso encerrado, o prazo segue num card próprio; sem isso ele já está dentro de "Próxima ação e prazo".
    const prazoSeparado = (ap || encerrado) ? prazoCard : null;
    // A próxima ação e o prazo ficam no primeiro cartão da grade (uma vez só); o histórico das conversas vem depois.
    return [destaquesDoCaso(k), el('div', { slot: 'case-grid' }, principal, ...conferenciaErro, prazoSeparado, ...conferenciaAviso, resumoRecolhivel(k)), conversasDoCaso(k)];
  }

  /**
   * Itens 214 e 215 (LíderHub: aba Atendimentos do contato, faixa de números e filtros): as conversas do WhatsApp deste
   * caso (o contato ligado e os do mesmo telefone). Com mais de uma, filtros por fase e período.
   */
  function conversasDoCaso(k) {
    const todas = D.contatos.filter((c) => c.caso === k.id || c.casos?.includes(k.id));
    if (!todas.length) return null;
    const f = E.convCaso?.caso === k.id ? E.convCaso : { caso: k.id, fase: '', dias: 0 };
    const lista = todas.filter((c) => (!f.fase || c.fase === f.fase) && (!f.dias || (c.ultima_em && Date.parse(c.ultima_em) >= Date.now() - f.dias * DIA_MS)));
    const notas = lista.flatMap((c) => (c.avaliacoes || []).map((a) => a.nota)).filter(Number.isFinite);
    const ultResp = lista.map((c) => c.ultima_saida).filter(Boolean).sort().at(-1);
    const resolvidas = lista.reduce((n, c) => n + (c.resolucoes?.length || 0), 0);
    // Item 214: mediana das primeiras respostas destas conversas nos últimos 30 dias (par: a maior das duas, conservador).
    const esperas = lista.flatMap((c) => D.relatorio_atendimento?.primeira_por_contato?.[c.id] || []).sort((a, b) => a - b);
    const primeira = esperas.length ? esperas[Math.floor(esperas.length / 2)] : null;
    const tempoCurto = (m) => (m < 60 ? `${m} min` : m < 1440 ? `${Math.ceil(m / 60)} h` : `${Math.ceil(m / 1440)} d`);
    const numero = (v, t, dicaTxt) => el('div', { slot: 'faixa-numero', title: dicaTxt }, el('strong', { text: v }), el('span', { class: 'peq suave', text: t }));
    const mudar = (campo, v) => { E.convCaso = { ...f, [campo]: v }; conteudo(rota()); };
    const fases = [...new Set(todas.map((c) => c.fase).filter(Boolean))];
    return el('section', { slot: 'conversas-do-caso', 'aria-label': 'Conversas deste caso' },
      el('div', { slot: 'card-titulo' }, icone('message-circle'), el('h2', { text: 'Conversas deste caso' })),
      todas.length > 1 ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Filtrar as conversas' },
        el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Fase do atendimento', on: { change: (e) => mudar('fase', e.target.value) } }, [['', 'Todas as fases'], ...fases.map((x) => [x, N.FASES_WA?.[x]?.nome || N.FASES_WA?.[x] || x])].map(([v, t]) => el('option', { value: v, text: t, selected: f.fase === v }))),
        el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Período', on: { change: (e) => mudar('dias', Number(e.target.value)) } }, [[0, 'Qualquer data'], [7, 'Últimos 7 dias'], [30, 'Últimos 30 dias'], [90, 'Últimos 90 dias']].map(([v, t]) => el('option', { value: String(v), text: t, selected: f.dias === v })))) : null,
      el('div', { slot: 'faixa-numeros' },
        numero(String(lista.length), lista.length === 1 ? 'conversa' : 'conversas', 'Contatos do WhatsApp ligados a este caso (o do caso e os do mesmo telefone), dentro do filtro'),
        numero(ultResp ? quandoFoi(ultResp) : '—', 'última resposta da equipe', 'Quando o escritório respondeu por último (equipe ou assistente)'),
        numero(notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—', notas.length ? `avaliação média (${notas.length} nota${notas.length > 1 ? 's' : ''})` : 'sem avaliação', 'Média das notas de 1 a 5 que a pessoa deu ao encerrar'),
        numero(primeira == null ? '—' : tempoCurto(primeira), '1ª resposta (mediana)', 'Da mensagem da pessoa até a próxima do escritório (assistente ou equipe), nos últimos 30 dias'),
        numero(String(resolvidas), resolvidas === 1 ? 'atendimento resolvido' : 'atendimentos resolvidos', 'Quantas vezes a conversa foi resolvida (cada resolução conta uma)')),
      el('ul', { slot: 'lista-linhas' }, lista.map((c) => el('li', {}, icone('message-circle'), el('div', { style: 'flex:1;min-width:0' }, el('div', { text: semFict(c.nome) }), el('div', { class: 'peq suave', text: [N.FASES_WA?.[c.fase]?.nome || N.FASES_WA?.[c.fase] || c.fase, c.ultima].filter(Boolean).join(' · ') })),
        el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/atendimento/todas/${encodeURIComponent(c.id)}` }, 'Abrir a conversa')))));
  }
  /** Card do Resumo recolhível (nativo, com teclado). Fica aberto por padrão; a escolha da pessoa vale até trocar de caso. */
  function resumoRecolhivel(k) {
    E.resumoFechado ??= new Set();
    const d = el('details', { slot: 'card-recolhivel', open: !E.resumoFechado.has(k.id) },
      el('summary', { slot: 'card-titulo' }, icone('file-text'), el('h2', { text: 'Resumo' }), icone('chevron-down')),
      el('div', { slot: 'card-corpo' }, listaDeTopicos(topicosDoResumo(k, true))));
    d.addEventListener('toggle', () => { if (d.open) E.resumoFechado.delete(k.id); else E.resumoFechado.add(k.id); });
    return d;
  }

  /** URL do documento no servidor (nunca o caminho do disco): o servidor confere que o arquivo é da pasta do caso. */
  const urlDocumento = (k, arquivo, baixar = false) => `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(String(arquivo).startsWith('documentos/') ? arquivo : `documentos/${arquivo}`)}${baixar ? '&baixar=1' : ''}`;
