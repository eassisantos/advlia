// adv marketing — campanhas de anúncio do escritório (Meta: Facebook e Instagram, conversa no WhatsApp), montadas no
// painel web. Nada aqui publica: o fim é o pacote que a conta `claude` sobe ao Meta, pausado.
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import {
  SERVICOS, opcoesDoMarketing,
  listarCampanhas, lerCampanha, criarCampanha, editarCampanha, mudarAnuncios, definirMidia, tirarMidia, descartarCampanha,
  gerarPacote, campanhaParaTela, caminhoDaMidia, pedidoDaEquipe, entregasDaEquipe, TAREFAS_EQUIPE, estimarGeracao, gerarMidia,
} from '../lib/escritorio/marketing.mjs';
import { json } from './_comum.mjs';
import { acharChaves, lerVariaveis } from '../lib/atendimento/chaves.mjs';
import { VARIAVEL_CHAVE } from '../lib/fontes/fal.mjs';

const REFERENCIA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'referencias', 'marketing.md');
const SUBS = ['listar', 'ver', 'opcoes', 'nova', 'editar', 'anuncio', 'midia', 'descartar', 'pacote', 'equipe', 'gerar'];
const reais = (c) => `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

export default {
  nome: 'marketing',
  uso: 'adv marketing listar | ver <id> [--midia <arquivo>] | opcoes | nova --servico <s> [--outro <texto>] | editar <id> --versao <n> --mudancas <json> | anuncio <id> --versao <n> (--adicionar | --remover <código>) | midia <id> --versao <n> --anuncio <código> (--arquivo <caminho> | --tirar) | descartar <id> --versao <n> [--restaurar] | pacote <id> --versao <n> --conferi | equipe <id> [--pedido <texto|peca|auditoria> [--anuncio <código>]] | gerar <id> --anuncio <código> [--versao <n> --confirmar] [--por <nome>] [--escritorio <pasta>] [--json]',
  faz: 'Campanhas de anúncio do escritório (Meta, conversa no WhatsApp): rascunho, anúncios e mídias, pendências e o pacote para a conta claude publicar pausado. Não publica.',
  detalhes: 'Grava em <escritório>/marketing/escritorio/<campanha>/ (a pasta de campanhas do EMA). Toda mudança confere a --versao que a tela mostrou. O pacote pede a conferência da publicidade (OAB: Código de Ética, art. 39 a 47, e Provimento 205/2021) com --conferi. A equipe do EMA (pelo painel, com o executor) entrega em equipe/ da campanha: `equipe <id>` lê o que ela entregou; `--pedido` mostra o pedido que vai ao agente. `gerar` mostra o preço e, com --confirmar, gera a imagem do anúncio pelo fal (pago, FAL_KEY do arquivo das chaves, teto por mês) a partir do prompt da peça. Regras em referencias/marketing.md.',
  executar: async ({ pos, op }) => {
    const sub = pos[0] || 'listar';
    if (!SUBS.includes(sub)) throw new ErroAdv(`Use: ${SUBS.join(', ')}`);
    const config = carregarConfig();
    const esc = resolve(op.escritorio || config.escritorio || '.');
    const id = pos[1];
    const por = op.por === true ? '' : String(op.por || '');
    const versao = op.versao == null || op.versao === true ? undefined : Number(op.versao);
    const precisaId = () => { if (!id) throw new ErroAdv('Diga qual campanha (o id, ex.: 2026-12-02-bpc-1)'); };
    const mostrar = (c, msg) => json(op, campanhaParaTela(c), () => `${msg}\n${c.id} · ${c.nome} · versão ${c.versao} · ${c.anuncios.length} anúncio(s) · ${reais(c.verba_dia_centavos)}/dia${campanhaParaTela(c).pendencias.map((p) => `\n  falta: ${p.texto}`).join('')}`);

    if (sub === 'opcoes') {
      const o = opcoesDoMarketing();
      return json(op, o, () => o.servicos.map((s) => `${s.id.padEnd(20)} ${s.nome}`).join('\n'));
    }
    if (sub === 'listar') {
      const l = listarCampanhas(esc);
      return json(op, { campanhas: l }, () => (l.length ? l.map((c) => `${c.id.padEnd(24)} ${c.estado.padEnd(10)} ${c.nome}${c.pendencias ? ` (falta: ${c.primeira_pendencia})` : ''}`).join('\n') : 'Nenhuma campanha ainda. Comece com: adv marketing nova --servico bpc_loas'));
    }
    if (sub === 'ver') {
      precisaId();
      // --midia <arquivo>: só o caminho da mídia de um anúncio (o painel serve o arquivo pelo caminho que o adv deu).
      if (op.midia && op.midia !== true) { const m = caminhoDaMidia(esc, id, String(op.midia)); return json(op, m, () => m.caminho); }
      return mostrar(lerCampanha(esc, id), 'Campanha');
    }
    if (sub === 'nova') {
      if (!op.servico || op.servico === true) throw new ErroAdv(`Diga o serviço (--servico): ${Object.keys(SERVICOS).join(', ')}`);
      const c = criarCampanha(esc, { servico: String(op.servico), outro: op.outro === true ? '' : String(op.outro || ''), por, nomeEscritorio: config.nome || '' });
      return mostrar(c, 'Campanha criada (rascunho).');
    }
    precisaId();
    if (sub === 'equipe') {
      if (op.pedido) {
        if (op.pedido === true || !TAREFAS_EQUIPE[op.pedido]) throw new ErroAdv(`Diga a tarefa (--pedido): ${Object.keys(TAREFAS_EQUIPE).join(', ')}`);
        const p = pedidoDaEquipe(esc, id, { tarefa: String(op.pedido), anuncio: op.anuncio === true ? '' : String(op.anuncio || ''), referencia: REFERENCIA });
        return json(op, p, () => `ema:${p.agente} → ${p.saida}\n\n${p.prompt}`);
      }
      const e = entregasDaEquipe(esc, id);
      return json(op, e, () => [
        `Texto: ${e.texto ? (e.texto.erro || `${e.texto.opcoes.length} opção(ões)${e.texto.atual ? '' : ' (antes da última mudança)'}`) : 'nada ainda'}`,
        `Peças: ${e.pecas.length ? e.pecas.map((p) => p.anuncio).join(', ') : 'nada ainda'}`,
        `Auditoria: ${e.auditoria ? (e.auditoria.erro || `${e.auditoria.veredito || 'sem veredito'}${e.auditoria.atual ? '' : ' (antes da última mudança)'}`) : 'nada ainda'}`,
      ].join('\n'));
    }
    if (sub === 'gerar') {
      if (!op.anuncio || op.anuncio === true) throw new ErroAdv('Diga o anúncio (--anuncio ADS.001.IMG.BPC)');
      const anuncio = String(op.anuncio);
      const est = estimarGeracao(esc, id, { anuncio });
      if (!op.confirmar) {
        return json(op, est, () => `${est.modelo}: 1 imagem, US$ ${est.preco_usd.toFixed(2)}. Gasto do mês: US$ ${est.gasto_mes_usd.toFixed(2)} de US$ ${est.teto_mes_usd.toFixed(2)}.\n${est.pode ? `Para gerar: adv marketing gerar ${id} --anuncio ${anuncio} --versao ${est.versao} --confirmar` : `Não dá: ${est.motivo}`}`);
      }
      let chave = '';
      try { const r = acharChaves({ arquivo: '', escritorio: esc }); chave = lerVariaveis([VARIAVEL_CHAVE], { arquivo: r.existe ? r.caminho : '' })[VARIAVEL_CHAVE] || ''; } catch { chave = lerVariaveis([VARIAVEL_CHAVE])[VARIAVEL_CHAVE] || ''; }
      const g = await gerarMidia(esc, id, { versao, anuncio, por, confirmar: true, chave, proporcao: op.proporcao && op.proporcao !== true ? String(op.proporcao) : '4:5' });
      const tela = { ...campanhaParaTela(g.campanha), geracao: { posta: g.posta, aviso: g.aviso || '' } };
      return json(op, tela, () => (g.posta ? `Imagem gerada e posta no ${anuncio} (US$ ${est.preco_usd.toFixed(2)}).` : g.aviso));
    }
    if (sub === 'editar') {
      let mudancas;
      try { mudancas = JSON.parse(String(op.mudancas || '{}')); } catch { throw new ErroAdv('--mudancas precisa ser JSON'); }
      if (!mudancas || typeof mudancas !== 'object' || Array.isArray(mudancas)) throw new ErroAdv('--mudancas precisa ser um objeto JSON');
      return mostrar(editarCampanha(esc, id, { versao, mudancas, por }), 'Campanha gravada.');
    }
    if (sub === 'anuncio') {
      if (!op.adicionar && (!op.remover || op.remover === true)) throw new ErroAdv('Use --adicionar ou --remover <código>');
      return mostrar(mudarAnuncios(esc, id, { versao, adicionar: Boolean(op.adicionar), remover: op.remover === true ? '' : String(op.remover || ''), por }), op.adicionar ? 'Anúncio acrescentado.' : 'Anúncio tirado.');
    }
    if (sub === 'midia') {
      if (!op.anuncio || op.anuncio === true) throw new ErroAdv('Diga o anúncio (--anuncio ADS.001.IMG.BPC)');
      if (op.tirar) return mostrar(tirarMidia(esc, id, { versao, anuncio: String(op.anuncio), por }), 'Mídia tirada.');
      if (!op.arquivo || op.arquivo === true) throw new ErroAdv('Diga o arquivo (--arquivo) ou --tirar');
      return mostrar(definirMidia(esc, id, { versao, anuncio: String(op.anuncio), arquivo: resolve(String(op.arquivo)), por, origem: op.origem === 'gerada' ? 'gerada' : 'enviada' }), 'Mídia gravada.');
    }
    if (sub === 'descartar') return mostrar(descartarCampanha(esc, id, { versao, por, restaurar: Boolean(op.restaurar) }), op.restaurar ? 'Campanha restaurada.' : 'Campanha descartada. Nada foi criado no Meta.');
    if (sub === 'pacote') {
      const c = gerarPacote(esc, id, { versao, por, conferi: Boolean(op.conferi) });
      return mostrar(c, `Pacote gerado (hash ${c.pacote.hash.slice(0, 12)}…). A conta claude publica, pausado: veja pacote/PUBLICAR.md.`);
    }
  },
};
