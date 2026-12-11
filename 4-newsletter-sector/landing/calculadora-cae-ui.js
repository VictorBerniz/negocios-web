(function () {
  "use strict";
  var C = window.CalculadoraCAE, $ = function (id) { return document.getElementById(id); };
  var form = $("calc"), res = $("res");
  var NOMBRES = { res060: "RES060", res060fm: "RES060_FM", res093: "RES093", res070: "RES070", res020: "RES020", res010: "RES010" };
  var fmt = function (n, d) { return n.toLocaleString("es-ES", { maximumFractionDigits: d === undefined ? 2 : d, useGrouping: "always" }); };

  ["zona", "zona3"].forEach(function (id) {
    Object.keys(C.G).forEach(function (z) {
      var o = document.createElement("option"); o.value = z; o.textContent = z + ": G = " + C.G[z]; $(id).appendChild(o);
    });
  });

  function filaVentana(i) {
    var d = document.createElement("div"); d.className = "calc-v";
    var n = (ficha() === "res020" ? "Elemento " : "Ventana ") + (i + 1);
    d.innerHTML = '<span class="calc-vn">' + n + '</span>' +
      ["uhi|U antes en W/m2K|1,8", "uhf|U nueva en W/m2K|0,4", "s|Superficie en m2|10"].map(function (x) {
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
    var bdc = f === "res060" || f === "res060fm" || f === "res093", env = f === "res070" || f === "res020";
    $("bloque-bdc").hidden = !bdc; $("bloque-ven").hidden = !env; $("bloque-glob").hidden = f !== "res010";
    $("fila-tipo").hidden = f !== "res060fm"; $("fila-fp").hidden = f === "res060fm"; $("fila-cb").hidden = f !== "res093";
    $("fila-fp2").hidden = f !== "res070";
    if (f !== "res060" && $("ni").value === "0,92") $("ni").value = "";
    if (f === "res060" && $("ni").value === "") $("ni").value = "0,92";
    if (env) {
      $("cab-n").textContent = f === "res020" ? "Elemento" : "Ventana";
      $("mas-ven").firstChild.nodeValue = f === "res020" ? "Añadir otro elemento " : "Añadir otra ventana ";
      reiniciarVentanas();
    }
    res.innerHTML = "";
  }
  form.addEventListener("change", function (e) { if (e.target.name === "ficha") mostrar(); });
  form.addEventListener("reset", function () { setTimeout(function () { reiniciarVentanas(); mostrar(); }, 0); });

  function el(t, txt, c) { var e = document.createElement(t); if (txt) e.textContent = txt; if (c) e.className = c; return e; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = ficha(), r;
    if (f === "res010") {
      r = C.res010({ zona: $("zona3").value, ki: $("ki").value, kf: $("kf").value, s: $("sg").value });
    } else if (f === "res070" || f === "res020") {
      var filas = Array.prototype.map.call($("filas-ven").children, function (d) {
        var o = {}; Array.prototype.forEach.call(d.querySelectorAll("input"), function (i) { o[i.dataset.c] = i.value; }); return o;
      });
      r = f === "res070" ? C.res070({ zona: $("zona").value, fp: $("fp2").value, filas: filas }) : C.res020({ zona: $("zona").value, filas: filas });
    } else {
      var p = { dcal: $("dcal").value, s: $("s").value, dacs: $("dacs").value, ni: $("ni").value, scop: $("scop").value, scopdhw: $("scopdhw").value, fp: $("fp").value, tipo: $("tipo").value, tipoBomba: $("tipobomba").value, cobertura: $("cobertura").value };
      r = f === "res060" ? C.res060(p) : f === "res093" ? C.res093(p) : C.res060fm(p);
    }
    res.innerHTML = "";
    if (r.errores.length) {
      res.appendChild(el("h2", "Falta algo"));
      var ul = el("ul"); r.errores.forEach(function (m) { ul.appendChild(el("li", m)); }); res.appendChild(ul);
    } else {
      res.appendChild(el("p", "Estimación con la ficha " + NOMBRES[f], "calc-etq"));
      var g = el("p", "", "calc-cifra"); g.appendChild(el("strong", fmt(r.cae, 0))); g.appendChild(document.createTextNode(" CAE al año (kWh)")); res.appendChild(g);
      var d = el("ul");
      if (f === "res010") {
        d.appendChild(el("li", "(Ki − Kf) × S × G, con G = " + r.g + ": " + fmt(r.total) + " kWh/año"));
      } else if (f === "res070" || f === "res020") {
        r.detalle.forEach(function (a, i) { d.appendChild(el("li", (f === "res020" ? "Elemento " : "Ventana ") + (i + 1) + ": " + fmt(a) + " kWh/año (con G = " + r.g + ")")); });
        d.appendChild(el("li", f === "res020" ? "Suma: " + fmt(r.total) + " kWh/año" : "Suma por el factor de ponderación " + fmt(r.fp) + ": " + fmt(r.total) + " kWh/año"));
      } else {
        d.appendChild(el("li", "Calefacción: " + fmt(r.calefaccion) + " kWh/año"));
        d.appendChild(el("li", "Agua caliente: " + fmt(r.acs) + " kWh/año"));
        if (f === "res093") d.appendChild(el("li", "Ahorro como si se sustituyera la caldera: " + fmt(r.sinCb) + " kWh/año; coeficiente de cobertura Cb: " + fmt(r.cb, 3)));
        d.appendChild(el("li", f === "res093" ? "Total con Cb y factor de ponderación " + fmt(r.fp) + ": " + fmt(r.total) + " kWh/año" : f === "res060fm" ? "Total por el multiplicador " + fmt(r.fm) + ": " + fmt(r.total) + " kWh/año" : "Total por el factor de ponderación " + fmt(r.fp) + ": " + fmt(r.total) + " kWh/año"));
      }
      res.appendChild(d);
      res.appendChild(el("p", "Redondeado hacia abajo al kWh entero (suposición nuestra). Es una estimación: el ahorro certificado lo valida un verificador acreditado.", "calc-nota"));
      if (r.cae === 0) res.appendChild(el("p", "El resultado no es positivo: con estos datos la actuación no ahorra energía final según la fórmula. Revisa los valores.", "calc-nota"));
    }
    res.focus();
  });
  mostrar();
})();
