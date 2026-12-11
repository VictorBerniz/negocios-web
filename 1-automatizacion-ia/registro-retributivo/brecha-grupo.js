/* Interfaz de la calculadora de brecha de un grupo. Todo ocurre en el navegador: no hay red ni almacenamiento. */
(function () {
  "use strict";
  var doc = document, C = window.CalcGrupo;
  var filas = doc.getElementById("filas"), out = doc.getElementById("res-grupo"), form = doc.getElementById("grupo");
  var btnMas = doc.getElementById("mas-fila"), plantilla = doc.getElementById("plantilla");
  if (!filas || !C) return;
  var fmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
  var pct = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  function eur(x) { return fmt.format(Math.round(x)) + " €"; }
  function p(x) { return pct.format(Math.round(x * 10) / 10) + " %"; }
  function num(v) {
    var s = String(v).trim().replace(/[\s€]/g, "");
    if (s === "") return NaN;
    if (/,/.test(s) && /\./.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    else if (/,/.test(s)) s = s.replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // 28.000 = veintiocho mil
    return /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var n = 0;
  function nueva(sexo, sal) {
    n++;
    var d = doc.createElement("div"); d.className = "fila-p";
    d.innerHTML = '<span class="num" aria-hidden="true"></span>' +
      '<label class="sr" for="s' + n + '">Sexo de la persona</label><select id="s' + n + '" name="sexo-' + n + '" autocomplete="off"><option value="">Sexo</option><option value="M">Mujer</option><option value="H">Hombre</option></select>' +
      '<label class="sr" for="e' + n + '">Retribución total anual bruta en euros</label><input id="e' + n + '" name="retribucion-' + n + '" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="Ej.: 24.000…">' +
      '<button type="button" class="quita" aria-label="Quitar esta persona">Quitar</button>';
    if (sexo) d.querySelector("select").value = sexo;
    if (sal) d.querySelector("input").value = sal;
    filas.appendChild(d); renumera();
  }
  function renumera() {
    var f = filas.children;
    for (var i = 0; i < f.length; i++) { f[i].querySelector(".num").textContent = String(i + 1); f[i].querySelector(".quita").hidden = f.length <= C.MIN; }
    btnMas.disabled = f.length >= C.MAX;
    btnMas.textContent = f.length >= C.MAX ? "Máximo de " + C.MAX + " personas" : "Añadir persona";
  }
  filas.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".quita"); if (!b || filas.children.length <= C.MIN) return;
    filas.removeChild(b.parentNode); renumera(); out.innerHTML = "";
  });
  btnMas.addEventListener("click", function () { if (filas.children.length < C.MAX) { nueva(); filas.lastChild.querySelector("select").focus(); } });
  for (var i = 0; i < 5; i++) nueva();

  function err(t) { out.innerHTML = '<p class="err" role="alert">' + esc(t) + "</p>"; }
  function pinta(r, plant) {
    var cab, txt;
    var altoTxt = r.sexoMasAlto === "H" ? "los hombres" : "las mujeres", bajoTxt = r.sexoMasAlto === "H" ? "las mujeres" : "los hombres";
    if (r.veredicto === "sin-umbral") {
      cab = "Con " + plant + " personas no se aplica el umbral del 25 % ni del 5 %.";
      txt = "Esos umbrales empiezan en 50 personas (art. 28.3 del Estatuto). Aun así, la empresa debe tener registro retributivo y pagar igual por trabajo de igual valor.";
    } else if (r.veredicto === "supera") {
      cab = "Supera el umbral del " + r.umbral + " %: hay que justificarlo.";
      txt = "Con la media de " + altoTxt + " " + eur(r.sexoMasAlto === "H" ? r.mediaH : r.mediaM) + " frente a " + eur(r.sexoMasAlto === "H" ? r.mediaM : r.mediaH) + " de " + bajoTxt + ", la diferencia pasa del " + r.umbral + " % tanto si se mide sobre el sexo que cobra más como sobre el que cobra menos.";
    } else if (r.veredicto === "limite") {
      cab = "Caso límite: depende de cómo se mida.";
      txt = "Sobre el sexo que cobra más la diferencia es " + p(r.sobreMayor) + " y sobre el que cobra menos es " + p(r.sobreMenor) + ". El umbral es del " + r.umbral + " %. La norma no fija el denominador; lo prudente es preparar la justificación y consultarlo con tu asesoría.";
    } else {
      cab = "Por debajo del umbral del " + r.umbral + " % con las dos formas de medir.";
      txt = "No hay obligación de justificar por el umbral con estos datos, pero la igualdad de retribución por trabajo de igual valor sigue aplicando.";
    }
    var h = '<p class="resumen">' + esc(cab) + '</p><p>' + esc(txt) + '</p>';
    h += '<table class="cmp-t"><thead><tr><th scope="col">Dato</th><th scope="col">Resultado</th></tr></thead><tbody>';
    h += "<tr><td>Media de las mujeres (" + r.nM + ")</td><td>" + eur(r.mediaM) + "</td></tr>";
    h += "<tr><td>Media de los hombres (" + r.nH + ")</td><td>" + eur(r.mediaH) + "</td></tr>";
    h += "<tr><td>Brecha retributiva de género (art. 2 bis, sobre la media de los hombres)</td><td>" + p(r.brechaGenero) + "</td></tr>";
    h += "<tr><td>Diferencia sobre el sexo que cobra más</td><td>" + p(r.sobreMayor) + "</td></tr>";
    h += "<tr><td>Diferencia sobre el sexo que cobra menos</td><td>" + p(r.sobreMenor) + "</td></tr>";
    h += "<tr><td>Umbral que te corresponde</td><td>" + (r.umbral === null ? "No aplica (menos de 50)" : r.umbral + " %") + "</td></tr>";
    h += "<tr><td>Mediana: mujeres y hombres</td><td>" + eur(r.medianaM) + " y " + eur(r.medianaH) + "</td></tr></tbody></table>";
    if (r.medianaSupera && r.veredicto !== "supera") h += '<p class="nota-r">Ojo: la mediana por sí sola también pasa el umbral (diferencia de medianas sobre el sexo que cobra menos: ' + p(r.medianaSobreMenor) + '). El artículo 6 b) del Real Decreto 902/2020 cita la media o la mediana para las empresas con auditoría retributiva.</p>';
    h += '<p class="nota-r">Esto es un grupo de ' + (r.nH + r.nM) + ' personas, no tu registro. El registro lleva media y mediana por grupo y por cada complemento, anual y por hora. <a href="index.html#precios">Hazlo con toda tu plantilla</a> o <a href="index.html#calculadora">mira el informe de ejemplo</a>.</p>';
    out.innerHTML = h;
  }
  function calcula(e) {
    if (e) e.preventDefault();
    var personas = [], f = filas.children;
    for (var i = 0; i < f.length; i++) {
      var sx = f[i].querySelector("select").value, raw = f[i].querySelector("input").value;
      if (sx === "" && raw.trim() === "") continue; // fila vacía: se ignora
      if (sx === "") return err("Falta el sexo en la persona " + (i + 1) + ".");
      var v = num(raw);
      if (!isFinite(v) || v <= 0) return err("El salario de la persona " + (i + 1) + " no es un número válido.");
      personas.push({ sexo: sx, salario: v });
    }
    var pl = plantilla.value.trim() === "" ? NaN : Number(plantilla.value);
    var r = C.analiza(personas, pl);
    if (r.error) return err(r.error);
    pinta(r, pl);
  }
  form.addEventListener("submit", calcula);
})();
