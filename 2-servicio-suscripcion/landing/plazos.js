/* Lógica de la calculadora de plazos. Sin red, sin dependencias. Se prueba con plazos.test.js.
   Fuentes (BOE, leídas el 19-12-2026): LCSP arts. 141.2, 150.2-3, 153.3, 156 y 159, DA 12.ª; Ley 39/2015 art. 30. */
(function (raiz) {
  'use strict';
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Festivos nacionales de fecha fija (SUPOSICION: sin traslados al lunes ni festivos autonómicos o locales; Viernes Santo no se incluye).
  var FIJOS = [[1, 1], [1, 6], [5, 1], [8, 15], [10, 12], [11, 1], [12, 6], [12, 8], [12, 25]];

  // Plazos. dias: número; tipo: 'naturales' | 'habiles'; desde: texto del día de inicio.
  var PLAZOS = {
    ordinario: { nombre: 'Presentar oferta, procedimiento abierto (suministros y servicios)', dias: 15, tipo: 'naturales', desde: 'la publicación del anuncio en el perfil de contratante', base: 'Art. 156.6 LCSP (mínimo; manda el anuncio)' },
    ordinarioObras: { nombre: 'Presentar oferta, procedimiento abierto (obras)', dias: 26, tipo: 'naturales', desde: 'la publicación del anuncio en el perfil de contratante', base: 'Art. 156.6 LCSP (mínimo; manda el anuncio)' },
    simplificado: { nombre: 'Presentar oferta, abierto simplificado (suministros y servicios)', dias: 15, tipo: 'naturales', desde: 'la publicación del anuncio en el perfil de contratante', base: 'Art. 159.3 LCSP (mínimo)' },
    simplificadoObras: { nombre: 'Presentar oferta, abierto simplificado (obras)', dias: 20, tipo: 'naturales', desde: 'la publicación del anuncio en el perfil de contratante', base: 'Art. 159.3 LCSP (mínimo)' },
    abreviado: { nombre: 'Presentar oferta, simplificado abreviado', dias: 10, tipo: 'habiles', desde: 'la publicación del anuncio en el perfil de contratante', base: 'Art. 159.6.a LCSP (mínimo)' },
    abreviadoCorriente: { nombre: 'Presentar oferta, simplificado abreviado, compras corrientes', dias: 5, tipo: 'habiles', desde: 'la publicación del anuncio en el perfil de contratante', base: 'Art. 159.6.a LCSP (mínimo)' },
    armonizado: { nombre: 'Presentar oferta, abierto armonizado', dias: 35, tipo: 'naturales', desde: 'el envío del anuncio a la Oficina de Publicaciones de la UE', base: 'Art. 156.2 LCSP (mínimo; reducible en los casos del 156.3)' },
    subsanacion: { nombre: 'Subsanar un defecto de la documentación', dias: 3, tipo: 'naturales', desde: 'la comunicación del defecto', base: 'Art. 141.2 LCSP: dice «tres días» sin precisar hábiles; por la DA 12.ª se cuenta como naturales (lectura propia, SUPOSICION)' },
    requerimiento: { nombre: 'Aportar la documentación que te requieren tras ser la mejor oferta', dias: 10, tipo: 'habiles', desde: 'la recepción del requerimiento', base: 'Art. 150.2 LCSP' },
    adjudicacion: { nombre: 'El órgano adjudica tras recibir tu documentación', dias: 5, tipo: 'habiles', desde: 'la recepción de la documentación', base: 'Art. 150.3 LCSP' },
    formalizacion: { nombre: 'Formalizar el contrato (cuando no cabe recurso especial: tope; si cabe: no antes de esa fecha)', dias: 15, tipo: 'habiles', desde: 'la notificación de la adjudicación', base: 'Art. 153.3 LCSP' },
    personalizado: { nombre: 'Otro plazo', dias: null, tipo: null, desde: 'la fecha de inicio', base: 'Lo que diga el pliego o el anuncio' }
  };

  function clave(d) { return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }

  // Acepta 'aaaa-mm-dd' o 'dd/mm/aaaa' (también con - o .). Devuelve un Date UTC a las 00:00 o null.
  function leerFecha(t) {
    t = String(t == null ? '' : t).trim();
    var a, d, m, y;
    if ((a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) { y = +a[1]; m = +a[2]; d = +a[3]; }
    else if ((a = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(t))) { d = +a[1]; m = +a[2]; y = +a[3]; }
    else return null;
    var f = new Date(Date.UTC(y, m - 1, d));
    return (f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d) ? f : null;
  }

  // Lee una lista de festivos separados por espacios, comas, puntos y coma o saltos de línea. Devuelve { set, malas[] }.
  function leerFestivos(texto) {
    var set = {}, malas = [];
    String(texto || '').split(/[\s,;]+/).forEach(function (p) {
      if (!p) return;
      var f = leerFecha(p);
      if (f) set[clave(f)] = true; else malas.push(p);
    });
    return { set: set, malas: malas };
  }

  function festivosFijos(anio) {
    var s = {};
    FIJOS.forEach(function (p) { s[clave(new Date(Date.UTC(anio, p[0] - 1, p[1])))] = true; });
    return s;
  }

  function inhabil(d, festivos) {
    var w = d.getUTCDay();
    return w === 0 || w === 6 || !!(festivos && festivos[clave(d)]);
  }

  function masUnDia(d) { return new Date(d.getTime() + 86400000); }

  /* Cuenta n días a partir del día siguiente a `inicio` (art. 30.3 Ley 39/2015 y DA 12.ª LCSP).
     naturales: cuenta todos los días y, si el último es inhábil, pasa al primer hábil siguiente (DA 12.ª).
     habiles: no cuenta sábados, domingos ni festivos (art. 30.2 Ley 39/2015).
     Devuelve { primero, ultimoCalculado, limite, prorrogado, motivo } */
  function sumar(inicio, n, tipo, festivos) {
    var d = inicio, contados = 0, primero = masUnDia(inicio);
    if (tipo === 'habiles') {
      while (contados < n) { d = masUnDia(d); if (!inhabil(d, festivos)) contados++; }
      return { primero: primero, ultimoCalculado: d, limite: d, prorrogado: false, motivo: '' };
    }
    d = new Date(inicio.getTime() + n * 86400000);
    var calc = d, motivo = '';
    if (inhabil(d, festivos)) {
      motivo = DIAS[d.getUTCDay()];
      if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) motivo = 'festivo (' + motivo + ')';
      while (inhabil(d, festivos)) d = masUnDia(d);
    }
    return { primero: primero, ultimoCalculado: calc, limite: d, prorrogado: calc.getTime() !== d.getTime(), motivo: motivo };
  }

  function texto(d) { return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()] + ' de ' + d.getUTCFullYear(); }
  function diasEntre(a, b) { return Math.round((b.getTime() - a.getTime()) / 86400000); }

  var api = { PLAZOS: PLAZOS, FIJOS: FIJOS, leerFecha: leerFecha, leerFestivos: leerFestivos, festivosFijos: festivosFijos, inhabil: inhabil, sumar: sumar, texto: texto, diasEntre: diasEntre, clave: clave };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Plazos = api;
})(typeof window !== 'undefined' ? window : this);
