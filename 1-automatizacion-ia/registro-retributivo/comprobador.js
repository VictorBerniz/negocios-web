/* Comprobador de obligaciones del registro retributivo por tamaño de plantilla.
   Sin red, sin almacenamiento y sin cookies: solo lee el número y pinta el resultado. */
(function (root) {
  "use strict";
  function obligaciones(n) {
    if (typeof n !== "number" || !isFinite(n) || n < 1 || Math.floor(n) !== n || n > 100000) return null;
    var f = [];
    f.push(["Registro retributivo de toda la plantilla (art. 5 RD 902/2020)", "<b>Sí</b>, todas las empresas"]);
    f.push(["Conservar registro y datos de soporte cuatro años (art. 5.7)", "<b>Sí</b>"]);
    f.push(["Consultar a la representación legal diez días antes (art. 5.6)", "<b>Sí</b>, si tu plantilla tiene representación legal"]);
    f.push(["Responder a solicitudes de información retributiva en dos meses (art. 10)", "<b>Sí</b>"]);
    var j;
    if (n < 50) j = "<b>No</b> por umbral: el 25 % y el 5 % se aplican desde 50 personas";
    else if (n < 100) j = "<b>Sí</b>, si la diferencia entre promedios es del 25 % o más";
    else j = "<b>Sí</b>, si la diferencia entre promedios es del 5 % o más";
    f.push(["Justificar diferencias retributivas entre sexos (art. 28.3 Estatuto de los Trabajadores)", j]);
    var b;
    if (n < 50) b = "<b>No</b>";
    else if (n < 150) b = "<b>Sí</b>, primera vez antes del 8 de junio de 2031 y después cada tres años";
    else if (n < 250) b = "<b>Sí</b>, primera vez antes del 8 de junio de 2027 y después cada tres años";
    else b = "<b>Sí</b>, primera vez antes del 8 de junio de 2027 y después cada año";
    f.push(["Informe de brecha a la Comisión (art. 11 y disp. transitoria segunda)", b]);
    f.push(["Plan de igualdad (art. 45.2 LO 3/2007)", n < 50 ? "<b>No</b> es obligatorio por tamaño" : "<b>Sí</b>"]);
    return f;
  }
  function resumen(n) {
    var r = n < 50 ? "tienes el registro, pero no el umbral de justificación ni el informe de brecha."
      : n < 100 ? "además del registro, aplican el umbral del 25 %, el informe de brecha y el plan de igualdad."
      : n < 150 ? "el umbral de justificación baja al 5 % y el informe de brecha llega en 2031."
      : n < 250 ? "el primer informe de brecha es antes del 8 de junio de 2027."
      : "el informe de brecha es anual y el primero va antes del 8 de junio de 2027.";
    return r;
  }
  var api = { obligaciones: obligaciones, resumen: resumen };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root || !root.document) return;
  var doc = root.document;
  function iniciar() {
    var form = doc.getElementById("cmp"), inp = doc.getElementById("n"), out = doc.getElementById("res-cmp");
    if (!form || !inp || !out) return;
    function pinta() {
      var raw = inp.value.trim();
      if (raw === "") { out.innerHTML = '<p class="err">Escribe cuántas personas tiene tu plantilla (un número entero, de 1 en adelante).</p>'; return; }
      var n = Number(raw), f = obligaciones(n);
      if (!f) { out.innerHTML = '<p class="err">Escribe un número entero entre 1 y 100.000.</p>'; return; }
      var t = '<p class="resumen">Con ' + n.toLocaleString("es-ES") + (n === 1 ? " persona" : " personas") + ': ' + resumen(n) + '</p><table class="cmp-t"><thead><tr><th scope="col">Obligación</th><th scope="col">Para tu empresa</th></tr></thead><tbody>';
      for (var i = 0; i < f.length; i++) t += "<tr><td>" + f[i][0] + "</td><td>" + f[i][1] + "</td></tr>";
      out.innerHTML = t + "</tbody></table>";
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); pinta(); });
    inp.addEventListener("input", function () { if (inp.value.trim() !== "") pinta(); });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})(typeof window !== "undefined" ? window : null);
