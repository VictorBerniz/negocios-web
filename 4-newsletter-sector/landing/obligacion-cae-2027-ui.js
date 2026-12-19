(function () {
  "use strict";
  var O = window.ObligacionCAE, $ = function (id) { return document.getElementById(id); };
  var form = $("calc"), res = $("res");
  var fmt = function (n, d) { return n.toLocaleString("es-ES", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0, useGrouping: "always" }); };
  function el(t, txt, c) { var e = document.createElement(t); if (txt) e.textContent = txt; if (c) e.className = c; return e; }
  form.addEventListener("reset", function () { setTimeout(function () { res.innerHTML = ""; $("ventas").removeAttribute("aria-invalid"); $("precio").removeAttribute("aria-invalid"); }, 0); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var r = O.obligacion({ ventas: $("ventas").value, unidad: $("unidad").value, precio: $("precio").value });
    res.innerHTML = "";
    $("ventas").removeAttribute("aria-invalid"); $("precio").removeAttribute("aria-invalid");
    if (r.errores.length) {
      if (!(O.num($("ventas").value) > 0)) $("ventas").setAttribute("aria-invalid", "true");
      else $("precio").setAttribute("aria-invalid", "true");
      res.appendChild(el("h2", "Falta algo"));
      var ul = el("ul"); r.errores.forEach(function (m) { ul.appendChild(el("li", m)); }); res.appendChild(ul);
    } else {
      res.appendChild(el("p", "Obligación de ahorro de 2027 con la Orden TED/1358/2026", "calc-etq"));
      var g = el("p", "", "calc-cifra"); g.appendChild(el("strong", fmt(r.obligKwh))); g.appendChild(document.createTextNode(" kWh de obligación")); res.appendChild(g);
      var d = el("ul");
      d.appendChild(el("li", "En GWh: " + fmt(r.obligGwh, 6).replace(/0+$/, "").replace(/,$/, "")));
      d.appendChild(el("li", "Valor en euros si todo se pagara al FNEE: " + fmt(r.valorEuros, 2) + " €"));
      d.appendChild(el("li", "Mínimo que se paga al FNEE (5 %): " + fmt(r.minFnee, 2) + " €"));
      d.appendChild(el("li", "Máximo que cubrirían CAE (95 %): " + fmt(r.maxCae) + " CAE"));
      d.appendChild(el("li", "Por cada 0,01 €/kWh que pagues por debajo de la equivalencia: " + fmt(r.porCentimo, 2) + " €"));
      if (r.ahorro !== null) {
        d.appendChild(el("li", (r.ahorro >= 0 ? "Ahorro frente a pagar todo al FNEE, con CAE a " : "Sobrecoste frente a pagar todo al FNEE, con CAE a ") + fmt(r.precio, 4) + " €/kWh: " + fmt(Math.abs(r.ahorro), 2) + " €"));
      }
      res.appendChild(d);
      if (r.ahorro !== null && r.ahorro < 0) res.appendChild(el("p", "A ese precio, un CAE cuesta más que la equivalencia (unos 0,2003 €/kWh): comprarlo no compensa frente a pagar al FNEE. Es una comparación nuestra, no una regla de la orden.", "calc-nota"));
      res.appendChild(el("p", "Cálculo propio con las cifras de la orden; la obligación real la fija el texto oficial. El máximo en CAE se redondea hacia abajo (suposición nuestra).", "calc-nota"));
    }
    res.focus();
  });
})();
