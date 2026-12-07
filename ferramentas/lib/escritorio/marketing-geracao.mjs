// Marketing: gerador de mídia (modularização, 0.145.0): era uma seção de lib/escritorio/marketing.mjs, que reexporta tudo daqui.
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { GERADOR_IMAGEM, gerarImagemFal } from '../fontes/fal.mjs';
import { sem, PASTA_MARKETING, agora, sha256, lerJ, gravarJ, pastaDa, lerCampanha, conferirVersao, tipoDoArquivo, definirMidia } from './marketing.mjs';
import { PASTA_EQUIPE, entregasDaEquipe } from './marketing-equipe.mjs';

// ---------- Gerador de mídia (lote 3) ----------
//
// Exceção do dono à regra "só APIs gratuitas" (02/12/2026): a imagem de um anúncio gerada por IA (fal,
// lib/fontes/fal.mjs), a partir do prompt que o diretor de arte do EMA escreveu (equipe/peca-<anúncio>.json). Sempre com
// confirmação (`confirmar`, depois de mostrar o preço), só a advogada (painel), com teto de gasto por mês e limite por
// anúncio por dia. O gasto entra no registro quando o fal aceita o envio (dali em diante é cobrado). Fonte única:
// GERACAO = referencias/marketing.md (teste `marketing`).
export const GERACAO = { teto_mes_usd: 10, por_anuncio_dia: 5 };
const arquivoGastos = (esc) => join(resolve(esc), PASTA_MARKETING, 'gastos.json');
const lerGastos = (esc) => { try { return lerJ(arquivoGastos(esc)); } catch { return []; } };

/** Gasto com geração no mês (AAAA-MM; o mês corrente por padrão), em US$. */
export function gastoDoMes(esc, mes = agora().slice(0, 7)) {
  const l = lerGastos(esc).filter((g) => String(g.em).startsWith(mes));
  return { mes, usd: Math.round(l.reduce((t, g) => t + Number(g.usd || 0), 0) * 1000) / 1000, geracoes: l.length };
}

/** O que a tela mostra antes de gerar: preço, gasto do mês, teto, se cabe e o prompt da peça. */
export function estimarGeracao(esc, id, { anuncio } = {}) {
  const c = lerCampanha(esc, id);
  const a = c.anuncios.find((x) => x.codigo === anuncio);
  if (!a) throw new ErroAdv(`Anúncio ${anuncio} não existe nesta campanha`);
  const peca = entregasDaEquipe(esc, id).pecas.find((p) => p.anuncio === anuncio);
  const g = gastoDoMes(esc);
  const hoje = agora().slice(0, 10);
  const hojeAnuncio = lerGastos(esc).filter((x) => x.campanha === c.id && x.anuncio === anuncio && String(x.em).startsWith(hoje)).length;
  const motivo = c.estado === 'descartada' ? 'Campanha descartada.'
    : a.midia?.tipo === 'video' ? 'Este anúncio é de vídeo: o gerador faz só imagem.'
      : !peca || peca.erro || !peca.prompt ? 'Falta a peça da equipe (o prompt): peça antes "A equipe cria a peça".'
        : g.usd + GERADOR_IMAGEM.preco_usd > GERACAO.teto_mes_usd + 1e-9 ? `Passaria do teto do mês (US$ ${GERACAO.teto_mes_usd.toFixed(2)}; já foram US$ ${g.usd.toFixed(2)}).`
          : hojeAnuncio >= GERACAO.por_anuncio_dia ? `Já foram ${GERACAO.por_anuncio_dia} imagens deste anúncio hoje.` : '';
  return { campanha: c.id, anuncio, versao: c.versao, modelo: GERADOR_IMAGEM.modelo, provedor: GERADOR_IMAGEM.provedor, preco_usd: GERADOR_IMAGEM.preco_usd,
    resolucao: GERADOR_IMAGEM.resolucao, teto_mes_usd: GERACAO.teto_mes_usd, gasto_mes_usd: g.usd, geracoes_hoje: hojeAnuncio, prompt: peca?.prompt || '', texto_na_arte: peca?.texto_na_arte || '', alertas_da_arte: peca?.alertas || [], peca_atual: Boolean(peca?.atual), pode: !motivo, motivo };
}

/**
 * Gera a imagem do anúncio e a põe no anúncio. Sem `confirmar`, recusa (o preço tem de ter sido mostrado). A imagem
 * também fica em equipe/geradas/ (histórico). Se a mídia do anúncio mudou durante a geração, não troca: avisa.
 */
export async function gerarMidia(esc, id, { versao, anuncio, por = '', confirmar = false, chave = '', proporcao = '4:5', gerar = gerarImagemFal } = {}) {
  const c0 = lerCampanha(esc, id);
  conferirVersao(c0, versao);
  const e = estimarGeracao(esc, id, { anuncio });
  if (!e.pode) throw new ErroAdv(e.motivo);
  if (!confirmar) throw new ErroAdv(`Confirme o gasto: 1 imagem, US$ ${e.preco_usd.toFixed(2)} (--confirmar)`, e);
  const midiaAntes = c0.anuncios.find((x) => x.codigo === anuncio).midia?.sha256 || null;
  const registro = { em: agora(), campanha: c0.id, anuncio, provedor: e.provedor, modelo: e.modelo, usd: e.preco_usd, por, request_id: '' };
  const r = await gerar({ prompt: e.prompt, proporcao, chave, aoEnviar: (rid) => {
    registro.request_id = rid;
    mkdirSync(join(resolve(esc), PASTA_MARKETING), { recursive: true });
    gravarJ(arquivoGastos(esc), [...lerGastos(esc), registro]);
  } });
  const geradas = join(pastaDa(esc, c0.id), PASTA_EQUIPE, 'geradas');
  mkdirSync(geradas, { recursive: true });
  const arq = join(geradas, `${anuncio}-${registro.em.replace(/[:.]/g, '-')}.img`);
  writeFileSync(arq, r.bytes);
  const ext = tipoDoArquivo(arq);
  if (ext !== '.png' && ext !== '.jpg') throw new ErroAdv('fal: o arquivo devolvido não é imagem PNG ou JPG');
  renameSync(arq, arq.replace(/\.img$/, ext));
  const final = arq.replace(/\.img$/, ext);
  const c = lerCampanha(esc, id);
  const a = c.anuncios.find((x) => x.codigo === anuncio);
  const geracao = { provedor: e.provedor, modelo: e.modelo, usd: e.preco_usd, request_id: r.request_id, prompt_sha256: sha256(e.prompt), ...(e.texto_na_arte ? { texto_na_arte: e.texto_na_arte } : {}) };
  if (!a || (a.midia?.sha256 || null) !== midiaAntes) {
    return { campanha: c, posta: false, arquivo: final, aviso: 'A mídia do anúncio mudou enquanto a imagem era gerada: ela ficou em equipe/geradas/, sem trocar a atual.' };
  }
  return { campanha: definirMidia(esc, id, { versao: c.versao, anuncio, arquivo: final, por, origem: 'gerada', geracao }), posta: true, arquivo: final };
}

