/* Conecta la página de la calculadora con calculadora.js. No hay red ni almacenamiento. */
(function () {
  "use strict";
  var K = window.CALC, $ = function (i) { return document.getElementById(i); }, ultimas = null;
  var num = K.num;
  function fecha(v) { var r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return r ? new Date(Date.UTC(+r[1], +r[2] - 1, +r[3])) : null; }
  function hoy() { var d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); }
  function e(n) { return K.euros(n) + " €"; }
  function marca(el, mal) { if (mal) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); }
  function msg(id, t, mal) { var m = $(id); m.textContent = t; m.className = "msg" + (mal ? " mal" : ""); }
  function td(t, c, d) { var x = document.createElement("td"); if (c) x.className = c; if (d) x.setAttribute("data-t", d); x.textContent = t; return x; }

  $("c-fecha").value = K.iso(hoy());
  $("d-hoy").value = K.iso(hoy());
  $("d-ven").value = K.iso(new Date(hoy().getTime() - 60 * 86400000));

  $("f-cuotas").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var imp = num($("c-imp").value), n = parseInt($("c-n").value, 10), per = parseInt($("c-per").value, 10), it = num($("c-int").value || "0"), f = fecha($("c-fecha").value);
    marca($("c-imp"), !(imp > 0)); marca($("c-n"), !(n >= 1 && n <= 120)); marca($("c-int"), !(it >= 0)); marca($("c-fecha"), !f);
    var r = (imp > 0 && n >= 1 && n <= 120 && it >= 0 && f) ? K.cuotas(imp, n, per, it, f) : null;
    if (!r) { $("r-cuotas").hidden = true; msg("m-cuotas", "Revisa los campos marcados: importe mayor que 0, entre 1 y 120 cuotas, interés 0 o más y una fecha válida.", true); return; }
    ultimas = r;
    $("k-cuota").textContent = e(r.cuota); $("k-int").textContent = e(r.totalIntereses); $("k-tot").textContent = e(r.totalPagado);
    var tb = $("t-cuotas"); tb.textContent = "";
    r.filas.forEach(function (x) {
      var tr = document.createElement("tr");
      tr.appendChild(td(String(x.n), "num", "N.º")); tr.appendChild(td(K.fechaES(x.fecha), "", "Fecha")); tr.appendChild(td(e(x.cuota), "num", "Cuota"));
      tr.appendChild(td(e(x.interes), "num", "Intereses")); tr.appendChild(td(e(x.amortizacion), "num", "Capital")); tr.appendChild(td(e(x.pendiente), "num", "Pendiente"));
      tb.appendChild(tr);
    });
    $("r-cuotas").hidden = false; msg("m-cuotas", r.filas.length + " cuotas calculadas.", false);
  });

  $("b-csv").addEventListener("click", function () {
    if (!ultimas) return;
    var txt = K.csvCuotas(ultimas.filas, $("c-cli").value.trim() || "Cliente", "APL");
    var b = new Blob([txt], { type: "text/csv;charset=utf-8" }), u = URL.createObjectURL(b), a = document.createElement("a");
    a.href = u; a.download = "cuotas-aplazamiento.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  });

  $("f-demora").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var imp = num($("d-imp").value), v = fecha($("d-ven").value), h = fecha($("d-hoy").value), vt = $("d-tipo").value.trim(), t = vt === "" ? null : num(vt);
    marca($("d-imp"), !(imp > 0)); marca($("d-ven"), !v); marca($("d-hoy"), !h); marca($("d-tipo"), !(t === null || t >= 0));
    var r = (imp > 0 && v && h && (t === null || t >= 0)) ? K.demora(imp, v, h, t, $("d-comp").checked) : null;
    if (!r) { $("r-demora").hidden = true; msg("m-demora", "Revisa los campos marcados: importe mayor que 0, dos fechas válidas y un tipo de 0 o más.", true); return; }
    $("k-dias").textContent = r.vencida ? String(r.dias) : "0";
    $("k-dint").textContent = e(r.interes);
    $("k-dtot").textContent = e(r.total);
    $("d-aviso").textContent = r.avisos.join(" "); $("d-aviso").hidden = !r.avisos.length;
    $("d-tramos").textContent = r.tramos.length ? "Tramos: " + window.TIPOS.describe(r.tramos) + "." : ""; $("d-tramos").hidden = !r.tramos.length;
    $("r-demora").hidden = false;
    msg("m-demora", r.vencida ? "Interés " + e(r.interes) + (r.compensacion ? " más " + e(r.compensacion) + " de compensación." : ".") : "La factura no está vencida a esa fecha: no hay interés.", false);
  });
})();
