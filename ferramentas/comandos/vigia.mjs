// adv vigia — automação do escritório (intimações no DJEN, movimentos no DataJud, prazos). Feito para agendamento:
// ferramentas/agendamento/ (systemd ou cron, na conta com os dados reais). Só leitura de fontes públicas.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { notificar as avisar } from '../lib/nucleo/notificar.mjs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { ligarIntimacoes } from '../lib/escritorio/dia.mjs';
import { vigiarIntimacoes, vigiarMovimentos, vigiarPrazos, vigiarDireitos, lerEstado, lerAlertas, alertar, ligarIntimacao } from '../lib/escritorio/vigia.mjs';
import { carregarConfig, djenComunicacoes, datajudProcesso } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';

const hojeLocal = () => new Date().toLocaleDateString('sv');
const menosDias = (iso, n) => new Date(Date.parse(iso) - n * 86_400_000).toISOString().slice(0, 10);

/** Notificação na área de trabalho (notify-send no Linux, a do Windows, a do macOS); silenciosa se não houver. */
function notificar(novos) {
  if (!novos.length) return;
  const altos = novos.filter((a) => a.nivel === 'alto');
  const titulo = `ADV: ${novos.length} aviso(s)${altos.length ? `, ${altos.length} urgente(s)` : ''}`;
  const corpo = novos.slice(0, 5).map((a) => `• ${a.texto}`).join('\n');
  avisar(titulo, corpo, { urgente: altos.length > 0 });
}

export default {
  nome: 'vigia',
  uso: 'adv vigia [intimacoes|movimentos|prazos|direitos|tudo|alertas] [--escritorio <pasta>] [--dias 3] [--so-marcar] [--notificar] [--json] | adv vigia ligar --intimacao <id> --caso <caso> [--por "Nome"]',
  faz: 'Automação: intimações novas no DJEN (abre prazo provisório no caso), movimentos relevantes no DataJud e prazos em risco. Grava alertas em <escritorio>/vigia/.',
  detalhes: 'Para rodar sozinho: ferramentas/agendamento/LEIA-ME.md (conta com os dados reais). "alertas" mostra os das últimas 24 h. --notificar avisa na área de trabalho (notify-send no Linux, notificação do Windows). --so-marcar (intimações) só registra as comunicações atuais como vistas, sem prazo nem alerta: use na primeira vez. "ligar" liga ao caso uma intimação que veio SEM CASO: vincula o processo e abre o prazo provisório, como a vigia faria.',
  executar: async ({ pos, op }) => {
    const cfg = carregarConfig();
    const escritorio = resolve(op.escritorio || cfg.escritorio || '');
    if (!op.escritorio && !cfg.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    if (!existsSync(escritorio)) throw new ErroAdv(`Pasta do escritório não existe: ${escritorio}`);
    const qual = pos[0] || 'tudo';
    if (qual === 'ligar') {
      if (!op.intimacao || !op.caso) throw new ErroAdv('Use: adv vigia ligar --intimacao <id> --caso <caso> [--por "Nome"]');
      const r = ligarIntimacao(escritorio, { id: op.intimacao, caso: op.caso, por: op.por || '', config: cfg });
      return json(op, r, () => `Intimação ligada a ${r.caso}${r.processo_vinculado ? ` (processo ${r.processo_vinculado} vinculado)` : ''}.${r.prazo ? ` Prazo PROVISÓRIO até ${r.prazo.vencimento.split('-').reverse().join('/')}: confira o prazo real.` : ''}`);
    }
    if (!['intimacoes', 'movimentos', 'prazos', 'direitos', 'tudo', 'alertas'].includes(qual)) throw new ErroAdv('Use: adv vigia intimacoes|movimentos|prazos|direitos|tudo|alertas|ligar');
    if (qual === 'alertas') {
      const lista = lerAlertas(escritorio, { desde: new Date(Date.now() - 86_400_000).toISOString() });
      return json(op, { alertas: lista, estado: lerEstado(escritorio).ultima }, () => (lista.length ? lista.map((a) => `${new Date(a.em).toLocaleString('sv').slice(0, 16)} ${a.nivel === 'alto' ? '●' : '○'} ${a.texto}`).join('\n') : 'Nenhum alerta nas últimas 24 horas.'));
    }
    const hoje = hojeLocal();
    const r = { intimacoes: null, movimentos: null, prazos: null, direitos: null, novos: [], erros: [] };
    if (qual === 'intimacoes' || qual === 'tudo') {
      if (!cfg.oabs.length) r.erros.push('intimações: nenhuma OAB configurada ("adv config --oab 123456/UF")');
      else {
        try {
          const todas = [];
          for (const oab of cfg.oabs) todas.push(...(await djenComunicacoes({ oab, inicio: menosDias(hoje, Number(op.dias || 3)), fim: hoje })));
          const itens = ligarIntimacoes([...new Map(todas.map((c) => [c.id, c])).values()], escritorio);
          r.intimacoes = vigiarIntimacoes(escritorio, itens, { config: cfg, soMarcar: Boolean(op['so-marcar']) });
          r.novos.push(...r.intimacoes.novos);
        } catch (e) { r.erros.push(`intimações: ${e.message}`); }
      }
    }
    if (qual === 'movimentos' || qual === 'tudo') {
      r.movimentos = await vigiarMovimentos(escritorio, { consultar: (n, tribunal) => datajudProcesso(n, { tribunal: tribunal && tribunal !== 'inss' ? tribunal : undefined, config: cfg }) });
      r.novos.push(...r.movimentos.novos);
      r.erros.push(...r.movimentos.erros.map((e) => `movimentos: ${e}`));
    }
    if (qual === 'prazos' || qual === 'tudo') {
      r.prazos = vigiarPrazos(escritorio, { data: hoje, config: cfg });
      r.novos.push(...r.prazos.novos);
      // Backup configurado e sem cópia nova há mais de 36 h (o timer não rodou, o disco saiu…).
      const ultimo = lerEstado(escritorio).ultima.backup;
      if (cfg.backup && (!ultimo || Date.now() - Date.parse(ultimo) > 36 * 3_600_000)) {
        r.novos.push(...alertar(escritorio, [{ chave: `backup-atrasado:${hoje}`, tipo: 'backup', nivel: 'medio', caso: null, texto: `Backup do escritório atrasado: ${ultimo ? `o último foi em ${new Date(ultimo).toLocaleString('sv').slice(0, 16)}` : 'nenhum backup registrado ainda'}. Confira o disco de destino e o agendamento (adv backup).` }]));
      }
    }
    if (qual === 'direitos' || qual === 'tudo') {
      r.direitos = vigiarDireitos(escritorio, { data: hoje });
      r.novos.push(...r.direitos.novos);
    }
    if (op.notificar) notificar(r.novos);
    json(op, r, () => [
      ...(r.intimacoes ? [`Intimações: ${r.intimacoes.verificadas} verificada(s).`] : []),
      ...(r.movimentos ? [`Movimentos: ${r.movimentos.processos} processo(s) consultado(s).`] : []),
      ...(r.prazos ? [`Prazos: ${r.prazos.verificados} em aberto verificado(s).`] : []),
      ...(r.direitos ? [`Direitos: ${r.direitos.casos} caso(s) ativo(s) verificado(s).`] : []),
      r.novos.length ? `Alertas novos (${r.novos.length}):` : 'Nenhum alerta novo.',
      ...r.novos.map((a) => `${a.nivel === 'alto' ? '●' : '○'} ${a.texto}`),
      ...r.erros.map((e) => `! ${e}`),
    ].join('\n'));
    if (r.erros.length && !r.novos.length && !r.prazos && !r.direitos) process.exitCode = 2;
  },
};
