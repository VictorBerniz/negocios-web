/* Cambia una landing de "lista de espera" a "comprar" según comun/pagos/pagos-config.js. Sin dependencias.
   Marcas HTML:
     data-pago="clave"       enlace de compra. Si hay enlace en la config, se rellena el href y se muestra.
                             Si la página ya está en modo compra y su clave está vacía, se oculta (sin callejones sin salida).
     data-pago-texto="..."   texto nuevo del enlace cuando es de compra.
     data-solo-espera        solo se ve mientras no hay ningún enlace de pago en la página.
     data-solo-pago          solo se ve cuando hay al menos un enlace de pago (oculto hasta entonces).
   Los enlaces de la config se validan: solo https://buy.stripe.com/... */
(function () {
  "use strict";
  var RE = /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_\-\/]+(\?[A-Za-z0-9_\-=&%.]*)?$/;
  function enlace(cfg, clave) {
    var u = cfg && cfg[clave];
    return typeof u === "string" && RE.test(u.trim()) ? u.trim() : "";
  }
  function aplica(doc, cfg) {
    var els = doc.querySelectorAll("[data-pago]");
    var pagos = [], i, el, url;
    for (i = 0; i < els.length; i++) {
      el = els[i]; url = enlace(cfg, el.getAttribute("data-pago"));
      if (url) pagos.push([el, url]);
    }
    var activo = pagos.length > 0;
    var style = doc.getElementById("pagos-css");
    if (!style) { style = doc.createElement("style"); style.id = "pagos-css"; style.textContent = "[hidden]{display:none!important}"; doc.head.appendChild(style); }
    function oculta(e, si) { e.hidden = si; }
    var h;
    h = doc.querySelectorAll("[data-solo-espera]"); for (i = 0; i < h.length; i++) oculta(h[i], activo);
    h = doc.querySelectorAll("[data-solo-pago]"); for (i = 0; i < h.length; i++) oculta(h[i], !activo);
    for (i = 0; i < els.length; i++) oculta(els[i], activo);
    for (i = 0; i < pagos.length; i++) {
      el = pagos[i][0]; el.href = pagos[i][1]; el.rel = "noopener";
      var t = el.getAttribute("data-pago-texto"); if (t) el.textContent = t;
      oculta(el, false);
    }
    doc.documentElement.classList.toggle("pago-activo", activo);
    return activo;
  }
  var api = { enlace: enlace, aplica: aplica, RE: RE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    var run = function () { window.PAGOS_ACTIVO = aplica(document, window.PAGOS || {}); };
    // Se aplica ya (el script va al final del body, antes del primer pintado: sin saltos de diseño) y otra vez al terminar de cargar.
    run();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  }
})();
