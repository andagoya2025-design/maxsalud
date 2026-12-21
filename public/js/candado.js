/* Max Salud · candado de la receta: AES-GCM con una clave sacada del código de 6 números (PBKDF2).
   Este archivo se copia TAL CUAL en el ERP que genera la receta. Sin el código, el enlace no se puede leer ni cambiar. */
(function (g) {
  'use strict';
  var VUELTAS = 250000;
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function deB64(t) { var b = atob(t.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function llave(clave, sal, uso) { return crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']).then(function (k) {
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: VUELTAS, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, [uso]); }); }
  function codigo() { var n = new Uint32Array(1); do { crypto.getRandomValues(n); } while (n[0] >= 4294000000); return ('00000' + (n[0] % 1000000)).slice(-6); }
  /* resultado: base64url de [1 o 2 | sal 16 | iv 12 | datos cifrados]. 2 = el texto va comprimido antes de cifrar (enlace más corto). 1 sigue valiendo. */
  function flujo(bytes, Clase, modo) { var f = new Clase(modo); var w = f.writable.getWriter(); w.write(bytes); w.close(); return new Response(f.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function comprimir(bytes) { return typeof CompressionStream === 'function' && typeof Response === 'function' ? flujo(bytes, CompressionStream, 'deflate-raw').then(function (z) { return z.length < bytes.length ? z : null; }, function () { return null; }) : Promise.resolve(null); }
  function descomprimir(bytes) { return typeof DecompressionStream === 'function' ? flujo(bytes, DecompressionStream, 'deflate-raw') : Promise.reject(new Error('sin descompresor')); }
  function cerrar(receta, clave) { var sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), crudo = new TextEncoder().encode(JSON.stringify(receta)), ver = 1;
    return comprimir(crudo).then(function (z) { if (z) { crudo = z; ver = 2; } return llave(clave, sal, 'encrypt'); })
      .then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, crudo); })
      .then(function (c) { var d = new Uint8Array(c), u = new Uint8Array(29 + d.length); u[0] = ver; u.set(sal, 1); u.set(iv, 17); u.set(d, 29); return b64(u); }); }
  /* falla (rechaza) si el código no es o si alguien cambió el enlace */
  function abrir(texto, clave) { var u; try { u = deB64(texto); } catch (e) { return Promise.reject(e); }
    if (u.length < 46 || (u[0] !== 1 && u[0] !== 2)) return Promise.reject(new Error('formato'));
    var ver = u[0];
    return llave(clave, u.slice(1, 17), 'decrypt').then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(17, 29) }, k, u.slice(29)); })
      .then(function (p) { return ver === 2 ? descomprimir(new Uint8Array(p)) : new Uint8Array(p); })
      .then(function (p) { return new TextDecoder('utf-8', { fatal: true }).decode(p); }); }
  g.MaxCandado = { codigo: codigo, cerrar: cerrar, abrir: abrir, b64: b64 };
})(window);
