// Fase 2: o que o painel grava, sempre por um comando `adv` (lista fechada; argumentos montados aqui). Quem fez (`--por`)
// é sempre a pessoa logada, nunca um campo do navegador. Aprovar e decidir só a advogada; o hash é o que a tela mostrou
// e o adv recusa se o arquivo mudou. O painel não envia mensagem ao cliente.
import { createHash } from 'node:crypto';
import { DECISOES_VIABILIDADE, DECISOES_PORTAO, DESTINOS_DEVOLUCAO, TIPOS_AGENDA, ETAPAS, BENEFICIOS, PORTOES, CAMPOS_CLIENTE, CAMPOS_CONTRATO, CAMPOS_BENEFICIO, DESFECHOS, TIPOS_ACAO } from '../../ferramentas/lib/escritorio/caso.mjs';
import { HASH } from '../../ferramentas/lib/nucleo/hash.mjs';
import { lerNumeroCnj } from '../../ferramentas/lib/nucleo/cnj.mjs';
import { TIPOS_INTEGRACAO, testarIntegracao, evolutionConectar } from './integracoes.mjs';
import { lerUsuarios } from './acesso.mjs';
import { IDS_GATILHOS } from '../../ferramentas/lib/escritorio/automacoes.mjs';
import { LISTAS_EDITAVEIS } from '../../ferramentas/lib/escritorio/edicao.mjs';
import { ID_LIXEIRA, PALAVRA_APAGAR } from '../../ferramentas/lib/escritorio/lixeira.mjs';
import { ID_CAMPANHA } from './adv.mjs';
import { MOTIVOS_FECHAMENTO, FASES } from '../../ferramentas/lib/atendimento/regras.mjs';
import { VARIAVEIS_DO_SERVICO } from '../../ferramentas/lib/atendimento/chaves.mjs';
import { argumentoDoEscritorio, valorDoAtendimento, MAX_AJUSTES } from './ajustes.mjs';
import { PRAZOS_COMUNS } from '../../ferramentas/lib/escritorio/prazos.mjs';

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const ID_MODELO = /^[a-z]+\/[a-z0-9-]+$/;
/** Rotinas que a advogada roda agora pelo painel (= as do agendador; ROTINAS em app.js). */
export const ROTINAS_RODAR = { intimacoes: ['vigia', 'intimacoes'], movimentos: ['vigia', 'movimentos'], prazos: ['vigia', 'prazos'], direitos: ['vigia', 'direitos'], backup: ['backup'] };
/** Tempo máximo de uma rotina rodada pelo painel (DJEN e DataJud podem demorar). */
export const TEMPO_ROTINA_MS = 180_000;
const recusa = (status, code, message) => Object.assign(new Error(message), { status, code });
function texto(v, nome, { max = 500, obrigatorio = true } = {}) {
  const t = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (obrigatorio && !t) throw recusa(400, 'campo', `Falta ${nome}.`);
  if (t.length > max) throw recusa(400, 'campo', `${nome} passa de ${max} caracteres.`);
  return t;
}
/** Etapas em que a equipe pode abrir um caso: antes do primeiro portão (a advogada abre em qualquer uma, menos encerrado). */
export const ETAPAS_NOVO_EQUIPE = ETAPAS.slice(0, ETAPAS.findIndex((e) => PORTOES[e]));
const FASES_CASO = ['administrativa', 'judicial', 'planejamento'];
/** Campos editáveis pelo painel (= CAMPOS_* da lib). Contrato só a advogada. */
export const GRUPOS_EDITAVEIS = { cliente: CAMPOS_CLIENTE, beneficio: CAMPOS_BENEFICIO, contrato: CAMPOS_CONTRATO };
/** Item do caso como a tela mandou: lista, posição e impressão (Lote B). */
function itemDaTela(c) {
  const lista = String(c.lista || '');
  if (!Object.hasOwn(LISTAS_EDITAVEIS, lista)) throw recusa(400, 'lista', 'Item inválido.');
  const indice = Number(c.indice);
  if (!Number.isInteger(indice) || indice < 0 || indice > 10_000) throw recusa(400, 'indice', 'Item inválido.');
  const chave = String(c.chave || '');
  if (!/^[0-9a-f]{10}$/.test(chave)) throw recusa(400, 'chave', 'Item inválido.');
  return { lista, indice, chave };
}
function idsDeCasos(v) {
  const ids = Array.isArray(v) ? v : [v];
  if (!ids.length || ids.length > 50) throw recusa(400, 'campo', 'Marque de 1 a 50 casos.');
  return [...new Set(ids.map(String))];
}

/** Canal do WhatsApp de um pedido (id da configuração; vazio = o do ambiente). O id segue a regra de canais.mjs. */
function canalDoPedido(c) {
  const id = String(c?.canal || '');
  if (id && !/^[a-z][a-z0-9_-]{0,23}$/.test(id)) throw recusa(400, 'canal', 'Canal inválido.');
  return id;
}
/** O que só a advogada faz, por ação: a recusa à equipe diz exatamente isto ("Só a advogada …"). */
const RECUSA_PAPEL = {
  aprovar: 'aprova e decide', devolver: 'devolve o que espera a decisão dela', contato_apagar: 'apaga um contato',
  caso_arquivar: 'arquiva um caso', caso_excluir: 'exclui um caso', lixeira_apagar: 'apaga de vez da lixeira',
  juntar: 'junta ao caso os anexos da conversa com a Lia', proposta_padrao_aprovar: 'aprova as propostas padrão',
  proposta_padrao_retirar: 'retira a aprovação de uma proposta padrão', automacoes_config: 'liga e ajusta as automações',
  rotina_rodar: 'manda rodar uma rotina', chave: 'grava as chaves das integrações',
  marketing_pacote: 'confere a publicidade e gera o pacote', marketing_gerar: 'gera imagem por IA (é pago)',
  assinatura_enviar: 'envia documentos para assinatura no ZapSign',
  integracao_testar: 'testa conexões das integrações',
  evolution_conectar: 'conecta e gera QR Code do WhatsApp',
  whatsapp_aprovar: 'aprova a proposta ou a mensagem do contrato para o cliente',
};

/** Ações por nome: { papel?: 'advogada', executar(corpo, sessao) → { mensagem, resultado } }. */
/** `anexoDaLia(conversa, anexo, sessao)`: o anexo de uma conversa da Lia de quem está logado (do executor). */
export function criarAcoes(leitor, extras = {}, { anexoDaLia = null, fetchFn = fetch } = {}) {
  const esc = leitor.escritorio;
  /**
   * Conversa assumida é de quem assumiu (05/12/2026). Outra pessoa recebe 409 com o nome e a hora; a advogada pode
   * tomar a conversa com `forcar: true` (a tela confirma antes). Devolve o estado cru do contato.
   */
  async function conferirDono(id, s, forcar) {
    const e = ((await leitor.painel({ fresco: true })).contatos || []).find((x) => x.id === id);
    const dono = e?.pessoa_no_controle ? e.controle?.por : '';
    if (dono && dono !== s.nome && !(forcar === true && s.papel === 'advogada')) {
      const hora = e.controle.em ? new Date(e.controle.em).toLocaleTimeString('pt-BR', { timeZone: process.env.TZ || 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : '';
      throw recusa(409, 'com_outra', `A conversa está com ${dono}${hora ? ` desde ${hora}` : ''}. ${s.papel === 'advogada' ? 'Para atender, tome a conversa.' : `Combine com ${dono}.`}`);
    }
    return { e, tomar: Boolean(dono && dono !== s.nome) };
  }
  /** Para quem se devolve um portão: as pessoas do painel e a equipe do escritório (adv config --equipe). */
  async function pessoasDaEquipe() {
    const d = await leitor.painel();
    return [...new Set([...lerUsuarios(esc).map((u) => u.nome), ...((d.web?.config?.equipe) || [])].map((n) => String(n || '').trim()).filter(Boolean))];
  }
  const ACOES = {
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
  };
  /** Compromisso da agenda: o adv acha pelo caso, data e tipo. */
  ACOES.agenda = {
    async executar(c, s) {
      const sub = String(c.sub || '');
      if (!['confirmar', 'feito', 'avisado'].includes(sub)) throw recusa(400, 'sub', 'Agenda: confirmar, feito ou avisado.');
      const data = String(c.data || '');
      if (!DATA.test(data)) throw recusa(400, 'data', 'Data inválida.');
      if (!TIPOS_AGENDA.includes(c.tipo)) throw recusa(400, 'tipo', 'Tipo de compromisso inválido.');
      const quando = String(c.quando || '');
      if (sub === 'avisado' && !['7d', '1d'].includes(quando)) throw recusa(400, 'quando', 'Aviso de 7d ou 1d.');
      const pasta = await leitor.pastaDoCaso(c.caso);
      await leitor.escrever(['agenda', sub, '--caso', pasta, '--data', data, '--tipo', c.tipo, ...(sub === 'confirmar' ? ['--por', s.nome] : []), ...(sub === 'avisado' ? ['--quando', quando] : [])]);
      return { mensagem: { confirmar: 'Data confirmada.', feito: 'Compromisso marcado como realizado.', avisado: `Aviso de ${quando === '7d' ? '7 dias' : '1 dia'} registrado.` }[sub], resultado: { caso: c.caso, data, sub } };
    },
  };
  /** Prazo do caso: conferido (por quem está logado) ou cumprido (com protocolo, se houver). O adv acha pela descrição. */
  ACOES.prazo = {
    async executar(c, s) {
      const sub = String(c.sub || '');
      if (!['conferir', 'cumprir'].includes(sub)) throw recusa(400, 'sub', 'Prazo: conferir ou cumprir.');
      const descricao = texto(c.descricao, 'a descrição do prazo', { max: 300 });
      const protocolo = texto(c.protocolo, 'o protocolo', { max: 80, obrigatorio: false });
      const pasta = await leitor.pastaDoCaso(c.caso);
      await leitor.escrever(['caso', sub, '--caso', pasta, '--descricao', descricao, '--por', s.nome, ...(sub === 'cumprir' && protocolo ? ['--protocolo', protocolo] : [])]);
      return { mensagem: sub === 'conferir' ? 'Prazo conferido.' : 'Prazo cumprido.', resultado: { caso: c.caso, sub } };
    },
  };
  /** Google Agenda: prévia (o que mudaria; sem rede de escrita) para todos; enviar só a advogada. Nunca apaga. */
  ACOES.google = {
    async executar(c, s) {
      const enviar = c.sub === 'enviar';
      if (!enviar && c.sub !== 'previa') throw recusa(400, 'sub', 'Google Agenda: previa ou enviar.');
      if (enviar && s.papel !== 'advogada') throw recusa(403, 'papel', 'Só a advogada envia ao Google Agenda.');
      const r = await leitor.escrever(['agenda', 'google', 'enviar', '--escritorio', esc, ...(enviar ? ['--confirmar'] : [])]);
      const mudam = (r.plano || []).filter((x) => x.acao !== 'igual');
      return {
        mensagem: enviar ? `Google Agenda: ${r.criar || 0} criado(s), ${r.atualizar || 0} atualizado(s).` : (mudam.length ? `${mudam.length} compromisso(s) a enviar.` : 'Nada a enviar: o Google Agenda já está igual.'),
        resultado: { confirmado: Boolean(r.confirmado), criar: r.criar || 0, atualizar: r.atualizar || 0, plano: mudam.slice(0, 50).map((x) => ({ acao: x.acao, data: x.data, hora: x.hora || '', titulo: x.titulo })) },
      };
    },
  };
  /**
   * Pedido à equipe (item 101 B): fica no caso (adv caso pedir) até rodar: colado no Claude Code ou, com o executor
   * ligado, por [Rodar agora] (servidor/executor.mjs, fora desta lista). Fechar: feito (normalmente a sessão) ou cancelado.
   */
  ACOES.pedido = {
    async executar(c, s) {
      const [id] = idsDeCasos(c.caso);
      // Quem pede escolhe: a equipe (um método) ou um especialista por vez (decisão do dono, 02/12/2026).
      const agente = c.agente ? String(c.agente) : '';
      const metodo = agente ? '' : String(c.metodo || '');
      if (!/^[a-z-]+$/.test(agente || metodo)) throw recusa(400, agente ? 'agente' : 'metodo', agente ? 'Especialista inválido.' : 'Método inválido.');
      const t = texto(c.texto, 'o pedido', { max: 400, obrigatorio: false });
      await leitor.escrever(['caso', 'pedir', '--caso', await leitor.pastaDoCaso(id), ...(agente ? ['--agente', agente] : ['--metodo', metodo]), ...(t ? ['--texto', t] : []), '--por', s.nome]);
      return { mensagem: 'Pedido na fila do caso. Na aba Equipe: [Rodar agora] (com o executor ligado) ou copie e cole no Claude Code.', resultado: { caso: id, ...(agente ? { agente } : { metodo }) } };
    },
  };
  ACOES.pedido_fechar = {
    async executar(c, s) {
      const [id] = idsDeCasos(c.caso);
      const pid = String(c.id || '');
      if (!/^[0-9a-f]{8}$/.test(pid)) throw recusa(400, 'id', 'Pedido inválido.');
      const estado = c.estado === 'feito' ? '--feito' : c.estado === 'cancelado' ? '--cancelar' : null;
      if (!estado) throw recusa(400, 'estado', 'Use feito ou cancelado.');
      await leitor.escrever(['caso', 'pedido', '--caso', await leitor.pastaDoCaso(id), '--id', pid, estado, '--por', s.nome]);
      return { mensagem: c.estado === 'feito' ? 'Pedido marcado como feito.' : 'Pedido cancelado.', resultado: { caso: id, id: pid } };
    },
  };
  /**
   * Colar uma chave de API (decisão do dono, 02/12/2026): só a advogada e só no próprio computador (localhost). O valor
   * vai pela entrada padrão do `adv chaves --definir` para o arquivo das chaves (600); nunca volta, nunca vai ao log.
   */
  /**
   * Ajustes do escritório e do atendimento (Configurações do LíderHub: [Editar] e interruptores que gravam). Lista fechada
   * em servidor/ajustes.mjs; cada campo vira uma opção do `adv config` ou um `adv whatsapp config --campo`. Só a advogada.
   */
  const ajustes = (c) => {
    const campos = c.campos && typeof c.campos === 'object' && !Array.isArray(c.campos) ? Object.entries(c.campos) : [];
    if (!campos.length || campos.length > MAX_AJUSTES) throw recusa(400, 'campos', 'Nada para gravar.');
    return campos;
  };
  ACOES.ajuste_escritorio = {
    papel: 'advogada',
    async executar(c) {
      const campos = ajustes(c);
      const args = campos.flatMap(([k, v]) => argumentoDoEscritorio(k, v));
      await leitor.escrever(['config', ...args]);
      return { mensagem: 'Ajustes do escritório salvos.', resultado: { campos: campos.map(([k]) => k) } };
    },
  };
  /** Proposta padrão por roteiro (roteiros, lote 2): aprovar com o hash do texto que a advogada viu, ou retirar. */
  ACOES.proposta_padrao_aprovar = {
    papel: 'advogada',
    async executar(c, s) {
      const rot = String(c.roteiro || ''); const h = String(c.hash || '');
      if (!/^[a-z_]+$/.test(rot) || !/^[0-9a-f]{64}$/.test(h)) throw recusa(400, 'campo', 'Roteiro ou hash inválido.');
      await leitor.escrever(['whatsapp', 'proposta-padrao', '--roteiro', rot, '--aprovar', '--hash', h, '--por', s.nome, '--escritorio', esc]);
      return { mensagem: 'Proposta padrão aprovada. A assistente já pode apresentá-la.', resultado: { roteiro: rot } };
    },
  };
  ACOES.proposta_padrao_retirar = {
    papel: 'advogada',
    async executar(c, s) {
      const rot = String(c.roteiro || '');
      if (!/^[a-z_]+$/.test(rot)) throw recusa(400, 'campo', 'Roteiro inválido.');
      await leitor.escrever(['whatsapp', 'proposta-padrao', '--roteiro', rot, '--retirar', '--por', s.nome, '--escritorio', esc]);
      return { mensagem: 'Aprovação retirada: quem perguntar preço vai para a advogada.', resultado: { roteiro: rot } };
    },
  };
  ACOES.ajuste_atendimento = {
    papel: 'advogada',
    async executar(c) {
      const campos = ajustes(c).map(([k, v]) => [k, valorDoAtendimento(k, v)]);
      // Todos de uma vez (auditoria de 05/12/2026): início e fim do horário são conferidos juntos e, se algo falha, nada muda.
      await leitor.escrever(['whatsapp', 'config', '--campos', JSON.stringify(Object.fromEntries(campos)), '--escritorio', esc]);
      return { mensagem: 'Ajustes do atendimento salvos.', resultado: { campos: campos.map(([k]) => k) } };
    },
  };
  /**
   * Automações (Lote C; referencias/automacoes.md): ligar, desligar, gatilhos e tetos. Só a advogada (é ela quem
   * autoriza a IA a gastar e a trabalhar sozinha). Grava pelo `adv automacoes config`.
   */
  ACOES.automacoes_config = {
    papel: 'advogada',
    async executar(c) {
      const args = ['automacoes', 'config'];
      if (c.ligado !== undefined) { if (typeof c.ligado !== 'boolean') throw recusa(400, 'ligado', 'Ligar: sim ou não.'); args.push(c.ligado ? '--ligar' : '--desligar'); }
      if (c.gatilhos !== undefined) {
        if (!c.gatilhos || typeof c.gatilhos !== 'object' || Array.isArray(c.gatilhos)) throw recusa(400, 'gatilhos', 'Gatilhos inválidos.');
        const pares = Object.entries(c.gatilhos);
        if (!pares.length || pares.some(([id, v]) => !IDS_GATILHOS.includes(id) || typeof v !== 'boolean')) throw recusa(400, 'gatilhos', `Gatilhos: ${IDS_GATILHOS.join(', ')}.`);
        args.push('--gatilho', pares.map(([id, v]) => `${id}=${v ? 'sim' : 'nao'}`).join(','));
      }
      for (const [campo, opcao] of [['teto_dia_usd', '--teto-dia'], ['teto_caso_dia_usd', '--teto-caso']]) {
        if (c[campo] === undefined) continue;
        const n = Number(c[campo]);
        if (!Number.isFinite(n) || n < 0 || n > 1000) throw recusa(400, campo, 'Teto: um valor em dólares entre 0 e 1000.');
        args.push(opcao, String(n));
      }
      if (c.teto_dia_usd !== undefined && c.teto_caso_dia_usd !== undefined && Number(c.teto_caso_dia_usd) > Number(c.teto_dia_usd)) throw recusa(400, 'teto_caso_dia_usd', 'O teto de cada caso não pode passar do teto do dia no escritório.');
      if (args.length === 2) throw recusa(400, 'campos', 'Nada para gravar.');
      const r = await leitor.escrever(args);
      return { mensagem: r?.ligado ? 'Automações salvas: a IA trabalha sozinha até o próximo portão.' : 'Automações salvas (desligadas).', resultado: r };
    },
  };
  /**
   * Modelos editáveis (decisão do dono, 03/12/2026; modelos/pecas/LEIA-ME.md, "Modelos do escritório"): novo, voltar
   * ao original, etiquetas e arquivar. Só a advogada (texto jurídico). Salvar o texto é a rota /api/modelo/salvar.
   */
  const idModelo = (v) => { const id = String(v || ''); if (!/^[a-z]+\/[a-z0-9-]+$/.test(id)) throw recusa(400, 'modelo', 'Modelo inválido.'); return id; };
  ACOES.modelo_novo = {
    papel: 'advogada',
    async executar(c, s) {
      const nome = texto(c.nome, 'o nome do modelo', { max: 80 });
      const grupo = c.grupo ? String(c.grupo) : '';
      if (grupo && !/^[a-z]+$/.test(grupo)) throw recusa(400, 'grupo', 'Grupo inválido.');
      const de = c.de ? idModelo(c.de) : '';
      const r = await leitor.escrever(['peca', 'modelo', 'novo', '--nome', nome, ...(grupo ? ['--grupo', grupo] : []), ...(de ? ['--de', de] : []), '--por', s.nome, '--escritorio', esc]);
      return { mensagem: de ? 'Modelo criado a partir do outro: o original fica como está.' : 'Modelo criado do zero.', resultado: r };
    },
  };
  ACOES.modelo_original = {
    papel: 'advogada',
    async executar(c, s) {
      const r = await leitor.escrever(['peca', 'modelo', 'original', '--modelo', idModelo(c.modelo), '--por', s.nome, '--escritorio', esc]);
      return { mensagem: 'Voltou ao original do plugin. A versão do escritório ficou guardada.', resultado: r };
    },
  };
  ACOES.modelo_etiquetas = {
    papel: 'advogada',
    async executar(c, s) {
      if (!Array.isArray(c.etiquetas) || c.etiquetas.length > 8) throw recusa(400, 'etiquetas', 'Até 8 etiquetas.');
      const lista = c.etiquetas.map((e) => texto(e, 'a etiqueta', { max: 30 }));
      if (lista.some((e) => e.includes(','))) throw recusa(400, 'etiquetas', 'Etiqueta sem vírgula.');
      const r = await leitor.escrever(['peca', 'modelo', 'etiquetas', '--modelo', idModelo(c.modelo), '--etiquetas', lista.join(','), '--por', s.nome, '--escritorio', esc]);
      return { mensagem: 'Etiquetas salvas.', resultado: r };
    },
  };
  // Papel timbrado (pedido do dono, 06/12/2026): margens do texto (mm) e tirar a imagem. A imagem entra por POST /api/timbrado.
  ACOES.timbrado_margens = {
    papel: 'advogada',
    async executar(c, s) {
      const m = ['topo', 'direita', 'base', 'esquerda'].map((k) => { const v = Number(c[k]); if (!Number.isFinite(v)) throw recusa(400, k, `Margem ${k} inválida.`); return `${k}=${v}`; });
      const extra = [];
      if (c.posicao !== undefined) { if (!['fundo', 'cabecalho', 'rodape'].includes(c.posicao)) throw recusa(400, 'posicao', 'Posição: fundo, cabeçalho ou rodapé.'); extra.push('--posicao', c.posicao); }
      if (c.tamanho !== undefined) { if (!['p', 'm', 'g'].includes(c.tamanho)) throw recusa(400, 'tamanho', 'Tamanho: p, m ou g.'); extra.push('--tamanho', c.tamanho); }
      const r = await leitor.escrever(['peca', 'timbrado', '--margens', m.join(','), ...extra, '--por', s.nome, '--escritorio', esc]);
      return { mensagem: 'Papel timbrado salvo.', resultado: r };
    },
  };
  ACOES.timbrado_remover = {
    papel: 'advogada',
    async executar(c, s) {
      const r = await leitor.escrever(['peca', 'timbrado', '--remover', '--por', s.nome, '--escritorio', esc]);
      return { mensagem: 'Papel timbrado tirado. A imagem ficou guardada em modelos/.versoes/timbrado.', resultado: r };
    },
  };
  ACOES.modelo_arquivar = {
    papel: 'advogada',
    async executar(c, s) {
      const r = await leitor.escrever(['peca', 'modelo', 'arquivar', '--modelo', idModelo(c.modelo), ...(c.restaurar ? ['--restaurar'] : []), '--por', s.nome, '--escritorio', esc]);
      return { mensagem: r.arquivado ? 'Modelo arquivado: saiu da lista e do uso. Restaure em Arquivados.' : 'Modelo restaurado.', resultado: r };
    },
  };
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
  /**
   * Marketing (decisão do dono, 02/12/2026: o painel é o frontend do criador de campanhas). Tudo pelo `adv marketing`,
   * com a versão que a tela mostrou (o adv recusa se outra pessoa gravou antes). O pacote, só a advogada, com a
   * conferência da publicidade (OAB). Nada publica: a conta claude sobe o pacote ao Meta, pausado.
   */
  const campanha = (c) => { const id = String(c.campanha || ''); if (!ID_CAMPANHA.test(id)) throw recusa(400, 'campanha', 'Campanha inválida.'); return id; };
  const versao = (c) => { const v = Number(c.versao); if (!Number.isInteger(v) || v < 1) throw recusa(400, 'versao', 'Falta a versão que a tela mostrou.'); return String(v); };
  const codigo = (v) => { const x = String(v || ''); if (!/^ADS\.\d{3}\.(IMG|VID)\.[A-Z]+$/.test(x)) throw recusa(400, 'anuncio', 'Anúncio inválido.'); return x; };
  const mkt = (args, s) => leitor.escrever(['marketing', ...args, '--por', s.nome, '--escritorio', esc]);
  ACOES.marketing_nova = {
    async executar(c, s) {
      const servico = String(c.servico || '');
      if (!/^[a-z_]{2,30}$/.test(servico)) throw recusa(400, 'servico', 'Escolha o serviço.');
      const outro = texto(c.outro, 'o serviço', { max: 60, obrigatorio: servico === 'outro' });
      const r = await mkt(['nova', '--servico', servico, ...(outro ? ['--outro', outro] : [])], s);
      return { mensagem: 'Rascunho criado. Nada foi enviado ao Meta.', resultado: r };
    },
  };
  ACOES.marketing_editar = {
    async executar(c, s) {
      const m = c.mudancas;
      if (!m || typeof m !== 'object' || Array.isArray(m)) throw recusa(400, 'mudancas', 'Nada para gravar.');
      const j = JSON.stringify(m);
      if (j.length > 60_000) throw recusa(413, 'mudancas', 'Mudança grande demais: grave um passo por vez.');
      const r = await mkt(['editar', campanha(c), '--versao', versao(c), '--mudancas', j], s);
      return { mensagem: 'Rascunho salvo.', resultado: r };
    },
  };
  ACOES.marketing_anuncio = {
    async executar(c, s) {
      const r = await mkt(['anuncio', campanha(c), '--versao', versao(c), ...(c.remover ? ['--remover', codigo(c.remover)] : ['--adicionar'])], s);
      return { mensagem: c.remover ? 'Anúncio tirado.' : 'Anúncio acrescentado.', resultado: r };
    },
  };
  ACOES.marketing_midia_tirar = {
    async executar(c, s) {
      const r = await mkt(['midia', campanha(c), '--versao', versao(c), '--anuncio', codigo(c.anuncio), '--tirar'], s);
      return { mensagem: 'Mídia tirada do anúncio.', resultado: r };
    },
  };
  ACOES.marketing_descartar = {
    async executar(c, s) {
      const r = await mkt(['descartar', campanha(c), '--versao', versao(c), ...(c.restaurar ? ['--restaurar'] : [])], s);
      return { mensagem: c.restaurar ? 'Campanha de volta aos rascunhos.' : 'Rascunho descartado. Nada foi criado no Meta.', resultado: r };
    },
  };
  ACOES.marketing_pacote = {
    papel: 'advogada',
    async executar(c, s) {
      if (c.conferi !== true) throw recusa(400, 'conferi', 'Confira os itens da publicidade (OAB) antes de gerar o pacote.');
      const r = await mkt(['pacote', campanha(c), '--versao', versao(c), '--conferi'], s);
      return { mensagem: 'Pacote gerado. A conta claude sobe ao Meta, pausado (veja PUBLICAR.md na pasta da campanha).', resultado: r };
    },
  };
  // Gerar a imagem do anúncio por IA (pago, lote 3): só a advogada, só depois de ver o preço (confirmar), até 4 min 40 s (o servidor HTTP do Node corta em 5 min).
  ACOES.marketing_gerar = {
    papel: 'advogada',
    async executar(c, s) {
      if (c.confirmar !== true) throw recusa(400, 'confirmar', 'Confirme o gasto antes de gerar a imagem.');
      const anuncio = String(c.anuncio || '');
      if (!/^ADS\.\d{3}\.IMG\.[A-Z]+$/.test(anuncio)) throw recusa(400, 'anuncio', 'Anúncio inválido.');
      const r = await leitor.escrever(['marketing', 'gerar', campanha(c), '--anuncio', anuncio, '--versao', versao(c), '--confirmar', '--por', s.nome, '--escritorio', esc], { timeout: 280_000 });
      return { mensagem: r.geracao?.posta ? 'Imagem gerada e posta no anúncio.' : (r.geracao?.aviso || 'Imagem gerada.'), resultado: r };
    },
  };
  Object.assign(ACOES, extras);
  return {
    nomes: Object.keys(ACOES),
    async executar(nome, corpo, sessao) {
      const a = Object.hasOwn(ACOES, nome) ? ACOES[nome] : null;
      if (!a) throw recusa(400, 'acao', 'Ação desconhecida.');
      // Auditoria de UX (05/12/2026): a recusa diz o que só a advogada faz nesta ação (antes, "aprova, decide e devolve"
      // valia até para excluir caso, mudar ajuste, rodar rotina e editar modelo).
      if (a.papel && sessao.papel !== a.papel) throw recusa(403, 'papel', `Só a advogada ${nome.startsWith('usuario_') ? 'cadastra e muda as pessoas do painel' : nome.startsWith('modelo_') ? 'cria e muda os modelos de peça' : nome.startsWith('ajuste_') ? 'muda os ajustes do escritório' : RECUSA_PAPEL[nome] || 'faz isto'}.`);
      return a.executar(corpo || {}, sessao);
    },
  };
}
