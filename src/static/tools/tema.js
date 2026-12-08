// Tema claro/oscuro de /tools. Va en el <head>, sin defer: fija el tema antes de pintar.
// Sin elección guardada sigue al sistema; tocar el botón la guarda para todas las páginas.
(function () {
  var CLAVE = 'cw-tools-tema', raiz = document.documentElement;
  var sistema = matchMedia('(prefers-color-scheme: dark)');
  var TXT = {
    es: { dark: 'Pasar a tema claro', light: 'Pasar a tema oscuro', firma: 'hecho por' },
    en: { dark: 'Switch to light theme', light: 'Switch to dark theme', firma: 'made by' },
    fr: { dark: 'Passer au thème clair', light: 'Passer au thème sombre', firma: 'fait par' }
  };
  var firma = null;
  var boton = null, enMemoria = null;
  function guardado() {
    var v = enMemoria;
    try { v = localStorage.getItem(CLAVE) || v; } catch (e) {}
    return v === 'dark' || v === 'light' ? v : null;
  }
  function rotular() {
    if (firma) firma.firstChild.textContent = (TXT[raiz.lang] || TXT.es).firma + ' ';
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
    // Marca: el gato ninja de ChatWallet junto al «volver»; en el índice, arriba y hacia la app.
    var gato = document.createElement('img');
    gato.src = 'gato.png'; gato.alt = ''; gato.width = 22; gato.height = 22;
    var back = document.querySelector('header .back'), header = document.querySelector('header');
    if (back) {
      // El cambio de idioma reescribe el texto con textContent: el rótulo va en su propio span
      // para que no se lleve puesto al gato.
      var rot = document.createElement('span');
      if (back.dataset.i18n) { rot.dataset.i18n = back.dataset.i18n; back.removeAttribute('data-i18n'); }
      rot.textContent = back.textContent; back.textContent = '';
      back.append(gato, rot);
    }
    else if (header) {
      var marca = document.createElement('a');
      marca.className = 'marca'; marca.href = '/';
      marca.append(gato, 'chatwallet.org');
      header.insertBefore(marca, header.firstChild);
    }
    var wrap = document.querySelector('.wrap');
    if (wrap) {
      firma = document.createElement('p'); firma.className = 'firma';
      var a = document.createElement('a');
      a.href = 'https://energiasonora.org'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'EnergíaSonora ↗';
      firma.append(document.createTextNode(''), a);
      wrap.appendChild(firma);
    }
    var langs = document.querySelector('.langs');
    if (!langs) { rotular(); return; }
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
