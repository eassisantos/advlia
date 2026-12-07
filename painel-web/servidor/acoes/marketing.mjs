// Ações do painel: marketing (modularização, 0.145.0). Mesmo código de antes: recebe o contexto do
// criarAcoes e o mapa ACOES, e põe as suas ações nele.
import { ID_CAMPANHA } from '../adv.mjs';
import { recusa, texto } from './comum.mjs';

export function acoesDeMarketing(ctx, ACOES) {
  const { leitor, esc } = ctx;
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
}
