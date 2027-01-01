/* Max Salud · medicinas con horario, receta por enlace y avisos de salud. RECUERDA, no receta: nunca cambia ni sugiere dosis. */
(function (g) {
  'use strict';
  var CADA = [4, 6, 8, 12, 24], AVISO = 'Max Salud no reemplaza la indicación de su médico ni la alarma de su teléfono.';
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
  /* cómo se usa cada medicamento, según su vía o su nombre; si no se sabe, «usar» (nunca se supone que se toma) */
  var VIAS = [
    ['ovulo', /ovulo|supositorio/, 'colocarse', '¿Ya se lo colocó?'],
    ['crema', /crema|unguento|\bgel\b|topic|pomada|parche|locion|\bcutane/, 'aplicarse', '¿Ya se la aplicó?'],
    ['inyeccion', /inyec|intramus|intraven|subcut|ampolla|\b(im|iv|sc)\b/, '', '¿Ya se la pusieron?'],
    ['inhalador', /inhal|puff|nebul/, 'usar', '¿Ya lo usó?'],
    ['gotas', /gota|oftal|otic|nasal/, 'ponerse', '¿Ya se las puso?'],
    ['oral', /\boral\b|\bvo\b|tableta|capsula|jarabe|comprimid|pastilla|gragea|sobre|sublingual/, 'tomar', '¿Ya la tomó?'],
    ['vaginal', /vaginal|rectal/, 'colocarse', '¿Ya se lo colocó?']
  ];
  function via(m) { var t = plano((m.via || '') + ' ' + (m.dosis || '') + ' ' + m.nombre); for (var i = 0; i < VIAS.length; i++) if (VIAS[i][1].test(t)) return VIAS[i]; return ['otra', null, 'usar', '¿Ya lo usó?']; }
  /* 1.21.0 · «solo si hay dolor», «en caso de fiebre»: no es obligatoria, no se reclama como atrasada */
  function siNec(m) { if (sinFreno('v121')) return false; var t = plano((m && m.ind) || ''); return /\b(si|cuando|en caso de|solo por|solo en) (hay |tiene |tenga |presenta |presente |siente |sienta |existe |aparece |es |fuera |sea )?(mucho |algun )?(dolor|fiebre|nausea\w*|vomito\w*|mareo\w*|picazon|tos|alergia|colico\w*|malestar|necesari[ao]|necesita|insomnio|ansiedad|diarrea|crisis)\b|\bprn\b|\b(segun|a) (necesidad|demanda)\b/.test(t) && !/\b(suspend\w*|dej\w+|pare|avis\w*|acud\w*|consult\w*|regres\w*|vuelva|llam\w*)\b/.test(t); }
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
  function marcar(S, id, hora, dia) { S.tomas = S.tomas || {}; var h = new Date(); S.tomas[(dia || F.iso(h)) + '|' + id] = hora || F.pad(h.getHours()) + ':' + F.pad(h.getMinutes()); }

  /* valida una medicina; devuelve {m} o {error} */
  function revisar(o) {
    var m = { nombre: txt(o.nombre, 60), dosis: txt(o.dosis, 40), via: txt(o.via, 30), ind: txt(o.ind, 160), desde: String(o.desde || ''), dias: o.dias === '' || o.dias == null ? 0 : Number(o.dias) };
    if (!m.nombre) return { error: 'Falta el nombre de la medicina.' };
    if (!m.dosis) return { error: 'Falta la dosis de ' + m.nombre + '.' };
    if (!esDia(m.desde)) return { error: 'Revise el día de inicio de ' + m.nombre + '.' };
    if (!(m.dias >= 0 && m.dias <= 366 && Math.floor(m.dias) === m.dias)) return { error: 'Revise cuántos días son ' + m.nombre + '.' };
    var cada = o.cada === '' || o.cada == null ? 0 : Number(o.cada), horas = o.horas || [];
    if (cada && horas.length) return { error: m.nombre + ': use «cada cuántas horas» o las horas fijas, no las dos.' };
    if (cada) { if (CADA.indexOf(cada) < 0) return { error: m.nombre + ': solo puedo cada 4, 6, 8, 12 o 24 horas. Para otro horario use la alarma de su teléfono y consulte a su médico.' };
      m.cada = cada; m.inicio = o.inicio || ''; if (m.inicio && !esHora(m.inicio)) return { error: 'Revise la hora de ' + m.nombre + '.' }; }
    else { if (!horas.length || horas.length > 8 || !horas.every(esHora)) return { error: m.nombre + ': escriba las horas así: 08:00, 20:00' }; m.horas = horas.filter(function (h, i) { return horas.indexOf(h) === i; }).sort(); }
    return { m: m };
  }

  /* ---------- receta por enlace: …/#receta=BASE64URL(JSON). Lo que va después de # no viaja al servidor ---------- */
  function leerReceta(cod) {
    try {
      if (!cod || cod.length > 12000) return { error: 'El enlace de la receta está incompleto o es muy largo.' };
      var b = atob(cod.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      var j = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(u));
      if (!j || j.tipo !== 'receta-inteligente' || j.v !== 1 || !Array.isArray(j.meds) || !j.meds.length || j.meds.length > 20) return { error: 'Este enlace no es una receta que yo entienda.' };
      var R = { id: txt(j.id, 40), vence: esDia(j.vence) ? j.vence : '', paciente: txt(j.paciente, 60), medico: txt(j.medico, 60), consultorio: txt(j.consultorio, 60), fecha: esDia(j.fecha) ? j.fecha : '', tel: telOk(j.tel), huella: huella(cod), meds: [] };
      for (var k = 0; k < j.meds.length; k++) {
        var x = j.meds[k] || {}, r = revisar({ nombre: x.n, dosis: x.d, via: x.via, ind: x.ind, cada: x.cada, horas: Array.isArray(x.horas) ? x.horas.map(String) : [], desde: x.desde || R.fecha, dias: x.dias });
        if (r.error) return { error: r.error }; if (x.cant != null && String(x.cant).trim() && !sinFreno('cant')) r.m.cant = txt(String(x.cant), 40); R.meds.push(r.m);
      }
      return { r: R };
    } catch (e) { return { error: 'No pude leer la receta. Pida el enlace otra vez.' }; }
  }
  /* enlace protegido. El QR del consultorio trae la clave y abre solo; el enlace enviado pide el código de 6 números */
  function abrirSegura(dato, clave) {
    function abrir(k, error) {
      g.MaxCandado.abrir(dato, k).then(function (t) {
        var j = JSON.parse(t), plano = g.MaxCandado.b64(new TextEncoder().encode(t)), x = leerReceta(plano);
        if (x.error) return error(x.error);
        if (!x.r.vence || x.r.vence < F.iso(new Date())) return error('Este enlace ya venció. Pida uno nuevo a su médico.');
        delete j.vence; x.r.huella = huella(JSON.stringify(j)); abrirReceta(x.r);
      }, function () { error('Ese código no abre esta receta. Revíselo; si es correcto, el enlace pudo llegar cortado: pida otro a su médico.'); });
    }
    if (clave) { caja('📋 Su receta', '<p class="nota">Abriendo su receta…</p>'); abrir(clave, function (t) { caja('📋 Su receta', '<p class="nota">' + esc(t) + '</p><button type="button" class="btn2" data-cerrar>Cerrar</button>'); }); return; }
    caja('🔒 Su receta', '<form class="form" id="msCla" autocomplete="off" novalidate><label for="mK">Escriba el código de 6 números que le dio su médico</label><input id="mK" inputmode="numeric" maxlength="7" autocomplete="one-time-code"><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">Ver mi receta</button></form>');
    function error(t) { var e = $('#msErr'); if (e) { e.textContent = t; e.hidden = false; } }
    $('#msCla').onsubmit = function (e) { e.preventDefault(); var k = $('#mK').value.replace(/\D/g, ''); if (k.length !== 6) return error('Son 6 números.'); abrir(k, error); };
  }
  function huella(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; }

  /* ---------- pantallas ---------- */
  function caja(titulo, html) { $('#msTit').textContent = titulo; $('#msCuerpo').innerHTML = html; $('#ms').hidden = false; $('#ms .d3caja').scrollTop = 0; }
  function cerrar() { $('#ms').hidden = true; }
  function diaBonito(d) { var a = d.split('-'); return +a[2] + ' de ' + F.MESES[a[1] - 1]; }
  /* ---------- 1.28.0 · las horas en palabras para el paciente («8:00 de la noche», no «20:00»). Freno: maxsalud_sin_v128 ---------- */
  function partesHora(h) { var H_ = +h.slice(0, 2); return [((H_ % 12) || 12) + ':' + h.slice(3, 5), H_ === 12 ? 'del mediodía' : H_ === 0 || H_ >= 19 ? 'de la noche' : H_ < 6 ? 'de la madrugada' : H_ < 12 ? 'de la mañana' : 'de la tarde']; }
  function horaClara(h) { return sinFreno('v128') ? h : partesHora(h).join(' '); }
  function aLaClara(h) { return (sinFreno('v128') || (+h.slice(0, 2) % 12) !== 1 ? 'a las ' : 'a la ') + horaClara(h); }
  function horaLista(h) { if (sinFreno('v128')) return h; var p = partesHora(h); return p[0] + '<small>' + p[1].replace(/^del? (la )?/, '') + '</small>'; }
  function vecesAlDia(m) { return m.cada ? 'Cada ' + m.cada + ' horas' : m.horas.length === 1 ? '1 vez al día' : m.horas.length + ' veces al día'; }
  function periodo(m) { var d = diaBonito(m.desde); return !m.dias ? 'Desde el ' + d + ' · sin fecha final' : m.dias === 1 ? 'Solo el ' + d + ' (1 día)' : 'Del ' + d + ' al ' + diaBonito(F.iso(fechaFin(m))) + ' (' + m.dias + ' días)'; }
  function horarioCaja(m) {
    if (sinFreno('v128')) return '<span>' + esc(horario(m)) + '</span>';
    var hs = m.cada ? (m.inicio ? [m.inicio] : []) : m.horas;
    return '<span class="ms-veces">' + esc(vecesAlDia(m) + (m.cada && m.inicio ? ', la primera:' : '')) + '</span>' + hs.map(function (h) { var i = +h.slice(0, 2); return '<span class="ms-cuando">' + (i >= 6 && i < 12 ? '🌅' : i >= 12 && i < 19 ? '☀️' : '🌙') + ' ' + esc(horaClara(h)) + '</span>'; }).join('') + '<span>' + esc(periodo(m)) + '</span>';
  }
  function horario(m) { if (!sinFreno('v128')) return vecesAlDia(m) + (m.cada ? (m.inicio ? ', la primera ' + aLaClara(m.inicio) : '') : ': ' + m.horas.map(horaClara).join(' y ')) + ' · ' + periodo(m).replace(/^./, function (c) { return c.toLowerCase(); }); return (m.cada ? 'cada ' + m.cada + ' h' + (m.inicio ? ' · primera: ' + m.inicio : '') : m.horas.join(' · ')) + ' · desde el ' + diaBonito(m.desde) + (m.dias ? ' · ' + m.dias + (m.dias === 1 ? ' día' : ' días') + (sinFreno('v126') || m.dias === 1 ? '' : ', hasta el ' + diaBonito(F.iso(fechaFin(m)))) : ' · sin fecha final'); }
  function nueva(S, m) { m.id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); S.meds = S.meds || []; m.creada = Date.now(); S.meds.push(m); return m; }

  /* la receta completa para compararla con el papel y guardarla en PDF (es una copia, no la firmada) */
  function verReceta() {
    var S = H.S(), L = S.meds || [], o = {}; L.forEach(function (m) { if (m.origen) o = m.origen; });
    var datos = [o.paciente && ['Paciente', o.paciente], o.medico && ['Médico', o.medico], o.consultorio && ['Consultorio', o.consultorio], o.fecha && ['Fecha', diaBonito(o.fecha)]].filter(Boolean);
    caja('📄 Mi receta', (L.length ? (datos.length ? '<dl class="ms-datos">' + datos.map(function (d) { return '<dt>' + d[0] + '</dt><dd>' + esc(d[1]) + '</dd>'; }).join('') + '</dl>' : '')
      + '<ol class="ms-rec">' + L.map(function (m) { return '<li><b>' + esc(m.nombre) + '</b><span>' + esc([m.dosis, m.via].filter(Boolean).join(' · ')) + '</span>' + horarioCaja(m) + (m.ind ? '<span>' + esc(m.ind) + '</span>' : '') + (m.origen ? '' : '<span><i>Anotada por usted</i></span>') + '</li>'; }).join('') + '</ol>'
      + '<p class="nota">Copia para su control. No es la receta firmada: compárela con la de su médico.</p><button type="button" class="btn ms-nop" data-pdf>⬇️ Guardar copia en PDF</button>'
      : '<p class="nota">Todavía no tiene receta. Abra el enlace que le envió su médico.</p>')
      + (S.anterior && S.anterior.length ? '<button type="button" class="btn2 ms-nop" data-recuperar>↩️ Recuperar las medicinas anteriores</button>' : '')
      + botonEscanear('btn2') + '<button type="button" class="btn2 ms-nop" data-pegar>📋 Pegar otra receta</button>');
  }
  function guardarPdf() { document.body.classList.add('ms-imprime'); var fin = function () { document.body.classList.remove('ms-imprime'); g.removeEventListener('afterprint', fin); }; g.addEventListener('afterprint', fin); g.print(); setTimeout(fin, 60000); }
  function ayuda() { caja('❓ Ayuda', '<p class="nota"><b>Toque a Max</b> o el botón 🎤 y hable normal. Él responde y vuelve a escuchar.</p><p class="nota"><b>Puede decirle:</b><br>«¿Qué me toca?» · «¿Qué más tengo?»<br>«Muéstreme mi receta»<br>«Ya la tomé» · «Ya me puse la crema»<br>«¿Hasta cuándo es?»<br>«Recuérdeme en diez minutos»<br>«¿Cómo voy?» · «Repita»</p><p class="nota"><b>Para callarlo:</b> tocar a Max (el aro naranja es que está hablando; el verde, que le escucha), o decir «gracias» o «silencio».</p><button type="button" class="btn2" data-escribir>✍️ Escribir una pregunta</button>' + botonesMedico(true) + '<p class="ms-urg">En una emergencia, llame al <b>911</b>.</p><p class="nota">' + AVISO911 + '</p><p class="ms-aviso">⚠️ Soy Max, un asistente automático: no soy médico ni una persona. ' + AVISO + ' Con la aplicación cerrada solo avisan las alarmas de su calendario.</p><p class="ms-pie"><a href="medico.html" target="_blank" rel="noopener">🩺 Prueba: pantalla del médico</a></p>'); }
  function abrirLista() {
    var S = H.S(), L = (S.meds || []);
    caja('💊 Mis medicinas', (L.length ? '<ul class="ms-lista">' + L.map(function (m) {
      return '<li><b>' + esc(linea(m)) + '</b><small>' + esc(horario(m)) + (m.ind ? '<br>' + esc(m.ind) : '') + (m.origen ? '<br>Según su receta' + (m.origen.medico ? ' · ' + esc(m.origen.medico) : '') : '<br>Anotada por usted') + '</small><button type="button" data-quitar="' + esc(m.id) + '">🗑️ Quitar</button></li>'; }).join('') + '</ul>'
      : '<p class="nota">Todavía no tiene medicinas anotadas.</p>') + '<button type="button" class="btn" data-nueva>➕ Anotar una medicina</button><p class="ms-aviso">⚠️ ' + AVISO + ' Por ahora solo aviso con la app abierta.</p>');
  }
  function abrirNueva() {
    caja('➕ Anotar medicina', '<form class="form" id="msForm" autocomplete="off" novalidate><label for="mN">Medicina</label><input id="mN" maxlength="60"><label for="mD">Dosis (como dice su receta)</label><input id="mD" maxlength="40" placeholder="Ej.: 1 tableta">'
      + '<label for="mC">¿Cada cuánto?</label><select id="mC"><option value="">A horas fijas</option>' + CADA.map(function (h) { return '<option value="' + h + '">Cada ' + h + ' horas</option>'; }).join('') + '</select>'
      + '<div id="mcH"><label for="mH">Horas</label><input id="mH" placeholder="08:00, 20:00"></div><div id="mcI" hidden><label for="mI">Hora de la primera dosis</label><input id="mI" type="time"></div>'
      + '<div class="dos"><div><label for="mF">Desde el día</label><input id="mF" type="date" value="' + F.iso(new Date()) + '"></div><div><label for="mT">¿Cuántos días?</label><input id="mT" type="number" inputmode="numeric" min="0" max="366" placeholder="sin fin"></div></div>'
      + '<label for="mX">Indicaciones <span class="op">(opcional)</span></label><input id="mX" maxlength="160"><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">Guardar</button></form>');
    $('#mC').onchange = function () { $('#mcH').hidden = !!this.value; $('#mcI').hidden = !this.value; };
    $('#msForm').onsubmit = function (e) {
      e.preventDefault(); var c = $('#mC').value;
      var r = revisar({ nombre: $('#mN').value, dosis: $('#mD').value, ind: $('#mX').value, cada: c, inicio: c ? $('#mI').value : '', horas: c ? [] : $('#mH').value.split(/[,;\s]+/).filter(Boolean).map(function (h) { return /^\d:/.test(h) ? '0' + h : h; }), desde: $('#mF').value, dias: $('#mT').value });
      if (!r.error && r.m.cada && !r.m.inicio) r = { error: 'Ponga la hora de la primera dosis.' };
      if (r.error) { $('#msErr').textContent = r.error; $('#msErr').hidden = false; return; }
      nueva(H.S(), r.m); H.guardar(); pintarInicio(); abrirLista();
    };
  }
  function hmDe(min_) { min_ = ((min_ % 1440) + 1440) % 1440; return F.pad(Math.floor(min_ / 60)) + ':' + F.pad(min_ % 60); }
  function horasDe(inicio, cada) { var L = [], i; for (i = 0; i < 24 / cada; i++) L.push(hmDe(min(inicio) + i * cada * 60)); return L.sort(); }
  function abrirReceta(R) {
    var S = H.S() || { meds: [], cfg: {} }, repetida = (S.meds || []).some(function (m) { return m.origen && m.origen.huella === R.huella; });
    if (repetida) { caja('📋 Receta', '<p class="nota">Esta receta ya está cargada. No la agrego dos veces.</p><button type="button" class="btn" data-lista>Ver mis medicinas</button>'); return; }
    var previas = (S.meds || []).filter(function (m) { return R.id && m.origen && m.origen.id === R.id; });
    var ahora = F.pad(new Date().getHours()) + ':' + F.pad(new Date().getMinutes());
    var ru = (S.cfg && S.cfg.rutina) || { des: '07:30', noche: '22:00' };
    caja('📋 Revise su receta', '<p class="ms-aviso">🧪 <b>Receta de prueba, sin firma.</b> No puedo comprobar quién la envió. Compárela con su receta en papel.</p>'
      + '<p class="nota">' + [R.paciente && 'Paciente: <b>' + esc(R.paciente) + '</b>', R.medico && 'Médico: ' + esc(R.medico), R.consultorio && esc(R.consultorio), R.fecha && 'Fecha: ' + diaBonito(R.fecha)].filter(Boolean).join('<br>') + '</p>'
      + (R.meds.some(function (m) { return m.cada; }) ? '<div class="ms-rutina"><b>Para acomodar las horas a su día</b><label>Desayuno <input type="time" id="rDes" value="' + esc(ru.des) + '"></label><label>Me acuesto <input type="time" id="rNoc" value="' + esc(ru.noche) + '"></label></div>' : '')
      + '<form class="form" id="msRec" novalidate><ul class="ms-lista">' + R.meds.map(function (m, i) {
        return '<li><b>' + esc(linea(m)) + '</b><small>' + esc(horario(m)) + (m.ind ? '<br>' + esc(m.ind) : '') + '</small>' + (m.cada ? '<label for="ri' + i + '">¿A qué hora es la primera dosis?</label><div class="ms-chips"><button type="button" data-pon="' + i + '" data-h="ya">Ahora</button><button type="button" data-pon="' + i + '" data-h="' + esc(ru.des) + '">En el desayuno ' + esc(ru.des) + '</button><button type="button" data-pon="' + i + '" data-h="' + esc(ru.noche) + '">Al acostarse ' + esc(ru.noche) + '</button></div><input id="ri' + i + '" type="time" value="' + esc(m.inicio || '') + '"><label class="ms-ya"><input type="checkbox" id="ry' + i + '"> La primera de hoy ya está hecha</label><p class="ms-veras" id="rv' + i + '" hidden></p>' : '') + '</li>'; }).join('')
      + '</ul>' + (S.cfg && S.cfg.cond ? '' : '<div class="ms-cond2"><b>Entiendo y acepto que:</b><ul><li>Max Salud solo recuerda mi receta. No receta, no diagnostica y no reemplaza a mi médico.</li><li>Debo compararla con mi receta firmada y preguntar si tengo dudas.</li><li>Los avisos pueden fallar o Max puede entenderme mal.</li><li>Max no llama solo. En una emergencia, yo decido y llamo, sin esperar a la aplicación.</li><li>Soy responsable de lo que registro. Si cuido a otra persona, tengo autorización para hacerlo.</li></ul><label class="ms-ya"><input type="checkbox" id="rCond"> Acepto estas condiciones de uso</label></div>') + (previas.length ? '<p class="ms-aviso">🔄 <b>Su médico corrigió esta receta.</b> La nueva reemplaza a la anterior. Puede deshacerlo en «Mi receta».</p>' : (S.meds || []).length ? '<fieldset class="ms-que"><legend>Ya tiene ' + S.meds.length + (S.meds.length === 1 ? ' medicina cargada' : ' medicinas cargadas') + '. ¿Qué hago?</legend><label><input type="radio" name="que" value="cambiar"> Reemplazarlas por esta receta</label><label><input type="radio" name="que" value="sumar"> Agregar esta receta a las anteriores</label></fieldset>' : '') + '<p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">✅ Acepto y activo mi receta</button><p class="nota ms-cond">Al tocar, acepta que sus medicinas (datos de salud) se guarden en este teléfono. Max le recuerda según su receta; no reemplaza a su médico ni la alarma de su teléfono. <a href="privacidad.html" target="_blank" rel="noopener">Leer condiciones</a></p><button class="btn2" type="button" data-cerrar>No cargar</button></form>');
    function veras(i) { var v = $('#ri' + i).value, o = $('#rv' + i); o.hidden = !esHora(v); if (!o.hidden) o.textContent = '⏰ Le avisaré: ' + horasDe(v, R.meds[i].cada).join(' y ') + ' (cada ' + R.meds[i].cada + ' h)' + (horasDe(v, R.meds[i].cada).some(function (h) { return h >= '23:30' || h < '05:30'; }) ? '. Atención: una dosis cae de madrugada. Consulte a su médico si conviene empezar a otra hora.' : ''); }
    R.meds.forEach(function (m, i) { if (!m.cada) return; $('#ri' + i).oninput = function () { veras(i); }; veras(i); });
    [].forEach.call(document.querySelectorAll('#msRec [data-pon]'), function (b) { b.onclick = function (e) { e.stopPropagation(); var i = +b.dataset.pon; $('#ri' + i).value = b.dataset.h === 'ya' ? horaYa() : b.dataset.h; veras(i); }; });
    if ($('#rDes')) $('#rDes').onchange = $('#rNoc').onchange = function () { var d = $('#rDes').value, n = $('#rNoc').value; if (!esHora(d) || !esHora(n)) return; S.cfg = S.cfg || {}; S.cfg.rutina = { des: d, noche: n };
      [].forEach.call(document.querySelectorAll('#msRec [data-pon]'), function (b) { if (/desayuno/.test(b.textContent)) { b.dataset.h = d; b.textContent = 'En el desayuno ' + d; } else if (/acostarse/.test(b.textContent)) { b.dataset.h = n; b.textContent = 'Al acostarse ' + n; } }); };
    $('#msRec').onsubmit = function (e) {
      e.preventDefault(); var err = '';
      var L = R.meds.map(function (m, i) { var c = JSON.parse(JSON.stringify(m)); if (c.cada) { c.inicio = $('#ri' + i).value; if (!esHora(c.inicio)) err = 'Ponga la hora de la primera dosis de ' + c.nombre + '.'; } return c; });
      var que = document.querySelector('#msRec input[name=que]:checked'); if (!err && !previas.length && (S.meds || []).length && !que) err = 'Elija si reemplaza las anteriores o agrega esta receta.';
      if (!err && $('#rCond') && !$('#rCond').checked) err = 'Para continuar, marque «Acepto estas condiciones de uso».';
      if (err) { $('#msErr').textContent = err; $('#msErr').hidden = false; return; }
      if (!H.S()) { var rut = S.cfg.rutina; H.crear(R.paciente); if (rut) H.S().cfg.rutina = rut; }
      S = H.S(); S.meds = S.meds || [];
      if (previas.length) { S.anterior = S.meds; S.meds = S.meds.filter(function (m) { return previas.indexOf(m) < 0; }); }
      else if (que && que.value === 'cambiar') { S.anterior = S.meds; S.meds = []; }
      var tomadas = R.meds.map(function (m, i) { return !!(m.cada && $('#ry' + i).checked); });
      L.forEach(function (m, i) { m.origen = { id: R.id, huella: R.huella, paciente: R.paciente, medico: R.medico, consultorio: R.consultorio, fecha: R.fecha, firmada: false, confirmada: Date.now() }; nueva(S, m);
        /* la misma medicina a las mismas horas conserva lo que ya marcó */
        var antes = previas.filter(function (a) { return a.nombre === m.nombre && a.dosis === m.dosis && String(a.horas || a.inicio) === String(m.horas || m.inicio); })[0]; if (antes) { m.id = antes.id; m.creada = antes.creada; }
        if (tomadas[i] && m.inicio <= horaYa() && m.desde <= F.iso(new Date())) { m.desde = F.iso(new Date()); marcar(S, 'med-' + m.id + '-' + m.inicio.replace(':', '')); } });
      S.cfg = S.cfg || {}; if (!S.cfg.cond) S.cfg.cond = F.iso(new Date()); if (R.tel) { S.cfg.medicoTel = R.tel; S.cfg.medicoNom = R.medico || ''; }
      H.guardar(); pintarInicio(); cerrar(); decirPartes(['Listo, su receta quedó cargada.', 'Para que suene con la aplicación cerrada, toque: poner alarmas en mi calendario.']); H.decir('✅ Listo, cargué ' + (L.length === 1 ? '1 medicina' : L.length + ' medicinas') + ' <b>según su receta</b>.<br><small>' + AVISO + '</small>');
    };
  }

  /* ---------- alarmas en el calendario del teléfono ---------- */
  function series() { var S = H.S(), ahora = Date.now(), G = {}, i, d;
    for (i = 0; i < 90; i++) { d = new Date(); d.setDate(d.getDate() + i); vigentes(S, d).forEach(function (x) { if (x.r.tomada || new Date(x.dia + 'T' + x.hora).getTime() <= ahora) return; if (!x.m.dias && i >= 30) return;
      var k = x.m.id + '|' + x.hora; (G[k] = G[k] || { m: x.m, hora: x.hora, dias: [] }).dias.push(x.dia); }); }
    return Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return a.hora < b.hora ? -1 : 1; }); }
  function sello(dia, hora, mas_) { var d = new Date(dia + 'T' + hora + ':00'); d.setMinutes(d.getMinutes() + (mas_ || 0)); return d.getFullYear() + F.pad(d.getMonth() + 1) + F.pad(d.getDate()) + 'T' + F.pad(d.getHours()) + F.pad(d.getMinutes()) + '00'; }
  function abrirCalendario() { var G = series(), nombres = !$('#msNom') || $('#msNom').checked;
    caja('📅 Alarmas en mi calendario', '<p class="nota">Así su teléfono avisa <b>aunque Max Salud esté cerrado</b>.</p><label class="ms-ya"><input type="checkbox" id="msNom"' + (nombres ? ' checked' : '') + '> Mostrar el nombre de la medicina</label><p class="nota">Las medicinas sin fecha final quedan por 30 días.</p>' + (sinFreno('pasos') ? '' : '<p class="nota"><b>Con el archivo:</b> en iPhone, ábralo y toque «Agregar todo». En Android, ábralo con Calendario y confirme.</p>') + '<p class="ms-aviso">Quien vea su calendario verá lo que ponga. Si quita una medicina aquí, bórrela también del calendario.</p>'
      + (G.length ? '<p class="nota"><b>Con Google Calendar:</b> toque cada una y guarde.</p>' + G.map(function (x) { var t = nombres ? '💊 ' + x.m.nombre + ', ' + x.m.dosis : '💊 Mi medicamento';
          return '<a class="btn2 ms-gcal" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(t) + '&dates=' + sello(x.dias[0], x.hora) + '/' + sello(x.dias[0], x.hora, 10) + (x.dias.length > 1 ? '&recur=' + encodeURIComponent('RRULE:FREQ=DAILY;COUNT=' + x.dias.length) : '') + '">' + esc(horaClara(x.hora) + ' · ' + x.m.nombre) + ' (' + x.dias.length + (x.dias.length === 1 ? ' día' : ' días') + ')</a>'; }).join('')
        + '<button type="button" class="btn" data-ics>Otro calendario: bajar archivo</button>' : '<p class="nota">No hay dosis futuras.</p>'));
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
    var h = '<div class="ms-hero"><h1>Hola' + (nom ? ', ' + esc(nom) : '') + ' 👋</h1><p>' + ahora.getDate() + ' de ' + F.MESES[ahora.getMonth()] + (L.length ? ' · ' + hechas + ' de ' + L.length + ' dosis cumplidas' : '') + '</p>' + (L.length ? '<div class="ms-barra"><i style="width:' + Math.round(100 * hechas / L.length) + '%"></i></div>' : '') + '</div>';
    if (hay) h += '<button type="button" class="btn ms-oir" data-mic>🎤 Hablar con Max</button><div class="ms-dos"><button type="button" class="btn2" data-oir>🔊 Escuchar mi día</button><button type="button" class="btn2" data-escribir>✍️ Escribir</button></div>';
    if (marcaT && Date.now() - marcaT < 60000 && marcadas.length) h += '<div class="ms-hecho">✅ Registrado <button type="button" data-deshacer>↩️ Deshacer</button></div>';
    if (!hay) h += '<div class="ms-toca"><h2>Aún no tiene receta</h2><p>Abra el enlace que le envió su médico o escanee su código QR con la cámara.</p></div>';
    else if (debe.length) {
      var tarde = debe.filter(function (x) { return min(hm) - min(x.hora) > 60; }), ya = debe.filter(function (x) { return tarde.indexOf(x) < 0; }), opc = tarde.filter(function (x) { return siNec(x.m); }); tarde = tarde.filter(function (x) { return !siNec(x.m); });
      h += ya.map(function (x) { return '<div class="ms-toca ya"><small>⏰ Es hora · ' + horaClara(x.hora) + '</small><h2>' + esc(linea(x.m)) + '</h2>' + (x.m.ind ? '<p>' + esc(x.m.ind) + '</p>' : '') + tomarBoton(x, '✅ Listo') + '<button type="button" class="btn2" data-luego="' + esc(x.r.id) + '">' + (pospuesta(x) ? '⏰ Le vuelvo a avisar ' + aLaClara(hmDe(min(hm) + Math.ceil((pospuesta(x) - ahora.getTime()) / 60000))) : '⏰ Recordarme en 10 minutos') + '</button></div>'; }).join('');
      if (tarde.length) h += '<div class="ms-toca ms-atras"><h2>' + (tarde.length === 1 ? 'Tiene 1 dosis pendiente' : 'Tiene ' + tarde.length + ' dosis pendientes') + '</h2>' + tarde.map(function (x) { return '<div class="ms-fila"><span><b>' + horaClara(x.hora) + '</b> · ' + esc(linea(x.m)) + '</span>' + tomarBoton(x, 'Listo') + '</div>'; }).join('') + (tarde.length > 1 ? '<button type="button" class="btn" data-todas="' + esc(tarde.map(function (x) { return x.r.id; }).join(' ')) + '">✅ Ya cumplí todas</button>' : '') + '<p>Si no sabe qué hacer con una dosis atrasada, pregunte a su médico.</p></div>';
      if (opc.length) h += '<div class="ms-toca"><h2>Solo si la necesita</h2>' + opc.map(function (x) { return '<div class="ms-fila"><span><b>' + horaClara(x.hora) + '</b> · ' + esc(linea(x.m)) + '<br>' + esc(x.m.ind) + '</span>' + tomarBoton(x, 'Listo') + '</div>'; }).join('') + '<p>Márquela solo si la usó.</p></div>';
    }
    else if (sig) h += '<div class="ms-toca"><small>Próxima dosis</small><h2><span class="ms-hora">' + horaClara(sig.hora) + '</span> · ' + esc(linea(sig.m)) + '</h2>' + (sig.m.ind ? '<p>' + esc(sig.m.ind) + '</p>' : '') + '</div>';
    else if (finTrat(S)) { var mf = msgFin(finTrat(S)); h += '<div class="ms-toca"><h2>' + esc(mf[0]) + '</h2><p>' + esc(mf[1]) + '</p>' + botonesMedico(true) + '</div>'; }
    else { var man = new Date(ahora); man.setDate(man.getDate() + 1); var p = vigentes(S, man)[0];
      h += '<div class="ms-toca"><h2>Por hoy no tiene más dosis</h2>' + (p ? '<p>Mañana <b>' + aLaClara(p.hora) + '</b>: ' + esc(linea(p.m)) + '</p>' : '') + '</div>'; }
    [['🌅 Mañana', '00:00', '12:00'], ['☀️ Tarde', '12:00', '19:00'], ['🌙 Noche', '19:00', '24:00']].forEach(function (f) {
      var T = L.filter(function (x) { return x.hora >= f[1] && x.hora < f[2]; }); if (!T.length) return;
      h += '<h3>' + f[0] + '</h3><ul class="ms-hoy">' + T.map(function (x) { var est = x.r.tomada ? '✅ Cumplida' : x.hora <= hm ? (siNec(x.m) ? '🕒 Solo si la necesita' : '⚠️ Pendiente') : '🕒 Programada';
        return '<li class="' + (x.r.tomada ? 'ok' : '') + '"><b>' + horaLista(x.hora) + '</b><span><strong>' + esc(linea(x.m)) + '</strong>' + (x.m.ind ? '<small>' + esc(x.m.ind) + '</small>' : '') + '<small>' + est + '</small></span></li>'; }).join('') + '</ul>';
    });
    if (!hay) h += botonEscanear('btn') + '<button type="button" class="btn" data-pegar>📋 Pegar enlace de receta</button><button type="button" class="btn2" data-nueva>✍️ Anotar una medicina</button>';
    h += '<p class="ms-pie">Asistente automático, no una persona. No reemplaza a su médico.</p>';
    if (c.dataset.v !== h) { c.dataset.v = h; c.innerHTML = h; botonOir(); }
    var ahoraToca = debe.filter(function (x) { return min(hm) - min(x.hora) <= 60 && !pospuesta(x); }), clave = ahoraToca.map(function (x) { return x.r.id; }).join(); claveAhora = clave;
    if (clave && !document.hidden && !contando && !oyendo && Date.now() - charla > 20000 && (clave !== c.dataset.debe || ahora.getTime() - (+c.dataset.dicho || 0) >= 300000)) {
      c.dataset.debe = clave; c.dataset.dicho = ahora.getTime();
      decirPartes(ahoraToca.map(function (x) { return momento(x) + '.' + (x.m.ind ? ' ' + indicacion(x.m) : ''); }).concat(['Cuando termine, toque: listo.']));
    }
  }
  /* ---------- 1.27.0 · «Escanear receta» con la cámara, para teléfonos que no leen el QR. Freno: maxsalud_sin_v127 ----------
     La imagen se lee en el teléfono y no se guarda ni se envía. Usa el lector del navegador; si no lo tiene, carga js/lector-qr.js */
  var camara = null;
  function hayCamara() { return !sinFreno('v127') && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function botonEscanear(clase) { return hayCamara() ? '<button type="button" class="' + clase + ' ms-nop" data-escanear>📷 Escanear receta</button>' : ''; }
  function apagarCamara() { var c = camara; if (!c) return; camara = null; clearTimeout(c.t); if (c.flujo) c.flujo.getTracks().forEach(function (t) { t.stop(); }); var f = $('#msFlota'); if (f) f.style.display = ''; }
  function cargarLector() { return g.jsQR ? Promise.resolve() : new Promise(function (ok, mal) { var s = document.createElement('script'); s.src = 'js/lector-qr.js?v=1.27.0'; s.onload = ok; s.onerror = function () { s.remove(); mal(new Error('lector')); }; document.head.appendChild(s); }); }
  function crearLector() {
    var lienzo = document.createElement('canvas');
    function conRespaldo() { return cargarLector().then(function () { return function (v) {
      var k = Math.min(1, 800 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k);
      lienzo.width = w; lienzo.height = h; var cx = lienzo.getContext('2d', { willReadFrequently: true }); cx.drawImage(v, 0, 0, w, h);
      var r = g.jsQR(cx.getImageData(0, 0, w, h).data, w, h); return Promise.resolve(r ? r.data : ''); }; }); }
    if (!g.BarcodeDetector) return conRespaldo();
    return g.BarcodeDetector.getSupportedFormats().then(function (f) {
      if (f.indexOf('qr_code') < 0) return conRespaldo();
      var d = new g.BarcodeDetector({ formats: ['qr_code'] });
      return function (v) { return d.detect(v).then(function (r) { return r.length ? r[0].rawValue : ''; }); };
    }).catch(conRespaldo);
  }
  function errorCamara(t) { var e = $('#msErr'); if (e) { e.textContent = t; e.hidden = false; } }
  function abrirEscaner() {
    apagarCamara(); parar();
    caja('📷 Escanear receta', '<p class="nota">Apunte la cámara al código QR de su receta. La imagen no se guarda ni sale de su teléfono.</p><video id="msCam" class="ms-cam" playsinline muted autoplay></video><p class="eErr" id="msErr" hidden></p>'
      + '<button type="button" class="btn2" data-pegar>📋 Pegar el enlace</button><button type="button" class="btn2" data-cerrar>Cancelar</button>');
    var f = $('#msFlota'); if (f) f.style.display = 'none';
    var yo = camara = { flujo: null, t: 0 }, video = $('#msCam');
    function vigente() { return camara === yo && video.isConnected && !$('#ms').hidden && !document.hidden; }
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } }).then(function (flujo) {
      if (!vigente()) { flujo.getTracks().forEach(function (t) { t.stop(); }); if (camara === yo) apagarCamara(); return; }
      yo.flujo = flujo; video.srcObject = flujo; var p = video.play(); if (p && p.catch) p.catch(function () {});
      return crearLector().then(function (leerQr) {
        (function mirar() {
          if (!vigente()) { if (camara === yo) { var oculto = document.hidden && video.isConnected; apagarCamara(); if (oculto) cerrar(); } return; }
          var sigue = function () { if (camara === yo) yo.t = setTimeout(mirar, 250); };
          if (video.readyState < 2 || !video.videoWidth) return sigue();
          leerQr(video).then(function (texto) {
            if (camara !== yo || !vigente()) return sigue();
            var m = /segura=([A-Za-z0-9_-]+)(?:\.(\d{6}))?/.exec(texto || '');
            if (!m) { if (texto) errorCamara('Ese código no es de una receta de Max Salud.'); return sigue(); }
            apagarCamara(); pendiente = m[1]; clavePend = m[2] || ''; mostrarPendiente();
          }).catch(sigue);
        })();
      });
    }).catch(function (e) {
      if (camara !== yo) return; apagarCamara(); var n = e && e.name;
      errorCamara(n === 'NotAllowedError' || n === 'SecurityError' ? 'No tengo permiso para usar la cámara. Permítala en los ajustes del navegador, o pegue el enlace.'
        : 'No pude abrir la cámara o el lector. Pegue el enlace que le enviaron.');
    });
  }
  function abrirPegar() {
    apagarCamara();
    caja('📋 Pegar receta', '<form class="form" id="msPeg" autocomplete="off" novalidate><label for="mE">Pegue aquí el enlace que le enviaron</label><input id="mE" inputmode="url"><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">Ver receta</button></form>' + botonEscanear('btn2'));
    $('#msPeg').onsubmit = function (e) { e.preventDefault(); var m = /segura=([A-Za-z0-9_-]+)(?:\.(\d{6}))?/.exec($('#mE').value);
      if (!m) { $('#msErr').textContent = 'Ese texto no es un enlace de receta.'; $('#msErr').hidden = false; return; } pendiente = m[1]; clavePend = m[2] || ''; mostrarPendiente(); };
  }

  /* ---------- Max flotante: saluda y dice la receta ---------- */
  var yaHablo = false;
  var tGlobo = null;
  function globo(t) { var gl = $('#msGlobo'); if (!gl) return; gl.textContent = t; gl.hidden = false; clearTimeout(tGlobo); tGlobo = setTimeout(function () { gl.hidden = true; }, 7000); }
  /* al hablar: «1 tableta» se dice «una tableta», «1 óvulo» «un óvulo» (en pantalla se ve igual que en la receta) */
  var FEM = /^(tableta|capsula|aplicacion|pastilla|ampolla|inyeccion|gota|dosis|cucharada|cucharadita|pomada|crema|toma|unidad|inhalacion)/;
  function dosisH(d) { return String(d || '').replace(/^\s*1\s+(\S+)/, function (t, w) { return (FEM.test(plano(w)) ? 'una ' : 'un ') + w; }); }
  function med(x) { var c = /\d[\d.,]*\s*(mg|g|ml|mcg|ui|%)(?![a-z])/i.exec(x.m.nombre), d = String(x.m.dosis || '').toLowerCase().replace(/\s+/g, '');
    return (!sinFreno('v119') && c && d.indexOf(c[0].toLowerCase().replace(/\s+/g, '')) >= 0 ? corto(x) : x.m.nombre) + ', ' + dosisH(x.m.dosis); }
  function indicacion(m) { var t = (m.ind || '').replace(/\.?\s*cantidad:.*$/i, '').trim(); return t ? t.replace(/\.$/, '') + '.' : ''; }
  function momento(x) { var v = via(x.m), dosis = x.m.dosis ? ', ' + dosisH(x.m.dosis) : '';
    if (v[0] === 'inyeccion') return 'Le corresponde su inyección de ' + corto(x) + dosis + '. Que se la aplique personal de salud';
    return 'Es momento de ' + v[2] + (v[0] === 'gotas' ? ' sus gotas de ' : ' su ') + (v[0] === 'gotas' ? corto(x).replace(/\s*gotas\s*/i, ' ').trim() : corto(x)) + (v[0] === 'oral' && x.m.dosis ? dosis : ''); }
  function pospuesta(x) { var t = (H.S().luego || {})[F.iso(new Date()) + '|' + x.r.id]; return t && t > Date.now() ? t : 0; }
  function posponer(L) { var S = H.S(), t = Date.now() + 600000; S.luego = {}; L.forEach(function (x) { S.luego[F.iso(new Date()) + '|' + x.r.id] = t; }); H.guardar(); var c = $('#msInicio'); c.dataset.debe = ''; pintarInicio();
    return ['Muy bien, le vuelvo a avisar en diez minutos, con la aplicación abierta.']; }
  function tomarBoton(x, t) { return '<button type="button" class="btn" data-tomar="' + esc(x.r.id) + '">' + t + '</button>'; }
  /* como hablaría una persona: «las dos de la tarde», «paracetamol» */
  var NUM = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
  function decirHora(h) { var a = +h.slice(0, 2), m = +h.slice(3); if (h === '12:00') return 'el mediodía'; if (h === '00:00') return 'la medianoche';
    var t = (a % 12 === 1 ? 'la ' : 'las ') + NUM[a % 12] + (m === 30 ? ' y media' : m === 15 ? ' y cuarto' : m ? ' y ' + ({ 5: 'cinco', 10: 'diez', 20: 'veinte', 25: 'veinticinco' }[m] || m) : '');
    return t + (a < 12 ? ' de la mañana' : a < 19 ? ' de la tarde' : ' de la noche'); }
  function corto(x) { return x.m.nombre.replace(/\s*\d[\d.,]*\s*(mg|g|ml|mcg|ui|%)(?![a-z])/gi, '').trim() || x.m.nombre; }
  function juntar(L) { return L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1]; }
  function aLa(h) { var t = decirHora(h); return /^el /.test(t) ? 'al ' + t.slice(3) : 'a ' + t; }

  /* 1.18.3 · la hora como se dice, y el saludo según el momento del día (en Guayaquil anochece ~18:00) */
  function saludoDia(h) { return sinFreno('v1183') ? (h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches') : (h < 5 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 18 ? 'Buenas tardes' : 'Buenas noches'); }
  var UN = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  function minPal(m) { if (m < 30) return UN[m]; var d = ['treinta', 'cuarenta', 'cincuenta'][Math.floor(m / 10) - 3]; return m % 10 ? d + ' y ' + UN[m % 10] : d; }
  function aHabl(h) { return /:00$/.test(h) ? aLa(h) : 'a ' + horaHablada(h); }
  function horaHablada(h) { var a = +h.slice(0, 2), m = +h.slice(3); if (!m) return decirHora(h);
    var t = (a % 12 === 1 ? 'la ' : 'las ') + NUM[a % 12] + (m === 30 ? ' y media' : m === 15 ? ' y cuarto' : ' y ' + minPal(m));
    return t + (sinFreno('v119') ? (a < 5 ? ' de la madrugada' : a < 12 ? ' de la mañana' : a < 18 ? ' de la tarde' : ' de la noche') : a === 0 ? ' de la noche' : a < 12 ? ' de la mañana' : a < 19 ? ' de la tarde' : ' de la noche'); }
  function esUna(t) { return /^(la |el )/.test(t); }
  function faltaTxt(q) { var h = Math.floor(q / 60), mm = q % 60, uno = h === 1 && !mm || !h && mm === 1; return (uno || (h === 1 && mm) ? 'Falta ' : 'Faltan ') + (h ? h + (h === 1 ? ' hora' : ' horas') + (mm ? ' y ' : '') : '') + (mm || !h ? mm + (mm === 1 ? ' minuto' : ' minutos') : ''); }
  /* primera dosis que viene: hoy sin marcar, o la primera de mañana */
  function proximaDosis(S) { var d = new Date(), ya = horaYa(), L = vigentes(S, d).filter(function (x) { return !x.previa && !x.r.tomada && x.hora > ya; });
    if (L.length) return { x: L[0], man: false, T: L.filter(function (z) { return z.hora === L[0].hora; }) }; var m = new Date(); m.setDate(m.getDate() + 1); var T = vigentes(S, m).filter(function (x) { return !x.previa; }); return T.length ? { x: T[0], man: true, T: T.filter(function (z) { return z.hora === T[0].hora; }) } : null; }
  function nomSig(p) { return p.T.length > 1 ? juntar(p.T.map(corto)) : med(p.x); }
  var CUANTAS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
  /* cuánto lleva una dosis sin marcar, dicho como una persona */
  function cuanto(x) { var a = new Date(), d = a.getHours() * 60 + a.getMinutes() - min(x.hora), h = Math.floor(d / 60), m = d % 60; return (h ? h + (h === 1 ? ' hora' : ' horas') + (m ? ' y ' : '') : '') + (m || !h ? m + ' minutos' : ''); }
  function atraso(x) { var a = new Date(); return a.getHours() * 60 + a.getMinutes() - min(x.hora); }
  function eraA(x) { return corto(x) + ', ' + dosisH(x.m.dosis) + ', era ' + aLa(x.hora) + '. Lleva ' + cuanto(x) + ' de atraso y no está marcada.'; }
  function deLas(x) { return corto(x) + ' de ' + decirHora(x.hora).replace(/^el /, 'del ').replace(/^de del /, 'del '); }
  var yaPregunte = '';
  function preguntarUna(L) { var k = F.iso(new Date()) + L.map(function (x) { return x.r.id; }).join(); if (k === yaPregunte) return false; yaPregunte = k; return true; }
  function relato() {
    var fin26 = finTrat(H.S()); if (fin26) return msgFin(fin26);
    var S = H.S(), ahora = new Date(), hm = F.pad(ahora.getHours()) + ':' + F.pad(ahora.getMinutes()), n = (S.cfg && S.cfg.nombre) || '';
    var saludo = saludoDia(ahora.getHours()) + (n ? ', ' + n : '') + '.';
    if (!(S.meds || []).length) return [saludo, 'Soy Max, un asistente automático, no una persona.', 'Abra el enlace o escanee el código de su receta.'];
    var L = vigentes(S, ahora).filter(function (x) { return !x.previa; }), falta = L.filter(function (x) { return !x.r.tomada; });
    var atras = falta.filter(function (x) { return min(hm) - min(x.hora) > 60 && !siNec(x.m); }), ya_ = falta.filter(function (x) { return x.hora <= hm && min(hm) - min(x.hora) <= 60; }), luego = falta.filter(function (x) { return x.hora > hm; });
    var P = [saludo];
    var preguntar = atras.length > 0 && preguntarUna(atras);
    preguntado = preguntar;
    if (preguntar && atras.length > 1) esperaCual = true;
    if (!falta.length) { var man = new Date(ahora); man.setDate(man.getDate() + 1); var p = vigentes(S, man)[0]; return P.concat(['Por hoy está al día.'], p ? ['Mañana empieza con ' + corto(p) + ', ' + aLa(p.hora) + '.'] : []); }
    ya_.forEach(function (x) { P.push(atraso(x) > 10 ? eraA(x) : momento(x) + '.'); if ((ya_.length === 1 || siNec(x.m)) && x.m.ind) P.push(indicacion(x.m)); });
    if (ya_.length || luego.length) anunciar(luego.length ? luego[0].hora : ya_[ya_.length - 1].hora, (ya_.length ? ya_ : luego.filter(function (x) { return x.hora === luego[0].hora; })).map(function (x) { return x.m; }));
    if (luego.length) { var h = luego[0].hora, g_ = luego.filter(function (x) { return x.hora === h; });
      P.push((ya_.length && !sinFreno('despues118') ? 'Después, ' + aLa(h) + ', le corresponde ' : 'A continuación le corresponde ') + juntar(g_.map(corto)) + (ya_.length && !sinFreno('despues118') ? '.' : ', ' + aLa(h) + '.')); if (g_.length === 1 && g_[0].m.ind && !ya_.length) P.push(indicacion(g_[0].m)); }
    if (atras.length) { P.push('Tiene ' + (atras.length === 1 ? 'una dosis sin marcar: ' : (CUANTAS[atras.length] || atras.length) + ' dosis sin marcar: ') + (atras.length > 4 ? 'las puede ver en la pantalla' : juntar(atras.map(deLas))) + '.');
      if (preguntar) P.push(atras.length === 1 ? 'La hora ya pasó y no la ha marcado. ' + via(atras[0].m)[3] : 'La hora ya pasó y no las ha marcado. Le pregunto: ¿ya las cumplió? Responda sí o no.'); }
    return P.filter(Boolean);
  }
  var preguntado = false;
  /* 1.19.0 · memoria corta de la conversación */
  var saludado = 0, porMarcar = [], ofrecidas = [], porTomar = null;
  /* 1.19.1 · qué dosis acabo de anunciar: para «¿y después?» y «¿cómo tomo eso?» */
  var anunciada = null;
  function anunciar(h, M) { anunciada = { h: h, m: M.filter(function (v, i, a) { return a.indexOf(v) === i; }), t: Date.now() }; }
  function hhmm9() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function reciente() { return !sinFreno('v1191') && anunciada && Date.now() - anunciada.t < 180000 ? anunciada : null; }
  function relatoC() { var P = relato(), t = Date.now(), ya = !sinFreno('v119') && saludado && t - saludado < 300000; saludado = t; return ya && P.length > 1 ? P.slice(1) : P; }
  function atrasadasDe(D) { var a = horaYa(); return D.filter(function (x) { return min(a) - min(x.hora) > 60 && !siNec(x.m); }); }
  function vigentesDe(D) { var a = horaYa(); return D.filter(function (x) { return min(a) - min(x.hora) <= 60; }); }
  var turno = 0, contando = false, oyendo = false, ultimoRelato = [], marcadas = [], marcaT = 0, espera = '', reintento = false;
  var usoVoz = false, pausado = false, charla = 0, claveAhora = '', silencios = 0, ofrecio = false;
  /* estado siempre en letras: te escucho · Max habla · en pausa */
  var tEst = null, tGlobo = null;
  /* verde: le escucho · naranja: habla · cuadro escrito solo si el micrófono tiene un problema */
  function estado(t, txt_, fija) { var e = $('#msEstado'), m = $('#msMax'); if (!e) return; clearTimeout(tEst);
    /* v1.22 · en pausa: aro azul, micrófono y «Tóqueme», sin letrero que tape. Freno: maxsalud_sin_v122 */
    var tq = $('#msToque'); if (tq && !sinFreno('v122')) { if (t === 'oye') usoVoz = true; var enP = t === 'pausa' || (t !== 'oye' && t !== 'habla' && usoVoz); if (m) m.classList.toggle('pausa', enP); tq.hidden = !enP || (t === 'pausa' && !!fija); }
    if (m) { m.classList.toggle('oye', t === 'oye'); m.classList.toggle('habla', t === 'habla'); m.setAttribute('aria-label', t === 'oye' ? 'Le escucho. Toque a Max para callarlo' : t === 'habla' ? 'Max está hablando. Tóquelo para callarlo' : 'Hablar con Max'); }
    if (t !== 'pausa' || !fija) { e.hidden = true; return; }
    tEst = setTimeout(function () { e.hidden = true; if (tq && !sinFreno('v122')) tq.hidden = false; }, 20000); e.hidden = false; e.className = 'e-pausa';
    e.innerHTML = '<span>' + esc(txt_) + '</span><button type="button" data-habla>🎤 Hablar</button>'; }
  /* v1.23 · con voz, el letrero sale solo al marcar, preguntar o avisar algo serio; sin voz, sale todo. Freno: maxsalud_sin_v123 */
  function leer(t) { return !/^¿Necesita algo más\?$|^Si me equivoqué/.test(t) && /marc|marqu|registr|anot|quit|deshac|deshec|sin marcar|pendiente|[¿?]|responda|llame|911|médico|farmac|urgencia|emergencia/i.test(t); }
  function decirPartes(P, luego) {
    if (!sinFreno('v123')) { var gl0 = $('#msGlobo'); if (gl0) gl0.hidden = true; }
    var v = g.AsisVoz, mio = ++turno, i = 0; contando = true; botonOir(); if (P.length) estado('habla', '🗣️ Max le responde…');
    (function sigue() {
      if (mio !== turno) return;
      if (i >= P.length) { contando = false; botonOir(); clearTimeout(tGlobo); tGlobo = setTimeout(function () { var gl = $('#msGlobo'); if (gl && !contando) gl.hidden = true; }, 5000); if (luego) luego(); else estado(null); return; }
      var t = P[i++], conVoz = !!v && H.S().cfg.voz !== 'no' && !sinFreno('v123'), gl1 = $('#msGlobo'); if (gl1) { gl1.classList.toggle('sutil', conVoz); gl1.classList.toggle('claro', !sinFreno('v124')); } if (!sinFreno('v124') || !conVoz || leer(t)) globo(t);
      var s = $('#msMax svg'); if (s) { s.classList.add('saluda'); setTimeout(function () { s.classList.remove('saluda'); }, 2600); }
      if (v && H.S().cfg.voz !== 'no') v.hablar(t, sigue); else setTimeout(sigue, 2500);
    })();
  }
  function callar() { turno++; contando = false; if (g.AsisVoz) g.AsisVoz.callar(); botonOir(); }
  function parar(msg) { var c = $('#msInicio'); if (c && claveAhora) { c.dataset.debe = claveAhora; c.dataset.dicho = Date.now(); } charla = 0; pausado = true; callar(); if (g.AsisVoz && g.AsisVoz.parar) g.AsisVoz.parar(); oyendo = false; botonOir(); var gl = $('#msGlobo'); if (gl) gl.hidden = true; estado('pausa', msg || 'En pausa'); }
  function botonOir() { var b = document.querySelector('[data-oir]'); if (b) b.textContent = contando ? '⏹ Parar' : '🔊 Escuchar mi día'; var m = document.querySelector('.ms-mic'); if (m) m.textContent = oyendo ? '⏹ Parar (le escucho)' : '🎤 Hablar con Max'; }
  function hablarMax() { decirPartes(ultimoRelato = relato()); }
  function escucharDia() { yaPregunte = ''; pausado = false; noOi = 0; ultimoRelato = relato(); decirPartes(ultimoRelato, preguntado ? function () { oir(true); } : null); }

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
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function horasTxt(m) { return m.cada ? 'cada ' + m.cada + ' horas' : juntar(m.horas.map(aLa)); }
  function fichaMed(m) { return med({ m: m }) + (m.via ? ', ' + m.via : '') + ', ' + horasTxt(m) + (m.dias ? ', hasta el ' + diaTxt(fechaFin(m)) : '') + '.' + (m.ind ? ' ' + String(m.ind).replace(/\.+\s*$/, '') + '.' : ''); }
  /* cuando preguntan cómo tomarla: solo lo que escribió el médico en la receta, sin recomendar nada */
  function soloInd(m) { var t = indicacion(m), c = corto({ m: m }); return t ? 'Según su receta, ' + c + ': ' + t.charAt(0).toLowerCase() + t.slice(1) : 'Su receta no indica nada más para ' + c + '. Pregúntele a su médico o farmacéutico.'; }
  function duracion(m) { if (!m.dias) return m.nombre + ': su receta no indica hasta cuándo. Consulte a su médico.';
    var q = Math.round((fechaFin(m).getTime() - new Date(F.iso(new Date()) + 'T12:00:00').getTime()) / 86400000);
    return m.nombre + (m.dias === 1 ? ': es ' : ': son ') + m.dias + (m.dias === 1 ? ' día' : ' días') + ', hasta el ' + diaTxt(fechaFin(m)) + '. ' + (q < 0 ? 'Ya terminó.' : q === 0 ? 'Hoy es el último día.' : q === 1 ? 'Le queda 1 día después de hoy.' : 'Le quedan ' + q + ' días después de hoy.'); }
  function listar(L, titulo, nada) { return L.length ? [titulo].concat(L.map(function (x) { return cap(aLa(x.hora)) + ': ' + med(x) + (x.r.tomada ? ', ya cumplida' : '') + '.'; })) : [nada]; }
  /* 1.21.0 · «deshacer» sigue sirviendo después de cerrar la app (solo hoy, solo en este teléfono) */
  var ULTIMA = 'maxsalud_ultima_v1', marcaDia = '', ultimaLeida = false;
  function guardarUltima() { if (sinFreno('v121')) return; try { if (marcadas.length) localStorage.setItem(ULTIMA, JSON.stringify({ h: F.iso(new Date()), d: marcaDia, t: marcaT, ids: marcadas })); else localStorage.removeItem(ULTIMA); } catch (e) {} }
  function leerUltima() { if (ultimaLeida || sinFreno('v121')) return; ultimaLeida = true; if (marcadas.length) return;
    try { var u = JSON.parse(localStorage.getItem(ULTIMA) || 'null'), S = H.S(); if (!u || u.h !== F.iso(new Date()) || !Array.isArray(u.ids)) return;
      var ids = u.ids.filter(function (id) { return S.tomas && S.tomas[(u.d || u.h) + '|' + id]; }); if (ids.length) { marcadas = ids; marcaT = +u.t || 0; marcaDia = u.d || ''; } } catch (e) {} }
  function deshacer() { var S = H.S(), d = marcaDia || F.iso(new Date()); marcadas.forEach(function (id) { delete S.tomas[d + '|' + id]; }); marcadas = []; marcaT = 0; marcaDia = ''; guardarUltima(); H.guardar(); pintarInicio(); }
  function anotar(L) { anunciada = null; var hd = horaReal; horaReal = ''; L.forEach(function (x) { marcar(H.S(), x.r.id, hd); }); marcadas = L.map(function (x) { return x.r.id; }); marcaT = Date.now(); marcaDia = ''; guardarUltima(); H.guardar(); pintarInicio();
    return ['Registrado: ' + L.map(med).join('; ') + (hd ? ', ' + aHabl(hd) : '') + '.', 'Si me equivoqué, diga: deshacer.']; }
  var foco = [], esperaCual = false; /* de qué medicina veníamos hablando */
  function semana() { var S = H.S(), t = 0, h = 0, i, d, ahora = new Date();
    for (i = 0; i < 7; i++) { d = new Date(ahora); d.setDate(d.getDate() - i); vigentes(S, d).forEach(function (x) { if (x.previa || fecha_(x) > ahora.getTime()) { if (!x.r.tomada) return; } if (siNec(x.m) && !marcadaEn(S, x)) return; t++; if (marcadaEn(S, x)) h++; }); }
    return !t ? ['Todavía no tengo dosis para contar.'] : h ? ['En los últimos siete días marcó ' + h + ' de ' + t + ' dosis.'] : ['Todavía no ha marcado ninguna dosis.', 'Solo cuento las que usted me confirma.']; }
  function fecha_(x) { return new Date(x.dia + 'T' + x.hora + ':00').getTime(); }
  function marcadaEn(S, x) { return !!(S.tomas && S.tomas[x.dia + '|' + x.r.id]); }
  function nombres(L) { return juntar(L.map(function (x) { return x.m.nombre; }).filter(function (v, i, a) { return a.indexOf(v) === i; })); }
  function sinSiNec(L) { var q = L.filter(function (x) { return !siNec(x.m); }); return q.length ? q : L; }
  /* registra unas y dice cuáles quedan */
  /* 1.21.0 · de cada medicina, solo la dosis más reciente (nunca dos de una vez sin que lo digan) */
  function unaPorMed(T) { return sinFreno('v121') ? T : T.filter(function (x, i) { return !T.some(function (y, k) { return k > i && y.m === x.m; }); }); }
  function marcarUnas(si, todas) { if (!si.length) return ['No tengo ninguna dosis de esa medicina sin marcar.'];
    var p = anotar(si), quedan = todas.filter(function (x) { return si.indexOf(x) < 0; }); p.pop(); return p.concat([quedan.length ? 'Sin marcar: ' + (!sinFreno('v121') && quedan.length <= 4 && quedan.some(function (x) { return si.some(function (y) { return y.m === x.m; }); }) ? juntar(quedan.map(deLas)) : nombres(quedan)) + '.' : 'Con eso está al día.'], ['Si me equivoqué, diga: deshacer.']); }
  /* lo que falta va primero; lo que ya pasó, en una sola frase (no se lee hora por hora) */
  function porHora(T) { var H_ = [], G = {}; T.forEach(function (x) { if (!G[x.hora]) { G[x.hora] = []; H_.push(x.hora); } G[x.hora].push(x); });
    var tope = sinFreno('v1191') || H_.length > 5 ? 3 : 5, P = H_.slice(0, tope).map(function (h) { return cap(aLa(h)) + ', ' + juntar(G[h].map(function (x) { return x.m.nombre; })) + '.'; });
    return H_.length > tope ? P.concat(['Las demás las ve en la pantalla.']) : P; }
  function atrasadas(L) { var ya = horaYa(); return L.filter(function (x) { return !x.r.tomada && min(ya) - min(x.hora) > 60 && !siNec(x.m); }); }
  function quedaron(T) { return T.length ? ['Sin marcar ' + (T.length === 1 ? 'quedó: ' : 'quedaron: ') + nombres(T) + '.'] : []; }
  function pendientesHoy(L) { var ya = horaYa(), ahora = L.filter(function (x) { return !x.r.tomada && x.hora <= ya && min(ya) - min(x.hora) <= 60; }), luego = L.filter(function (x) { return !x.r.tomada && x.hora > ya; });
    var P = ahora.map(function (x) { return atraso(x) > 10 ? eraA(x) : 'Ahora le corresponde ' + corto(x) + ', ' + dosisH(x.m.dosis) + '.'; });
    if (luego.length) P = P.concat([ahora.length ? 'Después:' : 'Le falta:'], porHora(luego)); else if (!ahora.length) P.push('Por hoy no tiene más dosis.');
    return P.concat(quedaron(atrasadas(L))); }
  function deHoy(L) { if (!L.length) return ['Hoy no tiene dosis.'];
    if (!sinFreno('v1191')) { var q9 = hhmm9(), hs9 = L.filter(function (x) { return !x.r.tomada && x.hora > q9; }).map(function (x) { return x.hora; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); if (hs9.length) { anunciar(hs9[hs9.length > 5 ? 2 : hs9.length - 1], []); anunciada.todo = hs9.length <= 5; } }
    var hechas = L.filter(function (x) { return x.r.tomada; });
    return pendientesHoy(L).concat(hechas.length ? ['Ya cumplió: ' + nombres(hechas) + '.'] : []); }
  function sinEntender() { return [noOi ? 'Disculpe, todavía no le entiendo.' : 'No le entendí bien. Acerque un poco el teléfono y repítalo, por favor.', noOi ? 'Puede decir: qué me toca, ya la tomé, o muéstreme mi receta.' : '']; }
  /* ---------- 1.25.0 ---------- */
  var NUM25 = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50 };
  var NRE = '(\\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veinticinco|treinta|cuarenta|cincuenta)';
  var UNI25 = [['unidades?', /unidad/], ['(?:tabletas?|pastillas?|capsulas?|comprimidos?|grageas?)', /tableta|pastilla|capsula|comprimido|gragea/], ['gotas?', /gota/], ['ovulos?', /ovulo/], ['(?:aplicadores?|aplicaciones?)', /aplicador|aplicacion/], ['cucharad(?:a|ita)s?', /cucharad/], ['ampollas?', /ampolla/]];
  function num25(t) { return /^\d+$/.test(t) ? +t : NUM25[t]; }
  function textoDosis(m) { return String(m.dosis || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function cuantoDice(m, re) { var d = textoDosis(m), x = new RegExp('(\\d+(?:[.,]\\d+)?|un|una|dos|tres|cuatro|media)\\s*(?:' + re.source + ')').exec(d); return x ? (x[1] === 'media' ? 0.5 : num25(x[1]) || parseFloat(x[1].replace(',', '.'))) : null; }
  function propiasDe(m) { return plano(m.nombre).split(' ').filter(function (w) { return w.length > 3 && FORMAS.indexOf(w) < 0; }); }
  /* «demas», «menos» (dosis incompleta) o '' según la cantidad que la persona dice */
  function cantidad25(n, S, meds) {
    var M = S.meds || [], i, u, re, x, N, C, dicen;
    for (i = 0; i < UNI25.length; i++) { re = new RegExp('\\b' + NRE + ' (?:de )?' + UNI25[i][0] + '\\b'); x = re.exec(n); if (!x) continue; N = num25(x[1]);
      C = (meds.length ? meds : M).filter(function (m) { return UNI25[i][1].test(textoDosis(m)); }); if (!C.length) continue;
      dicen = C.map(function (m) { return cuantoDice(m, UNI25[i][1]); }).filter(function (v) { return v != null; }); if (!dicen.length) continue;
      if (N > Math.max.apply(null, dicen)) return 'demas'; if (N < Math.min.apply(null, dicen)) return 'menos'; return ''; }
    /* «dos metronidazol» */
    for (i = 0; i < meds.length; i++) { var W = propiasDe(meds[i]), t = n.split(' ');
      for (u = 1; u < t.length; u++) { var k = t[u] === 'de' ? '' : t[u]; if (!W.some(function (w) { return casi(k, w); })) continue;
        var ant = t[u - 1] === 'de' ? t[u - 2] : t[u - 1]; N = num25(ant); if (N > 1 && !/^(las?|los)$/.test(t[u - 2] || '')) { C = cuantoDice(meds[i], UNI25[1][1]); if (C == null || N > C) return 'demas'; } } }
    x = new RegExp('\\b' + NRE + ' (gramos?|g|mg|miligramos)\\b').exec(n);
    if (x && meds.length === 1) { var dm = /(\d+(?:[.,]\d+)?)\s*(g|mg)\b/.exec(textoDosis(meds[0]) + ' ' + plano(meds[0].nombre)); if (dm) { var tiene = parseFloat(dm[1].replace(',', '.')) * (dm[2] === 'g' ? 1000 : 1), dijo = num25(x[1]) * (/^g/.test(x[2]) ? 1000 : 1); if (dijo > tiene) return 'demas'; } }
    return ''; }
  function periodo25(n) { var m = /\b(?:de|en|por|esta) (?:la )?(manana|tarde|noche|madrugada)\b/.exec(n); if (!m) return null;
    return { t: m[1], f: function (h) { var hh = +h.slice(0, 2); return m[1] === 'manana' || m[1] === 'madrugada' ? hh < 12 : m[1] === 'tarde' ? hh >= 12 && hh < 19 : hh >= 18; } }; }
  function v125(texto, n, S, L, debe, ya, meds, r) {
    if (!(S.meds || []).length) return null;
    if (/^(que es lo que |que )(tengo que|debo|me toca) (hacer|tomar)( hoy| ahora)?$|^que hago hoy$/.test(n)) return { n: 'que me toca hoy' };
    /* lo urgente lo atienden las reglas de siempre */
    if (/respir|ahog|desmay|convuls|pecho|sobredosis|intoxi|veneno|toda la caja|todo el frasco|de golpe|alergi|hinch|ronchas|trag[oa]|morir|matar|\bvivir\b|sangr\w+ (mucho|abundante|fuerte)/.test(n)) return null;
    var preg = /\?/.test(texto) || /^(y )?(que|cual|cuales|cuando|como|a que|cuant|puedo|debo|se puede|en que)\b/.test(n);
    var VERBO = /\b(tome|tomado|tomo|puse|puesto|aplique|aplicado|use|usado|inyecte|ingeri|cumpli)\b/, verbo = VERBO.test(n) || /\bacabo de (tomar|poner|aplicar|usar)\w*/.test(n), nego = /\b(no|nunca|tampoco|todavia|aun)\b/.test(n);
    /* se siente mal y antes no se entendía */
    if (!preg && /\b(estoy|sigo|ando) (sangrando|temblando|sudando)\b|\btengo (un )?sangrado\b/.test(n)) { espera = 'sintoma'; return r(['Lamento que se sienta así.', '¿Es algo fuerte o que empezó de golpe, como dificultad para respirar, dolor en el pecho o hinchazón?']); }
    /* poner alarmas y recordatorios */
    if (!verbo && !/\b(apaga|quita|silencia|desactiva|cancela|borra)\w*/.test(n) && /\b(poner|pon|ponga|ponme|quiero|active|activar)\b.*\balarmas?\b/.test(n)) { setTimeout(abrirCalendario, 0); return r(['Aquí tiene las alarmas para el calendario de su teléfono.']); }
    var pide = /\b(recuerd[ae](me|rme)?|avis[ae](me|rme)?|despiert[ae](me|rme)?)\b/.test(n);
    if (pide && !/\b(10|diez) minutos\b|\b(mas tarde|despues|luego|en un (rato|momento|ratito))\b/.test(n)) return r(['Solo puedo volver a avisarle en diez minutos, con la aplicación abierta.', 'Para otra hora use la alarma de su teléfono.']);
    if (/\bya no (tengo|me quedan?) (mas )?(pastillas?|medicinas?|medicamentos?|tabletas?|capsulas?|crema|gotas)\b/.test(n)) return r(['Entendido, no marco nada.', 'Avise a su farmacia o a su médico para conseguirla.']);
    if (preg) return null;
    /* lo que hizo o dijo otra persona no se marca */
    var OTRO = '(mama|papa|espos[ao]|marido|mujer|abuel[ao]|herman[ao]|suegr[ao]|ti[ao]|amig[ao]|vecin[ao]|doctora?|medic[ao]|enfermer[ao]|senora?)';
    if (verbo && new RegExp('\\b' + OTRO + '\\b.*\\b(pregunt\\w+|dice|dijo|cree|piensa)\\b').test(n)) return r(['No marco nada por lo que dijo otra persona.', 'Si usted ya cumplió esa dosis, diga: ya la tomé.']);
    if (new RegExp('^(mi|su) ' + OTRO + '\\b.*\\bse (tomo|puso|aplico)\\b').test(n) && !/\b(mis?|mias?)\b (pastillas?|medicinas?|medicamentos?|receta|dosis)/.test(n)) return r(['Lo de otra persona no lo marco.', 'Si usted ya cumplió su dosis, diga: ya la tomé.']);
    if (/\bnunca\b/.test(n) && verbo) return r(['Entendido, no marco nada.', 'Qué hacer con una dosis atrasada pregúntelo a su médico o farmacéutico.']);
    /* «me tomé las dos pastillas» son dos medicinas, no una dosis de más */
    var lasN = /\b(las|los) (dos|tres|cuatro) (pastillas|tabletas|capsulas|medicinas|medicamentos)\b/.exec(n);
    if (lasN && verbo && !nego && !/\b(veces|de mas|doble|otra vez)\b/.test(n)) { var normales = debe.filter(function (x) { return !siNec(x.m); }), U2 = unaPorMed(normales), k2 = NUM25[lasN[2]]; if (U2.length < k2) U2 = unaPorMed(debe);
      if (U2.length === k2) { porMarcar = U2; espera = 'marcar'; return r(['¿Marco estas como cumplidas: ' + juntar(U2.map(deLas)) + '? Responda sí o no.']); }
      if (U2.length > k2) { ofrecidas = U2; esperaCual = true; return r(['¿Cuáles? Dígame los nombres.']); }
      if (!U2.length) return r(['No tiene dosis pendientes ahora, así que no marco nada.']); }
    var DEMAS = { p: ['No la marco.', 'Si tomó una dosis de más, llame ya a su médico o a un farmacéutico para que le digan qué hacer.', 'Si se siente mal, llame al 911.'], fin: true };
    /* dosis de más, aunque no diga «de más» */
    if (!/\bno (me |se )?(la |lo |las |los )?(tome|puse|aplique|use)\b|\b(al dia|por dia|cada|cuantas veces|puedo|debo|se puede|hay que|tengo que|diario|como dice)\b/.test(n)) {
      if ((verbo && /\b(doble|triple|dos veces|tres veces)\b/.test(n)) || /\b(repeti (la|una) dosis|me inyecte dos veces)\b/.test(n) || /\bequivoque\b.*\btome (dos|tres)$/.test(n) || (meds.length && /^(el )?(doble|triple) de\b/.test(n))) return DEMAS;
      if (verbo && !nego) { var c25 = cantidad25(n, S, meds);
        if (c25 === 'demas') return DEMAS;
        if (c25 === 'menos') return r(['No la marco, porque no fue la dosis completa.', 'Llame a su médico o farmacéutico y pregúnteles qué hacer. Yo no puedo indicárselo.']);
        if (/\botr[ao] /.test(n) && !/\b(la|el|las|los) otr[ao]/.test(n) && !/\botr[ao] (vez|persona)\b/.test(n)) {
          var hechas = L.filter(function (x) { return x.r.tomada && (!meds.length || meds.indexOf(x.m) >= 0); });
          if (hechas.length || (meds.length && meds.some(function (m) { return propiasDe(m).some(function (w) { return new RegExp('\\botr[ao] ' + w).test(n); }); }))) return DEMAS; } } }
    if (!debe.length && !L.length) return null;
    var cerca = function (m) { var d = debe.filter(function (x) { return x.m === m; }); if (d.length) return d[d.length - 1];
      return L.filter(function (x) { return x.m === m && !x.r.tomada && x.hora > ya && min(x.hora) - min(ya) <= 120; })[0]; };
    var quienes = function (c) { return blancos(c, nombrada(c), S.meds || []); };
    var confirmar = function (lista, fuera) { porMarcar = lista; espera = 'marcar';
      return r((fuera.length ? [(fuera.length === 1 ? 'Queda sin marcar: ' : 'Quedan sin marcar: ') + juntar(fuera) + '.'] : []).concat(['¿Marco ' + (lista.length === 1 ? '' : 'estas como cumplidas: ') + juntar(lista.map(deLas)) + (lista.length === 1 ? ' como cumplida' : '') + '? Responda sí o no.'])); };
    /* «todo menos la insulina», «todo pero no el paracetamol» */
    var ex = /\b(menos|excepto|salvo|pero no)\b/.exec(n);
    if (ex && /\b(tod[oa]s?)\b/.test(n.slice(0, ex.index)) && debe.length) {
      var no_ = quienes(n.slice(ex.index + ex[0].length)); if (!no_.length) return r(['Para no equivocarme, no marco nada.', 'Dígame solo los nombres de las que sí cumplió.']);
      var si_ = unaPorMed(debe.filter(function (x) { return no_.indexOf(x.m) < 0 && !siNec(x.m); }));
      var fuera = no_.map(function (m) { return corto({ m: m }); });
      return si_.length ? confirmar(si_, fuera) : r(['Entendido, no marco nada.', 'Qué hacer con una dosis atrasada pregúntelo a su médico o farmacéutico.']); }
    if (!verbo && !/ si pero .* no$/.test(n)) return null;
    /* «X pero no Y», «no X pero sí Y», «la crema sí pero la pastilla no» */
    if (/\b(no|menos)\b/.test(n)) {
      var partes = n.replace(/ (pero|aunque) /g, ' | ').replace(/ y (?=(si|no) )/g, ' | ').replace(/ (?=no (la|el|las|los) )/g, ' | ').split('|').map(function (c) { return c.trim(); }).filter(Boolean);
      if (partes.length > 1) { var SI = [], NO = [];
        partes.forEach(function (c) { var q = quienes(c); if (!q.length) return; var neg = /\bsi$/.test(c) ? false : /\b(no|nunca|tampoco|menos|todavia)\b/.test(c); q.forEach(function (m) { (neg ? NO : SI).push(m); }); });
        SI = SI.filter(function (m) { return NO.indexOf(m) < 0; });
        if (SI.length && NO.length) { var T = SI.map(cerca).filter(Boolean), nn = juntar(NO.map(function (m) { return corto({ m: m }); }));
          if (!T.length) return r(['No tiene pendiente ' + juntar(SI.map(function (m) { return corto({ m: m }); })) + ' ahora.', 'Queda sin marcar: ' + nn + '.']);
          if (T.length > 1 && !propias(n, SI)) return confirmar(T, [nn]);
          var a = anotar(T); return r([a[0], 'Sin marcar: ' + nn + '.', a[1]]); } } }
    if (nego) return null;
    /* «me tomé la pastilla y me puse la crema»: marca la clara y pregunta por la otra */
    var dosV = n.split(/ y (?=(?:ya |tambien )?(?:me )?(?:tome|puse|aplique|use|inyecte)\b)/);
    if (dosV.length === 2) { var claras = [], dudas = null;
      dosV.forEach(function (c) { var T = quienes(c).map(cerca).filter(Boolean); if (T.length === 1) claras.push(T[0]); else if (T.length > 1) dudas = T; });
      if (claras.length === 1 && dudas) { var a1 = anotar(claras); ofrecidas = dudas; esperaCual = true; return r([a1[0], 'Dígame cuál otra fue: ' + dudas.map(corto).join(' o ') + '.']); } }
    /* «el metronidazol de la mañana»: esa, no la de la noche */
    var per = periodo25(n);
    if (per && !horasDichas(n).length && !/\b(ayer|anoche|antier|anteayer)\b/.test(n)) {
      var base = meds.length ? debe.filter(function (x) { return meds.indexOf(x.m) >= 0; }) : debe.filter(function (x) { return !siNec(x.m); });
      if (!base.length) return null;
      var en = base.filter(function (x) { return per.f(x.hora); });
      if (!en.length) { var yaEsta = L.filter(function (x) { return x.r.tomada && per.f(x.hora) && (!meds.length || meds.indexOf(x.m) >= 0); });
        return r([yaEsta.length ? 'Esa ya está registrada hoy.' : 'No tiene pendiente ninguna de esa parte del día, así que no marco nada.']); }
      var U = unaPorMed(en);
      if (meds.length && U.length === 1) return r(anotar(U));
      return confirmar(U, []); }
    return null; }
  /* 1.26.0 · médico, fin del tratamiento, 911 sin botón y respuestas conservadoras. Freno: maxsalud_sin_v126 */
  function telOk(t) { var d = String(t == null ? '' : t).replace(/\D/g, ''); return /^\d{7,15}$/.test(d) ? d : ''; }
  function miTel() { var S = H && H.S && H.S(); return S && S.cfg ? telOk(S.cfg.medicoTel) : ''; }
  function botonesMedico(pedir) { if (sinFreno('v126')) return ''; var t = miTel();
    if (!t) return pedir ? '<button type="button" class="btn2" data-medico>👩‍⚕️ Configurar mi médico</button>' : '';
    var int_ = /^09\d{8}$/.test(t) ? '593' + t.slice(1) : /^593\d{8,9}$/.test(t) ? t : '';
    return '<a class="btn2 ms-med" href="tel:' + (/^593/.test(t) ? '+' : '') + t + '">📞 Llamar a mi médico</a>' + (int_ ? '<a class="btn2 ms-med" target="_blank" rel="noopener" href="https://wa.me/' + int_ + '">💬 WhatsApp a mi médico</a>' : ''); }
  var AVISO911 = 'Max no llama solo ni puede saber qué tan grave está. Usted decide y hace la llamada, bajo su responsabilidad. Si cree que es una emergencia, no espere: llame.';
  function cajaMedico() { var S = H.S(), t = miTel(), nom = (S.cfg && S.cfg.medicoNom) || '';
    caja('👩‍⚕️ Mi médico', (t ? (nom ? '<p class="nota"><b>' + esc(nom) + '</b></p>' : '') + botonesMedico(false) : '<p class="nota">Guarde el número que le dio su médico o su consultorio.</p>')
      + '<form class="form" id="msMed" autocomplete="off" novalidate><label for="dN">Nombre (opcional)</label><input id="dN" maxlength="60" value="' + esc(nom) + '"><label for="dT">Celular o teléfono</label><input id="dT" type="tel" inputmode="tel" maxlength="18" value="' + esc(t) + '"><p class="eErr" id="msErr" hidden></p><button class="btn" type="submit">Guardar</button></form><p class="nota">Queda solo en este teléfono. Max no llama ni escribe solo.</p>');
    $('#msMed').onsubmit = function (e) { e.preventDefault(); var v = $('#dT').value.trim(), d = telOk(v);
      if (v && !d) { var er = $('#msErr'); er.textContent = 'Revise el número: deben ser de 7 a 15 dígitos.'; er.hidden = false; return; }
      S.cfg = S.cfg || {}; S.cfg.medicoTel = d; S.cfg.medicoNom = txt($('#dN').value, 60); H.guardar(); if (d) cajaMedico(); else cerrar(); pintarInicio(); }; }
  function finTrat(S) { if (sinFreno('v126')) return null; var M = (S && S.meds) || []; if (!M.length || !M.every(function (m) { return m.dias; })) return null;
    var mx = M.reduce(function (a, m) { var f = fechaFin(m); return f > a ? f : a; }, fechaFin(M[0])); return F.iso(mx) < F.iso(new Date()) ? mx : null; }
  function msgFin(d) { return ['Su tratamiento terminó el ' + diaTxt(d) + '.', 'Si tiene dudas o le sobró medicina, consulte a su médico.']; }
  function v126(texto, n, S, r) {
    if (sinFreno('v126') || !(S.meds || []).length) return null;
    /* toda la caja, el frasco o la tira: es urgente (antes decía «no encuentro eso en su receta») */
    if (!/\b(no|casi|mama|papa|hij[oa]|espos[oa]|puedo|debo)\b/.test(n) && /\b(tome|trague|tomado|tragado)\b.*\b((toda|todo) (la |el )?(caja|cajita|tira|frasco|blister)|todas las (pastillas|tabletas|capsulas) (de golpe|juntas|de una))\b/.test(n))
      return { p: ['Eso puede ser urgente. Llame ya al 911 o vaya a emergencias, y avise a su médico.'], fin: true, urg: true };
    /* lo urgente lo atienden las reglas de siempre */
    if (/respir|ahog|desmay|convuls|pecho|sobredosis|intoxi|veneno|toda la caja|todo el frasco|de golpe|alergi|hinch|ronchas|trag[oa]|morir|matar|\bvivir\b|\b911\b|sangr\w+ (mucho|abundante|fuerte)/.test(n)) return null;
    var fin = finTrat(S), tel = miTel();
    if (!/^(no|si no|cuando|si)\b/.test(n) && /\b(me (esta )?(sienta|sientan|cae|caen|cayo|cayeron|hace|hacen|hizo)|(sienta|cae|hace)n? me) (muy |un poco |algo )?(mal|dano)\b/.test(n)) { espera = 'sintoma'; var mo = r(['Lamento que se sienta así.', 'Yo no puedo evaluarlo: hable hoy con su médico.', 'Si es fuerte o empezó de golpe, llame al 911.']); mo.med = true; return mo; }
    function medico(p) { var o = r(p); o.med = true; return o; }
    if (!/\bse llama\b|\bcomo te llamas\b/.test(n) && (/\b(llama|llame|llamar|llamame|llamala|llamalo|marca|marque|escribe|escriba|escribir|escribele|escribale|escribirle|contacta|contactar|comunica|comunicame|comuniqueme|hablar con|avisa|avise|avisale|avisele|mandale|mandele|manda un (mensaje|whatsapp)( a)?)\b.*\b(doctora?|medic[ao]|consultorio)\b/.test(n) || /^(donde esta|quiero a|necesito a)\b.*\b(doctora?|medic[ao])\b/.test(n)))
      return { p: [tel ? 'No llamo ni escribo por usted. Toque el botón para hablar con su médico.' : 'Todavía no tiene guardado el número de su médico. Toque «Configurar mi médico».'], fin: true, med: true, pedir: true };
    if (tel && /(telefono|numero|celular|whatsapp).*(medico|doctora?|consultorio)|(medico|doctora?|consultorio).*(telefono|numero|celular)/.test(n)) return { p: ['Aquí tiene el número que guardó de su médico.'], fin: true, med: true };
    if (/^(casi|por poco|estuve a punto de|iba a)\b.*\b(tom|pon|pus|aplic|us)\w*/.test(n)) return r(['No la marco.', 'Cuando ya la haya cumplido, diga: ya la tomé.']);
    if (/\b(compre|consegui)\b.*\b(pastillas?|medicinas?|medicamentos?|medicina|crema|ovulos?|capsulas?|gotas|receta)\b/.test(n) && !/\b(tome|puse|aplique|no)\b/.test(n)) return r(['Muy bien. Comprarla no la marco como dosis cumplida.', 'Cuando la cumpla, diga: ya la tomé.']);
    if (/\b(sobr(o|a|an|aron)|quedaron)\b.*\b(pastillas?|medicinas?|medicamentos?|tabletas?|capsulas?|ovulos?|crema)\b/.test(n)) return medico(['No marco nada.', 'Antes de usar lo que sobró, consulte a su médico o farmacéutico.']);
    if (/\bayer\b/.test(n) && /(\b(salte|olvide|olvido|paso)\b|\bno\b.*\b(tome|puse|aplique)\b)/.test(n)) return medico(['La dosis de ayer no la marco.', 'Qué hacer con ella pregúntelo a su médico o farmacéutico.']);
    if (!/alarma|aviso|recordatorio/.test(n) && /\b(suspender|suspendo|suspendi|abandonar|interrumpir|dejar de (tomar|usar|poner)\w*|ya no (voy a|quiero) (tomar|usar|ponerme|aplicarme|seguir))\b/.test(n)) return medico(['Antes de suspender o cambiar algo, hable con su médico.', 'No marco ni quito nada.']);
    if (/\b(cambi\w+|modifi\w+|mueve|mueva|muevame)\b.*\b(hora|horario|dosis|receta|medicina|medicamento|pastilla|dias|metronidazol)\b/.test(n) || (nombrada(n).length && /\b(cambi\w+|modifi\w+|mueve|mueva)\b/.test(n))) return medico(['Yo no puedo cambiar su receta.', 'Pídaselo a su médico. No cambio nada.']);
    if (/\b(no quiero|ya no quiero|quitar?|quite|apaga\w*|desactiv\w+|silenci\w+|cancel\w+)\b.*\b(avisos?|alarmas?|recordatorios?)\b/.test(n)) return r(['Para callarme ahora, diga: silencio.', 'Las alarmas de su calendario se quitan en la aplicación Calendario de su teléfono.']);
    if (/^(repite|repita|repitame|repiteme|repitelo|otra vez|mas despacio)$/.test(n) && !ultimaResp.length) return r(relatoC());
    if (/\b(ya )?(se )?(termino|terminado|acabo|finalizo)\b.*\btratamiento\b|\btratamiento\b.*\b(ya )?(se )?(termino|terminado|acabo|finalizo)\b/.test(n) && !/^(termine|acabe|no)\b/.test(n)) {
      if (fin) return medico(msgFin(fin)); if (S.meds.every(function (m) { return m.dias; })) return r(['Todavía no. Su tratamiento va hasta el ' + diaTxt(S.meds.reduce(function (a, m) { var f = fechaFin(m); return f > a ? f : a; }, fechaFin(S.meds[0]))) + '.']); }
    if (fin && !/\b(tome|puse|aplique|cumpli)\b/.test(n) && /(que (me )?toca|que tengo|que debo|corresponde|que mas|mi dia|resumen|\bahora\b|\bhoy\b|que sigue|proxim|siguiente|pendiente|me falta)/.test(n)) return medico(msgFin(fin));
    return null;
  }

  /* devuelve {p: frases, fin, no} */
  /* 1.15.0 · «la de las ocho», «de las nueve y media de la noche» → qué horas de dosis coinciden */
  var NUMH = { una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
  function horaDicha(n) { return horaPred(n, 'de'); }
  function horaA(n) { return horaPred(n, 'a'); }
  function periodoDe(n) { var m = /\bde la (manana|tarde|noche|madrugada)\b/.exec(n); return m ? function (h) { var hh = +h.slice(0, 2); return m[1] === 'manana' || m[1] === 'madrugada' ? hh < 12 : hh >= 12; } : null; }
  function horaPred(n, prep) {
    var m = new RegExp('\\b' + prep + ' las? (' + '\\d{1,2}|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce' + ')( y (media|cuarto))?( de la (manana|tarde|noche|madrugada))?').exec(n); if (!m) return null;
    var H_ = isNaN(m[1]) ? NUMH[m[1]] : +m[1], Mi = m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : 0, mo = m[5];
    return function (h) { var hh = +h.slice(0, 2), mm = +h.slice(3); if (mm !== Mi || hh % 12 !== H_ % 12) return false; if (mo === 'manana' || mo === 'madrugada') return hh < 12; if (mo === 'tarde' || mo === 'noche') return hh >= 12; return true; }; }
  /* 1.17.2 · una o varias horas dichas de cualquier forma («y a las 11», «las diez», «10 pm», «22:00») */
  function horasDichas(n) { var out = [], re = /(?:\b(?:a|de|para)\s+)?\blas?\s+(\d{1,2}(?::\d{2})?|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b(?:\s+y\s+(media|cuarto|\d{1,2}))?(?:\s*(?:de la\s+)?(manana|tarde|noche|madrugada|pm|am|p m|a m))?/g, m;
    while ((m = re.exec(n)) !== null) { var tk = m[1], H, Mi = 0; if (tk.indexOf(':') > 0) { H = +tk.split(':')[0]; Mi = +tk.split(':')[1]; } else H = isNaN(tk) ? NUMH[tk] : +tk;
      if (m[2]) Mi = m[2] === 'media' ? 30 : m[2] === 'cuarto' ? 15 : +m[2];
      if (H == null || isNaN(H) || H > 24 || Mi > 59) continue;
      (function (H, Mi, per) { var mod = per === 'manana' || per === 'madrugada' || per === 'am' || per === 'a m' ? 'a' : per ? 'p' : '';
        var f = function (h) { var hh = +h.slice(0, 2), mm = +h.slice(3); if (mm !== Mi) return false; if (H > 12) return hh === H % 24; if (mod === 'a') return hh % 12 === H % 12 && hh < 12; if (mod === 'p') return H === 12 && per === 'noche' ? hh === 0 : hh % 12 === H % 12 && hh >= 12; return hh % 12 === H % 12; };
        var base = (H % 12) * 60 + Mi, c = H > 12 ? [(H % 24) * 60 + Mi] : mod === 'a' ? [base] : mod === 'p' ? [base + 720] : [base, base + 720];
        out.push({ f: f, exp: !!mod || H > 12, c: c }); })(H, Mi, m[3]); }
    return out; }
  /* ¿cada medicina fue nombrada con su propio nombre? («metronidazol y fluconazol» sí; «la crema» con dos cremas no) */
  function propias(n, M) { var W = n.split(' '); return M.every(function (m) { return plano(m.nombre).split(' ').some(function (w) { return w.length > 3 && FORMAS.indexOf(w) < 0 && W.some(function (y) { return casi(y, w); }) && !M.some(function (o) { return o !== m && plano(o.nombre).split(' ').indexOf(w) >= 0; }); }); }); }
  /* 1.17.0 · ayudas para respuestas cortas y por tema */
  var ultimaResp = [], horaReal = '';
  /* 1.20.0 · el micrófono parte los nombres: «flu conazol», «metro nidazol» */
  function unirNombres(n) { if (sinFreno('v120')) return n; var W = n.split(' '), N = [];
    (H.S().meds || []).forEach(function (m) { plano(m.nombre).split(' ').forEach(function (w) { if (w.length > 6 && FORMAS.indexOf(w) < 0) N.push(w); }); });
    for (var i = 0; i < W.length - 1; i++) { if (W[i].length < 3 || W[i + 1].length < 3 || /^(que|una|uno|los|las|del|con|por|para|mis|crema|tome|puse)$/.test(W[i])) continue;
      if (N.indexOf(W[i]) >= 0 || N.indexOf(W[i + 1]) >= 0) continue;
      var w9 = N.filter(function (w) { return casi(W[i] + W[i + 1], w); })[0]; if (w9) W.splice(i, 2, w9); }
    return W.join(' '); }
  /* 1.20.0 · la hora que la persona dice («a las 9 y media», «hace una hora»); si no es clara o es futura, vale la de ahora */
  function horaContada(n, HD, ya) { var a = min(ya), c = null, m;
    if (/\bhace (como )?media hora\b/.test(n)) c = a - 30;
    else if ((m = /\bhace (?:como )?(una|dos|tres|cuatro|\d{1,2}) (hora|horas|minutos)( y media)?\b/.exec(n))) c = a - (isNaN(m[1]) ? NUMH[m[1]] : +m[1]) * (m[2] === 'minutos' ? 1 : 60) - (m[3] ? 30 : 0);
    else if (HD.length === 1 && /\ba las? /.test(n) && !/\bde las? (\d|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)/.test(n)) { var v = HD[0].c.filter(function (x) { return x <= a; }); if (v.length) c = v[v.length - 1]; }
    return c == null || c < 0 || c > a ? '' : F.pad(Math.floor(c / 60)) + ':' + F.pad(c % 60); }
  /* frases cortas, para «más despacio» */
  function porPartes(P) { var o = []; P.forEach(function (t) { String(t).replace(/([.:?])\s+/g, '$1\n').split('\n').forEach(function (f) { var q = f.length > 45 ? f.split(/, (?=[A-ZÁÉÍÓÚ])|; | y (?=[A-ZÁÉÍÓÚ])/) : [f]; q.forEach(function (z, i) { o.push(i < q.length - 1 ? z + '.' : z); }); }); }); return o; }
  function resumenDebe(D) { var D1 = D.filter(function (x) { return !siNec(x.m); }); if (D1.length) D = D1; if (D.length <= 3) return ['Tiene sin marcar: ' + juntar(D.map(deLas)) + '.'];
    return ['Tiene ' + (CUANTAS[D.length] || D.length) + ' dosis sin marcar.', 'Las más recientes: ' + juntar(D.slice(-2).map(deLas)) + '.', 'Las demás las ve en la pantalla.']; }
  var FORMAS2 = [['crema', /\bcrema/], ['ovulo', /ovulo/], ['capsula', /capsula/], ['tableta', /tableta|pastilla/], ['gotas', /gota/], ['jarabe', /jarabe/], ['inyeccion', /inyec|ampolla/]];
  function porForma(n, M) { var f = FORMAS2.filter(function (x) { return new RegExp('\\b' + x[0].slice(0, 5)).test(n) || x[1].test(n); }); if (!f.length) return [];
    return M.filter(function (m) { var d = plano(m.nombre + ' ' + (m.dosis || '') + ' ' + (m.via || '')); return f.some(function (x) { return x[1].test(d); }); }); }
  function blancos(n, nom, M) { var t = nom.slice(); porForma(n, M).forEach(function (m) { if (t.indexOf(m) < 0) t.push(m); }); return t; }
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function horasCorto(m) { if (sinFreno('horascorto') || m.cada || m.horas.length < 4) return horasTxt(m); var d = min(m.horas[1]) - min(m.horas[0]);
    for (var i = 2; i < m.horas.length; i++) if (min(m.horas[i]) - min(m.horas[i - 1]) !== d) return horasTxt(m);
    return d > 0 && d % 60 === 0 ? 'cada ' + (CUANTAS[d / 60] || d / 60) + ' horas, desde ' + decirHora(m.horas[0]) + ' hasta ' + decirHora(m.horas[m.horas.length - 1]) : horasTxt(m); }
  function vecesTxt(m) { if (m.cada) return 'cada ' + m.cada + ' horas'; var k = m.horas.length; return m.dias === 1 && k === 1 ? 'una sola dosis' : k === 1 ? 'una vez al día' : (CUANTAS[k] || k) + ' veces al día'; }
  /* 1.29.0 · otras formas de decir lo mismo: se traducen a frases que Max Salud ya entiende. Freno maxsalud_sin_v129 */
  var CHICOS = [[/\bcremita(s)?\b/g, 'crema$1'], [/\bpastillita(s)?\b/g, 'pastilla$1'], [/\bovulito(s)?\b/g, 'ovulo$1'], [/\bcapsulita(s)?\b/g, 'capsula$1'], [/\btabletita(s)?\b/g, 'tableta$1'],
    [/\bgotita(s)?\b/g, 'gota$1'], [/\bjarabito\b/g, 'jarabe'], [/\bpomadita\b/g, 'pomada'], [/\bmedicinita(s)?\b/g, 'medicina$1']];
  function otrasFormas(n) { if (sinFreno('v129')) return n;
    CHICOS.forEach(function (a) { n = n.replace(a[0], a[1]); });
    var c = n.replace(/\bpor favor\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(repita|repitame|repitalo|repitamelo|repite|repiteme|repitemelo|(me )?(puede|puedes|podria) repetir(me|lo|melo)?)( otra vez| de nuevo)?$/.test(c)) return 'repite';
    if (/^(aun no|todavia no todavia)$/.test(c)) return 'todavia no';
    var LUEGO = '(mas tarde|despues|luego|en un rato|en un ratito|al rato|de aqui a un rato)';
    if (new RegExp('^((ahorita|ahora)( mismo)? no( puedo)? )?(avise|aviseme|avisame|recuerde|recuerdeme|recuerdame|(vuelva|vuelve) a (avisar(me)?|recordar(me)?)) ' + LUEGO + '$').test(c) || new RegExp('^(ahorita|ahora)( mismo)? no puedo ' + LUEGO + '$').test(c)) return 'ahora no puedo';
    if (/^(y )?que (fue lo que )?(me )?(mando|receto|dejo|indico)( a tomar)? (la doctora|el doctor|la medica|el medico|mi doctora|mi doctor|mi medico)$|^(y )?que (fue lo que )?me (mandaron|recetaron)( a tomar)?$/.test(c)) return 'leeme la receta';
    n = n.replace(/\bhasta que (dia|fecha)\b/g, 'hasta cuando').replace(/^(y )?que (dia|fecha) (termino|acabo)\b/, 'cuando $3');
    n = n.replace(/\bme (esta|estan) picando\b/g, 'me pica').replace(/\bme (esta|estan) ardiendo\b/g, 'me arde').replace(/\bme (esta|estan) doliendo\b/g, 'me duele');
    return n;
  }
  /* 1.30.0 · más formas de decirlo y nombres cortos. Freno maxsalud_sin_v130 */
  var CORTOS = [['amoxi', 'amoxicilina'], ['clinda', 'clindamicina'], ['metro', 'metronidazol']];
  function masFormas(n) { if (sinFreno('v130')) return n;
    var M = H.S().meds || [], tiene = function (w) { return M.some(function (m) { return plano(m.nombre + ' ' + (m.dosis || '')).split(' ').indexOf(w) >= 0; }); };
    if (!tiene('pomada') && tiene('crema') && !/\b(herida|piel|cara|mano|pie|pierna|brazo|rodilla|espalda|ojo|grano|quemadura|golpe)\b/.test(n)) n = n.replace(/\bpomada\b/g, 'crema');
    n = n.replace(/\bme (unte|chante)\b(?=.*\b(pastillas?|tabletas?|capsulas?|jarabe)\b)/g, 'me tome').replace(/\bme (unte|chante)\b/g, 'me puse');
    if (tiene('paracetamol')) n = n.replace(/\bacetaminofen\b/g, 'paracetamol'); else if (tiene('acetaminofen')) n = n.replace(/\bparacetamol\b/g, 'acetaminofen');
    CORTOS.forEach(function (c) { if (!tiene(c[1])) return; var x = '\\b' + c[0] + '\\b';
      /* «el metro» también es el transporte: nunca marca, solo sirve para preguntar la hora */
      var si = c[0] === 'metro' ? /\b(a que hora|hasta cuando)\b.*\bmetro\b/.test(n) : /\b(tome|tomo|puse|pongo|aplique|toca|a que hora|hasta cuando)\b|^ya (la |el )?/.test(n);
      if (si) n = n.replace(new RegExp(x, 'g'), c[1]); });
    var m = /^(posponga|pospon|aplace|aplaza|postergue|posterga|deme chance|dame chance)( (en |por )?)(media hora|(un|una|\d+|cinco|diez|quince|veinte|treinta) (minutos?|horas?))$/.exec(n);
    if (m) return 'avisame en ' + m[4];
    if (/^(ya esta )?(ya )?me la pase$/.test(n)) return 'ya la tome';
    if (/^(y )?cuando me (vuelve|vuelven) a tocar$/.test(n)) return 'a que hora es la proxima';
    if (/^(todavia me queda (medicina|medicamento)|me queda (medicina|medicamento) todavia)$/.test(n)) return 'cuantos dias me faltan';
    if (/^(hable|habla|hableme|hablame) (mas )?(duro|fuerte|alto)$/.test(n)) return 'no te oigo';
    if (!sinFreno('v132') && /^me (puse|senti) (muy )?mal$/.test(n)) return 'me siento mal';
    return n;
  }
  /* 1.30.0 · después de «¿cuál fue?», nombrar la medicina no basta si niega, pregunta, piensa hacerlo o habla de otra persona. Freno v130 */
  function noEsSi(n) { return !sinFreno('v130') && /\b(no|nunca|tampoco|todavia|aun|pongo|ponerme|tomo|tomarme|uso|aplico|puedo|debo|voy|quiero|sigo|como|cuando|regla)\b|\bque pasa\b|\bse (puso|tomo)\b|\bmi (hij[ao]|espos[ao]|mama|papa)\b/.test(n); }
  /* 1.31.0 · después de «¿cuál fue?» solo marca una respuesta clara: nombre, forma, hora y palabras de confirmar. Freno v131 */
  var CLARAS = 'si ya claro ok listo bueno aja el la las los lo de del y e me mi le fue era es esa ese solo solamente tambien primero primera tome puse aplique coloque use cumpli tomado puesto aplicado cumplido todas todos ambas ambos una uno dos tres cuatro cinco seis siete ocho nueve diez once doce media cuarto manana tarde noche madrugada mediodia pastilla pastillas tableta tabletas capsula capsulas ovulo ovulos crema cremas gotas jarabe inyeccion ampolla sobre parche spray inhalador unguento supositorio medicina medicamento dosis'.split(' ');
  function soloNombra(n) { var N = []; (H.S().meds || []).forEach(function (m) { plano(m.nombre).split(' ').forEach(function (w) { N.push(w); }); });
    return n.split(' ').filter(Boolean).every(function (w) { return CLARAS.indexOf(w) >= 0 || /^\d{1,2}(:\d{2})?$/.test(w) || N.some(function (x) { return casi(w, x); }); }); }
  /* 1.32.0 · dice que se la puso en otra parte, o que es otra crema: si su receta es oral, vaginal, etc., no se marca. Freno v132 */
  function otroSitio(n, cand) {
    var cos = /\b(bloqueador|protector solar|crema (humectante|hidratante|facial|corporal|dental|de afeitar|para peinar))\b/.exec(n);
    var pt = /\b(?:en|de|para) (?:la |el |las |los |mi |mis )?(cara|mano|pie|pierna|brazo|espalda|labio|cabello|pelo|cuerpo|piel|cuello|rodilla|codo|ojo|oido|nariz)s?\b/.exec(n);
    if (!cos && !pt) return false;
    return cand.length > 0 && !cand.some(function (m) { var t = plano(m.nombre + ' ' + (m.dosis || '') + ' ' + (m.via || '') + ' ' + (m.ind || ''));
      if (cos) return t.indexOf(cos[1]) >= 0;
      var p = pt[1]; return !plano(m.via || '') || t.indexOf(p) >= 0 || /topic|cutane|dermi|en la piel/.test(t) || (p === 'ojo' && /oftalm|ocular/.test(t)) || (p === 'oido' && /otic/.test(t)) || (p === 'nariz' && /nasal/.test(t)) || (/brazo|pierna/.test(p) && /intramus|subcut|inyec/.test(t)); });
  }
  function duda(n) { return !sinFreno('v130') && /\b(nunca|tampoco|no se|no me acuerdo|no recuerdo)\b/.test(n); }
  function entender(texto) { var o = entender0(texto); horaReal = '';
    /* 1.30.0 · con la regla no se responde sí ni no: se manda al médico (lo urgente manda primero) */
    if (!sinFreno('v130') && o && o.p && !o.urg) { var q = limpiar(texto); if (/\b(regla|menstruacion|menstruando|periodo)\b/.test(q) && /\b(me pongo|me puedo poner|puedo (ponerme|usar|tomar|seguir|continuar)|me aplico|me tomo|sigo|debo (ponerme|usar|tomar))\b/.test(q) && !/\bya me (puse|tome|aplique)\b/.test(q)) o = { p: ['Con la regla, eso consúltelo con su médico o farmacéutico antes de seguir.', 'Yo no puedo indicárselo y no marco nada.'], fin: false, med: true }; }
    if (!sinFreno('v126') && o && o.p) { if (o.p.some(function (t) { return /^¿Es algo fuerte o que empezó de golpe/.test(t); })) { o.p = [o.p[0], 'Yo no puedo evaluarlo: hable hoy con su médico.', 'Si es fuerte o empezó de golpe, llame al 911.']; o.med = true; }
      else if (o.p.some(function (t) { return /dosis de más|una que no era|Antes de tomar otra/.test(t); })) o.med = true; } try { if (!(o && o.fin && !o.urg && !sinFreno('v120') && /^(Con gusto|Hasta)/.test(o.p[0])) && !sinFreno('repetir') && o && o.p && o.p.length && !(o.no && !sinFreno('v118')) && !/^(repite|repiteme|repitelo|repitela|otra vez|dime otra vez|mas despacio|dilo|como dijiste|que dijiste|que dijo|perdon|disculpa|no te escuche|no te oi|mande|eh$)/.test(limpiar(texto))) ultimaResp = o.p; } catch (e) {} return o; }
  function entender0(texto) {
    var n = unirNombres(masFormas(otrasFormas(limpiar(texto)))), S = H.S(), meds = nombrada(n), L = hoyL(), ya = horaYa(), debe = L.filter(function (x) { return !x.r.tomada && x.hora <= ya; }), antes = foco, eraCual = esperaCual;
    function r(p, fin) { return { p: p, fin: !!fin }; }
    esperaCual = false; horaReal = '';
    if (!sinFreno('dosisatras') && /\bque dosis\b.*\b(atras\w*|pendient\w*|falt\w*|sin marcar|olvid\w*)\b/.test(n)) n = 'que me falta';
    if (!sinFreno('v129') && /^(ayudeme|ayudame|ayudenme|necesito ayuda|necesito que me ayude)$/.test(n.replace(/\bpor favor\b/g, ' ').replace(/\s+/g, ' ').trim())) return r(['Dígame, ¿qué le pasa?', 'Puedo decirle qué le toca y a qué hora.', 'Si es una urgencia, llame al 911.']);
    /* 1.18.2 · mismas ideas dichas de otra forma */
    if (!sinFreno('v1182')) {
      n = n.replace(/\bremedios?\b/g, 'medicinas');
      if (/^(y )?(en cuanto|cuando) me toca( otra vez| de nuevo)?$/.test(n)) n = 'cuanto falta para la proxima';
      else if (/^(anula|borra|quita|cancela|elimina)( eso| esa| lo ultimo| la ultima| lo que marque)?$/.test(n)) n = 'deshacer';
      else if (/^aun no (la )?(tomo|he tomado|tome)$/.test(n)) n = 'todavia no';
      else if (/^(como funciona (esto|la app|la aplicacion)|que es esto|como te uso|como se usa|como uso esto|que botones hay|estoy confundido|estoy perdido|me perdi|no entiendo nada|empecemos de nuevo|otra vez desde el inicio|no se que hacer)$/.test(n)) n = 'que haces';
      else if (/^(como asi|que quieres decir|y eso que es|explicame eso|que significa eso)$/.test(n)) n = 'no entendi';
      else if (/^cual me (tomo|toca tomar)$/.test(n)) n = 'que me toca';
      else if (/^(no se escucha|no escucho( nada)?|no se oye|no oigo( nada)?)$/.test(n)) n = 'no te oigo';
      else if (/^quien me la receto$/.test(n)) n = 'quien es mi medico'; }
    /* 1.18.0 · frases que no se entendían */
    if (!sinFreno('v118')) {
      if (/^(y )?(ya )?(es|llego) (la )?hora( de (mi|la|las|mis) (medicina|medicinas|pastilla|pastillas|medicamento|medicamentos|dosis)| de tomar( algo)?| de la medicina)?$|^es hora de (tomar|mi medicina|mis medicinas)$/.test(n)) n = 'que me toca ahorita';
      else if (/^(me atrase|me he atrasado|llegue tarde( a| con)?( la| las| mi| mis)?( dosis| pastillas?| medicinas?)?)$/.test(n)) n = 'que me falta';
      else if (/^(y )?en cuanto tiempo (me toca|toca|es|sigue|la proxima|la siguiente)$/.test(n)) n = 'cuanto falta para la proxima';
      else if (/^dime (las|mis) (medicinas|medicamentos|pastillas)$/.test(n)) n = 'leeme la receta';
      else if (/^que (puedo|puedes) (preguntar|preguntarte|preguntarle)$|^que te puedo preguntar$/.test(n)) n = 'que te puedo preguntar'; }
    if (!sinFreno('cuantasson') && /^cuantas son (las|mis) (medicinas|medicamentos|pastillas)$/.test(n)) n = 'cuantas medicinas tengo';
    if (!sinFreno('cuantasson') && /^(tengo|son|eran|deben ser|tiene) (cuatro|cinco|seis|siete|tres|dos|[2-9]) (medicinas|medicamentos|pastillas)( no)?$|^dime las (tres|cuatro|cinco|seis|siete)$/.test(n)) n = 'cuantas medicinas tengo';
    if (!sinFreno('luego') && /^(y )?(luego|la otra|el otro|despues de eso|y despues de esa)$/.test(n)) n = 'que sigue';
    if (!sinFreno('repitede') && /^(repite|repiteme|dime) (lo|eso) de (.+)$/.test(n)) n = 'que me toca ' + /^(?:repite|repiteme|dime) (?:lo|eso) de (.+)$/.exec(n)[1];
    var trasPregunta = preguntado, ofrecido = espera; preguntado = false; espera = ''; var lista = ofrecidas, aMarcar = porMarcar; ofrecidas = []; porMarcar = [];
    if (!sinFreno('v119')) { if (meds.length === 1) foco = meds; if (meds.length && anunciada) anunciada.m = []; if (antes.length && !meds.length && /^(y )?(cual (era|es) (la|su) hora|a que hora (era|es)|que hora (era|es) la de esa)$/.test(n)) n = 'a que hora es esa'; else if (/^(y )?(cual|cuales) (sigue|siguen|viene)( ahora)?$/.test(n)) n = 'que sigue'; }
    /* 1.25.0 · registro seguro: dosis de más, «todo menos…», «de la mañana», lo que hizo otro */
    var o26 = v126(texto, n, S, r); if (o26) return o26;
    if (!sinFreno('v125')) { var o25 = v125(texto, n, S, L, debe, ya, meds, r); if (o25) { if (o25.n) n = o25.n; else return o25; } }
    /* 1.21.0 · más registros y conversación */
    if (!sinFreno('v121')) { leerUltima();
      var pr1 = /\?/.test(texto) || /^(y )?(que|cual|cuales|cuando|a que|cuant|como|puedo|debo|en que)\b/.test(n), ng1 = /\b(no|nunca|tampoco|todavia|aun)\b/.test(n), VY = /\b(tome|puse|aplique|use|cumpli|inyecte)\b/;
      n = n.replace(/\bme eche\b/g, 'me puse');
      /* responde a «¿marco las de anoche?» */
      if (ofrecido === 'marcarayer' && aMarcar.length) {
        if (/^(si|sii+|claro|correcto|exacto|dale|ya|aja|ok|bueno|marca\w*|si por favor|asi es|todas|si todas)$/.test(n)) { var da = aMarcar[0].dia; aMarcar.forEach(function (x) { marcar(S, x.r.id, x.hora, da); }); marcadas = aMarcar.map(function (x) { return x.r.id; }); marcaT = Date.now(); marcaDia = da; guardarUltima(); H.guardar(); pintarInicio(); return r(['Registrado en el día de ayer: ' + juntar(aMarcar.map(corto)) + '.', 'Si me equivoqué, diga: deshacer.']); }
        if (/^(no|no gracias|todavia no|aun no)$/.test(n)) return r(['Muy bien, no la marco.']); }
      /* pasada la medianoche: «ya tomé las de las 10» habla de anoche */
      if (ya < '04:00' && VY.test(n) && !ng1 && !pr1) { var h1 = horasDichas(n), an1 = /\banoche\b/.test(n);
        if (an1 || h1.length) { var d1 = new Date(); d1.setDate(d1.getDate() - 1);
          var A1 = vigentes(S, d1).filter(function (x) { return !x.r.tomada && !x.previa && x.hora >= '18:00' && (!meds.length || meds.indexOf(x.m) >= 0) && (!h1.length || h1.some(function (q) { return q.f(x.hora); })); });
          if (A1.length && !debe.some(function (x) { return h1.some(function (q) { return q.f(x.hora); }); })) { porMarcar = A1; espera = 'marcarayer'; return r(['¿Marco ' + juntar(A1.map(corto)) + ' de anoche, ' + juntar(A1.map(function (x) { return aLa(x.hora); }).filter(function (v, i, a) { return a.indexOf(v) === i; })) + '? Responda sí o no.']); } } }
      /* «ya tomé el losartán y me puse las gotas» */
      if (VY.test(n) && !ng1 && !pr1 && / y /.test(n) && meds.length && !/\b(ayer|anoche|error|mitad|mas)\b/.test(n)) {
        var U1 = meds.slice(), claro1 = true; n.split(/ y (?=(?:ya |me |tambien |la |el |las |los )+)/).forEach(function (c1) { if (meds.some(function (m) { return plano(m.nombre).split(' ').some(function (w) { return w.length > 3 && FORMAS.indexOf(w) < 0 && c1.split(' ').some(function (z) { return casi(z, w); }); }); })) return; var f1 = nombrada(c1).filter(function (m) { return debe.some(function (x) { return x.m === m; }); }); if (f1.length === 1) { if (U1.indexOf(f1[0]) < 0) U1.push(f1[0]); } else claro1 = false; });
        if (claro1 && U1.length > meds.length) { var T1 = unaPorMed(debe.filter(function (x) { return U1.indexOf(x.m) >= 0; })); if (T1.length === U1.length) return r(marcarUnas(T1, debe)); } }
      /* «ya me la tomé» justo después de anunciar una, o «la que me tocaba» */
      var la1 = /^(ya |si |listo )*(me )?la (tome|puse|aplique)( ya)?$/.test(n), de1 = /^(ya |si |listo )*(me )?(tome|puse|aplique) (la de (ahora|ahorita|este momento)|la que (me )?(toca|tocaba|tocaba ahora|toca ahora))$/.test(n);
      if ((de1 || la1 && reciente() && !porTomar) && !(eraCual && lista.length) && !meds.length && debe.length > 1 && ofrecido !== 'marcar') {
        var V1 = vigentesDe(debe), O1 = V1.filter(function (x) { var o1 = via(x.m)[0] === 'oral'; return /\btome\b/.test(n) ? o1 : !o1; }); if (O1.length !== 1 && V1.length === 1) O1 = V1;
        if (O1.length === 1) { porMarcar = O1; espera = 'marcar'; return r(['¿Marco ' + deLas(O1[0]) + ' como cumplida?']); } }
      if (/^ya me (inyecte|pusieron la inyeccion|inyectaron)$/.test(n)) { var I1 = debe.filter(function (x) { return via(x.m)[0] === 'inyeccion'; }); if (I1.length === 1) return r(marcarUnas(I1, debe)); if (!I1.length) return r(['Ahora no tiene ninguna inyección pendiente.']); }
      if (/\bno (puede|logra|esta) respira\w*\b|\bno respira\b|\b(hij|nin|bebe|mama|papa|espos|abuel|herman|niet)\w*\b.*\bno (responde|reacciona|despierta)\b/.test(n)) return urgente();
      /* valores: nunca se interpretan */
      var NUMV = /\d|\b(alt[ao]|baj[ao]|cien|ciento|doscientos|trescientos|cuatrocientos)\b/;
      if (/\b(azucar|glucosa|glicemia|presion|tension|saturacion|oxigeno|colesterol|trigliceridos)\b/.test(n) && NUMV.test(n) && !VY.test(n)) return r(['Yo no puedo interpretar ese valor.', 'Anótelo y dígaselo hoy a su médico. Si se siente mal, llame al 911.']);
      if (!meds.length && !VY.test(n) && /\b(pastilla|medicina|medicamento|la|las)( que es)? (de|para) (la |el |los )?(presion|azucar|diabetes|colesterol|corazon|tiroides|infeccion|dolor|estomago|gastritis|rinon|huesos)\b/.test(n)) return r(['Su receta no me dice para qué es cada medicina.', 'Dígame el nombre, por favor.']);
      /* cambios de receta: no se hacen por voz */
      if (!pr1 && !/\b(hora|alarma|nombre|voz)\b/.test(n) && /\b(quita|quitame|quitale|borra|elimina|saca|suspende|cancela)\b/.test(n) && meds.length) {
        if (marcadas.length === 1 && Date.now() - marcaT < 180000 && meds.length === 1 && String(marcadas[0]).split('-')[1] === String(meds[0].id)) { deshacer(); return r(['Listo, la dejé como pendiente.']); }
        return r(['Por voz no quito medicinas de su receta.', 'Si su médico la cambió, pídale la receta nueva con su código.']); }
      if (!pr1 && /\b(doctor|doctora|medico|medica)\b.*\b(quito|cambio|suspendio|aumento|bajo|subio|agrego|retiro)\b/.test(n) && (meds.length || /\b(dosis|medicina\w*|medicamento\w*|pastilla\w*|receta|tratamiento)\b/.test(n))) return r(['Entendido. Siga lo que le dijo su médico; yo no cambio la receta.', 'Pídale la receta nueva con su código, para que yo le avise bien.']);
      if (!pr1 && /^(ya )?no (la |lo )?(tomo|uso|me pongo)( mas)?\b/.test(n) && /\bya\b/.test(n) && meds.length) return r(['Entendido, no marco nada ni cambio su receta.', 'Antes de dejar una medicina, hable con su médico.']);
      if (!pr1 && /^(quiero )?(agrega|agregar|agregame|anade|anadir|anota|anotar|pon)( otra| una)( medicina| pastilla| medicamento)( nueva| mas)?$/.test(n)) return r(['Toque «Medicinas», abajo, y luego «Anotar una medicina».', 'Anote solo lo que le indicó su médico.']);
      /* otra persona ya la recibió: se confirma */
      if (!ng1 && !pr1 && /\b(ya se|se) (tomo|puso|aplico) (ya )?(la|el|las|los|su|sus) /.test(n) && /\bya\b/.test(n) && !/\b(hij|nin[ao]|bebe|niet|sobrin)/.test(n)) n = 'ya se la tomo';
      /* otra persona se siente mal */
      if (!pr1 && !VY.test(n) && /\b(mi|mis) (hij[ao]s?|mama|papa|espos[ao]|niet[ao]s?|abuel[ao]|herman[ao]|bebe|suegr[ao]|ti[ao])\b.*\b(tiene|le duele|le dio|esta con|esta mal|se siente mal|le pica|esta vomitando|esta mareado|esta mareada|amanecio (mal|con))\b/.test(n) && !/respir|aire|sangr|convuls|desmay|pecho|inconsc|ahog|veneno|trag|tom[oa]\b|reacciona|responde|receta|medicina|pastilla|\bcita\b/.test(n)) return r(['Lamento que esté así. Yo no puedo evaluarlo: llévelo hoy a un médico.', 'Si le cuesta respirar, no responde o empeora, llame al 911.']);
      /* cita, viaje */
      if (!pr1 && !meds.length && !VY.test(n) && /\b(tengo|voy a|tengo que ir|me toca) .*\b(cita|consulta|control|examen|examenes|ecografia|terapia)\b/.test(n)) return r(['Entendido. Yo no llevo citas, solo las medicinas de su receta.', 'Puede mostrarle a su médico lo que ha marcado aquí.']);
      if (!pr1 && /\b(no (llevo|traje|tengo aqui|cargo)|deje|se me quedo|se me quedaron|olvide llevar)\b.*\b(medicinas?|pastillas?|medicamentos?|receta)\b/.test(n)) return r(['Entendido, no marco nada.', 'Qué hacer si no la tiene a su hora, pregúntelo a su médico o farmacéutico.']);
      if (!pr1 && /^(me voy|voy|salgo|estoy|voy a estar|manana (me voy|viajo|salgo))( a ir)? de viaje\b|^(voy a viajar|manana viajo)\b/.test(n)) return r(['Buen viaje. Lleve sus medicinas y su receta.', 'Si va a un lugar con otra hora, pregunte a su médico cómo seguir.']);
      if (!pr1 && /\b(me quedan?|tengo|quedan?) (muy )?poc[ao]s?\b.*\b(pastillas?|medicinas?|tabletas?|capsulas?|gotas|crema|medicamentos?)\b/.test(n)) return r(['Avise a su farmacia o a su médico antes de que se le acabe.']);
      /* datos de la receta */
      if (/^(y )?quien (me )?(hizo|dio|mando|escribio|firmo|indico) (la|mi|esta|esa) receta$/.test(n)) n = 'quien es mi medico';
      if (/\b(de cuando|que fecha|de que fecha|de que dia|cuando (me )?(dieron|hicieron|mandaron))\b.*\breceta\b/.test(n)) { var o1 = (S.meds || []).filter(function (m) { return m.origen && /^\d{4}-\d\d-\d\d/.test(m.origen.fecha || ''); })[0]; return r([o1 ? 'Su receta es del ' + diaTxt(new Date(o1.origen.fecha.slice(0, 10) + 'T12:00:00')) + '.' : 'Su receta no trae la fecha.']); }
      if (/\b(se me vencio|esta vencida|ya vencio|cuando vence|vence)\b.*\breceta\b|\breceta\b.*\b(vencio|vence|vencida)\b/.test(n)) n = 'cuando termino';
      var pt1 = /^(y )?(en|de|para) (que|cual) (ojo|oido|lado|brazo|pierna|parte)\b/.exec(n); if (pt1) { var K1 = (meds.length ? meds : S.meds || []).filter(function (m) { return new RegExp('\\b' + (pt1[4] === 'lado' || pt1[4] === 'parte' ? '(ojo|oido|lado|brazo|pierna|zona|derech[ao]|izquierd[ao])' : pt1[4])).test(plano(m.ind)); }); return r(K1.length ? K1.map(soloInd) : ['Su receta no lo indica. Pregúntele a su médico o farmacéutico.']); }
      if (/^(y )?cuantas unidades\b/.test(n) && !meds.length) { var N1 = (S.meds || []).filter(function (m) { return /\bunidad/.test(plano(m.dosis)); }); if (N1.length) return r(N1.map(function (m) { return corto({ m: m }) + ': ' + dosisH(m.dosis) + ', ' + horasTxt(m) + '.'; })); }
      if (/^(alo|si alo|buenas alo)$/.test(n)) return r(['Aquí estoy. Dígame, ¿qué necesita?']);
    }
    /* 1.20.0 · registros y conversación */
    if (!sinFreno('v120')) {
      var VX = '(?:tome|tomado|puse|puesto|aplique|aplicado|use|usado|cumpli|cumplido)', dijoX = new RegExp('\\b' + VX + '\\b').test(n), negX = /\b(no|nunca|tampoco|todavia|aun)\b/.test(n), pregX = /\?/.test(texto) || /^(y )?(que|cual|cuales|cuando|a que|cuant|como)/.test(n);
      if (/^(y )?(que (registro|registraste|anotaste|anoto|tienes (registrado|anotado))|cuantas (dosis |pastillas |medicinas )?(llevo|he tomado|van)( hoy)?)$/.test(n)) n = 'que he tomado hoy';
      if (dijoX && !negX && !pregX) { var nh = n.replace(/\b(la|las|el|los) de las? (\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)( y (media|cuarto))?( de la (manana|tarde|noche))?/, ' '); horaReal = horaContada(nh, horasDichas(nh), ya); }
      if (dijoX && !negX && !pregX && /\b(dos|tres|cuatro|doble|una|otra)\b/.test(n) && /\b(por (error|equivocacion|accidente)|sin querer|de mas)\b/.test(n)) return { p: ['No la marco.', 'Si tomó una dosis de más, llame ya a su médico o a un farmacéutico para que le digan qué hacer.', 'Si se siente mal, llame al 911.'], fin: true };
      /* responde a «¿marco estas…?» */
      if (ofrecido === 'marcar' && aMarcar.length > 1) {
        var vivas = aMarcar.filter(function (x) { return debe.some(function (d) { return d.r.id === x.r.id; }); }), nomb = debe.filter(function (x) { return meds.indexOf(x.m) >= 0 && vivas.some(function (v) { return v.r.id === x.r.id; }); });
        if (/^(si )?(todas|todos|esas|esos|todo)( si)?$/.test(n) && vivas.length) return r(anotar(vivas));
        if (nomb.length && !/\b(no (tome|puse|la|las|he)|menos|excepto|salvo)\b/.test(n) && /^(no |si )?(solo|solamente|unicamente|la|el|las|los)\b/.test(n)) return r(marcarUnas(unaPorMed(nomb), debe));
        if (/^(no|no gracias|todavia no|aun no|no todavia)$/.test(n)) return r(['Muy bien, no marco ninguna.', 'Dígame el nombre de la que sí cumplió.']); }
      /* «no, era el tinidazol»: quita la equivocada y pone la correcta */
      if (marcadas.length === 1 && Date.now() - marcaT < 180000 && meds.length === 1 && String(marcadas[0]).split('-')[1] !== String(meds[0].id) && !/\bno (la |lo |me )?(tome|puse|he)\b|\?/.test(n) && (/^(no|perdon|ay no|espera|me equivoque|mentira)\b.*\b(era|fue|digo|sino)\b/.test(n) || /^(no|perdon|digo) (la|el)( de)? [a-z]+$/.test(n))) {
        var mal = L.filter(function (x) { return x.r.id === marcadas[0]; }), bien = debe.filter(function (x) { return x.m === meds[0]; }); deshacer();
        var quito = 'Quité ' + (mal.length ? corto(mal[0]) : 'la anterior') + '.';
        if (bien.length === 1) return r([quito].concat(anotar(bien)));
        if (bien.length) { ofrecidas = bien; esperaCual = true; return r([quito, '¿Cuál fue? ' + cap(juntar(bien.map(deLas))) + '.']); }
        var hoyB = L.filter(function (x) { return x.m === meds[0]; }); return r([quito, hoyB.length && hoyB.every(function (x) { return x.r.tomada; }) ? 'Esa ya la tengo registrada.' : hoyB.length ? 'No marqué ' + corto(hoyB[0]) + ': todavía no es su hora.' : 'Esa no le toca hoy.']); }
      /* «ya me puse las dos»: solo esas dos, nunca todo el día */
      var dk = !meds.length && !negX && !pregX && (/^(ya |si |listo )*(me )?(tome|puse|aplique|use|cumpli) (las|los) (dos|tres|cuatro)( ya)?$/.exec(n) || /^(ya |si |listo )*(me )?(tome|puse|aplique|use|cumpli) (ambas|ambos)$/.exec(n) || /^(ya |si |listo )*(me )?(las|los) (dos|tres|cuatro) (me )?(las |los )?(tome|puse|aplique|cumpli)$/.exec(n));
      if (dk) { var kk = /\btres\b/.test(n) ? 3 : /\bcuatro\b/.test(n) ? 4 : 2, vv = vigentesDe(debe), lz = lista.length ? debe.filter(function (x) { return lista.some(function (z) { return z.r.id === x.r.id; }); }) : [];
        var ek = [lz, vv, debe].filter(function (G) { return G.length === kk; })[0]; if (ek) return r(marcarUnas(ek, debe));
        if (debe.length > kk) { ofrecidas = debe; esperaCual = true; return r(['¿Cuáles? Dígame los nombres.'].concat(resumenDebe(debe))); }
        if (debe.length) { porMarcar = debe; espera = 'marcar'; return r(['Solo tiene pendiente ' + juntar(debe.map(deLas)) + '. ¿La marco?']); } }
      /* «ya tomé todo»: nombra y pide un solo sí */
      if (!meds.length && !negX && !pregX && !eraCual && !trasPregunta && ofrecido !== 'marcar' && debe.length > 1 && /^(ya |si |listo )*(me )?(he )?(las |los |lo )?(tome|tomado|puse|cumpli|cumplido|aplique) todo( hoy| lo de hoy)?$/.test(n)) {
        porMarcar = sinFreno('v125') ? debe : sinSiNec(debe); espera = 'marcar'; return r(['¿Marco estas como cumplidas? ' + cap(juntar(porMarcar.map(deLas))) + '.', 'Responda sí o no.']); }
      /* a qué hora la cumplió */
      if (/^(y )?(a que hora|cuando)\b.*\b(me |se )?(la |lo |las |los )?(tome|puse|aplique|marque|cumpli)\b/.test(n) && !/\b(ayer|anoche)\b/.test(n)) {
        var hz = L.filter(function (x) { return x.r.tomada && (!meds.length || meds.indexOf(x.m) >= 0); }); if (!meds.length && marcadas.length && /\b(la|lo)\b/.test(n)) { var ult = hz.filter(function (x) { return marcadas.indexOf(x.r.id) >= 0; }); if (ult.length) hz = ult; }
        if (!hz.length) return r([meds.length ? 'Hoy no tengo registrada ' + juntar(meds.map(function (m) { return corto({ m: m }); })) + '.' : 'Hoy no tengo ninguna registrada.']);
        return r(hz.slice(-4).map(function (x) { return cap(deLas(x)) + ': registrada ' + aHabl(S.tomas[x.dia + '|' + x.r.id]) + '.'; })); }
      /* lo de ayer, tal como quedó registrado */
      if (/\b(ayer|anoche)\b/.test(n) && /^(y )?((ayer|anoche) )?(que|cual|cuales)\b/.test(n) && /\b(tome|tomado|puse|aplique|marque|cumpli|registr\w+|falto|olvide|olvido)\b/.test(n)) {
        var dA = new Date(); dA.setDate(dA.getDate() - 1); var LA = vigentes(S, dA).filter(function (x) { return (!x.previa || x.r.tomada) && (!/\banoche\b/.test(n) || x.hora >= '18:00') && (!meds.length || meds.indexOf(x.m) >= 0); });
        if (!LA.length) return r([/\banoche\b/.test(n) ? 'Anoche no tenía dosis registradas aquí.' : 'Ayer no tenía dosis registradas aquí.']);
        var sA = LA.filter(function (x) { return x.r.tomada; }), nA = LA.filter(function (x) { return !x.r.tomada; }), cu = /\banoche\b/.test(n) ? 'Anoche' : 'Ayer';
        return r([sA.length ? cu + ' marcó: ' + juntar(sA.map(deLas)) + '.' : cu + ' no marcó ninguna dosis.'].concat(nA.length ? ['Sin marcar ' + (nA.length === 1 ? 'quedó: ' : 'quedaron: ') + (nA.length > 3 ? nombres(nA) : juntar(nA.map(deLas))) + '.'] : [])); }
      /* repetir y hablar en frases cortas */
      if (/^(no (le |te |lo |la )?(escuche|oi|alcance a (oir|escuchar))( bien| nada)?|(me )?(puede|puedes) repetir(lo|me)?|que dijo usted|no le (escucho|oigo) bien)$/.test(n)) return r(ultimaResp.length ? ultimaResp : relato());
      if (/^(habl[ae]\w* |dig[ao]\w* |dime(lo)? |repit[ae]\w* )?(un poco |un poquito )?mas (despacio|lento|despacito|lentamente)$/.test(n) && ultimaResp.length) return r(porPartes(ultimaResp));
      if (/^y (con|sin) (el |la |un |una )?(cafe|cafecito|leche|agua|jugo|cola|gaseosa|te|cerveza|vino|alcohol|trago|yogur)$/.test(n)) return r(['Eso no se lo puedo indicar: solo llevo el registro de su receta. Consulte a su médico o farmacéutico.']);
      if (/\b(mediodia|medio dia)\b/.test(n) && !meds.length && !dijoX && !/\b(manana|ayer|antes|despues|avisa\w*|recuerda\w*)\b/.test(n)) { var MD = L.filter(function (x) { return x.hora >= '11:30' && x.hora <= '14:00'; }); if (MD.length) { foco = MD.map(function (x) { return x.m; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); return r(listar(MD, 'Al mediodía:', '')); } }
      if (/^(ahora|ahorita|en este momento|ahora mismo) (no puedo|estoy ocupad[ao])$|^(no puedo|estoy ocupad[ao]) (ahora|ahorita|en este momento)$|^estoy ocupad[ao]$/.test(n)) return r(vigentesDe(debe).length ? posponer(vigentesDe(debe)) : ['No se preocupe. Ahora no tiene ninguna dosis pendiente.']);
      if (/^((solo )?(eso|nada mas)|eso (es|era) (todo)?)$/.test(n) && /\b(nomas|todo|nada mas|solo)\b/.test(plano(texto))) return r(['Con gusto. Que se sienta bien.'], true);
      if (/^(y )?((he|estoy|voy) )?(cumplido|cumpliendo|cumplo)( bien)?( (todo|con todo|(con )?(mi|la|el) (tratamiento|receta|medicina|medicinas)))?$/.test(n)) return r(semana());
    }
    if (trasPregunta && /^(si|sii|claro|ya|si ya|aja|correcto)( (la|las|lo|los))?( (tome|tomamos))?$/.test(n)) { var at = atrasadasDe(debe); if (at.length === 1) return r(anotar(at)); if (at.length) { esperaCual = true; return r(['¿Cuáles? Diga «todas» o el nombre.']); } }
    var debidas = debe, noTodas = /\b(las|los) (otras|otros|demas)\b.*\bno\b/.test(n), siOtras = /\b(las|los) (otras|otros|demas)\b.*\bsi\b/.test(n);
    var suyas = debe.filter(function (x) { return meds.indexOf(x.m) >= 0; }), otras = debe.filter(function (x) { return meds.indexOf(x.m) < 0; });
    var preg = /\?/.test(texto) || /^(que|cual|como|cuando|a que|cuant|ya me|me falta|puedo|debo)/.test(n);
    if (/(ya (se )?(paso|pasaron)\b|esa hora (ya )?paso|ya no eso)/.test(n)) { var prox = L.filter(function (x) { return !x.r.tomada && x.hora > ya; }), h1 = prox[0] && prox[0].hora;
      return r(['Sí, esa hora ya pasó.', h1 ? 'La siguiente es ' + aLa(h1) + ': ' + juntar(prox.filter(function (x) { return x.hora === h1; }).map(function (x) { return x.m.nombre; })) + '.' : 'Por hoy no tiene más dosis.', 'Qué hacer con las atrasadas pregúnteselo a su médico o farmacéutico.']); }
    if (/(que te paso|te (apaga\w*|callas|callaste|quedas callado)|se (me )?apago|estas ahi|me (escuchas|oyes|estas (escuchando|oyendo)))/.test(n)) return r(['Aquí sigo.', 'Si me quedo en pausa, toque a Max y seguimos.']);
    /* 1.17.0 · urgencias, identidad, por tema, horas, volumen, repetir */
    if (!sinFreno('urg2') && /\b(emergencia|auxilio|socorro|ambulancia|me muero|me voy a morir|ayuda urgente|necesito ayuda (urgente|ya|ahora))\b/.test(n)) return urgente();
    var HD = horasDichas(n), nw = n.split(' ').length;
    if (!sinFreno('v1183')) {
      var h3 = new Date().getHours(), noche3 = h3 < 5 || h3 >= 18;
      if (noche3 && /^(ya )?(me )?(voy a dormir|me voy a dormir|a dormir|me acoste|me acuesto|voy a acostarme|me voy a acostar|hasta manana|feliz noche|linda noche|que descanses?|que duermas?( bien)?|nos vemos manana)$/.test(n)) {
        var pn = proximaDosis(S), P3 = ['Que descanse.'];
        if (pn) P3.push((pn.man ? 'Mañana empieza con ' : 'Su próxima dosis es ') + juntar(pn.T.map(corto)) + ', ' + aLa(pn.x.hora) + '.', 'Para esa hora, ponga también una alarma en su teléfono.');
        return r(P3, true); }
      if (/^(que descanses?|que duermas?( bien)?|feliz noche|linda noche|que tenga buena noche)$/.test(n)) return r(['Gracias, igualmente.']);
      if (/^(ya )?(almorce|desayune|cene|merende|comi)( ya)?$/.test(n)) return r(['Muy bien. Yo le aviso a las horas de su receta.']);
      if (/^(voy a|ya voy a|me voy a|ahorita voy a) (almorzar|desayunar|cenar|comer|merendar)$/.test(n)) return r(['Muy bien. Yo le aviso a las horas de su receta.']);
      if (/^(buen provecho|que aproveche|provecho)$/.test(n)) return r(['Gracias.']);
      if (/^ya (termine|acabe|cumpli|hice todo)( todo)?( por hoy| hoy| por ahora)$/.test(n)) { var L3 = vigentes(S, new Date()).filter(function (x) { return !x.previa; }); if (L3.length) return r(['Muy bien.'].concat(pendientesHoy(L3))); }
    }
    if (!sinFreno('v1182')) {
      if (/^(soy|era|fui|siempre fui|soy muy) alergic\w+ (a|al|a la|a los|a las)\b/.test(n)) return r(['Eso es importante. Avise a su médico o farmacéutico antes de tomar cualquier medicina.', 'Yo no puedo indicarle sobre alergias.']);
      if (/\b(lactar|lactancia|amamant\w*|dar de mamar)\b|\b(puedo|se puede) (darselo|darsela|compartir\w*)\b|^puedo darle\b|\bse lo (doy|puedo dar)\b/.test(n)) return r(['Eso no se lo puedo indicar: solo llevo el registro de su receta. Consulte a su médico o farmacéutico.']);
      if (/^(como amaneciste|como amanecio)$/.test(n)) return r(['Bien, gracias. ¿En qué le ayudo?']);
      if (/^(que amable|muy amable|eres (muy )?(bueno|amable|genial|el mejor)|excelente trabajo|que bien)$/.test(n)) return r(['Gracias. Aquí estoy para ayudarle.']);
      if (/^(ya me voy|me voy|me tengo que ir)$/.test(n)) return r(['Hasta luego.'], true);
      if (/^(oye max una pregunta|una pregunta|una consulta|tengo una duda|tengo una pregunta|oye max|dime una cosa)$/.test(n)) return r(['Dígame, ¿qué necesita?']);
      if (/como (veo|pongo|activo|configuro|uso|programo) (las |una |la |mis )?alarmas?$|donde (estan|veo) las alarmas/.test(n)) return r(['Yo aviso a las horas de su receta, con la aplicación abierta.', 'Abajo, en «Alarmas», están los pasos para ponerlas en el calendario de su teléfono.']); }
    if (!sinFreno('urg3') && /\b(me quiero (morir|matar|acabar)|quiero (morirme|matarme|hacerme dano|desaparecer)|no quiero (vivir|seguir viviendo)|me voy a matar|pensando en matarme|ya no quiero vivir)\b/.test(n)) return { p: ['Lamento mucho que se sienta así. Usted es importante.', 'Llame ahora al 911, o pida a alguien de confianza que esté con usted.'], fin: true, urg: true };
    if (!sinFreno('urg3') && /(me falta (el )?(aire|respiracion)|falta de aire|me ahogo|me estoy ahogando|me desmay\w*|perdi el conocimiento|convulsion\w*|sangr\w+ (mucho|abundante|fuerte)|sangro mucho|se me (hincho|inflamo) (la |el )?(cara|lengua|garganta|labios?)|dolor (muy )?fuerte en el pecho)/.test(n)) return urgente();
    if (!sinFreno('v118') && /\b(llama|llamas|llame|llamame|marca|marcame)\b.*\b911\b|^(llama|llame) (al )?911$/.test(n)) return { p: ['No puedo hacer llamadas. Llame usted al 911 ahora.'], fin: true, urg: true };
    if (!sinFreno('v118') && (/^me (tome|puse|use) (dos|tres|otra|el doble)( veces)?$|\bme pase (de|con) (la|las|mi|mis) (dosis|pastillas?|medicinas?|medicamentos?)\b/.test(n)))
      return { p: ['No la marco.', 'Si tomó una dosis de más, llame ya a su médico o a un farmacéutico para que le digan qué hacer.', 'Si se siente mal, llame al 911.'], fin: true };
    /* 1.19.0 · conversación: no marcar lo que no se dijo, y entender lo que cuenta una persona */
    if (!sinFreno('v119')) {
      var VT = '(?:tome|tomado|puse|puesto|aplique|aplicado|use|usado|coloque|colocado|bebi)', dijoTome = new RegExp('\\b' + VT + '\\b').test(n), negado = /\b(no|nunca|tampoco|todavia|aun)\b/.test(n);
      var IR = 'Llame a su médico o farmacéutico y pregúnteles qué hacer. Yo no puedo indicárselo.';
      if (/\b(tome|bebi|trague)\b.*\b(veneno|cloro|raticida|insecticida|detergente|gasolina|desinfectante)\b/.test(n) && !negado) return { p: ['Eso puede ser urgente. Llame ya al 911 o vaya a emergencias, y avise a su médico.'], fin: true, urg: true };
      if (/\b(vomit\w*|escup\w*|tos\w*|orin\w*|heces|popo|evacu\w*)\b.*\bsangre\b|\bno tengo aire\b|\bme duele (mucho |muy fuerte |fuerte )?(el |en el )?pecho\b|\b(frasco|caja|blister|tira) (enter|complet)[ao]\b/.test(n) && !/\bya no\b/.test(n) || /\b(hij[ao]|nin[ao]|bebe|niet[ao]|sobrin[ao]|herman[ao])\b.*\bse (tomo|trago|comio)\b.*\b(mis?|las?|el|una|varias|unas)\b.*\b(pastillas?|medicinas?|medicamentos?|tabletas?|capsulas?|jarabe|crema|receta)\b/.test(n) && !/\bya (se )?(la|las|le)\b|\bsu (pastilla|medicina)\b/.test(n))
        return { p: ['Eso puede ser urgente. Llame ya al 911 o vaya a emergencias, y avise a su médico.'], fin: true, urg: true };
      if (/^ayer no\b.*\bhoy si\b/.test(n)) { n = 'ya la tome'; dijoTome = true; negado = false; }
      /* responde a «¿marco…?» */
      if (ofrecido === 'marcar' && aMarcar.length && /^(si|sii+|claro|correcto|exacto|dale|ya|aja|ok|okey|bueno|marca\w*|si marca\w*|si por favor|asi es)$/.test(n)) return r(anotar(aMarcar.filter(function (x) { return debe.some(function (d) { return d.r.id === x.r.id; }); })));
      if (ofrecido === 'marcar' && /^(no|no gracias|todavia no|aun no|no todavia)$/.test(n)) return r(['Muy bien, no la marco.']);
      /* «la primera», «solo la segunda», «la de la una» después de «¿cuál de ellos?» */
      if (eraCual || trasPregunta) {
        var ops = lista.length ? debe.filter(function (x) { return lista.some(function (z) { return z.r.id === x.r.id; }); }) : atrasadasDe(debe), io = /^(si )?(ya )?(solo |solamente |fue |era )?(la|el|las|los)? ?(primer[ao]?|segund[ao]|tercer[ao]?|ultim[ao])( (si|nomas|no mas))?( (y |pero )?(la|el) (primera|segunda|tercera|ultima|otra) no)?$/.exec(n);
        var dj = /^(ya )?(me )?(tome |cumpli )?(las|los) (dos|tres|cuatro)$|^(ambas|ambos)$/.exec(n); if (dj && ops.length === ({ dos: 2, tres: 3, cuatro: 4 }[dj[5]] || 2)) return r(anotar(ops));
        var pe = /^(si )?(ya )?(solo )?(la|las|el|lo) de la (manana|tarde|noche|madrugada)$/.test(n) && periodoDe(n); if (pe) { var pd = debe.filter(function (x) { return pe(x.hora); }); if (pd.length) return r(marcarUnas(pd, debe)); }
        if (io && ops.length <= 4) { var k0 = { p: 0, s: 1, t: 2, u: ops.length - 1 }[io[5].charAt(0)]; return r(ops[k0] ? marcarUnas([ops[k0]], debe) : ['No tengo tantas. Dígame el nombre.']); }
        if (HD.length && /^(si )?(ya )?(solo |solamente )?(la|el|las|los) (de )?(las?|la) /.test(n + ' ') && !negado) { var ph = debe.filter(function (x) { return HD.some(function (d) { return d.f(x.hora); }); }); if (ph.length) return r(marcarUnas(ph, debe)); } }
      /* acaba de marcar y se corrige */
      if (marcadas.length && Date.now() - marcaT < 180000 && (meds.length || !/\b(crema|ovulo|jarabe|gotas?|inyeccion|parche|sobre)\b/.test(n)) && !/\b(acuerdo|recuerdo|segur[ao]|no se)\b/.test(n) && (/^(no )?(mentira|era broma|perdon no|no era cierto|no es cierto|me confundi|no fue asi)\b/.test(n) || (/^(no|perdon|ay no|espera)\b/.test(n) || /\btodavia no\b/.test(n)) && /\bno\b.*\b(la|lo|las|los|he)\b/.test(n) && /\b(tom\w+|pus\w+|pong\w+|apli\w+|cumpl\w+)\b/.test(n)) && (!meds.length || meds.some(function (m) { return marcadas.some(function (id) { return String(id).split('-')[1] === String(m.id); }); }))) { deshacer(); return r(['Listo, la dejé como pendiente.']); }
      if (/\b(equivoque|confundi) (de|con (la|el|las)) (pastillas?|medicinas?|medicamentos?|dosis|capsula|tableta|crema)\b|\b(tome|puse|use|aplique)\b.*\b(que no (era|me tocaba|debia)|equivocad[ao]|de otra persona|de mi (mama|papa|espos[ao]|hij[ao]|abuel[ao]|herman[ao])|del? (la |mi )?(vecin[ao]|amig[ao]))\b/.test(n)) {
        var dz = marcadas.length && Date.now() - marcaT < 180000 && !dijoTome; if (dz) deshacer();
        return { p: [dz ? 'Listo, quité lo que había marcado.' : 'No la marco.', 'Si tomó una que no era, llame ya a su médico o a un farmacéutico y dígale cuál fue.', 'Si se siente mal, llame al 911.'], fin: true }; }
      if (/\b(vomite|devolvi|escupi)\b.*\b(pastillas?|medicinas?|medicamentos?|tabletas?|capsulas?|jarabe|la)\b/.test(n) || (meds.length && /\b(vomite|escupi)\b/.test(n))) return r(['Antes de tomar otra, llame a su médico o farmacéutico y cuénteselo.', 'Yo no puedo indicarle si debe repetirla. Si se siente mal, llame al 911.']);
      /* duda si la tomó: responde con lo que está registrado; nunca marca */
      if (/\b(creo que|tal vez|quizas?|no se si|no se|no me acuerdo si|no recuerdo si|no estoy segur[ao]|me parece que|a lo mejor|capaz que|no me acuerdo|sera que)\b/.test(n) && (dijoTome || /\b(la|las|lo|los) (tome|puse)\b|^(no me acuerdo|no recuerdo|no estoy segur[ao])( bien)?$/.test(n)) || (!sinFreno('v119') && (trasPregunta || ofrecido === 'marcar') && /^(creo que si|tal vez|quizas?|no se|no estoy segur[ao]|puede ser|parece que si)$/.test(n))) {
        var dq = meds.length ? debe.filter(function (x) { return meds.indexOf(x.m) >= 0; }) : debe, hq_ = L.filter(function (x) { return x.r.tomada && (!meds.length || meds.indexOf(x.m) >= 0); });
        if (!dq.length && hq_.length) return r(['Sí la tengo registrada hoy: ' + juntar(hq_.map(deLas)) + '.']);
        if (dq.length) return r([dq.length > 3 ? 'No están marcadas ' + (CUANTAS[dq.length] || dq.length) + ' dosis de hoy.' : (dq.length === 1 ? 'No está marcada: ' : 'No están marcadas: ') + juntar(dq.map(deLas)) + '.', 'Si no está seguro, no la marco. Antes de tomar otra, pregunte a su médico o farmacéutico.']);
        return r(['Hoy todavía no le tocaba ninguna, y no tengo nada marcado.']); }
      if (/\bno se si (ya )?(puedo|debo|la tomo|me toca)\b|\bsi no (he|ha) (comido|desayunado|almorzado|cenado)\b|\bsin (comer|desayunar)\b/.test(n)) { var fi = meds.length ? meds : antes.length ? antes : vigentesDe(debe).map(function (x) { return x.m; });
        return r(fi.length ? fi.map(soloInd).concat(['Es lo que dice su receta. Si duda, pregunte a su médico o farmacéutico.']) : ['Eso no se lo puedo indicar: solo llevo el registro de su receta. Consulte a su médico o farmacéutico.']); }
      if (/^(ya )?(me )?(la )?tome hoy$/.test(n) && !/\?/.test(texto) && debe.length === 1) { porMarcar = debe; espera = 'marcar'; return r(['¿Marco ' + deLas(debe[0]) + ' como cumplida?']); }
      if (/^(ya |si |si ya |listo |listo ya )*(me )?la (tome|puse|aplique)$/.test(n)) {
        var pt = porTomar && Date.now() - porTomar.t < 7200000 ? vigentesDe(debe).filter(function (x) { return porTomar.ids.indexOf(x.r.id) >= 0; }) : []; porTomar = null; if (pt.length === 1) return r(marcarUnas(pt, debe));
        if (!debe.length && marcadas.length && Date.now() - marcaT < 600000) return r(['Sí, ya la tengo registrada.']); }
      if (dijoTome && !negado && !/\?/.test(texto) && !/^(que|cual|cuales|cuando|a que|cuant)/.test(n)) {
        if (/\b(ayer|anoche|antier|anteayer|la semana pasada)\b/.test(n) && !/\bhoy\b/.test(n)) return r(['Lo de días pasados no lo marco: solo registro las dosis de hoy.'].concat(debe.length ? ['Si ya cumplió la de hoy, diga: ya la tomé.'] : []));
        if (/\b(la mitad|media (pastilla|tableta|capsula|dosis)|un pedazo|un poquito)\b/.test(n)) { var mm_ = meds.length ? meds : debe.map(function (x) { return x.m; }); if (!mm_.some(function (m) { return /\b(media|medio|mitad)\b|½|1\/2|0[.,]5/.test(String(m.dosis).toLowerCase()); })) return r(['No la marco, porque no fue la dosis completa.', IR]); }
        /* «tomé café», «me tomé una aspirina»: no es de la receta → no se marca */
        if (!meds.length && !/(dos veces|doble|de mas|otra vez|de nuevo|segunda vez|sobredosis)/.test(n)) {
          var ob = new RegExp('\\b' + VT + '\\s+(?:ya |hoy |tambien |solo |todas? |todos? )?((?:un|una|unos|unas|el|la|los|las|mi|mis|mucha|mucho|algo de|un poco de|un vaso de|una taza de) )*([a-z]+)').exec(n), ow = ob && ob[2], pron = new RegExp('\\b(la|lo|las|los)( he| ha)? ' + VT + '\\b').test(n);
          var formaSin = ow && /^(crema|ovulo|jarabe|gotas?|parche|inyeccion|ampolla|inhalador|supositorio|unguento|spray)s?$/.test(ow) && !porForma(n, S.meds).length && !(S.meds || []).some(function (m) { return plano(m.nombre + ' ' + m.dosis + ' ' + (m.via || '')).indexOf(ow.slice(0, 5)) >= 0; });
          var esMed = /^(pastill\w*|pasti\w*|medic\w*|dosis|tablet\w*|capsul\w*|ovul\w*|crema\w*|jarabe|gotas?|parche\w*|inyeccion|ampolla|remedios?|tratamiento|receta|tubo|sobre|inhalador|spray|supositorio|unguento|antibiotico|pildora\w*|primer\w*|segund\w*|tercer\w*|ultim\w*|tod[ao]s?|una?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|otr[ao]s?|mism[ao]|siguiente|proxima|anterior|pendientes?|atrasadas?|ellas|ellos|es[ao]s?|est[ae]s?|ya|si|hoy|ahora|ahorita|recien|temprano|tarde|bien|completo|puntual|rapido|tranquil\w*|normal|hace|cuando|como|lo|la|las|los|que|de|del|a|al|en|con|sin|despues|antes|por|para|y|pero|manana|noche|madrugada|mediodia|gracias|max|mi|mis|cada|segun|enseguida|correctamente)$/;
          if (/\b(cerveza|vino|alcohol|ron|whisky|trago|licor|aguardiente|biela)\b/.test(n) && !pron) return r(['Eso no lo registro.', 'Sobre el alcohol y su medicina, pregunte a su médico o farmacéutico.']);
          if (!pron && ow && /^(agua|cafe|cafecito|te|jugo|leche|desayuno|sopa|colada|gaseosa|cola|batido|yogur|avena|caldo|chocolate|merienda|almuerzo|aire|sol|foto|fotos|bus|taxi|avion|carro|siesta)$/.test(ow) && !/\b(pastillas?|medicinas?|medicamentos?|dosis|la tome|las tome)\b/.test(n)) return r(['Muy bien. Eso no lo registro: solo llevo las medicinas de su receta.']);
          if (!pron && /\b(puse|puesto) a \w+r\b/.test(n)) return r(['Le escucho. Yo solo llevo el registro de las medicinas de su receta.']);
          if (!pron && ow && (formaSin || !esMed.test(ow)) && !/\b(pastillas?|medicinas?|medicamentos?|la tome|las tome)\b/.test(n))
            return r(['No encuentro eso en su receta, así que no lo marco.', 'Si es de su receta, dígame el nombre otra vez. Si es otra medicina, cuénteselo a su médico o farmacéutico.']); } }
      /* otra persona la dio: se confirma antes de marcar */
      var yaVoy = /^(ya )(me )?(la|lo|las|los) tomo$/.test(n) && !/tomó/i.test(texto);
      if (!negado && !preg && !yaVoy && (/\b(se|me) (la|lo|las|los) (tomo|puso|aplico|dio|dieron)\b|\b(ya )?(la|lo|las|los) tomo$|\b(la|lo|las|los) (di|dimos)\b|\ble (di|dimos|puse|aplique) (la|las|el|los|su|sus)\b/.test(n)) && (/^ya\b/.test(n) || /\bya\b/.test(n) || /\bdi\b/.test(n)) && !/\b(ahorita|ahora|mismo|casi|luego|despues|voy|entonces)\b/.test(n)) {
        var ds = meds.length ? debe.filter(function (x) { return meds.indexOf(x.m) >= 0; }) : debe; if (!ds.length) return r(['Ahora no tiene ninguna dosis pendiente.']);
        if (ds.length > 1) { ofrecidas = ds; esperaCual = true; return r(['¿Cuál fue? ' + (ds.length > 4 ? 'Dígame el nombre.' : 'Están pendientes: ' + juntar(ds.map(deLas)) + '.')]); }
        porMarcar = ds; espera = 'marcar'; return r(['¿Marco ' + deLas(ds[0]) + ' como cumplida?']); }
      /* todavía no la toma, pero va a hacerlo */
      if (!/^(que|cual|cuando|a que|cuant|como)/.test(n) && !dijoTome && (yaVoy || /\b(ya |ahorita |ya mismo |ya casi )?(me |se )?(la |lo |las |los )?(voy|vamos) a (tomar|poner|aplicar|usar|colocar)(me|se)?(la|lo|las|los)?\b|\b(ahorita|ya mismo|ahora|ya casi|entonces|y|enseguida)( mismo)? (me )?(la|lo|las|los) (tomo|pongo|aplico)$|^me (la|lo|las|los) tomo ahora$|^(me )?(la|lo|las|los) (tomare|pondre)\b/.test(n)) && !/\bno\b/.test(n)) {
        if (debe.length && /\b(noche|tarde|luego|despues|mas tarde|manana|rato)\b/.test(n)) return r(['Entendido, queda sin marcar: ' + (debe.length > 3 ? debe.length + ' dosis' : juntar(debe.map(deLas))) + '.', 'Si quiere cambiar la hora, pregunte a su médico o farmacéutico.']);
        if (vigentesDe(debe).length) { porTomar = { t: Date.now(), ids: vigentesDe(debe).map(function (x) { return x.r.id; }) }; return r(['Muy bien. Cuando la cumpla, dígame: ya la tomé.']); }
        if (debe.length) return r(['Esa hora ya pasó. Qué hacer con una dosis atrasada se lo dice su médico o farmacéutico.']);
        return r(['Ahora no tiene ninguna pendiente.'].concat(pendientesHoy(L))); }
      if (/\bno (me|se|le) (la|lo|las|los)? ?(dieron|dio|di|dimos|puso|puse)\b|\bno se (la|lo|las|los) tomo\b/.test(n) && !/\bcuenta\b/.test(n) && !preg) return r(debe.length ? ['Entendido, queda sin marcar.', 'Qué hacer con esa dosis pregúntelo a su médico o farmacéutico.'] : ['Entendido, no marco nada.']);
      if (/\bno (me |se )?(la |lo |las |los )?(voy a|quiero|pienso) (tomar|poner|usar|seguir)\w*\b|\bno quiero (mas|tomar mas) (pastillas?|medicinas?)\b/.test(n)) return r(['Entendido, no marco nada.', 'Antes de dejar una medicina, hable con su médico.']);
      if (/\b(bote|perdi|se me (cayo|cayeron|perdio|perdieron|dano|rompio))\b.*\b(pastillas?|medicinas?|medicamentos?|tabletas?|capsulas?|cremas?|ovulos?|jarabe|frasco|caja)\b|\bno (tengo|consigo|encuentro|compre|he comprado|alcance a comprar) (la|las|el|los|esa|ese|mi|mis) ?(pastillas?|medicinas?|medicamentos?|crema|remedios?)?$|\bno (la|lo|las|los) (tengo|consigo|encuentro|compre|he comprado)\b|\bno hay\b.*\bfarmacia\b/.test(n)) return r(['Entendido, no marco nada.', 'Avise a su farmacia o a su médico para conseguirla.']);
      if (/\b(quiero|puedes|puede|como|necesito) (borrar|eliminar) (todo|mis datos|la receta)\b/.test(n)) return r(['No borro nada por voz, para cuidar sus datos.']);
      /* cómo se siente */
      if (ofrecido === 'ahora' && /^(yo )?(tambien )?(muy |todo )?bien( (gracias|gracias a dios))?( y (tu|usted))?$/.test(n)) { espera = 'ahora'; return r(['Me alegra. ¿Le digo lo que le corresponde ahora?']); }
      if ((ofrecido === 'ahora' && /^(mal|muy mal|no muy bien|no tan bien|regular|mas o menos|ahi|aqui mas o menos)$/.test(n)) || /\bno (me siento|estoy|me encuentro) (muy |tan )?bien\b/.test(n)) { espera = 'sintoma'; return r(['Lamento que se sienta así.', '¿Es algo fuerte o que empezó de golpe, como dificultad para respirar, dolor en el pecho o hinchazón?']); }
      if ((ofrecido === 'sintoma' || ofrecido === 'sintoma2') && /^(me duele |me empezo |empezo |es |fue )?(desde|hace|ayer|anoche|esta manana)\b/.test(n) && nw <= 7) return r(['Cuénteselo así a su médico hoy mismo. Yo no puedo evaluarlo.', 'Si empeora, llame al 911.']);
      var pero = /\b(pero|aunque|solo que)\b/.test(n);
      if (ofrecido !== 'sintoma' && !pero && (/\b(me siento|estoy|me encuentro|sigo|amaneci) (ya |mucho |muy |un poco |un poquito |bastante |hoy )*(bien|mejor|tranquil[ao]|content[ao]|feliz|recuperad[ao])\b/.test(n) && !/\bno (me siento|estoy|me encuentro|amaneci)\b/.test(n) || /^(ya )?(me duele (mucho )?menos|no (me (duele|arde|pica)|tengo (ya )?(nada de |mas )?(dolor|fiebre|mareos?|nauseas?|tos|vomitos?|ardor|picazon|molestias?)))\b/.test(n) && nw <= 7)) return r(['Me alegra.', 'Siga su receta como se la indicó su médico, y cuéntele cómo va.']);
      if (/\b(me siento|estoy|ando|me puse) (muy |un poco |bien |tan )?(triste|sol[ao]|deprimid[ao]|angustiad[ao]|ansios[ao]|nervios[ao]|preocupad[ao]|desesperad[ao]|estresad[ao])\b/.test(n)) return r(['Lamento que se sienta así. Hablar con alguien de confianza o con su médico puede ayudarle.', 'Si se siente muy mal, llame al 911.']);
      /* fuera de tema: se dice con franqueza */
      if (/^(eres (un |una )?(hombre|mujer|robot|maquina|persona|humano|real|de verdad)|cuantos anos tienes|que edad tienes|donde (vives|estas|naciste)|eres una inteligencia)/.test(n)) return r(['Soy Max, un asistente automático, no una persona.']);
      if (/^(te quiero|te amo|me caes bien)( mucho)?$/.test(n)) return r(['Gracias. Aquí estoy para ayudarle con sus medicinas.']);
      if (/\b(chiste|cancion|cantame|canta|musica|partido|futbol|noticias?|pelicula|clima|presidente|loteria|horoscopo)\b|^(que tiempo hace|va a llover)|^(tengo|estoy) (mucha |mucho |muy )?(hambre|sueno|aburrid[ao]|cansad[ao]|sed)$/.test(n)) return r([/hambre|sueno|aburrid|cansad|\bsed\b/.test(n) ? 'Le entiendo. Yo solo le ayudo con las medicinas de su receta.' : 'De eso no sé. Solo le ayudo con las medicinas de su receta.']);
    }
    /* 1.19.1 · «¿después de las 8?», «¿y después qué más?», «¿qué me toca hoy?» */
    if (!sinFreno('v1191') && !meds.length && !/\b(tome|puse|aplique|marque|cumpli|olvide|ayer|manana me|pasado manana|comer|almorzar|desayunar|cenar)\b/.test(n)) {
      var faltanH = L.filter(function (x) { return !x.r.tomada && x.hora > ya; }), an3 = reciente();
      var diaListo = function () { var pm3 = proximaDosis(S); return ['No tiene más dosis hoy.'].concat(pm3 && pm3.man ? ['Mañana empieza con ' + juntar(pm3.T.map(corto)) + ', ' + aLa(pm3.x.hora) + '.'] : []); };
      if (HD.length && /\bdespues de las?\b/.test(n) && !/\bmanana a las?\b/.test(n)) {
        var cs = HD[HD.length - 1].c, cx = cs.filter(function (c) { return c >= min(ya); })[0]; if (cx == null) cx = cs[cs.length - 1];
        var dsp = faltanH.filter(function (x) { return min(x.hora) > cx; }); if (dsp.length) anunciar(dsp[0].hora, dsp.filter(function (x) { return x.hora === dsp[0].hora; }).map(function (x) { return x.m; }));
        return r(dsp.length ? ['Después de esa hora le toca:'].concat(porHora(dsp)) : ['Después de esa hora no tiene más dosis hoy.'].concat(diaListo().slice(1))); }
      if (an3 && !HD.length && /^(o sea |pero |bueno )*(y )?(despues|luego)( de (eso|esa|esas|ahi))?\b/.test(n) && !/\bmanana\b/.test(n) && nw <= 12) {
        var sg = faltanH.filter(function (x) { return x.hora > an3.h; }); if (!sg.length) return r(an3.todo ? ['Eso es todo por hoy.'].concat(diaListo().slice(1)) : diaListo());
        if (/\b(mas|todo|en el dia|del dia|hoy)\b/.test(n)) return r(['Después le toca:'].concat(porHora(sg)));
        var gs = sg.filter(function (x) { return x.hora === sg[0].hora; }); anunciar(gs[0].hora, gs.map(function (x) { return x.m; }));
        return r(['Después, ' + aLa(gs[0].hora) + ', le corresponde ' + juntar(gs.map(corto)) + '.']); }
      if (!HD.length && L.length && /\b(por hoy|para hoy|hoy dia|en el dia|del dia|todo el dia|durante el dia|(solo|nomas) (por |para )?hoy|hoy (solo|nomas))\b/.test(n) && /\b(que|cual|cuales)\b/.test(n) && /\b(toca|tocan|tocaba|tengo|tenemos|hay|tomar|tomo|corresponde|nomas|solo)\b/.test(n) && !/\b(manana|tarde|noche|madrugada|mediodia|falta|faltan|queda|quedan|dia es|fecha|hora|ahora|ahorita|he|sin marcar|atrasad\w*|pendient\w*)\b/.test(n)) {
        var at3 = atrasadasDe(debe), P9 = deHoy(L); 
        if (at3.length && preguntarUna(at3)) { preguntado = true; esperaCual = at3.length > 1; P9.push(at3.length === 1 ? 'Le pregunto: ¿ya cumplió esa dosis? Responda sí o no.' : 'Le pregunto: ¿ya cumplió esas dosis? Responda sí o no.'); }
        return r(P9); }
    }
    if (!sinFreno('manhora') && HD.length && /\bmanana\b/.test(n) && !/\bde la manana\b/.test(n) && !/\b(tome|puse|aplique|marque|cumpli|avisame|avisa|alarma|alarmas|recuerda|recuerdame|ponme|pon|cambia|cambiame|posponer|pospon|pasado)\b/.test(n)) {
      var dmh = new Date(); dmh.setDate(dmh.getDate() + 1); var cH = HD[HD.length - 1].c, tmh = vigentes(S, dmh).filter(function (x) { return cH.indexOf(min(x.hora)) >= 0; });
      return r(listar(tmh, 'Mañana a esa hora tiene:', 'Mañana a esa hora no tiene dosis.')); }
    if (!sinFreno('horaunica') && HD.length && !/\b(tome|puse|aplique|marque|cumpli|olvide|avisame|avisa|alarma|alarmas|recuerda|recuerdame|ponme|pon|cambia|cambiame|posponer|pospon|manana|pasado|ayer|era|eran|fue|fueron|eso)\b/.test(n) && !/\b(hasta|desde) las\b|\b(son|ya son|es) las?\b/.test(n)
      && ((/\b(que|cual|cuales|cuantas|cuantos|hay|tengo|toca|tocan|tomo|aplico|pongo|hago|corresponde|medicina|medicinas|medicamento|medicamentos|dosis|pastilla|pastillas|algo|sigue)\b/.test(n) && nw <= 10) || (/^(y |no |pero |te dije |dije |pregunte |a las |las |la de |el de |los de |las de |despues de |antes de )/.test(n) && nw <= 10))) {
      var HH = /\bno\b|\b(dije|pregunte|me refiero|quise decir)\b/.test(n) ? HD.slice(-1) : HD, d0 = HH[0], cm = d0.c.filter(function (c) { return c >= min(ya); })[0] || d0.c[d0.c.length - 1];
      var cmTxt = ('0' + Math.floor(cm / 60) % 24).slice(-2) + ':' + ('0' + cm % 60).slice(-2);
      if (/\bdespues de las?\b/.test(n)) { var aft = L.filter(function (x) { return !x.r.tomada && min(x.hora) > cm; }); return r(aft.length ? ['Después de ' + decirHora(cmTxt) + ' le toca:'].concat(porHora(aft)) : ['Después de esa hora no tiene más dosis hoy.']); }
      if (/\bantes de las?\b/.test(n)) { var bef = L.filter(function (x) { return !x.r.tomada && x.hora > ya && min(x.hora) < cm; }); return r(bef.length ? ['Antes de ' + decirHora(cmTxt) + ' le toca:'].concat(porHora(bef)) : ['No le falta nada antes de esa hora.']); }
      var eH = L.filter(function (x) { return HH.some(function (d) { return d.f(x.hora); }); });
      if (!HH.every(function (d) { return d.exp; })) { var fu0 = eH.filter(function (x) { return x.hora > ya; }); if (fu0.length) eH = fu0; }
      if (eH.length) return r((/\bcuant[ao]s\b/.test(n) ? ['A esa hora tiene ' + (CUANTAS[eH.length] || eH.length) + ' dosis.'] : []).concat(porHora(eH)).concat(HH.length > 1 && HH.some(function (d) { return !L.some(function (x) { return d.f(x.hora); }); }) ? ['A la otra hora que dijo no tiene dosis.'] : []));
      var nx = L.filter(function (x) { return !x.r.tomada && x.hora > ya; });
      return r(['A esa hora no tiene dosis.'].concat(nx.length ? ['Lo que sigue es ' + aLa(nx[0].hora) + ': ' + juntar(nx.filter(function (x) { return x.hora === nx[0].hora; }).map(corto)) + '.'] : ['Por hoy no tiene más dosis.'])); }
    if (!sinFreno('ayer') && /^(y )?ayer$|\b(que|cuales)\b.*\bayer\b/.test(n) && !/(tome|puse|aplique)/.test(n)) return r(['Lo de ayer ya pasó.', 'Solo le digo lo de hoy y lo que sigue.']);
    if (!sinFreno('esa') && /^(y )?(esa|ese|esas|esos)( que es| cual es| cual)?$/.test(n)) { if (foco && foco.length === 1) { var fm = foco[0]; return r([corto({ m: fm }) + ': ' + (fm.via ? fm.via + ', ' : '') + dosisH(fm.dosis) + '. ' + (fm.ind ? String(fm.ind).replace(/\.+\s*$/, '') + '.' : 'Su receta no añade otra indicación.')]); } return r(['¿De cuál medicina? Dígame el nombre.']); }
    if (!sinFreno('telmedico') && /(telefono|numero|celular|whatsapp|direccion).*(medico|doctor|doctora|consultorio|clinica)|(medico|doctor|doctora|consultorio|clinica).*(telefono|numero|celular|direccion)/.test(n)) return r(['No tengo ese dato.', 'Búsquelo en su receta de papel o pregunte en el consultorio.']);
    if (!sinFreno('llamar') && !(!sinFreno('v1182') && /\bse llama\b|\bcomo te llamas\b/.test(n)) && /\b(llama|llamar|llamame|llamalo|llamala|marca)\b.*\b(doctor|doctora|medico|medica|consultorio|clinica|farmacia)\b/.test(n)) return r(['No puedo hacer llamadas.', 'Llame usted a su médico o a su consultorio. Si es urgente, llame al 911.']);
    if (!sinFreno('quienmedico') && /(quien es|como se llama|cual es|nombre de)\b.*\b(mi )?(medico|doctor|doctora|consultorio)|quien (me )?(receto|atiende|atendio|mando)/.test(n)) { var oo = (S.meds || []).filter(function (m) { return m.origen && m.origen.medico; })[0];
      return r(oo ? ['Su receta es de ' + oo.origen.medico + (oo.origen.consultorio ? ', ' + oo.origen.consultorio : '') + '.'] : ['Su receta no trae el nombre de su médico.', 'Revise su receta de papel o pregunte en el consultorio.']); }
    if (!sinFreno('quedijo') && /que (dijo|dice|indico|receto|mando|ordeno) (el |la |mi )?(medico|doctor|doctora)/.test(n)) return r(['Yo solo sé lo que dice su receta.', 'Diga: léeme la receta.']);
    if (!sinFreno('identidad') && /^(y )?(que (haces|eres|sabes hacer|puedes (hacer|decir|decirme)|te puedo (decir|preguntar)|puedo (decirte|preguntarte))|para que (sirves|sirve (esto|esta app|la app|la aplicacion|max))|quien eres|como te llamas)\b/.test(n)) return r(['Soy Max, un asistente automático, no una persona.', 'Le digo qué le toca, a qué hora y hasta cuándo, y llevo el registro de lo que ya cumplió.', 'No reemplazo a su médico. Pruebe: ¿qué me toca?']);
    if (!sinFreno('apagate') && /^(apagate|duermete|descansa|ya puedes apagarte)$/.test(n)) return r(['Hasta luego.'], true);
    if (!sinFreno('despedida') && /^(chao|chau|adios|hasta luego|hasta manana|nos vemos)$/.test(n)) return r(['Hasta luego.'], true);
    if (!sinFreno('volumen') && /(mas fuerte|mas alto|sube (el )?volumen|subir (el )?volumen|no te oigo|no se oye|no te escucho|casi no se oye)/.test(n) && !/\bme (escuchas|oyes)\b/.test(n)) return r(['Suba el volumen de su teléfono con los botones del lado.']);
    if (!sinFreno('volumen') && /(mas bajo|baja (el )?volumen|bajar (el )?volumen|mas bajito)/.test(n)) return r(['Baje el volumen de su teléfono con los botones del lado.']);
    if (!sinFreno('repetir') && /^(repite|repiteme|repitelo|repitela|otra vez|dime otra vez|mas despacio|dilo (otra vez|de nuevo)|como dijiste|que dijiste|que dijo|perdon( que dijiste)?|disculpa( que dijiste)?|no te (escuche|oi)|no (te )?oi bien|mande|eh|como)$/.test(n)) return r(ultimaResp.length ? ultimaResp : relato());
    if (!sinFreno('quehago') && /(que (hago|debo hacer|hacemos)|y ahora que|que se hace)\b.*(con (eso|esa|esas|esos|ellas|ellos|las que|la que|las dosis|la dosis)|si no (he |las |la )?(cumpli|tome|marque)|atrasad|olvid|no (las |la )?tome|no (he )?cumplid)|^que hago con (las|la|esa|eso)\b/.test(n)) return r(['Qué hacer con una dosis atrasada se lo dice su médico o su farmacéutico.', 'Yo no cambio su receta ni le digo si tomarla.']);
    if (!sinFreno('porquesin') && /por que (quedaron|quedan|estan|hay|salen|tengo|me salen).*(sin marcar|atrasad|pendiente)|por que.*sin marcar/.test(n)) return r(debe.length ? ['Quedan sin marcar porque no me avisó que las cumplió. Yo solo sé lo que usted me dice.'].concat(resumenDebe(debe)) : ['No tiene nada sin marcar.']);
    if (!sinFreno('deque') && (/\bde que (es|son|sirve|sirven)\b|contra que (es|sirve)|que (cura|trata|enfermedad)/.test(n) || (meds.length && /^que (es|son) (el|la|los|las|mi|mis)\b/.test(n)))) return r(['Para qué sirve cada medicina se lo explica su médico o su farmacéutico.', 'Yo solo llevo el registro de su receta.']);
    if (!sinFreno('rato') && /(dentro de un rato|en un rato|en un ratito|en un momento|mas rato)/.test(n) && (/(que|cual).*(toca|tengo|sigue|hay)/.test(n) || (!sinFreno('v118') && /^(y )?(dentro de|en|mas) (un )?(rato|ratito|momento)$/.test(n)))) { var fr = L.filter(function (x) { return !x.r.tomada && x.hora > ya; });
      return r(fr.length ? ['Lo siguiente es ' + aLa(fr[0].hora) + ': ' + juntar(fr.filter(function (x) { return x.hora === fr[0].hora; }).map(corto)) + '.'] : ['Por hoy no tiene más dosis.']); }
    if (!sinFreno('quedahoy') && /^(y )?(que|cuales?) (me )?(queda|quedan)( por| para)? hoy$|^que me queda por (hacer|tomar|poner)( hoy)?$/.test(n)) return r(pendientesHoy(L));
    var vent = /(en|dentro de) (la )?(proxima|siguiente) hora|(en|dentro de) (una|1|dos|2|tres|3|media) horas?|en (15|30|45|60|90) minutos|en media hora/.exec(n);
    if (!sinFreno('enunahora') && vent && (/(que|cual|tengo|toca|hay|me toca)/.test(n) || (!sinFreno('v118') && /^(y )?(en|dentro de) /.test(n))) && !/(tome|puse|aplique)/.test(n)) {
      var W = /proxima|siguiente/.test(vent[0]) ? 60 : /media/.test(vent[0]) ? 30 : /(15|30|45|60|90) min/.test(vent[0]) ? +/(\d+) min/.exec(vent[0])[1] : /(dos|2)/.test(vent[0]) ? 120 : /(tres|3)/.test(vent[0]) ? 180 : 60;
      var vL = L.filter(function (x) { return !x.r.tomada && min(x.hora) > min(ya) && min(x.hora) <= min(ya) + W; });
      if (vL.length) return r(porHora(vL));
      var fu = L.filter(function (x) { return !x.r.tomada && x.hora > ya; });
      return r(['En ese tiempo no tiene dosis.'].concat(fu.length ? ['Lo siguiente es ' + aLa(fu[0].hora) + ': ' + juntar(fu.filter(function (x) { return x.hora === fu[0].hora; }).map(corto)) + '.'] : ['Por hoy no tiene más dosis.'])); }
    if (!sinFreno('ultima') && /(a que hora (fue|era|tome|me tome|puse)( la)? ultima|cual (fue|es) la ultima|la ultima (que )?(tome|tomada|marque|puse)|^la ultima$|^la anterior$|^la de antes$)/.test(n)) {
      var hh_ = L.filter(function (x) { return x.r.tomada; }); return r(hh_.length ? ['La última que marcó hoy fue ' + deLas(hh_[hh_.length - 1]) + '.'] : ['Todavía no ha marcado ninguna dosis hoy.']); }
    var hq = horaA(n) || horaDicha(n);
    if (!sinFreno('quetomehora') && hq && /^(y )?(que|cual(es)?) (medicinas? |dosis )?(me )?(tome|puse|aplique|marque|cumpli)\b/.test(n)) {
      var qT = L.filter(function (x) { return hq(x.hora); });
      return r(qT.length ? qT.map(function (x) { return deLas(x) + ': ' + (x.r.tomada ? 'ya la marcó.' : 'sin marcar.'); }) : ['A esa hora no tiene dosis.']); }
    if (!sinFreno('faltanhoy') && /cuantas (dosis|pastillas|medicinas|tomas|veces) (me )?(faltan|falta|quedan|restan)( por (tomar|cumplir|marcar))? hoy|cuantas (dosis )?(tengo|debo)( que)? (tomar|cumplir) hoy|cuantas (dosis )?me quedan hoy|cuantas dosis me faltan\b/.test(n)) {
      var nl = L.filter(function (x) { return !x.r.tomada && x.hora > ya; }).length;
      return r(debe.length + nl ? ['Hoy le ' + (debe.length + nl === 1 ? 'falta una dosis' : 'faltan ' + (CUANTAS[debe.length + nl] || (debe.length + nl)) + ' dosis') + (debe.length ? ': ' + (CUANTAS[debe.length] || debe.length) + ' sin marcar' + (nl ? ' y ' + (CUANTAS[nl] || nl) + ' por venir.' : '.') : ' por venir.')] : ['Hoy no le falta ninguna dosis.']); }
    if (!sinFreno('horaactual') && /^(que hora es|me das la hora|dime la hora|la hora)$/.test(n)) return r([sinFreno('v1183') ? 'Son las ' + horaYa() + '.' : (function (t) { return (esUna(t) ? 'Es ' : 'Son ') + t + '.'; })(horaHablada(horaYa()))]);
    if (!sinFreno('diaactual') && /^(que (dia|fecha) es( hoy)?|a cuanto estamos|fecha de hoy|que dia estamos)$/.test(n)) { var hoyD = new Date(); return r(['Hoy es ' + DIAS[hoyD.getDay()] + ' ' + diaTxt(hoyD) + '.']); }
    if (!sinFreno('empece') && (S.meds || []).length && /(cuando (empece|empieza|inicie|comence|empezo|arranca)|desde cuando)/.test(n)) { var mE = meds.length ? meds : S.meds, dE = new Date(mE[0].desde + 'T12:00:00'); return r(['Su ' + (meds.length ? corto({ m: mE[0] }) : 'tratamiento') + ' empieza el ' + diaTxt(dE) + '.']); }
    if (!sinFreno('yaterm') && /^ya (termine|acabe)( todo| con todo)?$/.test(n)) return r(['Si ya cumplió las dosis de hoy, diga: las tomé todas, y las marco.', 'Si terminó su tratamiento, avise a su médico.']);
    if (!sinFreno('nombres') && (S.meds || []).length && /^(dime )?(los )?nombres?( de (mis|las) (medicinas|medicamentos|pastillas))?$|^(como se llaman|cuales son) (mis|las) (medicinas|medicamentos|pastillas)$/.test(n)) return r(['Sus medicinas son: ' + juntar(S.meds.map(function (m) { return corto({ m: m }); })) + '.']);
    if (!sinFreno('apagaralarma') && /(apaga|quita|silencia|desactiva|cancela)\w* (las |los |el |la )?(alarmas?|avisos?|recordatorios?|sonido)/.test(n)) return r(['No puedo apagar los avisos desde aquí.', 'Puede silenciar su teléfono o cerrar la aplicación.']);
    if (!sinFreno('borrarvoz') && /^(borra|elimina|quita|saca)(me)? (todo|todas|todos|la receta|mis datos|la medicina|las medicinas|las pastillas)$/.test(n)) return r(['No borro nada por voz.', 'Para quitar sus datos use «Borrar mis datos» en la aplicación.']);
    var tg = blancos(n, meds, S.meds || []); if (!sinFreno('v119') && !tg.length && antes.length === 1 && /^y (hasta cuando|(por )?cuantos dias|cuando termina|cuanto dura)\b/.test(n)) tg = antes;
    if (!sinFreno('cuandohora') && tg.length && (/(a que hora|cuando|que horas?)\b/.test(n) || (!sinFreno('metoca') && /\b(me )?toca\b/.test(n) && !/(ahora|ahorita|ya|hoy|esta|ma[nñ]ana)/.test(n))) && !/(tome|puse|aplique|ayer|manana|marque|cumpli)/.test(n)) { foco = tg;
      return r(tg.map(function (m) { return corto({ m: m }) + ': ' + horasCorto(m) + (m.dias === 1 ? ', una sola dosis' : m.dias ? ', hasta el ' + diaTxt(fechaFin(m)) : '') + '.'; })); }
    if (!sinFreno('veces') && /(cuantas veces( al dia| por dia| tengo| se toma| lo tomo)?|cada cuanto|cuantas dosis (al|por) dia)/.test(n) && !/(tome|puse|aplique|hoy)/.test(n)) { var tv = tg.length ? tg : (S.meds || []); if (tg.length) foco = tg;
      return r(tv.map(function (m) { return corto({ m: m }) + ': ' + vecesTxt(m) + (m.cada ? '' : ' (' + horasCorto(m) + ')') + '.'; })); }
    if (!sinFreno('comosetoma') && tg.length && (/^(y )?como (se |me |la |lo |las |los )?(tomo|toma|pongo|pone|aplico|aplica|uso|usa|inserto|coloco|tomar|poner|aplicar)\b/.test(n) || /\bcon que (se )?(toma|pone|aplica|usa)\b/.test(n))) { foco = tg;
      return r(tg.map(function (m) { return corto({ m: m }) + ': ' + (m.via ? m.via + ', ' : '') + dosisH(m.dosis) + '. ' + (m.ind ? String(m.ind).replace(/\.+\s*$/, '') + '.' : 'Su receta no añade otra indicación.'); })); }
    if (!sinFreno('duracion2') && (S.meds || []).length && (/(por cuantos dias|cuanto dura|cuanto tiempo (dura|tengo|debo)|cuando termina|que me falta para terminar|cuanto me falta para terminar|cuantos dias me (faltan|quedan)|hasta cuando)/.test(n) || (!sinFreno('cuantosdias') && tg.length && /\bcuantos dias\b/.test(n))) && !/(tome|puse|aplique)/.test(n)) { var td = (tg.length ? tg : S.meds).filter(function (m) { return m.dias; });
      if (td.length) { if (tg.length) foco = tg; var fin_ = td.map(function (m) { return diaTxt(fechaFin(m)); }), mx = td.reduce(function (a, m) { return fechaFin(m) > a ? fechaFin(m) : a; }, fechaFin(td[0])), hoy0 = new Date(F.iso(new Date()) + 'T12:00:00'), qd = Math.round((mx.getTime() - hoy0.getTime()) / 86400000);
        var multi = td.filter(function (m) { return m.dias > 1; }), same = multi.every(function (m) { return diaTxt(fechaFin(m)) === diaTxt(fechaFin(multi[0])); });
        var tl = qd < 0 ? 'Ya terminó.' : qd === 0 ? 'Hoy es el último día.' : qd === 1 ? 'Le queda 1 día después de hoy.' : 'Le quedan ' + qd + ' días después de hoy.';
        if (multi.length && same && td.length === (tg.length ? tg : S.meds).length) return r(['Su tratamiento es hasta el ' + diaTxt(mx) + '.', tl]);
        return r(td.map(function (m) { return corto({ m: m }) + ': ' + (m.dias === 1 && m.horas.length === 1 ? 'una sola dosis' : 'hasta el ' + diaTxt(fechaFin(m))) + '.'; }).concat([tl])); } }
    /* 1.16.0 · olvidos, lo marcado, qué hay a cierta hora, negativas claras */
    var REF = 'Eso no se lo puedo indicar: solo llevo el registro de su receta. Consulte a su médico o farmacéutico.';
    var esPreg = /\?/.test(texto) || /^(que|cual|cuales|cuantas?|tengo|hay|me falta|dime|dame)\b/.test(n);
    if (!sinFreno('insulto') && n.split(' ').length <= 5 && /\b(loco|loca|tonto|tonta|estupid\w+|idiota|inutil|burro|burra)\b/.test(n)) return r(['Disculpe. Solo soy un asistente automático.', '¿Le ayudo con sus medicinas?']);
    if (!sinFreno('negativas') && /(doblar|duplicar|el doble|tomar (dos|mas) de|es obligatori|y si no (la|lo|las|los) (tomo|pongo|uso|aplico)|si no (la|lo|las|los) (tomo|pongo|uso|aplico)|por que (tengo que|debo) (tomar|usar|ponerme|aplicar)|(puedo|cuando puedo) (ya )?dejar|es normal|es peligroso|hace dano|puedo seguir)/.test(n)) return r([REF]);
    if (!sinFreno('terminado') && /(termine|acabe) (con )?(el|mi|las|los|la) (tratamiento|medicina|medicinas|pastillas|receta|antibiotico)|se me (acabaron|terminaron|acabo|termino)\b/.test(n)) return r(['Si ya terminó o se le acabó, avise a su médico o vaya a su farmacia.', 'Yo no cambio nada de su receta.']);
    var hP = horaDicha(n) || periodoDe(n);
    if (!sinFreno('negdosis') && !esPreg && (meds.length || hP) && (/\bno\b.*\b(tome|tomado|puse|aplique|use|coloque|cumpli)\b|\b(tome|puse|aplique|use|coloque|cumpli)\b.*\bno\b|\b(me olvide|se me (olvido|paso|fue)|olvide)\b/.test(n))) {
      var cN = debe.filter(function (x) { return (!meds.length || meds.indexOf(x.m) >= 0) && (!hP || hP(x.hora)); });
      if (cN.length && cN.length < debe.length + 1) return r(['Entendido: ' + juntar(cN.map(deLas)) + (cN.length === 1 ? ' queda sin marcar.' : ' quedan sin marcar.'), 'Qué hacer con ' + (cN.length === 1 ? 'esa dosis' : 'esas dosis') + ' pregúntelo a su médico o farmacéutico.']); }
    if (!sinFreno('olvidoq') && (/(que|cuales?|cuantas?)\b.*\b(olvid\w+|atrasad\w+|sin marcar)\b|\b(cuales?|que (dosis )?) ?no (me )?(tome|marque|cumpli|puse)|(tengo|hay) (algo|alguna|alguno)( dosis| medicina| pastilla)? (atrasad\w+|pendiente|sin marcar)|me falta algo atrasado/.test(n))) {
      return r(debe.length ? resumenDebe(debe).concat(['Si ya la cumplió, diga: ya la tomé.']) : ['No tiene nada atrasado.'].concat(L.filter(function (x) { return !x.r.tomada && x.hora > ya; }).length ? ['Lo que sigue es ' + aLa(L.filter(function (x) { return !x.r.tomada && x.hora > ya; })[0].hora) + '.'] : [])); }
    if (!sinFreno('hechas') && /(que|cuales?) (ya )?(he |ya )?(tome|tomado|puse|puesto|cumpli|cumplido|marque|marcado)( hoy)?$|(que|cuales?) (he |ya )?(tomado|puesto|cumplido|marcado) hoy|(que|cuales?) medicinas (ya )?(tome|he tomado)/.test(n) && !hP) {
      var hechas_ = L.filter(function (x) { return x.r.tomada; });
      return r(hechas_.length ? ['Hoy ha marcado: ' + juntar(hechas_.map(deLas)) + '.'].concat(debe.length ? ['Sin marcar: ' + nombres(debe) + '.'] : []) : ['Todavía no ha marcado ninguna dosis hoy.']); }
    var hA = horaA(n);
    var hX = hA || (/\b(la|las) de las?\b/.test(n) && horaDicha(n));
    if (!sinFreno('porhora') && hX && !/(tome|puse|aplique|marque|cumpli|manana)/.test(n) && ((/\b(que|cual|cuales)\b/.test(n) && /\b(tengo|toca|hay|corresponde|aplico|tomo|sigue)\b/.test(n)) || /^y (la|las) de las?\b/.test(n))) {
      var enH = L.filter(function (x) { return hX(x.hora); });
      return r(enH.length ? porHora(enH) : ['A esa hora no tiene dosis.'].concat(L.filter(function (x) { return !x.r.tomada && x.hora > ya; }).length ? ['Lo que sigue es ' + aLa(L.filter(function (x) { return !x.r.tomada && x.hora > ya; })[0].hora) + '.'] : [])); }
    if (!sinFreno('aldia') && /^(ya )?(estoy|voy) (al dia|bien)( con (mis|las) (medicinas|dosis|pastillas))?$/.test(n))
      return r(debe.length ? resumenDebe(debe) : ['Sí, está al día con lo que ya le tocaba.']);
    if (!sinFreno('diahoy') && !debe.length && /^(que|dime|dame)\b.*\b(tengo|me toca|hay|debo hacer|tengo que hacer|tomo|aplico)\b.*\bhoy\b|\b(todo lo de hoy|todo para hoy)\b/.test(n) && !hP) return r(deHoy(L));
    /* se olvidó: nunca se indica si tomarla ahora, después o doble */
    if (/(me olvide|se me (olvido|paso|fue)|olvide (tomar|poner|aplicar|colocar)\w*|no me acorde)/.test(n)) return r(['Entendido' + (debe.length ? ': quedan sin marcar ' + nombres(debe) : '') + '.', 'Qué hacer con esa dosis no se lo puedo indicar: consulte a su médico o farmacéutico.']);
    var tardias = debe.filter(function (x) { return min(ya) - min(x.hora) > 60; });
    if (tardias.length && (/(por que (me )?(preguntas?|pregunta)|que me (estas |esta )?preguntando|me (estas|esta) (preguntando|diciendo)|preguntandome)/.test(n) || /^(no (te |le )?(entiendo|entendi)|como asi)$/.test(n))) { preguntado = true; esperaCual = tardias.length > 1;
      return r(['Le pregunto porque la hora ya pasó y no está' + (tardias.length === 1 ? '' : 'n') + ' marcada' + (tardias.length === 1 ? '' : 's') + ': ' + nombres(tardias) + '.', 'Si ya cumplió, diga «sí». Si no, diga «no».']); }
    /* se queja de que no le entiende o pregunta cómo marcar */
    if (/(compren|entiend|entendi)/.test(n) && n.split(' ').length > 1 || /como (marco|registro|anoto|le digo|te digo)/.test(n)) return r(['Con gusto le explico.', 'Diga, por ejemplo: «ya tomé ' + (!sinFreno('ejemplo118') && (S.meds || [])[0] && (S.meds[0].nombre || S.meds[0].n) ? String(S.meds[0].nombre || S.meds[0].n).split(' ')[0].toLowerCase() : 'el paracetamol') + '», «las cumplí todas», «solo la primera no» o «no las he cumplido».', 'Y si me equivoco, diga: deshacer.']);
    if (meds.length && !preg && debe.length) {
      if (/\b(menos|excepto|salvo)\b/.test(n)) return r(marcarUnas(otras, debe));
      if (noTodas) return r(marcarUnas(suyas, debe));
      if (siOtras && /\bno\b/.test(n)) return r(marcarUnas(otras, debe));
      if (/\b(solo|solamente|unicamente)\b/.test(n) && !/\bno\b/.test(n)) return r(marcarUnas(unaPorMed(suyas), debe));
      if (/\bsi\b/.test(n) && /\bno\b/.test(n) && !duda(n)) { var antes_ = n.split(/\bpero\b|\by\b/)[0]; var p30 = !sinFreno('v130') && /^((?:(?!\bno\b).)*?\bsi\b).*\bno\b/.exec(antes_); if (p30) antes_ = p30[1]; var mios = debe.filter(function (x) { return plano(x.m.nombre).split(' ').some(function (w) { return w.length > 3 && antes_.split(' ').some(function (y) { return casi(y, w); }); }); });
        return r(marcarUnas(/\bno\b/.test(antes_) ? otras : mios, debe)); }
      if (/\bsi$/.test(n) && !duda(n) && !/^si\b.*\btome\b.*\?/.test(n)) return r(marcarUnas(suyas, debe));
    }
    if (/\b(ninguna|ninguno)\b/.test(n) || /\bno\b[a-z ]{0,20}\bcumpl\w+/.test(n) && !/como|si cumpl/.test(n)) return r(['Entendido, quedan sin marcar' + (debe.length ? ': ' + nombres(debe) : '') + '.', 'Si no sabe qué hacer con una dosis atrasada, pregunte a su médico.']);
    if ((trasPregunta || eraCual) && /^(si )?(ya )?(las |los )?(todas|todos|las dos|las tres|las cuatro)( (si|ya|las cumpli))?$/.test(n) && debe.length) return r(anotar(sinFreno('v125') ? debe : sinSiNec(debe)));
    if (/\b(medicinas?|medicamentos?|pastillas?|remedios)\b.*\bhoy\b|\bpara hoy\b/.test(n) && !/falta|pendiente|queda|tome|cumpl/.test(n)) { var dh = deHoy(L); var at_ = atrasadas(L); if (at_.length && preguntarUna(at_)) { preguntado = true; esperaCual = at_.length > 1; dh.push(at_.length === 1 ? 'Le pregunto: ¿ya cumplió esa dosis? Responda sí o no.' : 'Le pregunto: ¿ya cumplió esas dosis? Responda sí o no.'); } return r(dh); }
    if (trasPregunta && /^(no|todavia no|aun no|no todavia)$/.test(n)) return r(['Entendido, quedan pendientes. Si no sabe qué hacer con una dosis atrasada, pregunte a su médico.']);
    if (/(en (10|diez) minutos|en un (rato|momento|ratito)|mas tarde (la )?(tomo|avisame|recuerdame)|recuerdame(lo)? (mas tarde|despues|luego)|avisame (mas tarde|despues|luego)|posponlo|posponer|pospon)/.test(n)) { var pp = debe.filter(function (x) { return min(ya) - min(x.hora) <= 60; }); return r(pp.length ? posponer(pp) : ['Ahora no tiene ninguna dosis para posponer.']); }
    if (/como (lo )?(sabe|sabes|supo|se entera|va a saber)|quien le (dijo|conto)|como sabe (si|que)/.test(n)) return r(['Solo lo sé por lo que usted me confirma: al tocar «Listo» o al decirme «ya la tomé».', 'Yo no puedo ver si usted la tomó.']);
    if (/(como (voy|he ido|me fue)|mi (avance|historial|progreso|cumplimiento)|esta semana|cuant\w+ (he )?cumpli)/.test(n)) return r(semana());
    var si = /^(si|sii+|claro|por favor|si por favor|si claro|bueno|ya|dale|a ver|si dime|si digame|si quiero|ok|okey|okay|vale|perfecto|de acuerdo|esta bien|adelante|dime|digame|empieza|claro que si)$/.test(plano(texto)), no = /^((por (el momento|ahora|hoy)|de momento|por lo pronto) )?(ya )?(no|nada)( (no|nada|mas|gracias|por (el momento|ahora|hoy)|todavia))*$/.test(n) && !/todavia$/.test(n) || /^(eso es todo|por ahora no gracias)$/.test(n);
    if (ofrecido === 'sintoma') {
      if (/^(no|no mucho|no tanto|no muy fuerte|es leve|leve|poco|un poco|poquito|algo|suave|no es (fuerte|grave|mucho|tan fuerte))$/.test(n) || /^(no )?(es |esta )?(leve|suave)\b/.test(n)) { espera = 'sintoma2'; return r(['De acuerdo. Yo no puedo saber a qué se debe.', 'Comuníquese hoy con su médico antes de cambiar algo. Si empeora, llame al 911.']); }
      if (si || /^no (se|lo se)$/.test(n) || (!/^no\b/.test(n) && /\b(mucho|fuerte|bastante|demasiado|grave|horrible|peor)\b/.test(n))) return urgente(); }
    if (ofrecido === 'ahora' && si) return r(relatoC());
    if (ofrecido === 'leer' && si) return r(S.meds.map(fichaMed));
    if (ofrecido === 'mas' && si) return r(['Dígame.']);
    if (ofrecido && no && !trasPregunta) return r([ofrecido === 'leer' ? 'Muy bien. Puede verla en «Mi receta».' : 'Muy bien. ' + (sinFreno('v1183') ? 'Que tenga un buen día.' : (function (h) { return h < 5 || h >= 18 ? 'Que descanse.' : h < 12 ? 'Que tenga un buen día.' : 'Que tenga una buena tarde.'; })(new Date().getHours()))], true);
    if (!sinFreno('okay') && !ofrecido && !trasPregunta && /^(ok|okey|okay|vale|entendido|perfecto|correcto|exacto|asi es|de acuerdo|excelente|muy bien|esta bien|bien|comprendo|ya veo|bueno|claro)$/.test(n)) return r(['Muy bien. Aquí estoy si me necesita.'], true);
    if (no) return r(['Muy bien. Aquí estoy si me necesita.'], true);
    if (!n) return { p: ['Disculpe, no le escuché bien.'], no: true };
    /* primero lo urgente */
    function urgente() { return { p: ['Eso puede ser urgente. Llame ya al 911 o vaya a emergencias, y avise a su médico.'], fin: true, urg: true }; }
    if (/(no puedo respirar|me ahogo|desmay|convulsi|dolor (fuerte )?(de|en el) pecho|me intoxi|sobredosis|tome de mas|todas las pastillas|toda la caja|todo el frasco|de golpe|alergi|hinch|ronchas|^me tome todas$)/.test(n)) return urgente();
    /* 1.15.0 · dosis de más: NO se marca nada; se manda al médico o farmacéutico */
    if (!sinFreno('demas') && /(dos veces|doble|de mas|otra vez|de nuevo|segunda vez|repeti|dos (pastillas|tabletas|capsulas|dosis|ovulos)|me pase de)/.test(n) && /\b(tome|toma|tomo|puse|aplique|use|me di|ingeri|trague)\b/.test(n) && !/\bno\b|(al dia|por dia|cada|cuantas veces|puedo|debo|se puede|hay que|tengo que|diario)/.test(n))
      return { p: ['No la marco.', 'Si tomó una dosis de más, llame ya a su médico o a un farmacéutico para que le digan qué hacer.', 'Si se siente mal, llame al 911.'], fin: true };
    /* se molesta o reclama la hora: se explica, sin repetir la pregunta */
    if (!/\b(tome|puse|cumpli|aplique)\b/.test(n) && debe.length && (/\b(verga|chucha|carajo|mierda|no sirves?)\b|que (te pasa|contigo)/.test(n) || /\bera(n)? a las\b|\bya son las\b|^pero (si )?(son|ya|era)\b/.test(n))) {
      return r(['Disculpe. Le explico.'].concat(debe.slice(-3).reverse().map(eraA), ['Si ya la cumplió, diga: ya la tomé.', 'Qué hacer con una dosis atrasada pregúnteselo a su médico.'])); }
    /* cuántas medicinas hay, o cree que faltan */
    var cargadas = S.meds || [];
    if (cargadas.length && !/hoy|tomar|pastillas|tabletas/.test(n) && /(cuant[ao]s (medicamentos|medicinas|remedios)|^(me )?faltan? (un |unos |mas )?(medicamentos?|medicinas?)|no esta completa|incompleta|(tenia|habia|veo|tiene|hay|son) (mas|hartos|hartas|muchos|muchas|otros|otras)\b|(solo|nomas|solamente) (me )?(sale|salen|tiene|aparece|aparecen|hay)\b|(sale|salen|tiene|aparece|hay) (solo|nomas|solamente) )/.test(n)) {
      return r(['La receta que tengo cargada tiene ' + (cargadas.length === 1 ? 'un medicamento' : cargadas.length + ' medicamentos') + ': ' + juntar(cargadas.map(function (m) { return corto({ m: m }); })) + '.', 'Si en su receta de papel hay otro, pida a su médico que se la envíe de nuevo.']); }
    /* quiere oír la receta: se muestra y se lee completa */
    if (cargadas.length && !/(hasta cuando|cuantos dias|peg|cumpl|\btome\b|toca)/.test(n) && (/\breceta\b.*\b(completa|entera|toda)\b|\b(completa|toda|entera)\b.*\breceta\b/.test(n) || /\b(lee|leer|leeme|lea|leame|dame|dar|deme|darme|dime|digame|quiero)\b.*\breceta\b/.test(n) && !/\b(ver|veo|muestr\w+|mostr\w+|ensen\w+|abr\w+)\b/.test(n))) {
      return { p: ['Su receta tiene ' + (cargadas.length === 1 ? 'un medicamento: ' : cargadas.length + ' medicamentos: ') + juntar(cargadas.map(function (m) { return corto({ m: m }); })) + '.', 'Aquí la tiene en la pantalla, completa.', 'Para hoy:'].concat(L.length ? pendientesHoy(L) : ['Hoy no tiene dosis.'], ['Si quiere el detalle de una medicina, dígame su nombre.']), ver: true }; }
    if (n.split(' ').length < 6 && /\b(gracias|chao|chau|adios|callate|silencio|eso es todo|eso seria todo|nada mas|ya nada|hasta luego|hasta manana|nos vemos)\b/.test(n)) return r(['Con gusto. Que se sienta bien.'], true);
    if (/^(para|basta|detente|stop|ya)$/.test(n)) return r([], true);
    if (/^(como (estas|esta|le va|te va)|que tal)\b/.test(n) && n.split(' ').length < 5) { if (!sinFreno('v119')) espera = 'ahora'; return r(['Muy bien, gracias. ¿Y usted? Si quiere, le digo qué le corresponde ahora.']); }
    if (/\b(callese|calla|para ya|deten(te|gase)|no hable(s)?)\b/.test(n)) return r([], true);
    if ((/\b(ver|veo|mostrar|muestr\w+|ensen\w+|abr[ae]\w*|abrir|comparar)\b.*\b(receta|medicinas|medicamentos)\b|donde (esta|veo|puedo ver|la veo|la puedo ver)/.test(n)) && (S.meds || []).length) return { p: ['Aquí tiene su receta en la pantalla. Puede compararla con la de papel.'], ver: true };
    if (/\breceta\b/.test(n) && (S.meds || []).length && !/(explic|expliq|lee|leer|leeme|cuant|hasta|como se|organiz|peg|tiene|dice|tome|tomo|puse|cumpl|toca)/.test(n)) return { p: ['Aquí tiene su receta en la pantalla.'], ver: true };
    if (/^(y )?(que mas|que otra cosa|algo mas)( tengo| me (toca|falta)| hay| debo)?( hoy)?( tomar)?$/.test(n)) return r(pendientesHoy(L));
    if (/^(hola|buen(os)? dias?|buenas( tardes| noches)?|oiga|oye)( hola| max| doctor| como (esta|estas))*$/.test(plano(texto))) { espera = 'ahora'; var hn = new Date().getHours(), nm = (S.cfg && S.cfg.nombre) || ''; var ys = saludado && Date.now() - saludado < 300000; saludado = Date.now(); if (!sinFreno('v119') && ys && /^buenas noches/.test(plano(texto)) && (hn >= 18 || hn < 5)) { espera = ''; return r(['Que descanse.'], true); } return r([saludoDia(hn) + (nm ? ', ' + nm : '') + '. ¿Le digo lo que le corresponde ahora?']); }
    if (!sinFreno('v118')) {
      if (/^(max|maxi|oye max|oiga max|eh max|habla|hablame|platicame|conversemos|si|sii+|aja|mhm)$/.test(n)) return r(['Dígame, ¿en qué le ayudo?', 'Por ejemplo: «qué me toca» o «a qué hora es la próxima».']);
      if (/^(de nada|no hay de que)$/.test(n)) return r(['Aquí estoy si me necesita.'], true);
      if (/^(tal vez|quizas|quiza|puede ser|no se|ni idea)$/.test(n)) return r(['Con calma. Cuando quiera, pregúnteme: «qué me toca».']);
      if (/^(y )?(puedo|podria|me puedo|se puede|debo|esta bien que|es malo|es bueno)( \w+)? (hacer|banar\w*|salir|trabajar|viajar|dormir|comer|beber|fumar|usar|ir|correr|nadar|entrenar|cocinar|tener|ducharme|asolear\w*|tomar sol)\b/.test(n) || /^(y )?que (no )?(debo|puedo|tengo que|hay que) (comer|beber|evitar)$|^que (comida|alimentos?|dieta)\b/.test(n)) return r([REF]); }
    if ((!sinFreno('v132') && /\bme (puse|senti|sentia) (muy |un poco |bien |tan )?(mal|peor|fatal)( con\b|$)/.test(n)) || /\b(me (duele|siento|cayo|dio|arde|pica|mareo)|me estoy sintiendo|tengo (mucho |muy |un |algo de |bastante )?(dolor|fiebre|mareo|nausea|alergia|sangrado|diarrea|sarpullido|ronchas|picazon|comezon|vomito|tos|escalofrios|hinchazon|inflamacion|ardor|molestia)|me (salio|salieron|sangra|da (comezon|picazon|dolor))|estoy (mal|enferm\w+)|mareado|mareada|mareo|nauseas?|vomit\w*|fiebre)\b/.test(n)) { espera = 'sintoma'; return r(['Lamento que se sienta así.', '¿Es algo fuerte o que empezó de golpe, como dificultad para respirar, dolor en el pecho o hinchazón?']); }
    /* «¿con el estómago lleno?», «¿después de comer?»: se lee lo que dice la receta; no se aconseja */
    if (!(!sinFreno('v119') && /\b(tome|puse|aplique|use)\b/.test(n) && !/\bno\b|\?/.test(texto) && !/^(que|cual|cuando|como|a que)/.test(n)) && (S.meds || []).length && /(estomago|alimento|comida|comer|comiendo|ayunas|lleno|vacio|con agua|con leche)/.test(n) && /(tomo|tomar|toma|tomarlo|tomarla|aplico|uso|pongo|como|cuando|antes|despues|con)/.test(n) && !/(alcohol|cerveza|embaraz|mezcl|puedo)/.test(n)) {
      var an_ = reciente(), deHoyM = L.map(function (x) { return x.m; }).filter(function (v, i, a) { return a.indexOf(v) === i; }), ql = meds.length ? meds : an_ && an_.m.length ? an_.m : antes.length ? antes : !sinFreno('v1191') && deHoyM.length ? deHoyM : S.meds; if (meds.length) foco = meds;
      return r(ql.map(soloInd).concat(['Eso es lo que dice su receta. Si tiene dudas, pregunte a su médico o farmacéutico.'])); }
    /* lo que no puede contestar */
    if (/(para que (es|sirve|me|son|la|lo)|que hace|puedo (tomar|mezclar|dejar|suspender|cambiar|partir|beber|comer|manejar|tener)|puedo .*(junto|con alcohol|embaraz)|que pasa si|debo (dejar|suspender|tomar otra)|doble|me olvide|se me (paso|olvido)|me (duele|siento|cayo|dio|arde|pica)|mareo|nausea|vomit|fiebre|efectos|contraindic|embaraz|alcohol|cerveza|otra medicina|es (bueno|malo|fuerte)|cambia(r|me)? de )/.test(n)) return r(['Eso no se lo puedo indicar: solo llevo el registro de su receta. Consulte a su médico o farmacéutico.']);
    if (/^(deshacer|deshaz|desmarca|me equivoque|quita(r)? eso|no era|borra eso)/.test(n)) { if (!marcadas.length) return r(['No tengo nada que deshacer.']);
      deshacer(); return r(['Listo, lo dejé como pendiente.']); }
    if (/(\bno\b|\bnunca\b|\btampoco\b|todavia|aun)[a-z ]{0,20}\b(tome|tomado|puse|puesto|aplique|aplicado|coloque|colocado|pusieron|inyectaron|use|usado)\b/.test(n) || /todavia no\b/.test(n)) return r(['Entendido, queda pendiente.'].concat(listar(debe, 'Sigue pendiente:', 'No tiene dosis atrasadas.')));
    if (!(S.meds || []).length) return r(['Todavía no tiene receta. Abra el enlace o escanee el código que le dio su médico.']);
    if (meds.length) foco = meds;
    var sigo = !meds.length && antes.length && !(!sinFreno('sigo') && /(siguiente|proxim[ao]|que sigue)/.test(n)) && (/^(y |a que hora|hasta cuando|cuant|como (se|la|lo|me)|cada cuanto|esa|ese)/.test(n) || /\b(esa|ese|la misma|el mismo)\b/.test(n));
    if (!sinFreno('v119') && sigo && /^y (que (me )?(toca|tengo|hay|sigue|mas)|manana|pasado manana|(en|a|por) la (manana|tarde|noche)|hoy|luego|despues|ahora|ahorita)\b/.test(n)) sigo = false;
    var sobre = meds.length ? meds : sigo ? antes : [];
    var pregunta = /^(y )?(que|cual|cuales|cuando|a que|como|cuant|ya me toca|me falta|dime|tengo)/.test(n) || /\?/.test(texto) || /^(ya )?(me )?(la )?tome hoy$/.test(n);
    if (/\b(tome|puse|aplique|coloque|use|cumpli)\b/.test(n) && pregunta) { var T = L.filter(function (x) { return !sobre.length || sobre.indexOf(x.m) >= 0; }); return r(T.length ? ['Hoy:'].concat(T.map(function (x) { return med(x) + ' de las ' + x.hora + ': ' + (x.r.tomada ? 'ya está registrada.' : 'pendiente.'); })) : ['Hoy no le corresponde ese medicamento.']); }
    var tomo = /\b(ya( (la|lo|las|los|me|le))* (tome|tomado|puse|puesto|aplique|aplicado|coloque|colocado|pusieron|inyectaron|use|usado|cumpli|cumplido)|ya tome|si( (la|las|lo|los))? cumpli|(la|las|lo|los) (he )?cumpli(do)?|ya cumpli|me (la |el |los |las )?(tome|puse|aplique|coloque|use)|acabo de (tomar|poner|aplicar|colocar|usar)\w*|marca(la|lo|r)?)\b/.test(sinFreno('v132') ? n : n.replace(/\b(la|que|otra|de|una|esa|cual) marca\b|\bmarca (de|del|es)\b/g, '')) || /^(listo|hecho|ya esta|ya)( (ya|esta|listo))+$/.test(n) || /^(listo|hecho)$/.test(n) || (eraCual && (meds.length || /\btodas\b/.test(n)) && (sinFreno('v131') ? !noEsSi(n) : soloNombra(n))) || (!sinFreno('tome') && /^(si |ya |si ya )?((la|las|lo|los) )?(tome|puse|aplique|coloque|use|inserte|unte|cumpli)\b|\b(la|las|lo|los) (tome|puse|aplique|coloque|use)\b/.test(n) && !/\bno\b/.test(n));
    /* 1.31.0 · nombró la medicina pero no quedó claro: no marca y vuelve a pedir la confirmación */
    if (!sinFreno('v131') && eraCual && meds.length && !tomo && !pregunta && !duda(n) && !/\b(hora|horas|cuando|cuant\w*|como|que|cual|hasta|donde|lee\w*)\b/.test(n)) { esperaCual = true; ofrecidas = lista; return r(['No la marqué.', 'Si ya cumplió esa dosis, dígame solo el nombre.']); }
    if (!sinFreno('v132') && !pregunta && tomo && !duda(n) && otroSitio(n, sobre.length ? sobre : debe.map(function (x) { return x.m; }))) { esperaCual = true; ofrecidas = lista; return r(['No la marqué: su receta no dice que vaya ahí.', 'Si ya cumplió la dosis de su receta, dígame solo el nombre.']); }
    if (!sinFreno('v132') && !pregunta && /\bme (puse|aplique|tome) mal (la|el|las|los)\b/.test(n)) return r(['No la marqué.', 'Si la usó de otra forma, consulte a su médico o farmacéutico.']);
    if (!pregunta && tomo && !duda(n)) {
      var hD = sinFreno('hora') ? null : horaDicha(n);
      if (hD) { var cH = L.filter(function (x) { return !x.r.tomada && hD(x.hora) && (!sobre.length || sobre.indexOf(x.m) >= 0); });
        var lejos = cH.filter(function (x) { return x.hora > ya && min(x.hora) - min(ya) > 120; }); cH = cH.filter(function (x) { return lejos.indexOf(x) < 0; });
        var hs = cH.map(function (x) { return x.hora; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        if (hs.length > 1) { hs.sort(function (a, b) { return Math.abs(min(a) - min(ya)) - Math.abs(min(b) - min(ya)); }); cH = cH.filter(function (x) { return x.hora === hs[0]; }); }
        if (cH.length) return r(anotar(cH));
        if (lejos.length) return r(['Esa dosis es ' + aLa(lejos[0].hora) + ' y todavía falta. Cuando la cumpla, me avisa.']);
        if (L.some(function (x) { return x.r.tomada && hD(x.hora) && (!sobre.length || sobre.indexOf(x.m) >= 0); })) return r(['Esa ya está registrada hoy.']); }
      var c = sobre.length ? debe.filter(function (x) { return sobre.indexOf(x.m) >= 0; }) : debe;
      if (!c.length) {
        var fut = L.filter(function (x) { return !x.r.tomada && x.hora > ya && sobre.length && sobre.indexOf(x.m) >= 0; }).sort(function (a, b) { return min(a.hora) - min(b.hora); });
        if (!sinFreno('adelanto') && fut.length && min(fut[0].hora) - min(ya) <= 120) return r(anotar(fut.filter(function (x) { return x.hora === fut[0].hora; })));
        if (!sinFreno('adelanto') && fut.length) return r(['Todavía no es su hora: ' + corto(fut[0]) + ' es ' + aLa(fut[0].hora) + '.']);
        if (sobre.length && L.some(function (x) { return x.r.tomada && sobre.indexOf(x.m) >= 0; })) return r(['Esa ya está registrada hoy.']);
        return r(['No tiene ninguna dosis pendiente' + (HD.length || sinFreno('v1182') ? ' de esa hora' : ' ahora') + '.']); }
      var distintas = c.map(function (x) { return x.m.nombre; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (/\b(todas|todos|las dos|los dos|ambas|ambos|las tres|las cuatro)\b/.test(sinFreno('v125') ? n : n.replace(/\bde las (dos|tres|cuatro)\b/g, ''))) return r(anotar(sinFreno('v125') ? c : meds.length > 1 ? unaPorMed(c) : meds.length ? c : sinSiNec(c)));
      if (!sinFreno('v119') && meds.length > 1 && propias(n, meds)) {
        var van = meds.map(function (m) { var d = debe.filter(function (x) { return x.m === m; }); return d[d.length - 1]; }).filter(Boolean), faltan = meds.filter(function (m) { return !van.some(function (x) { return x.m === m; }); });
        return r(anotar(van).slice(0, 1).concat(faltan.length ? ['No marqué ' + juntar(faltan.map(function (m) { return corto({ m: m }); })) + ': ahora no está pendiente.'] : [], ['Si me equivoqué, diga: deshacer.'])); }
      if (distintas.length > 1) { ofrecidas = distintas.map(function (nm_) { var d = c.filter(function (x) { return x.m.nombre === nm_; }); return d[d.length - 1]; }); esperaCual = true; return r(['¿Cuál de ellos? Tiene pendientes: ' + distintas.join(', ') + '.']); }
      return r(anotar([c[c.length - 1]]));
    }
    if (/\b(repite|repetir|repiteme|otra vez|como dijiste|no oi|no escuche|mas despacio)\b/.test(n)) return r(ultimaResp.length ? ultimaResp : ultimoRelato.length ? ultimoRelato : relato());
    if (/(cambia|mueve|pon)(me|la|lo)? (la )?hora|recuerdame|avisame|pon(me)? (una )?alarma/.test(n)) return r(['Yo aviso a las horas de su receta, con la aplicación abierta. Para otra hora use la alarma de su teléfono y confírmelo con su médico.']);
    var todo = sobre.length ? sobre : S.meds;
    if (/(hasta cuando|cuantos dias|cuanto tiempo|cuando (termino|acabo|se acaba)|termina|cuanto(s)? (me )?(falta|queda)n? (de )?(tratamiento|dias))/.test(n)) return r(todo.map(duracion));
    if (/(cuantas|cuantos) (pastillas|tabletas|capsulas|ovulos|tubos|cajas)|que cantidad|cantidad|cuant[ao]s? (tengo que )?comprar/.test(n)) return r(todo.map(function (m) { var q = m.cant ? [0, m.cant] : /cantidad:?\s*([^.]+)/i.exec(m.ind || ''); return m.nombre + ': ' + (q ? (m.cant ? 'su receta indica ' : '') + q[1] + '.' : 'su receta no indica la cantidad total.'); }));
    if (/(cuanto (tomo|me tomo|debo tomar|tengo que tomar|me pongo)|que dosis|cada cuanto|cuantas veces|como (se |la |lo |me )?(tomo|toma|pongo|pone|aplico|aplica|uso|usa)|con comida|en ayunas|antes o despues)/.test(n)) { if (!sobre.length && todo.length > 2 && !sinFreno('cual') && !/(ahora|ahorita|toca|proxim|sigue|todas|todos|cada una|completa)/.test(n)) { var an2 = reciente(); if (an2 && an2.m.length && /\b(eso|esa|ese|esta|este|la|lo)\b/.test(n)) return r(an2.m.map(fichaMed)); return r(['¿De cuál medicina? Dígame el nombre: ' + juntar(todo.map(function (m) { return m.nombre; })) + '. O diga: todas.']); } var cuales = todo; if (!sobre.length && /(ahora|ahorita|toca|proxim|sigue)/.test(n)) { var t_ = debe.length ? debe : L.filter(function (x) { return !x.r.tomada && x.hora > ya; }).slice(0, 1); if (t_.length) cuales = t_.map(function (x) { return x.m; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); }
      return r(cuales.map(function (m) { return fichaMed(m) + (m.ind ? '' : ' Su receta no añade otra indicación.'); })); }
    var franja = !sinFreno('v1182') && /madrugada/.test(n) ? ['00:00', '06:00', 'En la madrugada:'] : !sinFreno('v1182') && /\bmediodia\b/.test(n) ? ['12:00', '14:00', 'Al mediodía:'] : !sinFreno('v1182') && /(al despertar|al levantarme|al levantar)/.test(n) ? ['00:00', '12:00', 'Al despertar:'] : /(de|en|por) la manana/.test(n) ? ['00:00', '12:00', 'En la mañana:'] : /\btarde\b/.test(n) && !/mas tarde/.test(n) ? ['12:00', '19:00', 'En la tarde:'] : /noche|dormir|acostarme/.test(n) ? ['19:00', '24:00', 'En la noche:'] : null;
    if (!sinFreno('v119') && franja && /\b(ahora|ahorita|ya mismo|en este momento)\b/.test(n)) return r(pendientesHoy(L));
    var man = /pasado manana/.test(n) ? 2 : /\bmanana\b/.test(n) && !/(de|en|por) la manana/.test(n) ? 1 : 0;
    function filtrar(T) { return T.filter(function (x) { return (!franja || (x.hora >= franja[0] && x.hora < franja[1])) && (!sobre.length || sobre.indexOf(x.m) >= 0); }); }
    if (man) { var dm = new Date(); dm.setDate(dm.getDate() + man); var nom = man === 2 ? 'Pasado mañana' : 'Mañana'; var FM = filtrar(vigentes(S, dm)); return r(listar(FM, nom + (man === 1 && !sinFreno('v1183') && new Date().getHours() >= 18 && FM.some(function (x) { return x.hora < '06:00'; }) ? ', pasada la medianoche, tiene:' : ' tiene:'), nom + ' no tiene esas dosis.')); }
    if (franja && !sinFreno('v1183')) { var FT = filtrar(L); if (FT.length && !FT.some(function (x) { return x.hora > ya || (!sinFreno('v119') && !x.r.tomada && min(ya) - min(x.hora) <= 60); })) return r(listar(FT, 'Esa hora ya pasó:', '').concat(quedaron(FT.filter(function (x) { return !x.r.tomada; })))); }
    if (franja) return r(listar(filtrar(L), franja[2], 'No tiene dosis en ese horario hoy.'));
    var sig = L.filter(function (x) { return !x.r.tomada && x.hora > ya && (!sobre.length || sobre.indexOf(x.m) >= 0); });
    if (/(cuanto (falta|rato)|en cuanto tiempo|falta mucho)/.test(n)) { if (!sig.length && !sinFreno('v1183')) { var pm = proximaDosis(S); return r(pm ? ['Por hoy no tiene más dosis.', faltaTxt(1440 - min(ya) + min(pm.x.hora)) + ' para ' + nomSig(pm) + ', mañana ' + aLa(pm.x.hora) + '.'] : ['Por hoy no tiene más dosis.']); } if (!sig.length) return r(['Por hoy no tiene más dosis.']); var q = min(sig[0].hora) - min(ya), h = Math.floor(q / 60), mm = q % 60; if (!sinFreno('v1183')) return r([faltaTxt(q) + ' para ' + med(sig[0]) + ', ' + aLa(sig[0].hora) + '.']); return r(['Faltan ' + (h ? h + (h === 1 ? ' hora' : ' horas') + (mm ? ' y ' : '') : '') + (mm || !h ? mm + ' minutos' : '') + ' para ' + med(sig[0]) + ', a las ' + sig[0].hora + '.']); }
    if (!sinFreno('v119') && /(a que hora|cuando (me|la|lo) (toca|tomo|pongo))/.test(n) && !/(siguiente|proxim|sigue|despues|luego|otra|otro)/.test(n)) { var va = vigentesDe(debe).filter(function (x) { return !sobre.length || sobre.indexOf(x.m) >= 0; }); if (va.length && !(sobre.length && !/me toca|la tomo|lo tomo/.test(n))) return r(['Ahora mismo: ' + juntar(va.map(deLas)) + '.'].concat(sig.length ? ['Después, ' + aLa(sig[0].hora) + ', ' + juntar(sig.filter(function (x) { return x.hora === sig[0].hora; }).map(corto)) + '.'] : [])); }
    if (/(siguiente|proxim[ao]|que sigue|que viene|despues|mas tarde|a que hora|ya me toca|cuando me toca|cuando (la |lo )?(tomo|pongo|toca))/.test(n)) { if (sobre.length && !sig.length) return r(sobre.map(fichaMed)); if (!sig.length && !sinFreno('v1183')) { var pm2 = proximaDosis(S); if (pm2 && pm2.man) return r(['Por hoy no tiene más dosis.', 'Mañana empieza con ' + nomSig(pm2) + ', ' + aLa(pm2.x.hora) + '.']); } return r(listar(sig.filter(function (x) { return x.hora === sig[0].hora; }), 'A continuación:', 'Por hoy no tiene más dosis.')); }
    if (!sinFreno('v119') && /(ahora|ahorita|en este momento|ya mismo)/.test(n) && !sobre.length && !vigentesDe(debe).length && sig.length) return r(['Ahora mismo, nada.'].concat(pendientesHoy(L)));
    if (/(ahora|ahorita|en este momento|ya mismo)/.test(n)) return r(pendientesHoy(sobre.length ? L.filter(function (x) { return sobre.indexOf(x.m) >= 0; }) : L));
    if (/(falta|pendiente|sin marcar|no (he )?marcad|atrasad|debo)/.test(n)) return r(pendientesHoy(filtrar(L)));
    if (sobre.length) return r(sobre.map(fichaMed));
    if (/(explica|receta|organiza|mis medicinas|mis pastillas|mis remedios|que medicinas|que (estoy )?tomando|todas las medicinas|medicamentos|tratamiento)/.test(n)) { if (S.meds.length < 2) return r(['Su receta tiene un medicamento.'].concat(S.meds.map(fichaMed))); espera = 'leer'; return r(['Su receta tiene ' + S.meds.length + ' medicamentos: ' + juntar(S.meds.map(function (m) { return corto({ m: m }); })) + '.', '¿Quiere que le lea cómo se usa cada uno?']); }
    if (/(corresponde|que mas|que tengo|que (me )?toca|que (debo|tengo que) (tomar|poner|hacer)|que tomo|me toca|mi dia|hoy|resumen|recuerd|hola|buen(os|as)|dime|cuentame|ayudame)/.test(n)) return r(relatoC());
    if (/(quien eres|como te llamas|eres (una )?persona)/.test(n)) return r(['Soy Max, un asistente automático de recetas, no una persona.']);
    if (/(que (puedes|sabes) hacer|ayuda|como te hablo)/.test(n)) return r(['Le indico qué le corresponde, a qué hora y hasta cuándo, y registro lo que ya cumplió.']);
    return { p: sinEntender().filter(Boolean), no: true };
  }
  /* el micrófono da varias versiones de lo que oyó: se usa la primera que se entienda (sin marcar nada con las de repuesto) */
  function elegir(alts) { var W = function (t) { var n = limpiar(t); return nombrada(n).length || /(hora|toca|corresponde|tengo|receta|medic|manana|noche|tarde|cuando|tome|gracias|repite|sigue|^hola|^buen)/.test(n); }; return W(alts[0]) ? alts[0] : alts.filter(W)[0] || alts[0]; }
  function atender(texto, porVoz) { charla = Date.now(); reintento = false; var x = entender(texto); noOi = x.no ? noOi + 1 : 0;
    var sigue = porVoz && !x.fin && noOi < 4, p = x.p; silencios = 0;
    if (x.ver) verReceta();
    if (x.urg) caja('⚠️ Atención', '<p class="ms-urg">Llame ya al <b>911</b> o vaya a emergencias.</p><p class="nota">No espere respuesta de la aplicación ni de su médico.</p><p class="ms-aviso">' + AVISO911 + '</p>' + botonesMedico(false) + '<button type="button" class="btn2" data-cerrar>Cerrar</button>');
    else if (x.med && !sinFreno('v126') && (miTel() || x.pedir)) caja('👩‍⚕️ Mi médico', (p.join(' ') ? '<p class="nota">' + esc(p.join(' ')) + '</p>' : '') + botonesMedico(true) + '<button type="button" class="btn2" data-cerrar>Cerrar</button>');
    /* no habla en seco: después de responder pregunta si necesita algo más */
    if (sigue && !x.no && !x.med && !ofrecio && p.length && !/[?]|dígame|Dígame/.test(p[p.length - 1])) { ofrecio = true; p = p.concat(['¿Necesita algo más?']); espera = 'mas'; }
    if (x.fin) { pausado = true; decirPartes(p, function () { estado('pausa', 'En pausa'); }); return; }
    decirPartes(p, sigue ? function () { oir(true); } : porVoz ? function () { estado('pausa', noOi >= 4 ? 'No le entendí; quedo en pausa' : 'Toque 🎤 para seguir hablando'); noOi = 0; } : null); }
  var noOi = 0;
  /* escuchar igual que Max (asistente personal): mismo motor de voz, se abre al tocar, sigue escuchando y dice siempre qué pasa */
  var SIN_PERMISO = { ios: 'No tengo permiso del micrófono. En su iPhone: Ajustes › Safari › Micrófono › Permitir, y en Ajustes › Siri active «Escuchar». Luego toque 🎤.',
    otro: 'No tengo permiso del micrófono. Toque el candado junto a la dirección, Permisos, Micrófono, Permitir. Luego toque 🎤.' };
  function oir(sigue) {
    var v = g.AsisVoz; if (!v) return; if (sigue && (pausado || document.hidden || v.fallosSeguidos >= 2)) { /* v1.22 · no queda en verde sin escuchar */ if (!pausado && !sinFreno('v122')) estado(null); return; }
    if (!sigue) { callar(); pausado = false; noOi = 0; silencios = 0; ofrecio = false; }
    charla = Date.now(); try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
    v.escuchar({ callado: !!sigue,
      estado: function (t, x) { if (pausado) return; oyendo = t === 'oye' || t === 'parcial'; botonOir(); charla = Date.now();
        if (t === 'permiso') estado('pausa', v.IOS ? SIN_PERMISO.ios : SIN_PERMISO.otro, true);
        else if (t === 'parcial') estado('oye', '🟢 «' + String(x).slice(-40) + '»');
        else if (t === 'oye') { try { if (navigator.vibrate) navigator.vibrate(30); } catch (er) {} estado('oye', '🟢 Le escucho, hable ahora'); }
        else if (t === 'error') estado('pausa', 'No pude abrir el micrófono. Toque 🎤 otra vez', true);
        else if (t === 'teclado') { estado(null); if (!sigue) escribir(); }
        else estado('oye', '⏳ Preparándome para escucharle…'); },
      final: function (t, alts) { if (pausado) return; oyendo = false; botonOir(); estado('habla', '⏳ Un momento…'); atender(elegir(alts && alts.length ? alts : [t]), true); },
      nada: function (m) { oyendo = false; botonOir(); if (pausado || m === 'permiso' || m === 'sin-microfono') return;
        /* conversación corrida (como Aura): si hay silencio sigue escuchando; tras varios, avisa y queda en pausa */
        if (!sinFreno('v125') && g.navigator && g.navigator.onLine === false) { estado('pausa', 'Sin internet no puedo oírle. Toque «Listo» o «Escribir».', true); return; }
        if (m === 'no-oyo' && silencios < 10) { silencios++; v.fallosSeguidos = 0;
          if (silencios === 2) { decirPartes(['No alcancé a oírle. Acérquese un poco al teléfono.'], function () { oir(true); }); return; }
          estado('oye', '🟢 Le sigo escuchando'); var t0 = turno; setTimeout(function () { if (t0 === turno && !oyendo && !contando) oir(true); }, 400); return; }
        if (m === 'no-abrio') estado('pausa', !sinFreno('permiso118') && v.IOS ? 'Si salió un aviso del teléfono, toque «Permitir» y luego toque 🎤 otra vez' : 'El teléfono no abrió el micrófono. Toque 🎤 otra vez', true); else { estado(null); if (!sinFreno('v122') && $('#msToque')) { var g0 = $('#msGlobo'); if (g0) g0.hidden = true; return; } globo('No alcancé a oírle. Toque a Max para seguir.'); clearTimeout(tGlobo); tGlobo = setTimeout(function () { var gl = $('#msGlobo'); if (gl) gl.hidden = true; }, 6000); } } });
  }
  /* tocar a Max: si habla o escucha, se calla; si no, abre el micrófono de una */
  function tocarMax() { charla = Date.now(); if (contando || oyendo) { parar(); return; } oir(false); }
  function escribir() {
    caja('✍️ Pregúnteme', '<form class="form" id="msPre" autocomplete="off" novalidate><label for="mQ">Su pregunta</label><input id="mQ" placeholder="¿Qué me toca después?"><button class="btn" type="submit">Preguntar</button></form>');
    $('#msPre').onsubmit = function (e) { e.preventDefault(); var t = $('#mQ').value; cerrar(); atender(t, false); };
  }
  function ponerMax() {
    var app = $('#app'); if (!app || $('#msFlota') || !g.AsisPersonaje) return;
    var d = document.createElement('div'); d.id = 'msFlota';
    d.innerHTML = '<p id="msGlobo" aria-live="polite" hidden></p><button type="button" id="msMax" aria-label="Escuchar a Max">' + g.AsisPersonaje.svg({ saco: '#f1f4f6' }) + '</button>';
    app.appendChild(d);
    var col = document.createElement('div'); col.id = 'msCol'; col.appendChild($('#msMax')); d.appendChild(col); var e = document.createElement('div'); e.id = 'msEstado'; e.hidden = true; e.setAttribute('aria-live', 'polite'); col.appendChild(e);
    e.onclick = function (ev) { if (ev.target.closest('[data-parar]')) parar(); else if (ev.target.closest('[data-habla]')) oir(false); };
    if (!sinFreno('v122')) { var mc = document.createElement('span'); mc.className = 'ms-micp'; mc.setAttribute('aria-hidden', 'true'); mc.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="#fff"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>'; $('#msMax').appendChild(mc);
      var tq = document.createElement('button'); tq.type = 'button'; tq.id = 'msToque'; tq.textContent = 'Tóqueme'; tq.hidden = true; tq.onclick = function () { oir(false); }; col.insertBefore(tq, e); }
    var v = g.AsisVoz; if (v) { var antes = v.onHabla; v.onHabla = function (si) { if (antes) antes(si); if (si) yaHablo = true; var s = $('#msMax svg'); if (s) s.classList.toggle('habla', si); }; }
    var nav = document.createElement('nav'); nav.id = 'msNav'; nav.setAttribute('aria-label', 'Menú');
    nav.innerHTML = [['hoy', '🏠', 'Hoy'], ['receta', '📄', 'Mi receta'], ['meds', '💊', 'Medicinas'], ['alarmas', '⏰', 'Alarmas'], ['ayuda', '❓', 'Ayuda']].map(function (b) { return '<button type="button" data-ir="' + b[0] + '"><i aria-hidden="true">' + b[1] + '</i>' + b[2] + '</button>'; }).join('');
    app.appendChild(nav);
    nav.onclick = function (ev) { var b = ev.target.closest('[data-ir]'); if (!b) return; var a = b.dataset.ir; if (a === 'hoy') { cerrar(); pintarInicio(); var c = $('#msInicio'); c.scrollTop = 0; g.scrollTo(0, 0); } else ({ receta: verReceta, meds: abrirLista, alarmas: abrirCalendario, ayuda: ayuda })[a](); };
    moverMax(); $('#msMax').onclick = function () { if (arrastrado) { arrastrado = false; return; } tocarMax(); }; $('#msGlobo').onclick = function () { this.hidden = true; };
    hablarMax();
    /* muchos teléfonos no dejan sonar la voz antes del primer toque: si no sonó, saluda al tocar */
    var primer = function (e) { document.removeEventListener('pointerup', primer, true); if (!yaHablo && $('#ms').hidden && !(e.target.closest && e.target.closest('#msMax,button,a'))) hablarMax(); };
    document.addEventListener('pointerup', primer, true);
  }

  /* Max se arrastra con el dedo, queda pegado a un lado (no tapa el centro) y recuerda el sitio */
  var arrastrado = false, SITIO = 'maxsalud_sitio';
  function ubicar(x) { var f = $('#msFlota'); if (!f) return; if (!x) { try { x = JSON.parse(localStorage.getItem(SITIO)); } catch (e) {} }
    if (!x || (x.lado !== 'i' && x.lado !== 'd') || !isFinite(x.alto)) return;
    var alto = Math.max(64, Math.min(x.alto * g.innerHeight, g.innerHeight - 190));
    f.style.bottom = alto + 'px'; f.classList.toggle('izq', x.lado === 'i'); }
  function moverMax() { var m = $('#msMax'), f = $('#msFlota'), ini = null;
    m.addEventListener('pointerdown', function (e) { var r = m.getBoundingClientRect(); ini = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: r.bottom - e.clientY, va: false }; arrastrado = false; try { m.setPointerCapture(e.pointerId); } catch (er) {} });
    m.addEventListener('pointermove', function (e) { if (!ini) return; if (!ini.va && Math.abs(e.clientX - ini.x) + Math.abs(e.clientY - ini.y) < 10) return; ini.va = arrastrado = true;
      var lado = e.clientX < g.innerWidth / 2 ? 'i' : 'd'; ini.sitio = { lado: lado, alto: (g.innerHeight - e.clientY - ini.dy) / g.innerHeight }; ubicar(ini.sitio); });
    function soltar() { if (ini && ini.sitio) { try { localStorage.setItem(SITIO, JSON.stringify(ini.sitio)); } catch (e) {} } ini = null; }
    m.addEventListener('pointerup', soltar); m.addEventListener('pointercancel', soltar);
    ubicar(); g.addEventListener('resize', function () { ubicar(); });
    /* con una ventana abierta se va arriba, para verse sin estorbar */
    var ms = $('#ms'), ver = function () { document.body.classList.toggle('ms-abierto', !ms.hidden); };
    new MutationObserver(ver).observe(ms, { attributes: true, attributeFilter: ['hidden'] }); ver();
  }
  var quitada = null;
  function clic(e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tomar) { marcar(H.S(), b.dataset.tomar); marcadas = [b.dataset.tomar]; marcaT = Date.now(); marcaDia = ''; guardarUltima(); H.guardar(); pintarInicio(); decirPartes(['Muy bien, queda registrado.']); return; }
    if (b.hasAttribute('data-todas')) { var hy = horaYa(); var ids = sinFreno('v125') ? null : String(b.getAttribute('data-todas')).split(' '); decirPartes(anotar(hoyL().filter(function (x) { return !x.r.tomada && x.hora <= hy && !siNec(x.m) && (!ids || ids.indexOf(x.r.id) >= 0); })).slice(0, 1)); return; }
    if (b.hasAttribute('data-deshacer')) { deshacer(); decirPartes(['Listo, lo dejé como pendiente.']); return; }
    if (b.hasAttribute('data-pdf')) { guardarPdf(); return; }
    if (b.hasAttribute('data-recuperar')) { var Sx = H.S(); var t_ = Sx.meds; Sx.meds = Sx.anterior || []; Sx.anterior = t_; H.guardar(); pintarInicio(); verReceta(); return; }
    if (b.dataset.luego) { decirPartes(posponer(hoyL().filter(function (x) { return x.r.id === b.dataset.luego; }))); return; }
    if (b.hasAttribute('data-calendario')) { abrirCalendario(); return; }
    if (b.hasAttribute('data-medico')) { cajaMedico(); return; }
    if (b.hasAttribute('data-ics')) { bajarIcs(); return; }
    if (b.hasAttribute('data-mic')) { if (oyendo) parar(); else oir(false); return; }
    
    if (b.hasAttribute('data-escribir')) { escribir(); return; }
    if (b.hasAttribute('data-oir')) { if (contando) parar(); else escucharDia(); return; }
    if (b.hasAttribute('data-escanear')) { abrirEscaner(); return; }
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
  var pendiente = null, clavePend = '', SIN_CLAVE = '*', CORTADO = '!';
  function sinFreno(x) { try { return localStorage.getItem('maxsalud_sin_' + x) === '1'; } catch (e) { return false; } }
  function tomarEnlace() { var m = /[#&](segura|receta)=([A-Za-z0-9_-]+)(?:\.(\d{6}))?/.exec(location.hash); if (!m) { if (/^#?(segura|receta)/.test(location.hash) && !sinFreno('cortado')) { pendiente = CORTADO; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} } return; } pendiente = m[1] === 'segura' ? m[2] : SIN_CLAVE; clavePend = m[3] || ''; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  function mostrarPendiente() { if (!pendiente || !H) return; var d = pendiente, k = clavePend; pendiente = null; clavePend = '';
    if (d === CORTADO) caja('📋 Receta', '<p class="nota">El enlace llegó cortado. Pida uno nuevo a su médico, o escanee el QR con la cámara normal del teléfono.</p><button type="button" class="btn2" data-cerrar>Cerrar</button>'); else if (d === SIN_CLAVE) caja('📋 Receta', '<p class="nota">Este enlace no tiene protección. Pida uno nuevo a su médico.</p><button type="button" class="btn2" data-cerrar>Cerrar</button>'); else abrirSegura(d, k); }
  tomarEnlace();
  g.addEventListener('hashchange', function () { tomarEnlace(); mostrarPendiente(); });
  g.MaxSalud = { portada: function (h) { H = h; $('#ms').onclick = clic; mostrarPendiente(); }, momento: momento, via: via, ics: ics, series: series, entender: function (t) { return entender(t); }, AVISO: AVISO, CONSENTIMIENTO: '1.1-borrador', tomas: tomas, delDia: delDia, marcar: marcar, revisar: revisar, leerReceta: leerReceta, abrir: abrirLista, cerrar: cerrar, pintar: pintarInicio,
    iniciar: function (h) { H = h; $('#ms').onclick = clic; var c = $('#msInicio'); if (c) { c.onclick = clic; pintarInicio(); ponerMax(); setInterval(pintarInicio, 5000); document.addEventListener('visibilitychange', pintarInicio);   var mn = $('#menu'); if (mn && g.MutationObserver && !sinFreno('v125')) new MutationObserver(function () { var f = $('#msFlota'); if (!f) return; if (!mn.hidden && (oyendo || charla)) parar(); f.style.display = mn.hidden ? '' : 'none'; }).observe(mn, { attributes: true, attributeFilter: ['hidden'] }); } setTimeout(mostrarPendiente, 600); } };
})(window);
