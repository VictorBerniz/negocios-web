/* Calculadora de CAE: fórmulas copiadas de las fichas oficiales del catálogo del MITECO (comprobadas el 10-12-2026).
   RES060 v1.2, RES060_FM v1.0 y RES070 v1.1 (Anexo II: coeficiente G). Sin dependencias; sirve en el navegador y en Node. */
(function (raiz) {
  "use strict";

  // Anexo II de RES070: miles de horas por K y año, por zona climática de invierno y verano (CTE DB HE, Anejo B).
  var G = { A3: 25, A4: 26, B3: 32, B4: 33, C1: 44, C2: 45, C3: 46, C4: 46, D1: 60, D2: 60, D3: 61, E1: 74 };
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

  var api = { G: G, FM: FM, num: num, res060: function (p) { return bombaCalor(p, false); }, res060fm: function (p) { return bombaCalor(p, true); }, res070: ventanas };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.CalculadoraCAE = api;
})(typeof window !== "undefined" ? window : this);
