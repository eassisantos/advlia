// Quem está online no painel (pedido do dono, 07/12/2026; padrão do LíderHub: avatares no canto superior direito do
// cabeçalho e, ao abrir, "Online agora" com cada pessoa, o ponto do status e "· você"). Regras em
// docs/painel-web-stack.md, seção "Online agora" (o teste painel-web-presenca compara).
//
// Só na memória do servidor: nada vai para disco nem para o backup. Cada pedido com sessão marca a pessoa como vista; a
// tela pergunta /api/online a cada 30 s (com o status que a pessoa escolheu no menu da conta). Online = vista há menos de
// ONLINE_SEGUNDOS (a aba em segundo plano tem o relógio freado pelo navegador, uma vez por minuto). Quem escolheu "Offline" some da lista dos outros (continua na própria, com o ponto cinza).
// Vai à tela só o nome, o papel e o status: nada de login, aparelho ou endereço.

export const ONLINE_SEGUNDOS = 150;
export const STATUS_PRESENCA = ['disponivel', 'pausa', 'offline'];

export function criarPresenca({ agora = () => Date.now() } = {}) {
  const vistas = new Map();
  return {
    /** Pedido com sessão: a pessoa foi vista agora (o status escolhido continua, salvo se vier outro válido). */
    ver(sessao, status = null) {
      if (!sessao?.login) return;
      const antes = vistas.get(sessao.login);
      vistas.set(sessao.login, { nome: sessao.nome, papel: sessao.papel, visto: agora(),
        status: STATUS_PRESENCA.includes(status) ? status : antes?.status || 'disponivel' });
    },
    /** Saiu do painel (botão Sair): some da lista na hora. */
    sair(login) { vistas.delete(login); },
    /** Para a tela de `quem`: ela primeiro, depois as outras pessoas online (sem as que escolheram Offline), por nome. */
    online(quem) {
      const limite = agora() - ONLINE_SEGUNDOS * 1000;
      const lista = [];
      for (const [login, v] of vistas) {
        if (v.visto < limite) { vistas.delete(login); continue; }
        const voce = login === quem?.login;
        if (!voce && v.status === 'offline') continue;
        lista.push({ nome: v.nome, papel: v.papel, status: v.status, ...(voce ? { voce: true } : {}) });
      }
      return lista.sort((a, b) => Number(Boolean(b.voce)) - Number(Boolean(a.voce)) || a.nome.localeCompare(b.nome, 'pt-BR'));
    },
  };
}
