// Pacote de contratação: gera, a partir do caso e da configuração do escritório, o contrato de honorários, a procuração
// do INSS, a procuração judicial (se pedida), a declaração de hipossuficiência e o termo LGPD, com os campos {{…}} e as
// [lacuna] de DADOS preenchidos (cliente e contratado). O que é DECISÃO da advogada (forma e percentual dos honorários,
// objeto, critérios) fica [lacuna] e vai para o PACOTE.md, o ponto único de aprovação. Nada é assinado nem enviado aqui.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { hojeLocal } from '../nucleo/datas.mjs';
import { cpfValido } from '../nucleo/validar.mjs';
import { hashArquivos, conferirHash } from '../nucleo/hash.mjs';
import { lerCaso, alterarCaso, anotar } from './caso.mjs';
import { criarPeca } from './pecas.mjs';
/** Caminho relativo sempre com "/" (no Windows o relative() usa "\\"; o que é guardado e comparado fica igual). */
const relPosix = (de, para) => relative(de, para).split(sep).join('/');

export const DOCUMENTOS_DO_PACOTE = [
  { modelo: 'documentos/contrato-honorarios', nome: 'contrato-honorarios', sempre: true },
  { modelo: 'documentos/procuracao-inss', nome: 'procuracao-inss', sempre: true },
  { modelo: 'documentos/procuracao-judicial', nome: 'procuracao-judicial', sempre: false },
  { modelo: 'documentos/declaracao-hipossuficiencia', nome: 'declaracao-hipossuficiencia', sempre: true },
  { modelo: 'documentos/termo-lgpd', nome: 'termo-lgpd', sempre: true },
];
/** Dados do cliente que o atendimento precisa colher antes de gerar o pacote. */
export const DADOS_DO_CONTRATO = ['nome', 'cpf', 'rg', 'nascimento', 'nacionalidade', 'estado_civil', 'profissao', 'endereco', 'cidade_uf', 'email'];

const RE_LACUNA = /\[lacuna[^\]]*\]/g;
const lacunas = (texto) => texto.match(RE_LACUNA) || [];

/** CPF com dígitos verificadores (só 11 dígitos não basta). */
export { cpfValido } from '../nucleo/validar.mjs';

/** Preenche as [lacuna] que são DADO (cliente, contratado). Troca só quando o valor existe; o resto fica para a advogada. */
export function resolverLacunas(texto, { cliente = {}, contratado = {} } = {}) {
  const [numOab, ufOab] = (contratado.oab || '').split('/');
  const oab = numOab ? `OAB/${ufOab.toUpperCase()}` : '';
  const quem = contratado.nome && oab ? { nome: contratado.nome, oab, num: numOab } : null;
  // [expressão, função que devolve o texto novo ou null para deixar como está]
  const regras = [
    [/\[lacuna: nacionalidade, estado civil, profissão\]/g, () => (cliente.nacionalidade && cliente.estado_civil && cliente.profissao ? `${cliente.nacionalidade}, ${cliente.estado_civil}, ${cliente.profissao}` : null)],
    [/\[lacuna: nacionalidade\]/g, () => cliente.nacionalidade || null],
    [/\[lacuna: estado civil\]/g, () => cliente.estado_civil || null],
    [/\[lacuna: profissão\]/g, () => cliente.profissao || null],
    [/(residente em )\[lacuna: endereço(?: completo)?\]/g, (m) => (cliente.endereco ? m[1] + cliente.endereco : null)],
    [/\[lacuna: nome do advogado ou da sociedade\], (inscrito\(a\) na )OAB\/\[UF\] sob o nº \[lacuna\]/g, (m) => (quem ? `${quem.nome}, ${m[1]}${quem.oab} sob o nº ${quem.num}` : null)],
    [/\[lacuna: nome\], (advogado\(a\), )OAB\/\[UF\] nº \[lacuna\]/g, (m) => (quem ? `${quem.nome}, ${m[1]}${quem.oab} nº ${quem.num}` : null)],
    [/(autorizo )\[lacuna: nome do advogado ou da sociedade\], OAB\/\[UF\] nº \[lacuna\]/g, (m) => (quem ? `${m[1]}${quem.nome}, ${quem.oab} nº ${quem.num}` : null)],
    [/(OAB\/[A-Z]{2} nº \d+), CPF \[lacuna\]/g, (m) => (contratado.cpf ? `${m[1]}, CPF ${contratado.cpf}` : null)],
    [/(escritório\s+em )\[lacuna: endereço e e-mail\]/g, (m) => (contratado.endereco && contratado.email ? `${m[1]}${contratado.endereco}, ${contratado.email}` : null)],
    [/(escritório\s+em )\[lacuna: endereço\]/g, (m) => (contratado.endereco ? m[1] + contratado.endereco : null)],
    [/(foro da comarca de )\[lacuna\]/g, (m) => (contratado.foro ? m[1] + contratado.foro : null)],
    [/(guardados por )\[lacuna: prazo\]/g, (m) => (contratado.guarda_dados ? m[1] + contratado.guarda_dados : null)],
    [/\[lacuna: pagas pelo\(a\) CONTRATANTE mediante aviso prévio \/ incluídas nos honorários\]/g, () => contratado.despesas || null],
    [/(Validade: )\[lacuna: prazo, ou até o fim do processo administrativo\]/g, (m) => (contratado.validade_procuracao ? m[1] + contratado.validade_procuracao : null)],
    [/\[lacuna: e-mail ou telefone do encarregado\]/g, () => contratado.encarregado || null],
  ];
  let t = texto;
  for (const [re, f] of regras) t = t.replace(re, (...m) => f(m) ?? m[0]);
  return oab ? t.replaceAll('OAB/[UF]', oab) : t;
}

/**
 * Quem contrata, com o que falta vindo de "Quem assina" (adv config --advogado e --oab): sem os dados do contratado, o
 * contrato saía com [lacuna] no nome e na OAB mesmo com a advogada cadastrada (auditoria de 05/12/2026). Só nome e OAB,
 * e só quando o contratado está vazio; o que a advogada preencheu em contratado.* sempre vale.
 */
export function contratadoComPadrao(contratado = {}, config = {}) {
  const c = { ...(contratado || {}) };
  const oab = config.oabs?.[0];
  if (!String(c.nome || '').trim() && config.advogado) c.nome = config.advogado;
  if (!String(c.oab || '').trim() && oab?.numero) c.oab = `${oab.numero}/${oab.uf}`;
  return c;
}

/** O que falta do cliente para gerar o pacote (campos de `DADOS_DO_CONTRATO` vazios ou CPF inválido). */
export function faltaDoCliente(pastaCaso) {
  const c = lerCaso(pastaCaso).cliente || {};
  const faltam = DADOS_DO_CONTRATO.filter((k) => !String(c[k] || '').trim());
  if (c.cpf && !cpfValido(c.cpf)) faltam.push('cpf (inválido: conferir)');
  return [...new Set(faltam)];
}

/**
 * Gera o pacote em adv/contratos/ e o PACOTE.md. `judicial` inclui a procuração judicial. Não sobrescreve: use `nome`
 * (sufixo) para uma segunda versão. Devolve { documentos: [{nome, arquivo, lacunas}], faltaCliente, pacote }.
 */
export function gerarPacote(pastaCaso, { config = {}, atendimento = {}, judicial = false, data = hojeLocal() } = {}) {
  const caso = lerCaso(pastaCaso);
  const contratado = contratadoComPadrao(atendimento.contratado, config);
  const documentos = [];
  for (const d of DOCUMENTOS_DO_PACOTE.filter((x) => x.sempre || judicial)) {
    const r = criarPeca(pastaCaso, d.modelo, { config, nome: d.nome, data });
    const bruto = readFileSync(r.destino, 'utf8');
    const resolvido = resolverLacunas(bruto, { cliente: caso.cliente, contratado });
    writeFileSync(r.destino, resolvido);
    documentos.push({ nome: d.nome, arquivo: relPosix(pastaCaso, r.destino), lacunas: lacunas(resolvido) });
  }
  const faltaCliente = faltaDoCliente(pastaCaso);
  const pacote = join(pastaCaso, 'adv', 'contratos', `PACOTE-${data}.md`);
  writeFileSync(pacote, textoDoPacote({ caso, documentos, faltaCliente, data }));
  return { documentos, faltaCliente, pacote: relPosix(pastaCaso, pacote) };
}

function textoDoPacote({ caso, documentos, faltaCliente, data }) {
  const dec = caso.decisao_viabilidade;
  return `# Pacote de contratação — ${caso.apelido || caso.id} (${data})

> Rascunhos gerados pelo ADV. **Nada foi assinado nem enviado.** A advogada decide, revisa e aprova aqui; só depois vai para a assinatura.

## Antes de aprovar
- Decisão de viabilidade: ${dec?.decisao ? `**${dec.decisao}**${dec.por ? ` (por ${dec.por})` : ''}` : '**não registrada** (\`adv caso decidir\`)'}
- Honorários: ${caso.contrato?.honorarios_percentual != null && caso.contrato?.honorarios_percentual !== '' ? `${caso.contrato.honorarios_percentual}% (registrado)` : '**não registrados** (\`adv caso contrato --honorarios_percentual …\`; decisão da advogada)'}
${caso.contrato?.proposta_aceita ? `- Proposta aceita pelo cliente no WhatsApp em ${String(caso.contrato.proposta_aceita.aceita_em).slice(0, 10).split('-').reverse().join('/')} (SHA-256 ${String(caso.contrato.proposta_aceita.sha256 || '').slice(0, 12)}…; o contrato deve dizer o mesmo):\n${caso.contrato.proposta_aceita.texto.split('\n').map((l) => `  > ${l}`).join('\n')}\n` : ''}- Dados do cliente que faltam: ${faltaCliente.length ? faltaCliente.join(', ') : 'nenhum'}

## Documentos
${documentos.map((d) => `### ${d.nome}\nArquivo: \`${d.arquivo}\`\n${d.lacunas.length ? `Decisões e dados em aberto (${d.lacunas.length}):\n${d.lacunas.map((l) => `- ${l.replace(/\s+/g, ' ')}`).join('\n')}` : 'Sem lacunas.'}`).join('\n\n')}

## Aprovação (a advogada)
1. Resolva cada [lacuna] acima nos arquivos (honorários, objeto, critérios são decisão sua) e leia os documentos.
2. Registre: \`adv peca contratacao --caso <pasta> --aprovar --por "<nome>"\` (só passa sem [lacuna] nem {{…}}).
3. Depois, assinatura (ZapSign ou gov.br). O ADV não assina.
`;
}

/**
 * Aprovação do pacote pela advogada: confere que não restou marcador e registra quem aprovou, quando e o SHA-256 de cada
 * documento e do pacote. `hash` (o do pacote que a pessoa viu) precisa conferir com os arquivos de agora.
 */
export function aprovarPacote(pastaCaso, { por, data = hojeLocal(), hash = '' } = {}) {
  if (!String(por || '').trim()) throw new ErroAdv('Informe --por <nome de quem aprova> (a aprovação é da advogada)');
  const dir = join(pastaCaso, 'adv', 'contratos');
  const arquivos = DOCUMENTOS_DO_PACOTE.map((d) => join(dir, `${d.nome}-${data}.md`)).filter(existsSync);
  if (!arquivos.length) throw new ErroAdv(`Não há pacote de ${data} em adv/contratos/: gere com "adv peca contratacao --caso <pasta>"`);
  const pendentes = arquivos.flatMap((a) => lacunas(readFileSync(a, 'utf8')).concat(readFileSync(a, 'utf8').match(/\{\{[^}]*\}\}/g) || []).map((m) => `${relPosix(pastaCaso, a)}: ${m.replace(/\s+/g, ' ').slice(0, 80)}`));
  if (pendentes.length) throw new ErroAdv(`Ainda há ${pendentes.length} marcador(es) em aberto; resolva antes de aprovar`, { pendentes });
  const caso = lerCaso(pastaCaso);
  if (caso.decisao_viabilidade?.decisao !== 'aceitar') throw new ErroAdv('A decisão de viabilidade "aceitar" ainda não está registrada (adv caso decidir)');
  const h = hashArquivos(pastaCaso, arquivos.map((a) => relPosix(pastaCaso, a)));
  conferirHash(hash, h.pacote);
  const quem = String(por).trim();
  alterarCaso(pastaCaso, (c) => {
    c.contrato = { ...(c.contrato || {}), pacote_aprovado_por: quem, pacote_aprovado_em: data, pacote_documentos: h.arquivos.map((a) => a.nome), pacote_arquivos: h.arquivos, pacote_hash: h.pacote };
    c.aprovacoes = [...(c.aprovacoes || []), { tipo: 'contrato', decisao: 'aprovar', por: quem, data: hojeLocal(), em: new Date().toISOString(), pacote_de: data, arquivos: h.arquivos, pacote: h.pacote }];
  });
  anotar(pastaCaso, { texto: `Pacote de contratação aprovado por ${por}: ${arquivos.length} documento(s), SHA-256 ${h.pacote.slice(0, 12)}…. Pronto para assinatura.`, por: quem, tipo: 'nota', data });
  return { aprovado_por: quem, data, documentos: h.arquivos.map((a) => a.nome), arquivos: h.arquivos, pacote: h.pacote };
}
