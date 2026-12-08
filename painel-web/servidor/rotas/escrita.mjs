// Rotas que gravam (POST) do servidor do painel (modularização, 0.145.0). Recebem o contexto do criarServidor e
// rodam o mesmo código de antes; a que não reconhece o caminho devolve NAO_TRATADO e o roteador segue para a leitura.
import os from 'node:os';
import { mkdirSync, createWriteStream, rmSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ID_CAMPANHA } from '../adv.mjs';
import { LIMITE_ENVIO_ANEXO } from '../anexos.mjs';
import { LIMITE_CORPO_ACAO, LIMITE_CORPO_MODELO, LIMITE_MIDIA, TIPOS_DE_ENVIO, LIMITE_DOC_CASO, LIMITE_TIMBRADO, conferenciaDocUpload, LIMITE_DITADO, CHAVE_IDEMPOTENCIA, VALIDADE_IDEMPOTENCIA_MS, pedidoLocal } from './comum.mjs';

export const NAO_TRATADO = Symbol('nao-tratado');

export async function rotasDeEscrita(ctx, req, res, url, sessao, caminho) {
  const { escritorio, https, leitor, executor, acesso, acoes, emFila, feitas, responder, erro, mesmaOrigem, lerCorpo, lerBytes } = ctx;
    // Modelos editáveis (decisão do dono, 03/12/2026): o texto do modelo (até 256 KB) vai pela entrada padrão do
    // `adv peca modelo salvar`. Só a advogada; CSRF e origem como nas ações.
    if (req.method === 'POST' && caminho === '/api/modelo/salvar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada edita os modelos.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req, LIMITE_CORPO_MODELO) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', e.status === 413 ? 'O modelo passa de 256 KB.' : 'Pedido inválido.'); }
      const id = String(corpo.modelo || '');
      if (!/^[a-z]+\/[a-z0-9-]+$/.test(id) || typeof corpo.texto !== 'string') return erro(res, 400, 'campo', 'Modelo ou texto inválido.');
      try {
        const r = await emFila(() => leitor.escrever(['peca', 'modelo', 'salvar', '--modelo', id, '--por', sessao.nome, '--escritorio', escritorio], { entrada: corpo.texto }));
        return responder(res, 200, { ok: true, mensagem: r.mudou ? 'Modelo salvo. As peças novas já saem com este texto; as já geradas não mudam.' : 'Nada mudou.', resultado: { modelo: id, mudou: r.mudou, origem: r.origem || null, desconhecidos: r.desconhecidos || [] } });
      } catch (e) { return erro(res, e.status && e.status < 500 ? e.status : 400, e.code || 'modelo', e.message); }
    }
    if (req.method === 'POST' && caminho === '/api/proposta-padrao/salvar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada escreve as propostas padrão.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      const rot = String(corpo.roteiro || '');
      if (!/^[a-z_]+$/.test(rot) || (typeof corpo.texto !== 'string' && corpo.modelo !== true)) return erro(res, 400, 'campo', 'Roteiro ou texto inválido.');
      try {
        const args = ['whatsapp', 'proposta-padrao', '--roteiro', rot, '--por', sessao.nome, '--escritorio', escritorio];
        const r = await emFila(() => (corpo.modelo === true ? leitor.escrever([...args, '--modelo']) : leitor.escrever([...args, '--texto', '-'], { entrada: corpo.texto })));
        return responder(res, 200, { ok: true, mensagem: r.mudou ? (r.aprovacao_anterior_perdida ? 'Texto salvo. A aprovação anterior deixou de valer: confira e aprove de novo.' : 'Texto salvo como rascunho. Confira e aprove.') : 'Nada mudou.', resultado: { roteiro: rot, mudou: Boolean(r.mudou), sha256: String(r.sha256 || '') } });
      } catch (e) { return erro(res, e.status && e.status < 500 ? e.status : 400, e.code || 'proposta', e.message); }
    }
    if (req.method === 'POST' && caminho === '/api/acao') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      const chave = String(req.headers['idempotency-key'] || '');
      if (!CHAVE_IDEMPOTENCIA.test(chave)) return erro(res, 400, 'idempotencia', chave ? 'Idempotency-Key em formato inválido (8 a 80 letras, números, - ou _).' : 'Falta a Idempotency-Key.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req, LIMITE_CORPO_ACAO) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', e.status === 413 ? 'Pedido grande demais.' : 'Pedido inválido.'); }
      res.acao = acoes.nomes.includes(corpo.acao) ? corpo.acao : '?';
      for (const [k, v] of feitas) if (Date.now() - v.em > VALIDADE_IDEMPOTENCIA_MS) feitas.delete(k);
      const k = `${sessao.login}|${chave}`;
      if (!feitas.has(k)) {
        // `encerrarOutras`: as ações da própria conta derrubam as outras sessões sem receber o token desta.
        const quem = { nome: sessao.nome, papel: sessao.papel, login: sessao.login, local: pedidoLocal(req, { https }), encerrarOutras: () => acesso.encerrarDe(sessao.login, sessao.token), aparelho: sessao.token.slice(0, 8) };
        const pedido = emFila(() => acoes.executar(corpo.acao, corpo, quem))
          .then((r) => ({ status: 200, corpo: { ok: true, ...r } }))
          .catch((e) => ({ status: e.status || 500, corpo: { code: e.code || 'erro', message: e.status && e.status < 500 ? e.message : 'Não consegui gravar. Nada foi alterado pelo painel; confira no adv.', details: {} } }));
        feitas.set(k, { em: Date.now(), pedido });
      }
      const r = await feitas.get(k).pedido;
      return responder(res, r.status, r.corpo);
    }
    // Mídia de um anúncio (Marketing): o corpo é o arquivo. Vai para um temporário do painel e entra pelo
    // `adv marketing midia` (que confere o tipo pelo conteúdo, o tamanho e a versão); o temporário sai em seguida.
    if (req.method === 'POST' && caminho === '/api/marketing/midia') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      const id = url.searchParams.get('campanha') || '';
      const anuncio = url.searchParams.get('anuncio') || '';
      const versao = Number(url.searchParams.get('versao'));
      if (!ID_CAMPANHA.test(id) || !/^ADS\.\d{3}\.(IMG|VID)\.[A-Z]+$/.test(anuncio) || !Number.isInteger(versao)) return erro(res, 400, 'campo', 'Pedido inválido.');
      const tipo = String(req.headers['content-type'] || '').split(';')[0].trim();
      if (!TIPOS_DE_ENVIO.includes(tipo)) return erro(res, 415, 'tipo', 'Use imagem JPG ou PNG, ou vídeo MP4 ou MOV.');
      if (Number(req.headers['content-length'] || 0) > LIMITE_MIDIA) return erro(res, 413, 'tamanho', 'Arquivo grande demais: imagem até 10 MB, vídeo até 20 MB.');
      res.acao = 'marketing_midia';
      const pasta = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pasta, { recursive: true });
      const tmp = join(pasta, `${randomUUID()}.envio`);
      try {
        await new Promise((ok, falha) => {
          let n = 0;
          const f = createWriteStream(tmp, { mode: 0o600 });
          req.on('data', (c) => { n += c.length; if (n > LIMITE_MIDIA) { req.destroy(); f.destroy(); falha(Object.assign(new Error('Arquivo grande demais: imagem até 10 MB, vídeo até 20 MB.'), { status: 413, code: 'tamanho' })); } });
          req.pipe(f);
          f.on('finish', ok);
          f.on('error', falha);
          req.on('error', falha);
        });
        const r = await emFila(() => leitor.escrever(['marketing', 'midia', id, '--versao', String(versao), '--anuncio', anuncio, '--arquivo', tmp, '--por', sessao.nome, '--escritorio', leitor.escritorio]));
        return responder(res, 200, { ok: true, mensagem: 'Mídia gravada no anúncio.', resultado: r });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui gravar a mídia.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Papel timbrado (pedido do dono, 06/12/2026): o corpo é a imagem; vai a um temporário e entra pelo
    // `adv peca timbrado --definir` (que confere o tipo pelo conteúdo e o tamanho). Só a advogada, com CSRF.
    if (req.method === 'POST' && caminho === '/api/timbrado') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada troca o papel timbrado.');
      const tipo = String(req.headers['content-type'] || '').split(';')[0].trim();
      if (!['image/png', 'image/jpeg'].includes(tipo)) return erro(res, 415, 'tipo', 'Use uma imagem PNG ou JPG da página timbrada (PDF: exporte a página como imagem).');
      if (Number(req.headers['content-length'] || 0) > LIMITE_TIMBRADO) return erro(res, 413, 'tamanho', 'Imagem grande demais: até 5 MB.');
      let bytes;
      try { bytes = await lerBytes(req, LIMITE_TIMBRADO); } catch (e) { return erro(res, e.status || 400, e.code || 'corpo', e.status === 413 ? 'Imagem grande demais: até 5 MB.' : 'Pedido inválido.'); }
      res.acao = 'timbrado_definir';
      const pastaEnvio = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pastaEnvio, { recursive: true, mode: 0o700 });
      const tmp = join(pastaEnvio, `${randomUUID()}.envio`);
      try {
        writeFileSync(tmp, bytes, { mode: 0o600 });
        const nome = String(url.searchParams.get('nome') || '').replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 120);
        const r = await emFila(() => leitor.escrever(['peca', 'timbrado', '--definir', tmp, '--nome', nome || 'timbrado', '--por', sessao.nome, '--escritorio', leitor.escritorio]));
        return responder(res, 200, { ok: true, mensagem: r.aviso ? `Papel timbrado gravado. ${r.aviso}` : 'Papel timbrado gravado.', resultado: r });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui gravar o papel timbrado.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Receber documento no caso (00-recebidos/) direto pela interface web (com CSRF e conferência de tipo real).
    if (req.method === 'POST' && caminho === '/api/caso/documento') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      const id = url.searchParams.get('caso') || '';
      const nomeReq = String(url.searchParams.get('nome') || 'documento.pdf').slice(0, 120);
      if (Number(req.headers['content-length'] || 0) > LIMITE_DOC_CASO) return erro(res, 413, 'tamanho', 'Documento grande demais (máximo 15 MB).');
      let bytes;
      try { bytes = await lerBytes(req, LIMITE_DOC_CASO); } catch (e) { return erro(res, e.status || 400, e.code || 'corpo', e.status === 413 ? 'Documento grande demais (máximo 15 MB).' : 'Pedido inválido.'); }
      const prob = conferenciaDocUpload(nomeReq, bytes);
      if (prob) return erro(res, 415, 'tipo', prob);
      res.acao = 'caso_documento';
      const pastaEnvio = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pastaEnvio, { recursive: true, mode: 0o700 });
      const tmp = join(pastaEnvio, `${randomUUID()}${extname(nomeReq).toLowerCase()}`);
      try {
        const pasta = await leitor.pastaDoCaso(id);
        writeFileSync(tmp, bytes, { mode: 0o600 });
        const r = await emFila(() => leitor.escrever(['documentos', 'receber', '--caso', pasta, '--arquivo', tmp, '--nome', nomeReq, '--por', sessao.nome]));
        return responder(res, 200, { ok: true, mensagem: r.duplicado_de ? `Documento enviado (igual a ${r.duplicado_de}).` : `Documento guardado em documentos/${r.arquivo}.`, resultado: { caso: id, ...r } });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui guardar o documento.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Lia: anexo (o corpo é o arquivo; o tipo é conferido pelo conteúdo) e ditado (WAV transcrito neste computador pelo
    // `adv ditar`, whisper.cpp; o áudio vai a um temporário e é apagado logo depois). Só a advogada, com CSRF.
    if (req.method === 'POST' && (caminho === '/api/lia/anexo' || caminho === '/api/lia/ditado')) {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', caminho.endsWith('anexo') ? 'Só a advogada anexa arquivos à Lia (a leitura gasta).' : 'Só a advogada dita para a Lia.');
      const anexo = caminho === '/api/lia/anexo';
      const limite = anexo ? LIMITE_ENVIO_ANEXO : LIMITE_DITADO;
      const grande = anexo ? 'Arquivo grande demais: PDF até 10 MB, imagem até 3 MB, texto até 200 KB.' : 'Ditado longo demais: até 2 minutos.';
      if (!anexo && String(req.headers['content-type'] || '').split(';')[0].trim() !== 'audio/wav') return erro(res, 415, 'tipo', 'O ditado vai em WAV.');
      if (Number(req.headers['content-length'] || 0) > limite) return erro(res, 413, 'tamanho', grande);
      let bytes;
      try { bytes = await lerBytes(req, limite); } catch (e) { return erro(res, e.status || 400, e.code || 'corpo', e.status === 413 ? grande : 'Pedido inválido.'); }
      if (anexo) {
        res.acao = 'lia_anexo';
        try { return responder(res, 200, { ok: true, anexo: executor.anexar({ nome: url.searchParams.get('nome') || 'anexo', bytes }, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) }); }
        catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui guardar o anexo.'); }
      }
      res.acao = 'lia_ditado';
      if (bytes.subarray(0, 4).toString('latin1') !== 'RIFF' || bytes.subarray(8, 12).toString('latin1') !== 'WAVE') return erro(res, 415, 'tipo', 'O ditado vai em WAV.');
      const pasta = join(leitor.escritorio, '.painel-web', 'envios');
      mkdirSync(pasta, { recursive: true, mode: 0o700 });
      const tmp = join(pasta, `${randomUUID()}.wav`);
      try {
        writeFileSync(tmp, bytes, { mode: 0o600 });
        const r = await leitor.escrever(['ditar', '--arquivo', tmp], { timeout: 180_000 });
        return responder(res, 200, { ok: true, texto: String(r.texto || '') });
      } catch (e) {
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui transcrever o ditado.');
      } finally { rmSync(tmp, { force: true }); }
    }
    // Executor da equipe (claude -p): pôr um pedido da fila para rodar e cancelar. Mesmo cuidado das ações (origem e CSRF).
    // Conversa com um especialista (mesmo executor, mesma fila e mesmo cuidado).
    if (req.method === 'POST' && caminho === '/api/especialista/perguntar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      try {
        return responder(res, 200, { ok: true, ...executor.perguntar(corpo, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui mandar a pergunta.'); }
    }
    // Lia, a assistente do painel (mesmo executor, fila e cuidado). Perguntar só a advogada (gasta); avaliar, responder
    // proposta e apagar só na conversa da própria pessoa. Confirmar uma proposta é feito AQUI (auditoria, 07/12/2026): o
    // servidor reserva a proposta (no prazo, uma vez só), monta a ação da resposta guardada da Lia e roda a ação comum da
    // lista fechada (mesmas travas de /api/acao), por quem está logado. Descartar continua em /api/lia/proposta.
    if (req.method === 'POST' && caminho === '/api/lia/proposta/confirmar') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      const quemLia = { nome: sessao.nome, papel: sessao.papel, login: sessao.login };
      let reserva;
      try { reserva = executor.reservarProposta(corpo, quemLia); } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'A Lia não conseguiu fazer isso agora.'); }
      res.acao = reserva.acao.acao;
      const quemAcao = { ...quemLia, local: pedidoLocal(req, { https }), encerrarOutras: () => acesso.encerrarDe(sessao.login, sessao.token), aparelho: sessao.token.slice(0, 8) };
      try {
        const r = await emFila(() => acoes.executar(reserva.acao.acao, reserva.acao, quemAcao));
        return responder(res, 200, { ok: true, mensagem: r.mensagem, conversa: executor.concluirProposta(corpo, quemLia, reserva.chave, true) });
      } catch (e) {
        executor.concluirProposta(corpo, quemLia, reserva.chave, false);
        return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui gravar. Nada foi alterado pelo painel; confira no adv.');
      }
    }
    // Login do Claude CLI (0.150.0): só a advogada e só no próprio computador, como a colagem de chaves. O código vem no
    // corpo, vai para a entrada do `claude` e não é guardado.
    const ROTAS_CLAUDE = { '/api/claude/entrar': () => executor.claude.entrar(), '/api/claude/codigo': (c) => executor.claude.concluir(c.codigo),
      '/api/claude/cancelar': () => { executor.claude.cancelar(); return {}; },
      // Fora do Docker o login é o do próprio computador: sair derrubaria o Claude Code da pessoa.
      '/api/claude/sair': () => { if (process.env.ADV_DOCKER !== '1') throw Object.assign(new Error('Neste computador, saia pelo terminal: claude auth logout.'), { status: 409, code: 'fora_do_docker' }); return executor.claude.sair(); } };
    if (req.method === 'POST' && Object.hasOwn(ROTAS_CLAUDE, caminho)) {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada conecta o Claude.');
      if (!pedidoLocal(req, { https: false })) return erro(res, 403, 'local', 'Só no próprio computador do escritório: abra em http://localhost.');
      if (!executor.ligado) return erro(res, 409, 'executor_desligado', 'O painel foi ligado sem a equipe de IA.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      try {
        return responder(res, 200, { ok: true, ...await ROTAS_CLAUDE[caminho](corpo) });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status ? e.message : 'Não consegui falar com o Claude CLI.'); }
    }
    const ROTAS_LIA = { '/api/lia/perguntar': (c, q) => executor.perguntar({ ...c, lia: true }, q), '/api/lia/avaliar': (c, q) => ({ conversa: executor.avaliarLia(c, q) }),
      '/api/lia/proposta': (c, q) => { if (String(c.situacao || '') !== 'descartada') throw Object.assign(new Error('Para confirmar, use o botão Confirmar da proposta.'), { status: 400, code: 'situacao' }); return { conversa: executor.marcarProposta(c, q) }; },
      '/api/lia/apagar': (c, q) => executor.apagarLia(c, q) };
    if (req.method === 'POST' && Object.hasOwn(ROTAS_LIA, caminho)) {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      try {
        return responder(res, 200, { ok: true, ...ROTAS_LIA[caminho](corpo, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'A Lia não conseguiu fazer isso agora.'); }
    }
    // Equipe do EMA numa campanha (mesmo executor, fila e cuidado; só a advogada).
    if (req.method === 'POST' && caminho === '/api/marketing/equipe') {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      try {
        return responder(res, 200, { ok: true, execucao: await executor.marketing(corpo, { nome: sessao.nome, papel: sessao.papel, login: sessao.login }) });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui chamar a equipe.'); }
    }
    if (req.method === 'POST' && (caminho === '/api/executar' || caminho === '/api/executar/cancelar')) {
      if (!mesmaOrigem(req) || req.headers['x-csrf'] !== sessao.csrf) return erro(res, 403, 'csrf', 'Pedido recusado. Recarregue a página.');
      let corpo;
      try { corpo = JSON.parse(await lerCorpo(req) || '{}'); } catch (e) { return erro(res, e.status || 400, 'corpo', 'Pedido inválido.'); }
      const quemPede = { nome: sessao.nome, papel: sessao.papel, login: sessao.login };
      try {
        const x = caminho === '/api/executar' ? await executor.rodar(corpo, quemPede) : executor.cancelar(String(corpo.id || ''), quemPede);
        return responder(res, 200, { ok: true, execucao: x });
      } catch (e) { return erro(res, e.status || 500, e.code || 'erro', e.status && e.status < 500 ? e.message : 'Não consegui pôr o pedido para rodar.'); }
    }
    return NAO_TRATADO;
}
