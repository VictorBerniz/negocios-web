/* Calculadora de obligación CAE 2027: tres cifras de la Orden TED/1358/2026 (BOE-A-2026-26255, leída el 19-12-2026):
   tasa de ahorro 1,118 %, equivalencia financiera 200.343,94 €/GWh y mínimo del 5 % al FNEE. Sin dependencias; sirve en el navegador y en Node. */
(function (raiz) {
  "use strict";
  var TASA = 0.01118, EQUIV_GWH = 200343.94, MIN_FNEE = 0.05;
  var KWH = { kWh: 1, MWh: 1000, GWh: 1000000 };

  function num(v) {
    if (typeof v === "number") return v;
    if (v === null || v === undefined) return NaN;
    var t = String(v).trim().replace(/\s/g, "");
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "");   // 1.250.000,5
    t = t.replace(",", ".");
    return t === "" || !/^\d*\.?\d+$/.test(t) ? NaN : Number(t);
  }
  function r(x, d) { var f = Math.pow(10, d); return Math.round(x * f) / f; }

  // p: { ventas, unidad: kWh|MWh|GWh, precio: €/kWh opcional }
  function obligacion(p) {
    var err = [], u = KWH[p.unidad], v = num(p.ventas), precio = num(p.precio);
    if (!u) err.push("Elige la unidad de las ventas: kWh, MWh o GWh.");
    if (isNaN(v) || v <= 0) err.push("Indica tus ventas anuales (o consumo) con un número mayor que 0.");
    var hayPrecio = !(p.precio === undefined || p.precio === null || String(p.precio).trim() === "");
    if (hayPrecio && (isNaN(precio) || precio < 0)) err.push("El precio por CAE debe ser un número de 0 o más (€/kWh).");
    if (err.length) return { errores: err };
    var ventasKwh = v * u;
    var obligKwh = r(ventasKwh * TASA, 6);                 // 1 kWh de obligación = 1 CAE
    var equivKwh = EQUIV_GWH / 1000000;                    // 0,20034394 €/kWh
    var valor = obligKwh * equivKwh;
    var out = {
      errores: [], ventasKwh: ventasKwh, obligKwh: obligKwh, obligGwh: obligKwh / 1000000,
      valorEuros: r(valor, 2), minFnee: r(valor * MIN_FNEE, 2),
      maxCae: Math.floor(r(obligKwh * (1 - MIN_FNEE), 6)),
      porCentimo: null, ahorro: null, precio: null
    };
    out.porCentimo = r(out.maxCae * 0.01, 2);
    if (hayPrecio) {
      out.precio = precio;
      out.ahorro = r(out.maxCae * (equivKwh - precio), 2);  // negativo si el CAE cuesta más que la equivalencia
    }
    return out;
  }

  var api = { TASA: TASA, EQUIV_GWH: EQUIV_GWH, MIN_FNEE: MIN_FNEE, num: num, obligacion: obligacion };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.ObligacionCAE = api;
})(typeof window !== "undefined" ? window : this);
