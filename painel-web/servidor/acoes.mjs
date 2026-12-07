// Fase 2: o que o painel grava, sempre por um comando `adv` (lista fechada; argumentos montados aqui). Quem fez (`--por`)
// é sempre a pessoa logada, nunca um campo do navegador. Aprovar e decidir só a advogada; o hash é o que a tela mostrou
// e o adv recusa se o arquivo mudou. O painel não envia mensagem ao cliente.
import { lerUsuarios } from './acesso.mjs';
import { recusa, RECUSA_PAPEL } from './acoes/comum.mjs';
import { acoesDePortoesEWhatsapp } from './acoes/portoes-e-whatsapp.mjs';
import { acoesDoCasoEEdicao } from './acoes/caso-e-edicao.mjs';
import { acoesDeAgendaPedidosEAjustes } from './acoes/agenda-pedidos-e-ajustes.mjs';
import { acoesDeRodarEIntegracoes } from './acoes/rodar-e-integracoes.mjs';
import { acoesDeMarketing } from './acoes/marketing.mjs';
export { ROTINAS_RODAR, TEMPO_ROTINA_MS, ETAPAS_NOVO_EQUIPE, GRUPOS_EDITAVEIS } from './acoes/comum.mjs';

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
  // As ações moram em servidor/acoes/, por assunto (modularização, 0.145.0).
  const ACOES = {};
  const ctx = { leitor, anexoDaLia, fetchFn, esc, conferirDono, pessoasDaEquipe };
  acoesDePortoesEWhatsapp(ctx, ACOES);
  acoesDoCasoEEdicao(ctx, ACOES);
  acoesDeAgendaPedidosEAjustes(ctx, ACOES);
  acoesDeRodarEIntegracoes(ctx, ACOES);
  acoesDeMarketing(ctx, ACOES);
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
