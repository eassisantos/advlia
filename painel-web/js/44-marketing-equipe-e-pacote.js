  // ---------- Equipe do EMA na campanha (lote 2) ----------
  function equipeMkt(ed) {
    if (!MODO_API) return (ed.equipe ||= structuredClone(D.marketing?.equipe?.[ed.id] || { execucoes: [], entregas: { texto: null, pecas: [], auditoria: null } }));
    if (!ed.equipe && !ed.lendoEquipe) carregarEquipe(ed);
    return ed.equipe || null;
  }
  async function carregarEquipe(ed) {
    ed.lendoEquipe = true;
    try { const r = await api(`/api/marketing/equipe?campanha=${encodeURIComponent(ed.id)}`); ed.equipe = r; if (r.executor) EXECUTOR = r.executor; }
    catch (e) { ed.equipe = { execucoes: [], entregas: null, erro: e.message }; } finally { ed.lendoEquipe = false; }
    atualizarEquipe(ed);
    clearTimeout(ed.timerEquipe);
    if ((ed.equipe.execucoes || []).some((x) => !FIM_EXECUCAO.includes(x.estado))) ed.timerEquipe = setTimeout(() => { if (MK().ed === ed) carregarEquipe(ed); }, 4000);
  }
  /** Bloco que se redesenha sozinho quando a equipe muda (fica registrado enquanto estiver na tela). */
  function blocoEquipe(ed, desenhar, id) {
    const caixa = el('div', { slot: 'equipe', id }, desenhar());
    (ed.blocos ||= []).push({ caixa, desenhar });
    return caixa;
  }
  function botaoEquipe(ed, tarefa, anuncio = '') {
    const t = (MK().opcoes.tarefas_equipe || []).find((x) => x.id === tarefa);
    const x = ultimaDaTarefa(ed, tarefa, anuncio);
    const rodando = x && !FIM_EXECUCAO.includes(x.estado);
    const motivo = !MODO_API ? '' : !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.'
      : SESSAO?.papel !== 'advogada' ? 'Só a advogada chama a equipe do EMA.' : rodando ? 'A equipe já está fazendo isto.' : '';
    return botao(rodando ? 'A equipe está trabalhando…' : t.nome, { variante: 'contorno', icone: rodando ? 'rotate-ccw' : ICONE_TAREFA[tarefa], advogada: true, motivo, disabled: Boolean(motivo),
      on: { click: () => pedirAoEma(ed, tarefa, anuncio) } });
  }
  /** Situação do último pedido desta tarefa (rodando, erro, concluído com o custo). */
  function situacaoEquipe(ed, tarefa, anuncio = '') {
    const x = ultimaDaTarefa(ed, tarefa, anuncio);
    if (!x) return null;
    if (!FIM_EXECUCAO.includes(x.estado)) return el('p', { class: 'peq suave', role: 'status' }, icone('rotate-ccw'), x.estado === 'na_fila' ? ' Na fila do executor.' : ` Rodando desde ${String(x.inicio || x.criada_em).slice(11, 16)}. A tela atualiza sozinha.`);
    if (x.estado === 'concluida') return el('p', { class: 'peq suave', text: `Última vez: ${dataBR(x.criada_em)}, por ${semFict(x.por)}${x.custo_usd != null ? ` · US$ ${x.custo_usd.toFixed(2)}` : ''}.` });
    return el('p', { class: 'peq', 'data-estado': 'urgente', text: x.estado === 'erro' ? `Não terminou: ${x.erro || 'erro no Claude CLI.'}` : `Pedido ${x.estado === 'cancelada' ? 'cancelado' : 'interrompido'}.` });
  }
  async function pedirAoEma(ed, tarefa, anuncio = '') {
    const t = (MK().opcoes.tarefas_equipe || []).find((x) => x.id === tarefa);
    if (!MODO_API) {
      avisar('Protótipo: nada roda. No servidor ligado com --executor, a advogada chama a equipe e isto acontece no computador do escritório:',
        `claude -p "$(adv marketing equipe ${ed.id} --pedido ${tarefa}${anuncio ? ` --anuncio ${anuncio}` : ''})" --agent ema:${t.agente} --permission-mode dontAsk --max-budget-usd 5`);
      return;
    }
    if (sujoEd(ed) && !(await salvarEd(ed))) return;
    try {
      const r = await api('/api/marketing/equipe', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ campanha: ed.id, tarefa, anuncio }) });
      (ed.equipe ||= { execucoes: [], entregas: null }).execucoes.unshift(r.execucao);
      avisar(`${t.nome}: pedido feito. A equipe grava em equipe/ da campanha; nada entra na campanha sem você escolher.`);
      carregarEquipe(ed);
    } catch (e) { avisar(`Não chamou a equipe: ${e.message}`, null, null, true); }
  }
  const antiga = (x) => (x && !x.atual ? el('p', { class: 'peq', 'data-estado': 'pendente' }, icone('clock'), ' Feito antes da última mudança da campanha.') : null);
  /** Passo 3: opções de texto da equipe para o anúncio aberto, com [Usar este texto]. */
  function sugestoesTexto(ed, i) {
    const eq = equipeMkt(ed);
    const a = ed.c.anuncios[i];
    const tx = eq?.entregas?.texto;
    const opcoes = (tx?.opcoes || []).filter((o) => !o.anuncio || o.anuncio === a.codigo);
    ed.selosEquipe?.();
    const usar = (o) => {
      ed.m.anuncios[i].texto = o.texto; if (o.titulo) ed.m.titulo = o.titulo;
      redesenharEd(`texto-${i}`);
      avisar(`Texto da equipe posto no anúncio ${nAnuncio(a.codigo)}. Confira e clique em Continuar para salvar.`);
    };
    return [
      el('div', { slot: 'equipe-cab' }, icone('users'), el('strong', { text: 'Sugestões da equipe' }), el('span', { class: 'espaco' }), botaoEquipe(ed, 'texto')),
      eq ? situacaoEquipe(ed, 'texto') : el('p', { class: 'peq suave', text: 'Lendo o que a equipe entregou…' }),
      tx?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A entrega da equipe não abriu (${tx.erro}).` }) : null,
      opcoes.length ? antiga(tx) : null,
      opcoes.length ? el('ul', { slot: 'equipe-opcoes' }, opcoes.map((o) => el('li', {},
        o.titulo ? el('strong', { text: o.titulo }) : null, el('p', { slot: 'equipe-texto', text: o.texto }),
        o.hipotese ? el('span', { class: 'peq suave', text: o.hipotese }) : null,
        o.fora_do_limite ? el('span', { class: 'peq', 'data-estado': 'pendente', text: 'Passa do limite do Meta: corte antes de salvar.' }) : null,
        listaAlertas(o.alertas || []),
        botao('Usar este texto', { variante: 'contorno', icone: 'check', on: { click: () => usar(o) } }))))
        : eq && !tx ? el('p', { class: 'peq suave', text: 'O copywriter do EMA escreve opções de texto e título para cada anúncio, já na regra da publicidade da advocacia. Você escolhe o que usar.' }) : null,
    ];
  }
  /** Passo 3: a peça do anúncio (especificação e prompt) pelo diretor de arte do EMA. */
  function pecaDaEquipe(ed, a) {
    const eq = equipeMkt(ed);
    const p = (eq?.entregas?.pecas || []).find((x) => x.anuncio === a.codigo);
    return [
      el('div', { slot: 'equipe-cab' }, icone('image'), el('strong', { text: 'Peça da equipe' }), el('span', { class: 'espaco' }), botaoEquipe(ed, 'peca', a.codigo)),
      eq ? situacaoEquipe(ed, 'peca', a.codigo) : null,
      p?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A peça não abriu (${p.erro}).` }) : null,
      p && !p.erro ? [antiga(p),
        p.conceito ? el('p', { class: 'peq', text: p.conceito }) : null,
        p.texto_na_arte ? el('p', { class: 'peq' }, el('span', { class: 'suave', text: 'Texto na arte: ' }), el('strong', { text: p.texto_na_arte })) : null,
        // O texto escrito na imagem passa pelos mesmos alertas do texto (o LíderHub não confere a arte; referencia-ui/24).
        listaAlertas((p.alertas || []).map((x) => ({ ...x, onde: 'texto na arte' }))),
        p.faltam.length ? el('div', { class: 'peq' }, el('span', { class: 'suave', text: 'Falta: ' }), p.faltam.join('; ')) : null,
        p.cuidados.length ? el('div', { class: 'peq' }, el('span', { class: 'suave', text: 'Cuidados: ' }), p.cuidados.join('; ')) : null,
        p.prompt ? el('div', { slot: 'equipe-prompt' }, el('code', { text: p.prompt }), botao('Copiar o prompt', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(p.prompt, 'Prompt da peça copiado.') } })) : null,
        geradorMkt(ed, a, p)]
        : eq && !p ? el('p', { class: 'peq suave', text: 'O diretor de arte do EMA descreve a imagem (conceito, texto na arte, cuidados) e escreve o prompt para um gerador de imagem.' }) : null,
    ].flat();
  }
  /** Gerar a imagem do anúncio por IA (lote 3, pago): botão, situação e a nota do gasto. */
  function geradorMkt(ed, a, p) {
    const G = MK().opcoes.geracao;
    if (!G || !p.prompt || a.midia?.tipo === 'video') return null;
    const usdG = (v) => `US$ ${Number(v).toFixed(2).replace('.', ',')}`;
    if (ed.gerando === a.codigo) return el('p', { class: 'peq', role: 'status' }, icone('rotate-ccw'), ' Gerando a imagem… costuma levar menos de 1 minuto.');
    return el('div', { slot: 'equipe-gerar' },
      botao(`Gerar a imagem (${usdG(G.preco_usd)})`, { variante: 'primario', icone: 'sparkles', escrita: true, advogada: true, disabled: Boolean(ed.gerando), on: { click: () => gerarImagemMkt(ed, a) } }),
      el('span', { class: 'peq suave', text: `Pago: ${G.modelo} (${G.provedor}), 1 imagem 4:5. Só a advogada, com confirmação; teto de ${usdG(G.teto_mes_usd)} por mês. Ou gere fora e envie a imagem.` }));
  }
  async function gerarImagemMkt(ed, a) {
    const usdG = (v) => `US$ ${Number(v).toFixed(2).replace('.', ',')}`;
    if (!MODO_API) { avisar('Protótipo: nada é gerado nem cobrado. No servidor, a advogada vê o preço, confirma e isto roda:', `adv marketing gerar ${ed.id} --anuncio ${a.codigo} --versao ${ed.c.versao} --confirmar`); return; }
    if (sujoEd(ed) && !(await salvarEd(ed))) return;
    let est;
    try { est = await api(`/api/marketing/geracao?campanha=${encodeURIComponent(ed.id)}&anuncio=${encodeURIComponent(a.codigo)}`); }
    catch (e) { avisar(`Não consegui ver o preço: ${e.message}`, null, null, true); return; }
    if (!est.pode) { avisar(est.motivo, null, null, true); return; }
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-g' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-g', text: 'Gerar a imagem por IA?' }),
        el('p', { text: `1 imagem 4:5 pelo ${est.modelo} (${est.provedor}): ${usdG(est.preco_usd)}. A cobrança vale mesmo que a imagem não seja usada.` }),
        el('p', { class: 'peq suave', text: `Gasto do mês com geração: ${usdG(est.gasto_mes_usd)} de ${usdG(est.teto_mes_usd)}.` }),
        a.midia ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `A imagem atual do anúncio ${nAnuncio(a.codigo)} será trocada pela gerada (a gerada também fica guardada na pasta da campanha).` }) : null,
        est.peca_atual ? null : el('p', { class: 'peq', 'data-estado': 'pendente', text: 'A peça da equipe é de antes da última mudança da campanha.' }),
        el('details', {}, el('summary', { text: 'Ver o prompt' }), el('pre', { slot: 'equipe-relatorio', text: est.prompt }))),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'sim' }, `Gerar (${usdG(est.preco_usd)})`))));
    d.addEventListener('close', async () => {
      const v = d.returnValue; d.remove();
      if (v !== 'sim') return;
      ed.gerando = a.codigo; atualizarEquipe(ed);
      try { const r = await acaoMkt({ acao: 'marketing_gerar', campanha: ed.id, versao: ed.c.versao, anuncio: a.codigo, confirmar: true }); trocarCampanha(ed, r.resultado); avisar(r.mensagem); }
      catch { /* aviso já mostrado */ } finally { ed.gerando = null; redesenharEd(); }
    });
    document.body.append(d); abrirPergunta(d, 'nao');
  }
  /** Passo 6: a auditoria do EMA (políticas do Meta e publicidade da OAB). Informa; quem confere é a advogada. */
  function auditoriaDaEquipe(ed) {
    const eq = equipeMkt(ed);
    const au = eq?.entregas?.auditoria;
    const veredito = au?.veredito;
    const seloVeredito = !veredito ? null : veredito === 'APROVADO' ? selo('Aprovado', 'assinado', 'circle-check') : selo('Reprovado', 'urgente', 'triangle-exclamation-point');
    return [
      el('div', { slot: 'equipe-cab' }, icone('shield-check'), el('strong', { text: 'Auditoria da equipe' }),
        seloVeredito,
        el('span', { class: 'espaco' }), botaoEquipe(ed, 'auditoria')),
      el('p', { class: 'peq suave', text: 'O auditor do EMA lê o texto, o título, a conversa e as peças pelas políticas do Meta e pela publicidade da OAB. Ele informa; a conferência continua da advogada.' }),
      eq ? situacaoEquipe(ed, 'auditoria') : null,
      au?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A auditoria não abriu (${au.erro}).` }) : null,
      au && !au.erro ? [antiga(au), el('details', {}, el('summary', { text: veredito ? 'Ver o relatório' : 'Ver o relatório (sem veredito na última linha)' }), el('pre', { slot: 'equipe-relatorio', text: au.texto }))] : null,
    ].flat();
  }
  function passo3(ed) {
    const m = ed.m; const L = MK().opcoes.limites;
    const i = Math.min(ed.sel, ed.c.anuncios.length - 1);
    const a = ed.c.anuncios[i]; const am = m.anuncios[i]; const n = nAnuncio(a.codigo); const varios = ed.c.anuncios.length > 1;
    const chips = el('div', { slot: 'plan-anuncios', role: 'radiogroup', 'aria-label': 'Anúncios' },
      ed.c.anuncios.map((x, k) => el('button', { type: 'button', role: 'radio', id: `anuncio-${k}`, 'aria-checked': String(k === i), title: x.codigo, slot: 'plan-anuncio-chip',
        on: { click: () => { ed.sel = k; redesenharEd(`anuncio-${k}`); } } }, x.midia ? miniaturaMidia(ed, x, 28) : el('span', { slot: 'chip-sem-midia' }, icone('image')), `Anúncio ${nAnuncio(x.codigo)}`)),
      ed.c.anuncios.length < L.anuncios ? el('button', { type: 'button', slot: 'plan-anuncio-novo', on: { click: () => (MODO_API ? escolherArquivo((f) => mudarAnunciosMkt(ed, { adicionar: true, depois: () => enviarMidia(MK().ed, MK().ed.c.anuncios.length - 1, f) })) : mudarAnunciosMkt(ed, { adicionar: true })) } }, icone('plus'), 'Adicionar anúncio') : null);
    const enviando = ed.enviando === i;
    const caixa = a.midia
      ? el('div', { slot: 'midia-box', 'data-com': true }, miniaturaMidia(ed, a, 208), a.midia.origem === 'gerada' ? selo('Gerada por IA', 'novo', 'sparkles') : null,
        el('div', { slot: 'midia-acoes' }, botao('Trocar', { variante: 'contorno', escrita: true, on: { click: () => escolherArquivo((f) => enviarMidia(ed, i, f)) } }),
          botao(`Tirar a mídia do anúncio ${n}`, { variante: 'contorno', soIcone: true, icone: 'x', escrita: true, on: { click: () => tirarMidiaMkt(ed, a) } })))
      : el('label', { slot: 'midia-box', 'data-enviando': enviando || null, on: { dragover: (e) => { e.preventDefault(); e.currentTarget.dataset.arrastando = ''; }, dragleave: (e) => { delete e.currentTarget.dataset.arrastando; }, drop: (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) enviarMidia(ed, i, f); } } },
        el('input', { type: 'file', accept: ACEITA_MIDIA, class: 'sr', disabled: enviando || (MODO_API && E.gravando), on: { change: (e) => { if (e.target.files[0]) enviarMidia(ed, i, e.target.files[0]); } } }),
        el('span', { slot: 'midia-box-icone' }, icone(enviando ? 'rotate-ccw' : 'upload')), el('strong', { text: enviando ? 'Enviando…' : 'Enviar imagem ou vídeo' }), el('span', { class: 'peq suave', text: 'ou arraste aqui' }),
        el('span', { slot: 'midia-box-selos' }, selo(`Imagem até ${L.imagem_bytes / 1048576} MB`), selo(`Vídeo até ${L.video_bytes / 1048576} MB`)));
    const contTexto = el('span', { slot: 'contador-vivo' }, contadorMkt(am.texto.length, L.texto));
    const contTitulo = el('span', { slot: 'contador-vivo' }, contadorMkt(m.titulo.length, L.titulo, L.titulo_recomendado));
    const alertas = el('div', { slot: 'alertas-vivo' }, listaAlertas(alertasAoVivo(`${am.texto}\n${m.titulo}`)));
    // Selo "Da equipe" enquanto o campo é igual a uma sugestão da equipe (LíderHub: "Alterado pelo Mike"); some na primeira mudança.
    const opcoesEq = () => equipeMkt(ed)?.entregas?.texto?.opcoes || [];
    const seloEq = (igual) => el('span', { slot: 'selo-equipe', hidden: !igual, title: 'Igual à sugestão da equipe do EMA. Mude à vontade.' }, icone('users'), 'Da equipe');
    const daEquipeTexto = () => Boolean(am.texto) && opcoesEq().some((o) => o.texto === am.texto);
    const daEquipeTitulo = () => Boolean(m.titulo) && opcoesEq().some((o) => o.titulo === m.titulo);
    const seloTexto = seloEq(daEquipeTexto()); const seloTitulo = seloEq(daEquipeTitulo());
    // Os selos acompanham a digitação e a chegada das sugestões (sugestoesTexto chama ed.selosEquipe ao redesenhar).
    ed.selosEquipe = () => { seloTexto.hidden = !daEquipeTexto(); seloTitulo.hidden = !daEquipeTitulo(); };
    const viver = () => { alertas.replaceChildren(...[listaAlertas(alertasAoVivo(`${am.texto}\n${m.titulo}`))].filter(Boolean)); ed.selosEquipe(); atualizarPrevia(ed); };
    // "Sem imagem? A equipe cria" (LíderHub: "Sem imagem? O Mike cria"): leva à peça da equipe, sem pedir nada sozinho.
    const irPeca = () => { const b = document.getElementById('equipe-peca'); b?.scrollIntoView({ behavior: 'smooth', block: 'center' }); b?.querySelector('button:not([disabled])')?.focus({ preventScroll: true }); };
    const semImagem = a.midia || enviando ? null : el('p', { slot: 'sem-imagem', class: 'peq suave' }, icone('sparkles'), 'Sem imagem? ',
      el('button', { type: 'button', slot: 'link', title: 'Leva à peça da equipe: o diretor de arte descreve a imagem e escreve o prompt; a advogada pode gerar a imagem.', on: { click: irPeca } }, 'A equipe cria'));
    return [
      chips, varios ? el('p', { class: 'peq suave', text: 'Cada anúncio tem imagem e texto próprios. O Meta mostra mais o que trouxer mais conversas.' }) : null,
      el('div', { slot: 'plan-creatives-step' },
        el('div', {}, el('div', { slot: 'plan-rotulo', text: varios ? `Imagem ou vídeo do anúncio ${n}` : 'Qual imagem ou vídeo?' }), caixa, semImagem, erroCampo(ed, 'midia')),
        el('div', { slot: 'plan-campos' },
          el('div', { slot: 'plan-rotulo', text: varios ? `O que o anúncio ${n} diz?` : 'O que o anúncio diz?' }),
          // LíderHub (referencia-ui/23): o contador fica dentro do campo, no canto de baixo à direita.
          el('label', { slot: 'plan-campo' }, el('span', { slot: 'plan-campo-cab' }, 'Texto principal', seloTexto),
            el('span', { slot: 'campo-contado' }, el('textarea', { slot: 'textarea', rows: '7', id: `texto-${i}`, ...ariaErro(ed, `texto:${am.codigo}`), on: { input: (e) => { am.texto = e.target.value; contTexto.replaceChildren(contadorMkt(am.texto.length, L.texto)); viver(); } } }, am.texto), contTexto),
            erroCampo(ed, `texto:${am.codigo}`)),
          el('label', { slot: 'plan-campo' }, el('span', { slot: 'plan-campo-cab' }, 'Título do anúncio', seloTitulo),
            el('span', { slot: 'campo-contado', 'data-linha': '' }, el('input', { slot: 'input', value: m.titulo, id: 'titulo', ...ariaErro(ed, 'titulo'), on: { input: (e) => { m.titulo = e.target.value; contTitulo.replaceChildren(contadorMkt(m.titulo.length, L.titulo, L.titulo_recomendado)); viver(); } } }), contTitulo),
            el('span', { class: 'peq suave', text: `Aparece em negrito, embaixo da imagem. Vale para todos os anúncios. Até ${L.titulo_recomendado} caracteres cabe inteiro no celular.` }), erroCampo(ed, 'titulo')),
          alertas,
          varios ? el('button', { type: 'button', slot: 'link', 'data-perigo': true, on: { click: () => tirarAnuncio(ed, a) } }, icone('trash'), `Tirar o anúncio ${n}`) : null)),
      blocoEquipe(ed, () => sugestoesTexto(ed, i)),
      blocoEquipe(ed, () => pecaDaEquipe(ed, a), 'equipe-peca'),
    ];
  }
  function passo4(ed) {
    const w = ed.m.whatsapp; const L = MK().opcoes.limites;
    const cont = el('span', { slot: 'contador-vivo' }, contadorMkt(w.mensagem.length, L.mensagem));
    const contSaud = el('span', { slot: 'contador-vivo' }, contadorMkt((w.saudacao || '').length, L.saudacao));
    // Balão: Enter termina e Esc desfaz o que foi escrito desde que entrou no balão (o LíderHub grava a quebra e ignora o Esc).
    // A resposta automática aceita quebra de linha (Enter); a mensagem pronta é uma linha só.
    const teclasBalao = ({ enterTermina }) => ({ focus: (e) => { e.target.dataset.antes = e.target.value; },
      keydown: (e) => {
        if (e.key === 'Enter' && enterTermina) { e.preventDefault(); e.target.blur(); }
        if (e.key === 'Escape' && e.target.dataset.antes != null && e.target.value !== e.target.dataset.antes) { e.preventDefault(); e.stopPropagation(); e.target.value = e.target.dataset.antes; e.target.dispatchEvent(new Event('input', { bubbles: true })); e.target.blur(); }
      } });
    return [
      el('label', { slot: 'plan-campo' }, 'Número do WhatsApp',
        el('input', { slot: 'input', type: 'tel', value: w.numero, placeholder: '+55 11 90000-0000', maxlength: '40', autocomplete: 'off', ...ariaErro(ed, 'numero'), on: { input: (e) => { w.numero = e.target.value; } } }),
        el('span', { class: 'peq suave', text: 'O número que recebe as conversas. A conta de publicação confere se ele é o conectado ao Meta antes de publicar.' }), erroCampo(ed, 'numero')),
      el('div', { slot: 'plan-chat-preview' },
        el('p', { class: 'peq suave', text: 'A conversa começa assim. Escreva nos balões para mudar.' }),
        el('div', { slot: 'chat-lado', 'data-lado': 'pessoa' }, el('span', { class: 'peq suave', text: 'A pessoa manda (já vem escrito)' }),
          el('textarea', { slot: 'balao', rows: '2', 'aria-label': 'Mensagem pronta', ...ariaErro(ed, 'mensagem'), on: { input: (e) => { w.mensagem = e.target.value; cont.replaceChildren(contadorMkt(w.mensagem.length, L.mensagem)); atualizarPrevia(ed); }, ...teclasBalao({ enterTermina: true }) } }, w.mensagem),
          cont, erroCampo(ed, 'mensagem')),
        el('div', { slot: 'chat-lado', 'data-lado': 'escritorio' }, el('span', { class: 'peq suave', text: 'O escritório responde na hora' }),
          el('textarea', { slot: 'balao', rows: '3', maxlength: String(L.saudacao), 'aria-label': 'Resposta automática do escritório', on: { input: (e) => { w.saudacao = e.target.value; contSaud.replaceChildren(contadorMkt(w.saudacao.length, L.saudacao)); atualizarPrevia(ed); }, ...teclasBalao({ enterTermina: false }) } }, w.saudacao), contSaud)),
      el('p', { slot: 'plan-nota', class: 'peq suave' }, icone('info'), 'O código no fim da mensagem (ADS.001) diz de qual anúncio a conversa veio: o atendimento mostra a origem.'),
    ];
  }
  function passo5(ed) {
    const m = ed.m; const prontas = MK().opcoes.verbas_prontas;
    const outro = ed.verbaOutra || !prontas.includes(m.verba_dia_centavos);
    const campo = outro ? el('label', { slot: 'plan-campo', style: 'max-width:280px' }, 'Quanto por dia?',
      el('span', { slot: 'campo-reais' }, 'R$', el('input', { slot: 'input', id: 'verba-outra', inputMode: 'numeric', value: (m.verba_dia_centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), ...ariaErro(ed, 'verba'),
        on: { input: (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 9); m.verba_dia_centavos = Number(d || 0); e.target.value = (m.verba_dia_centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); mes.textContent = `${reaisC(m.verba_dia_centavos * 30)} por mês`; } } })),
      erroCampo(ed, 'verba')) : null;
    const mes = el('span', { class: 'peq suave', text: `${reaisC(m.verba_dia_centavos * 30)} por mês` });
    return [
      cartoesRadio('Verba por dia', [...prontas.map((v) => ({ id: String(v), nome: reaisC(v), apoio: `${reaisC(v * 30)} por mês` })), { id: 'outro', nome: 'Outro valor', apoio: 'Você digita' }],
        outro ? 'outro' : String(m.verba_dia_centavos), (o) => { if (o.id === 'outro') { ed.verbaOutra = true; redesenharEd('verba-outra'); } else { ed.verbaOutra = false; m.verba_dia_centavos = Number(o.id); redesenharEd(`verba-${o.id}`); } }, { colunas: 4, id: 'verba' }),
      campo, outro ? mes : null,
      // LíderHub (referencia-ui/23): o número grande, o mesmo número em outra escala e de onde ele vem.
      el('div', { slot: 'plan-budget-outlook' }, el('span', { slot: 'outlook-icone' }, icone('banknote')),
        el('div', {}, el('span', { class: 'peq suave', text: 'O que esperar' }),
          el('strong', { slot: 'outlook-numero', text: `cerca de ${reaisC(m.verba_dia_centavos * 30)} em 30 dias` }),
          el('p', { class: 'peq', text: `${reaisC(m.verba_dia_centavos)} por dia · ${reaisC(m.verba_dia_centavos * 7)} por semana. Você pausa quando quiser, no Gerenciador do Meta.` }),
          el('p', { class: 'peq suave', text: 'Conta simples: a verba por dia vezes 30. É o teto planejado, não o gasto garantido. Quantas conversas vêm, o painel ainda não estima: não há campanhas do escritório medidas. Depois que a campanha rodar, a equipe lê os resultados.' }))),
    ];
  }
  function motivoPacote(ed) {
    const c = ed.c;
    if (sujoEd(ed)) return 'Salve as alterações antes de gerar o pacote.';
    if (c.pendencias.length) return `${comFalta(c.pendencias[0].texto)}.`;
    if (c.pacote_atual) return 'O pacote já está em dia com a campanha.';
    if (MODO_API && SESSAO?.papel !== 'advogada') return 'Só a advogada confere a publicidade e gera o pacote.';
    if (ed.conferidos.size < (MK().opcoes.conferencia_oab || []).length) return 'Falta: conferir a publicidade (OAB).';
    return '';
  }
  async function gerarPacoteMkt(ed) {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing pacote ${ed.id} --versao ${ed.c.versao} --conferi --por "${D.usuario.nome}"`); return; }
    try { const r = await acaoMkt({ acao: 'marketing_pacote', campanha: ed.id, versao: ed.c.versao, conferi: true }); trocarCampanha(ed, r.resultado); ed.conferidos.clear(); avisar(r.mensagem); } catch { /* aviso já mostrado */ }
    redesenharEd();
  }
  function passo6(ed) {
    const c = ed.c; const m = ed.m;
    const pend = (p) => c.pendencias.filter((x) => x.passo === p);
    const p = c.publico;
    const quem = `Brasil inteiro, ${p.sexo === 'todos' ? 'todas as pessoas' : p.sexo}, ${p.idade_min === 65 ? '65 anos ou mais' : `${p.idade_min} a ${p.idade_max}${p.idade_max === 65 ? ' ou mais' : ''} anos`}.`;
    const linha = (passo, ic, rotulo, valor) => { const pp = pend(passo); return el('div', { slot: 'plan-review-linha', 'data-estado': pp.length ? 'pendente' : null },
      el('span', { slot: 'plan-review-situacao', 'aria-label': pp.length ? 'Pendente' : 'Em dia' }, icone(pp.length ? 'triangle-exclamation-point' : 'circle-check')),
      el('span', { slot: 'plan-review-rotulo' }, icone(ic), rotulo), el('span', { slot: 'plan-review-valor' }, el('span', { text: valor }), pp.length ? el('span', { class: 'peq', text: pp.map((x) => x.texto).join(' ') }) : null),
      botao('Mudar', { variante: 'fantasma', on: { click: () => irPasso(ed.id, passo) } })); };
    const resumo = el('div', { slot: 'plan-review' },
      linha(1, 'target', 'Tema', c.servico_nome),
      linha(2, 'users', 'Quem vê', quem),
      linha(3, 'image', 'Anúncios', `${c.anuncios.length} anúncio${c.anuncios.length > 1 ? 's' : ''} · título “${c.titulo}”`),
      linha(4, 'message-circle', 'WhatsApp', c.whatsapp.numero || 'Falta o número'),
      linha(5, 'banknote', 'Verba', `${reaisC(c.verba_dia_centavos)} por dia (${reaisC(c.verba_dia_centavos * 30)} em 30 dias)`));
    const emDia = [quem, 'Textos e título dentro dos limites do Meta.', c.alertas.length ? null : 'Texto sem os termos que a OAB costuma recusar.', c.anuncios.every((a) => a.midia) ? 'Todos os anúncios com imagem ou vídeo.' : null].filter(Boolean);
    const prontidao = el('div', { slot: 'plan-readiness' },
      el('div', { slot: 'plan-readiness-cab' }, el('strong', { text: 'Pronto para gerar o pacote?' }), c.pendencias.length ? selo(`${c.pendencias.length} pendente${c.pendencias.length > 1 ? 's' : ''}`, 'pendente') : selo('Tudo em dia', 'assinado', 'circle-check')),
      sujoEd(ed) ? el('p', { class: 'peq', text: 'Salve as alterações antes de gerar o pacote.' }) : null,
      c.pendencias.length ? el('ul', {}, c.pendencias.map((x) => el('li', {}, icone('circle-dashed'), el('span', { text: x.texto }), botao(`Ir ao passo ${x.passo}`, { variante: 'contorno', on: { click: () => irPasso(ed.id, x.passo) } })))) : null,
      el('details', {}, el('summary', { text: `${emDia.length} ite${emDia.length > 1 ? 'ns' : 'm'} em dia` }), el('ul', {}, emDia.map((t) => el('li', {}, icone('circle-check'), t)))));
    const alertas = c.alertas.length ? el('div', { slot: 'callout', 'data-estado': 'pendente' }, icone('triangle-exclamation-point'), el('div', {}, el('strong', { text: 'Confira estes trechos (publicidade da advocacia)' }),
      el('div', { class: 'peq', text: 'Não impede o pacote: é um alerta. A advogada decide se o trecho fica.' }), listaAlertas(c.alertas))) : null;
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const conferencia = el('fieldset', { slot: 'conferencia-oab', disabled: !advogada || c.pacote_atual || null },
      el('legend', {}, el('strong', { text: 'Conferência da advogada' }), el('span', { class: 'peq suave', text: ' · Código de Ética da OAB, art. 39 a 47, e Provimento 205/2021' })),
      (MK().opcoes.conferencia_oab || []).map((t, k) => el('label', { slot: 'checkbox' }, el('input', { type: 'checkbox', checked: ed.conferidos.has(k), on: { change: (e) => { e.target.checked ? ed.conferidos.add(k) : ed.conferidos.delete(k); redesenharEd(`conf-${k}`); } }, id: `conf-${k}` }), el('span', { text: t }))),
      advogada ? null : el('p', { class: 'peq suave', text: 'Só a advogada confere a publicidade e gera o pacote.' }));
    const nome = ed.mudandoNome
      ? el('div', { slot: 'plan-campo' }, el('label', { for: 'nome-camp', text: 'Nome da campanha' }),
        // LíderHub (07/12/2026): o nome mostra o contador dentro do campo, como o título do anúncio.
        (() => { const cont = el('span', { slot: 'contador-vivo' }, contadorMkt(m.nome.length, 120)); return el('span', { slot: 'campo-contado', 'data-linha': '' }, el('input', { slot: 'input', id: 'nome-camp', value: m.nome, maxlength: '120', on: { input: (e) => { m.nome = e.target.value; cont.replaceChildren(contadorMkt(m.nome.length, 120)); } } }), cont); })(),
        el('div', { class: 'linha' }, el('button', { type: 'button', slot: 'link', on: { click: () => { m.nome = nomePadraoMkt(m); redesenharEd('nome-camp'); } } }, `Usar o padrão: ${nomePadraoMkt(m)}`), el('span', { class: 'espaco' }),
          botao('Cancelar', { variante: 'fantasma', on: { click: () => { m.nome = c.nome; ed.mudandoNome = false; redesenharEd(); } } }),
          botao('Salvar o nome', { variante: 'contorno', escrita: true, on: { click: async () => { if (!m.nome.trim()) { ed.erros = { nome: 'Escreva o nome da campanha.' }; return redesenharEd('nome-camp'); } ed.erros = {}; if (await salvarEd(ed)) ed.mudandoNome = false; redesenharEd(); } } })),
        erroCampo(ed, 'nome'))
      : el('p', { slot: 'plan-nome' }, el('span', { class: 'suave', text: 'Nome da campanha: ' }), el('strong', { text: c.nome }), ' ', el('button', { type: 'button', slot: 'link', on: { click: () => { ed.mudandoNome = true; redesenharEd('nome-camp'); } } }, icone('pencil'), 'Mudar o nome'));
    const pacote = c.pacote ? el('div', { slot: 'callout', 'data-estado': c.pacote_atual ? 'assinado' : 'pendente' }, icone('package'), el('div', {},
      el('strong', { text: c.pacote_atual ? 'Pacote gerado e em dia' : 'A campanha mudou depois do pacote' }),
      el('div', { class: 'peq', text: `Gerado em ${dataBR(c.pacote.em)} às ${c.pacote.em.slice(11, 16)}${c.pacote.por ? ` por ${semFict(c.pacote.por)}` : ''}. ${c.pacote_atual ? 'A conta de publicação publica, pausado: veja PUBLICAR.md na pasta da campanha.' : 'Gere de novo para a conta de publicação publicar a versão atual.'}` }),
      el('div', { class: 'peq mono', title: c.pacote.hash }, `SHA-256 ${curtoHash(c.pacote.hash)} `, el('button', { type: 'button', slot: 'link', on: { click: () => copiar(c.pacote.hash, 'Hash do pacote copiado.') } }, 'Copiar')))) : null;
    return [resumo, prontidao, alertas, blocoEquipe(ed, () => auditoriaDaEquipe(ed)), conferencia, nome, pacote];
  }
  /** Prévia ao vivo (LíderHub: painel de 384 px, cartão de 336, Feed e WhatsApp). */
  function previaMkt(ed) {
    const col = el('aside', { slot: 'plan-preview-column', 'aria-label': 'Prévia do anúncio' });
    col._ed = ed;
    desenharPrevia(col, ed);
    return col;
  }
  function atualizarPrevia(ed) { const col = document.querySelector('[data-slot="plan-preview-column"]'); if (col) desenharPrevia(col, ed); }
  function desenharPrevia(col, ed) {
    const i = Math.min(ed.sel, ed.c.anuncios.length - 1);
    const a = ed.c.anuncios[i]; const am = ed.m.anuncios[i]; const m = ed.m;
    const toggle = el('div', { role: 'radiogroup', 'aria-label': 'Onde ver', slot: 'segmentos', 'data-tamanho': 'p' },
      [['feed', 'Feed'], ['whats', 'WhatsApp']].map(([v, t]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(ed.previa === v), on: { click: () => { ed.previa = v; desenharPrevia(col, ed); } } }, t)));
    const texto = am.texto || '';
    const corte = texto.length > 125 ? [texto.slice(0, 125).replace(/\s+\S*$/, ''), '… ', el('span', { class: 'suave', text: 'Ver mais' })] : [texto];
    const feed = el('div', { slot: 'previa-feed' },
      el('div', { slot: 'previa-feed-cab' }, el('span', { slot: 'avatar', 'data-tamanho': 'p' }, 'ADV'), el('div', {}, el('strong', { text: 'Página do escritório' }), el('div', { class: 'peq suave' }, 'Patrocinado · ', icone('globe')))),
      el('p', { slot: 'previa-feed-texto', class: texto ? null : 'suave' }, ...(texto ? corte : ['O texto do anúncio aparece aqui.'])),
      el('div', { slot: 'previa-feed-midia' }, a.midia ? miniaturaMidia(ed, a, 336) : el('span', { class: 'peq suave' }, icone('image'), 'Sem imagem ou vídeo ainda')),
      el('div', { slot: 'previa-feed-rodape' }, el('div', {}, el('div', { class: 'peq suave', text: 'WHATSAPP' }), el('strong', { text: m.titulo || 'Título do anúncio' })), el('span', { slot: 'previa-feed-botao' }, 'Enviar mensagem')),
      el('div', { slot: 'previa-feed-acoes', class: 'peq suave' }, el('span', {}, icone('thumbs-up'), 'Curtir'), el('span', {}, icone('message-circle'), 'Comentar'), el('span', {}, icone('share'), 'Compartilhar')));
    const whats = el('div', { slot: 'previa-whats' },
      el('div', { slot: 'previa-whats-cab' }, el('span', { slot: 'avatar', 'data-tamanho': 'p' }, 'ADV'), el('strong', { text: 'Escritório' })),
      el('div', { slot: 'previa-whats-fio' },
        el('div', { slot: 'previa-balao', 'data-lado': 'pessoa' }, m.whatsapp.mensagem || 'Mensagem pronta'),
        m.whatsapp.saudacao ? el('div', { slot: 'previa-balao', 'data-lado': 'escritorio' }, m.whatsapp.saudacao) : null),
      el('p', { class: 'peq suave', text: 'Já vem escrita; a pessoa só toca em enviar.' }));
    col.replaceChildren(el('div', { slot: 'previa-cartao' }, el('div', { slot: 'previa-cab' }, el('div', {}, el('strong', { text: 'Prévia' }), el('div', { class: 'mono peq suave', title: 'número · formato · tema', text: a.codigo })), el('span', { class: 'espaco' }), toggle),
      ed.previa === 'whats' ? whats : feed));
  }
  window.addEventListener('beforeunload', (e) => { if (rota()[0] === 'marketing' && sujoEd(MK().ed)) e.preventDefault(); });

