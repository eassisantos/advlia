// Ações do painel: portoes e whatsapp (modularização, 0.145.0). Mesmo código de antes: recebe o contexto do
// criarAcoes e o mapa ACOES, e põe as suas ações nele.
import { createHash } from 'node:crypto';
import { DECISOES_VIABILIDADE, DECISOES_PORTAO, DESTINOS_DEVOLUCAO } from '../../../ferramentas/lib/escritorio/caso.mjs';
import { HASH } from '../../../ferramentas/lib/nucleo/hash.mjs';
import { MOTIVOS_FECHAMENTO, FASES } from '../../../ferramentas/lib/atendimento/regras.mjs';
import { recusa, texto } from './comum.mjs';

export function acoesDePortoesEWhatsapp(ctx, ACOES) {
  const { leitor, esc, conferirDono, pessoasDaEquipe } = ctx;
  Object.assign(ACOES, {
    /** Aprovar, assinar ou decidir um portão ou o pacote de contratação, com o hash que a tela mostrou. */
    aprovar: {
      papel: 'advogada',
      async executar(c, s) {
        const a = await leitor.aprovacao(String(c.id || ''));
        const hash = String(c.hash || '').toLowerCase();
        if (!HASH.test(hash)) throw recusa(400, 'hash', 'Falta o hash do que foi mostrado.');
        if (hash !== a.pacote) throw recusa(409, 'hash', 'O arquivo mudou depois de ser mostrado: o hash não confere. A tela foi atualizada; confira de novo.');
        const pasta = await leitor.pastaDoCaso(a.caso);
        const motivo = texto(c.motivo, 'o motivo', { max: 300, obrigatorio: false });
        const decisao = String(c.decisao || '');
        let args;
        if (a.tipo === 'contrato') {
          if (decisao !== 'aprovar') throw recusa(400, 'decisao', 'O pacote de contratação só se aprova (para pedir mudança, devolva com observação).');
          args = ['peca', 'contratacao', '--caso', pasta, '--aprovar', '--data', a.pacote_de, '--hash', hash, '--por', s.nome];
        } else {
          const validas = a.portao === 1 ? DECISOES_VIABILIDADE : DECISOES_PORTAO[a.portao];
          if (!validas?.includes(decisao)) throw recusa(400, 'decisao', `Decisão: ${(validas || []).join(', ')}.`);
          if (decisao === 'devolver' && !motivo) throw recusa(400, 'motivo', 'Diga o que precisa mudar.');
          // Devolver: para a IA (o especialista que preparou) ou para uma pessoa da equipe (lista do escritório).
          const para = decisao === 'devolver' ? String(c.para || 'ia') : '';
          if (para && !DESTINOS_DEVOLUCAO.includes(para)) throw recusa(400, 'para', 'Devolver para a IA ou para uma pessoa.');
          const pessoa = para === 'pessoa' ? texto(c.pessoa, 'para quem', { max: 80 }) : '';
          if (pessoa && !(await pessoasDaEquipe()).includes(pessoa)) throw recusa(400, 'pessoa', 'Escolha uma pessoa da equipe do escritório.');
          args = a.portao === 1 ? ['caso', 'decidir', '--caso', pasta, '--decisao', decisao] : ['caso', 'aprovar', '--caso', pasta, '--portao', String(a.portao), '--decisao', decisao];
          args.push('--hash', hash, '--por', s.nome, ...(motivo ? ['--motivo', motivo] : []), ...(para ? ['--para', para] : []), ...(pessoa ? ['--pessoa', pessoa] : []));
        }
        const r = await leitor.escrever(args);
        const mensagem = decisao === 'devolver' ? `Devolvido ${r?.pedido?.pessoa ? `para ${r.pedido.pessoa}` : 'para a IA refazer'}, com o hash do que foi lido.`
          : decisao === 'assumir' ? 'A etapa está com você: a automação não mexe nela até a sua próxima decisão.' : 'Decisão registrada, com o hash do que foi lido.';
        return { mensagem, resultado: { decisao, pacote: hash, caso: a.caso, registro: r } };
      },
    },
    /** Devolver: nos portões, é a decisão "devolver" (pedido para a IA ou para uma pessoa); no pacote de contratação, anotação. */
    devolver: {
      papel: 'advogada',
      async executar(c, s) {
        const a = await leitor.aprovacao(String(c.id || ''));
        const motivo = texto(c.motivo, 'o que precisa mudar', { max: 300 });
        if (a.portao) return ACOES.aprovar.executar({ ...c, decisao: 'devolver', hash: c.hash || a.pacote }, s);
        const pasta = await leitor.pastaDoCaso(a.caso);
        await leitor.escrever(['caso', 'anotar', '--caso', pasta, '--texto', `Devolvido (${a.tipo === 'contrato' ? 'pacote de contratação' : 'viabilidade'}): ${motivo}`, '--por', s.nome]);
        return { mensagem: 'Devolvido com a observação (anotada no caso).', resultado: { caso: a.caso } };
      },
    },
    /** Assumir, devolver à assistente ou resolver a fila de um contato do WhatsApp. */
    whatsapp: {
      async executar(c, s) {
        const sub = String(c.sub || '');
        if (!['assumir', 'devolver', 'resolver'].includes(sub)) throw recusa(400, 'sub', 'Ação do WhatsApp: assumir, devolver ou resolver.');
        const id = await leitor.contato(c.contato);
        const { tomar } = await conferirDono(id, s, c.forcar);
        // Motivo de fechamento (item 137): só ao resolver, só da lista fechada, ou nenhum.
        const motivo = sub === 'resolver' && c.motivo ? String(c.motivo) : '';
        if (motivo && !Object.hasOwn(MOTIVOS_FECHAMENTO, motivo)) throw recusa(400, 'motivo', 'Motivo de fechamento fora da lista.');
        await leitor.escrever(['whatsapp', sub, '--contato', id, '--por', s.nome, ...(motivo ? ['--motivo', motivo] : []), ...(tomar ? ['--forcar'] : []), '--escritorio', esc]);
        if (tomar && sub === 'assumir') return { mensagem: 'Conversa tomada: agora está com você.', resultado: { contato: id, sub } };
        // Avaliação ao encerrar (item 96): pedida por quem resolve, se o escritório ligou; falhar não desfaz o resolver.
        if (sub === 'resolver' && c.avaliar === true) {
          try {
            await leitor.escrever(['whatsapp', 'avaliar', '--contato', id, '--por', s.nome, '--escritorio', esc]);
            return { mensagem: 'Resolvida. A avaliação (nota de 1 a 5) sai em 1 minuto.', resultado: { contato: id, sub, motivo: motivo || null, avaliacao: true } };
          } catch (e) {
            return { mensagem: `Resolvida. A avaliação não foi pedida: ${e.message}`, resultado: { contato: id, sub, motivo: motivo || null, avaliacao: false } };
          }
        }
        return { mensagem: { assumir: 'Conversa assumida: a assistente não responde mais nela.', devolver: 'Conversa devolvida à assistente.', resolver: motivo ? `Resolvida: ${MOTIVOS_FECHAMENTO[motivo].nome.toLowerCase()}.` : 'Resolvida (sem motivo).' }[sub], resultado: { contato: id, sub, motivo: motivo || null } };
      },
    },
    /** Nota interna da conversa (item 160): fica no atendimento, nunca vai ao cliente; @ só nomes de quem está no painel. */
    whatsapp_nota: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const texto = String(c.texto || '').trim();
        if (!texto || texto.length > 1000) throw recusa(400, 'texto', 'A nota vai de 1 a 1.000 caracteres.');
        const mencoes = (Array.isArray(c.mencoes) ? c.mencoes : []).map((m) => String(m).trim().slice(0, 80)).filter(Boolean).slice(0, 10);
        const r = await leitor.escrever(['whatsapp', 'nota', '--contato', id, '--texto', texto, '--por', s.nome, ...(mencoes.length ? ['--mencoes', mencoes.join(',')] : []), '--escritorio', esc]);
        return { mensagem: mencoes.length ? `Nota gravada; ${mencoes.join(', ')} ve${mencoes.length > 1 ? 'em' : 'ê'} em Menções.` : 'Nota interna gravada. Não vai ao cliente.', resultado: { contato: id, nota: r?.id || null } };
      },
    },
    /** Útil / não útil numa resposta da assistente (item 246): só a equipe vê; serve para rever roteiros e critérios. */
    whatsapp_utilidade: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const mensagem = String(c.mensagem || '');
        if (!mensagem || mensagem.length > 120) throw recusa(400, 'mensagem', 'Mensagem inválida.');
        const nota = c.nota == null ? '' : String(c.nota);
        if (nota && !['util', 'nao_util'].includes(nota)) throw recusa(400, 'nota', 'A marca é útil ou não útil.');
        await leitor.escrever(['whatsapp', 'utilidade', '--contato', id, '--mensagem', mensagem, '--nota', nota, '--por', s.nome, '--escritorio', esc]);
        return { mensagem: nota ? `Marcada como ${nota === 'util' ? 'útil' : 'não útil'}. Só a equipe vê.` : 'Marca tirada.', resultado: { contato: id, mensagem, nota } };
      },
    },
    /** Soneca (item 155): some da lista até a data (1 hora a 30 dias) ou até a pessoa escrever; `ate` vazio tira. */
    /** "Mostrar dados" (LGPD): registra quem abriu a conversa sem máscara; o front só pede a conversa depois disso. */
    whatsapp_revelar: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        await leitor.escrever(['whatsapp', 'revelar', '--contato', id, '--por', s.nome, '--escritorio', esc]);
        return { mensagem: 'Revelação registrada.', resultado: { contato: id } };
      },
    },
    whatsapp_soneca: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const ate = String(c.ate || '');
        if (ate && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(ate)) throw recusa(400, 'ate', 'Data da soneca inválida.');
        await leitor.escrever(['whatsapp', 'soneca', '--contato', id, ...(ate ? ['--ate', ate.slice(0, 16)] : ['--limpar']), '--por', s.nome, '--escritorio', esc]);
        return { mensagem: ate ? 'Conversa em soneca: volta na data ou quando a pessoa escrever.' : 'Soneca tirada: a conversa voltou para a lista.', resultado: { contato: id, ate: ate || null } };
      },
    },
    /** Resposta sugerida para a equipe copiar e enviar ela mesma (o painel não envia). Passa pelas guardas do adv. */
    sugestao: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const t = String(c.texto ?? '').trim();
        if (!t) throw recusa(400, 'campo', 'Falta o texto da sugestão.');
        if (t.length > 2000) throw recusa(400, 'campo', 'A sugestão passa de 2.000 caracteres.');
        await leitor.escrever(['whatsapp', 'sugestao', '--contato', id, '--texto', t, '--por', s.nome, '--escritorio', esc]);
        return { mensagem: 'Sugestão guardada. Copie e envie pelo WhatsApp do escritório.', resultado: { contato: id } };
      },
    },
    /**
     * Enviar a resposta ao cliente (decisão do dono, 02/12/2026): uma pessoa, um contato, um clique. O painel não tem o
     * token: o adv põe na fila do serviço do WhatsApp (conta claude), que envia com a janela de 24 h aberta (fora dela,
     * o convite pelo modelo aprovado). Só em conversa assumida; o texto passa pelas guardas conforme o papel de quem envia.
     */
    enviar: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const t = String(c.texto ?? '').trim();
        if (!t) throw recusa(400, 'campo', 'Falta o texto da resposta.');
        if (t.length > 4096) throw recusa(400, 'campo', 'A resposta passa de 4.096 caracteres.');
        const { e } = await conferirDono(id, s, false);
        if (!e?.pessoa_no_controle) throw recusa(409, 'assumir', 'Assuma a conversa antes de enviar: a assistente pode estar respondendo.');
        const quando = c.quando ? String(c.quando) : '';
        if (quando && Number.isNaN(Date.parse(quando))) throw recusa(400, 'quando', 'Data e hora do agendamento inválidas.');
        const r = await leitor.escrever(['whatsapp', 'enviar', '--contato', id, '--texto', t, '--por', s.nome, '--papel', s.papel === 'advogada' ? 'advogada' : 'equipe', ...(quando ? ['--quando', new Date(quando).toISOString()] : []), '--escritorio', esc]);
        if (r.agendada) return { mensagem: `Agendada para ${new Date(r.liberar_em).toLocaleString('pt-BR', { timeZone: process.env.TZ || 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}. Até lá dá para cancelar na conversa.`, resultado: { contato: id, id: r.id, agendada: true, liberar_em: r.liberar_em } };
        return { mensagem: r.janela_aberta ? 'Resposta na fila: sai em 1 minuto pelo serviço do WhatsApp.' : 'Janela de 24 h fechada: o serviço manda o convite (modelo aprovado) e a resposta sai quando a pessoa responder.', resultado: { contato: id, id: r.id, janela_aberta: r.janela_aberta } };
      },
    },
    enviar_cancelar: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const mid = String(c.id || '');
        if (!/^[0-9a-f-]{36}$/.test(mid)) throw recusa(400, 'id', 'Mensagem inválida.');
        await leitor.escrever(['whatsapp', 'cancelar-envio', '--contato', id, '--id', mid, '--escritorio', esc]);
        return { mensagem: 'Mensagem tirada da fila: não vai ser enviada.', resultado: { contato: id, id: mid } };
      },
    },
    /**
     * Apagar um contato a pedido da pessoa (LGPD; decisão do dono, 03/12/2026): só a advogada. Com `previa`, só diz o que
     * seria apagado; para apagar, a tela manda a palavra APAGAR digitada. O caso, se existe, fica (guarda do escritório).
     */
    contato_apagar: {
      papel: 'advogada',
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        if (c.previa) {
          const r = await leitor.escrever(['whatsapp', 'apagar', '--contato', id, '--escritorio', esc]);
          return { mensagem: 'Prévia: nada foi apagado.', resultado: { contato: id, previa: true, mensagens: r.mensagens, documentos: r.documentos, envios_pendentes: r.envios_pendentes, na_fila: r.na_fila, caso_mantido: r.caso_mantido } };
        }
        if (String(c.confirmacao || '').trim().toUpperCase() !== 'APAGAR') throw recusa(400, 'confirmacao', 'Para apagar, digite APAGAR.');
        const r = await leitor.escrever(['whatsapp', 'apagar', '--contato', id, '--confirmar', '--por', s.nome, '--escritorio', esc]);
        return { mensagem: `Contato apagado (${r.mensagens} mensagem(ns), ${r.documentos} documento(s)).${r.caso_mantido ? ' O caso ficou, com uma anotação.' : ''} Apague também a conversa no aplicativo do WhatsApp.`, resultado: { contato: id, apagado: true, caso_mantido: r.caso_mantido } };
      },
    },
    /**
     * Ligar a conversa a um caso já cadastrado (Lote 3 do plano dos dois WhatsApps): o telefone está em mais de um caso
     * (fila "escolher o caso") ou o cliente escreveu de outro número. Equipe e advogada; quem liga é quem está logado.
     */
    /**
     * Proposta individual ou mensagem do contrato (Lote 4 do plano dos dois WhatsApps): a advogada escreve na tela e aprova
     * com o hash do texto mostrado; o serviço envia com a janela aberta. Mesmas guardas do `adv whatsapp aprovar`.
     */
    whatsapp_aprovar: {
      papel: 'advogada',
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const tipo = String(c.tipo || '');
        if (!['proposta', 'contrato'].includes(tipo)) throw recusa(400, 'tipo', 'Aprovar: proposta ou contrato.');
        // Mantém as quebras de linha (texto() junta os espaços); o hash é do mesmo texto normalizado na tela.
        const t = String(c.texto ?? '').replace(/\r\n?/g, '\n').trim();
        if (!t) throw recusa(400, 'campo', 'Falta o texto.');
        if (t.length > 4000) throw recusa(400, 'campo', 'O texto passa de 4000 caracteres.');
        // Prévia: o servidor diz o hash do texto que vai mostrar; a advogada aprova com ele (o hash da tela).
        if (c.previa) return { mensagem: 'Confira o texto antes de aprovar.', resultado: { previa: true, contato: id, tipo, texto: t, sha256: createHash('sha256').update(t, 'utf8').digest('hex') } };
        const hash = String(c.hash || '').toLowerCase();
        if (!HASH.test(hash)) throw recusa(400, 'hash', 'Falta o hash do texto mostrado.');
        if (hash !== createHash('sha256').update(t, 'utf8').digest('hex')) throw recusa(409, 'hash', 'O texto mudou depois de ser mostrado: confira de novo.');
        const r = await leitor.escrever(['whatsapp', 'aprovar', '--contato', id, `--${tipo}`, '-', '--hash', hash, '--por', s.nome, '--escritorio', esc], { entrada: t });
        return { mensagem: `${tipo === 'proposta' ? 'Proposta aprovada' : 'Mensagem do contrato aprovada'}: o serviço envia com a janela de 24 h aberta.`, resultado: { contato: id, tipo, sha256: r.sha256 } };
      },
    },
    /** Mudar a fase da conversa (lista fechada FASES), com quem mudou. Equipe e advogada. */
    whatsapp_fase: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const fase = String(c.fase || '');
        if (!FASES.includes(fase)) throw recusa(400, 'fase', 'Fase inválida.');
        await leitor.escrever(['whatsapp', 'fase', '--contato', id, '--fase', fase, '--por', s.nome, '--escritorio', esc]);
        return { mensagem: `Conversa na fase "${fase}".`, resultado: { contato: id, fase } };
      },
    },
    contato_vincular: {
      async executar(c, s) {
        const id = await leitor.contato(c.contato);
        const pasta = await leitor.pastaDoCaso(String(c.caso || ''));
        const caso = pasta.split(/[\\/]/).pop();
        const r = await leitor.escrever(['whatsapp', 'vincular', '--contato', id, '--caso', caso, '--por', s.nome, ...(c.trocar ? ['--forcar'] : []), '--escritorio', esc]);
        return { mensagem: `Conversa ligada ao caso ${caso}.${r.fase === 'cliente' ? ' A assistente passa a contar o andamento pelo caso.' : ''}`, resultado: { contato: id, caso, fase: r.fase } };
      },
    },
  });
}
