// Telas de senha (entrar, recuperar, trocar): "Mostrar senhas" e aviso de Caps Lock. Sem isto, os formulários funcionam.
(() => {
  const form = document.querySelector('form.entrar-cartao');
  const campos = [...(form?.querySelectorAll('input[type="password"]') || [])];
  const botao = form?.querySelector('button[type="submit"]');
  if (!campos.length || !botao) return;
  const caixa = document.createElement('input');
  caixa.type = 'checkbox';
  const rotulo = document.createElement('label');
  rotulo.className = 'entrar-mostrar';
  rotulo.append(caixa, campos.length > 1 ? 'Mostrar senhas' : 'Mostrar senha');
  caixa.addEventListener('change', () => { for (const c of campos) c.type = caixa.checked ? 'text' : 'password'; });
  const caps = document.createElement('p');
  caps.className = 'entrar-caps';
  caps.setAttribute('role', 'status');
  caps.hidden = true;
  caps.textContent = 'Caps Lock está ligado.';
  const olhar = (e) => { if (e.getModifierState) caps.hidden = !e.getModifierState('CapsLock'); };
  for (const c of campos) { c.addEventListener('keydown', olhar); c.addEventListener('keyup', olhar); }
  botao.before(rotulo, caps);
})();
