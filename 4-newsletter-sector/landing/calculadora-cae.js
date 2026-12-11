/* Calculadora de CAE: fórmulas copiadas de las fichas oficiales del catálogo del MITECO (comprobadas el 10-12-2026).
   RES060 v1.2, RES060_FM v1.0, RES070 v1.1, RES093 v1.1 (anexo III: coeficiente de cobertura Cb), RES020 v1.2 y RES010 v1.2 (anexo I: coeficiente G). Sin dependencias; sirve en el navegador y en Node. */
(function (raiz) {
  "use strict";

  // Anexo II de RES070: miles de horas por K y año, por zona climática de invierno y verano (CTE DB HE, Anejo B).
  var G = { A3: 25, A4: 26, B3: 32, B4: 33, C1: 44, C2: 45, C3: 46, C4: 46, D1: 60, D2: 60, D3: 61, E1: 74 };
  // RES093 v1.1, anexo III (zona D1-D3): coeficiente de cobertura por bivalencia Cb (%) segun el % de potencia de la bomba sobre la potencia total. Debajo del 20 % la tabla dice N/A.
  var CB = {
    aerotermia: [[20, 39.46], [25, 48.28], [30, 56.44], [35, 63.80], [40, 70.22], [45, 75.67], [50, 80.45], [55, 84.57], [60, 88.08], [65, 90.81], [70, 92.99], [75, 94.80], [80, 96.08], [85, 97.07], [90, 97.84], [95, 98.38]],
    geotermia: [[20, 41.92], [25, 51.36], [30, 60.13], [35, 68.10], [40, 75.14], [45, 81.20], [50, 86.38], [55, 90.53], [60, 93.74], [65, 96.03], [70, 97.60], [75, 98.57], [80, 99.22], [85, 99.62], [90, 99.86], [95, 99.97]]
  };
  var FM = { unifamiliar: 2, individual: 2.5, centralizado: 3 };

  function num(v) {
    if (typeof v === "number") return v;
    if (v === null || v === undefined) return NaN;
    var t = String(v).trim().replace(/\s/g, "").replace(",", ".");
    return t === "" ? NaN : Number(t);
  }

  // Calefacción y agua caliente: AE = Fp * [ (Dcal*S) * (1/ni - 1/SCOP) + Dacs * (1/ni - 1/SCOPdhw) ]
  function termino(d, s, scop, ni, etiqueta, err) {
    if (!(d > 0)) return 0;
    if (!(scop > 0)) { err.push("Indica el SCOP de " + etiqueta + " (mayor que 0)."); return 0; }
    return d * (1 / ni - 1 / scop);
  }

  function bombaCalor(p, conMultiplicador) {
    var err = [];
    var dcal = num(p.dcal), s = num(p.s), dacs = num(p.dacs), ni = num(p.ni), scop = num(p.scop), scopdhw = num(p.scopdhw);
    var fp = conMultiplicador ? 1 : num(p.fp);
    if (!(ni > 0)) err.push("Indica el rendimiento de la caldera sustituida (mayor que 0).");
    if (isNaN(dcal)) dcal = 0;
    if (isNaN(dacs)) dacs = 0;
    if (dcal < 0 || dacs < 0) err.push("Las demandas no pueden ser negativas.");
    if (dcal > 0 && !(s > 0)) err.push("Indica la superficie útil habitable en m2.");
    if (isNaN(fp) || fp <= 0) err.push("Indica el factor de ponderación (la ficha indica 1).");
    if (dcal === 0 && dacs === 0) err.push("Indica la demanda de calefacción o la de agua caliente.");
    var fm = 1;
    if (conMultiplicador) {
      fm = FM[p.tipo];
      if (!fm) err.push("Elige el tipo de edificio para el factor multiplicador.");
    }
    if (err.length) return { errores: err };
    var cal = termino(dcal * (s > 0 ? s : 0), 0, scop, ni, "calefacción", err);
    var acs = termino(dacs, 0, scopdhw, ni, "agua caliente", err);
    if (err.length) return { errores: err };
    var total = fp * (cal + acs) * fm;
    return { errores: [], calefaccion: cal, acs: acs, fp: fp, fm: fm, total: total, cae: total > 0 ? Math.floor(total) : 0 };
  }

  // Cb: interpolacion lineal entre los dos valores mas proximos de la tabla (nota 2 del anexo III); tanto por uno con tres decimales (nota 9 de la ficha).
  function cobertura(tipo, pct) {
    var t = CB[tipo], c = num(pct);
    if (!t) return { error: "Elige el tipo de bomba: aerotermia o geotermia/hidrotermia." };
    if (isNaN(c)) return { error: "Indica el porcentaje de potencia de la bomba sobre la potencia total." };
    if (c < 20) return { error: "Por debajo del 20 % de potencia la tabla de la ficha no da valor (N/A): esa configuración no genera ahorro en la ficha." };
    if (c > 95) return { error: "La tabla llega al 95 %. Con sustitución total el coeficiente es 1: usa la ficha RES060." };
    var i = 0;
    while (i < t.length - 2 && c > t[i + 1][0]) i++;
    var a = t[i], b = t[i + 1];
    var v = a[1] + (c - a[0]) * (b[1] - a[1]) / (b[0] - a[0]);
    return { cb: Math.round(v * 10) / 1000, pct: v };
  }

  function hibrida(p) {
    var r = bombaCalor(p, false);
    var c = cobertura(p.tipoBomba, p.cobertura);
    if (r.errores.length || c.error) return { errores: r.errores.concat(c.error ? [c.error] : []) };
    var total = r.total * c.cb;
    r.cb = c.cb; r.sinCb = r.total; r.total = total; r.cae = total > 0 ? Math.floor(total) : 0;
    return r;
  }

  // Envolvente opaca (RES020): AE = suma[ (Ui - Uf) * S * G ], sin Fp.
  function opaca(p) {
    var r = ventanas({ zona: p.zona, fp: 1, filas: p.filas });
    if (r.errores.length) {
      r.errores = r.errores.map(function (m) { return m.replace("Ventana ", "Elemento ").replace("Indica al menos una ventana.", "Indica al menos un elemento de la envolvente.").replace("Indica el factor de ponderación.", ""); }).filter(Boolean);
    }
    return r;
  }

  // Envolvente global (RES010): AE = (Ki - Kf) * S * G, con S la superficie de la envolvente en contacto con el exterior y el terreno.
  function global(p) {
    var err = [], g = G[p.zona], ki = num(p.ki), kf = num(p.kf), s = num(p.s);
    if (!g) err.push("Elige la zona climática.");
    if (isNaN(ki) || isNaN(kf) || isNaN(s) || ki < 0 || kf < 0 || s <= 0) err.push("Completa Ki, Kf y la superficie con números.");
    if (err.length) return { errores: err };
    var total = (ki - kf) * s * g;
    return { errores: [], g: g, total: total, cae: total > 0 ? Math.floor(total) : 0 };
  }

  // Ventanas: AE = Fp * suma[ (Uhi - Uhf) * S * G ]
  function ventanas(p) {
    var err = [];
    var g = G[p.zona];
    var fp = num(p.fp);
    if (!g) err.push("Elige la zona climática.");
    if (isNaN(fp) || fp <= 0) err.push("Indica el factor de ponderación.");
    var filas = (p.filas || []).filter(function (f) { return !(String(f.uhi).trim() === "" && String(f.uhf).trim() === "" && String(f.s).trim() === ""); });
    if (!filas.length) err.push("Indica al menos una ventana.");
    var suma = 0, detalle = [];
    filas.forEach(function (f, i) {
      var uhi = num(f.uhi), uhf = num(f.uhf), s = num(f.s);
      if (isNaN(uhi) || isNaN(uhf) || isNaN(s) || uhi < 0 || uhf < 0 || s <= 0) { err.push("Ventana " + (i + 1) + ": completa transmitancias y superficie con números."); return; }
      var ae = (uhi - uhf) * s * (g || 0);
      suma += ae;
      detalle.push(ae);
    });
    if (err.length) return { errores: err };
    var total = fp * suma;
    return { errores: [], g: g, fp: fp, detalle: detalle, total: total, cae: total > 0 ? Math.floor(total) : 0 };
  }

  var api = { G: G, FM: FM, num: num, res060: function (p) { return bombaCalor(p, false); }, res060fm: function (p) { return bombaCalor(p, true); }, res070: ventanas, cobertura: cobertura, res093: hibrida, res020: opaca, res010: global, CB: CB };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.CalculadoraCAE = api;
})(typeof window !== "undefined" ? window : this);
