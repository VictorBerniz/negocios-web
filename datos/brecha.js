/* Comparador de brecha: todo se calcula en el navegador, no se envía nada. */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('d-brecha').textContent), $ = function (i) { return document.getElementById(i); };
  var n = function (x) { return x.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
  var lee = function (s) { s = s.replace(/[€\s]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,](?=\d{3})/g, ''); return /^\d+(\.\d+)?$/.test(s) ? +s : NaN; };
  function calc() {
    var m = lee($('sm').value), h = lee($('sh').value), v = [$('sm').value, $('sh').value], ok = m > 0 && h > 0;
    $('msg').textContent = v[0] && v[1] && !ok ? 'Escribe dos importes mayores que cero, por ejemplo 24.500.' : ''; $('res').hidden = !ok; if (!ok) return;
    var b = 100 * (h - m) / h, s = D[+$('sec').value], d = b - s[1];
    $('r-v').textContent = n(Math.abs(b)) + ' %';
    $('r-l').textContent = (b >= 0 ? 'Las mujeres cobran de media menos que los hombres. ' : 'Las mujeres cobran de media más que los hombres. ') +
      'En ' + s[0].toLowerCase() + ', la media española es del ' + n(s[1]) + ' %' + (s[1] < 0 ? ' (a favor de las mujeres)' : '') + ': tu empresa está ' + (Math.abs(d) < 0.05 ? 'en la media.' : n(Math.abs(d)) + ' puntos ' + (d > 0 ? 'por encima.' : 'por debajo.')) +
      (s[2] ? ' El INE marca este dato como poco fiable por tener pocas observaciones.' : '');
    $('r-25').hidden = b < 25;
  }
  ['sm', 'sh', 'sec'].forEach(function (i) { $(i).addEventListener('input', calc); });
})();
