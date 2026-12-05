// Resumo pré-consulta: o que a advogada precisa saber antes de atender quem marcou pelo WhatsApp. Montado sem IA, a
// partir do estado do contato (ficha, prazo, consulta, documentos lidos) e da conversa, e gravado em
// <caso>/adv/pre-consulta.md (o painel mostra no detalhe do compromisso). Refeito a cada novidade.
// As perguntas e os documentos por benefício vêm da tabela "Roteiros da consulta" de referencias/atendimento.md.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerConversa } from './estado.mjs';
import { NOMES_TIPO } from './documentos.mjs';

const REFERENCIA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'referencias', 'atendimento.md');
/** Benefício do atendimento → linha da tabela "Roteiros da consulta". */
const LINHA_DO_BENEFICIO = {
  aposentadoria: 'Aposentadoria', bpc_loas: 'BPC/LOAS', aposentadoria_rural: 'Aposentadoria rural',
  salario_maternidade: 'Salário-maternidade', incapacidade: 'Incapacidade', pensao_por_morte: 'Pensão por morte',
};
const NOMES_BENEFICIO = {
  aposentadoria: 'Aposentadoria', bpc_loas: 'BPC/LOAS', aposentadoria_rural: 'Aposentadoria rural', salario_maternidade: 'Salário-maternidade',
  incapacidade: 'Auxílio por incapacidade', pensao_por_morte: 'Pensão por morte', outro: 'Outro assunto', nao_sabe: 'A definir',
};

/** Perguntas e documentos do benefício, lidos da referência (fonte única). */
export function roteiroDoBeneficio(beneficio) {
  const rotulo = LINHA_DO_BENEFICIO[beneficio];
  if (!rotulo || !existsSync(REFERENCIA)) return { perguntas: [], documentos: [] };
  const linha = readFileSync(REFERENCIA, 'utf8').split('\n').find((l) => l.startsWith(`| ${rotulo} |`));
  if (!linha) return { perguntas: [], documentos: [] };
  const [, , perguntas = '', documentos = ''] = linha.split('|').map((c) => c.trim());
  const itens = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);
  return { perguntas: itens(perguntas), documentos: itens(documentos) };
}

const br = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
const hora = (iso) => (iso ? iso.slice(11, 16) : '');

/** Texto do resumo (Markdown). */
export function montarPreConsulta(escritorio, estado, agora = new Date()) {
  const f = estado.ficha || {};
  const nome = f.nome || estado.nome_perfil || 'contato sem nome';
  const ben = NOMES_BENEFICIO[f.beneficio] || 'A definir';
  const roteiro = roteiroDoBeneficio(f.beneficio);
  const falas = lerConversa(escritorio, estado.id).filter((m) => m.quem === 'cliente' && m.texto && !m.texto.startsWith('[')).slice(-8);
  const docs = estado.documentos || [];
  const recebidos = new Set(docs.map((d) => d.tipo));
  const l = [];
  l.push(`# Pré-consulta — ${nome} · ${ben}`, '');
  l.push(`Gerado pelo atendimento do WhatsApp em ${br(new Date(agora).toISOString())} às ${hora(new Date(agora).toISOString())}. Rascunho sem IA: confira com os documentos.`, '');
  if (estado.consulta) l.push(`**Consulta:** ${br(estado.consulta.data)} às ${estado.consulta.hora}, ${estado.consulta.modalidade === 'video' ? 'por vídeo' : 'presencial'}.`, '');
  l.push('## O que a pessoa contou', '');
  l.push(`- Pedido: ${f.resumo || '(não registrado)'}`);
  if (f.idade) l.push(`- Idade: ${f.idade} anos`);
  if (f.cidade_uf) l.push(`- Cidade: ${f.cidade_uf}`);
  if (f.ja_pediu_ao_inss) l.push(`- Já pediu ao INSS: ${{ sim: 'sim', nao: 'não', nao_sabe: 'não sabe' }[f.ja_pediu_ao_inss] || f.ja_pediu_ao_inss}`);
  if (f.numero_beneficio) l.push(`- NB: ${f.numero_beneficio}`);
  l.push('');
  if (estado.prazo) {
    l.push('## Prazo', '');
    l.push(`- **${estado.prazo.tipo === 'recurso_crps' ? 'Recurso ao CRPS' : 'Cumprir exigência do INSS'}: vence ${br(estado.prazo.vencimento)}** (estimado a partir de ${br(estado.prazo.ciencia)}${estado.prazo.origem ? `, ${estado.prazo.origem}` : ''}). Conferir a data de ciência.`, '');
  }
  l.push('## Documentos recebidos', '');
  if (!docs.length) l.push('- Nenhum pelo WhatsApp.');
  for (const d of docs) l.push(`- ${NOMES_TIPO[d.tipo] || d.tipo} (${d.arquivo}, ${br(d.em)}): ${d.linhas.join('; ')}`);
  l.push('');
  l.push(`**Autorização para documentos de saúde:** ${estado.consentimento === true ? `sim (${br(estado.consentimento_em)})` : estado.consentimento === false ? 'recusada' : estado.consentimento_pedido ? 'pedida, sem resposta' : 'ainda não pedida'}.`, '');
  if (falas.length) {
    l.push('## Nas palavras da pessoa (últimas mensagens)', '');
    for (const m of falas) l.push(`- ${br(m.em)} ${hora(m.em)} — "${m.texto.replace(/\s+/g, ' ').slice(0, 300)}"${m.tipo === 'audio' ? ' (áudio transcrito)' : ''}`);
    l.push('');
  }
  if (roteiro.perguntas.length) {
    l.push('## Perguntas que decidem (roteiro do benefício)', '');
    for (const p of roteiro.perguntas) l.push(`- [ ] ${p}`);
    l.push('');
  }
  if (roteiro.documentos.length) {
    l.push('## Documentos para a consulta', '');
    for (const d of roteiro.documentos) {
      const ok = (/cnis/i.test(d) && recebidos.has('cnis')) || (/carta do inss|processo administrativo/i.test(d) && [...recebidos].some((t) => t.startsWith('carta_')));
      l.push(`- [${ok ? 'x' : ' '}] ${d}${ok ? ' (recebido pelo WhatsApp)' : ''}`);
    }
    l.push('');
  }
  return l.join('\n');
}

/** Grava o resumo na pasta do caso (só quando há caso). Devolve o caminho, ou null. */
export function gravarPreConsulta(escritorio, estado, agora = new Date()) {
  if (!estado.caso || !existsSync(join(estado.caso, 'caso.json'))) return null;
  const arq = join(estado.caso, 'adv', 'pre-consulta.md');
  mkdirSync(dirname(arq), { recursive: true });
  writeFileSync(arq, montarPreConsulta(escritorio, estado, agora) + '\n');
  return arq;
}
