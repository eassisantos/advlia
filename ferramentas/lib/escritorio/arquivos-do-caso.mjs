// Arquivos de trabalho do caso para leitura (pedido do dono, 03/12/2026: o painel informava os arquivos da equipe, mas
// não deixava ler). Regras em referencias/caso.md "Arquivos do caso" (o teste `arquivos-do-caso` compara).
//
// - Só leitura e só uma lista fechada: arquivos comuns .md, .json e .txt direto em adv/, adv/pecas/ e adv/contratos/.
//   Nada de documentos/ (originais do cliente), caso.json (o painel já mostra pelos campos), link simbólico, pasta
//   escondida ou caminho com "..". O nome tem de bater com NOME_LEGIVEL.
// - Até LIMITE_LEITURA bytes por arquivo; acima disso vem cortado e marcado.
// - Cada arquivo diz de que frente da equipe veio (FRENTES, ou ORIGEM_EXTRA para os que não são entrega de frente) e
//   se o SHA-256 dele é o que a advogada aprovou.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { lerCaso } from './caso.mjs';
import { FRENTES } from './equipe.mjs';
import { hashesAprovados } from './pecas.mjs';

export const PASTAS_LEGIVEIS = ['adv', 'adv/pecas', 'adv/contratos'];
export const NOME_LEGIVEL = /^[a-z0-9][a-z0-9._-]{0,79}\.(md|json|txt)$/i;
export const LIMITE_LEITURA = 512 * 1024;
/** Arquivos que não são entrega de uma frente, e o grupo em que aparecem. */
export const ORIGEM_EXTRA = {
  'adv/pre-consulta.md': 'Entrada',
  'adv/cnis.txt': 'Prova', 'adv/cnis-rascunho.json': 'Prova', 'adv/familia.json': 'Prova', 'adv/provas-rurais.json': 'Prova',
  'adv/rural.json': 'Prova', 'adv/especial-rural.md': 'Prova', 'adv/incapacidade-bpc.md': 'Prova', 'adv/bpc.json': 'Prova', 'adv/maternidade.json': 'Prova',
  'adv/decisoes.md': 'Registro', 'adv/resumo.md': 'Registro', 'adv/movimentos.json': 'Registro',
  'adv/opiniao-do-revisor.md': 'Controle',
};
const ORDEM_GRUPOS = [...FRENTES.map((f) => f.frente), 'Registro', 'Outros'];

function frenteDe(rel) {
  const f = FRENTES.find((x) => x.entregas.some((e) => rel === e || rel.startsWith(`${e}/`)));
  return f ? { grupo: f.frente, agentes: f.agentes } : { grupo: ORIGEM_EXTRA[rel] || (/^adv\/revisao-\d+\.md$/.test(rel) ? 'Controle' : 'Outros'), agentes: [] };
}
const legivel = (pasta, rel) => {
  const i = rel.lastIndexOf('/');
  const dir = rel.slice(0, i); const nome = rel.slice(i + 1);
  if (!PASTAS_LEGIVEIS.includes(dir) || !NOME_LEGIVEL.test(nome) || nome.includes('..')) return false;
  try {
    // Nem o arquivo nem as pastas do caminho (adv, adv/pecas…) podem ser link simbólico.
    if (!dir.split('/').every((_, j, partes) => lstatSync(join(pasta, ...partes.slice(0, j + 1))).isDirectory())) return false;
    return lstatSync(join(pasta, dir, nome)).isFile();
  } catch { return false; }
};

/** Os arquivos legíveis do caso, agrupados pela frente que os produz, com tamanho, data, hash e aprovação. */
export function listarArquivosDoCaso(pasta, caso = lerCaso(pasta)) {
  const aprovados = hashesAprovados(caso);
  const itens = [];
  for (const dir of PASTAS_LEGIVEIS) {
    const abs = join(pasta, dir);
    if (!existsSync(abs) || !lstatSync(abs).isDirectory()) continue;
    for (const nome of readdirSync(abs).sort()) {
      const rel = `${dir}/${nome}`;
      if (!legivel(pasta, rel)) continue;
      const st = lstatSync(join(abs, nome));
      const sha = createHash('sha256').update(readFileSync(join(abs, nome))).digest('hex');
      const ap = aprovados.get(sha);
      itens.push({ arquivo: rel, ...frenteDe(rel), bytes: st.size, alterado_em: st.mtime.toISOString(), sha256: sha,
        aprovado: ap ? { por: ap.por || '', em: ap.em || '', tipo: ap.tipo } : null });
    }
  }
  return ORDEM_GRUPOS.map((grupo) => ({ grupo, arquivos: itens.filter((x) => x.grupo === grupo) })).filter((g) => g.arquivos.length);
}

/** Lê um arquivo da lista fechada. Recusa o resto com ErroAdv (o painel mostra a mensagem). */
export function lerArquivoDoCaso(pasta, arquivo, caso = lerCaso(pasta)) {
  const rel = String(arquivo || '').replace(/\\/g, '/');
  if (!legivel(pasta, rel)) throw new ErroAdv(`Arquivo fora do que o painel lê: ${rel || '(vazio)'}. Só .md, .json e .txt de adv/, adv/pecas/ e adv/contratos/.`);
  const bytes = readFileSync(join(pasta, rel));
  const sha = createHash('sha256').update(bytes).digest('hex');
  const cortado = bytes.length > LIMITE_LEITURA;
  const texto = bytes.subarray(0, LIMITE_LEITURA).toString('utf8');
  let dados = null;
  if (rel.endsWith('.json') && !cortado) { try { dados = JSON.parse(texto); } catch { dados = null; } }
  const ap = hashesAprovados(caso).get(sha);
  return { arquivo: rel, ...frenteDe(rel), tipo: rel.split('.').pop().toLowerCase(), bytes: bytes.length, cortado, sha256: sha, texto, dados,
    alterado_em: lstatSync(join(pasta, rel)).mtime.toISOString(), aprovado: ap ? { por: ap.por || '', em: ap.em || '', tipo: ap.tipo } : null };
}
