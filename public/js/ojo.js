/* IASYN · Asistente Personal (tomado de ODONTOLOGIA/IASYN) · ojito para ver la clave en todos los campos de clave · v1.0.3 */
(function () {
  "use strict";
  var OJO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var CERRADO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.9 17.9A10.8 10.8 0 0 1 12 19C5 19 1 12 1 12a20 20 0 0 1 5.1-5.9M9.9 5.2A10 10 0 0 1 12 5c7 0 11 7 11 7a20 20 0 0 1-2.2 3.2M1 1l22 22"/><path d="M14.1 14.1a3 3 0 0 1-4.2-4.2"/></svg>';
  function poner(input) {
    if (input.dataset.ojo) return; input.dataset.ojo = "1";
    var caja = document.createElement("div"); caja.className = "con-ojo";
    input.parentNode.insertBefore(caja, input); caja.appendChild(input);
    var b = document.createElement("button"); b.type = "button"; b.className = "btn-ojo"; b.innerHTML = OJO;
    b.setAttribute("aria-label", "Mostrar clave"); b.title = "Mostrar clave";
    b.addEventListener("click", function () {
      var ver = input.type === "password"; input.type = ver ? "text" : "password";
      b.innerHTML = ver ? CERRADO : OJO; b.setAttribute("aria-label", ver ? "Ocultar clave" : "Mostrar clave"); b.title = b.getAttribute("aria-label");
      input.focus();
    });
    caja.appendChild(b);
  }
  function revisar() { document.querySelectorAll('input[type="password"]').forEach(poner); }
  revisar();
  new MutationObserver(revisar).observe(document.body, { childList: true, subtree: true });
})();
