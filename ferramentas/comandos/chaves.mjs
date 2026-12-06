// adv chaves — onde fica o arquivo das chaves das APIs; --gerar cria o modelo (todas as APIs) no escritório se não existir.
// Só confere a existência: nunca lê nem mostra o conteúdo do arquivo.
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { provedorWhatsApp, VARIAVEIS_DO_PROVEDOR } from '../lib/atendimento/provedor.mjs';
import { canaisDoEscritorio, canalPadrao } from '../lib/atendimento/canais.mjs';
import { lerConfigAtendimento } from '../lib/atendimento/config.mjs';
import { acharChaves, lerVariaveis, VARIAVEIS_DO_SERVICO, modeloDasChaves, situacaoDasChaves, gravarChave, APIS_DO_ARQUIVO, APIS_SEM_CHAVE, APIS_SEM_VARIAVEL } from '../lib/atendimento/chaves.mjs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';

/** Valor pela entrada padrão (nunca pelo argumento: a linha de comando aparece no `ps`). */
const lerEntrada = () => new Promise((ok, falha) => { if (process.stdin.isTTY) return falha(new ErroAdv('Mande o valor pela entrada padrão (ex.: o painel no próprio computador); não digite chave em argumento')); let s = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', (d) => { s += d; if (s.length > 8192) process.stdin.destroy(); }); process.stdin.on('end', () => ok(s.replace(/\r?\n$/, ''))); process.stdin.on('error', falha); });
import { json } from './_comum.mjs';

export default {
  nome: 'chaves',
  uso: 'adv chaves [--gerar] [--modelo] [--apis] [--situacao] [--definir <VARIAVEL> (valor pela entrada padrão)] [--arquivo <caminho>] [--escritorio <pasta>] [--json]',
  faz: 'Mostra onde fica o arquivo das chaves das APIs (todas as que o escritório pode conectar); --gerar cria o modelo, sem valores, no escritório; --modelo só imprime o modelo; --apis lista as APIs disponíveis (o painel mostra).',
  detalhes: 'Procura o --arquivo (ou ~/segredos/adv.env); se não existir, usa <escritório>/chaves/adv.env, que --gerar cria com permissão 600 e só os nomes das variáveis. Nunca lê o conteúdo. O adv backup deixa a pasta chaves/ de fora.',
  executar: async ({ op }) => {
    const config = carregarConfig();
    if (op.situacao || op.definir) {
      const r0 = acharChaves({ arquivo: op.arquivo || '', escritorio: op.escritorio || config.escritorio || '', gerar: Boolean(op.definir) });
      if (op.definir) {
        const g = gravarChave(r0.caminho, String(op.definir), await lerEntrada());
        return json(op, { ...g, arquivo: r0.caminho }, () => `${g.nome} ${g.preenchida ? 'gravada' : 'apagada'} em ${r0.caminho}.${VARIAVEIS_DO_SERVICO.has(g.nome) ? ' O serviço do WhatsApp lê o arquivo ao iniciar: reinicie-o para valer lá.' : ''}`);
      }
      const sit = situacaoDasChaves(r0.existe ? r0.caminho : '');
      // Só o nome do provedor que o serviço vai usar (regra única, provedor.mjs); nunca um valor.
      // Com canais (Lote 2), o provedor do canal padrão de atendimento e a lista dos canais (id, provedor, função; nada secreto).
      const vars = lerVariaveis(VARIAVEIS_DO_PROVEDOR, { arquivo: r0.existe ? r0.caminho : '' });
      let cfgCanais = [];
      try { cfgCanais = lerConfigAtendimento(op.escritorio || config.escritorio || '', { exigir: false }).canais; } catch { /* sem configuração do atendimento */ }
      const canais = canaisDoEscritorio({ canais: cfgCanais }, vars).map(({ id, provedor: p, funcao, nome, numero, implicito }) => ({ id, provedor: p, funcao, nome: nome || '', numero: numero || '', implicito: Boolean(implicito) }));
      const provedor = canalPadrao(canais)?.provedor || provedorWhatsApp(vars);
      return json(op, { arquivo: r0.caminho, existe: r0.existe, provedor_whatsapp: provedor, canais_whatsapp: canais, apis: sit }, () => `WhatsApp: ${provedor === 'evolution' ? 'Evolution API' : 'Meta Cloud API'}\n` + sit.map((a) => `${a.api}: ${a.variaveis.map((v) => `${v.nome} ${v.preenchida ? (v.origem === 'ambiente' ? '✓ (ambiente)' : '✓') : '—'}`).join(', ')}`).join('\n'));
    }
    if (op.apis) {
      const apis = { com_chave: APIS_DO_ARQUIVO, sem_chave: APIS_SEM_CHAVE, sem_variavel: APIS_SEM_VARIAVEL };
      return json(op, apis, () => [
        ...APIS_DO_ARQUIVO.map((a) => `${a.api} [${a.situacao}]: ${a.variaveis.join(', ')} — ${a.onde}`),
        `Sem chave: ${APIS_SEM_CHAVE.join(' · ')}`, ...APIS_SEM_VARIAVEL.map((x) => `Sem variável: ${x}`),
      ].join('\n'));
    }
    if (op.modelo) return void process.stdout.write(modeloDasChaves(op.escritorio || config.escritorio || '<pasta do escritório>'));
    const r = acharChaves({ arquivo: op.arquivo || '', escritorio: op.escritorio || config.escritorio || '', gerar: Boolean(op.gerar) });
    return json(op, r, () => (r.gerado
      ? `Arquivo das chaves gerado (modelo, sem valores, permissão 600): ${r.caminho}\nPreencha na conta claude e aponte o serviço do WhatsApp para ele (EnvironmentFile).`
      : r.existe ? `Arquivo das chaves: ${r.caminho}` : `Arquivo das chaves não existe: ${r.procurado}. Use "adv chaves --gerar" para criar o modelo em ${r.caminho}.`));
  },
};
