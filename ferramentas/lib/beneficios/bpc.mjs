// BPC/LOAS (Lei 8.742/93, art. 20): grupo familiar, renda por pessoa, exclusões, requisito pessoal e cadastral.
// Redação conferida em 2026-11-27: Lei 8.742 compilada, Decreto 6.214 (com o Decreto 12.534/2025) e Portaria Conjunta
// MDS/INSS 34/2025. Ver referência `bpc`. Mudou aqui, mude lá e o teste.
import { ErroAdv } from '../nucleo/erro.mjs';
import { iso, paraDia, idade, emAnos, somarMeses, somarAnos, hojeLocal } from '../nucleo/datas.mjs';
import { minimoEm } from '../nucleo/tabelas.mjs';

/** Quem compõe a família (art. 20 §1º), desde que more sob o mesmo teto. Padrasto e madrasta só na ausência de pai ou mãe. */
export const PARENTESCOS_DO_GRUPO = ['requerente', 'conjuge', 'companheiro', 'pai', 'mae', 'padrasto', 'madrasta', 'irmao', 'filho', 'enteado', 'menor_tutelado'];
export const PARENTESCOS = [...PARENTESCOS_DO_GRUPO, 'avo', 'neto', 'tio', 'sobrinho', 'primo', 'genro_nora', 'sogro', 'cunhado', 'outro'];
/** Irmão, filho e enteado só contam solteiros (art. 20 §1º; PC 34/2025, art. 7º §1º, II). */
const SO_SOLTEIRO = ['irmao', 'filho', 'enteado'];
export const ESTADOS_CIVIS = ['solteiro', 'casado', 'uniao_estavel', 'divorciado', 'separado', 'viuvo'];

export const TIPOS_RENDA = [
  'salario', 'informal', 'beneficio_previdenciario', 'bpc', 'seguro_desemprego', 'pensao_alimenticia', 'bolsa_familia',
  'outro_programa_social', 'estagio', 'aprendiz', 'barragem', 'auxilio_inclusao', 'aluguel', 'outro',
];

/** Rendas excluídas do cálculo (art. 20 §§9º e 14; Decreto 6.214, art. 4º §2º, III, VI a X; PC 34/2025, art. 8º, I). */
function exclusao(renda, membro, minimo, referencia, requerente) {
  const r = renda.tipo;
  if (r === 'estagio') return 'estágio supervisionado (art. 20 §9º)';
  if (r === 'aprendiz') return 'contrato de aprendizagem (art. 20 §9º)';
  if (r === 'barragem') return 'auxílio ou indenização por rompimento de barragem (art. 20 §9º)';
  if (membro.id === requerente.id) return null;
  const idosoOuPcd = membro.deficiencia === true || (membro.nascimento && emAnos(idade(membro.nascimento, referencia)) >= 65);
  if (r === 'bpc' && idosoOuPcd) return 'BPC de outro idoso ou pessoa com deficiência do grupo (art. 20 §14)';
  if (r === 'beneficio_previdenciario' && idosoOuPcd && renda.valor <= minimo + 0.005) {
    return 'benefício previdenciário de até 1 salário mínimo de idoso (65+) ou pessoa com deficiência (art. 20 §14; STF Tema 312)';
  }
  if (r === 'auxilio_inclusao') return 'auxílio-inclusão (Decreto 6.214, art. 4º §2º, X) — só para manter BPC anterior de outro membro: conferir';
  return null;
}

/**
 * Analisa `adv/familia.json`.
 * @param {object} familia { referencia, requerente:{...}, membros:[{id, parentesco, estado_civil, mora_junto, internado, nascimento, deficiencia, rendas:[{tipo, valor, fonte}]}], despesas:[{descricao, valor, comprovada}], cadastro:{cadunico_atualizado_em, biometria, cpf} }
 */
export function analisarBpc(familia, { referencia } = {}) {
  const ref = iso(referencia || familia.referencia || hojeLocal());
  const minimo = minimoEm(ref.slice(0, 7));
  const membros = (familia.membros || []).map((m, i) => ({ id: m.id || `m${i + 1}`, mora_junto: true, rendas: [], ...m }));
  const requerente = membros.find((m) => m.parentesco === 'requerente');
  if (!requerente) throw new ErroAdv('familia.json precisa de um membro com parentesco "requerente"');
  for (const m of membros) {
    if (!PARENTESCOS.includes(m.parentesco)) throw new ErroAdv(`Membro ${m.id}: parentesco "${m.parentesco}" desconhecido`, { parentescos: PARENTESCOS });
    if (m.estado_civil && !ESTADOS_CIVIS.includes(m.estado_civil)) throw new ErroAdv(`Membro ${m.id}: estado civil "${m.estado_civil}" desconhecido`);
    for (const r of m.rendas || []) if (!TIPOS_RENDA.includes(r.tipo)) throw new ErroAdv(`Membro ${m.id}: renda "${r.tipo}" desconhecida`, { tipos: TIPOS_RENDA });
  }
  const temPaiOuMae = membros.some((m) => ['pai', 'mae'].includes(m.parentesco) && m.mora_junto);
  const avisos = [];

  const grupo = [];
  const fora = [];
  for (const m of membros) {
    let motivo = null;
    if (!PARENTESCOS_DO_GRUPO.includes(m.parentesco)) motivo = `${m.parentesco} não está no rol do art. 20 §1º`;
    else if (!m.mora_junto) motivo = 'não mora sob o mesmo teto';
    else if (m.internado) motivo = 'internado ou acolhido em instituição de longa permanência (PC 34, art. 7º §1º, I)';
    else if (SO_SOLTEIRO.includes(m.parentesco) && m.estado_civil && m.estado_civil !== 'solteiro') motivo = `${m.parentesco} ${m.estado_civil} (PC 34, art. 7º §1º, II)`;
    else if (['padrasto', 'madrasta'].includes(m.parentesco) && temPaiOuMae && !m.substitui) {
      // A lei fala em "na ausência de um deles"; com pai e mãe presentes, padrasto/madrasta não entra.
      const pais = membros.filter((x) => ['pai', 'mae'].includes(x.parentesco) && x.mora_junto).length;
      if (pais >= 2) motivo = 'padrasto/madrasta só integra na ausência do pai ou da mãe';
    }
    if (SO_SOLTEIRO.includes(m.parentesco) && !m.estado_civil) avisos.push(`${m.id}: informe estado_civil (${m.parentesco} só entra solteiro)`);
    if (motivo) fora.push({ id: m.id, parentesco: m.parentesco, motivo });
    else grupo.push(m);
  }

  let bruta = 0;
  const rendas = [];
  for (const m of grupo) {
    for (const r of m.rendas || []) {
      const ex = exclusao(r, m, minimo, ref, requerente);
      const valor = Number(r.valor) || 0;
      rendas.push({ membro: m.id, tipo: r.tipo, valor, computada: !ex, motivo: ex || 'computada', fonte: r.fonte || '' });
      if (!ex) bruta += valor;
      if (r.tipo === 'bolsa_familia' || r.tipo === 'outro_programa_social') {
        avisos.push(`${m.id}: ${r.tipo} entra na renda desde o Decreto 12.534/2025 (revogou o art. 4º §2º, II do Decreto 6.214); há decisões judiciais afastando — tese a pesquisar`);
      }
      if (r.tipo === 'beneficio_previdenciario' && !ex && m.id !== requerente.id && valor > minimo) {
        avisos.push(`${m.id}: benefício acima de 1 salário mínimo entra integralmente (TNU Tema 369 — conferir)`);
      }
    }
  }
  // Benefício de até 1 SM: só um por membro é desconsiderado (PC 34, art. 8º §1º)
  for (const m of grupo) {
    const ex = rendas.filter((r) => r.membro === m.id && !r.computada && /art\. 20 §14/.test(r.motivo));
    for (const r of ex.slice(1)) { r.computada = true; r.motivo = 'segundo benefício do mesmo membro: só um é desconsiderado (PC 34, art. 8º §1º)'; bruta += r.valor; }
  }
  const despesas = (familia.despesas || []).filter((d) => d.comprovada);
  const deducao = despesas.reduce((a, d) => a + Number(d.valor || 0), 0);
  if ((familia.despesas || []).some((d) => !d.comprovada)) avisos.push('Despesas sem comprovação não foram deduzidas (PC 34, art. 8º §§4º a 7º: valor médio do Anexo I ou recibos de 12 meses).');
  const n = grupo.length;
  const porPessoa = (v) => Math.round((v / n) * 100) / 100;
  const perCapita = porPessoa(bruta);
  const perCapitaDeduzida = porPessoa(Math.max(0, bruta - deducao));
  const quarto = Math.round((minimo / 4) * 100) / 100;
  const meio = Math.round((minimo / 2) * 100) / 100;

  // Requisito pessoal
  const req = { ...requerente };
  const pessoal = [];
  let cumprePessoal = false;
  if (req.nascimento) {
    const ida = emAnos(idade(req.nascimento, ref));
    if (paraDia(ref) >= paraDia(somarAnos(req.nascimento, 65))) { cumprePessoal = true; pessoal.push(`idade: ${Math.floor(ida)} anos (65+, art. 20 caput)`); }
    else pessoal.push(`idade: ${Math.floor(ida)} anos — 65 anos em ${somarAnos(req.nascimento, 65)}`);
  }
  if (req.deficiencia) {
    const ini = req.inicio_impedimento ? iso(req.inicio_impedimento) : null;
    const dois = ini ? somarMeses(ini, 24) : null;
    pessoal.push(`deficiência declarada${ini ? `; impedimento desde ${ini}, longo prazo (2 anos, art. 20 §10) ${req.impedimento_permanente ? 'permanente' : `em ${dois} ou por prognóstico médico`}` : ' — informe inicio_impedimento e o prognóstico'}`);
    pessoal.push('depende da avaliação biopsicossocial (perícia médica + serviço social, art. 20 §§2º, 2º-A e 6º; CID registrado, art. 40-B)');
    cumprePessoal = true;
  }
  if (!req.nascimento && !req.deficiencia) pessoal.push('informe nascimento ou deficiência do requerente');

  // Requisitos cadastrais e acumulação
  const cad = familia.cadastro || {};
  const cadastrais = [];
  if (!cad.cpf) cadastrais.push('CPF de todos do grupo (art. 20 §12)');
  if (!cad.cadunico_atualizado_em) cadastrais.push('CadÚnico: informe a data da última atualização (máximo 24 meses — Decreto 6.214, art. 12 §2º)');
  else if (paraDia(ref) > paraDia(somarMeses(iso(cad.cadunico_atualizado_em), 24))) cadastrais.push(`CadÚnico desatualizado (última atualização ${iso(cad.cadunico_atualizado_em)}; limite 24 meses)`);
  if (!cad.biometria) cadastrais.push('biometria (CIN, título ou CNH) do requerente ou do responsável legal (art. 20 §§12-A e 12-B; Lei 15.077/2024)');
  const beneficiosRequerente = (requerente.rendas || []).filter((r) => ['beneficio_previdenciario', 'bpc', 'seguro_desemprego'].includes(r.tipo));
  if (beneficiosRequerente.length) avisos.push(`Requerente recebe ${beneficiosRequerente.map((r) => r.tipo).join(', ')}: o BPC não se acumula (art. 20 §4º; Decreto 6.214, art. 5º, inclusive seguro-desemprego)`);

  return {
    referencia: ref,
    salario_minimo: minimo,
    grupo: grupo.map((m) => ({ id: m.id, parentesco: m.parentesco })),
    fora_do_grupo: fora,
    pessoas: n,
    renda_bruta: Math.round(bruta * 100) / 100,
    deducoes_saude: Math.round(deducao * 100) / 100,
    per_capita: perCapita,
    per_capita_com_deducoes: perCapitaDeduzida,
    limite_um_quarto: quarto,
    limite_meio: meio,
    criterio_objetivo: perCapitaDeduzida <= quarto,
    leitura: perCapitaDeduzida <= quarto
      ? 'renda por pessoa igual ou inferior a 1/4 do salário mínimo: miserabilidade presumida (art. 20 §3º; STJ Tema 185)'
      : perCapitaDeduzida <= meio
        ? 'acima de 1/4 e até 1/2: o INSS indefere (ampliação do art. 20-B não regulamentada); na Justiça, prove a vulnerabilidade por outros meios (STF Tema 27; STJ Tema 185)'
        : 'acima de 1/2 salário mínimo: chance baixa; só com prova forte de vulnerabilidade e gastos',
    rendas,
    requisito_pessoal: { cumpre: cumprePessoal, detalhes: pessoal },
    pendencias_cadastrais: cadastrais,
    avisos: [...new Set(avisos)],
  };
}
