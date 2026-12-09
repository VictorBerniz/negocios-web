/* Configuración común de la lista de espera. Lo único que hay que rellenar cuando Victor lo decida.
   Mientras "endpoint" o "responsable" estén vacíos, el formulario se muestra desactivado
   y NO recoge ningún dato. Ver LEEME.md. */
window.LISTA_ESPERA = {
  // URL de FormSubmit con el código aleatorio que Victor recibe tras activar su correo.
  // Ejemplo: "https://formsubmit.co/a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6"
  endpoint: "https://formsubmit.co/victor.berniz@gmail.com",
  // Quién es el responsable del tratamiento (nombre y apellidos o razón social, NIF).
  responsable: "Victor Berniz Mansilla",
  // Correo público para darse de baja y ejercer derechos RGPD.
  contacto: "victor.berniz+negocios@gmail.com",
  // Enlace a la política de privacidad cuando exista (vacío = se muestra el texto básico en el propio formulario).
  privacidad: ""
};
