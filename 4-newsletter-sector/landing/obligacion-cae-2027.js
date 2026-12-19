/* Calculadora de obligación CAE 2027: tres cifras de la Orden TED/1358/2026 (BOE-A-2026-26255, leída el 19-12-2026):
   tasa de ahorro 1,118 %, equivalencia financiera 200.343,94 €/GWh y mínimo del 5 % al FNEE. Sin dependencias; sirve en el navegador y en Node. */
(function (raiz) {
  "use strict";
  var TASA = 0.01118, EQUIV_GWH = 200343.94, MIN_FNEE = 0.05;
  var KWH = { kWh: 1, MWh: 1000, GWh: 1000000 };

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
  function num(v) {
    if (v === null || v === undefined) return NaN;
    var r = parseNumeroES(v);
    return r.ok && r.valor >= 0 ? r.valor : NaN;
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

  var api = { parseNumeroES: parseNumeroES, TASA: TASA, EQUIV_GWH: EQUIV_GWH, MIN_FNEE: MIN_FNEE, num: num, obligacion: obligacion };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.ObligacionCAE = api;
})(typeof window !== "undefined" ? window : this);
