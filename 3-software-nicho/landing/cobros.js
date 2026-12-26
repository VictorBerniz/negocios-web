/* Pagaplazo: cálculo de impagos en el navegador. Sin dependencias, sin red.
   Ley 3/2004 (morosidad): art. 5 y 7 (interés de demora = tipo BCE + 8 puntos), art. 8 (40 € por factura). */
(function () {
  "use strict";
  var T = typeof module !== "undefined" && module.exports ? require("./tipos.js") : window.TIPOS; // tabla de tipos por semestre
  var TIPO_DEFECTO = T.ULTIMO;
  var COMPENSACION = 40;
  var DIA = 86400000;

  function limpia(s) { return String(s == null ? "" : s).replace(/^\uFEFF/, ""); }

  function detectaSep(linea) {
    var c = { ";": 0, ",": 0, "\t": 0 }, q = false, i, ch;
    for (i = 0; i < linea.length; i++) { ch = linea[i]; if (ch === '"') q = !q; else if (!q && c.hasOwnProperty(ch)) c[ch]++; }
    return c[";"] >= c[","] && c[";"] >= c["\t"] ? (c[";"] ? ";" : ",") : (c["\t"] > c[","] ? "\t" : ",");
  }

  function parseCSV(texto) {
    texto = limpia(texto).replace(/\r\n?/g, "\n").replace(/^\s*sep=.\n/i, "");
    var primera = texto.split("\n")[0] || "";
    var sep = detectaSep(primera), filas = [], fila = [], cel = "", q = false, i, ch;
    for (i = 0; i < texto.length; i++) {
      ch = texto[i];
      if (q) { if (ch === '"') { if (texto[i + 1] === '"') { cel += '"'; i++; } else q = false; } else cel += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { fila.push(cel); cel = ""; }
      else if (ch === "\n") { fila.push(cel); filas.push(fila); fila = []; cel = ""; }
      else cel += ch;
    }
    if (cel !== "" || fila.length) { fila.push(cel); filas.push(fila); }
    return filas.filter(function (f) { return f.some(function (c) { return c.trim() !== ""; }); });
  }

  function norm(s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); }
  var ALIAS = {
    cliente: ["cliente", "deudor", "razonsocial", "nombre", "empresa", "customer"],
    factura: ["factura", "numero", "nfactura", "numfactura", "nfact", "invoice", "num"],
    importe: ["importe", "total", "pendiente", "importependiente", "cantidad", "amount"],
    vencimiento: ["vencimiento", "fechavencimiento", "vence", "fechadevencimiento", "fvencimiento", "due", "duedate"],
    email: ["email", "correo", "mail", "correoelectronico"]
  };
  function mapaColumnas(cabecera) {
    var m = {}, i, k, n;
    for (i = 0; i < cabecera.length; i++) {
      n = norm(cabecera[i]);
      for (k in ALIAS) if (!(k in m) && ALIAS[k].indexOf(n) >= 0) m[k] = i;
    }
    return m;
  }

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
  /* Importe de una celda del CSV: regla de parseNumeroES. NaN si es ambiguo o inválido (la fila se reporta como error). */
  var MAX_IMPORTE = 1e12;
  function parseImporte(s) {
    var r = parseNumeroES(s);
    return r.ok && r.valor <= MAX_IMPORTE ? r.valor : NaN;
  }

  function utc(a, m, d) { var t = new Date(Date.UTC(a, m - 1, d)); return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t : null; }
  function parseFecha(s) {
    s = String(s == null ? "" : s).trim(); var r;
    if ((r = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) return utc(+r[1], +r[2], +r[3]);
    if ((r = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:[ T]\d{1,2}:\d{2}.*)?$/.exec(s))) return utc(+r[3], +r[2], +r[1]);
    /* Año de 2 dígitos (facturas): 00-69 -> 2000-2069 y 70-99 -> 1970-1999. Nunca "99" = 2099: una factura no es del futuro lejano. */
    if ((r = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2})$/.exec(s))) return utc((+r[3] >= 70 ? 1900 : 2000) + +r[3], +r[2], +r[1]);
    return null;
  }
  function hoyUTC(d) { d = d || new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function fechaES(d) { return d.getUTCDate() + "/" + (d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); }
  function euros(n) { return n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".").replace(/^(-?\d+)\.(\d{3},)/, "$1.$2"); }
  function redondea(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function etapaDe(dias) {
    if (dias < -7) return "futura";
    if (dias < 0) return "previo";
    if (dias === 0) return "vence";
    if (dias <= 14) return "amistoso";
    if (dias <= 44) return "firme";
    return "formal";
  }

  /* filas: salida de parseCSV (con cabecera). Devuelve {facturas, errores, total, avisos, ...}.
     tipo: número = tipo pactado, para todo el retraso. Sin número = tipo legal de cada semestre (tipos.js). */
  function analizar(filas, hoy, tipo) {
    hoy = hoy || hoyUTC();
    var pactado = typeof tipo === "number" && isFinite(tipo);
    var res = { facturas: [], errores: [], faltan: [], avisos: [] };
    if (!filas || filas.length < 2) { res.errores.push({ fila: 1, motivo: "El archivo no tiene filas de facturas." }); return res; }
    var m = mapaColumnas(filas[0]);
    ["cliente", "factura", "importe", "vencimiento"].forEach(function (k) { if (!(k in m)) res.faltan.push(k); });
    if (res.faltan.length) return res;
    for (var i = 1; i < filas.length; i++) {
      var f = filas[i], imp = parseImporte(f[m.importe]), ven = parseFecha(f[m.vencimiento]), cli = (f[m.cliente] || "").trim(), num = (f[m.factura] || "").trim();
      if (!cli || !num) { res.errores.push({ fila: i + 1, motivo: "Falta el cliente o el número de factura." }); continue; }
      if (!(imp > 0)) { res.errores.push({ fila: i + 1, motivo: "Importe no válido: " + (f[m.importe] || "vacío") + "." }); continue; }
      if (!ven) { res.errores.push({ fila: i + 1, motivo: "Fecha de vencimiento no válida: " + (f[m.vencimiento] || "vacía") + "." }); continue; }
      var dias = Math.round((hoy - ven) / DIA), vencida = dias > 0;
      var interes = 0, tramos = [];
      if (vencida && pactado) interes = redondea(imp * tipo / 100 * dias / 365);
      else if (vencida) {
        var t = T.calcula(imp, ven, hoy);
        interes = t.interes; tramos = t.tramos;
        t.avisos.forEach(function (a) { if (res.avisos.indexOf(a) < 0) res.avisos.push(a); });
      }
      res.facturas.push({
        cliente: cli, factura: num, importe: imp, vencimiento: ven, email: m.email in m ? (f[m.email] || "").trim() : "",
        dias: dias, vencida: vencida, etapa: etapaDe(dias),
        interes: interes, tramos: tramos,
        compensacion: vencida ? COMPENSACION : 0
      });
    }
    res.facturas.sort(function (a, b) { return b.dias - a.dias; });
    var v = res.facturas.filter(function (f) { return f.vencida; });
    res.total = redondea(res.facturas.reduce(function (s, f) { return s + f.importe; }, 0));
    res.vencido = redondea(v.reduce(function (s, f) { return s + f.importe; }, 0));
    res.intereses = redondea(v.reduce(function (s, f) { return s + f.interes; }, 0));
    res.compensaciones = v.length * COMPENSACION;
    res.nVencidas = v.length;
    return res;
  }

  var api = { TIPO_DEFECTO: TIPO_DEFECTO, COMPENSACION: COMPENSACION, parseCSV: parseCSV, parseImporte: parseImporte, parseNumeroES: parseNumeroES, parseFecha: parseFecha, analizar: analizar, euros: euros, fechaES: fechaES, hoyUTC: hoyUTC, etapaDe: etapaDe, iso: iso, DIA: DIA };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.COBROS = api;
})();
