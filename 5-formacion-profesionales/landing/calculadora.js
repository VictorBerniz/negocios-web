(function (root) {
  'use strict';
  // Convierte texto escrito a mano en número: acepta "200.000", "200000", "2,5", "1.234,56". Devuelve NaN si no es un número.
  function num(t) {
    var s = String(t == null ? '' : t).replace(/[\s€%]/g, '');
    if (s === '') return NaN;
    if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^\d*\.?\d+$|^\d+\.$/.test(s) ? parseFloat(s) : NaN;
  }
  var r2 = function (x) { return Math.round(x * 100) / 100; };
  // d: precio, honorarios, iva, cede, gastos, agente, imp, objetivo (números). Devuelve resultados o { error }.
  function calcular(d) {
    var k = ['precio', 'honorarios', 'iva', 'cede', 'gastos', 'agente', 'imp', 'objetivo'];
    for (var i = 0; i < k.length; i++) if (typeof d[k[i]] !== 'number' || !isFinite(d[k[i]]) || d[k[i]] < 0) return { error: k[i] };
    var pc = ['honorarios', 'iva', 'cede', 'agente', 'imp'];
    for (var j = 0; j < pc.length; j++) if (d[pc[j]] > 100) return { error: pc[j] };
    var base = r2(d.precio * d.honorarios / 100);
    var iva = r2(base * d.iva / 100);
    var cesion = r2(base * d.cede / 100);
    var agencia = r2(base - cesion - d.gastos);
    var agenteBruto = r2(agencia * d.agente / 100);
    var impuestos = r2(agenteBruto * d.imp / 100);
    var neto = r2(agenteBruto - impuestos);
    var ops = neto > 0 ? Math.ceil(d.objetivo / neto - 1e-9) : null;
    return { base: base, iva: iva, total: r2(base + iva), cesion: cesion, gastos: d.gastos, agencia: agencia, agenteBruto: agenteBruto, impuestos: impuestos, neto: neto, ops: ops, pierde: agencia < 0 };
  }
  var api = { num: num, calcular: calcular };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  var f = document.getElementById('calc'); if (!f) return;
  var ids = ['precio', 'honorarios', 'iva', 'cede', 'gastos', 'agente', 'imp', 'objetivo'];
  var ini = {}; ids.forEach(function (i) { ini[i] = document.getElementById(i).value; });
  var eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
  var aviso = document.getElementById('aviso');
  function set(id, v) { document.getElementById(id).textContent = v; }
  function act() {
    var d = {}, mal = null;
    ids.forEach(function (i) { var el = document.getElementById(i); d[i] = num(el.value); var ok = typeof d[i] === 'number' && isFinite(d[i]); el.setAttribute('aria-invalid', ok ? 'false' : 'true'); });
    var r = calcular(d);
    var res = document.getElementById('res');
    if (r.error) {
      res.setAttribute('data-ok', 'no');
      aviso.textContent = 'Revisa los datos: escribe solo números positivos y porcentajes de 0 a 100.';
      return;
    }
    res.setAttribute('data-ok', 'si');
    set('o-base', eur.format(r.base)); set('o-iva', eur.format(r.iva)); set('o-total', eur.format(r.total));
    set('o-cesion', eur.format(r.cesion)); set('o-gastos', eur.format(r.gastos)); set('o-agencia', eur.format(r.agencia));
    set('o-bruto', eur.format(r.agenteBruto)); set('o-imp', eur.format(r.impuestos)); set('o-neto', eur.format(r.neto));
    set('o-ops', r.ops === null ? 'No se alcanza' : r.ops + (r.ops === 1 ? ' operación' : ' operaciones'));
    aviso.textContent = r.pierde ? 'Los gastos y la cesión superan los honorarios: esta operación daría pérdida a la agencia.' : '';
  }
  f.addEventListener('input', act);
  f.addEventListener('submit', function (e) { e.preventDefault(); });
  document.getElementById('reset').addEventListener('click', function () { ids.forEach(function (i) { document.getElementById(i).value = ini[i]; }); act(); });
  act();
})(typeof window !== 'undefined' ? window : this);
