/* Max Salud · medicinas con horario, receta por enlace y avisos de salud. RECUERDA, no receta: nunca cambia ni sugiere dosis. */
(function (g) {
  'use strict';
  var CADA = [4, 6, 8, 12, 24], AVISO = 'Max Salud no reemplaza la indicación de tu médico ni la alarma de tu teléfono.';
  var F = g.AsisFechas, H = null;
  function $(s) { return document.querySelector(s); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function txt(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
  function esHora(h) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(h); }
  function esDia(d) { if (!/^\d{4}-\d\d-\d\d$/.test(d)) return false; var x = fecha(d, '12:00'); return F.iso(x) === d; }
  function fecha(d, h) { var a = d.split('-'), b = h.split(':'); return new Date(+a[0], a[1] - 1, +a[2], +b[0], +b[1], 0, 0); }
  function mas(d, n) { var x = fecha(d, '12:00'); x.setDate(x.getDate() + n); return F.iso(x); }

  /* ---------- horario ---------- */
  /* m = {id, nombre, dosis, via, ind, cada (h) | horas [..], desde, inicio, dias (0 = sin fin)} → tomas del día dKey */
  function tomas(m, dKey) {
    var L = [];
    if (m.cada) {
      var t0 = fecha(m.desde, m.inicio).getTime(), paso = m.cada * 3600000, total = m.dias ? Math.round(m.dias * 24 / m.cada) : Infinity;
      var ini = fecha(dKey, '00:00').getTime(), fin = fecha(mas(dKey, 1), '00:00').getTime(), i = Math.max(0, Math.ceil((ini - t0) / paso));
      for (; i < total && t0 + i * paso < fin; i++) { var d = new Date(t0 + i * paso); L.push(F.pad(d.getHours()) + ':' + F.pad(d.getMinutes())); }
    } else {
      if (dKey < m.desde || (m.dias && dKey > mas(m.desde, m.dias - 1))) return L;
      L = (m.horas || []).slice();
    }
    return L.sort();
  }
  function linea(m) { return m.nombre + (m.dosis ? ', ' + m.dosis : '') + (m.via ? ' (' + m.via + ')' : ''); }
  function delDia(S, dia) {
    var k = F.iso(dia), L = [];
    (S.meds || []).forEach(function (m) {
      tomas(m, k).forEach(function (h) {
        var id = 'med-' + m.id + '-' + h.replace(':', ''), ya = S.tomas && S.tomas[k + '|' + id];
        L.push({ r: { id: id, texto: (ya ? '✅ ' : '💊 ') + linea(m), cuando: fecha(k, h).toISOString(), rep: 'diario', med: 1, tomada: !!ya }, hora: h, dia: k });
      });
    });
    return L;
  }
  function marcar(S, id) { S.tomas = S.tomas || {}; var h = new Date(); S.tomas[F.iso(h) + '|' + id] = F.pad(h.getHours()) + ':' + F.pad(h.getMinutes()); }

  /* valida una medicina; devuelve {m} o {error} */
  function revisar(o) {
    var m = { nombre: txt(o.nombre, 60), dosis: txt(o.dosis, 40), via: txt(o.via, 30), ind: txt(o.ind, 160), desde: String(o.desde || ''), dias: o.dias === '' || o.dias == null ? 0 : Number(o.dias) };
    if (!m.nombre) return { error: 'Falta el nombre de la medicina.' };
    if (!m.dosis) return { error: 'Falta la dosis de ' + m.nombre + '.' };
    if (!esDia(m.desde)) return { error: 'Revisa el día de inicio de ' + m.nombre + '.' };
    if (!(m.dias >= 0 && m.dias <= 366 && Math.floor(m.dias) === m.dias)) return { error: 'Revisa cuántos días son ' + m.nombre + '.' };
    var cada = o.cada === '' || o.cada == null ? 0 : Number(o.cada), horas = o.horas || [];
    if (cada && horas.length) return { error: m.nombre + ': usa «cada cuántas horas» o las horas fijas, no las dos.' };
    if (cada) { if (CADA.indexOf(cada) < 0) return { error: m.nombre + ': solo puedo cada 4, 6, 8, 12 o 24 horas. Para otro horario usa tu alarma del teléfono y consulta a tu médico.' };
      m.cada = cada; m.inicio = o.inicio || ''; if (m.inicio && !esHora(m.inicio)) return { error: 'Revisa la hora de ' + m.nombre + '.' }; }
    else { if (!horas.length || horas.length > 8 || !horas.every(esHora)) return { error: m.nombre + ': escribe las horas así: 08:00, 20:00' }; m.horas = horas.filter(function (h, i) { return horas.indexOf(h) === i; }).sort(); }
    return { m: m };
  }

  /* ---------- receta por enlace: …/#receta=BASE64URL(JSON). Lo que va después de # no viaja al servidor ---------- */
  function leerReceta(cod) {
    try {
      if (!cod || cod.length > 12000) return { error: 'El enlace de la receta está incompleto o es muy largo.' };
      var b = atob(cod.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      var j = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(u));
      if (!j || j.tipo !== 'receta-inteligente' || j.v !== 1 || !Array.isArray(j.meds) || !j.meds.length || j.meds.length > 20) return { error: 'Este enlace no es una receta que yo entienda.' };
      var R = { paciente: txt(j.paciente, 60), medico: txt(j.medico, 60), consultorio: txt(j.consultorio, 60), fecha: esDia(j.fecha) ? j.fecha : '', huella: huella(cod), meds: [] };
      for (var k = 0; k < j.meds.length; k++) {
        var x = j.meds[k] || {}, r = revisar({ nombre: x.n, dosis: x.d, via: x.via, ind: x.ind, cada: x.cada, horas: Array.isArray(x.horas) ? x.horas.map(String) : [], desde: x.desde || R.fecha, dias: x.dias });
        if (r.error) return { error: r.error }; R.meds.push(r.m);
      }
      return { r: R };
    } catch (e) { return { error: 'No pude leer la receta. Pide el enlace otra vez.' }; }
  }
  function huella(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; }

  /* ---------- pantallas ---------- */
  function caja(titulo, html) { $('#msTit').textContent = titulo; $('#msCuerpo').innerHTML = html; $('#ms').hidden = false; $('#ms .d3caja').scrollTop = 0; }
  function cerrar() { $('#ms').hidden = true; }
  function diaBonito(d) { var a = d.split('-'); return +a[2] + ' de ' + F.MESES[a[1] - 1]; }
  function horario(m) { return (m.cada ? 'cada ' + m.cada + ' h' + (m.inicio ? ' · primera: ' + m.inicio : '') : m.horas.join(' · ')) + ' · desde el ' + diaBonito(m.desde) + (m.dias ? ' · ' + m.dias + (m.dias === 1 ? ' día' : ' días') : ' · sin fecha final'); }
  function nueva(S, m) { m.id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); S.meds = S.meds || []; m.creada = Date.now(); S.meds.push(m); return m; }

  function abrirLista() {
    var S = H.S(), L = (S.meds || []);
    caja('💊 Mis medicinas', (L.length ? '<ul class="ms-lista">' + L.map(function (m) {
      return '<li><b>' + esc(linea(m)) + '</b><small>' + esc(horario(m)) + (m.ind ? '<br>' + esc(m.ind) : '') + (m.origen ? '<br>Según tu receta' + (m.origen.medico ? ' · ' + esc(m.origen.medico) : '') : '<br>Anotada por ti') + '</small><button type="button" data-quitar="' + esc(m.id) + '">🗑️ Quitar</button></li>'; }).join('') + '</ul>'
      : '<p class="nota">Todavía no tienes medicinas anotadas.</p>') + '<button type="button" class="btn" data-nueva>➕ Anotar una medicina</button><p class="ms-aviso">⚠️ ' + AVISO + ' Por ahora solo aviso con la app abierta.</p>');
  }
  function abrirNueva() {
    caja('➕ Anotar medicina', '<form class="form" id="msForm" autocomplete="off" novalidate><label for="mN">Medicina</label><input id="mN" maxlength="60"><label for="mD">Dosis (como dice tu receta)</label><input id="mD" maxlength="40" placeholder="Ej.: 1 tableta">'
      + '<label for="mC">¿Cada cuánto?</label><select id="mC"><option value="">A horas fijas</option>' + CADA.map(function (h) { return '<option value="' + h + '">Cada ' + h + ' horas</option>'; }).join('') + '</select>'
      + '<div id="mcH"><label for="mH">Horas</label><input id="mH" placeholder="08:00, 20:00"></div><div id="mcI" hidden><label for="mI">Hora de la primera toma</label><input id="mI" type="time"></div>'
      + '<div class="dos"><div><label for="mF">Desde el día</label><input id="mF" type="date" value="' + F.iso(new Date()) + '"></div><div><label for="mT">¿Cuántos días?</label><input id="mT" type="number" inputmode="numeric" min="0" max="366" placeholder="sin fin"></div></div>'
      + '<label for="mX">Indicaciones <span class="op">(opcional)</span></label><input id="mX" maxlength="160"><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">Guardar</button></form>');
    $('#mC').onchange = function () { $('#mcH').hidden = !!this.value; $('#mcI').hidden = !this.value; };
    $('#msForm').onsubmit = function (e) {
      e.preventDefault(); var c = $('#mC').value;
      var r = revisar({ nombre: $('#mN').value, dosis: $('#mD').value, ind: $('#mX').value, cada: c, inicio: c ? $('#mI').value : '', horas: c ? [] : $('#mH').value.split(/[,;\s]+/).filter(Boolean).map(function (h) { return /^\d:/.test(h) ? '0' + h : h; }), desde: $('#mF').value, dias: $('#mT').value });
      if (!r.error && r.m.cada && !r.m.inicio) r = { error: 'Pon la hora de la primera toma.' };
      if (r.error) { $('#msErr').textContent = r.error; $('#msErr').hidden = false; return; }
      nueva(H.S(), r.m); H.guardar(); pintarInicio(); abrirLista();
    };
  }
  function abrirReceta(R) {
    var S = H.S(), repetida = (S.meds || []).some(function (m) { return m.origen && m.origen.huella === R.huella; });
    if (repetida) { caja('📋 Receta', '<p class="nota">Esta receta ya está cargada. No la agrego dos veces.</p><button type="button" class="btn" data-lista>Ver mis medicinas</button>'); return; }
    var ahora = F.pad(new Date().getHours()) + ':' + F.pad(new Date().getMinutes());
    caja('📋 Revisa tu receta', '<p class="ms-aviso">🧪 <b>Receta de prueba, sin firma.</b> No puedo comprobar quién la envió. Compárala con tu receta en papel.</p>'
      + '<p class="nota">' + [R.paciente && 'Paciente: <b>' + esc(R.paciente) + '</b>', R.medico && 'Médico: ' + esc(R.medico), R.consultorio && esc(R.consultorio), R.fecha && 'Fecha: ' + diaBonito(R.fecha)].filter(Boolean).join('<br>') + '</p>'
      + '<form class="form" id="msRec" novalidate><ul class="ms-lista">' + R.meds.map(function (m, i) {
        return '<li><b>' + esc(linea(m)) + '</b><small>' + esc(horario(m)) + (m.ind ? '<br>' + esc(m.ind) : '') + '</small>' + (m.cada ? '<label for="ri' + i + '">¿A qué hora tomas la primera?</label><input id="ri' + i + '" type="time" value="' + esc(m.inicio || '') + '">' : '') + '</li>'; }).join('')
      + '</ul><p class="nota"><b>¿Estos horarios están bien?</b> Compáralos con tu receta.</p><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">✅ Sí, están bien</button><button class="btn2" type="button" data-cerrar>No cargar</button></form>');
    $('#msRec').onsubmit = function (e) {
      e.preventDefault(); var err = '';
      var L = R.meds.map(function (m, i) { var c = JSON.parse(JSON.stringify(m)); if (c.cada) { c.inicio = $('#ri' + i).value; if (!esHora(c.inicio)) err = 'Pon la hora de la primera toma de ' + c.nombre + '.'; } return c; });
      if (err) { $('#msErr').textContent = err; $('#msErr').hidden = false; return; }
      L.forEach(function (m) { m.origen = { huella: R.huella, medico: R.medico, consultorio: R.consultorio, fecha: R.fecha, firmada: false, confirmada: Date.now() }; nueva(S, m); });
      H.guardar(); pintarInicio(); cerrar(); globo('Listo, cargué tu receta. Yo te aviso.'); H.decir('✅ Listo, cargué ' + (L.length === 1 ? '1 medicina' : L.length + ' medicinas') + ' <b>según tu receta</b>.<br><small>' + AVISO + '</small>');
    };
  }

  /* ---------- inicio: solo la receta ---------- */
  function min(h) { return +h.slice(0, 2) * 60 + +h.slice(3); }
  /* una toma anterior al momento en que se cargó la medicina no se cuenta (evita que parezca pendiente) */
  function vigentes(S, dia) {
    var porId = {}; (S.meds || []).forEach(function (m) { porId[m.id] = m; });
    return delDia(S, dia).map(function (x) { var m = porId[x.r.id.split('-')[1]] || {}; x.m = m; x.previa = !x.r.tomada && !!m.creada && fecha(x.dia, x.hora).getTime() < m.creada - 600000; return x; })
      .sort(function (a, b) { return a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : 0; });
  }
  function pintarInicio() {
    var c = $('#msInicio'); if (!c || !H || !H.S()) return; var S = H.S(), ahora = new Date(), hm = F.pad(ahora.getHours()) + ':' + F.pad(ahora.getMinutes());
    var t = $('#tNombre'); if (t) t.textContent = 'Max Salud';
    var hay = (S.meds || []).length, L = vigentes(S, ahora).filter(function (x) { return !x.previa; });
    var debe = L.filter(function (x) { return !x.r.tomada && x.hora <= hm; }), sig = L.filter(function (x) { return !x.r.tomada && x.hora > hm; })[0];
    var hechas = L.filter(function (x) { return x.r.tomada; }).length, nom = (S.cfg && S.cfg.nombre) || '';
    var h = '<div class="ms-hero"><h1>Hola' + (nom ? ', ' + esc(nom) : '') + ' 👋</h1><p>' + ahora.getDate() + ' de ' + F.MESES[ahora.getMonth()] + (L.length ? ' · ' + hechas + ' de ' + L.length + ' tomas hechas' : '') + '</p>' + (L.length ? '<div class="ms-barra"><i style="width:' + Math.round(100 * hechas / L.length) + '%"></i></div>' : '') + '</div>';
    if (!hay) h += '<div class="ms-toca"><h2>Aún no tienes receta</h2><p>Abre el enlace que te envió tu médico o escanea su código QR con la cámara.</p></div>';
    else if (debe.length) h += debe.map(function (x) { var tarde = min(hm) - min(x.hora) > 60;
        return '<div class="ms-toca ya"><small>' + (tarde ? 'Sin marcar · era a las ' : '⏰ Es hora · ') + x.hora + '</small><h2>' + esc(linea(x.m)) + '</h2>' + (x.m.ind ? '<p>' + esc(x.m.ind) + '</p>' : '') + (tarde ? '<p>Si no sabes qué hacer con esta toma, pregunta a tu médico.</p>' : '') + '<button type="button" class="btn" data-tomar="' + esc(x.r.id) + '">✅ Ya la tomé</button></div>'; }).join('');
    else if (sig) h += '<div class="ms-toca"><small>Siguiente toma</small><h2><span class="ms-hora">' + sig.hora + '</span> ' + esc(linea(sig.m)) + '</h2>' + (sig.m.ind ? '<p>' + esc(sig.m.ind) + '</p>' : '') + '</div>';
    else { var man = new Date(ahora); man.setDate(man.getDate() + 1); var p = vigentes(S, man)[0];
      h += '<div class="ms-toca"><h2>Por hoy ya no hay más tomas</h2>' + (p ? '<p>Mañana a las <b>' + p.hora + '</b>: ' + esc(linea(p.m)) + '</p>' : '') + '</div>'; }
    if (L.length) h += '<h3>Hoy</h3><ul class="ms-hoy">' + L.map(function (x) { return '<li class="' + (x.r.tomada ? 'ok' : '') + '"><b>' + x.hora + '</b><span>' + (x.r.tomada ? '✅ ' : '💊 ') + esc(linea(x.m)) + '</span></li>'; }).join('') + '</ul>';
    h += (hay ? '<button type="button" class="btn2" data-lista>💊 Mis medicinas</button>' : '<button type="button" class="btn" data-pegar>📋 Pegar enlace de receta</button><button type="button" class="btn2" data-nueva>✍️ Anotar una medicina</button>')
      + (hay ? '<button type="button" class="btn2" data-pegar>📋 Pegar otra receta</button>' : '')
      + '<p class="ms-pie">Soy Max, un asistente automático de recetas, no una persona. ' + AVISO + ' Solo aviso con la app abierta.</p><p class="ms-pie"><a href="medico.html" target="_blank" rel="noopener">🩺 Prueba: pantalla del médico</a></p>';
    if (c.dataset.v !== h) { c.dataset.v = h; c.innerHTML = h; }
    var clave = debe.map(function (x) { return x.r.id; }).join(); if (clave && clave !== c.dataset.debe) globo('Es hora de tu medicina: ' + debe[0].m.nombre + ', ' + debe[0].m.dosis + '.'); c.dataset.debe = clave;
  }
  function abrirPegar() {
    caja('📋 Pegar receta', '<form class="form" id="msPeg" autocomplete="off" novalidate><label for="mE">Pega aquí el enlace que te enviaron</label><input id="mE" inputmode="url"><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">Ver receta</button></form>');
    $('#msPeg').onsubmit = function (e) { e.preventDefault(); var m = /receta=([A-Za-z0-9_-]+)/.exec($('#mE').value);
      if (!m) { $('#msErr').textContent = 'Ese texto no es un enlace de receta.'; $('#msErr').hidden = false; return; } pendiente = m[1]; mostrarPendiente(); };
  }

  /* ---------- Max flotante: saluda y dice la receta ---------- */
  var yaHablo = false;
  var tGlobo = null;
  function globo(t) { var gl = $('#msGlobo'); if (!gl) return; gl.textContent = t; gl.hidden = false; clearTimeout(tGlobo); tGlobo = setTimeout(function () { gl.hidden = true; }, 7000); }
  function frase() {
    var S = H.S(), ahora = new Date(), hm = F.pad(ahora.getHours()) + ':' + F.pad(ahora.getMinutes()), n = (S.cfg && S.cfg.nombre) || '';
    var L = vigentes(S, ahora).filter(function (x) { return !x.previa && !x.r.tomada; });
    var debe = L.filter(function (x) { return x.hora <= hm; })[0], sig = L.filter(function (x) { return x.hora > hm; })[0], hola = 'Hola' + (n ? ' ' + n : '') + '. ';
    function med(x) { return x.m.nombre + ', ' + x.m.dosis; }
    if (!(S.meds || []).length) return hola + 'Soy Max, un asistente automático, no una persona. Abre el enlace o escanea el código de tu receta.';
    if (debe) return hola + (min(hm) - min(debe.hora) > 60 ? 'Tienes una toma sin marcar, de las ' + debe.hora + ': ' : 'Es hora de tu medicina: ') + med(debe) + '.';
    if (sig) return hola + 'Tu siguiente toma es a las ' + sig.hora + ': ' + med(sig) + '.';
    return hola + 'Por hoy ya no tienes más tomas.';
  }
  function hablarMax() {
    var v = g.AsisVoz, t = frase(), s = $('#msMax svg');
    globo(t);
    if (s) { s.classList.add('saluda'); setTimeout(function () { s.classList.remove('saluda'); }, 2600); }
    if (v && H.S().cfg.voz !== 'no') v.hablar(t);
  }
  function ponerMax() {
    var app = $('#app'); if (!app || $('#msFlota') || !g.AsisPersonaje) return;
    var d = document.createElement('div'); d.id = 'msFlota';
    d.innerHTML = '<p id="msGlobo" aria-live="polite" hidden></p><button type="button" id="msMax" aria-label="Escuchar a Max">' + g.AsisPersonaje.svg({ saco: '#f1f4f6' }) + '</button>';
    app.appendChild(d);
    var v = g.AsisVoz; if (v) { var antes = v.onHabla; v.onHabla = function (si) { if (antes) antes(si); if (si) yaHablo = true; var s = $('#msMax svg'); if (s) s.classList.toggle('habla', si); }; }
    $('#msMax').onclick = hablarMax; $('#msGlobo').onclick = function () { this.hidden = true; };
    hablarMax();
    /* muchos teléfonos no dejan sonar la voz antes del primer toque: si no sonó, saluda al tocar */
    var primer = function (e) { document.removeEventListener('pointerup', primer, true); if (!yaHablo && $('#ms').hidden && !(e.target.closest && e.target.closest('#msMax,button,a'))) hablarMax(); };
    document.addEventListener('pointerup', primer, true);
  }

  var quitada = null;
  function clic(e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tomar) { marcar(H.S(), b.dataset.tomar); H.guardar(); pintarInicio(); globo('Muy bien, anotado.'); if (g.AsisVoz && H.S().cfg.voz !== 'no') g.AsisVoz.hablar('Muy bien, anotado.'); return; }
    if (b.hasAttribute('data-pegar')) { abrirPegar(); return; }
    setTimeout(pintarInicio, 0);
    if (b.id === 'msCerrar' || b.hasAttribute('data-cerrar')) cerrar();
    else if (b.hasAttribute('data-nueva')) abrirNueva();
    else if (b.hasAttribute('data-lista')) abrirLista();
    else if (b.dataset.quitar) { var S = H.S(), i = S.meds.findIndex(function (m) { return m.id === b.dataset.quitar; }); if (i < 0) return; quitada = { i: i, m: S.meds.splice(i, 1)[0] }; H.guardar(); abrirLista();
      $('#msCuerpo').insertAdjacentHTML('afterbegin', '<p class="ms-deshacer">Quité «' + esc(quitada.m.nombre) + '». <button type="button" data-volver>↩️ Deshacer</button></p>'); }
    else if (b.hasAttribute('data-volver') && quitada) { H.S().meds.splice(quitada.i, 0, quitada.m); quitada = null; H.guardar(); abrirLista(); }
  }
  /* enlace con receta: se lee apenas hay usuario; el # se borra de la barra para que no quede en el historial */
  var pendiente = null;
  function tomarEnlace() { var m = /[#&]receta=([A-Za-z0-9_-]+)/.exec(location.hash); if (!m) return; pendiente = m[1]; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  function mostrarPendiente() { if (!pendiente || !H || !H.S()) return; var x = leerReceta(pendiente); pendiente = null;
    if (x.error) caja('📋 Receta', '<p class="nota">' + esc(x.error) + '</p><button type="button" class="btn2" data-cerrar>Cerrar</button>'); else abrirReceta(x.r); }
  tomarEnlace();
  g.addEventListener('hashchange', function () { tomarEnlace(); mostrarPendiente(); });
  g.MaxSalud = { AVISO: AVISO, CONSENTIMIENTO: '1.0-borrador', tomas: tomas, delDia: delDia, marcar: marcar, revisar: revisar, leerReceta: leerReceta, abrir: abrirLista, cerrar: cerrar, pintar: pintarInicio,
    iniciar: function (h) { H = h; $('#ms').onclick = clic; var c = $('#msInicio'); if (c) { c.onclick = clic; pintarInicio(); ponerMax(); setInterval(pintarInicio, 5000); document.addEventListener('visibilitychange', pintarInicio); } setTimeout(mostrarPendiente, 600); } };
})(window);
