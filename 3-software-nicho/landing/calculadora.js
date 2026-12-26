/* Calculadora gratuita de Pagaplazo: cuotas de un aplazamiento e interés de demora legal (Ley 3/2004, art. 7).
   Sin red, sin almacenamiento, sin dependencias. Las fechas se manejan en UTC para evitar saltos de hora. */
(function () {
  "use strict";
  var T = typeof module !== "undefined" && module.exports ? require("./tipos.js") : window.TIPOS; // tabla de tipos por semestre
  var COMPENSACION = 40;   // art. 8 Ley 3/2004
  var DIA = 86400000;

  function redondea(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function utc(a, m, d) { return new Date(Date.UTC(a, m, d)); }
  function ultimoDia(a, m) { return new Date(Date.UTC(a, m + 1, 0)).getUTCDate(); }

  /* Suma n meses a una fecha conservando el día de origen; si el mes no lo tiene, usa su último día. */
  function sumaMeses(f, n) {
    var t = f.getUTCFullYear() * 12 + f.getUTCMonth() + n, a = Math.floor(t / 12), m = t - a * 12;
    return utc(a, m, Math.min(f.getUTCDate(), ultimoDia(a, m)));
  }

  /* principal en euros, n cuotas, mesesPeriodo (1, 2, 3, 6...), tae nominal anual en % (0 permitido), primera: Date UTC.
     Cuota constante (sistema francés). Redondea a céntimos y ajusta la última cuota para que el principal cuadre. */
  function cuotas(principal, n, mesesPeriodo, interesAnual, primera) {
    if (!(principal > 0) || !(n >= 1) || n % 1 !== 0 || !(mesesPeriodo >= 1) || !(interesAnual >= 0) || !primera) return null;
    var r = interesAnual / 100 * mesesPeriodo / 12, cuota;
    cuota = r === 0 ? principal / n : principal * r / (1 - Math.pow(1 + r, -n));
    cuota = redondea(cuota);
    var filas = [], pend = redondea(principal), totalInt = 0, totalPago = 0, i, interes, amort, pago;
    for (i = 1; i <= n; i++) {
      interes = redondea(pend * r);
      if (i === n) { amort = pend; pago = redondea(amort + interes); }
      else { pago = cuota; amort = redondea(pago - interes); if (r === 0) { amort = pago; } }
      pend = redondea(pend - amort);
      totalInt = redondea(totalInt + interes); totalPago = redondea(totalPago + pago);
      filas.push({ n: i, fecha: sumaMeses(primera, (i - 1) * mesesPeriodo), cuota: pago, interes: interes, amortizacion: amort, pendiente: pend });
    }
    return { filas: filas, totalIntereses: totalInt, totalPagado: totalPago, cuota: cuota };
  }

  /* Interés de demora = importe x tipo% x días / 365, desde el día siguiente al vencimiento (mismo criterio que Pagaplazo).
     tipo: número = tipo pactado para todo el retraso; null = tipo legal de cada semestre natural, por tramos. */
  function demora(importe, vencimiento, calculo, tipo, conCompensacion) {
    var legal = tipo === null || tipo === undefined;
    if (!(importe > 0) || !vencimiento || !calculo || !(legal || tipo >= 0)) return null;
    var dias = Math.round((calculo - vencimiento) / DIA);
    if (dias <= 0) return { dias: dias, interes: 0, compensacion: 0, total: redondea(importe), vencida: false, tramos: [], avisos: [] };
    var t = legal ? T.calcula(importe, vencimiento, calculo) : { interes: redondea(importe * tipo / 100 * dias / 365), tramos: [], avisos: [] };
    var interes = t.interes, comp = conCompensacion ? COMPENSACION : 0;
    return { dias: dias, interes: interes, compensacion: comp, total: redondea(importe + interes + comp), vencida: true, tramos: t.tramos, avisos: t.avisos };
  }

  function euros(n) { return n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function fechaES(d) { return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + d.getUTCFullYear(); }
  function iso(d) { return d.toISOString().slice(0, 10); }

  /* CSV con el formato que lee Pagaplazo: una fila por cuota. */
  function csvCuotas(filas, cliente, prefijo) {
    var l = ["cliente;factura;importe;vencimiento"];
    filas.forEach(function (f) {
      var c = /[";\n]/.test(cliente) ? '"' + cliente.replace(/"/g, '""') + '"' : cliente;
      if (/^[=+\-@\t\r]/.test(c)) c = "'" + c;
      l.push([c, prefijo + "-" + f.n, f.cuota.toFixed(2).replace(".", ","), fechaES(f.fecha)].join(";"));
    });
    return "﻿" + l.join("\r\n") + "\r\n";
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
  /* Lee un número escrito a la española con parseNumeroES. NaN si es ambiguo o inválido. */
  function num(s) {
    var r = parseNumeroES(s);
    return r.ok ? r.valor : NaN;
  }

  var api = { num: num, parseNumeroES: parseNumeroES, COMPENSACION: COMPENSACION, cuotas: cuotas, demora: demora, sumaMeses: sumaMeses, euros: euros, fechaES: fechaES, iso: iso, csvCuotas: csvCuotas };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CALC = api;
})();
