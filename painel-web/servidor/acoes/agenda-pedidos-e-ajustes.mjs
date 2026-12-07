// Ações do painel: agenda pedidos e ajustes (modularização, 0.145.0). Mesmo código de antes: recebe o contexto do
// criarAcoes e o mapa ACOES, e põe as suas ações nele.
import { TIPOS_AGENDA } from '../../../ferramentas/lib/escritorio/caso.mjs';
import { IDS_GATILHOS } from '../../../ferramentas/lib/escritorio/automacoes.mjs';
import { argumentoDoEscritorio, valorDoAtendimento, MAX_AJUSTES } from '../ajustes.mjs';
import { DATA, recusa, texto, idsDeCasos } from './comum.mjs';

export function acoesDeAgendaPedidosEAjustes(ctx, ACOES) {
  const { leitor, esc } = ctx;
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
}
