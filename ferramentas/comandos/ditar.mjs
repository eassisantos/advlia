// adv ditar — fala vira texto, transcrito neste computador (o áudio não sai da máquina e é apagado).
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { ditar, verificarDitado, iniciarGravacao, pararGravacao, cancelarGravacao, SEGUNDOS_PADRAO, SEGUNDOS_MICROFONE } from '../lib/escritorio/ditado.mjs';
import { anotar } from '../lib/escritorio/caso.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'ditar',
  uso: 'adv ditar [--verificar | --iniciar | --parar | --cancelar] [--segundos 20] [--arquivo fala.wav] [--caso <pasta> --anotar] [--por "Nome"] [--json]',
  faz: 'Ditado local: grava do microfone e transcreve neste computador (whisper.cpp), em português; com --caso --anotar, vira anotação do caso.',
  detalhes: `Microfone ligado e desligado: --iniciar liga, --parar desliga e transcreve, --cancelar desliga sem transcrever; se ninguém desligar, para sozinho em ${SEGUNDOS_MICROFONE / 60} min. Sem esses: grava --segundos fixos. ` + 'O áudio é apagado logo depois. Modelo: adv config --ditado-modelo <arquivo .bin> (padrão: o ggml-base.bin do whisper.cpp, se houver). Para ditar à sessão do Claude inteira, use o /voice do Claude Code.',
  executar: async ({ op }) => {
    const config = carregarConfig();
    if (op.verificar) {
      const v = verificarDitado(config);
      return json(op, v, () => (v.pronto ? `Ditado pronto (modelo ${v.modelo}).` : `Ditado indisponível: ${v.motivo}`));
    }
    if (op.iniciar) {
      const g = await iniciarGravacao({ config });
      return json(op, g, () => `Microfone ligado (para sozinho em ${g.limite / 60} min). Desligue com: adv ditar --parar`);
    }
    if (op.cancelar) {
      const c = cancelarGravacao();
      return json(op, c, () => (c.cancelado ? 'Microfone desligado; nada transcrito, áudio apagado.' : 'O microfone não estava ligado.'));
    }
    const r = op.parar ? pararGravacao({ config }) : ditar({ segundos: op.segundos ?? SEGUNDOS_PADRAO, arquivo: op.arquivo ? resolve(String(op.arquivo)) : undefined, config });
    if (op.anotar) {
      if (!op.caso) throw new ErroAdv('--anotar precisa de --caso <pasta>');
      anotar(resolve(String(op.caso)), { tipo: 'nota', texto: `${r.texto} (ditado)`, por: op.por ? String(op.por) : undefined });
      r.anotado = true;
    }
    json(op, r, () => `${r.texto}${r.anotado ? '\n(anotado no caso)' : ''}`);
  },
};
