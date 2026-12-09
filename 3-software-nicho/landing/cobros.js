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

  var ASUNTO = {
    previo: "Recordatorio: la factura {f} vence el {v}",
    vence: "La factura {f} vence hoy",
    amistoso: "Factura {f} pendiente de pago",
    firme: "Segundo aviso: factura {f} vencida el {v}",
    formal: "Reclamación de pago de la factura {f}"
  };
  /* remitente: {nombre, enlace}. Devuelve {asunto, cuerpo}. Texto base, para que lo revise y adapte quien lo envía. */
  function carta(f, remitente, tipo) {
    remitente = remitente || {}; tipo = isFinite(tipo) ? tipo : TIPO_DEFECTO;
    var quien = remitente.nombre || "[tu empresa]", pago = remitente.enlace ? "Puedes pagar aquí: " + remitente.enlace : "Puedes pagar por transferencia a nuestro IBAN habitual o responder a este correo si necesitas otro medio.";
    var imp = euros(f.importe) + " €", v = fechaES(f.vencimiento), e = f.etapa === "futura" ? "previo" : f.etapa;
    var c = "Hola, " + f.cliente + ":\n\n", p = "\n\n" + pago + "\nSi ya lo has pagado, ignora este mensaje y disculpa las molestias.\n\nUn saludo,\n" + quien;
    if (e === "previo") c += "Te recordamos que la factura " + f.factura + ", por importe de " + imp + ", vence el " + v + "." + p;
    else if (e === "vence") c += "La factura " + f.factura + ", por importe de " + imp + ", vence hoy (" + v + ")." + p;
    else if (e === "amistoso") c += "Según nuestros registros, la factura " + f.factura + " (" + imp + ") venció el " + v + " y sigue pendiente. Puede ser un despiste." + p;
    else if (e === "firme") c += "La factura " + f.factura + " (" + imp + ") venció el " + v + ", hace " + f.dias + " días, y no consta el pago. Te pedimos que la abones esta semana o nos indiques cuándo lo harás." + p;
    else c += "La factura " + f.factura + " (" + imp + ") venció el " + v + ", hace " + f.dias + " días, y sigue sin pagarse pese a nuestros avisos.\n\nLa Ley 3/2004 por la que se establecen medidas contra la morosidad en las operaciones comerciales prevé el devengo de intereses de demora (a hoy, " + euros(f.interes) + " €) y una indemnización de 40 € por los costes de cobro. Preferimos resolverlo sin llegar ahí: si abonas el principal en los próximos 7 días, lo hablamos." + p;
    return { asunto: ASUNTO[e].replace("{f}", f.factura).replace("{v}", v), cuerpo: c };
  }

  function esc(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  var HITOS = [[-3, "Recordar vencimiento próximo"], [0, "Vence hoy"], [7, "Primer aviso de impago"], [15, "Segundo aviso"], [30, "Aviso formal"]];
  /* Calendario .ics de all-day con los hitos de cada factura pendiente que aún no han pasado. */
  function ics(facturas, hoy) {
    hoy = hoy || hoyUTC();
    var l = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pagaplazo//ES", "CALSCALE:GREGORIAN"], n = 0;
    facturas.forEach(function (f, i) {
      HITOS.forEach(function (h) {
        var d = new Date(f.vencimiento.getTime() + h[0] * DIA);
        if (d < hoy) return;
        var s = iso(d).replace(/-/g, ""), e = iso(new Date(d.getTime() + DIA)).replace(/-/g, "");
        n++;
        l.push("BEGIN:VEVENT", "UID:pp-" + i + "-" + h[0] + "-" + esc(f.factura).replace(/[^A-Za-z0-9]/g, "") + "@pagaplazo", "DTSTAMP:" + iso(hoy).replace(/-/g, "") + "T000000Z",
          "DTSTART;VALUE=DATE:" + s, "DTEND;VALUE=DATE:" + e, "SUMMARY:" + esc(h[1] + ": " + f.cliente + ", factura " + f.factura + " (" + euros(f.importe) + " €)"), "END:VEVENT");
      });
    });
    l.push("END:VCALENDAR");
    return { texto: l.join("\r\n") + "\r\n", eventos: n };
  }

  function celdaCSV(s) { s = String(s); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function csv(facturas) {
    var l = ["cliente;factura;importe;vencimiento;dias_vencida;etapa;interes_demora;compensacion_40"];
    facturas.forEach(function (f) { l.push([f.cliente, f.factura, f.importe.toFixed(2).replace(".", ","), iso(f.vencimiento), f.vencida ? f.dias : 0, f.etapa, f.interes.toFixed(2).replace(".", ","), f.compensacion].map(celdaCSV).join(";")); });
    return "\uFEFF" + l.join("\r\n") + "\r\n";
  }

  var api = { TIPO_DEFECTO: TIPO_DEFECTO, COMPENSACION: COMPENSACION, parseCSV: parseCSV, parseImporte: parseImporte, parseFecha: parseFecha, analizar: analizar, carta: carta, ics: ics, csv: csv, euros: euros, fechaES: fechaES, hoyUTC: hoyUTC, etapaDe: etapaDe };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.COBROS = api;
})();
