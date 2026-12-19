/* Pagaplazo: acceso a la herramienta de pago. La interfaz y las cartas viven cifradas en herramienta.enc.json
   (AES-256-GCM, PBKDF2-SHA256). La clave llega solo en la redirección de Stripe tras pagar (?k=...) y se guarda en este navegador.
   Sin servidor: quien tenga la clave puede abrirla, como en el curso. No es un DRM; frena el uso sin pagar. */
(function (root) {
  "use strict";
  var ALM = "pp_clave", ARCH = "herramienta.enc.json", RE_CLAVE = /^[A-Za-z0-9_\-]{24,128}$/;
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function descifra(o, clave, subtle) {
    subtle = subtle || root.crypto.subtle;
    return subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return subtle.deriveKey({ name: "PBKDF2", salt: b64(o.salt), iterations: o.vueltas, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    }).then(function (k) { return subtle.decrypt({ name: "AES-GCM", iv: b64(o.iv) }, k, b64(o.d)); }) // falla si la clave es otra
      .then(function (claro) { return JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(claro))); });
  }
  /* Devuelve una promesa con el código de la herramienta (texto) o rechaza si la clave no abre el archivo. */
  function abre(clave, cargar) {
    if (!RE_CLAVE.test(String(clave || ""))) return Promise.reject(new Error("clave"));
    return cargar().then(function (o) { return descifra(o, clave); }).then(function (a) {
      var f = a["herramienta.js"]; if (!f) throw new Error("archivo");
      return new TextDecoder("utf-8").decode(b64(f.b));
    });
  }
  function carga() { return fetch(ARCH, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("archivo"); return r.json(); }).catch(function () { throw new Error("archivo"); }); } // "archivo" = sin red o archivo ausente: no implica clave mala
  var api = { ALM: ALM, ARCH: ARCH, RE_CLAVE: RE_CLAVE, abre: abre, carga: carga };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PP_ACCESO = api;
})(typeof window !== "undefined" ? window : globalThis);
