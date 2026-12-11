/* Calculadora de brecha de un grupo (3 a 10 salarios) frente al umbral del 25 % o del 5 %.
   Sin red, sin almacenamiento y sin cookies. Reglas: art. 2 bis RD 902/2020 (brecha sobre la media masculina)
   y art. 28.3 del Estatuto de los Trabajadores (umbral 25 % desde 50 personas, 5 % desde 100).
   SUPUESTO sin criterio oficial: la "diferencia" del umbral se mide tambien sobre el sexo que cobra menos. */
(function (root) {
  "use strict";
  var MIN = 3, MAX = 10;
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
  var api = { analiza: analiza, media: media, mediana: mediana, umbral: umbral, MIN: MIN, MAX: MAX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root || !root.document) return;
  root.CalcGrupo = api;
})(typeof window !== "undefined" ? window : null);
