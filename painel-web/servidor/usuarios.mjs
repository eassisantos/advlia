// Pessoas do painel, pelo próprio painel (pedido do dono, 02/12/2026): só a advogada cadastra, muda o papel, redefine a
// senha e remove. A senha provisória nasce no navegador de quem cadastra e só passa por aqui para virar hash (scrypt);
// nunca volta na resposta nem vai para o log. Quem entra com ela cria a própria antes de usar o painel. Ninguém remove
// nem rebaixa a si mesmo, e o escritório nunca fica sem advogada. Não é comando do adv: os usuários são do painel
// (o mesmo arquivo do `servidor.mjs usuario`).
import { gravarUsuario, alterarUsuario, removerUsuario, lerUsuarios, PAPEIS, LOGIN, iniciarDuasEtapas, ativarDuasEtapas, desligarDuasEtapas } from './acesso.mjs';

const recusa = (status, code, message) => Object.assign(new Error(message), { status, code });

export function criarAcoesDeUsuarios(escritorio, acesso) {
  const lista = () => lerUsuarios(escritorio);
  const achar = (login) => {
    const u = lista().find((x) => x.login === String(login || ''));
    if (!u) throw recusa(404, 'usuario', 'Pessoa não encontrada.');
    return u;
  };
  const advogadas = () => lista().filter((u) => u.papel === 'advogada' && !u.desativado_em).length;
  const senhaOk = (senha) => { if (String(senha || '').length < 10 || String(senha).length > 200) throw recusa(400, 'senha', 'A senha provisória precisa de 10 a 200 caracteres.'); return String(senha); };
  const nomeOk = (nome) => { const t = String(nome || '').replace(/\s+/g, ' ').trim(); if (!t || t.length > 80) throw recusa(400, 'nome', 'Nome de 1 a 80 caracteres.'); return t; };
  const papelOk = (papel) => { if (!PAPEIS.includes(papel)) throw recusa(400, 'papel', `Papel: ${PAPEIS.join(' ou ')}.`); return papel; };
  const tratar = (e) => { throw e.status ? e : recusa(400, 'usuario', e.message); };

  return {
    usuario_novo: {
      papel: 'advogada',
      async executar(c, s) {
        const login = String(c.login || '').trim().toLowerCase();
        if (!LOGIN.test(login)) throw recusa(400, 'login', 'Login: letras minúsculas, números, ponto, hífen ou sublinhado (2 a 32), começando por letra.');
        if (lista().some((u) => u.login === login)) throw recusa(409, 'login', `Já existe alguém com o login ${login}.`);
        await gravarUsuario(escritorio, { login, nome: nomeOk(c.nome), papel: papelOk(c.papel), senha: senhaOk(c.senha), trocar: true, por: s.nome }).catch(tratar);
        return { mensagem: `Cadastro de ${nomeOk(c.nome)} feito. No primeiro acesso, a pessoa cria a própria senha.`, resultado: { login, papel: c.papel } };
      },
    },
    usuario_papel: {
      papel: 'advogada',
      async executar(c, s) {
        const u = achar(c.login);
        const papel = papelOk(c.papel);
        if (u.login === s.login) throw recusa(400, 'proprio', 'Você não muda o próprio papel. Peça a outra advogada.');
        if (u.papel === 'advogada' && papel !== 'advogada' && advogadas() <= 1) throw recusa(400, 'ultima', 'O escritório precisa de pelo menos uma advogada.');
        alterarUsuario(escritorio, u.login, { papel, ...(c.nome != null ? { nome: nomeOk(c.nome) } : {}) });
        acesso.encerrarDe(u.login);
        return { mensagem: `${u.nome} agora é ${papel === 'advogada' ? 'advogada' : 'da equipe'}. Ela entra de novo para valer.`, resultado: { login: u.login, papel } };
      },
    },
    usuario_senha: {
      papel: 'advogada',
      async executar(c, s) {
        const u = achar(c.login);
        if (u.login === s.login) throw recusa(400, 'proprio', 'Para a sua senha, use Minha conta › Trocar senha.');
        await gravarUsuario(escritorio, { login: u.login, nome: u.nome, papel: u.papel, senha: senhaOk(c.senha), trocar: true }).catch(tratar);
        acesso.encerrarDe(u.login);
        return { mensagem: `Senha de ${u.nome} redefinida. As sessões abertas dela caíram; no próximo acesso ela cria a própria senha.`, resultado: { login: u.login } };
      },
    },
    /**
     * Desativar ou reativar (item 333, 0.143.0; LíderHub: filtro "Ativos" em Membros). Desativada, a pessoa não entra e
     * as sessões caem na hora; o cadastro e o nome nos registros ficam. Ninguém desativa a si mesma nem a última advogada.
     */
    usuario_desativar: {
      papel: 'advogada',
      async executar(c, s) {
        const u = achar(c.login);
        const desativar = c.desativar !== false;
        if (u.login === s.login) throw recusa(400, 'proprio', 'Você não desativa a si mesma.');
        if (desativar && u.papel === 'advogada' && !u.desativado_em && advogadas() <= 1) throw recusa(400, 'ultima', 'O escritório precisa de pelo menos uma advogada ativa.');
        alterarUsuario(escritorio, u.login, { desativado: desativar });
        if (desativar) acesso.encerrarDe(u.login);
        return { mensagem: desativar ? `${u.nome} não entra mais no painel até ser reativada. O cadastro e o que ela fez continuam.` : `${u.nome} pode entrar de novo, com a mesma senha.`, resultado: { login: u.login, desativada: desativar } };
      },
    },
    usuario_remover: {
      papel: 'advogada',
      async executar(c, s) {
        const u = achar(c.login);
        if (u.login === s.login) throw recusa(400, 'proprio', 'Você não remove a si mesma.');
        if (u.papel === 'advogada' && advogadas() <= 1) throw recusa(400, 'ultima', 'O escritório precisa de pelo menos uma advogada.');
        removerUsuario(escritorio, u.login);
        acesso.encerrarDe(u.login);
        return { mensagem: `${u.nome} não entra mais no painel. O que ela fez continua no registro.`, resultado: { login: u.login } };
      },
    },
    /**
     * Segurança da própria conta (backlog 93; decisão do dono, 03/12/2026: verificação em duas etapas opcional para
     * todos). O segredo nunca volta depois da ativação; os códigos de recuperação voltam uma vez só, na ativação.
     */
    conta_duas_etapas_iniciar: {
      async executar(c, s) {
        try { return { mensagem: 'Digite a chave no aplicativo autenticador e confirme com o código que ele mostrar.', resultado: iniciarDuasEtapas(escritorio, s.login) }; }
        catch (e) { throw recusa(409, e.code || 'duas_etapas', e.message); }
      },
    },
    conta_duas_etapas_ativar: {
      async executar(c, s) {
        let r;
        try { r = ativarDuasEtapas(escritorio, s.login, String(c.codigo || '')); } catch (e) { throw recusa(400, e.code || 'codigo', e.message); }
        // As outras sessões entraram sem o código: caem. Esta continua.
        s.encerrarOutras?.();
        return { mensagem: 'Verificação em duas etapas ligada. Guarde os códigos de recuperação: eles não aparecem de novo.', resultado: { codigos: r.codigos } };
      },
    },
    conta_duas_etapas_desligar: {
      async executar(c, s) {
        try { desligarDuasEtapas(escritorio, s.login, { codigo: String(c.codigo || '') }); } catch (e) { throw recusa(400, e.code || 'codigo', e.message); }
        return { mensagem: 'Verificação em duas etapas desligada. O login volta a pedir só a senha.', resultado: { login: s.login } };
      },
    },
    /** Códigos para o "Esqueci minha senha" (0.148.0): pede a senha atual; os códigos voltam uma vez só. */
    conta_codigos_senha: {
      async executar(c, s) {
        let r;
        try { r = await acesso.codigosDeSenha(s.login, String(c.senha || '')); } catch (e) { throw recusa(e.code === 'bloqueado' ? 429 : 400, e.code || 'senha_atual', e.message); }
        return { mensagem: 'Códigos de recuperação da senha gerados. Os anteriores deixaram de valer.', resultado: { codigos: r.codigos } };
      },
    },
    /** Item 328: desconectar um aparelho (outra sessão da própria pessoa). Esta sessão sai pelo [Sair] do menu da conta. */
    conta_desconectar: {
      async executar(c, s) {
        const id = String(c.id || '');
        if (!/^[0-9a-f]{8}$/.test(id)) throw recusa(400, 'id', 'Aparelho inválido.');
        if (s.aparelho === id) throw recusa(400, 'proprio', 'Este aparelho sai pelo menu da conta › Sair.');
        if (!acesso.encerrarPorId(s.login, id)) throw recusa(404, 'aparelho', 'Esse aparelho já não estava conectado.');
        return { mensagem: 'Aparelho desconectado.', resultado: { id } };
      },
    },
    /** Sair dos outros aparelhos: encerra as sessões da pessoa, menos esta. */
    conta_sair_outros: {
      async executar(c, s) {
        const n = s.encerrarOutras ? s.encerrarOutras() : 0;
        return { mensagem: n ? `${n} sessão(ões) encerrada(s). Só este aparelho continua conectado.` : 'Nenhum outro aparelho estava conectado.', resultado: { encerradas: n } };
      },
    },
    /** A pessoa perdeu o celular e os códigos: a advogada desliga a verificação dela (e derruba as sessões abertas). */
    usuario_duas_etapas_desligar: {
      papel: 'advogada',
      async executar(c, s) {
        const u = achar(c.login);
        if (u.login === s.login) throw recusa(400, 'proprio', 'Para a sua conta, desligue em Minha conta, com um código.');
        const r = desligarDuasEtapas(escritorio, u.login, { semCodigo: true });
        acesso.encerrarDe(u.login);
        return { mensagem: r.desligada ? `Verificação em duas etapas de ${u.nome} desligada. No próximo login, ela entra só com a senha e pode ligar de novo.` : `${u.nome} não tinha a verificação ligada.`, resultado: { login: u.login } };
      },
    },
  };
}
