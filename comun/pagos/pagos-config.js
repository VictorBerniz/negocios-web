/* Enlaces de pago de Stripe (Payment Links). ES EL ÚNICO ARCHIVO QUE HAY QUE TOCAR PARA ABRIR EL COBRO.
   Cada clave vacía deja esa web con la lista de espera. Pega entre las comillas el enlace completo,
   que siempre empieza por https://buy.stripe.com/ . Pasos exactos en comun/pagos/GUIA-STRIPE.md.
   Cualquier otro texto que no sea un enlace de buy.stripe.com se ignora (así un error de copia no rompe la web). */
window.PAGOS = {
  // Negocio 5. Curso Ficha a Visita (pago único por agencia)
  "curso": "",                 // 47 €

  // Negocio 1. Registro Retributivo Fácil (pago único por año natural)
  "registro-hasta49": "",      // 99 €
  "registro-50-99": "",        // 199 €
  "registro-100-249": "",      // 349 €

  // Negocio 2. Informe semanal de licitaciones (suscripción; el envío semanal es automático, ver la guía)
  "informe-mensual": "",       // 29 €/mes
  "informe-anual": "",         // 290 €/año

  // Negocio 4. Vigía CAE: avisos verificados por correo (suscripción; el envío diario es automático, ver la guía)
  "vigia-mensual": "",         // 19 €/mes
  "vigia-anual": "",           // 190 €/año

  // Negocio 3. Pagaplazo: herramienta en el navegador (pago único)
  "pagaplazo": ""              // 39 €
};
