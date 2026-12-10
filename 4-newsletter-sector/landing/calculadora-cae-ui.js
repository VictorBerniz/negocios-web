(function () {
  "use strict";
  var C = window.CalculadoraCAE, $ = function (id) { return document.getElementById(id); };
  var form = $("calc"), res = $("res");
  var NOMBRES = { res060: "RES060", res060fm: "RES060_FM", res070: "RES070" };
  var fmt = function (n, d) { return n.toLocaleString("es-ES", { maximumFractionDigits: d === undefined ? 2 : d, useGrouping: "always" }); };

  Object.keys(C.G).forEach(function (z) {
    var o = document.createElement("option"); o.value = z; o.textContent = z.charAt(0) + z.charAt(1) + ": G = " + C.G[z]; $("zona").appendChild(o);
  });

  function filaVentana(i) {
    var d = document.createElement("div"); d.className = "calc-v";
    var n = "Ventana " + (i + 1);
    d.innerHTML = '<span class="calc-vn">' + n + '</span>' +
      ["uhi|U antes en W/m2K|U antes", "uhf|U nueva en W/m2K|U nueva", "s|Superficie en m2|m2"].map(function (x) {
        var p = x.split("|"); return '<label><span class="sr">' + n + ": " + p[1] + '</span><input data-c="' + p[0] + '" inputmode="decimal" autocomplete="off" placeholder="' + p[2] + '"></label>';
      }).join("");
    $("filas-ven").appendChild(d);
  }
  function reiniciarVentanas() { $("filas-ven").innerHTML = ""; filaVentana(0); filaVentana(1); }
  reiniciarVentanas();
  $("mas-ven").addEventListener("click", function () { filaVentana($("filas-ven").children.length); });

  function ficha() { return form.querySelector('input[name="ficha"]:checked').value; }
  function mostrar() {
    var f = ficha();
    $("bloque-bdc").hidden = f === "res070"; $("bloque-ven").hidden = f !== "res070";
    $("fila-tipo").hidden = f !== "res060fm"; $("fila-fp").hidden = f === "res060fm";
    if (f === "res060fm" && $("ni").value === "0,92") $("ni").value = "";
    if (f === "res060" && $("ni").value === "") $("ni").value = "0,92";
    res.innerHTML = "";
  }
  form.addEventListener("change", function (e) { if (e.target.name === "ficha") mostrar(); });
  form.addEventListener("reset", function () { setTimeout(function () { reiniciarVentanas(); mostrar(); }, 0); });

  function el(t, txt, c) { var e = document.createElement(t); if (txt) e.textContent = txt; if (c) e.className = c; return e; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = ficha(), r;
    if (f === "res070") {
      var filas = Array.prototype.map.call($("filas-ven").children, function (d) {
        var o = {}; Array.prototype.forEach.call(d.querySelectorAll("input"), function (i) { o[i.dataset.c] = i.value; }); return o;
      });
      r = C.res070({ zona: $("zona").value, fp: $("fp2").value, filas: filas });
    } else {
      var p = { dcal: $("dcal").value, s: $("s").value, dacs: $("dacs").value, ni: $("ni").value, scop: $("scop").value, scopdhw: $("scopdhw").value, fp: $("fp").value, tipo: $("tipo").value };
      r = f === "res060" ? C.res060(p) : C.res060fm(p);
    }
    res.innerHTML = "";
    if (r.errores.length) {
      res.appendChild(el("h2", "Falta algo"));
      var ul = el("ul"); r.errores.forEach(function (m) { ul.appendChild(el("li", m)); }); res.appendChild(ul);
    } else {
      res.appendChild(el("p", "Estimación con la ficha " + NOMBRES[f], "calc-etq"));
      var g = el("p", "", "calc-cifra"); g.appendChild(el("strong", fmt(r.cae, 0))); g.appendChild(document.createTextNode(" CAE al año (kWh)")); res.appendChild(g);
      var d = el("ul");
      if (f === "res070") {
        r.detalle.forEach(function (a, i) { d.appendChild(el("li", "Ventana " + (i + 1) + ": " + fmt(a) + " kWh/año (con G = " + r.g + ")")); });
        d.appendChild(el("li", "Suma por el factor de ponderación " + fmt(r.fp) + ": " + fmt(r.total) + " kWh/año"));
      } else {
        d.appendChild(el("li", "Calefacción: " + fmt(r.calefaccion) + " kWh/año"));
        d.appendChild(el("li", "Agua caliente: " + fmt(r.acs) + " kWh/año"));
        d.appendChild(el("li", f === "res060fm" ? "Total por el multiplicador " + fmt(r.fm) + ": " + fmt(r.total) + " kWh/año" : "Total por el factor de ponderación " + fmt(r.fp) + ": " + fmt(r.total) + " kWh/año"));
      }
      res.appendChild(d);
      res.appendChild(el("p", "Redondeado hacia abajo al kWh entero (suposición nuestra). Es una estimación: el ahorro certificado lo valida un verificador acreditado.", "calc-nota"));
      if (r.cae === 0) res.appendChild(el("p", "El resultado no es positivo: con estos datos la actuación no ahorra energía final según la fórmula. Revisa los valores.", "calc-nota"));
    }
    res.focus();
  });
  mostrar();
})();
