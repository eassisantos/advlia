// Tema antes de pintar (sem piscar): o escolhido na aba, senão o do sistema.
(function () {
  var t;
  try { t = localStorage.getItem('adv-tema'); } catch (e) { /* sem armazenamento */ }
  if (t !== 'claro' && t !== 'escuro') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  document.documentElement.dataset.tema = t;
})();
