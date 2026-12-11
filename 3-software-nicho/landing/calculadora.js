/* Calculadora gratuita de Pagaplazo: cuotas de un aplazamiento e interés de demora legal (Ley 3/2004, art. 7).
   Sin red, sin almacenamiento, sin dependencias. Las fechas se manejan en UTC para evitar saltos de hora. */
(function () {
  "use strict";
  var TIPO_DEMORA = 10.40; // % anual, 2.º semestre 2026 (BOE-A-2026-14327)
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

  /* Interés de demora = importe x tipo% x días / 365, desde el día siguiente al vencimiento (mismo criterio que Pagaplazo). */
  function demora(importe, vencimiento, calculo, tipo, conCompensacion) {
    if (!(importe > 0) || !vencimiento || !calculo || !(tipo >= 0)) return null;
    var dias = Math.round((calculo - vencimiento) / DIA);
    if (dias <= 0) return { dias: dias, interes: 0, compensacion: 0, total: redondea(importe), vencida: false };
    var interes = redondea(importe * tipo / 100 * dias / 365), comp = conCompensacion ? COMPENSACION : 0;
    return { dias: dias, interes: interes, compensacion: comp, total: redondea(importe + interes + comp), vencida: true };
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

  /* Lee un número como lo escribe una persona en España: "1.500" son mil quinientos, "1.500,25" también y "10.40" es diez con cuarenta.
     Devuelve NaN si no es un número. */
  function num(s) {
    s = String(s == null ? "" : s).replace(/\s|€|%/g, "");
    if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    var v = parseFloat(s);
    return isFinite(v) && /^-?[0-9.]+$/.test(s) ? v : NaN;
  }

  var api = { num: num, TIPO_DEMORA: TIPO_DEMORA, COMPENSACION: COMPENSACION, cuotas: cuotas, demora: demora, sumaMeses: sumaMeses, euros: euros, fechaES: fechaES, iso: iso, csvCuotas: csvCuotas };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CALC = api;
})();
