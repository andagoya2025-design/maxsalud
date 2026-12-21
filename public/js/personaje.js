/* IASYN · Asistente Personal · PERSONAJE 1.0 (04/12/2026)
   Hombre de saco azul (elegido 04/12): saco hasta la cadera, camisa celeste abierta sin corbata, pantalón gris,
   tableta en la mano izquierda, saluda con la derecha. 2D con luz y sombra (aspecto 3D). El color del saco es configurable.
   Animaciones (css/app.css): .p-cuerpo respira · .p-ojo parpadea · .p-boca habla (clase .habla en el svg) · .p-brazo saluda (.saluda). */
(function (g) {
  'use strict';
  var n = 0;
  function sh(c, f) { var x = parseInt(String(c).slice(1), 16), r = x >> 16, gg = x >> 8 & 255, b = x & 255;
    function m(v) { return Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)); } return 'rgb(' + m(r) + ',' + m(gg) + ',' + m(b) + ')'; }
  function lg(id, c) { return '<linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="' + sh(c, 1.25) + '"/><stop offset=".35" stop-color="' + c + '"/><stop offset="1" stop-color="' + sh(c, /^#f/i.test(c) ? .86 : .45) + '"/></linearGradient>'; }
  function svg(o) {
    o = o || {}; var k = 'pj' + (n++), S = k + 's', R = k + 'r', P = k + 'p', H = k + 'h', C = k + 'c', Z = k + 'z';
    var ropa = o.saco || '#1f2a44', piel = o.piel || '#d9a47c', pelo = o.pelo || '#1e1510', camisa = o.camisa || '#cfe0f2', pant = o.pantalon || '#5a5e66';
    var s = '<svg class="pj" viewBox="0 0 200 460" role="img" aria-label="Tu asistente"><defs>'
      + '<radialGradient id="' + S + '" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="' + sh(piel, 1.18) + '"/><stop offset=".6" stop-color="' + piel + '"/><stop offset="1" stop-color="' + sh(piel, .72) + '"/></radialGradient>'
      + '<linearGradient id="' + k + 'sl" x1="0" x2="1"><stop offset="0" stop-color="' + sh(piel, 1.1) + '"/><stop offset="1" stop-color="' + sh(piel, .7) + '"/></linearGradient>'
      + lg(R, ropa) + lg(P, pant) + lg(C, camisa)
      + '<linearGradient id="' + H + '" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="' + sh(pelo, 1.9) + '"/><stop offset=".3" stop-color="' + pelo + '"/><stop offset="1" stop-color="' + sh(pelo, .5) + '"/></linearGradient>'
      + '<linearGradient id="' + Z + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a332c"/><stop offset="1" stop-color="#0e0c0a"/></linearGradient>'
      + '<linearGradient id="' + k + 'pa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b4b66"/><stop offset="1" stop-color="#121826"/></linearGradient>'
      + '<filter id="' + k + 'f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>';
    s += '<ellipse cx="100" cy="448" rx="48" ry="8" fill="#000" opacity=".22" filter="url(#' + k + 'f)"/><g class="p-cuerpo">';
    /* piernas y zapatos */
    s += '<path d="M76 240h24l-3 192H82z" fill="url(#' + P + ')"/><path d="M100 240h24l-6 192h-15z" fill="url(#' + P + ')"/><path d="M100 252v176" stroke="#000" opacity=".25"/>';
    s += '<path d="M78 428h20v10c0 3-2 4-5 4H72c-4 0-4-4-1-7z" fill="url(#' + Z + ')"/><path d="M102 428h20l6 7c3 3 2 7-2 7h-24z" fill="url(#' + Z + ')"/><path d="M76 433h20" stroke="#fff" opacity=".25"/>';
    /* camisa y saco */
    s += '<path d="M80 112h40l6 80H74z" fill="url(#' + C + ')"/>';
    s += '<path d="M64 120c10-9 23-13 36-13s26 4 36 13l8 130H56z" fill="url(#' + R + ')"/>';
    s += '<path d="M84 108l14 62-4 80H62M116 108l-14 62 4 80h32" fill="none" stroke="' + sh(ropa, .5) + '" stroke-width="1.6"/>';
    s += '<path d="M84 108l16 34 16-34" fill="url(#' + C + ')"/><path d="M92 110l8 12 8-12" fill="url(#' + k + 'sl)"/><path d="M88 108l6 10M112 108l-6 10" stroke="' + sh(camisa, .75) + '" stroke-width="2"/>';
    s += '<path d="M120 152h12" stroke="' + sh(ropa, 1.5) + '" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="206" r="2.4" fill="' + sh(ropa, .4) + '"/><circle cx="100" cy="226" r="2.4" fill="' + sh(ropa, .4) + '"/>';
    /* brazo izquierdo con tableta */
    s += '<path d="M68 124c-12 26-14 64-4 98" stroke="url(#' + R + ')" stroke-width="20" stroke-linecap="round" fill="none"/><path d="M66 132c-8 22-10 52-3 82" stroke="#000" opacity=".12" stroke-width="5" fill="none"/>';
    s += '<g transform="rotate(-14 60 230)"><rect x="38" y="200" width="44" height="58" rx="5" fill="#16181d"/><rect x="42" y="205" width="36" height="46" rx="2" fill="url(#' + k + 'pa)"/><rect class="p-luz" x="46" y="210" width="26" height="4" rx="2" fill="#e8c45a"/><rect x="46" y="218" width="20" height="3" rx="1.5" fill="#8b97ad"/><rect x="46" y="225" width="24" height="3" rx="1.5" fill="#8b97ad"/><rect x="46" y="232" width="14" height="3" rx="1.5" fill="#3fb47a"/><path d="M44 206l12 0-14 20z" fill="#fff" opacity=".12"/></g>';
    s += '<ellipse cx="74" cy="226" rx="8" ry="7" fill="url(#' + S + ')"/>';
    /* brazo derecho que saluda */
    s += '<g class="p-brazo"><path d="M132 124c18-6 28-24 32-50" stroke="url(#' + R + ')" stroke-width="20" stroke-linecap="round" fill="none"/>';
    s += '<path d="M158 76c-4-8-2-20 2-26l3 12 1-16 4 15 2-14 3 15 2-10c2 8 1 18-4 26z" fill="url(#' + S + ')"/></g>';
    /* cuello y cabeza */
    s += '<path d="M90 92h20v20c-6 4-14 4-20 0z" fill="url(#' + k + 'sl)"/><path d="M90 104q10 6 20 0" fill="none" stroke="#000" opacity=".15" stroke-width="3"/>';
    s += '<ellipse cx="100" cy="66" rx="22" ry="27" fill="url(#' + S + ')"/><ellipse cx="78" cy="68" rx="4" ry="7" fill="url(#' + k + 'sl)"/><ellipse cx="122" cy="68" rx="4" ry="7" fill="' + sh(piel, .8) + '"/>';
    s += '<path d="M77 62c-2-22 9-34 24-34s25 10 23 32c-3-7-6-12-8-14-10 4-25 4-36 1-2 4-3 10-3 15z" fill="url(#' + H + ')"/><path d="M88 34c8-3 18-2 24 3" stroke="#fff" opacity=".25" stroke-width="3" fill="none" stroke-linecap="round"/>';
    s += '<path d="M85 56q6-3 11 0M104 56q6-3 11 0" stroke="' + sh(pelo, 1.2) + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    ['91', '109'].forEach(function (x) { s += '<g class="p-ojo"><ellipse cx="' + x + '" cy="64" rx="5" ry="3.3" fill="#fff"/><circle cx="' + x + '" cy="64" r="2.6" fill="#5a3a22"/><circle cx="' + x + '" cy="64" r="1.3" fill="#111"/><circle cx="' + (+x + .9) + '" cy="63" r=".8" fill="#fff"/></g><path d="M' + (x - 5) + ' 63q5-4.5 10 0" stroke="#3a2a20" stroke-width="1.3" fill="none"/>'; });
    s += '<path d="M100 66c-1 6-3 9-4 11 2 1 5 1 7 0" fill="none" stroke="' + sh(piel, .62) + '" stroke-width="1.5" stroke-linecap="round"/>';
    s += '<ellipse cx="85" cy="76" rx="5" ry="3" fill="#e07d6c" opacity=".25"/><ellipse cx="115" cy="76" rx="5" ry="3" fill="#e07d6c" opacity=".2"/>';
    s += '<path class="p-sonrisa" d="M92 82q8 6 16 0q-8 2-16 0z" fill="#9a5444"/><ellipse class="p-boca" cx="100" cy="84" rx="5" ry="1" fill="#5e2418"/>';
    s += '<ellipse cx="94" cy="48" rx="7" ry="3" fill="#fff" opacity=".22"/></g></svg>';
    return s;
  }
  g.AsisPersonaje = { svg: svg };
})(window);
