(function (root) {
  'use strict';
  /* parseNumeroES(texto) -> { ok:true, valor } | { ok:false, error }. Nunca devuelve 0 ni NaN por error.
     REGLA (única, igual en todo el repo): 
     1. La coma es siempre el separador decimal ("1,234" = 1,234; "12,5" = 12,5).
     2. Si hay punto y coma a la vez, el ÚLTIMO separador es el decimal y el otro es de millares
        ("1.234,56" y "1,234.56" = 1234,56); los millares deben ir en grupos de 3 ("1.23,4" es error).
     3. Solo puntos: varios puntos = millares en grupos de 3 ("1.234.567"); un punto seguido de exactamente
        3 dígitos (y 1-3 dígitos delante, sin 0 inicial) = millares ("1.234" = 1234, "28.000" = 28000);
        un punto con 1-2 decimales = decimal ("1.5" = 1,5; "1234.56" = 1234,56).
     4. Ambiguo o inválido ("1.2345", "0.123", "1.234.56", "1,2,3", "12abc", "1e5") = error, nunca 0.
     Admite signo, espacios, €, % y "EUR". */
  function parseNumeroES(texto) {
    function mal(m) { return { ok: false, error: m + ": «" + String(texto) + "»." }; }
    if (typeof texto === "number") return isFinite(texto) ? { ok: true, valor: texto } : mal("Número no válido");
    var s = String(texto == null ? "" : texto).replace(/[\s\u00a0€%]|eur(os)?/gi, "");
    if (s === "") return mal("Número vacío");
    var neg = false;
    if (/^[-+]/.test(s)) { neg = s[0] === "-"; s = s.slice(1); }
    if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return mal("Número no válido");
    var c = s.split(",").length - 1, d = s.split(".").length - 1, ent, dec = "", p;
    if (c > 0 && d > 0) {
      var sd = s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : ".", sm = sd === "," ? "." : ",";
      if (s.split(sd).length !== 2) return mal("Número ambiguo (varios separadores decimales)");
      p = s.split(sd); ent = p[0]; dec = p[1];
      if (!/^\d{1,3}(?:[.,]\d{3})+$/.test(ent) || ent.indexOf(sd) >= 0) return mal("Millares mal agrupados");
      ent = ent.split(sm).join("");
    } else if (c > 0) {
      if (c > 1) return mal("Número ambiguo (varias comas)");
      p = s.split(","); ent = p[0]; dec = p[1];
      if (!/^\d+$/.test(ent) || !/^\d+$/.test(dec)) return mal("Número no válido");
    } else if (d > 0) {
      if (d > 1) {
        if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return mal("Millares mal agrupados");
        ent = s.split(".").join("");
      } else {
        p = s.split("."); ent = p[0]; dec = p[1];
        if (!/^\d+$/.test(ent) || !/^\d+$/.test(dec)) return mal("Número no válido");
        if (dec.length === 3) {
          if (ent.length > 3 || ent === "0") return mal("Número ambiguo");
          ent = ent + dec; dec = "";
        } else if (dec.length > 3) return mal("Número ambiguo (demasiados decimales)");
      }
    } else ent = s;
    var v = Number(ent + (dec ? "." + dec : ""));
    if (!isFinite(v) || v > 1e15) return mal("Número demasiado grande");
    return { ok: true, valor: neg ? -v : v };
  }
  // Convierte texto escrito a mano en número con parseNumeroES. Devuelve NaN si no es un número.
  function num(t) {
    var r = parseNumeroES(t);
    return r.ok && r.valor >= 0 ? r.valor : NaN; // aquí no hay importes negativos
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
  var api = { num: num, parseNumeroES: parseNumeroES, calcular: calcular };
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
