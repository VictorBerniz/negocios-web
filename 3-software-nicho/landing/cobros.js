/* Pagaplazo: cálculo de impagos en el navegador. Sin dependencias, sin red.
   Ley 3/2004 (morosidad): art. 5 y 7 (interés de demora = tipo BCE + 8 puntos), art. 8 (40 € por factura). */
(function () {
  "use strict";
  var TIPO_DEFECTO = 10.40; // % anual de demora, 2.º semestre 2026 (BOE-A-2026-14327). Editable en la herramienta.
  var COMPENSACION = 40;
  var DIA = 86400000;

  function limpia(s) { return String(s == null ? "" : s).replace(/^\uFEFF/, ""); }

  function detectaSep(linea) {
    var c = { ";": 0, ",": 0, "\t": 0 }, q = false, i, ch;
    for (i = 0; i < linea.length; i++) { ch = linea[i]; if (ch === '"') q = !q; else if (!q && c.hasOwnProperty(ch)) c[ch]++; }
    return c[";"] >= c[","] && c[";"] >= c["\t"] ? (c[";"] ? ";" : ",") : (c["\t"] > c[","] ? "\t" : ",");
  }

  function parseCSV(texto) {
    texto = limpia(texto).replace(/\r\n?/g, "\n");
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

  function parseImporte(s) {
    s = String(s == null ? "" : s).replace(/[€\s\u00a0]|eur/gi, "");
    if (!/^-?[0-9.,]+$/.test(s) || !/[0-9]/.test(s)) return NaN;
    var neg = s[0] === "-"; if (neg) s = s.slice(1);
    var pc = s.lastIndexOf("."), cm = s.lastIndexOf(","), dec = Math.max(pc, cm);
    if (dec >= 0) {
      var parte = s.slice(dec + 1), cuenta = (s.match(/[.,]/g) || []).length;
      var esMiles = parte.length === 3 && (cuenta > 1 || (pc >= 0 && cm < 0 ? false : false) || false);
      // un solo separador con 3 cifras detrás ("1.234") se toma como miles; con 1-2 cifras, como decimales
      if (parte.length === 3 && cuenta === 1) esMiles = true;
      if (cuenta > 1 && pc >= 0 && cm >= 0 && dec !== Math.max(pc, cm)) esMiles = false;
      if (esMiles && cuenta >= 1 && !(pc >= 0 && cm >= 0)) s = s.replace(/[.,]/g, "");
      else if (pc >= 0 && cm >= 0) { var mil = dec === pc ? "," : "."; s = s.split(mil).join("").replace(dec === pc ? "." : ",", "."); }
      else if (cuenta > 1) s = s.replace(/[.,]/g, "");
      else s = s.replace(",", ".");
    }
    var v = parseFloat(s);
    return isFinite(v) ? (neg ? -v : v) : NaN;
  }

  function utc(a, m, d) { var t = new Date(Date.UTC(a, m - 1, d)); return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t : null; }
  function parseFecha(s) {
    s = String(s == null ? "" : s).trim(); var r;
    if ((r = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) return utc(+r[1], +r[2], +r[3]);
    if ((r = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s))) return utc(+r[3], +r[2], +r[1]);
    if ((r = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2})$/.exec(s))) return utc(2000 + +r[3], +r[2], +r[1]);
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

  /* filas: salida de parseCSV (con cabecera). Devuelve {facturas, errores, total, ...}. */
  function analizar(filas, hoy, tipo) {
    hoy = hoy || hoyUTC(); tipo = isFinite(tipo) ? tipo : TIPO_DEFECTO;
    var res = { facturas: [], errores: [], faltan: [] };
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
      res.facturas.push({
        cliente: cli, factura: num, importe: imp, vencimiento: ven, email: m.email in m ? (f[m.email] || "").trim() : "",
        dias: dias, vencida: vencida, etapa: etapaDe(dias),
        interes: vencida ? redondea(imp * tipo / 100 * dias / 365) : 0,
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

  var api = { TIPO_DEFECTO: TIPO_DEFECTO, COMPENSACION: COMPENSACION, parseCSV: parseCSV, parseImporte: parseImporte, parseFecha: parseFecha, analizar: analizar, euros: euros, fechaES: fechaES, hoyUTC: hoyUTC, etapaDe: etapaDe, iso: iso, DIA: DIA };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.COBROS = api;
})();
