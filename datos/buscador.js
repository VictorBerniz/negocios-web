/* Buscador de entidades locales: carga entidades.json al primer uso y compara con su provincia. */
(function () {
  'use strict';
  var caja = document.getElementById('q'), lista = document.getElementById('ops'), res = document.getElementById('res'), aviso = document.getElementById('aviso');
  if (!caja) return;
  var datos = null, pedido = null, vistos = [], sel = -1;
  var plano = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var num = function (x, d) { return x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }); };
  var eur = function (x) { return x >= 1e6 ? num(x / 1e6, 1) + ' M€' : num(x, 0) + ' €'; };
  var dias = function (x) { return num(x, x < 100 ? 1 : 0) + (x === 1 ? ' día' : ' días'); };
  function cargar() {
    if (!pedido) {
      aviso.textContent = 'Cargando las entidades…';
      pedido = fetch('entidades.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
        datos = j; datos.e.forEach(function (e) { e.k = ' ' + plano(e[1]); }); aviso.textContent = '';
      }).catch(function () { pedido = null; aviso.textContent = 'No se han podido cargar los datos. Comprueba la conexión y vuelve a escribir.'; });
    }
    return pedido;
  }
  function cerrar() { lista.hidden = true; lista.innerHTML = ''; sel = -1; caja.setAttribute('aria-expanded', 'false'); caja.removeAttribute('aria-activedescendant'); }
  function pintar() {
    var t = plano(caja.value); if (!datos || t.length < 2) { cerrar(); aviso.textContent = ''; return; }
    vistos = datos.e.filter(function (e) { return e.k.indexOf(' ' + t) >= 0; }).sort(function (a, b) {
      return (a.k !== ' ' + t) - (b.k !== ' ' + t) || (a[3] > 0) - (b[3] > 0) || (a.k.indexOf(' ' + t) - b.k.indexOf(' ' + t)) || a.k.length - b.k.length;
    }).slice(0, 8);
    lista.innerHTML = ''; sel = -1;
    vistos.forEach(function (e, i) {
      var li = document.createElement('li'), s = document.createElement('small');
      li.id = 'op' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false'); li.textContent = e[1];
      s.textContent = (e[3] ? datos.t[e[3]] + ', ' : '') + datos.p[e[2]][0]; li.appendChild(s);
      li.addEventListener('mousedown', function (ev) { ev.preventDefault(); elegir(e); }); lista.appendChild(li);
    });
    lista.hidden = !vistos.length; caja.setAttribute('aria-expanded', String(!!vistos.length));
    aviso.textContent = vistos.length ? '' : 'No aparece en el fichero de Hacienda. Puede que no enviara sus datos de este periodo.';
  }
  function marcar(i) {
    if (!vistos.length || lista.hidden) return;
    sel = (i + vistos.length) % vistos.length;
    Array.prototype.forEach.call(lista.children, function (li, j) { li.setAttribute('aria-selected', String(j === sel)); if (j === sel) li.scrollIntoView({ block: 'nearest' }); });
    caja.setAttribute('aria-activedescendant', 'op' + sel);
  }
  function poner(id, t) { document.getElementById(id).textContent = t; }
  function elegir(e, inicial) {
    var p = datos.p[e[2]], v = e[4];
    caja.value = e[1]; cerrar(); aviso.textContent = '';
    poner('r-n', e[1]); poner('r-d', (e[3] ? datos.t[e[3]] : 'Ayuntamiento') + ', ' + p[0]);
    poner('r-v', num(v, v < 100 ? 1 : 0));
    var frase;
    if (e[3] === 0) {
      var ay = datos.e.filter(function (x) { return x[3] === 0; }), mas = ay.filter(function (x) { return x[4] < v; }).length;
      frase = v === 0 ? 'Declara cero días: paga en cuanto aprueba la factura, o no tuvo operaciones que computar.' :
        (mas >= ay.length * 0.98 ? 'Es el ' + num(ay.length - ay.filter(function (x) { return x[4] <= v; }).length + 1, 0) + '.º ayuntamiento que más tarda de los ' + num(ay.length, 0) + ' con datos. ' :
          'Tarda más que el ' + num(Math.floor(100 * mas / ay.length), 0) + ' % de los ayuntamientos españoles con datos. ');
      if (v > 0) frase += v > p[1] ? 'Está por encima de la mediana de su provincia, que es de ' + dias(p[1]) + '.' : 'Está en la mediana de su provincia o por debajo (' + dias(p[1]) + ').';
    } else frase = 'La mediana de los ayuntamientos de su provincia es de ' + dias(p[1]) + '.';
    if (v > 30) frase += ' Supera los 30 días de referencia.';
    poner('r-l', frase);
    poner('r-a', e[5] === null ? 'Sin dato' : dias(e[5])); poner('r-p', dias(e[6])); poner('r-q', e[8] ? dias(e[7]) : 'Nada pendiente'); poner('r-i', eur(e[8]));
    var a = document.getElementById('r-pr'); a.href = p[2]; a.textContent = 'Ver todos los de ' + p[0];
    res.hidden = false;
    try { history.replaceState(null, '', '?e=' + e[0]); } catch (x) {}
    if (!inicial) res.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  caja.addEventListener('focus', cargar);
  caja.addEventListener('input', function () { cargar().then(pintar); });
  caja.addEventListener('blur', function () { setTimeout(cerrar, 120); });
  caja.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); marcar(sel + 1); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); marcar(sel - 1); }
    else if (ev.key === 'Enter') { ev.preventDefault(); if (vistos.length && !lista.hidden) elegir(vistos[Math.max(0, sel)]); } else if (ev.key === 'Escape') cerrar();
  });
  document.getElementById('copiar').addEventListener('click', function () {
    var b = this, fin = function (t) { b.textContent = t; setTimeout(function () { b.textContent = 'Copiar enlace'; }, 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { fin('Copiado'); }, function () { fin('No se pudo copiar'); }); else fin('Copia la dirección del navegador');
  });
  var m = /[?&]e=([\w-]+)/.exec(location.search);
  if (m) cargar().then(function () { var e = datos && datos.e.filter(function (x) { return x[0] === m[1]; })[0]; if (e) elegir(e, true); });
})();
