/* IASYN · Asistente Personal · configuración (la pone IASYN una sola vez; el cliente NUNCA edita este archivo) */
/* 3.6 · si el navegador no deja guardar (modo privado estricto), Max funciona igual con memoria temporal en vez de quedar en blanco */
(function () { function mem() { var d = {}; return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); }, removeItem: function (k) { delete d[k]; }, clear: function () { d = {}; }, key: function (i) { return Object.keys(d)[i] || null; }, get length() { return Object.keys(d).length; } }; }
  ['localStorage', 'sessionStorage'].forEach(function (n) { try { var s = window[n], k = '__asis_prueba'; s.setItem(k, '1'); s.removeItem(k); } catch (e) { try { Object.defineProperty(window, n, { value: mem(), configurable: true }); window.ASIS_SIN_GUARDAR = true; } catch (e2) {} } }); })();
window.ASIS_CONFIG = {
  VERSION: '1.16.0',
  SISTEMA: 'MAX-SALUD',
  WHATSAPP: '593986535080'
};
