/* Pagaplazo: ÚNICA tabla del tipo legal de interés de demora (Ley 3/2004, art. 7) y cálculo por semestres naturales.
   La usan la calculadora de la portada, la de aplazamientos y la herramienta de pago.
   PARA AÑADIR UN SEMESTRE: una línea al final de TABLA con [año, semestre (1 o 2), tipo, "BOE-A-..."], leída en el BOE.
   Todos los tipos de abajo se leyeron en www.boe.es el 26-dic-2026. */
(function () {
  "use strict";
  var TABLA = [
    [2021, 1, 8.00, "BOE-A-2020-17415"],
    [2021, 2, 8.00, "BOE-A-2021-10869"],
    [2022, 1, 8.00, "BOE-A-2021-21959"],
    [2022, 2, 8.00, "BOE-A-2022-10844"],
    [2023, 1, 10.50, "BOE-A-2022-24416"],
    [2023, 2, 12.00, "BOE-A-2023-15221"],
    [2024, 1, 12.50, "BOE-A-2023-26709"],
    [2024, 2, 12.25, "BOE-A-2024-13089"],
    [2025, 1, 11.15, "BOE-A-2024-27618"],
    [2025, 2, 10.15, "BOE-A-2025-13217"],
    [2026, 1, 10.15, "BOE-A-2025-27201"],
    [2026, 2, 10.40, "BOE-A-2026-14327"]
  ];
  var DIA = 86400000;
  function indice(a, s) { return a * 2 + s - 1; }
  function nombre(a, s) { return (s === 1 ? "primer" : "segundo") + " semestre de " + a; }
  function pct(t) { return t.toFixed(2).replace(".", ","); }

  /* Interés de demora legal desde el día siguiente al vencimiento hasta la fecha de cálculo (incluida), Date en UTC.
     Cada tramo: importe x tipo / 100 x días del tramo / 365. Se redondea solo el total.
     Fuera de la tabla se usa el tipo conocido más cercano y se devuelve un aviso.
     Devuelve {interes, tramos:[{anio, semestre, dias, tipo, interes}], avisos:[texto]}. */
  function calcula(importe, vencimiento, calculo) {
    var tramos = [], avisos = [], suma = 0, d = vencimiento.getTime() + DIA, fin = calculo.getTime();
    var primero = TABLA[0], ultimo = TABLA[TABLA.length - 1], antes = false;
    while (d <= fin) {
      var f = new Date(d), a = f.getUTCFullYear(), s = f.getUTCMonth() < 6 ? 1 : 2;
      var cierre = Math.min(fin, s === 1 ? Date.UTC(a, 5, 30) : Date.UTC(a, 11, 31));
      var dias = Math.round((cierre - d) / DIA) + 1, i = indice(a, s), fila = null;
      for (var k = 0; k < TABLA.length; k++) if (indice(TABLA[k][0], TABLA[k][1]) === i) fila = TABLA[k];
      if (!fila && i > indice(ultimo[0], ultimo[1])) {
        fila = ultimo;
        avisos.push("El tipo del " + nombre(a, s) + " aún no está publicado; se usa el último conocido (" + pct(ultimo[2]) + " %).");
      } else if (!fila) { fila = primero; antes = true; }
      var parte = importe * fila[2] / 100 * dias / 365;
      suma += parte;
      tramos.push({ anio: a, semestre: s, dias: dias, tipo: fila[2], interes: parte });
      d = cierre + DIA;
    }
    if (antes) avisos.unshift("No tenemos tipos anteriores a " + primero[0] + "; para esos días se usa el " + pct(primero[2]) + " %. Compruébalo en el BOE.");
    return { interes: Math.round((suma + Number.EPSILON) * 100) / 100, tramos: tramos, avisos: avisos };
  }

  /* Texto corto para enseñar el desglose: "1.er semestre 2026: 10 días al 10,15 %". */
  function describe(tramos) {
    return tramos.map(function (t) { return (t.semestre === 1 ? "1.er" : "2.º") + " semestre de " + t.anio + ": " + t.dias + (t.dias === 1 ? " día" : " días") + " al " + pct(t.tipo) + " %"; }).join("; ");
  }

  var api = { TABLA: TABLA, ULTIMO: TABLA[TABLA.length - 1][2], calcula: calcula, describe: describe };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.TIPOS = api;
})();
