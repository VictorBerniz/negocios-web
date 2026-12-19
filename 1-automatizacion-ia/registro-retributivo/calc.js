// Calculadora de registro retributivo (RDL 39/2026, art. 5.2, 6, 11 del RD 902/2020 modificado).
// Funciona en navegador y en Node. Sin dependencias. Todo el cálculo es local.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RegistroRetributivo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HORAS_COMPLETA_POR_DEFECTO = 1800; // SUPUESTO: jornada completa anual si el archivo no trae horas. Editable.

  function media(xs) {
    if (!xs.length) return null;
    var s = 0; for (var i = 0; i < xs.length; i++) s += xs[i];
    return s / xs.length;
  }
  function mediana(xs) {
    if (!xs.length) return null;
    var a = xs.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function percentil(xs, p) { // interpolación lineal (método 7)
    if (!xs.length) return null;
    var a = xs.slice().sort(function (x, y) { return x - y; });
    var h = (a.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
    return a[lo] + (a[hi] - a[lo]) * (h - lo);
  }
  function redondea(x, d) {
    if (x === null || x === undefined || !isFinite(x)) return null;
    var f = Math.pow(10, d === undefined ? 2 : d);
    return Math.round((x + Number.EPSILON) * f) / f;
  }

  // Brecha de género (art. 2 bis): (media hombres - media mujeres) / media hombres * 100
  function brecha(h, m) {
    if (h === null || m === null || h === 0) return null;
    return (h - m) / h * 100;
  }
  // Diferencia para el umbral del art. 28.3 ET: cuánto supera un sexo al otro, sobre el menor. SUPUESTO conservador.
  function diferenciaUmbral(h, m) {
    if (h === null || m === null) return null;
    var alto = Math.max(h, m), bajo = Math.min(h, m);
    if (bajo <= 0) return alto > 0 ? Infinity : 0;
    return Math.round((alto / bajo - 1) * 1e14) / 1e12; // redondeo para evitar 4,999999 por coma flotante
  }
  // Umbral según plantilla (art. 28.3 ET): <50 sin obligación; 50-99 un 25 %; 100 o más un 5 %.
  function umbralPorPlantilla(n) {
    if (n >= 100) return 5;
    if (n >= 50) return 25;
    return null;
  }

  function normalizaSexo(v) {
    var s = String(v === undefined || v === null ? '' : v).trim().toLowerCase();
    if (['m', 'mujer', 'f', 'female', 'femenino'].indexOf(s) >= 0) return 'M';
    if (['h', 'hombre', 'varon', 'varón', 'male', 'masculino'].indexOf(s) >= 0) return 'H';
    return null;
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
  // celda vacía en un complemento = no lo cobra (0); undefined/null = NaN; el resto, por parseNumeroES.
  function num(v) {
    if (v === undefined || v === null) return NaN;
    if (String(v).trim() === '') return 0;
    var r = parseNumeroES(v);
    return r.ok ? r.valor : NaN;
  }

  // filas: array de objetos con claves = cabeceras. Columnas esperadas:
  //   sexo, grupo, jornada (% ; opcional, 100 por defecto), horas_anuales (opcional),
  //   salario_base, y cualquier número de columnas "comp_*" (complementos salariales) y "extra_*" (extrasalariales).
  function preparar(filas, opciones) {
    opciones = opciones || {};
    var horasCompleta = opciones.horasJornadaCompleta || HORAS_COMPLETA_POR_DEFECTO;
    var errores = [], personas = [], conceptos = null;
    if (!filas.length) return { errores: ['El archivo no tiene filas.'], personas: [], conceptos: [] };
    var cab = Object.keys(filas[0]);
    var comps = cab.filter(function (c) { return /^comp_/.test(c); });
    var extras = cab.filter(function (c) { return /^extra_/.test(c); });
    ['sexo', 'grupo', 'salario_base'].forEach(function (c) {
      if (cab.indexOf(c) < 0) errores.push('Falta la columna obligatoria "' + c + '".');
    });
    if (errores.length) return { errores: errores, personas: [], conceptos: [] };
    conceptos = [{ clave: 'salario_base', nombre: 'Salario base', tipo: 'base' }]
      .concat(comps.map(function (c) { return { clave: c, nombre: c.replace(/^comp_/, '').replace(/_/g, ' '), tipo: 'complemento' }; }))
      .concat(extras.map(function (c) { return { clave: c, nombre: c.replace(/^extra_/, '').replace(/_/g, ' '), tipo: 'extrasalarial' }; }));

    filas.forEach(function (f, i) {
      var linea = i + 2, bad = false;
      var sexo = normalizaSexo(f.sexo);
      if (!sexo) { errores.push('Fila ' + linea + ': sexo no reconocido ("' + f.sexo + '"). Use H o M.'); bad = true; }
      var grupo = String(f.grupo || '').trim();
      if (!grupo) { errores.push('Fila ' + linea + ': falta el grupo o puesto.'); bad = true; }
      var jor = cab.indexOf('jornada') >= 0 && String(f.jornada).trim() !== '' ? num(f.jornada) : 100;
      if (!(jor > 0 && jor <= 100)) { errores.push('Fila ' + linea + ': jornada debe estar entre 1 y 100 (%).'); bad = true; }
      var horas = cab.indexOf('horas_anuales') >= 0 && String(f.horas_anuales).trim() !== '' ? num(f.horas_anuales) : horasCompleta * jor / 100;
      if (!(horas > 0)) { errores.push('Fila ' + linea + ': horas anuales no válidas.'); bad = true; }
      var imp = {}, total = 0;
      conceptos.forEach(function (c) {
        var v = num(f[c.clave]);
        if (c.clave === 'salario_base' && String(f[c.clave] == null ? '' : f[c.clave]).trim() === '') { errores.push('Fila ' + linea + ': falta el salario_base (vacío).'); bad = true; }
        else if (isNaN(v) || v < 0) { errores.push('Fila ' + linea + ': importe no válido en "' + c.clave + '".'); bad = true; v = 0; }
        imp[c.clave] = v; total += v;
      });
      if (!bad) personas.push({ sexo: sexo, grupo: grupo, horas: horas, imp: imp, total: total });
    });
    return { errores: errores, personas: personas, conceptos: conceptos, horasCompleta: horasCompleta };
  }

  function estadisticas(personas, clave) {
    var anual = personas.map(function (p) { return clave === 'total' ? p.total : p.imp[clave]; });
    var hora = personas.map(function (p) { return (clave === 'total' ? p.total : p.imp[clave]) / p.horas; });
    return { n: personas.length, mediaAnual: media(anual), medianaAnual: mediana(anual), mediaHora: media(hora), medianaHora: mediana(hora) };
  }

  function calcula(filas, opciones) {
    var prep = preparar(filas, opciones);
    if (prep.errores.length && !prep.personas.length) return { ok: false, errores: prep.errores };
    var personas = prep.personas, conceptos = prep.conceptos;
    var N = personas.length, umbral = umbralPorPlantilla(N);
    var claves = conceptos.map(function (c) { return c.clave; }).concat(['total']);
    var grupos = {};
    personas.forEach(function (p) { (grupos[p.grupo] = grupos[p.grupo] || []).push(p); });

    var registro = Object.keys(grupos).sort().map(function (g) {
      var ps = grupos[g], H = ps.filter(function (p) { return p.sexo === 'H'; }), M = ps.filter(function (p) { return p.sexo === 'M'; });
      var porConcepto = claves.map(function (c) {
        var eH = estadisticas(H, c), eM = estadisticas(M, c);
        return {
          concepto: c,
          hombres: eH, mujeres: eM,
          brechaMediaAnual: brecha(eH.mediaAnual, eM.mediaAnual), brechaMedianaAnual: brecha(eH.medianaAnual, eM.medianaAnual),
          brechaMediaHora: brecha(eH.mediaHora, eM.mediaHora), brechaMedianaHora: brecha(eH.medianaHora, eM.medianaHora)
        };
      });
      var tot = porConcepto[porConcepto.length - 1];
      var comparable = H.length > 0 && M.length > 0;
      var dMedia = comparable ? diferenciaUmbral(tot.hombres.mediaAnual, tot.mujeres.mediaAnual) : null;
      var dMediana = comparable ? diferenciaUmbral(tot.hombres.medianaAnual, tot.mujeres.medianaAnual) : null;
      var supera = umbral !== null && comparable && ((dMedia !== null && dMedia >= umbral) || (dMediana !== null && dMediana >= umbral));
      return { grupo: g, nHombres: H.length, nMujeres: M.length, comparable: comparable, porConcepto: porConcepto,
               diferenciaMedia: dMedia, diferenciaMediana: dMediana, requiereJustificacion: supera };
    });

    // Totales de empresa
    var H = personas.filter(function (p) { return p.sexo === 'H'; }), M = personas.filter(function (p) { return p.sexo === 'M'; });
    var tH = estadisticas(H, 'total'), tM = estadisticas(M, 'total');
    var compClaves = conceptos.filter(function (c) { return c.tipo !== 'base'; }).map(function (c) { return c.clave; });
    var compTotal = function (p) { var s = 0; compClaves.forEach(function (c) { s += p.imp[c]; }); return s; };
    var cH = H.map(compTotal), cM = M.map(compTotal);
    var cHh = H.map(function (p) { return compTotal(p) / p.horas; }), cMh = M.map(function (p) { return compTotal(p) / p.horas; });
    var cobraH = cH.filter(function (x) { return x > 0; }).length, cobraM = cM.filter(function (x) { return x > 0; }).length;

    // Cuartiles por retribución total por hora (art. 11.1.f)
    var horaTodos = personas.map(function (p) { return p.total / p.horas; });
    var q1 = percentil(horaTodos, 0.25), q2 = percentil(horaTodos, 0.5), q3 = percentil(horaTodos, 0.75);
    var cuartiles = [0, 0, 0, 0].map(function () { return { hombres: 0, mujeres: 0 }; });
    personas.forEach(function (p) {
      var h = p.total / p.horas, q = h <= q1 ? 0 : h <= q2 ? 1 : h <= q3 ? 2 : 3;
      cuartiles[q][p.sexo === 'H' ? 'hombres' : 'mujeres']++;
    });
    cuartiles = cuartiles.map(function (c) {
      var t = c.hombres + c.mujeres;
      return { hombres: c.hombres, mujeres: c.mujeres, pctHombres: t ? c.hombres / t * 100 : null, pctMujeres: t ? c.mujeres / t * 100 : null };
    });

    var empresa = {
      personas: N, hombres: H.length, mujeres: M.length, umbral: umbral,
      brechaMedia: brecha(tH.mediaAnual, tM.mediaAnual), brechaMediana: brecha(tH.medianaAnual, tM.medianaAnual),
      brechaMediaHora: brecha(tH.mediaHora, tM.mediaHora), brechaMedianaHora: brecha(tH.medianaHora, tM.medianaHora),
      brechaComplementosMedia: brecha(media(cHh), media(cMh)), brechaComplementosMediana: brecha(mediana(cHh), mediana(cMh)),
      pctHombresConComplementos: H.length ? cobraH / H.length * 100 : null,
      pctMujeresConComplementos: M.length ? cobraM / M.length * 100 : null,
      cuartiles: cuartiles,
      diferenciaMedia: H.length && M.length ? diferenciaUmbral(tH.mediaAnual, tM.mediaAnual) : null,
      diferenciaMediana: H.length && M.length ? diferenciaUmbral(tH.medianaAnual, tM.medianaAnual) : null
    };
    empresa.requiereJustificacion = umbral !== null && ((empresa.diferenciaMedia !== null && empresa.diferenciaMedia >= umbral) ||
                                                        (empresa.diferenciaMediana !== null && empresa.diferenciaMediana >= umbral));
    var avisos = [];
    if (!H.length || !M.length) avisos.push('Solo hay un sexo en la plantilla: no se pueden calcular brechas.');
    registro.forEach(function (r) { if (!r.comparable) avisos.push('El grupo "' + r.grupo + '" solo tiene personas de un sexo: no se compara.'); });
    if (N < 50) avisos.push('Con menos de 50 personas no hay obligación de justificar diferencias, pero sí de tener el registro.');
    prep.errores.forEach(function (e) { avisos.push('Fila omitida. ' + e); });

    return { ok: true, empresa: empresa, registro: registro, conceptos: conceptos, avisos: avisos, filasOmitidas: prep.errores.length };
  }

  // CSV sencillo con soporte de comillas; separador ; o , o tabulador (detectado en la cabecera).
  function parseCSV(texto) {
    texto = texto.replace(/^﻿/, '');
    var primera = texto.split(/\r?\n/)[0] || '';
    var sep = [';', '\t', ','].reduce(function (b, s) { return primera.split(s).length > primera.split(b).length ? s : b; }, ';');
    var filas = [], fila = [], campo = '', q = false;
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (q) {
        if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { fila.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && texto[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
      else campo += ch;
    }
    if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
    filas = filas.filter(function (f) { return f.some(function (c) { return c.trim() !== ''; }); });
    if (!filas.length) return [];
    var cab = filas[0].map(function (c) { return c.trim().toLowerCase().replace(/\s+/g, '_'); });
    return filas.slice(1).map(function (f) { var o = {}; cab.forEach(function (c, i) { o[c] = f[i] === undefined ? '' : f[i]; }); return o; });
  }

  return { parseNumeroES: parseNumeroES, calcula: calcula, parseCSV: parseCSV, umbralPorPlantilla: umbralPorPlantilla, brecha: brecha,
           diferenciaUmbral: diferenciaUmbral, mediana: mediana, media: media, percentil: percentil, redondea: redondea,
           HORAS_COMPLETA_POR_DEFECTO: HORAS_COMPLETA_POR_DEFECTO };
});
