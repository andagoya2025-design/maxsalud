/* IASYN · Asistente Personal · «MIS COSAS» 1.2 (04/12/2026)
   La pantalla de los módulos: pestañas 💡 🚗 🎓 💼, fichas, «Lo que viene», historia (Registro 1, 2, 3…) y formularios.
   Los formularios salen de la definición (js/modulos.js): cada campo con su tipo. Todo se graba por app.js › grabar. */
(function (g) {
  'use strict';
  var M = g.AsisMods, L = M.L;
  g.AsisMisCosas = function (api) {
    var $ = function (s) { return document.querySelector(s); }, esc = api.esc;
    var V = { mod: 'servicios', vista: 'lista', item: null, anular: null };
    function S() { return api.S(); }

    /* ---------- abrir / cerrar ---------- */
    function abrir(m, vista, item) {
      if (!m) m = M.ORDEN.filter(function (k) { return M.items(S(), k).length; })[0] || V.mod || 'servicios';
      V.mod = m; V.vista = vista || 'lista'; V.item = item || null; V.anular = null;
      $('#mc').hidden = false; document.body.classList.add('sin-scroll'); pintar();
    }
    function cerrar() { $('#mc').hidden = true; document.body.classList.remove('sin-scroll'); }
    $('#mcCerrar').onclick = cerrar;
    $('#mcTabs').onclick = function (e) { var b = e.target.closest('[data-m]'); if (b) abrir(b.dataset.m); };

    /* ---------- pintar ---------- */
    function linea(m, it) {
      var x = [];
      if (m === 'servicios') { if (it.dia_pago) x.push('📅 el ' + it.dia_pago); if (it.valor !== '' && it.valor != null) x.push(M.plata(it.valor)); if (it.dia_pago) x.push(M.pagado(S(), it, M.mesIso(new Date())) ? '✅ pagado este mes' : '⏳ falta pagar'); if (it.cuenta) x.push('🔢 ' + esc(it.cuenta)); }
      if (m === 'vehiculo') { if (it.marca) x.push(esc(it.marca + ' ' + (it.modelo || '') + (it.anio ? ' ' + it.anio : ''))); if (it.km !== '' && it.km != null) x.push('📟 ' + M.miles(it.km) + ' km');
        if (it.vence_matricula) x.push('📄 matrícula: ' + M.bonitaFecha(it.vence_matricula)); if (it.vence_soat) x.push('🛡️ seguro: ' + M.bonitaFecha(it.vence_soat)); var ac = M.proximoAceite(S(), it); if (ac) x.push('🛢️ aceite: ' + M.bonitaFecha(ac.fecha)); }
      if (m === 'academico') { if (it.dias) x.push('🗓️ ' + esc(it.dias.replace(/,/g, ', '))); if (it.hora_inicio) x.push('🕒 ' + it.hora_inicio + (it.hora_fin ? '–' + it.hora_fin : '')); if (it.profesor) x.push('👩‍🏫 ' + esc(it.profesor)); if (it.aula) x.push('📍 ' + esc(it.aula)); }
      if (m === 'trabajo') { if (it.cargo) x.push(esc(it.cargo)); var ds = [it.dia_pago, it.dia_pago2].filter(function (d) { return d; }); if (ds.length) x.push('💵 pagan el ' + ds.join(' y ')); if (it.jefe) x.push('👤 ' + esc(it.jefe)); if (it.telefono) x.push('📞 ' + esc(it.telefono)); }
      return x.join(' · ');
    }
    function viene(m) {
      var P = M.proximos(S(), 30, m).slice(0, 5); if (!P.length) return '';
      return '<div class="mcViene"><div class="hoyTit">Lo que viene</div>' + P.map(function (x) {
        var b = x.r.accion === 'pagado' ? '<button type="button" data-a="mod-pagado" data-x="' + x.r.item + '">✅ Ya pagué</button>' : x.r.accion === 'hecho' ? '<button type="button" data-a="mod-hecho" data-x="' + x.r.modulo + '|' + x.r.hist + '">✅ Hecho</button>' : '';
        return '<div class="mcFila' + (x.atraso ? ' atraso' : '') + '"><span>' + (x.atraso ? '' : '<b>' + esc(M.cap(M.bonitaFecha(x.fecha))) + '</b> · ') + esc(x.texto) + '</span>' + b + '</div>'; }).join('') + '</div>';
    }
    function pintar() {
      var m = V.mod, D = M.DEF[m];
      $('#mcTabs').innerHTML = M.ORDEN.map(function (k) { var n = M.items(S(), k).length; return '<button type="button" data-m="' + k + '" class="' + (k === m ? 'on' : '') + '">' + M.DEF[k].icono + ' ' + M.DEF[k].corto + (n ? ' <i>' + n + '</i>' : '') + '</button>'; }).join('');
      var h = '';
      if (api.modo() === 'drive' && !api.servOk()) h += '<p class="nota mcAviso">⚠️ Tu hoja de Google tiene la versión anterior. Lo nuevo se guarda en este teléfono y pasa a tu Drive cuando actualices tu asistente. <a href="#" data-a="wa-actualizar">Te ayudamos por WhatsApp</a>.</p>';
      if (V.vista === 'historia') return pintarHistoria(h);
      var L0 = M.items(S(), m);
      h += viene(m);
      if (!L0.length) h += '<div class="mcVacio"><div class="mcIco">' + D.icono + '</div><p>' + ({ servicios: 'Anota tus servicios (luz, agua, internet…) y te aviso antes de cada pago. Guardo la historia de lo que pagas.', vehiculo: 'Anota tu vehículo y te aviso la matrícula, el SOAT y el cambio de aceite. Guardo la historia de cada servicio.', academico: 'Anota tus materias y te aviso tus clases, pruebas y deberes. Guardo tus notas.', trabajo: 'Anota tu trabajo y te aviso reuniones, entregas y el día de pago.' }[m]) + '</p></div>';
      h += L0.map(function (it) {
        var nh = M.hist(S(), m, it.id).length;
        return '<div class="mcCard"><div class="mcCardTop"><b>' + D.icono + ' ' + esc(M.titulo(m, it)) + '</b><button type="button" class="mini" data-a="mod-editar" data-x="' + m + '|' + it.id + '" aria-label="Editar">✏️</button></div>' +
          '<div class="mcLinea">' + (linea(m, it) || '<span class="gris">Toca ✏️ para completar</span>') + '</div>' +
          '<div class="acc"><button type="button" data-a="mod-registrar" data-x="' + m + '|' + it.id + '">' + (m === 'servicios' ? '💵 Registrar pago' : '➕ Registrar') + '</button><button type="button" data-a="mod-historia" data-x="' + m + '|' + it.id + '">📜 Historia' + (nh ? ' (' + nh + ')' : '') + '</button></div></div>';
      }).join('');
      h += '<button type="button" class="btn2" data-a="mod-nuevo" data-x="' + m + '">➕ Agregar ' + D.itemCon + '</button>';
      h += '<button type="button" class="btn2 suave" data-a="ent-modulo" data-x="' + m + '">🎙️ Que ' + esc(api.asis()) + ' me pregunte</button>';
      $('#mcCuerpo').innerHTML = h; $('#mcCuerpo').scrollTop = 0;
    }
    function pintarHistoria(h) {
      var m = V.mod, it = M.items(S(), m).filter(function (x) { return x.id === V.item; })[0], H = M.hist(S(), m, V.item);
      h += '<button type="button" class="volver" data-a="mod-volver">← Volver</button><h3 class="mcH3">📜 Historia · ' + esc(it ? M.titulo(m, it) : '') + '</h3>';
      if (!H.length) h += '<p class="gris">Todavía no hay registros. Cada vez que registres algo queda aquí con su fecha: Registro 1, 2, 3…</p>';
      h += H.map(function (x) {
        var T = M.tipoDe(m, x.tipo), det = [];
        if (x.mes) det.push(M.nomMes(x.mes)); if (x.titulo) det.push(esc(x.titulo)); if (x.km !== '' && x.km != null) det.push(M.miles(x.km) + ' km'); if (x.valor !== '' && x.valor != null) det.push(M.plata(x.valor));
        if (x.calificacion !== '' && x.calificacion != null) det.push('nota ' + x.calificacion); if (x.hora) det.push(x.hora); if (x.lugar) det.push(esc(x.lugar)); if (x.telefono) det.push('📞 ' + esc(x.telefono)); if (x.taller) det.push(esc(x.taller)); if (x.detalle) det.push(esc(x.detalle));
        var pend = x.estado === 'pendiente', anulando = V.anular === x.id;
        return '<div class="mcReg' + (pend ? ' pend' : '') + '"><div class="mcRegTop"><span class="mcN">Registro ' + (x.n || '·') + '</span><span>' + (x.fecha ? esc(M.bonitaFecha(x.fecha)) : '') + '</span></div>' +
          '<div><b>' + T.i + ' ' + esc(T.l) + '</b>' + (pend ? ' <span class="tag">pendiente</span>' : x.estado === 'hecho' ? ' <span class="tag ok">hecho</span>' : '') + '</div>' + (det.length ? '<div class="mcLinea">' + det.join(' · ') + '</div>' : '') +
          '<div class="acc">' + (pend ? '<button type="button" data-a="mod-hecho" data-x="' + m + '|' + x.id + '">✅ Hecho</button>' : '') + '<button type="button" data-a="mod-editar-hist" data-x="' + m + '|' + x.id + '">✏️ Corregir</button>' +
          '<button type="button" data-a="mod-anular" data-x="' + m + '|' + x.id + '" class="' + (anulando ? 'rojo' : '') + '">' + (anulando ? '¿Seguro? Toca otra vez' : '🚫 Anular') + '</button></div></div>';
      }).join('');
      if (it) h += '<button type="button" class="btn2" data-a="mod-registrar" data-x="' + m + '|' + it.id + '">➕ Registrar</button>';
      h += '<p class="peq gris">🔒 Nada se borra: lo anulado queda guardado en tu hoja marcado como «anulado».</p>';
      $('#mcCuerpo').innerHTML = h; $('#mcCuerpo').scrollTop = 0;
    }

    /* ---------- formularios ---------- */
    var FORM = null;
    /* 3.7.1 · cada campo en su bloque; los cortos (número, hora, marca…) van de a dos para que el formulario no sea tan largo */
    function control(c, v) { var mitad = /^(marca|modelo|anio|km|hora|hora_inicio|hora_fin|aceite_cada_km|aceite_cada_meses|aviso_dias|calificacion)$/.test(c.k); return '<div class="cmp' + (mitad ? ' mitad' : '') + '">' + controlRaw(c, v) + '</div>'; }
    function controlRaw(c, v) {
      var id = 'f_' + c.k, val = v == null ? '' : v, ph = c.ph ? ' placeholder="' + esc(c.ph) + '"' : '';
      var lab = '<label for="' + id + '">' + esc(c.l) + (c.req ? '' : ' <span class="op">(opcional)</span>') + '</label>';
      if (c.t === 'opcion' && c.libre) return lab + '<input id="' + id + '" list="' + id + 'L" value="' + esc(val) + '"' + ph + '><datalist id="' + id + 'L">' + c.ops.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') + '</datalist>';
      if (c.t === 'opcion') return lab + '<select id="' + id + '">' + c.ops.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
      if (c.t === 'sino') return lab + '<select id="' + id + '"><option' + (val !== 'no' ? ' selected' : '') + '>sí</option><option' + (val === 'no' ? ' selected' : '') + '>no</option></select>';
      if (c.t === 'dias') { var ds = String(val || '').split(','); return '<label>' + esc(c.l) + '</label><div class="chips dias" id="' + id + '">' + [1, 2, 3, 4, 5, 6, 0].map(function (i) { var d = M.DIAS7[i]; return '<button type="button" data-d="' + d + '" class="' + (ds.indexOf(d) >= 0 ? 'on' : '') + '">' + d.slice(0, 3) + '</button>'; }).join('') + '</div>'; }
      var tipo = { fecha: 'date', hora: 'time', mes: 'month', telefono: 'tel' }[c.t] || 'text', im = { numero: 'decimal', dinero: 'decimal', telefono: 'tel' }[c.t];
      var extra = c.t === 'fecha' && c.sug ? '<button type="button" class="mini sug" data-sug="' + c.k + '">💡 Sugerir por la placa</button>' : '';
      return lab + (c.t === 'dinero' ? '<div class="pre-dinero">' : '') + '<input id="' + id + '" type="' + tipo + '"' + (im ? ' inputmode="' + im + '"' : '') + ' value="' + esc(val) + '"' + ph + (c.t === 'placa' ? ' autocapitalize="characters"' : '') + '>' + (c.t === 'dinero' ? '</div>' : '') + extra;
    }
    function leerForm(campos) {
      var o = {}, malo = '';
      campos.forEach(function (c) {
        var el = $('#f_' + c.k); if (!el) return; var v;
        if (c.t === 'dias') v = [].map.call(el.querySelectorAll('.on'), function (b) { return b.dataset.d; }).join(',');
        else v = String(el.value || '').trim();
        if (c.t === 'numero' && v !== '') { var n = L.numero(v); if (n == null || (c.min != null && n < c.min) || (c.max != null && n > c.max)) malo = malo || c.l + ': revisa el número' + (c.min != null ? ' (' + c.min + ' a ' + c.max + ')' : '') + '.'; v = n == null ? '' : n; }
        if (c.t === 'dinero' && v !== '') { var d = L.dinero(v); if (d == null) malo = malo || c.l + ': escribe un valor como 25,50.'; v = d == null ? '' : d; }
        if (c.t === 'placa' && v) v = L.placa(v) || v.toUpperCase();
        if (c.t === 'telefono' && v) v = L.telefono(v) || v;
        if (c.req && v === '') malo = malo || 'Falta: ' + c.l + '.';
        o[c.k] = v;
      });
      return { o: o, malo: malo };
    }
    function abrirForm(titulo, html, alGuardar, alQuitar) {
      $('#mfTit').textContent = String(titulo).replace(/^➕\s*/, ''); /* 3.7.1 · un solo icono en el título */
      $('#mfForm').innerHTML = (/\(opcional\)/.test(html) ? '<p class="cmpNota">Solo es obligatorio lo que no dice «opcional»: llena lo que quieras.</p>' : '') + html + '<p class="eErr" id="mfErr" hidden></p><button class="btn" type="submit">Guardar ✔</button>' + (alQuitar ? '<button type="button" class="quitar" id="mfQuitar">🚫 Quitar</button>' : '');
      $('#mf').hidden = false;
      $('#mfForm').onsubmit = function (e) { e.preventDefault(); var err = alGuardar(); if (err) { $('#mfErr').textContent = err; $('#mfErr').hidden = false; } else cerrarForm(); };
      if (alQuitar) $('#mfQuitar').onclick = function () { var b = $('#mfQuitar'); if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = '¿Seguro? Toca otra vez para quitar'; return; } alQuitar(); cerrarForm(); };
      setTimeout(function () { var i = $('#mfForm input:not([type=hidden])'); if (i && window.innerWidth > 700) try { i.focus(); } catch (e) {} }, 150);
    }
    function cerrarForm() { $('#mf').hidden = true; $('#mfForm').innerHTML = ''; FORM = null; }
    $('#mfCerrar').onclick = cerrarForm;
    $('#mfForm').addEventListener('click', function (e) {
      var d = e.target.closest('.dias button'); if (d) { d.classList.toggle('on'); return; }
      var t = e.target.closest('[data-tipo]'); if (t && FORM && FORM.hist) { var vals = leerForm(M.DEF[FORM.m].hist).o; FORM.tipo = t.dataset.tipo; pintarFormHist(vals); return; }
      var s = e.target.closest('[data-sug]'); if (s) { var sg = M.sugerirMatricula(($('#f_placa') || {}).value); if (sg) { $('#f_' + s.dataset.sug).value = sg.fecha; api.aviso('Por la placa terminada en ' + sg.digito + ': ' + sg.mes + ' (revisa el calendario de tu ciudad)'); } else api.aviso('Primero escribe la placa.'); }
    });

    function formFicha(m, it, pre) {
      var D = M.DEF[m], val = it || {};
      if (!it && pre) val = (function () { var o = {}; o[D.clave] = pre; return o; })();
      D.campos.forEach(function (c) { if (val[c.k] == null && c.def != null && !it) val[c.k] = c.def; });
      FORM = { m: m, it: it };
      abrirForm((it ? '✏️ ' : '➕ ') + D.icono + ' ' + (it ? M.titulo(m, it) : 'Agregar ' + D.itemCon), D.campos.map(function (c) { return control(c, val[c.k]); }).join(''), function () {
        var r = leerForm(D.campos); if (r.malo) return r.malo;
        var o = it ? Object.assign({}, it, r.o) : M.nuevaFicha(m, r.o); o.mod = m; delete o.cal;
        api.grabar('ficha', 'guardar', o); pintar(); api.alGuardarFicha(m, o, !it); return '';
      }, it ? function () { api.grabar('ficha', 'anular', { mod: m, id: it.id }); pintar(); api.aviso('Listo: lo quité (queda guardado como anulado).'); } : null);
    }
    function pintarFormHist(vals) {
      var D = M.DEF[FORM.m], tipo = FORM.tipo, h = FORM.h || {};
      var html = (D.tipos.length > 1 ? '<label>Qué registras</label><div class="chips tipos">' + D.tipos.map(function (t) { return '<button type="button" data-tipo="' + t[0] + '" class="' + (t[0] === tipo ? 'on' : '') + '">' + t[1] + ' ' + esc(t[2]) + '</button>'; }).join('') + '</div>' : '');
      html += D.hist.filter(function (c) { return M.campoVisible(c, tipo); }).map(function (c) {
        var v = vals && vals[c.k] != null && vals[c.k] !== '' ? vals[c.k] : h[c.k];
        if ((v == null || v === '') && !FORM.h) { if (c.def === 'hoy') v = g.AsisFechas.iso(new Date()); else if (c.def === 'este') v = M.mesIso(new Date()); else if (c.def != null) v = c.def;
          if (c.k === 'valor' && FORM.m === 'servicios' && FORM.it && FORM.it.valor !== '') v = FORM.it.valor; if (c.k === 'km' && FORM.it && FORM.it.km !== '' && FORM.it.km != null) v = FORM.it.km; }
        return control(c, v);
      }).join('');
      $('#mfForm').innerHTML = (/\(opcional\)/.test(html) ? '<p class="cmpNota">Solo es obligatorio lo que no dice «opcional»: llena lo que quieras.</p>' : '') + html + '<p class="eErr" id="mfErr" hidden></p><button class="btn" type="submit">Guardar ✔</button>';
    }
    function formHist(m, it, h, tipo) {
      var D = M.DEF[m]; FORM = { m: m, it: it, h: h || null, hist: 1, tipo: (h && h.tipo) || tipo || D.tipos[0][0] };
      abrirForm((h ? '✏️ Corregir Registro ' + (h.n || '') : '➕ Registrar') + ' · ' + (it ? M.titulo(m, it) : h ? h.item_nombre : ''), '', function () {
        var vis = D.hist.filter(function (c) { return M.campoVisible(c, FORM.tipo); }), r = leerForm(vis); if (r.malo) return r.malo;
        var o = h ? Object.assign({}, h, r.o, { tipo: FORM.tipo }) : M.nuevoHist(S(), m, it, FORM.tipo, r.o);
        if (m === 'academico' && FORM.tipo === 'nota') delete o.estado;
        api.grabar('hist', 'guardar', o);
        if (m === 'vehiculo' && it && o.km !== '' && o.km != null && (it.km === '' || it.km == null || +o.km > +it.km)) api.grabar('ficha', 'guardar', Object.assign({}, it, { km: o.km }));
        V.vista = h ? V.vista : 'historia'; V.item = (it || {}).id || V.item; pintar(); api.alGuardarHist(m, o, !h); return '';
      });
      pintarFormHist(null);
    }

    /* ---------- acciones (vienen del chat o de esta pantalla) ---------- */
    function partes(x) { return String(x || '').split('|'); }
    function itemDe(m, id) { return M.items(S(), m).filter(function (z) { return z.id === id; })[0]; }
    function histDe(m, id) { return M.asegurar(S()).mod[m].hist.filter(function (z) { return z.id === id; })[0]; }
    function accion(a, x) {
      var p = partes(x), m = p[0];
      if (a === 'mod-abrir') { abrir(x || null); return true; }
      if (a === 'mod-volver') { V.vista = 'lista'; pintar(); return true; }
      if (a === 'mod-nuevo') { if ($('#mc').hidden) abrir(m); else if (V.mod !== m) abrir(m); formFicha(m, null, p[1] || ''); return true; }
      if (a === 'mod-editar') { var it = itemDe(m, p[1]); if (!it) return true; if ($('#mc').hidden) abrir(m); formFicha(m, it); return true; }
      if (a === 'mod-registrar') { var it2 = itemDe(m, p[1]); if (it2) formHist(m, it2, null); return true; }
      if (a === 'mod-historia') { abrir(m, 'historia', p[1]); return true; }
      if (a === 'mod-editar-hist') { var h = histDe(m, p[1]); if (!h) return true; if ($('#mc').hidden) abrir(m, 'historia', h.item); formHist(m, itemDe(m, h.item), h); return true; }
      if (a === 'mod-anular') { if (V.anular !== p[1]) { V.anular = p[1]; pintar(); return true; } api.grabar('hist', 'anular', { mod: m, id: p[1] }); V.anular = null; pintar(); api.aviso('Registro anulado (queda guardado en tu hoja)'); return true; }
      if (a === 'mod-hecho') { var h2 = histDe(m, p[1]); if (h2) { api.grabar('hist', 'guardar', Object.assign({}, h2, { estado: 'hecho' })); api.gesto('celebra'); api.aviso('👏 ¡Bien hecho!'); if (!$('#mc').hidden) pintar(); } return true; }
      if (a === 'mod-pagado') { api.procesarPago(x); if (!$('#mc').hidden) pintar(); return true; }
      if (a === 'mod-matricula') { var v = itemDe('vehiculo', p[0]); if (v) { api.grabar('ficha', 'guardar', Object.assign({}, v, { vence_matricula: p[1] })); api.decir('📅 Listo: la matrícula vence el ' + esc(M.bonitaFecha(p[1])) + '. Te aviso 7 días antes.'); } return true; }
      return false;
    }
    $('#mcCuerpo').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault();
      if (b.dataset.a === 'wa-actualizar') { api.waActualizar(); return; }
      if (b.dataset.a === 'ent-modulo') { cerrar(); api.accionChat('ent-modulo', b.dataset.x); return; }
      accion(b.dataset.a, b.dataset.x);
    });
    return { abrir: abrir, cerrar: cerrar, accion: accion, pintar: function () { if (!$('#mc').hidden) pintar(); }, abierta: function () { return !$('#mc').hidden; } };
  };
})(window);
