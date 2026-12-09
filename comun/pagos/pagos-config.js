/* Enlaces de pago de Stripe (Payment Links). ES EL ÚNICO ARCHIVO QUE HAY QUE TOCAR PARA ABRIR EL COBRO.
   Cada clave vacía deja esa web con la lista de espera. Pega entre las comillas el enlace completo,
   que siempre empieza por https://buy.stripe.com/ . Pasos exactos en comun/pagos/GUIA-STRIPE.md.
   Cualquier otro texto que no sea un enlace de buy.stripe.com se ignora (así un error de copia no rompe la web). */
window.PAGOS = {
  // Negocio 5. Curso Ficha a Visita (pago único por agencia)
  "curso": "https://buy.stripe.com/eVq9AVfeD6ukbmJdJxeME00",                 // 47 €

  // Negocio 1. Registro Retributivo Fácil (pago único por año natural)
  "registro-hasta49": "https://buy.stripe.com/bJe00lc2rdWM62p6h5eME01",      // 99 €
  "registro-50-99": "https://buy.stripe.com/3cI9AVeazbOEfCZfRFeME02",        // 199 €
  "registro-100-249": "https://buy.stripe.com/8x23cx7Mb6ukfCZfRFeME03",      // 349 €

  // Negocio 2. Informe semanal de licitaciones (suscripción; el envío semanal es automático, ver la guía)
  "informe-mensual": "https://buy.stripe.com/eVqbJ3d6v3i80I5fRFeME05",       // 29 €/mes
  "informe-anual": "https://buy.stripe.com/4gMbJ3feD3i8gH3bBpeME06",         // 290 €/año

  // Negocio 4. Vigía CAE: avisos verificados por correo (suscripción; el envío diario es automático, ver la guía)
  "vigia-mensual": "https://buy.stripe.com/28EeVf0jJ6ukaiF20PeME07",         // 19 €/mes
  "vigia-anual": "https://buy.stripe.com/eVq28t2rR05WcqN8pdeME08",           // 190 €/año

  // Negocio 3. Pagaplazo: herramienta en el navegador (pago único)
  "pagaplazo": "https://buy.stripe.com/4gMcN70jJ7yo1M99theME04"              // 39 €
};
