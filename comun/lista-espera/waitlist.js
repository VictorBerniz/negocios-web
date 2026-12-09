/* Lista de espera por email, común a los negocios. Sin dependencias.
   Uso: <div data-lista-espera data-negocio="vigia-cae" data-producto="Vigía CAE"></div>
   Opcionales: data-titulo, data-texto-boton, data-detalle.
   Envía un formulario HTML normal (POST) a FormSubmit; al volver muestra el agradecimiento. */
(function () {
  "use strict";
  var CFG = window.LISTA_ESPERA || {};
  var SRC = document.currentScript && document.currentScript.src;
  if (!CFG.privacidad && SRC) CFG.privacidad = new URL("privacidad.html", SRC).href;
  var VERSION_TEXTO = "2026-12-09-v1";

  var CSS = ".le{font:inherit;color:inherit;max-width:520px;margin:0 auto;padding:24px;border:1px solid var(--le-linea,currentColor);border-radius:0;box-shadow:none;background:var(--le-fondo,transparent);text-align:left;box-sizing:border-box}" +
    ".le *{box-sizing:border-box;font:inherit}" +
    ".le h3{margin:0 0 8px;font-size:1.2em;font-weight:700;line-height:1.2;color:inherit}" +
    ".le p{margin:0 0 14px;font-size:.95em;line-height:1.5}" +
    ".le label.le-etq{display:block;font-weight:700;font-size:.9em;margin:0 0 6px}" +
    ".le input[type=email],.le select{display:block;width:100%;min-height:48px;padding:10px 12px;border:1px solid var(--le-borde,currentColor);border-radius:0;background:var(--le-campo,#fff);color:var(--le-tinta,#111);font-size:16px;box-shadow:none;-webkit-appearance:none;appearance:none}" +
    ".le select{background-image:none;padding-right:12px}" +
    ".le input[type=email]:focus-visible,.le select:focus-visible,.le button:focus-visible,.le input[type=checkbox]:focus-visible{outline:3px solid var(--le-foco,#2563eb);outline-offset:2px}" +
    ".le .le-chk{display:flex;gap:0;align-items:flex-start;margin:10px 0;font-size:.85em;line-height:1.45}" +
    ".le .le-chk input{flex:none;width:44px;height:44px;margin:0;border-radius:0;accent-color:var(--le-acento,#16160f)}.le .le-chk label{display:block;min-height:44px;padding:8px 0 8px 4px;box-sizing:border-box;cursor:pointer}" +
    ".le button{display:block;width:100%;min-height:52px;padding:12px 18px;border:1px solid var(--le-acento,#16160f);border-radius:0;box-shadow:none;background:var(--le-acento,#16160f);color:var(--le-sobre,#fff);font-weight:700;font-size:1em;text-align:left;cursor:pointer;touch-action:manipulation}" +
    ".le button:not([disabled]):hover{background:var(--le-fondo,#fff);color:var(--le-acento,#16160f)}" +
    ".le button[disabled]{opacity:.55;cursor:not-allowed}" +
    ".le .le-basico{margin:16px 0 0;padding-top:12px;border-top:1px solid var(--le-linea,currentColor);font-size:.78em;line-height:1.45;opacity:.9}" +
    ".le .le-aviso{padding:10px 12px;border:1px solid var(--le-linea,currentColor);border-left-width:4px;background:transparent;font-size:.85em;margin:0 0 14px}" +
    ".le .le-ok{padding:12px 14px;border:1px solid var(--le-linea,currentColor);border-left-width:4px;background:transparent;font-size:.95em}" +
    ".le .le-err{color:var(--le-error,#a11);font-size:.85em;margin:6px 0 0;min-height:1em}" +
    ".le .le-hp{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function injectCss() {
    if (document.getElementById("le-css")) return;
    var s = document.createElement("style"); s.id = "le-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  function render(el, idx) {
    var negocio = el.getAttribute("data-negocio") || "negocio";
    var producto = el.getAttribute("data-producto") || "el producto";
    var titulo = el.getAttribute("data-titulo") || "Apúntate a la lista de espera";
    var detalle = el.getAttribute("data-detalle") || "Aún no se vende. Déjanos tu correo y te avisaremos cuando " + producto + " esté disponible. No se cobra nada ahora.";
    var boton = el.getAttribute("data-texto-boton") || "Apuntarme a la lista";
    var activo = !!(CFG.endpoint && CFG.responsable && CFG.contacto);
    var url = new URL(location.href); url.search = ""; url.hash = "";
    var volver = url.toString() + "?gracias=1#lista-espera-" + idx;
    var id = "le" + idx;
    if (idx === 0 && !el.id) el.id = "lista-espera";
    var gracias = new URLSearchParams(location.search).get("gracias") === "1" && location.hash === "#lista-espera-" + idx;

    var priv = CFG.privacidad ? ' Más información en la <a href="' + esc(CFG.privacidad) + '">política de privacidad</a>.' : "";
    var basico = "<p class=\"le-basico\"><strong>Información básica sobre protección de datos.</strong> Responsable: " + esc(CFG.responsable || "[pendiente]") +
      ". Finalidad: avisarte del lanzamiento de " + esc(producto) + " y gestionar la lista de espera. Base jurídica: tu consentimiento. Destinatarios: el proveedor del formulario (FormSubmit) y de correo, como encargados del tratamiento. " +
      "Conservación: hasta el lanzamiento o hasta que pidas la baja, y como máximo 12 meses. Derechos: acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a " + esc(CFG.contacto || "[pendiente]") +
      "; puedes reclamar ante la AEPD (aepd.es)." + priv + "</p>";

    var html = '<div class="le" id="lista-espera-' + idx + '" role="region" aria-label="Lista de espera de ' + esc(producto) + '">';
    if (gracias) {
      html += '<div class="le-ok" role="status"><strong>Casi listo.</strong> Estás en la lista. Te enviamos un correo de aviso; si no lo ves en unos minutos, mira en spam. No se ha cobrado nada.</div>';
    } else {
      html += "<h3>" + esc(titulo) + "</h3><p>" + esc(detalle) + "</p>";
      if (!activo) html += '<p class="le-aviso" role="note">Lista de espera aún no activa en esta versión de prueba: el formulario está desactivado y no guarda datos.</p>';
      html += '<form method="POST" action="' + esc(CFG.endpoint || "#") + '" novalidate' + (activo ? "" : ' onsubmit="return false"') + ">" +
        '<label class="le-etq" for="' + id + 'e">Correo electrónico</label>' +
        '<input id="' + id + 'e" type="email" name="email" autocomplete="email" inputmode="email" required placeholder="tu@correo.com"' + (activo ? "" : " disabled") + ">" +
        (el.getAttribute("data-plantilla") === "si" && activo ? '<label class="le-etq" for="' + id + 'p" style="margin-top:14px">Tamaño de plantilla (opcional)</label><select id="' + id + 'p" name="plantilla"><option value="">Prefiero no decirlo</option><option>Menos de 50 personas</option><option>50 a 99</option><option>100 a 249</option><option>250 o más</option></select>' : "") +
        (el.getAttribute("data-sector") === "si" && activo ? '<label class="le-etq" for="' + id + 's" style="margin-top:14px">Tu sector</label><select id="' + id + 's" name="sector"><option>Limpieza y mantenimiento</option><option>Obras</option><option>Informática</option><option>Consultoría y servicios</option><option>Otro</option></select>' : "") +
        '<div class="le-chk"><input id="' + id + 'c" type="checkbox" name="consentimiento" value="si" required' + (activo ? "" : " disabled") + ">" +
        '<label for="' + id + 'c">Acepto que usen mi correo para avisarme del lanzamiento de ' + esc(producto) + ". Puedo darme de baja cuando quiera.</label></div>" +
        '<input type="hidden" name="negocio" value="' + esc(negocio) + '">' +
        '<input type="hidden" name="texto_legal_version" value="' + VERSION_TEXTO + '">' +
        '<input type="hidden" name="_subject" value="Lista de espera: ' + esc(producto) + '">' +
        '<input type="hidden" name="_next" value="' + esc(volver) + '">' +
        '<input type="hidden" name="_template" value="table">' +
        '<input type="hidden" name="_autoresponse" value="' + esc("Te has apuntado a la lista de espera de " + producto + ". No se ha cobrado nada y no tienes que hacer nada más: te avisaremos cuando esté disponible. Si no has sido tú o quieres borrarte, escribe a " + (CFG.contacto || "") + " y eliminaremos tu correo.") + '">' +
        '<div class="le-hp" aria-hidden="true"><label>No rellenar<input type="text" name="_honey" tabindex="-1" autocomplete="off"></label></div>' +
        '<p class="le-err" role="alert" aria-live="polite"></p>' +
        '<button type="submit"' + (activo ? "" : " disabled") + ">" + esc(boton) + "</button></form>" + basico;
    }
    html += "</div>";
    el.innerHTML = html;

    var f = el.querySelector("form");
    if (f && activo) {
      f.addEventListener("submit", function (ev) {
        var em = f.querySelector("input[type=email]"), ck = f.querySelector("input[type=checkbox]"), er = f.querySelector(".le-err");
        var ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim());
        if (!ok) { ev.preventDefault(); er.textContent = "Escribe un correo válido."; em.focus(); return; }
        if (!ck.checked) { ev.preventDefault(); er.textContent = "Marca la casilla para poder apuntarte."; ck.focus(); return; }
        er.textContent = "";
      });
    }
  }

  function init() {
    var els = document.querySelectorAll("[data-lista-espera]");
    if (!els.length) return;
    injectCss();
    for (var i = 0; i < els.length; i++) render(els[i], i);
    var h = location.hash && document.getElementById(location.hash.slice(1));
    if (h && h.scrollIntoView) h.scrollIntoView({ block: "center" });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
