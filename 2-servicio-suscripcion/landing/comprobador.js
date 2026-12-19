/* Lógica del comprobador de procedimiento. Sin red, sin dependencias. Se prueba con comprobador.test.js.
   Importes de la LCSP (texto consolidado del BOE leído el 10-12-2026; umbrales armonizados vigentes desde 1-1-2026). */
(function (raiz) {
  'use strict';
  var U = {
    menor: { obras: 40000, otros: 15000 },                          // art. 118.1 (inferior a)
    armonizado: { obras: 5404000, ageSumServ: 140000, restoSumServ: 216000, anexoIV: 750000 }, // arts. 20.1, 21.1, 22.1 (igual o superior a)
    simplificado: { obras: 2000000, sumServ: 140000 },              // art. 159.1.a (obras: igual o inferior; sum./serv.: inferior al umbral AGE)
    superSimplificado: { obras: 80000, sumServ: 60000 },            // art. 159.6 (inferior a)
    recurso: { obras: 3000000, sumServ: 100000 }                    // art. 44.1.a (superior a)
  };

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
  // Interpreta un importe escrito a la española (regla de parseNumeroES). Devuelve un número o null si no se entiende.
  function leerImporte(texto) {
    var r = parseNumeroES(texto);
    return r.ok && r.valor >= 0 ? r.valor : null;
  }

  function euros(n) {
    var e = Math.round(n * 100) / 100;
    var partes = e.toFixed(2).split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (partes[1] === '00' ? partes[0] : partes[0] + ',' + partes[1]) + ' €';
  }

  /* entrada: { tipo: 'obras'|'suministro'|'servicios'|'anexoIV', organo: 'age'|'resto', valor: número, intelectual: bool, compraCorriente: bool }
     salida: { menor, armonizado, simplificado, superSimplificado, recurso, umbralArmonizado, plazos[] } */
  function evaluar(e) {
    var obras = e.tipo === 'obras';
    var v = e.valor;
    var umbralArm = obras ? U.armonizado.obras
      : e.tipo === 'anexoIV' ? U.armonizado.anexoIV
      : e.organo === 'age' ? U.armonizado.ageSumServ : U.armonizado.restoSumServ;
    var r = {
      umbralArmonizado: umbralArm,
      menor: v < (obras ? U.menor.obras : U.menor.otros),
      armonizado: v >= umbralArm,
      simplificado: obras ? v <= U.simplificado.obras : v < U.simplificado.sumServ,
      superSimplificado: obras ? v < U.superSimplificado.obras : (v < U.superSimplificado.sumServ && !e.intelectual),
      recurso: obras ? v > U.recurso.obras : v > U.recurso.sumServ,
      plazos: []
    };
    if (r.menor) return r;
    if (r.armonizado) {
      r.plazos.push({ proc: 'Abierto armonizado', plazo: '35 días naturales, contados desde el envío del anuncio a la Oficina de Publicaciones de la UE; reducible en los casos del art. 156.3', base: 'Art. 156.2 y 156.3' });
      return r;
    }
    r.plazos.push({ proc: 'Abierto ordinario', plazo: obras ? '26 días naturales' : '15 días naturales', base: 'Art. 156.6, desde el día siguiente a la publicación en el perfil de contratante' });
    if (r.simplificado) r.plazos.push({ proc: 'Abierto simplificado', plazo: obras ? '20 días naturales' : '15 días naturales', base: 'Art. 159.3, desde el día siguiente a la publicación en el perfil de contratante' });
    if (r.superSimplificado) r.plazos.push({ proc: 'Simplificado abreviado', plazo: (!obras && e.compraCorriente) ? '5 días hábiles (compras corrientes de bienes disponibles en el mercado)' : '10 días hábiles', base: 'Art. 159.6.a, desde el día siguiente a la publicación en el perfil de contratante' });
    return r;
  }

  var api = { U: U, parseNumeroES: parseNumeroES, leerImporte: leerImporte, euros: euros, evaluar: evaluar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Comprobador = api;
})(typeof window !== 'undefined' ? window : this);
