// Tema claro/oscuro de /tools. Va en el <head>, sin defer: fija el tema antes de pintar.
// Sin elección guardada sigue al sistema; tocar el botón la guarda para todas las páginas.
(function () {
  var CLAVE = 'cw-tools-tema', raiz = document.documentElement;
  var sistema = matchMedia('(prefers-color-scheme: dark)');
  var TXT = {
    es: { dark: 'Pasar a tema claro', light: 'Pasar a tema oscuro' },
    en: { dark: 'Switch to light theme', light: 'Switch to dark theme' },
    fr: { dark: 'Passer au thème clair', light: 'Passer au thème sombre' }
  };
  var boton = null, enMemoria = null;
  function guardado() {
    var v = enMemoria;
    try { v = localStorage.getItem(CLAVE) || v; } catch (e) {}
    return v === 'dark' || v === 'light' ? v : null;
  }
  function rotular() {
    if (!boton) return;
    var txt = (TXT[raiz.lang] || TXT.es)[raiz.dataset.theme];
    boton.title = txt; boton.setAttribute('aria-label', txt);
  }
  function aplicar() {
    raiz.dataset.theme = guardado() || (sistema.matches ? 'dark' : 'light');
    rotular();
  }
  aplicar();
  sistema.addEventListener('change', aplicar);
  addEventListener('storage', aplicar);
  addEventListener('pageshow', aplicar);
  document.addEventListener('DOMContentLoaded', function () {
    var langs = document.querySelector('.langs');
    if (!langs) return;
    boton = document.createElement('button');
    boton.type = 'button'; boton.className = 'tema';
    boton.innerHTML =
      '<svg class="sol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
      '<svg class="luna" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    boton.addEventListener('click', function () {
      enMemoria = raiz.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(CLAVE, enMemoria); } catch (e) {}
      aplicar();
    });
    langs.appendChild(boton);
    rotular();
    new MutationObserver(rotular).observe(raiz, { attributes: true, attributeFilter: ['lang'] });
  });
})();
