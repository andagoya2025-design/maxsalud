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
  function hmDe(min_) { min_ = ((min_ % 1440) + 1440) % 1440; return F.pad(Math.floor(min_ / 60)) + ':' + F.pad(min_ % 60); }
  function horasDe(inicio, cada) { var L = [], i; for (i = 0; i < 24 / cada; i++) L.push(hmDe(min(inicio) + i * cada * 60)); return L.sort(); }
  function abrirReceta(R) {
    var S = H.S(), repetida = (S.meds || []).some(function (m) { return m.origen && m.origen.huella === R.huella; });
    if (repetida) { caja('📋 Receta', '<p class="nota">Esta receta ya está cargada. No la agrego dos veces.</p><button type="button" class="btn" data-lista>Ver mis medicinas</button>'); return; }
    var ahora = F.pad(new Date().getHours()) + ':' + F.pad(new Date().getMinutes());
    var ru = (S.cfg && S.cfg.rutina) || { des: '07:30', noche: '22:00' };
    caja('📋 Revisa tu receta', '<p class="ms-aviso">🧪 <b>Receta de prueba, sin firma.</b> No puedo comprobar quién la envió. Compárala con tu receta en papel.</p>'
      + '<p class="nota">' + [R.paciente && 'Paciente: <b>' + esc(R.paciente) + '</b>', R.medico && 'Médico: ' + esc(R.medico), R.consultorio && esc(R.consultorio), R.fecha && 'Fecha: ' + diaBonito(R.fecha)].filter(Boolean).join('<br>') + '</p>'
      + (R.meds.some(function (m) { return m.cada; }) ? '<div class="ms-rutina"><b>Para acomodar las horas a tu día</b><label>Desayuno <input type="time" id="rDes" value="' + esc(ru.des) + '"></label><label>Me acuesto <input type="time" id="rNoc" value="' + esc(ru.noche) + '"></label></div>' : '')
      + '<form class="form" id="msRec" novalidate><ul class="ms-lista">' + R.meds.map(function (m, i) {
        return '<li><b>' + esc(linea(m)) + '</b><small>' + esc(horario(m)) + (m.ind ? '<br>' + esc(m.ind) : '') + '</small>' + (m.cada ? '<label for="ri' + i + '">¿A qué hora tomas la primera?</label><div class="ms-chips"><button type="button" data-pon="' + i + '" data-h="ya">Ahora</button><button type="button" data-pon="' + i + '" data-h="' + esc(ru.des) + '">Al desayunar ' + esc(ru.des) + '</button><button type="button" data-pon="' + i + '" data-h="' + esc(ru.noche) + '">Al acostarme ' + esc(ru.noche) + '</button></div><input id="ri' + i + '" type="time" value="' + esc(m.inicio || '') + '"><label class="ms-ya"><input type="checkbox" id="ry' + i + '"> Esa primera ya la tomé hoy</label><p class="ms-veras" id="rv' + i + '" hidden></p>' : '') + '</li>'; }).join('')
      + '</ul><p class="nota"><b>¿Estos horarios están bien?</b> Compáralos con tu receta.</p><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">✅ Sí, están bien</button><button class="btn2" type="button" data-cerrar>No cargar</button></form>');
    function veras(i) { var v = $('#ri' + i).value, o = $('#rv' + i); o.hidden = !esHora(v); if (!o.hidden) o.textContent = '⏰ Te avisaré: ' + horasDe(v, R.meds[i].cada).join(' y ') + ' (cada ' + R.meds[i].cada + ' h)' + (horasDe(v, R.meds[i].cada).some(function (h) { return h >= '23:30' || h < '05:30'; }) ? '. Ojo: una toma cae de madrugada. Pregunta a tu médico si conviene empezar a otra hora.' : ''); }
    R.meds.forEach(function (m, i) { if (!m.cada) return; $('#ri' + i).oninput = function () { veras(i); }; veras(i); });
    [].forEach.call(document.querySelectorAll('#msRec [data-pon]'), function (b) { b.onclick = function (e) { e.stopPropagation(); var i = +b.dataset.pon; $('#ri' + i).value = b.dataset.h === 'ya' ? horaYa() : b.dataset.h; veras(i); }; });
    if ($('#rDes')) $('#rDes').onchange = $('#rNoc').onchange = function () { var d = $('#rDes').value, n = $('#rNoc').value; if (!esHora(d) || !esHora(n)) return; S.cfg.rutina = { des: d, noche: n };
      [].forEach.call(document.querySelectorAll('#msRec [data-pon]'), function (b) { if (/desayunar/.test(b.textContent)) { b.dataset.h = d; b.textContent = 'Al desayunar ' + d; } else if (/acostarme/.test(b.textContent)) { b.dataset.h = n; b.textContent = 'Al acostarme ' + n; } }); };
    $('#msRec').onsubmit = function (e) {
      e.preventDefault(); var err = '';
      var L = R.meds.map(function (m, i) { var c = JSON.parse(JSON.stringify(m)); if (c.cada) { c.inicio = $('#ri' + i).value; if (!esHora(c.inicio)) err = 'Pon la hora de la primera toma de ' + c.nombre + '.'; } return c; });
      if (err) { $('#msErr').textContent = err; $('#msErr').hidden = false; return; }
      var tomadas = R.meds.map(function (m, i) { return !!(m.cada && $('#ry' + i).checked); });
      L.forEach(function (m, i) { m.origen = { huella: R.huella, medico: R.medico, consultorio: R.consultorio, fecha: R.fecha, firmada: false, confirmada: Date.now() }; nueva(S, m);
        if (tomadas[i] && m.inicio <= horaYa() && m.desde <= F.iso(new Date())) { m.desde = F.iso(new Date()); marcar(S, 'med-' + m.id + '-' + m.inicio.replace(':', '')); } });
      H.guardar(); pintarInicio(); cerrar(); decirPartes(['Listo, cargué tu receta.', 'Para que suene con la aplicación cerrada, toca: poner alarmas en mi calendario.']); H.decir('✅ Listo, cargué ' + (L.length === 1 ? '1 medicina' : L.length + ' medicinas') + ' <b>según tu receta</b>.<br><small>' + AVISO + '</small>');
    };
  }

  /* ---------- alarmas en el calendario del teléfono ---------- */
  function series() { var S = H.S(), ahora = Date.now(), G = {}, i, d;
    for (i = 0; i < 90; i++) { d = new Date(); d.setDate(d.getDate() + i); vigentes(S, d).forEach(function (x) { if (x.r.tomada || new Date(x.dia + 'T' + x.hora).getTime() <= ahora) return; if (!x.m.dias && i >= 30) return;
      var k = x.m.id + '|' + x.hora; (G[k] = G[k] || { m: x.m, hora: x.hora, dias: [] }).dias.push(x.dia); }); }
    return Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return a.hora < b.hora ? -1 : 1; }); }
  function sello(dia, hora, mas_) { var d = new Date(dia + 'T' + hora + ':00'); d.setMinutes(d.getMinutes() + (mas_ || 0)); return d.getFullYear() + F.pad(d.getMonth() + 1) + F.pad(d.getDate()) + 'T' + F.pad(d.getHours()) + F.pad(d.getMinutes()) + '00'; }
  function abrirCalendario() { var G = series(), nombres = !$('#msNom') || $('#msNom').checked;
    caja('📅 Alarmas en mi calendario', '<p class="nota">Así tu teléfono avisa <b>aunque Max Salud esté cerrado</b>.</p><label class="ms-ya"><input type="checkbox" id="msNom"' + (nombres ? ' checked' : '') + '> Mostrar el nombre de la medicina</label><p class="nota">Las medicinas sin fecha final quedan por 30 días.</p><p class="ms-aviso">Quien vea tu calendario verá lo que pongas. Si quitas una medicina aquí, bórrala también del calendario.</p>'
      + (G.length ? '<p class="nota"><b>Con Google Calendar:</b> toca cada una y guarda.</p>' + G.map(function (x) { var t = nombres ? '💊 ' + x.m.nombre + ', ' + x.m.dosis : '💊 Mi medicina';
          return '<a class="btn2 ms-gcal" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(t) + '&dates=' + sello(x.dias[0], x.hora) + '/' + sello(x.dias[0], x.hora, 10) + (x.dias.length > 1 ? '&recur=' + encodeURIComponent('RRULE:FREQ=DAILY;COUNT=' + x.dias.length) : '') + '">' + esc(x.hora + ' · ' + x.m.nombre) + ' (' + x.dias.length + (x.dias.length === 1 ? ' día' : ' días') + ')</a>'; }).join('')
        + '<button type="button" class="btn" data-ics>Otro calendario: bajar archivo</button>' : '<p class="nota">No hay tomas futuras.</p>'));
    $('#msNom').onchange = abrirCalendario; }
  function ics(nombres) { var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Max Salud//ES'];
    series().forEach(function (x) { var t = (nombres ? x.m.nombre + ', ' + x.m.dosis : 'Mi medicina').replace(/([\\;,])/g, '\\$1');
      L.push('BEGIN:VEVENT', 'UID:' + x.m.id + '-' + x.hora.replace(':', '') + '@maxsalud', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + sello(x.dias[0], x.hora), 'DURATION:PT10M');
      if (x.dias.length > 1) L.push('RRULE:FREQ=DAILY;COUNT=' + x.dias.length);
      L.push('SUMMARY:' + t, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'); });
    L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n'; }
  function bajarIcs() { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics($('#msNom').checked)], { type: 'text/calendar' })); a.download = 'mis-medicinas.ics'; document.body.appendChild(a); a.click(); a.remove(); }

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
    if (hay) h += '<button type="button" class="btn ms-oir" data-oir>🔊 Escuchar mi día</button><button type="button" class="btn ms-oir ms-mic" data-mic>🎤 Háblale a Max</button><button type="button" class="ms-escribir" data-escribir>✍️ o escríbele</button>';
    if (!hay) h += '<div class="ms-toca"><h2>Aún no tienes receta</h2><p>Abre el enlace que te envió tu médico o escanea su código QR con la cámara.</p></div>';
    else if (debe.length) {
      var tarde = debe.filter(function (x) { return min(hm) - min(x.hora) > 60; }), ya = debe.filter(function (x) { return tarde.indexOf(x) < 0; });
      h += ya.map(function (x) { return '<div class="ms-toca ya"><small>⏰ Es hora · ' + x.hora + '</small><h2>' + esc(linea(x.m)) + '</h2>' + (x.m.ind ? '<p>' + esc(x.m.ind) + '</p>' : '') + tomarBoton(x, '✅ Ya la tomé') + '<button type="button" class="btn2" data-luego="' + esc(x.r.id) + '">' + (pospuesta(x) ? '⏰ Te vuelvo a avisar a las ' + hmDe(min(hm) + Math.ceil((pospuesta(x) - ahora.getTime()) / 60000)) : '⏰ Recuérdame en 10 minutos') + '</button></div>'; }).join('');
      if (tarde.length) h += '<div class="ms-toca ms-atras"><h2>' + (tarde.length === 1 ? 'Tienes 1 toma sin marcar' : 'Tienes ' + tarde.length + ' tomas sin marcar') + '</h2>' + tarde.map(function (x) { return '<div class="ms-fila"><span><b>' + x.hora + '</b> ' + esc(linea(x.m)) + '</span>' + tomarBoton(x, 'Ya la tomé') + '</div>'; }).join('') + '<p>Si no sabes qué hacer con una toma atrasada, pregunta a tu médico.</p></div>';
    }
    else if (sig) h += '<div class="ms-toca"><small>Siguiente toma</small><h2><span class="ms-hora">' + sig.hora + '</span> ' + esc(linea(sig.m)) + '</h2>' + (sig.m.ind ? '<p>' + esc(sig.m.ind) + '</p>' : '') + '</div>';
    else { var man = new Date(ahora); man.setDate(man.getDate() + 1); var p = vigentes(S, man)[0];
      h += '<div class="ms-toca"><h2>Por hoy ya no hay más tomas</h2>' + (p ? '<p>Mañana a las <b>' + p.hora + '</b>: ' + esc(linea(p.m)) + '</p>' : '') + '</div>'; }
    [['🌅 Mañana', '00:00', '12:00'], ['☀️ Tarde', '12:00', '19:00'], ['🌙 Noche', '19:00', '24:00']].forEach(function (f) {
      var T = L.filter(function (x) { return x.hora >= f[1] && x.hora < f[2]; }); if (!T.length) return;
      h += '<h3>' + f[0] + '</h3><ul class="ms-hoy">' + T.map(function (x) { var est = x.r.tomada ? '✅ Tomada' : x.hora <= hm ? '⚠️ Sin marcar' : '🕒 Pendiente';
        return '<li class="' + (x.r.tomada ? 'ok' : '') + '"><b>' + x.hora + '</b><span><strong>' + esc(linea(x.m)) + '</strong>' + (x.m.ind ? '<small>' + esc(x.m.ind) + '</small>' : '') + '<small>' + est + '</small></span></li>'; }).join('') + '</ul>';
    });
    if (hay) h += '<button type="button" class="btn2" data-calendario>📅 Poner alarmas en mi calendario</button>';
    h += (hay ? '<button type="button" class="btn2" data-lista>💊 Mis medicinas</button>' : '<button type="button" class="btn" data-pegar>📋 Pegar enlace de receta</button><button type="button" class="btn2" data-nueva>✍️ Anotar una medicina</button>')
      + (hay ? '<button type="button" class="btn2" data-pegar>📋 Pegar otra receta</button>' : '')
      + '<p class="ms-pie">Soy Max, un asistente automático de recetas, no una persona. ' + AVISO + ' Solo aviso con la app abierta.</p><p class="ms-pie"><a href="medico.html" target="_blank" rel="noopener">🩺 Prueba: pantalla del médico</a></p>';
    if (c.dataset.v !== h) { c.dataset.v = h; c.innerHTML = h; botonOir(); }
    var ahoraToca = debe.filter(function (x) { return min(hm) - min(x.hora) <= 60 && !pospuesta(x); }), clave = ahoraToca.map(function (x) { return x.r.id; }).join();
    if (clave && !document.hidden && (clave !== c.dataset.debe || ahora.getTime() - (+c.dataset.dicho || 0) >= 300000)) {
      c.dataset.debe = clave; c.dataset.dicho = ahora.getTime();
      decirPartes(['Es hora de tu medicina.'].concat(ahoraToca.map(function (x) { return med(x) + (x.m.ind ? '. ' + x.m.ind : '') + '.'; }), ['Cuando la tomes, toca: ya la tomé.']));
    }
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
  function med(x) { return x.m.nombre + ', ' + x.m.dosis; }
  function pospuesta(x) { var t = (H.S().luego || {})[F.iso(new Date()) + '|' + x.r.id]; return t && t > Date.now() ? t : 0; }
  function posponer(L) { var S = H.S(), t = Date.now() + 600000; S.luego = {}; L.forEach(function (x) { S.luego[F.iso(new Date()) + '|' + x.r.id] = t; }); H.guardar(); var c = $('#msInicio'); c.dataset.debe = ''; pintarInicio();
    return ['Bien, te vuelvo a avisar en diez minutos, con la aplicación abierta.']; }
  function tomarBoton(x, t) { return '<button type="button" class="btn" data-tomar="' + esc(x.r.id) + '">' + t + '</button>'; }
  /* como hablaría una persona: «las dos de la tarde», «paracetamol» */
  var NUM = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
  function decirHora(h) { var a = +h.slice(0, 2), m = +h.slice(3); if (h === '12:00') return 'el mediodía'; if (h === '00:00') return 'la medianoche';
    var t = (a % 12 === 1 ? 'la ' : 'las ') + NUM[a % 12] + (m === 30 ? ' y media' : m === 15 ? ' y cuarto' : m ? ' y ' + ({ 5: 'cinco', 10: 'diez', 20: 'veinte', 25: 'veinticinco' }[m] || m) : '');
    return t + (a < 12 ? ' de la mañana' : a < 19 ? ' de la tarde' : ' de la noche'); }
  function corto(x) { return x.m.nombre.replace(/\s*\d[\d.,]*\s*(mg|g|ml|mcg|ui|%)(?![a-z])/gi, '').trim() || x.m.nombre; }
  function juntar(L) { return L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1]; }
  function aLa(h) { var t = decirHora(h); return /^el /.test(t) ? 'al ' + t.slice(3) : 'a ' + t; }
  var CUANTAS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
  function relato() {
    var S = H.S(), ahora = new Date(), hm = F.pad(ahora.getHours()) + ':' + F.pad(ahora.getMinutes()), n = (S.cfg && S.cfg.nombre) || '';
    if (!(S.meds || []).length) return ['Hola' + (n ? ' ' + n : '') + '.', 'Soy Max, un asistente automático, no una persona.', 'Abre el enlace o escanea el código de tu receta.'];
    var L = vigentes(S, ahora).filter(function (x) { return !x.previa; }), falta = L.filter(function (x) { return !x.r.tomada; });
    var atras = falta.filter(function (x) { return min(hm) - min(x.hora) > 60; }), ya_ = falta.filter(function (x) { return x.hora <= hm && atras.indexOf(x) < 0; }), luego = falta.filter(function (x) { return x.hora > hm; });
    var P = [(n ? n : 'Hola') + ','];
    if (!falta.length) { var man = new Date(ahora); man.setDate(man.getDate() + 1); var p = vigentes(S, man)[0]; return [P[0] + ' por hoy ya estás al día.'].concat(p ? ['Mañana empiezas con ' + corto(p) + ', ' + aLa(p.hora) + '.'] : []); }
    P = [];
    if (ya_.length) P.push((n ? n + ', ' : '') + 'ahora te toca ' + juntar(ya_.map(function (x) { return corto(x) + (x.m.dosis ? ', ' + x.m.dosis : ''); })) + '.' + (ya_.length === 1 && ya_[0].m.ind ? ' ' + ya_[0].m.ind.replace(/\.?\s*cantidad:.*$/i, '') + '.' : ''));
    if (atras.length) { P.push((n && !P.length ? n + ', ' : '') + 'tienes ' + (CUANTAS[atras.length] || atras.length) + (atras.length === 1 ? ' toma atrasada: ' : ' tomas atrasadas: ') + (atras.length > 4 ? 'míralas en la pantalla' : juntar(atras.map(function (x) { return corto(x) + ', de ' + decirHora(x.hora); }))) + '.');
      P.push(atras.length === 1 ? '¿Ya la tomaste?' : '¿Ya las tomaste?'); }
    if (luego.length) { var h = luego[0].hora, g_ = luego.filter(function (x) { return x.hora === h; });
      P.push((P.length ? 'Lo siguiente es ' : (n ? n + ', lo siguiente es ' : 'Lo siguiente es ')) + juntar(g_.map(corto)) + ', ' + aLa(h) + '.' + (g_.length === 1 && g_[0].m.ind && !ya_.length ? ' ' + g_[0].m.ind.replace(/\.?\s*cantidad:.*$/i, '') + '.' : '')); }
    preguntado = atras.length > 0;
    return P;
  }
  var preguntado = false;
  var turno = 0, contando = false, oyendo = false, ultimoRelato = [], marcadas = [];
  function decirPartes(P, luego) {
    var v = g.AsisVoz, mio = ++turno, i = 0; contando = true; botonOir();
    (function sigue() {
      if (mio !== turno) return;
      if (i >= P.length) { contando = false; botonOir(); if (luego) luego(); return; }
      var t = P[i++]; globo(t);
      var s = $('#msMax svg'); if (s) { s.classList.add('saluda'); setTimeout(function () { s.classList.remove('saluda'); }, 2600); }
      if (v && H.S().cfg.voz !== 'no') v.hablar(t, sigue); else setTimeout(sigue, 2500);
    })();
  }
  function callar() { turno++; contando = false; if (g.AsisVoz) g.AsisVoz.callar(); botonOir(); }
  function botonOir() { var b = document.querySelector('[data-oir]'); if (b) b.textContent = contando ? '⏹ Callar' : '🔊 Escuchar mi día'; var m = document.querySelector('.ms-mic'); if (m) m.textContent = oyendo ? '🟢 Te escucho…' : '🎤 Háblale a Max'; }
  function hablarMax() { decirPartes(ultimoRelato = relato()); }

  /* ---------- Háblale: preguntas sobre la receta (sin IA; nunca aconseja) ---------- */
  function plano(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function hoyL() { return vigentes(H.S(), new Date()).filter(function (x) { return !x.previa; }); }
  function horaYa() { var a = new Date(); return F.pad(a.getHours()) + ':' + F.pad(a.getMinutes()); }
  /* cómo habla la gente y cómo oye el micrófono (como en Max, solo lo de recetas) */
  var ARREGLOS = [[/\bq\b/g, 'que'], [/\b(xq|pq)\b/g, 'porque'], [/\bkiero\b/g, 'quiero'], [/\bmnn\b/g, 'manana'], [/\b(tmb|tb)\b/g, 'tambien'], [/\bpasti(a|ya|lla)(s?)\b/g, 'pastilla$2'], [/\bpastias\b/g, 'pastillas'], [/\bdot(or|ora)\b/g, 'doct$1'], [/\b(medecina|medesina|medisina)(s?)\b/g, 'medicina$2'], [/\brecta\b/g, 'receta'], [/\bhoy (en el )?dia\b/g, 'hoy'], [/\bnomas\b/g, ''],
    [/\b(por favor|porfa|porfis|plis)\b/g, ''], [/^((oye|oiga|ve|mira|mija|mijo|ya pues|pues|bueno|este|hey|ey|oe|a ver|max|maxito|doctor|disculpa|una pregunta) )+/g, ''], [/( (pues|max|maxito|ve|ps))+$/g, '']];
  function limpiar(t) { var n = plano(t); ARREGLOS.forEach(function (a) { n = n.replace(a[0], a[1]).replace(/\s+/g, ' ').trim(); }); return n; }
  /* dos palabras casi iguales: el micrófono escribe «metronidasol», «flucanazol» */
  function casi(a, b) { if (a === b) return true; if (b.length < 6 || Math.abs(a.length - b.length) > 2) return false;
    var f = [], i, k; for (k = 0; k <= b.length; k++) f[k] = k;
    for (i = 1; i <= a.length; i++) { var ant = f[0]; f[0] = i; for (k = 1; k <= b.length; k++) { var t = f[k]; f[k] = Math.min(f[k] + 1, f[k - 1] + 1, ant + (a[i - 1] === b[k - 1] ? 0 : 1)); ant = t; } }
    return f[b.length] <= (b.length >= 9 ? 2 : 1); }
  var FORMAS = ['tableta', 'capsula', 'ovulo', 'crema', 'jarabe', 'gotas', 'inyeccion', 'sobre', 'parche', 'spray', 'inhalador', 'unguento', 'supositorio'];
  function nombrada(n) {
    var W = n.split(' '), M = H.S().meds || [];
    var porNombre = M.filter(function (m) { return plano(m.nombre).split(' ').some(function (w) { return w.length > 3 && FORMAS.indexOf(w) < 0 && W.some(function (x) { return casi(x, w); }); }); });
    if (porNombre.length) return porNombre;
    /* «la crema», «el óvulo», «la cápsula» */
    var f = FORMAS.filter(function (x) { return new RegExp('\\b' + x + 's?\\b').test(n); });
    if (!f.length) return [];
    return M.filter(function (m) { var d = plano(m.nombre + ' ' + m.dosis); return f.some(function (x) { return d.indexOf(x) >= 0; }); });
  }
  function fechaFin(m) { var d = new Date(m.desde + 'T12:00:00'); d.setDate(d.getDate() + m.dias - 1); return d; }
  function diaTxt(d) { return d.getDate() + ' de ' + F.MESES[d.getMonth()]; }
  function horasTxt(m) { return m.cada ? 'cada ' + m.cada + ' horas' : 'a las ' + m.horas.join(' y a las '); }
  function fichaMed(m) { return m.nombre + ', ' + m.dosis + (m.via ? ', ' + m.via : '') + ', ' + horasTxt(m) + (m.dias ? ', hasta el ' + diaTxt(fechaFin(m)) : '') + '.' + (m.ind ? ' ' + m.ind + '.' : ''); }
  function duracion(m) { if (!m.dias) return m.nombre + ': tu receta no dice hasta cuándo. Pregúntale a tu médico.';
    var q = Math.round((fechaFin(m).getTime() - new Date(F.iso(new Date()) + 'T12:00:00').getTime()) / 86400000);
    return m.nombre + ': son ' + m.dias + (m.dias === 1 ? ' día' : ' días') + ', hasta el ' + diaTxt(fechaFin(m)) + '. ' + (q < 0 ? 'Ya terminó.' : q === 0 ? 'Hoy es el último día.' : q === 1 ? 'Te queda 1 día después de hoy.' : 'Te quedan ' + q + ' días después de hoy.'); }
  function listar(L, titulo, nada) { return L.length ? [titulo].concat(L.map(function (x) { return 'A las ' + x.hora + ': ' + med(x) + (x.r.tomada ? ', ya tomada' : '') + '.'; })) : [nada]; }
  function anotar(L) { L.forEach(function (x) { marcar(H.S(), x.r.id); }); marcadas = L.map(function (x) { return x.r.id; }); H.guardar(); pintarInicio();
    return ['Anotado como tomada: ' + L.map(med).join('; ') + '.', 'Si me equivoqué, dime: deshacer.']; }
  var foco = [], esperaCual = false; /* de qué medicina veníamos hablando */
  function semana() { var S = H.S(), t = 0, h = 0, i, d, ahora = new Date();
    for (i = 0; i < 7; i++) { d = new Date(ahora); d.setDate(d.getDate() - i); vigentes(S, d).forEach(function (x) { if (x.previa || fecha_(x) > ahora.getTime()) { if (!x.r.tomada) return; } t++; if (marcadaEn(S, x)) h++; }); }
    return t ? ['En los últimos siete días marcaste ' + h + ' de ' + t + ' tomas.'] : ['Todavía no tengo tomas para contar.']; }
  function fecha_(x) { return new Date(x.dia + 'T' + x.hora + ':00').getTime(); }
  function marcadaEn(S, x) { return !!(S.tomas && S.tomas[x.dia + '|' + x.r.id]); }
  function sinEntender() { return ['No te entendí.', 'Puedes preguntarme: qué tengo ahora, qué me toca después, hasta cuándo es, o explícame mi receta.']; }
  /* devuelve {p: frases, fin: dejar de escuchar, no: no entendió} */
  function entender(texto) {
    var n = limpiar(texto), S = H.S(), meds = nombrada(n), L = hoyL(), ya = horaYa(), debe = L.filter(function (x) { return !x.r.tomada && x.hora <= ya; }), antes = foco, eraCual = esperaCual;
    function r(p, fin) { return { p: p, fin: !!fin }; }
    esperaCual = false;
    var trasPregunta = preguntado; preguntado = false;
    if (trasPregunta && /^(si|sii|claro|ya|si ya|aja|correcto)( (la|las|lo|los))?( (tome|tomamos))?$/.test(n)) { var at = debe.filter(function (x) { return min(ya) - min(x.hora) > 60; }); if (at.length === 1) return r(anotar(at)); if (at.length) { esperaCual = true; return r(['¿Cuáles? Di «todas» o el nombre.']); } }
    if (trasPregunta && /^(no|todavia no|aun no|no todavia)$/.test(n)) return r(['Está bien, no las marco. Si no sabes qué hacer con una atrasada, pregunta a tu médico.']);
    if (/(en (10|diez) minutos|en un (rato|momento|ratito)|mas tarde (la )?(tomo|avisame|recuerdame)|recuerdame(lo)? (mas tarde|despues|luego)|avisame (mas tarde|despues|luego)|posponlo|posponer|pospon)/.test(n)) { var pp = debe.filter(function (x) { return min(ya) - min(x.hora) <= 60; }); return r(pp.length ? posponer(pp) : ['Ahora no tienes ninguna toma para posponer.']); }
    if (/(como (voy|he ido|me fue)|mi (avance|historial|progreso)|esta semana|cumpli)/.test(n)) return r(semana());
    if (/^(no|no gracias|ya no|nada)$/.test(n)) return r(['Está bien. Aquí estoy si necesitas.']);
    if (!n) return { p: ['No te escuché bien.'], no: true };
    /* primero lo urgente */
    if (/(no puedo respirar|me ahogo|desmay|convulsi|dolor (fuerte )?(de|en el) pecho|me intoxi|sobredosis|tome de mas|todas las pastillas|toda la caja|todo el frasco|de golpe|alergi|hinch|ronchas|^me tome todas$)/.test(n)) return r(['Eso puede ser urgente. Llama ya al 911 o ve a emergencias, y avisa a tu médico.'], true);
    if (n.split(' ').length < 6 && /\b(gracias|chao|chau|adios|callate|silencio|eso es todo|eso seria todo|nada mas|ya nada|hasta luego|hasta manana|nos vemos)\b/.test(n)) return r(['Con gusto. Toca el micrófono cuando me necesites.'], true);
    if (/^(para|basta|detente|stop|ya)$/.test(n)) return r([], true);
    /* lo que no puede contestar */
    if (/(para que (es|sirve|me|son|la|lo)|que hace|puedo (tomar|mezclar|dejar|suspender|cambiar|partir|beber|comer|manejar|tener)|puedo .*(junto|con alcohol|embaraz)|que pasa si|debo (dejar|suspender|tomar otra)|doble|me olvide|se me (paso|olvido)|me (duele|siento|cayo|dio|arde|pica)|mareo|nausea|vomit|fiebre|efectos|contraindic|embaraz|alcohol|cerveza|otra medicina|es (bueno|malo|fuerte)|cambia(r|me)? de )/.test(n)) return r(['Eso no te lo puedo decir: solo recuerdo tu receta. Pregúntale a tu médico o farmacéutico.']);
    if (/^(deshacer|deshaz|desmarca|me equivoque|quita(r)? eso|no era|borra eso)/.test(n)) { if (!marcadas.length) return r(['No tengo nada que deshacer.']);
      var d = F.iso(new Date()); marcadas.forEach(function (id) { delete S.tomas[d + '|' + id]; }); marcadas = []; H.guardar(); pintarInicio(); return r(['Listo, lo dejé sin marcar.']); }
    if (/(\bno\b|todavia|aun)[a-z ]{0,20}\b(tome|tomado|puse|puesto|aplique|aplicado)\b/.test(n) || /todavia no\b/.test(n)) return r(['Está bien, no la marco.'].concat(listar(debe, 'Sigue sin marcar:', 'No tienes tomas atrasadas.')));
    if (!(S.meds || []).length) return r(['Todavía no tienes receta. Abre el enlace o escanea el código que te dio tu médico.']);
    if (meds.length) foco = meds;
    var sigo = !meds.length && antes.length && (/^(y |a que hora|hasta cuando|cuant|como (se|la|lo|me)|cada cuanto|esa|ese)/.test(n) || /\b(esa|ese|la misma|el mismo)\b/.test(n));
    var sobre = meds.length ? meds : sigo ? antes : [];
    var pregunta = /^(y )?(que|cual|cuales|cuando|a que|como|cuant|ya me toca|me falta|dime|tengo)/.test(n) || /\?/.test(texto) || /^(ya )?(me )?(la )?tome hoy$/.test(n);
    if (/\b(tome|puse|aplique)\b/.test(n) && pregunta) { var T = L.filter(function (x) { return !sobre.length || sobre.indexOf(x.m) >= 0; }); return r(T.length ? ['Hoy:'].concat(T.map(function (x) { return med(x) + ' de las ' + x.hora + ': ' + (x.r.tomada ? 'ya la marcaste.' : 'sin marcar.'); })) : ['Hoy no te toca esa.']); }
    var tomo = /\b(ya( (la|lo|las|los|me|le))* (tome|tomado|puse|puesto|aplique|aplicado)|ya tome|me (la |el |los |las )?(tome|puse|aplique)|acabo de (tomar|poner|aplicar)\w*|marca(la|lo|r)?)\b/.test(n) || /^(listo|hecho|ya esta|ya)( (ya|esta|listo))+$/.test(n) || /^(listo|hecho)$/.test(n) || (eraCual && (meds.length || /\btodas\b/.test(n)));
    if (!pregunta && tomo) {
      var c = sobre.length ? debe.filter(function (x) { return sobre.indexOf(x.m) >= 0; }) : debe;
      if (!c.length) return r(['No tienes ninguna toma pendiente de esa hora para marcar.']);
      var distintas = c.map(function (x) { return x.m.nombre; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (/\btodas\b/.test(n)) return r(anotar(c));
      if (distintas.length > 1) { esperaCual = true; return r(['¿Cuál tomaste? Tienes pendientes: ' + distintas.join(', ') + '.']); }
      return r(anotar([c[c.length - 1]]));
    }
    if (/\b(repite|repetir|repiteme|otra vez|como dijiste|no oi|no escuche|mas despacio)\b/.test(n)) return r(ultimoRelato.length ? ultimoRelato : relato());
    if (/(cambia|mueve|pon)(me|la|lo)? (la )?hora|recuerdame|avisame|pon(me)? (una )?alarma/.test(n)) return r(['Yo aviso a las horas de tu receta, con la aplicación abierta. Para otra hora usa la alarma de tu teléfono y confírmalo con tu médico.']);
    var todo = sobre.length ? sobre : S.meds;
    if (/(hasta cuando|cuantos dias|cuanto tiempo|cuando (termino|acabo|se acaba)|termina|cuanto(s)? (me )?(falta|queda)n? (de )?(tratamiento|dias))/.test(n)) return r(todo.map(duracion));
    if (/(cuantas|cuantos) (pastillas|tabletas|capsulas|ovulos|tubos|cajas)|que cantidad|cantidad|cuant[ao]s? (tengo que )?comprar/.test(n)) return r(todo.map(function (m) { var q = /cantidad:?\s*([^.]+)/i.exec(m.ind || ''); return m.nombre + ': ' + (q ? q[1] + '.' : 'tu receta no dice la cantidad total.'); }));
    if (/(cuanto (tomo|me tomo|debo tomar|tengo que tomar|me pongo)|que dosis|cada cuanto|cuantas veces|como (se |la |lo |me )?(tomo|toma|pongo|pone|aplico|aplica|uso|usa)|con comida|en ayunas|antes o despues)/.test(n)) return r(todo.map(fichaMed));
    var franja = /(de|en|por) la manana/.test(n) ? ['00:00', '12:00', 'En la mañana:'] : /\btarde\b/.test(n) && !/mas tarde/.test(n) ? ['12:00', '19:00', 'En la tarde:'] : /noche|dormir|acostarme/.test(n) ? ['19:00', '24:00', 'En la noche:'] : null;
    var man = /pasado manana/.test(n) ? 2 : /\bmanana\b/.test(n) && !/(de|en|por) la manana/.test(n) ? 1 : 0;
    function filtrar(T) { return T.filter(function (x) { return (!franja || (x.hora >= franja[0] && x.hora < franja[1])) && (!sobre.length || sobre.indexOf(x.m) >= 0); }); }
    if (man) { var dm = new Date(); dm.setDate(dm.getDate() + man); var nom = man === 2 ? 'Pasado mañana' : 'Mañana'; return r(listar(filtrar(vigentes(S, dm)), nom + ' tienes:', nom + ' no tienes esas tomas.')); }
    if (franja) return r(listar(filtrar(L), franja[2], 'No tienes tomas en ese horario hoy.'));
    var sig = L.filter(function (x) { return !x.r.tomada && x.hora > ya && (!sobre.length || sobre.indexOf(x.m) >= 0); });
    if (/(cuanto (falta|rato)|en cuanto tiempo|falta mucho)/.test(n)) { if (!sig.length) return r(['Por hoy ya no tienes más tomas.']); var q = min(sig[0].hora) - min(ya), h = Math.floor(q / 60), mm = q % 60; return r(['Faltan ' + (h ? h + (h === 1 ? ' hora' : ' horas') + (mm ? ' y ' : '') : '') + (mm || !h ? mm + ' minutos' : '') + ' para ' + med(sig[0]) + ', a las ' + sig[0].hora + '.']); }
    if (/(siguiente|proxim[ao]|que sigue|que viene|despues|mas tarde|a que hora|ya me toca|cuando me toca|cuando (la |lo )?(tomo|pongo|toca))/.test(n)) { if (sobre.length && !sig.length) return r(sobre.map(fichaMed)); return r(listar(sig.filter(function (x) { return x.hora === sig[0].hora; }), 'Lo siguiente:', 'Por hoy ya no tienes más tomas.')); }
    if (/(ahora|ahorita|en este momento|ya mismo)/.test(n)) return r(listar(debe, 'Ahora tienes sin marcar:', 'Ahora no tienes nada pendiente.' + (sig[0] ? ' Lo siguiente es a las ' + sig[0].hora + ': ' + med(sig[0]) + '.' : '')));
    if (/(falta|pendiente|sin marcar|no (he )?marcad|atrasad|debo)/.test(n)) return r(listar(filtrar(L.filter(function (x) { return !x.r.tomada; })), 'Te falta:', 'No te falta ninguna hoy.'));
    if (sobre.length) return r(sobre.map(fichaMed));
    if (/(explica|receta|organiza|mis medicinas|mis pastillas|mis remedios|que medicinas|que (estoy )?tomando|todas las medicinas|medicamentos|tratamiento)/.test(n)) return r(['Tu receta tiene ' + S.meds.length + (S.meds.length === 1 ? ' medicina.' : ' medicinas.')].concat(S.meds.map(fichaMed)));
    if (/(que mas|que tengo|que (me )?toca|que (debo|tengo que) (tomar|poner|hacer)|que tomo|me toca|mi dia|hoy|resumen|recuerd|hola|buen(os|as)|dime|cuentame|ayudame)/.test(n)) return r(relato());
    if (/(quien eres|como te llamas|eres (una )?persona)/.test(n)) return r(['Soy Max, un asistente automático de recetas, no una persona.']);
    if (/(que (puedes|sabes) hacer|ayuda|como te hablo)/.test(n)) return r(['Te digo qué te toca, a qué hora, hasta cuándo es, y anoto lo que ya tomaste.']);
    return { p: sinEntender(), no: true };
  }
  /* el micrófono da varias versiones de lo que oyó: se usa la primera que se entienda (sin marcar nada con las de repuesto) */
  function elegir(alts) { var W = function (t) { var n = limpiar(t); return nombrada(n).length || /(hora|toca|tengo|receta|manana|noche|tarde|cuando|tome|gracias|repite|sigue)/.test(n); }; return W(alts[0]) ? alts[0] : alts.filter(W)[0] || alts[0]; }
  function atender(texto, porVoz) { var x = entender(texto); noOi = x.no ? noOi + 1 : 0; decirPartes(x.p, porVoz && !x.fin && noOi < 2 ? function () { oir(true); } : null); }
  var noOi = 0;
  function oir(sigue) {
    var v = g.AsisVoz; if (!v || (sigue && (document.hidden || v.IOS))) return;
    if (!sigue) callar();
    v.escuchar({ callado: !!sigue,
      estado: function (t) { oyendo = t === 'oye' || t === 'parcial'; botonOir();
        if (t === 'oye') globo('🟢 Te escucho… pregúntame');
        else if (t === 'permiso') globo('Permite el micrófono para poder escucharte.');
        else if (t === 'teclado' && !sigue) escribir(); },
      final: function (t, alts) { oyendo = false; botonOir(); atender(elegir(alts && alts.length ? alts : [t]), true); },
      nada: function (m) { oyendo = false; botonOir(); if (m !== 'permiso' && m !== 'sin-microfono') globo('Toca 🎤 cuando quieras preguntarme.'); } });
  }
  function escribir() {
    caja('✍️ Pregúntame', '<form class="form" id="msPre" autocomplete="off" novalidate><label for="mQ">Tu pregunta</label><input id="mQ" placeholder="¿Qué me toca después?"><button class="btn" type="submit">Preguntar</button></form>');
    $('#msPre').onsubmit = function (e) { e.preventDefault(); var t = $('#mQ').value; cerrar(); atender(t, false); };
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
    if (b.dataset.tomar) { marcar(H.S(), b.dataset.tomar); H.guardar(); pintarInicio(); decirPartes(['Muy bien, anotado.']); return; }
    if (b.dataset.luego) { decirPartes(posponer(hoyL().filter(function (x) { return x.r.id === b.dataset.luego; }))); return; }
    if (b.hasAttribute('data-calendario')) { abrirCalendario(); return; }
    if (b.hasAttribute('data-ics')) { bajarIcs(); return; }
    if (b.hasAttribute('data-mic')) { oir(false); return; }
    if (b.hasAttribute('data-escribir')) { escribir(); return; }
    if (b.hasAttribute('data-oir')) { if (contando) callar(); else hablarMax(); return; }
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
  g.MaxSalud = { ics: ics, series: series, entender: function (t) { return entender(t); }, AVISO: AVISO, CONSENTIMIENTO: '1.0-borrador', tomas: tomas, delDia: delDia, marcar: marcar, revisar: revisar, leerReceta: leerReceta, abrir: abrirLista, cerrar: cerrar, pintar: pintarInicio,
    iniciar: function (h) { H = h; $('#ms').onclick = clic; var c = $('#msInicio'); if (c) { c.onclick = clic; pintarInicio(); ponerMax(); setInterval(pintarInicio, 5000); document.addEventListener('visibilitychange', pintarInicio); } setTimeout(mostrarPendiente, 600); } };
})(window);
