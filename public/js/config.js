/* IASYN · Asistente Personal · configuración (la pone IASYN una sola vez; el cliente NUNCA edita este archivo) */
/* 3.6 · si el navegador no deja guardar (modo privado estricto), Max funciona igual con memoria temporal en vez de quedar en blanco */
(function () { function mem() { var d = {}; return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); }, removeItem: function (k) { delete d[k]; }, clear: function () { d = {}; }, key: function (i) { return Object.keys(d)[i] || null; }, get length() { return Object.keys(d).length; } }; }
  ['localStorage', 'sessionStorage'].forEach(function (n) { try { var s = window[n], k = '__asis_prueba'; s.setItem(k, '1'); s.removeItem(k); } catch (e) { try { Object.defineProperty(window, n, { value: mem(), configurable: true }); window.ASIS_SIN_GUARDAR = true; } catch (e2) {} } }); })();
window.ASIS_CONFIG = {
  VERSION: '3.8.2',
  /* script de Google: desde qué versión se puede instalar (1.1 instala; lo nuevo de 1.2 espera en el teléfono hasta actualizar) */
  SCRIPT_MIN: '1.1.0',
  SCRIPT_ACTUAL: '1.3.0',
  SISTEMA: 'ASISTENTE-PERSONAL',
  /* 1.4.0 · licencia IAS obligatoria para instalar: la valida y la amarra la TIENDA (script de iasyndigital.fyi, validarLicencia/amarrarLicencia) */
  TIENDA_ID: 'AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg',
  COMPRAR: 'https://iasyndigital.fyi/comprar.html?s=asistente-personal&o=anual',
  /* ID de la hoja «ASISTENTE-PERSONAL · Muestra · Base» (la parte entre /d/ y /edit de su dirección).
     Con él funciona el botón «Copiar mi asistente». Para probar sin tocar esto: instalar.html?plantilla=ID */
  PLANTILLA_ID: '1j_yWLXqtlMzzPOk3Zn8heyulYP2Dp2MEvyBLmj9VphU',
  WHATSAPP: '593986535080',
  /* 1.2.4 · producto en la tienda (js/datos.js de la plataforma: «asistente-personal»). Si cambias el precio en la hoja, cámbialo aquí también. */
  PRODUCTO: 'asistente-personal', NIVELES: { 'Licencia 1 año': ['anual', 49] } /* 1.4.1 · un solo precio, licencia de 1 año, sin mensualidad (precio referencial; se cambia en js/datos.js y aquí) */
};
