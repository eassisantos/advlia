// Visão dos roteiros para a advogada (lote 5, 04/12/2026): `adv whatsapp roteiros` e Ajustes › Atendimento › Roteiros.
// Quais estão ligados, o que cada um pergunta, quando passa à equipe, os critérios do escritório e as conversas marcadas
// como fora do perfil. Só leitura: ligar e mudar critério é `adv whatsapp config --campo roteiros.<k>`. Das conversas
// vai só o necessário para achá-las (contato, nome, critério e data): o que a pessoa contou fica na conversa.
import { ROTEIROS, roteirosAtivos, criterios } from './roteiros.mjs';
import { lerConfigAtendimento } from './config.mjs';
import { listarContatos } from './estado.mjs';

export const MAX_MARCADAS = 30;
// Os critérios citam ferramentas do atendente entre parênteses; na tela isso não ajuda. O passo a passo (etapas) também é
// instrução para o modelo e não vai para a tela: fica em referencias/roteiros-de-atendimento.md e no código.
const semFerramenta = (t) => String(t).replace(/\s*\((?:estimar|marcar|registrar)_[a-z_]+\)/g, '');

export function visaoDosRoteiros(esc) {
  const cfg = lerConfigAtendimento(esc, { exigir: false });
  const ligados = roteirosAtivos(cfg);
  const c = criterios(cfg);
  const marcadas = listarContatos(esc).filter((e) => e.fora_do_perfil).map((e) => {
    const roteiro = ROTEIROS[e.ficha?.roteiro] ? e.ficha.roteiro : 'triagem';
    return {
      contato: e.id, nome: e.ficha?.nome || e.nome || '', roteiro, roteiro_nome: ROTEIROS[roteiro].nome, criterio: e.fora_do_perfil.criterio,
      descricao: semFerramenta(ROTEIROS[roteiro].fora_do_perfil[e.fora_do_perfil.criterio] || e.fora_do_perfil.criterio),
      em: e.fora_do_perfil.em, com_a_equipe: Boolean(e.pessoa_no_controle),
    };
  }).sort((a, b) => String(b.em).localeCompare(String(a.em)));
  return {
    criterios: { bpc_idade_minima: c.bpc_idade_minima, bpc_condicao_unica_adulto: c.bpc_condicao_unica_adulto },
    roteiros: Object.entries(ROTEIROS).map(([id, r]) => ({
      id, nome: r.nome, area: r.area, quando: r.quando, ligado: ligados.includes(id), fixo: id === 'triagem', aviso: r.aviso || '',
      dados: Object.values(r.campos).map(([, rotulo]) => rotulo).filter((x) => !/\(interno\)|\(estimar_/.test(x)),
      fora_do_perfil: Object.values(r.fora_do_perfil).map(semFerramenta), marcadas: marcadas.filter((m) => m.roteiro === id).length,
    })),
    total_marcadas: marcadas.length,
    marcadas: marcadas.slice(0, MAX_MARCADAS),
  };
}
