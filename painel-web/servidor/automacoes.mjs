// Laço das automações (Lote C; referencias/automacoes.md): a cada intervalo, se não há execução automática em curso,
// roda `adv automacoes passo` (que faz o que não é IA e devolve os pedidos) e manda o primeiro para o executor. A
// automação liga e desliga no adv config (só a advogada); com ela desligada, o passo não faz nada. Lê e grava só pelo adv.
export const INTERVALO_PADRAO_MS = 60_000;

export function criarLacoDasAutomacoes({ leitor, executor, intervaloMs = INTERVALO_PADRAO_MS, log = () => {}, agendar = setInterval, cancelar = clearInterval }) {
  let rodando = false;
  let ultimo = null;
  async function passo() {
    if (rodando || !executor?.ligado || executor.automaticaEmCurso()) return null;
    rodando = true;
    try {
      const r = await leitor.escrever(['automacoes', 'passo', '--escritorio', leitor.escritorio]);
      ultimo = { em: new Date().toISOString(), ligado: Boolean(r?.ligado), pausado: r?.pausado || '', feito: (r?.feito || []).length, para_rodar: (r?.para_rodar || []).length };
      for (const f of r?.feito || []) log(`automação: ${f.tipo}${f.caso ? ` ${f.caso}` : ''}${f.para ? ` → ${f.para}` : ''}${f.metodo ? ` ${f.metodo}` : ''}${f.agente ? ` ${f.agente}` : ''}`);
      for (const p of r?.para_rodar || []) {
        try { const x = await executor.rodarAutomatico({ caso: p.caso, pedido: p.pedido }); log(`automação: ${p.caso} pedido ${p.pedido} → ${x.id}`); break; }
        catch (e) { if (e.code === 'automatica') break; log(`automação: ${p.caso} pedido ${p.pedido} não rodou (${e.message})`); }
      }
      return r;
    } catch (e) {
      ultimo = { em: new Date().toISOString(), erro: e.message };
      log(`automação: passo falhou (${e.message})`);
      return null;
    } finally { rodando = false; }
  }
  const t = agendar(passo, intervaloMs);
  t?.unref?.();
  return { passo, parar: () => cancelar(t), ultimo: () => ultimo };
}
