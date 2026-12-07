// Ações do painel: caso e edicao (modularização, 0.145.0). Mesmo código de antes: recebe o contexto do
// criarAcoes e o mapa ACOES, e põe as suas ações nele.
import { ETAPAS, BENEFICIOS, TIPOS_ACAO } from '../../../ferramentas/lib/escritorio/caso.mjs';
import { ID_LIXEIRA, PALAVRA_APAGAR } from '../../../ferramentas/lib/escritorio/lixeira.mjs';
import { DATA, recusa, texto, ETAPAS_NOVO_EQUIPE, FASES_CASO, GRUPOS_EDITAVEIS, itemDaTela, idsDeCasos } from './comum.mjs';

export function acoesDoCasoEEdicao(ctx, ACOES) {
  const { leitor, anexoDaLia, esc } = ctx;
  Object.assign(ACOES, {
    /**
     * Novo caso (decisão do dono, 03/12/2026): pelo `adv caso novo`, que recusa caso parecido (mesmo nome ou telefone)
     * sem `mesmo_assim`. A equipe abre até antes do primeiro portão; a advogada, em qualquer etapa. Com `contato`, o caso
     * nasce ligado à conversa do WhatsApp (o número vem do contato, não do navegador).
     */
    caso_novo: {
      async executar(c, s) {
        const nome = texto(c.nome, 'o nome do beneficiário', { max: 120 });
        const apelido = texto(c.apelido, 'o apelido', { max: 40, obrigatorio: false });
        const beneficio = String(c.beneficio || '');
        if (!BENEFICIOS.includes(beneficio)) throw recusa(400, 'beneficio', 'Benefício fora da lista.');
        const fase = String(c.fase || 'administrativa');
        if (!FASES_CASO.includes(fase)) throw recusa(400, 'fase', 'Fase fora da lista.');
        const etapa = String(c.etapa || 'contato');
        if (!ETAPAS.includes(etapa) || etapa === 'encerrado') throw recusa(400, 'etapa', 'Etapa fora da lista.');
        if (s.papel !== 'advogada' && !ETAPAS_NOVO_EQUIPE.includes(etapa)) throw recusa(403, 'papel', 'Só a advogada abre caso depois da triagem (pularia um portão).');
        const telefone = texto(c.telefone, 'o telefone', { max: 30, obrigatorio: false });
        if (telefone && !/^[+\d(][\d\s().-]*$/.test(telefone)) throw recusa(400, 'telefone', 'Telefone só com números.');
        for (const [v, n] of [[nome, 'O nome'], [apelido, 'O apelido']]) if (v.startsWith('-')) throw recusa(400, 'campo', `${n} não pode começar com hífen.`);
        const contato = c.contato ? await leitor.contato(c.contato) : null;
        const r = await leitor.escrever(['caso', 'novo', '--nome', nome, '--beneficio', beneficio, '--fase', fase, '--etapa', etapa, ...(apelido ? ['--apelido', apelido] : []),
          ...(telefone ? ['--telefone', telefone] : []), ...(contato ? ['--contato', contato] : []), ...(c.mesmo_assim === true ? ['--mesmo-assim'] : []), '--por', s.nome, '--escritorio', esc]);
        return { mensagem: `Caso ${r.apelido} criado em ${r.etapa}.${r.parecidos?.length ? ' Fica o aviso: há caso parecido.' : ''}`, resultado: { caso: r.id } };
      },
    },
    /**
     * Editar campos do caso (lista fechada = CAMPOS_* da lib). Contrato só a advogada. O adv registra de/para em
     * `alteracoes` (CPF e RG mascarados), derruba a aprovação do pacote se um campo dele mudar antes da assinatura e
     * recusa mudar modelo e honorários depois de assinado.
     */
    caso_campos: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const grupo = String(c.grupo || '');
        const permitidos = GRUPOS_EDITAVEIS[grupo];
        if (!permitidos) throw recusa(400, 'grupo', 'Grupo de campos fora da lista.');
        if (grupo === 'contrato' && s.papel !== 'advogada') throw recusa(403, 'papel', 'Só a advogada muda os dados do contrato.');
        const valores = c.valores && typeof c.valores === 'object' && !Array.isArray(c.valores) ? Object.entries(c.valores) : [];
        if (!valores.length || valores.length > 20) throw recusa(400, 'campo', 'Mande de 1 a 20 campos.');
        const args = [];
        for (const [k, v] of valores) {
          if (!permitidos.includes(k)) throw recusa(400, 'campo', `Campo fora da lista: ${k}.`);
          const t = typeof v === 'boolean' ? (v ? 'sim' : 'não') : texto(v, k, { max: 300, obrigatorio: false });
          if (t.startsWith('-')) throw recusa(400, 'campo', `${k} não pode começar com hífen.`);
          args.push(`--${k}`, t);
        }
        const pasta = await leitor.pastaDoCaso(id);
        await leitor.escrever(['caso', grupo, '--caso', pasta, ...args, '--por', s.nome]);
        return { mensagem: `${{ cliente: 'Dados do cliente', beneficio: 'Dados do benefício', contrato: 'Dados do contrato' }[grupo]} gravados.`, resultado: { caso: id, grupo, campos: valores.map(([k]) => k) } };
      },
    },
    /** Nota do caso (item 210): texto fixo da ficha, equipe e advogada; reescreve, com de/para no histórico. Texto pela entrada padrão. */
    caso_nota: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const t = String(c.texto ?? '');
        if (t.length > 1000) throw recusa(400, 'texto', 'A nota do caso vai até 1.000 caracteres.');
        const pasta = await leitor.pastaDoCaso(id);
        await leitor.escrever(['caso', 'nota', '--caso', pasta, ...(t.trim() ? ['--texto', '-'] : ['--limpar']), '--por', s.nome], t.trim() ? { entrada: t } : undefined);
        return { mensagem: t.trim() ? 'Nota do caso gravada.' : 'Nota do caso apagada.', resultado: { caso: id } };
      },
    },
    /** Arquivar e desarquivar (reversível; só a advogada). O adv recusa com prazo aberto ou compromisso por vir. */
    caso_arquivar: {
      papel: 'advogada',
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const motivo = texto(c.motivo, 'o motivo', { max: 200, obrigatorio: !c.desfazer });
        const pasta = await leitor.pastaDoCaso(id);
        await leitor.escrever(['caso', 'arquivar', '--caso', pasta, '--por', s.nome, ...(c.desfazer ? ['--desfazer'] : ['--motivo', motivo])]);
        return { mensagem: c.desfazer ? 'Caso desarquivado: voltou ao funil na mesma etapa.' : 'Caso arquivado: saiu do funil. Ele fica em Casos › Arquivados.', resultado: { caso: id, arquivado: !c.desfazer } };
      },
    },
    /**
     * Excluir caso criado por engano (só a advogada): com `previa`, o adv diz se pode; para excluir, o apelido digitado.
     * Qualquer caso com algo registrado se arquiva (o adv recusa).
     */
    caso_excluir: {
      papel: 'advogada',
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const pasta = await leitor.pastaDoCaso(id);
        if (c.previa) {
          const r = await leitor.escrever(['caso', 'excluir', '--caso', pasta, '--escritorio', esc]);
          return { mensagem: 'Prévia: nada foi excluído.', resultado: { caso: id, previa: true, pode: r.pode, avisos: r.avisos || [] } };
        }
        const conf = texto(c.confirmacao, 'o apelido digitado', { max: 60 });
        if (conf.startsWith('-')) throw recusa(400, 'confirmacao', 'Digite o apelido do caso.');
        const motivo = texto(c.motivo, 'o motivo', { max: 300, obrigatorio: false });
        const r = await leitor.escrever(['caso', 'excluir', '--caso', pasta, '--confirmar', conf, '--por', s.nome, '--escritorio', esc, ...(motivo ? ['--motivo', motivo] : [])]);
        return { mensagem: 'Caso na lixeira: dá para restaurar em Ajustes › Lixeira.', resultado: { caso: id, excluido: true, lixeira: r.lixeira } };
      },
    },
    /** Editar um item do caso (anotação, prazo, compromisso), pela posição e a impressão que a tela mostrou (Lote B). */
    item_editar: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const { lista, indice, chave } = itemDaTela(c);
        if (!c.campos || typeof c.campos !== 'object' || Array.isArray(c.campos) || !Object.keys(c.campos).length) throw recusa(400, 'campos', 'Nada para mudar.');
        const campos = Object.fromEntries(Object.entries(c.campos).map(([k, v]) => [k, texto(v, k, { max: 500, obrigatorio: false })]));
        const r = await leitor.escrever(['caso', 'editar', '--caso', await leitor.pastaDoCaso(id), '--lista', lista, '--indice', String(indice), '--chave', chave, '--campos', JSON.stringify(campos), '--por', s.nome]);
        return { mensagem: lista === 'prazos' && (r.mudou || []).includes('vencimento') ? 'Prazo editado. A data mudou: precisa de nova conferência.' : 'Editado (fica no histórico do caso).', resultado: { caso: id, mudou: r.mudou || [] } };
      },
    },
    /** Excluir um item do caso: vai para a lixeira. A equipe também (restaura depois). */
    item_excluir: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const { lista, indice, chave } = itemDaTela(c);
        const motivo = texto(c.motivo, 'o motivo', { max: 300, obrigatorio: false });
        const r = await leitor.escrever(['caso', 'excluir-item', '--caso', await leitor.pastaDoCaso(id), '--lista', lista, '--indice', String(indice), '--chave', chave, '--por', s.nome, ...(motivo ? ['--motivo', motivo] : [])]);
        return { mensagem: 'Na lixeira: dá para restaurar.', resultado: { caso: id, lixeira: r.id } };
      },
    },
    /** Documento do caso: renomear, mover para outro caso ou mandar para a lixeira (Lote B). */
    documento: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const rel = texto(c.arquivo, 'o documento', { max: 300 });
        if (!rel.startsWith('documentos/') || rel.split('/').includes('..')) throw recusa(400, 'arquivo', 'Documento inválido.');
        const pasta = await leitor.pastaDoCaso(id);
        const op = String(c.op || '');
        if (op === 'renomear') {
          const r = await leitor.escrever(['documentos', 'renomear', '--caso', pasta, '--arquivo', rel, '--nome', texto(c.nome, 'o nome novo', { max: 120 }), '--por', s.nome]);
          return { mensagem: 'Renomeado.', resultado: { caso: id, ...r } };
        }
        if (op === 'mover') {
          const [para] = idsDeCasos(c.para);
          await leitor.pastaDoCaso(para);
          const r = await leitor.escrever(['documentos', 'mover', '--caso', pasta, '--arquivo', rel, '--para', para, '--por', s.nome]);
          return { mensagem: `Movido para o caso ${para}, em 00-recebidos.`, resultado: { caso: id, ...r } };
        }
        if (op === 'excluir') {
          const motivo = texto(c.motivo, 'o motivo', { max: 300, obrigatorio: false });
          const r = await leitor.escrever(['documentos', 'excluir', '--caso', pasta, '--arquivo', rel, '--por', s.nome, ...(motivo ? ['--motivo', motivo] : [])]);
          return { mensagem: 'Documento na lixeira: dá para restaurar.', resultado: { caso: id, lixeira: r.id } };
        }
        throw recusa(400, 'op', 'Documento: renomear, mover ou excluir.');
      },
    },
    /** Restaurar da lixeira (equipe e advogada). */
    lixeira_restaurar: {
      async executar(c, s) {
        const idL = String(c.id || '');
        if (!ID_LIXEIRA.test(idL)) throw recusa(400, 'id', 'Item da lixeira inválido.');
        const r = await leitor.escrever(['lixeira', 'restaurar', '--id', idL, '--por', s.nome, '--escritorio', esc]);
        return { mensagem: 'Restaurado ao lugar.', resultado: { id: idL, tipo: r.tipo, caso: r.caso } };
      },
    },
    /** Apagar de vez (sem volta): só a advogada, com a palavra APAGAR digitada. */
    lixeira_apagar: {
      papel: 'advogada',
      async executar(c, s) {
        const idL = String(c.id || '');
        if (!ID_LIXEIRA.test(idL)) throw recusa(400, 'id', 'Item da lixeira inválido.');
        if (String(c.confirmacao || '').trim() !== PALAVRA_APAGAR) throw recusa(400, 'confirmacao', `Digite ${PALAVRA_APAGAR} para apagar de vez.`);
        await leitor.escrever(['lixeira', 'apagar', '--id', idL, '--confirmar', PALAVRA_APAGAR, '--por', s.nome, '--escritorio', esc]);
        return { mensagem: 'Apagado de vez.', resultado: { id: idL } };
      },
    },
    anotar: {
      async executar(c, s) {
        const t = texto(c.texto, 'o texto da anotação');
        const ids = idsDeCasos(c.casos);
        for (const id of ids) await leitor.escrever(['caso', 'anotar', '--caso', await leitor.pastaDoCaso(id), '--texto', t, '--por', s.nome]);
        return { mensagem: ids.length > 1 ? `Anotado em ${ids.length} casos.` : 'Anotado.', resultado: { casos: ids } };
      },
    },
    /**
     * Juntar ao caso um anexo da conversa com a Lia (proposta dela, confirmada pela pessoa): copia para
     * documentos/00-recebidos/ pelo `adv documentos receber`. Só a advogada (é quem anexa) e só anexo da própria conversa.
     */
    juntar: {
      papel: 'advogada',
      async executar(c, s) {
        if (!anexoDaLia) throw recusa(409, 'executor_desligado', 'A Lia está desligada: ligue o servidor do painel com --executor.');
        const a = anexoDaLia(String(c.conversa || ''), String(c.anexo || ''), s);
        const caso = String(c.caso || '');
        const r = await leitor.escrever(['documentos', 'receber', '--caso', await leitor.pastaDoCaso(caso), '--arquivo', a.caminho, '--nome', a.nome, '--por', s.nome]);
        return { mensagem: r.duplicado_de ? `Juntado ao caso (igual a ${r.duplicado_de}).` : 'Juntado ao caso, em documentos/00-recebidos.', resultado: { caso, ...r } };
      },
    },
    /** Nova data para a próxima ação de um ou mais casos (a descrição continua, salvo se vier outra). */
    remarcar: {
      async executar(c, s) {
        const data = String(c.data || '');
        if (!DATA.test(data) || Number.isNaN(Date.parse(`${data}T12:00:00Z`))) throw recusa(400, 'data', 'Data inválida.');
        const ids = idsDeCasos(c.casos);
        const d = await leitor.painel();
        const nova = texto(c.descricao, 'a descrição', { max: 200, obrigatorio: false });
        // Tipo da próxima ação (TIPOS_ACAO, lista fechada): só registro, para o ícone.
        const tipo = c.tipo == null || c.tipo === '' ? '' : String(c.tipo);
        if (tipo && !TIPOS_ACAO.includes(tipo)) throw recusa(400, 'tipo', 'Tipo de ação inválido.');
        const falta = [];
        for (const id of ids) {
          const atual = (d.painel?.casos || []).find((x) => x.id === id)?.proxima_acao || {};
          const descricao = nova || atual.descricao;
          if (!descricao) { falta.push(id); continue; }
          await leitor.escrever(['caso', 'proxima', '--caso', await leitor.pastaDoCaso(id), '--descricao', descricao, '--data', data, ...(atual.responsavel ? ['--responsavel', atual.responsavel] : []), ...(tipo ? ['--tipo', tipo] : [])]);
        }
        if (falta.length === ids.length) throw recusa(400, 'descricao', 'Sem próxima ação para remarcar: escreva a descrição.');
        return { mensagem: `Remarcado para ${data.split('-').reverse().join('/')}${falta.length ? ` (${falta.length} sem próxima ação ficaram de fora)` : ''}.`, resultado: { casos: ids.filter((x) => !falta.includes(x)), data, sem_acao: falta } };
      },
    },
    /** Trocar o responsável pelo caso (edição na célula da Lista). Só pessoas do escritório, ou ninguém. */
    caso_responsavel: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const nome = String(c.nome || '').trim();
        const equipe = (await leitor.painel()).painel?.equipe || [];
        if (nome.startsWith('-') || (nome && nome !== s.nome && !equipe.includes(nome))) throw recusa(400, 'nome', 'Pessoa fora da equipe do escritório.');
        await leitor.escrever(['caso', 'responsavel', '--caso', await leitor.pastaDoCaso(id), '--nome', nome, '--por', s.nome]);
        return { mensagem: nome ? `Responsável: ${nome}.` : 'Caso sem responsável.', resultado: { caso: id, responsavel: nome } };
      },
    },
    /**
     * Mover o caso de etapa (arrastar no Kanban ou "Mover para…"). Quem passa portão é o adv: ele recusa sair de
     * viabilidade, estratégia ou revisão sem a decisão da advogada e recusa pular portão. Encerrar é pelo desfecho.
     * Voltar e pular etapas pedem nota; pular pede o motivo, que vai para o histórico.
     */
    etapa: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const para = String(c.para || '');
        if (!ETAPAS.includes(para) || para === 'encerrado') throw recusa(400, 'etapa', para === 'encerrado' ? 'Para encerrar, registre o desfecho.' : 'Etapa inválida.');
        const caso = ((await leitor.painel()).painel?.casos || []).find((x) => x.id === id);
        if (!caso) throw recusa(404, 'caso', 'Caso não encontrado.');
        if (caso.etapa === 'encerrado') throw recusa(400, 'etapa', 'O caso está encerrado.');
        if (caso.etapa === para) throw recusa(400, 'etapa', 'O caso já está nessa etapa.');
        const volta = ETAPAS.indexOf(para) < ETAPAS.indexOf(caso.etapa);
        const nota = texto(c.nota, 'a nota', { max: 300, obrigatorio: volta });
        const pular = texto(c.pular_motivo, 'o motivo para pular etapas', { max: 300, obrigatorio: false });
        const pasta = await leitor.pastaDoCaso(id);
        await leitor.escrever(['caso', 'etapa', para, '--caso', pasta, '--por', s.nome, ...(nota ? ['--nota', nota] : []), ...(pular ? ['--pular-motivo', pular] : [])]);
        return { mensagem: `${volta ? 'Voltou' : 'Foi'} para ${para}.`, resultado: { caso: id, de: caso.etapa, para } };
      },
    },
    /**
     * Ligar a um caso a intimação que a vigia achou SEM CASO (auditoria de UX, 05/12/2026: o painel só dizia "ligue pelo
     * terminal"). O adv vincula o processo e abre o prazo PROVISÓRIO, como a vigia faria; equipe e advogada, com quem fez.
     */
    intimacao_ligar: {
      async executar(c, s) {
        const [id] = idsDeCasos(c.caso);
        const intimacao = String(c.intimacao || '');
        if (!/^[\w.:-]{1,80}$/.test(intimacao)) throw recusa(400, 'intimacao', 'Intimação inválida.');
        const r = await leitor.escrever(['vigia', 'ligar', '--intimacao', intimacao, '--caso', await leitor.pastaDoCaso(id), '--por', s.nome, '--escritorio', leitor.escritorio]);
        const venc = r?.prazo?.vencimento ? r.prazo.vencimento.split('-').reverse().join('/') : '';
        return { mensagem: `Intimação ligada ao caso.${venc ? ` Prazo provisório até ${venc}: confira o prazo real.` : ''}`, resultado: { caso: id, prazo: r?.prazo || null, processo: r?.processo_vinculado || '' } };
      },
    },
  });
}
