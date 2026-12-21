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
    if (hay) h += '<button type="button" class="btn ms-oir" data-oir>🔊 Escuchar mi día</button><button type="button" class="btn ms-oir ms-mic" data-mic>🎤 Háblale a Max</button><button type="button" class="ms-escribir" data-escribir>✍️ o escríbele</button>';
    if (!hay) h += '<div class="ms-toca"><h2>Aún no tienes receta</h2><p>Abre el enlace que te envió tu médico o escanea su código QR con la cámara.</p></div>';
    else if (debe.length) {
      var tarde = debe.filter(function (x) { return min(hm) - min(x.hora) > 60; }), ya = debe.filter(function (x) { return tarde.indexOf(x) < 0; });
      h += ya.map(function (x) { return '<div class="ms-toca ya"><small>⏰ Es hora · ' + x.hora + '</small><h2>' + esc(linea(x.m)) + '</h2>' + (x.m.ind ? '<p>' + esc(x.m.ind) + '</p>' : '') + tomarBoton(x, '✅ Ya la tomé') + '</div>'; }).join('');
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
    h += (hay ? '<button type="button" class="btn2" data-lista>💊 Mis medicinas</button>' : '<button type="button" class="btn" data-pegar>📋 Pegar enlace de receta</button><button type="button" class="btn2" data-nueva>✍️ Anotar una medicina</button>')
      + (hay ? '<button type="button" class="btn2" data-pegar>📋 Pegar otra receta</button>' : '')
      + '<p class="ms-pie">Soy Max, un asistente automático de recetas, no una persona. ' + AVISO + ' Solo aviso con la app abierta.</p><p class="ms-pie"><a href="medico.html" target="_blank" rel="noopener">🩺 Prueba: pantalla del médico</a></p>';
    if (c.dataset.v !== h) { c.dataset.v = h; c.innerHTML = h; botonOir(); }
    var ahoraToca = debe.filter(function (x) { return min(hm) - min(x.hora) <= 60; }), clave = ahoraToca.map(function (x) { return x.r.id; }).join();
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
  function tomarBoton(x, t) { return '<button type="button" class="btn" data-tomar="' + esc(x.r.id) + '">' + t + '</button>'; }
  /* lo que Max cuenta: una frase por vez, para que el teléfono no corte la voz */
  function relato() {
    var S = H.S(), ahora = new Date(), hm = F.pad(ahora.getHours()) + ':' + F.pad(ahora.getMinutes()), n = (S.cfg && S.cfg.nombre) || '';
    var P = ['Hola' + (n ? ' ' + n : '') + '.'];
    if (!(S.meds || []).length) return P.concat(['Soy Max, un asistente automático, no una persona.', 'Abre el enlace o escanea el código de tu receta.']);
    var L = vigentes(S, ahora).filter(function (x) { return !x.previa; }), falta = L.filter(function (x) { return !x.r.tomada; });
    var atras = falta.filter(function (x) { return x.hora <= hm; }), luego = falta.filter(function (x) { return x.hora > hm; });
    function con(x) { return 'A las ' + x.hora + ': ' + med(x) + (x.m.ind ? '. ' + x.m.ind : '') + '.'; }
    if (!falta.length) { var man = new Date(ahora); man.setDate(man.getDate() + 1); var p = vigentes(S, man)[0]; return P.concat(['Por hoy ya no tienes más tomas.'], p ? ['Mañana empiezas a las ' + p.hora + ': ' + med(p) + '.'] : []); }
    P.push(falta.length === 1 ? 'Hoy te falta una toma.' : 'Hoy te faltan ' + falta.length + ' tomas.');
    if (atras.length) P = P.concat(['Sin marcar:'], atras.map(con), ['Si ya la tomaste, márcala. Si no sabes qué hacer, pregunta a tu médico.']);
    if (luego.length) P = P.concat([atras.length ? 'Más tarde:' : 'Lo que viene:'], luego.map(con));
    return P;
  }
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
  function nombrada(n) { return (H.S().meds || []).filter(function (m) { return plano(m.nombre).split(' ').some(function (w) { return w.length > 3 && (' ' + n + ' ').indexOf(' ' + w + ' ') >= 0; }); }); }
  function fichaMed(m) {
    var h = m.cada ? 'cada ' + m.cada + ' horas' : 'a las ' + m.horas.join(' y a las ');
    var fin = m.dias ? ', hasta el ' + (function (d) { return d.getDate() + ' de ' + F.MESES[d.getMonth()]; })(new Date(new Date(m.desde + 'T12:00:00').getTime() + (m.dias - 1) * 86400000)) : '';
    return m.nombre + ', ' + m.dosis + (m.via ? ', ' + m.via : '') + ', ' + h + fin + '.' + (m.ind ? ' ' + m.ind + '.' : '');
  }
  function listar(L, titulo, nada) { return L.length ? [titulo].concat(L.map(function (x) { return 'A las ' + x.hora + ': ' + med(x) + (x.r.tomada ? ', ya tomada' : '') + '.'; })) : [nada]; }
  function anotar(L) { L.forEach(function (x) { marcar(H.S(), x.r.id); }); marcadas = L.map(function (x) { return x.r.id; }); H.guardar(); pintarInicio();
    return ['Anotado como tomada: ' + L.map(med).join('; ') + '.', 'Si me equivoqué, dime: deshacer.']; }
  /* devuelve {p: frases, fin: true si hay que dejar de escuchar} */
  function entender(texto) {
    var n = plano(texto), S = H.S(), meds = nombrada(n), L = hoyL(), ya = horaYa(), debe = L.filter(function (x) { return !x.r.tomada && x.hora <= ya; });
    function r(p, fin) { return { p: p, fin: !!fin }; }
    if (!n) return r(['No te escuché bien.']);
    if (/\b(gracias|chao|adios|callate|silencio|para|eso es todo|nada mas)\b$/.test(n) && n.split(' ').length < 5) return r(['Con gusto.'], true);
    if (/(no puedo respirar|me ahogo|desmay|convulsi|dolor (fuerte )?(de|en el) pecho|me intoxi|sobredosis|tome de mas|me tome todas|alergi|hinch)/.test(n)) return r(['Eso puede ser urgente. Llama ya al 911 o ve a emergencias, y avisa a tu médico.'], true);
    if (/(para que (es|sirve)|que hace|puedo (tomar|mezclar|dejar|suspender|cambiar|partir|beber)|doble|me olvide|se me (paso|olvido)|me (duele|siento|cayo)|efectos|embaraz|alcohol|otra medicina)/.test(n)) return r(['Eso no te lo puedo decir: solo recuerdo tu receta. Pregúntale a tu médico o farmacéutico.']);
    if (/^(deshacer|deshaz|me equivoque|quita(r)? eso|no era)/.test(n)) { if (!marcadas.length) return r(['No tengo nada que deshacer.']);
      var d = F.iso(new Date()); marcadas.forEach(function (id) { delete S.tomas[d + '|' + id]; }); marcadas = []; H.guardar(); pintarInicio(); return r(['Listo, lo dejé sin marcar.']); }
    if (/(\bno\b|todavia|aun)[a-z ]{0,20}\b(tome|tomado|puse|aplique)/.test(n)) return r(['Está bien, no la marco.'].concat(listar(debe, 'Sigue sin marcar:', 'No tienes tomas atrasadas.')));
    var pregunta = /^(que|cual|cuales|cuando|a que|como|cuant|ya me toca|me falta|dime|tengo)/.test(n) || /\?/.test(texto);
    if (!pregunta && /\b(ya (la |lo |me |las |los )?(tome|tomado|puse|aplique)|ya tome|listo ya|marca(la|r)?)\b/.test(n)) {
      var c = meds.length ? debe.filter(function (x) { return meds.indexOf(x.m) >= 0; }) : debe;
      if (!c.length) return r(['No tienes ninguna toma pendiente de esa hora para marcar.']);
      var distintas = c.map(function (x) { return x.m.nombre; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (/\btodas\b/.test(n)) return r(anotar(c));
      if (distintas.length > 1) return r(['¿Cuál tomaste? Tienes pendientes: ' + distintas.join(', ') + '.', 'Dime, por ejemplo: ya tomé ' + distintas[0] + '.']);
      return r(anotar([c[c.length - 1]]));
    }
    if (/\b(repite|repetir|otra vez|como dijiste)\b/.test(n)) return r(ultimoRelato.length ? ultimoRelato : relato());
    if (!(S.meds || []).length) return r(['Todavía no tienes receta. Abre el enlace o escanea el código que te dio tu médico.']);
    if (meds.length) return r([].concat.apply([], meds.map(function (m) { return [fichaMed(m)]; })));
    if (/(explica|mi receta|mis medicinas|que medicinas|que (estoy )?tomando|todas las medicinas|organiza)/.test(n)) return r(['Tu receta tiene ' + S.meds.length + (S.meds.length === 1 ? ' medicina.' : ' medicinas.')].concat(S.meds.map(fichaMed)));
    var franja = /(de|en|por) la manana/.test(n) ? ['00:00', '12:00', 'En la mañana:'] : /tarde/.test(n) && !/mas tarde/.test(n) ? ['12:00', '19:00', 'En la tarde:'] : /noche/.test(n) ? ['19:00', '24:00', 'En la noche:'] : null;
    var esManana = /\bmanana\b/.test(n) && !/(de|en|por) la manana/.test(n);
    if (esManana) { var man = new Date(); man.setDate(man.getDate() + 1); return r(listar(vigentes(S, man).filter(function (x) { return !franja || (x.hora >= franja[0] && x.hora < franja[1]); }), 'Mañana tienes:', 'Mañana no tienes tomas.')); }
    if (franja) return r(listar(L.filter(function (x) { return x.hora >= franja[0] && x.hora < franja[1]; }), franja[2], 'No tienes tomas en ese horario hoy.'));
    if (/(siguiente|proxima|que sigue|que viene|despues|mas tarde|a que hora|ya me toca)/.test(n)) { var sig = L.filter(function (x) { return !x.r.tomada && x.hora > ya; }), h = sig[0] && sig[0].hora; return r(listar(sig.filter(function (x) { return x.hora === h; }), 'Lo siguiente:', 'Por hoy ya no tienes más tomas.')); }
    if (/(falta|pendiente|sin marcar|atrasad)/.test(n)) return r(listar(L.filter(function (x) { return !x.r.tomada; }), 'Te falta:', 'No te falta ninguna hoy.'));
    if (/(que mas|que tengo|me toca|mi dia|hoy|resumen|recuerd|hola|buen(os|as))/.test(n)) return r(relato());
    return r(['No te entendí. Puedes preguntarme: qué tengo hoy, qué me toca después, o explícame mi receta.']);
  }
  function atender(texto, porVoz) { var x = entender(texto); decirPartes(x.p, porVoz && !x.fin ? function () { oir(true); } : null); }
  function oir(sigue) {
    var v = g.AsisVoz; if (!v || (sigue && (document.hidden || v.IOS))) return;
    if (!sigue) callar();
    v.escuchar({ callado: !!sigue,
      estado: function (t) { oyendo = t === 'oye' || t === 'parcial'; botonOir();
        if (t === 'oye') globo('🟢 Te escucho… pregúntame');
        else if (t === 'permiso') globo('Permite el micrófono para poder escucharte.');
        else if (t === 'teclado' && !sigue) escribir(); },
      final: function (t) { oyendo = false; botonOir(); atender(t, true); },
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
  g.MaxSalud = { entender: function (t) { return entender(t); }, AVISO: AVISO, CONSENTIMIENTO: '1.0-borrador', tomas: tomas, delDia: delDia, marcar: marcar, revisar: revisar, leerReceta: leerReceta, abrir: abrirLista, cerrar: cerrar, pintar: pintarInicio,
    iniciar: function (h) { H = h; $('#ms').onclick = clic; var c = $('#msInicio'); if (c) { c.onclick = clic; pintarInicio(); ponerMax(); setInterval(pintarInicio, 5000); document.addEventListener('visibilitychange', pintarInicio); } setTimeout(mostrarPendiente, 600); } };
})(window);
