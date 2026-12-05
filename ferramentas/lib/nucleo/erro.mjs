// Erro de uso ou de dado do ADV. A biblioteca lança; só o adv.mjs e os comandos imprimem.
export class ErroAdv extends Error {
  /** @param {string} mensagem @param {object} [detalhes] */
  constructor(mensagem, detalhes = {}) {
    super(mensagem);
    this.name = 'ErroAdv';
    this.detalhes = detalhes;
  }
}
