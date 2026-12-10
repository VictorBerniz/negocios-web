/* Lógica del comprobador de procedimiento. Sin red, sin dependencias. Se prueba con comprobador.test.js.
   Importes de la LCSP (texto consolidado del BOE leído el 10-12-2026; umbrales armonizados vigentes desde 1-1-2026). */
(function (raiz) {
  'use strict';
  var U = {
    menor: { obras: 40000, otros: 15000 },                          // art. 118.1 (inferior a)
    armonizado: { obras: 5404000, ageSumServ: 140000, restoSumServ: 216000, anexoIV: 750000 }, // arts. 20.1, 21.1, 22.1 (igual o superior a)
    simplificado: { obras: 2000000, sumServ: 140000 },              // art. 159.1.a (obras: igual o inferior; sum./serv.: inferior al umbral AGE)
    superSimplificado: { obras: 80000, sumServ: 60000 },            // art. 159.6 (inferior a)
    recurso: { obras: 3000000, sumServ: 100000 }                    // art. 44.1.a (superior a)
  };

  // Interpreta un importe escrito a la española. Devuelve un número o null si no se entiende.
  function leerImporte(texto) {
    var t = String(texto == null ? '' : texto).replace(/[€\s ]|eur(os)?/gi, '');
    if (t === '') return null;
    if (/^\d+$/.test(t)) return Number(t);
    if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
    if (/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(t) || /^\d+,\d{1,2}$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
    if (/^\d+\.\d{1,2}$/.test(t)) return Number(t);
    return null;
  }

  function euros(n) {
    var e = Math.round(n * 100) / 100;
    var partes = e.toFixed(2).split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (partes[1] === '00' ? partes[0] : partes[0] + ',' + partes[1]) + ' €';
  }

  /* entrada: { tipo: 'obras'|'suministro'|'servicios'|'anexoIV', organo: 'age'|'resto', valor: número, intelectual: bool, compraCorriente: bool }
     salida: { menor, armonizado, simplificado, superSimplificado, recurso, umbralArmonizado, plazos[] } */
  function evaluar(e) {
    var obras = e.tipo === 'obras';
    var v = e.valor;
    var umbralArm = obras ? U.armonizado.obras
      : e.tipo === 'anexoIV' ? U.armonizado.anexoIV
      : e.organo === 'age' ? U.armonizado.ageSumServ : U.armonizado.restoSumServ;
    var r = {
      umbralArmonizado: umbralArm,
      menor: v < (obras ? U.menor.obras : U.menor.otros),
      armonizado: v >= umbralArm,
      simplificado: obras ? v <= U.simplificado.obras : v < U.simplificado.sumServ,
      superSimplificado: obras ? v < U.superSimplificado.obras : (v < U.superSimplificado.sumServ && !e.intelectual),
      recurso: obras ? v > U.recurso.obras : v > U.recurso.sumServ,
      plazos: []
    };
    if (r.menor) return r;
    if (r.armonizado) {
      r.plazos.push({ proc: 'Abierto armonizado', plazo: '35 días naturales, contados desde el envío del anuncio a la Oficina de Publicaciones de la UE; reducible en los casos del art. 156.3', base: 'Art. 156.2 y 156.3' });
      return r;
    }
    r.plazos.push({ proc: 'Abierto ordinario', plazo: obras ? '26 días naturales' : '15 días naturales', base: 'Art. 156.6, desde el día siguiente a la publicación en el perfil de contratante' });
    if (r.simplificado) r.plazos.push({ proc: 'Abierto simplificado', plazo: obras ? '20 días naturales' : '15 días naturales', base: 'Art. 159.3, desde el día siguiente a la publicación en el perfil de contratante' });
    if (r.superSimplificado) r.plazos.push({ proc: 'Simplificado abreviado', plazo: (!obras && e.compraCorriente) ? '5 días hábiles (compras corrientes de bienes disponibles en el mercado)' : '10 días hábiles', base: 'Art. 159.6.a, desde el día siguiente a la publicación en el perfil de contratante' });
    return r;
  }

  var api = { U: U, leerImporte: leerImporte, euros: euros, evaluar: evaluar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Comprobador = api;
})(typeof window !== 'undefined' ? window : this);
