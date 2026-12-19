/* Calculadora de brecha de un grupo (3 a 10 salarios) frente al umbral del 25 % o del 5 %.
   Sin red, sin almacenamiento y sin cookies. Reglas: art. 2 bis RD 902/2020 (brecha sobre la media masculina)
   y art. 28.3 del Estatuto de los Trabajadores (umbral 25 % desde 50 personas, 5 % desde 100).
   SUPUESTO sin criterio oficial: la "diferencia" del umbral se mide tambien sobre el sexo que cobra menos. */
(function (root) {
  "use strict";
  var MIN = 3, MAX = 10;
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
  function media(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : null; }
  function mediana(a) {
    if (!a.length) return null;
    var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1;
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  }
  function umbral(plantilla) { return plantilla >= 100 ? 5 : plantilla >= 50 ? 25 : null; }
  // Diferencia de A sobre B en %, con A el promedio mayor. Dos formas de medir:
  //  sobreMayor = (alto - bajo) / alto  (como la brecha del art. 2 bis, con hombres si ganan mas)
  //  sobreMenor = (alto - bajo) / bajo  (la lectura prudente: el sexo que cobra mas supera al otro en X %)
  function diferencias(h, m) {
    var alto = Math.max(h, m), bajo = Math.min(h, m);
    var r8 = function (x) { return Math.round(x * 1e12) / 1e12; }; // evita 4,999999 por coma flotante
    return { sobreMayor: r8((alto - bajo) / alto * 100), sobreMenor: bajo > 0 ? r8((alto - bajo) / bajo * 100) : Infinity };
  }
  // personas: [{sexo:"H"|"M", salario:number}], plantilla: numero de personas de la empresa (entero >= 1)
  function analiza(personas, plantilla) {
    if (!Array.isArray(personas) || personas.length < MIN) return { error: "Introduce al menos " + MIN + " salarios." };
    if (personas.length > MAX) return { error: "Esta herramienta admite como máximo " + MAX + " salarios." };
    if (typeof plantilla !== "number" || !isFinite(plantilla) || plantilla < 1 || Math.floor(plantilla) !== plantilla || plantilla > 100000)
      return { error: "Indica el número de personas de la plantilla (entero, de 1 en adelante)." };
    var H = [], M = [];
    for (var i = 0; i < personas.length; i++) {
      var p = personas[i], s = p && p.salario;
      if (!p || (p.sexo !== "H" && p.sexo !== "M")) return { error: "Indica el sexo de cada persona." };
      if (typeof s !== "number" || !isFinite(s) || s <= 0) return { error: "Cada salario debe ser un número mayor que cero." };
      (p.sexo === "H" ? H : M).push(s);
    }
    if (!H.length || !M.length) return { error: "Hace falta al menos una mujer y un hombre para comparar." };
    var mh = media(H), mm = media(M), dh = mediana(H), dm = mediana(M);
    var u = umbral(plantilla), d = diferencias(mh, mm), dd = diferencias(dh, dm);
    var res = {
      mediaH: mh, mediaM: mm, medianaH: dh, medianaM: dm, nH: H.length, nM: M.length,
      brechaGenero: (mh - mm) / mh * 100,          // art. 2 bis: sobre la media de los hombres (negativa si ellas cobran mas)
      sexoMasAlto: mh === mm ? null : mh > mm ? "H" : "M",
      sobreMayor: d.sobreMayor, sobreMenor: d.sobreMenor,
      medianaSobreMayor: dd.sobreMayor, medianaSobreMenor: dd.sobreMenor,
      umbral: u
    };
    if (u === null) res.veredicto = "sin-umbral";
    else if (res.sobreMayor >= u) res.veredicto = "supera";
    else if (res.sobreMenor >= u) res.veredicto = "limite";
    else res.veredicto = "dentro";
    // la mediana por separado: el art. 6 b) la cita junto a la media para empresas con auditoria
    res.medianaSupera = u !== null && dd.sobreMenor >= u;
    return res;
  }
  var api = { parseNumeroES: parseNumeroES, analiza: analiza, media: media, mediana: mediana, umbral: umbral, MIN: MIN, MAX: MAX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root || !root.document) return;
  root.CalcGrupo = api;
})(typeof window !== "undefined" ? window : null);
