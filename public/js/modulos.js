/* IASYN · Asistente Personal · MÓDULOS 1.2 (04/12/2026) · sin IA pagada
   Módulos con historial (como las «atenciones» del ERP): 💡 Servicios · 🚗 Vehículo · 🎓 Académico · 💼 Trabajo.
   Cada módulo = FICHA (servicio, vehículo, materia, empleo) + HISTORIAL (Registro 1, 2, 3… con fecha).
   Aquí está: la definición (preguntas con tipo), los lectores (números, dinero, fechas, días, placa),
   los avisos (pagos, vencimientos, clases, pruebas, reuniones) y lo que entiende («¿cuándo cambié el aceite?»).
   No guarda nada por sí mismo: devuelve los cambios y la app los graba por UNA sola puerta (app.js › grabar). */
(function (g) {
  'use strict';
  var F = g.AsisFechas;
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 .,:$\/-]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function nid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cap(t) { t = String(t || '').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
  var pad = F.pad, iso = F.iso, NDIA = F.NDIA, MESES = F.MESES;
  var DIAS7 = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function hoy0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function deIso(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function masDias(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function masMeses(d, n) { var x = new Date(d), dd = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(dd, ultimoDia(x.getFullYear(), x.getMonth()))); return x; }
  function ultimoDia(a, m) { return new Date(a, m + 1, 0).getDate(); }
  function diaPago(a, m, d) { return new Date(a, m, Math.min(d, ultimoDia(a, m))); }
  function mesIso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function difDias(a, b) { var x = new Date(a); x.setHours(0, 0, 0, 0); var y = new Date(b); y.setHours(0, 0, 0, 0); return Math.round((x - y) / 86400000); }
  function bonitaFecha(s) { var d = typeof s === 'string' ? deIso(s) : s; if (!d) return ''; var n = difDias(d, hoy0());
    var base = NDIA[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' de ' + d.getFullYear() : '');
    return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : base; }
  function cuanto(d) { var n = difDias(d, hoy0()); if (n === 0) return 'hoy'; if (n === 1) return 'mañana'; if (n === -1) return 'ayer';
    if (n > 0) return 'en ' + n + ' días'; n = -n; return n < 31 ? 'hace ' + n + ' días' : n < 365 ? 'hace ' + Math.round(n / 30.4) + (Math.round(n / 30.4) === 1 ? ' mes' : ' meses') : 'hace más de un año'; }
  function plata(v) { return v === '' || v == null || isNaN(+v) ? '' : '$' + (+v).toFixed(2); }
  function miles(v) { return String(Math.round(+v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  /* ================= DEFINICIÓN (preguntas con tipo) ================= */
  var SERV_OPC = ['Luz', 'Agua', 'Internet', 'Celular', 'Teléfono fijo', 'Gas', 'Arriendo', 'TV cable', 'Otro'];
  var DEF = {
    servicios: { nombre: 'Servicios básicos', corto: 'Servicios', icono: '💡', item: 'servicio', itemCon: 'un servicio', clave: 'servicio',
      campos: [
        { k: 'servicio', l: 'Servicio', t: 'opcion', ops: SERV_OPC, libre: 1, req: 1 },
        { k: 'proveedor', l: 'Empresa', t: 'texto', ph: 'CNEL, Interagua, Netlife…' },
        { k: 'dia_pago', l: 'Día de pago (1 a 31)', t: 'numero', min: 1, max: 31 },
        { k: 'valor', l: 'Cuánto pagas más o menos', t: 'dinero' },
        { k: 'cuenta', l: 'N.º de cuenta, contrato o medidor', t: 'texto' },
        { k: 'aviso_dias', l: 'Avisarme días antes', t: 'numero', min: 0, max: 15, def: 2 },
        { k: 'nota', l: 'Nota', t: 'texto' }],
      tipos: [['pago', '💵', 'Pago']],
      hist: [
        { k: 'fecha', l: 'Fecha de pago', t: 'fecha', def: 'hoy' },
        { k: 'mes', l: 'Mes que pagas', t: 'mes', def: 'este' },
        { k: 'valor', l: 'Valor pagado', t: 'dinero' },
        { k: 'pagado', l: '¿Pagado?', t: 'sino', def: 'sí' },
        { k: 'detalle', l: 'Detalle', t: 'texto' }] },
    vehiculo: { nombre: 'Vehículo', corto: 'Vehículo', icono: '🚗', item: 'vehículo', itemCon: 'tu vehículo', clave: 'alias',
      campos: [
        { k: 'alias', l: 'Cómo le dices', t: 'texto', def: 'Mi carro', req: 1, ph: 'Mi carro, la moto…' },
        { k: 'placa', l: 'Placa', t: 'placa', ph: 'ABC-1234' },
        { k: 'marca', l: 'Marca', t: 'texto' }, { k: 'modelo', l: 'Modelo', t: 'texto' },
        { k: 'anio', l: 'Año', t: 'numero', min: 1950, max: 2100 },
        { k: 'km', l: 'Kilometraje actual', t: 'numero', min: 0, max: 2000000 },
        { k: 'vence_matricula', l: 'Vence la matrícula', t: 'fecha', sug: 'matricula' },
        { k: 'vence_soat', l: 'Vence el seguro del vehículo (si tienes)', t: 'fecha' },
        { k: 'aceite_cada_km', l: 'Cambio de aceite cada (km)', t: 'numero', def: 5000, min: 500, max: 50000 },
        { k: 'aceite_cada_meses', l: 'o cada (meses)', t: 'numero', def: 6, min: 1, max: 24 },
        { k: 'taller', l: 'Taller / mecánico', t: 'texto' }, { k: 'nota', l: 'Nota', t: 'texto' }],
      tipos: [['aceite', '🛢️', 'Cambio de aceite'], ['llantas', '🛞', 'Llantas'], ['matricula', '📄', 'Matrícula / revisión técnica'], ['soat', '🛡️', 'Seguro'], ['mantenimiento', '🔧', 'Mantenimiento'], ['reparacion', '🛠️', 'Reparación'], ['otro', '📌', 'Otro']],
      hist: [
        { k: 'fecha', l: 'Fecha', t: 'fecha', def: 'hoy' }, { k: 'km', l: 'Kilometraje', t: 'numero', min: 0, max: 2000000 },
        { k: 'valor', l: 'Cuánto costó', t: 'dinero' }, { k: 'taller', l: 'Taller', t: 'texto' }, { k: 'detalle', l: 'Detalle', t: 'texto', ph: 'Aceite 20W50, filtro…' }] },
    academico: { nombre: 'Académico', corto: 'Estudios', icono: '🎓', item: 'materia', itemCon: 'una materia', clave: 'materia',
      campos: [
        { k: 'materia', l: 'Materia', t: 'texto', req: 1, ph: 'Matemáticas' }, { k: 'profesor', l: 'Profesor(a)', t: 'texto' },
        { k: 'dias', l: 'Días de clase', t: 'dias' }, { k: 'hora_inicio', l: 'Hora de inicio', t: 'hora' }, { k: 'hora_fin', l: 'Hora de fin', t: 'hora' },
        { k: 'aula', l: 'Aula / enlace', t: 'texto' }, { k: 'institucion', l: 'Colegio / universidad', t: 'texto' }, { k: 'nota', l: 'Nota', t: 'texto' }],
      tipos: [['prueba', '📝', 'Prueba / lección'], ['examen', '🧪', 'Examen'], ['tarea', '📚', 'Tarea / deber'], ['proyecto', '🧩', 'Proyecto'], ['exposicion', '🎤', 'Exposición'], ['nota', '💯', 'Calificación'], ['otro', '📌', 'Otro']],
      hist: [
        { k: 'titulo', l: 'Qué es', t: 'texto', ph: 'Capítulo 3, ensayo…' }, { k: 'fecha', l: 'Fecha (de la prueba o entrega)', t: 'fecha', def: 'hoy' },
        { k: 'hora', l: 'Hora', t: 'hora', no: ['nota'] }, { k: 'calificacion', l: 'Calificación', t: 'numero', min: 0, max: 100, solo: ['nota', 'prueba', 'examen', 'proyecto', 'exposicion'] },
        { k: 'estado', l: 'Estado', t: 'opcion', ops: ['pendiente', 'hecho'], def: 'pendiente', no: ['nota'] }, { k: 'detalle', l: 'Detalle', t: 'texto' }] },
    trabajo: { nombre: 'Trabajo', corto: 'Trabajo', icono: '💼', item: 'trabajo', itemCon: 'tu trabajo', clave: 'empresa',
      campos: [
        { k: 'empresa', l: 'Empresa o lugar', t: 'texto', req: 1 }, { k: 'cargo', l: 'Cargo', t: 'texto' }, { k: 'jefe', l: 'Jefe(a)', t: 'texto' },
        { k: 'telefono', l: 'Teléfono del trabajo', t: 'telefono' }, { k: 'dia_pago', l: 'Día de pago (1 a 31)', t: 'numero', min: 1, max: 31 },
        { k: 'dia_pago2', l: '2.º día de pago (quincena)', t: 'numero', min: 1, max: 31 }, { k: 'sueldo', l: 'Sueldo', t: 'dinero' }, { k: 'nota', l: 'Nota', t: 'texto' }],
      tipos: [['pendiente', '✅', 'Pendiente / tarea'], ['reunion', '👥', 'Reunión'], ['entrega', '📦', 'Entrega'], ['contacto', '📇', 'Contacto'], ['pago', '💵', 'Pago de sueldo'], ['otro', '📌', 'Otro']],
      hist: [
        { k: 'titulo', l: 'Qué / con quién', t: 'texto', ph: 'Informe mensual, reunión con…' }, { k: 'fecha', l: 'Fecha', t: 'fecha', def: 'hoy', no: ['contacto'] },
        { k: 'hora', l: 'Hora', t: 'hora', solo: ['reunion', 'entrega', 'pendiente'] }, { k: 'lugar', l: 'Lugar / enlace', t: 'texto', solo: ['reunion'] },
        { k: 'telefono', l: 'Teléfono', t: 'telefono', solo: ['contacto'] }, { k: 'valor', l: 'Valor', t: 'dinero', solo: ['pago'] },
        { k: 'estado', l: 'Estado', t: 'opcion', ops: ['pendiente', 'hecho'], def: 'pendiente', solo: ['pendiente', 'entrega', 'reunion'] }, { k: 'detalle', l: 'Detalle', t: 'texto' }] }
  };
  var ORDEN = ['servicios', 'vehiculo', 'academico', 'trabajo'];
  var PEND = { academico: ['prueba', 'examen', 'tarea', 'proyecto', 'exposicion'], trabajo: ['pendiente', 'reunion', 'entrega'] };
  /* 2.5 · en EE. UU. el carro tiene registro e inspección (no matrícula de Ecuador) */
  function enEEUU() { try { var o = localStorage.getItem('maxsalud_pais'), z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; return o ? o === 'US' : /^(America\/(New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Boise|Indiana|Kentucky|Puerto_Rico)|Pacific\/Honolulu)/.test(z); } catch (e) { return false; } }
  try { if (enEEUU() && DEF.vehiculo) { (DEF.vehiculo.campos || []).forEach(function (c) { if (c.k === 'vence_matricula') { c.l = 'Vence el registro (registration)'; delete c.sug; } if (c.k === 'vence_soat') c.l = 'Vence el seguro del carro (aseguranza)'; });
    DEF.vehiculo.tipos.forEach(function (t) { if (t[0] === 'matricula') t[2] = 'Registro / inspección'; }); } } catch (e) {}
  function tipoDe(m, t) { var x = (DEF[m].tipos.filter(function (z) { return z[0] === t; })[0]) || DEF[m].tipos[DEF[m].tipos.length - 1]; return { k: x[0], i: x[1], l: x[2] }; }
  function campoVisible(c, tipo) { return !(c.solo && c.solo.indexOf(tipo) < 0) && !(c.no && c.no.indexOf(tipo) >= 0); }

  /* ================= datos ================= */
  function asegurar(S) { S.mod = S.mod || {}; ORDEN.forEach(function (m) { var b = S.mod[m] = S.mod[m] || {}; b.items = b.items || []; b.hist = b.hist || []; }); S.ense = S.ense || []; return S; }
  function items(S, m) { return asegurar(S).mod[m].items; }
  function hist(S, m, item) { return asegurar(S).mod[m].hist.filter(function (h) { return !item || h.item === item; }).sort(function (a, b) { return String(b.fecha || b.registrado || '').localeCompare(String(a.fecha || a.registrado || '')) || (+b.n || 0) - (+a.n || 0); }); }
  function cuantos(S) { asegurar(S); var n = 0; ORDEN.forEach(function (m) { n += S.mod[m].items.length + S.mod[m].hist.length; }); return n; }
  function titulo(m, it) { if (!it) return ''; var x = it[DEF[m].clave] || ''; if (m === 'vehiculo' && it.placa) x += ' · ' + it.placa; if (m === 'servicios' && it.proveedor) x += ' · ' + it.proveedor; return x; }
  function nombreItem(m, it) { return it ? (it[DEF[m].clave] || '') : ''; }
  var ART = { luz: 'la luz', agua: 'el agua', internet: 'el internet', celular: 'el celular', 'telefono fijo': 'el teléfono fijo', gas: 'el gas', arriendo: 'el arriendo', 'tv cable': 'el cable' };
  function conArt(s) { return ART[norm(s)] || String(s || '').toLowerCase(); }
  function nuevaFicha(m, campos) { var o = { mod: m, id: nid(), creado: Date.now() }; DEF[m].campos.forEach(function (c) { if (c.def != null && campos[c.k] == null) o[c.k] = c.def; }); return Object.assign(o, campos); }
  function nuevoHist(S, m, it, tipo, campos) {
    var n = 0; asegurar(S).mod[m].hist.forEach(function (h) { if (h.item === it.id && +h.n > n) n = +h.n; });
    var o = { mod: m, id: nid(), item: it.id, item_nombre: nombreItem(m, it), n: n + 1, tipo: tipo, fecha: iso(new Date()) };
    if (PEND[m] && PEND[m].indexOf(tipo) >= 0) o.estado = 'pendiente';
    return Object.assign(o, campos || {});
  }
  function pagado(S, it, mes) { return hist(S, 'servicios', it.id).some(function (h) { return h.mes === mes && h.pagado !== 'no'; }); }

  /* ================= lectores ================= */
  var U = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
    cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900, medio: 0.5 };
  function palabrasANum(t) { var tot = 0, act = 0, hay = false;
    t.split(' ').forEach(function (w) { if (w === 'y') return; if (w === 'mil') { act = (act || 1) * 1000; tot += act; act = 0; hay = true; return; } if (U[w] != null) { act += U[w]; hay = true; } });
    return hay ? tot + act : null; }
  var L = {
    numero: function (t) {
      var n = norm(t).replace(/(\d)\s+(\d{3})\b/g, '$1$2');
      var m = /(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)(\s*mil\b)?/.exec(n);
      if (m) { var s = m[1], v; if (/^\d{1,3}(\.\d{3})+$/.test(s)) v = +s.replace(/\./g, ''); else v = +s.replace(',', '.'); if (m[2]) v *= 1000; return isNaN(v) ? null : v; }
      var w = n.replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' '); return palabrasANum(w);
    },
    dinero: function (t) {
      var n = norm(t), c = /\bcon (\d{1,2}|[a-z ]+?)( centavos)?$/.exec(n), base;
      if (c && /dolar/.test(n)) { base = L.numero(n.slice(0, c.index)); var ct = /^\d/.test(c[1]) ? +c[1] : palabrasANum(c[1]); if (base != null && ct != null) return Math.round((base + ct / 100) * 100) / 100; }
      var v = L.numero(n.replace(/\$\s*/g, '')); return v == null ? null : Math.round(v * 100) / 100;
    },
    fecha: function (t, modo) {
      var n = ' ' + norm(t) + ' ', h = hoy0(), d = null, m;
      if ((m = /(\d{4})-(\d{2})-(\d{2})/.exec(n))) return m[1] + '-' + m[2] + '-' + m[3];
      if ((m = / (\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))? /.exec(n))) { var a = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : h.getFullYear(); d = new Date(a, +m[2] - 1, +m[1]); if (!m[3] && modo === 'pasado' && d > h) d.setFullYear(a - 1); if (!m[3] && modo !== 'pasado' && d < h) d.setFullYear(a + 1); return isNaN(d) ? null : iso(d); }
      if ((m = / hace (\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta) (dias?|semanas?|mes(?:es)?|anos?) /.exec(n))) {
        var q = /^\d/.test(m[1]) ? +m[1] : U[m[1]] || 1; d = /^d/.test(m[2]) ? masDias(h, -q) : /^s/.test(m[2]) ? masDias(h, -7 * q) : /^m/.test(m[2]) ? masMeses(h, -q) : masMeses(h, -12 * q); return iso(d); }
      if (/ (antier|anteayer|antes de ayer) /.test(n)) return iso(masDias(h, -2));
      if (/ ayer /.test(n)) return iso(masDias(h, -1));
      if (/ (hoy|ahorita|ahora) /.test(n)) return iso(h);
      if (/ (el )?mes pasado /.test(n)) return iso(masMeses(h, -1));
      if (/ (el )?(proximo|siguiente) mes /.test(n)) return iso(masMeses(h, 1));
      var anio = / (?:de|del) (20\d{2}) /.exec(n), mesSolo = / (en|de|para|hasta) (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)( de (20\d{2}))? /.exec(n);
      var o = F.leer(n.trim());
      if (o.enMin) return iso(h);
      if (!F.tieneFecha(o) && mesSolo && !/ \d{1,2} de /.test(n)) { var mi = MESES.indexOf(mesSolo[2]), ay = mesSolo[4] ? +mesSolo[4] : h.getFullYear();
        d = new Date(ay, mi, modo === 'pasado' ? 1 : ultimoDia(ay, mi)); if (!mesSolo[4] && modo === 'pasado' && d > h) d.setFullYear(ay - 1); if (!mesSolo[4] && modo !== 'pasado' && d < h) d = new Date(ay + 1, mi, ultimoDia(ay + 1, mi)); return iso(d); }
      if (!F.tieneFecha(o)) return null;
      d = F.proxima(o, '09:00'); d.setHours(0, 0, 0, 0);
      if (modo === 'pasado' && d > h) { if (o.mes !== undefined) d.setFullYear(d.getFullYear() - 1); else if (o.dmes) d = masMeses(d, -1); else if (o.dsem !== undefined) d = masDias(d, -7); else if (o.fecha && difDias(d, h) <= 2) d = masDias(d, -7 * 0); }
      if (anio) d.setFullYear(+anio[1]);
      return iso(d);
    },
    hora: function (t) { var n = norm(t); var o = F.leer(n); if (!o.hora && /^\d/.test(n)) o = F.leer('a las ' + n); return o.hora || null; },
    dias: function (t) {
      var n = ' ' + norm(t) + ' ', out = [];
      if (/ (todos los dias|diario|toda la semana) /.test(n)) return [1, 2, 3, 4, 5, 6, 0];
      var r = / (lunes|martes|miercoles|jueves|viernes|sabado|domingo) a (lunes|martes|miercoles|jueves|viernes|sabado|domingo) /.exec(n);
      var K = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
      if (r) { var a = K.indexOf(r[1]), b = K.indexOf(r[2]); for (var i = a; ; i = (i + 1) % 7) { out.push(i); if (i === b || out.length > 7) break; } return out; }
      if (/ (entre semana|dias laborables) /.test(n)) return [1, 2, 3, 4, 5];
      K.forEach(function (k, i) { if (n.indexOf(' ' + k + ' ') >= 0 || n.indexOf(' ' + k + 's ') >= 0) out.push(i); });
      return out.length ? out : null;
    },
    diasTexto: function (L7) { return (L7 || []).slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); }).map(function (i) { return DIAS7[i]; }).join(','); },
    placa: function (t) {
      var u = String(t || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      /* 3.7.2 · por voz: «ge ese zeta cinco seis dos seis», «GSZ cinco seis dos seis» */
      var LET = { be: 'B', ce: 'C', de: 'D', efe: 'F', ge: 'G', hache: 'H', jota: 'J', ka: 'K', ele: 'L', eme: 'M', ene: 'N', pe: 'P', cu: 'Q', erre: 'R', ese: 'S', te: 'T', uve: 'V', equis: 'X', zeta: 'Z' }, NUMP = { cero: '0', uno: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', siete: '7', ocho: '8', nueve: '9' }, tk = u.toLowerCase().split(/[\s,.\-]+/).filter(Boolean), hab = 0, ok = tk.length >= 2;
      var pp = tk.map(function (w) { if (LET[w]) { hab = 1; return LET[w]; } if (NUMP[w]) { hab = 1; return NUMP[w]; } if (/^[a-z]{1,3}$/.test(w) || /^\d+$/.test(w)) return w.toUpperCase(); ok = false; return ''; }).join('');
      if (ok && hab) { var mh = /^([A-Z]{2,3})(\d{3,4})$/.exec(pp); if (mh) return mh[1] + '-' + mh[2]; }
      var m = /\b([A-Z]{2,3})[\s-]?(\d{3,4})\b/.exec(u);
      if (!m) { var j = u.replace(/\b([A-Z0-9])\s+(?=[A-Z0-9]\b)/g, '$1'); m = /\b([A-Z]{2,3})[\s-]?(\d{3,4})\b/.exec(j) || /([A-Z]{3})(\d{3,4})\b/.exec(j.replace(/[\s-]/g, '')); }
      return m ? m[1] + '-' + m[2] : null;
    },
    sino: function (t) { var n = norm(t); if (/^(si|claro|ya|correcto|dale|ok|okey|exacto|de una|obvio|asi es)\b/.test(n)) return true; if (/^(no|todavia no|aun no|nada|nop|nel)\b/.test(n)) return false; return null; },
    lista: function (t) { return String(t || '').split(/\s*(?:,|;|\n|\s+y\s+|\s+e\s+)\s*/i).map(function (x) { return x.replace(/^(la|el|los|las|mi|mis)\s+/i, '').replace(/[.¡!¿?]+$/g, '').trim(); }).filter(function (x) { return x && x.length < 40; }); },
    telefono: function (t) { var d = String(t || '').replace(/[^\d+]/g, ''); return d.length >= 7 ? d.slice(0, 15) : null; },
    saltar: function (t) { return /^(saltar|salta|siguiente|paso|no se|no lo se|no recuerdo|despues|luego|ninguno|ninguna|nada|no tengo|omitir|ni idea|no aplica)\b/.test(norm(t)); },
    terminar: function (t) { return /^(terminar|termina|terminemos|ya no|basta|salir|cancelar|cancela|seguimos despues|despues seguimos|para ya|detente|suficiente|eso es todo)\b/.test(norm(t)); }
  };
  /* matrícula (Ecuador): calendario general por el último dígito de la placa (cada ciudad puede variar) */
  var MAT_MES = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 0: 10 };
  function sugerirMatricula(placa) { try { var o = localStorage.getItem('maxsalud_pais'), z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; if (o ? o === 'US' : /^(America\/(New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Boise|Indiana|Kentucky|Puerto_Rico)|Pacific\/Honolulu)/.test(z)) return null; } catch (e) {} /* 2.5 · en EE. UU. no aplica el calendario de Ecuador */ var m = /(\d)$/.exec(String(placa || '')); if (!m) return null; var mes = MAT_MES[m[1]], h = hoy0(), a = h.getFullYear(); var d = new Date(a, mes, ultimoDia(a, mes)); if (d < h) d = new Date(a + 1, mes, ultimoDia(a + 1, mes)); return { fecha: iso(d), mes: MESES[mes], digito: m[1] }; }

  /* servicios: nombres que entiende */
  var SERV_ALIAS = [['Luz', ['luz', 'electricidad', 'energia', 'cnel', 'luz electrica', 'planilla de luz']], ['Agua', ['agua', 'interagua', 'emaap', 'epmaps', 'planilla de agua']],
    ['Internet', ['internet', 'wifi', 'wi fi', 'netlife', 'fibra', 'xtrim', 'puntonet']], ['Celular', ['celular', 'claro', 'movistar', 'tuenti', 'plan del celular', 'telefono celular', 'movil', 'plan']],
    ['Teléfono fijo', ['telefono fijo', 'fijo', 'linea fija', 'telefono de la casa', 'telefono']], ['Gas', ['gas', 'cilindro', 'tanque de gas']], ['Arriendo', ['arriendo', 'alquiler', 'renta']], ['TV cable', ['cable', 'tv cable', 'directv', 'television']]];
  function servCanon(t) { var n = ' ' + norm(t) + ' ', best = null, bl = 0; SERV_ALIAS.forEach(function (a) { a[1].forEach(function (w) { if (n.indexOf(' ' + w + ' ') >= 0 && w.length > bl) { best = a[0]; bl = w.length; } }); }); return best; }
  function buscarServ(S, n) {
    var L0 = items(S, 'servicios'); if (!L0.length) return null; var canon = servCanon(n), t = ' ' + n + ' ';
    return L0.filter(function (it) { return canon && norm(it.servicio) === norm(canon); })[0] ||
      L0.filter(function (it) { var a = norm(it.servicio), p = norm(it.proveedor); return (a && t.indexOf(' ' + a + ' ') >= 0) || (p && p.length > 2 && t.indexOf(' ' + p + ' ') >= 0); })[0] || null;
  }
  function buscarItem(S, m, n) {
    var L0 = items(S, m), t = ' ' + n + ' ', mejor = null, pts = 0;
    L0.forEach(function (it) { var a = norm(it[DEF[m].clave]); if (!a) return; if (t.indexOf(' ' + a + ' ') >= 0 && a.length + 10 > pts) { mejor = it; pts = a.length + 10; return; }
      a.split(' ').forEach(function (w) { if (w.length > 3 && (t.indexOf(' ' + w + ' ') >= 0 || t.indexOf(' ' + w.slice(0, -1) + ' ') >= 0) && w.length > pts) { mejor = it; pts = w.length; } });
      if (m === 'vehiculo' && it.placa && t.indexOf(norm(it.placa).replace(/-/g, '')) >= 0) { mejor = it; pts = 99; } });
    return mejor;
  }

  /* ================= avisos del día (para «Hoy», el saludo y los avisos con voz) ================= */
  function pseudo(id, texto, hora, extra) { return { r: Object.assign({ id: 'm-' + id, texto: texto, mod: 1 }, extra || {}), hora: hora || '09:00' }; }
  function proximoAceite(S, it) {
    var h = hist(S, 'vehiculo', it.id).filter(function (x) { return x.tipo === 'aceite'; })[0]; if (!h || !h.fecha) return null;
    var d = masMeses(deIso(h.fecha), +it.aceite_cada_meses || 6), porKm = null;
    if (h.km !== '' && h.km != null && tiene(it.km) && it.km != null) porKm = (+h.km + (+it.aceite_cada_km || 5000)) - +it.km;
    return { fecha: d, ult: h, faltaKm: porKm };
  }
  function delDia(S, dia) {
    asegurar(S); var out = [], k = iso(dia), dow = dia.getDay(), hoyK = iso(new Date());
    items(S, 'servicios').forEach(function (it) {
      var dp = +it.dia_pago; if (!(dp >= 1 && dp <= 31)) return; var v = tiene(it.valor) && it.valor != null ? ' · ' + plata(it.valor) : '';
      var pd = diaPago(dia.getFullYear(), dia.getMonth(), dp);
      if (iso(pd) === k && !pagado(S, it, mesIso(pd))) out.push(pseudo('sp' + it.id + mesIso(pd), '💡 Pagar ' + conArt(it.servicio) + v, '09:00', { modulo: 'servicios', item: it.id, accion: 'pagado' }));
      var av = +it.aviso_dias || 0; if (av > 0) { var t = masDias(dia, av), pd2 = diaPago(t.getFullYear(), t.getMonth(), dp);
        if (iso(pd2) === iso(t) && !pagado(S, it, mesIso(pd2))) out.push(pseudo('sa' + it.id + mesIso(pd2), '💡 En ' + av + (av === 1 ? ' día' : ' días') + ' pagas ' + conArt(it.servicio) + v, '09:00', { modulo: 'servicios', item: it.id, pre: 1 })); }
    });
    items(S, 'vehiculo').forEach(function (it) {
      [['vence_matricula', enEEUU() ? 'el registro' : 'la matrícula'], ['vence_soat', 'el seguro']].forEach(function (z) {
        var d = deIso(it[z[0]]); if (!d) return; var n = difDias(d, dia), p = it.placa ? ' (' + it.placa + ')' : '';
        if (n === 0) out.push(pseudo('v' + z[0] + it.id, '🚗 Hoy vence ' + z[1] + p, '09:00', { modulo: 'vehiculo', item: it.id }));
        else if (n === 7 || n === 1) out.push(pseudo('v' + z[0] + n + it.id, '🚗 En ' + n + (n === 1 ? ' día' : ' días') + ' vence ' + z[1] + p, '09:00', { modulo: 'vehiculo', item: it.id, pre: 1 }));
      });
      var ac = proximoAceite(S, it); if (ac && iso(ac.fecha) === k) out.push(pseudo('va' + it.id, '🛢️ Toca cambio de aceite (' + it.alias + ')', '09:00', { modulo: 'vehiculo', item: it.id }));
    });
    items(S, 'academico').forEach(function (it) {
      var ds = String(it.dias || '').split(','); if (it.hora_inicio && ds.indexOf(DIAS7[dow]) >= 0) out.push(pseudo('c' + it.id + k, '🎓 Clase de ' + it.materia + (it.aula ? ' · ' + it.aula : ''), it.hora_inicio, { modulo: 'academico', item: it.id, clase: 1 }));
    });
    ['academico', 'trabajo'].forEach(function (m) {
      hist(S, m).forEach(function (h) {
        if (!h.fecha || h.estado === 'hecho' || PEND[m].indexOf(h.tipo) < 0) return; var T = tipoDe(m, h.tipo);
        var et = T.l.split(' /')[0], txt = T.i + ' ' + et + (m === 'academico' ? ' de ' + h.item_nombre + (h.titulo ? ': ' + h.titulo : '') : h.titulo ? (/^con /i.test(h.titulo) ? ' ' + h.titulo.toLowerCase() : ': ' + h.titulo) : '');
        if (h.fecha === k) out.push(pseudo('h' + h.id, txt, h.hora || (m === 'academico' ? '07:00' : '08:00'), { modulo: m, hist: h.id, accion: 'hecho' }));
        else if (m === 'academico' && h.fecha === iso(masDias(dia, 1))) out.push(pseudo('hm' + h.id, '📝 Mañana: ' + et.toLowerCase() + ' de ' + h.item_nombre, '19:00', { modulo: m, hist: h.id, pre: 1 }));
      });
    });
    items(S, 'trabajo').forEach(function (it) {
      [it.dia_pago, it.dia_pago2].forEach(function (dp, j) { dp = +dp; if (!(dp >= 1 && dp <= 31)) return;
        if (iso(diaPago(dia.getFullYear(), dia.getMonth(), dp)) === k) out.push(pseudo('tp' + j + it.id, '💵 Hoy te pagan' + (it.empresa ? ' (' + it.empresa + ')' : ''), '09:00', { modulo: 'trabajo', item: it.id })); });
    });
    return out.filter(function (x) { return x.r.clase || k >= hoyK || true; });
  }
  /* lo que viene (sin clases ni avisos previos) + lo atrasado */
  function proximos(S, dias, m) {
    var out = [], h = hoy0();
    for (var i = 0; i <= (dias || 7); i++) { var d = masDias(h, i); delDia(S, d).forEach(function (x) { if (x.r.clase || x.r.pre || (m && x.r.modulo !== m)) return; out.push({ fecha: d, hora: x.hora, texto: x.r.texto, r: x.r }); }); }
    atrasados(S).forEach(function (a) { if (!m || a.r.modulo === m) out.unshift(a); });
    return out;
  }
  function atrasados(S) {
    var out = [], h = hoy0();
    items(S, 'servicios').forEach(function (it) { var dp = +it.dia_pago; if (!(dp >= 1 && dp <= 31)) return; var pd = diaPago(h.getFullYear(), h.getMonth(), dp);
      if (pd < h && difDias(h, pd) <= 20 && !pagado(S, it, mesIso(pd))) out.push({ fecha: pd, hora: '', atraso: 1, texto: '⚠️ ¿Ya pagaste ' + conArt(it.servicio) + '? Vencía el ' + dp, r: { id: 'm-at' + it.id, modulo: 'servicios', item: it.id, accion: 'pagado' } }); });
    items(S, 'vehiculo').forEach(function (it) {
      var ac = proximoAceite(S, it); if (ac && (ac.fecha < h || (ac.faltaKm != null && ac.faltaKm <= 0))) out.push({ fecha: h, hora: '', atraso: 1, texto: '🛢️ Ya toca el cambio de aceite (' + it.alias + ')', r: { id: 'm-ata' + it.id, modulo: 'vehiculo', item: it.id } });
      [['vence_matricula', enEEUU() ? 'el registro' : 'la matrícula'], ['vence_soat', 'el seguro']].forEach(function (z) { var d = deIso(it[z[0]]); if (d && d < h && difDias(h, d) <= 60) out.push({ fecha: d, hora: '', atraso: 1, texto: '⚠️ Venció ' + z[1] + ' (' + (it.placa || it.alias) + ')', r: { id: 'm-atv' + z[0] + it.id, modulo: 'vehiculo', item: it.id } }); });
    });
    ['academico', 'trabajo'].forEach(function (m) { hist(S, m).forEach(function (x) { if (x.fecha && x.estado === 'pendiente' && PEND[m].indexOf(x.tipo) >= 0 && x.tipo !== 'reunion' && deIso(x.fecha) < h && difDias(h, deIso(x.fecha)) <= 14) {
      var T = tipoDe(m, x.tipo); out.push({ fecha: deIso(x.fecha), hora: '', atraso: 1, texto: '⏳ Pendiente: ' + T.l.split(' /')[0].toLowerCase() + (x.titulo ? ' «' + x.titulo + '»' : '') + (x.item_nombre && m === 'academico' ? ' de ' + x.item_nombre : ''), r: { id: 'm-ath' + x.id, modulo: m, hist: x.id, accion: 'hecho' } }); } }); });
    return out;
  }

  /* ================= lo que entiende ================= */
  function R(html, voz, botones, extra) { return Object.assign({ html: html, voz: voz || String(html).replace(/<[^>]+>/g, ''), botones: botones || null, cambios: [] }, extra || {}); }
  function btnAgregar(m, pre) { return ['➕ Agregar ' + DEF[m].itemCon, 'mod-nuevo', null, m + (pre ? '|' + pre : '')]; }
  function btnAbrir(m) { return ['🗂️ Ver ' + DEF[m].corto.toLowerCase(), 'mod-abrir', null, m]; }
  var RE_PREGUNTA = /^(cuanto|cuando|que|cual|cuales|a que|donde|quien|como|ya pague|me toca|dime|sabes|en que|mis?)\b/;
  function tiene(v) { return v !== '' && v != null; }
  /* 1.2.1 · cambiar un dato que YA existe: primero pregunta «¿Actualizo…?» (Sí/No). Dato nuevo: se guarda directo. */
  function confirmar(que, viejo, nuevo, cambios, extraHtml, pre) {
    pre = pre || ['de', 'a'];
    if (/^el /.test(String(viejo)) && pre[0] === 'de') pre = ['del', pre[1]]; if (/^el /.test(String(nuevo)) && pre[1] === 'a') pre = [pre[0], 'al'];
    if (pre[0] === 'del') viejo = String(viejo).replace(/^el /, ''); if (pre[1] === 'al') nuevo = String(nuevo).replace(/^el /, '');
    return R('🤔 Ahora tengo ' + que + ': <b>' + esc(viejo) + '</b>.' + (extraHtml || '') + '<br>¿Actualizo ' + que + ' ' + pre[0] + ' <b>' + esc(viejo) + '</b> ' + pre[1] + ' <b>' + esc(nuevo) + '</b>?',
      '¿Actualizo ' + que + ' ' + pre[0] + ' ' + viejo + ' ' + pre[1] + ' ' + nuevo + '?', [['✅ Sí, actualiza', 'conf-si'], ['❌ No, déjalo', 'conf-no']],
      { gesto: 'piensa', confirmar: { cambios: cambios, si: '✏️ Listo: ' + que + ' ahora es <b>' + esc(nuevo) + '</b> ✓', no: '👍 Está bien, dejo ' + que + ': <b>' + esc(viejo) + '</b>.' } });
  }
  function yaLoTengo(v) { return R('✅ Ya lo tengo: <b>' + esc(v) + '</b>.', 'Ya lo tengo: ' + v + '.', null, { gesto: 'asiente' }); }
  /* dice un dato (no pregunta): «mi placa es…» empieza con «mi» pero no es pregunta */
  function afirma(texto, n) { return !/[¿?]/.test(texto) && !/^(cuanto|cuando|que|cual|cuales|a que|donde|quien|como|dime|sabes|en que|ya pague)\b/.test(n); }
  function elFecha(s) { var b = bonitaFecha(s); return /^(hoy|mañana|ayer)$/.test(b) ? b : 'el ' + b; }
  function crudo(w) { var T0 = String(TX || '').split(/\s+/), ws = String(w).split(' '); return ws.map(function (x) { var y = T0.filter(function (z) { return norm(z).replace(/[^a-z0-9]/g, '') === x; })[0]; return y ? y.replace(/[^\wÁÉÍÓÚÑáéíóúñü]/g, '') : x; }).join(' '); }
  function de(s) { return ('de ' + s).replace(/^de el /, 'del '); }

  function entender(texto, n, S, opc) {
    opc = opc || {}; asegurar(S); TX = texto; NT = ' ' + norm(texto).replace(/[.,:;]+(\s|$)/g, ' ') + ' ';
    var t = ' ' + n + ' ', pregunta = /[¿?]/.test(texto) || RE_PREGUNTA.test(n);
    return servicios(texto, n, t, S, pregunta) || vehiculo(texto, n, t, S, pregunta) || academico(texto, n, t, S, pregunta, opc) || trabajo(texto, n, t, S, pregunta, opc) || generales(n, t, S);
  }
  var NT = '', TX = '';
  function generales(n, t, S) {
    if (/^(mis servicios|mis pagos|que (pagos|servicios) tengo|que (tengo|debo) (que )?pagar|que me toca pagar|cuanto pago (en total|al mes)|cuanto gasto (en servicios|al mes))\b/.test(n)) return listaServicios(S);
    if (/^(mis materias|que materias tengo|mi horario( de clases)?)\b/.test(n)) return listaMaterias(S);
    if (/^(mi carro|mi auto|mi vehiculo|mi moto|mis vehiculos|datos de mi carro)$/.test(n)) return fichaVehiculo(S);
    if (/^(que (viene|se viene)|que vence|que tengo pendiente|mis avisos|que pagos vienen|lo que viene)\b/.test(n)) return loQueViene(S);
    return null;
  }

  /* ---------- 💡 servicios ---------- */
  function servicios(texto, n, t, S, pregunta) {
    var it = buscarServ(S, n), canon = servCanon(n);
    var hablaServ = it || (canon && / (pago|pagar|pague|pagado|pagaste|cuenta|contrato|medidor|planilla|factura|cuesta|cobran|vence) /.test(t));
    if (!hablaServ) return null;
    /* «ya pagué la luz (27 dólares)» */
    var dijoPago = /^(ya )?(pague|cancele|acabo de pagar|ya esta pagad[oa]|pagado)\b/.test(n) && !/[¿?]/.test(texto);
    if (dijoPago) {
      if (!it) return R('💡 Todavía no tengo ' + conArt(canon || 'ese servicio') + ' en tus servicios. ¿Lo agregamos? Así te aviso cada mes.', null, [btnAgregar('servicios', canon || '')], { legacyYa: 1 });
      var mesP = / mes pasado /.test(t) ? masMeses(hoy0(), -1) : hoy0(), v = L.dinero(NT.replace(/^.*?(pague|pagar)\b/, ''));
      var ya = hist(S, 'servicios', it.id).filter(function (h) { return h.mes === mesIso(mesP); })[0];
      var o = ya ? Object.assign({}, ya, { pagado: 'sí', fecha: iso(new Date()) }) : nuevoHist(S, 'servicios', it, 'pago', { mes: mesIso(mesP), pagado: 'sí' });
      if (v != null && v > 0) o.valor = v; else if (o.valor === '' || o.valor == null) o.valor = it.valor === '' ? '' : it.valor;
      var res = R('✅ Anoté el pago ' + de(conArt(it.servicio)) + ' de ' + MESES[mesP.getMonth()] + (tiene(o.valor) && o.valor != null ? ': <b>' + plata(o.valor) + '</b>' : '') + ' (Registro ' + o.n + ').' + (v == null ? '<br><small>¿Fue otro valor? Dime, por ejemplo, «fueron 27 dólares».</small>' : ''),
        'Listo, anoté el pago ' + de(conArt(it.servicio)) + '.', [btnAbrir('servicios')], { gesto: 'celebra', legacyYa: 1 });
      res.cambios.push(['hist', 'guardar', o]); if (v == null) res.pendiente = { tipo: 'mod-valor', mod: 'servicios', id: o.id };
      return res;
    }
    if (afirma(texto, n)) { var dd = datoServicio(it, canon); if (dd) return dd; }
    if (!it && pregunta) { try { var ahR = Date.now() - 3600000, cn = norm(canon), RR = (S.rec || []).filter(function (r) { return !r.hecho && !r.rutina && norm(r.texto).indexOf(cn) >= 0 && (r.rep || new Date(r.cuando).getTime() > ahR); }).sort(function (a, b) { return new Date(a.cuando) - new Date(b.cuando); });
      if (RR.length) { var r0 = RR[0], F0 = window.AsisFechas; return R('💡 Tienes anotado: <b>' + String(r0.texto).replace(/</g, '&lt;') + '</b> · ' + F0.bonito(new Date(r0.cuando), r0.rep) + '.' + (RR.length > 1 ? ' <small>(y ' + (RR.length - 1) + ' más)</small>' : '') + '<br><small>¿Lo guardo como servicio para avisarte cada mes?</small>', null, [btnAgregar('servicios', canon)]); } } catch (e) {} } /* 2.7 · también busca en los recordatorios */
    if (!it) return pregunta ? R('💡 Todavía no me has dicho nada ' + de(conArt(canon)) + '. Si me das el día de pago y el valor, te aviso cada mes.', null, [btnAgregar('servicios', canon)]) : null;
    var art = conArt(it.servicio), dp = +it.dia_pago, Ac = cap(art);
    if (/ (ya )?(pague|pagado|pagaste|pagamos) /.test(t) && pregunta) {
      var p = hist(S, 'servicios', it.id).filter(function (h) { return h.mes === mesIso(new Date()) && h.pagado !== 'no'; })[0];
      return p ? R('✅ Sí: pagaste ' + art + ' de este mes ' + elFecha(p.fecha) + (tiene(p.valor) ? ' (' + plata(p.valor) + ')' : '') + '.', null, null, { gesto: 'asiente' })
        : R('⏳ No tengo anotado el pago de ' + art + ' de este mes' + (dp ? ' (vence el ' + dp + ')' : '') + '. Cuando pagues dime «ya pagué ' + art.replace(/^(la|el) /, '') + '».', null, [['✅ Ya pagué', 'mod-pagado', null, it.id]]);
    }
    if (/ (cuanto|valor|monto|precio) /.test(t)) {
      var mesQ = / mes pasado /.test(t) ? mesIso(masMeses(hoy0(), -1)) : null, mm = /(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/.exec(n);
      if (mm) { var a = new Date().getFullYear(), mi = MESES.indexOf(mm[1]); mesQ = (mi > new Date().getMonth() ? a - 1 : a) + '-' + pad(mi + 1); }
      if (mesQ || / pague /.test(t)) { var hm = hist(S, 'servicios', it.id).filter(function (h) { return !mesQ || h.mes === mesQ; })[0];
        return hm ? R('💵 Pagaste ' + art + ' ' + plata(hm.valor) + ' (' + nomMes(hm.mes) + ', Registro ' + hm.n + ').', null, [['📜 Ver historia', 'mod-historia', null, 'servicios|' + it.id]], { gesto: 'asiente' }) : R('No tengo pagos ' + de(art) + ' de ' + (mesQ ? nomMes(mesQ) : 'antes') + '.'); }
      var ult = hist(S, 'servicios', it.id).filter(function (h) { return h.valor !== '' && h.valor != null; })[0];
      if (it.valor === '' || it.valor == null) return R('No sé cuánto pagas ' + de(art) + '. ¿Lo anotamos?', null, [['✏️ Completar', 'mod-editar', null, 'servicios|' + it.id]]);
      return R('💡 ' + cap(de(art)) + ' pagas más o menos <b>' + plata(it.valor) + '</b>' + (dp ? ', el ' + dp + ' de cada mes' : '') + '.' + (ult ? '<br><small>El último pago fue ' + plata(ult.valor) + ' (' + nomMes(ult.mes) + ').</small>' : ''), null, null, { gesto: 'asiente' });
    }
    if (/ (cuando|que dia|dia|fecha|vence) /.test(t)) {
      if (!dp) return R('No sé qué día pagas ' + art + '. ¿Lo anotamos?', null, [['✏️ Completar', 'mod-editar', null, 'servicios|' + it.id]]);
      var pd = diaPago(new Date().getFullYear(), new Date().getMonth(), dp); if (pd < hoy0() || pagado(S, it, mesIso(pd))) pd = diaPago(masMeses(pd, 1).getFullYear(), masMeses(pd, 1).getMonth(), dp);
      return R('📅 ' + Ac + ' se paga el <b>' + dp + '</b> de cada mes. El próximo pago es ' + bonitaFecha(pd) + ' (' + cuanto(pd) + ').', null, null, { gesto: 'asiente' });
    }
    if (/ (cuenta|contrato|medidor|codigo|numero) /.test(t)) return it.cuenta ? R('🔢 Tu número ' + de(art) + ' es <b>' + esc(it.cuenta) + '</b>.', 'Tu número ' + de(art) + ' es ' + String(it.cuenta).split('').join(' '), null, { gesto: 'asiente' }) : R('No tengo el número de cuenta ' + de(art) + '.', null, [['✏️ Completar', 'mod-editar', null, 'servicios|' + it.id]]);
    if (/ (empresa|proveedor|quien) /.test(t)) return R(it.proveedor ? Ac + ' es con <b>' + esc(it.proveedor) + '</b>.' : 'No tengo la empresa ' + de(art) + '.');
    if (pregunta) return R('💡 <b>' + esc(cap(it.servicio)) + '</b>' + (it.proveedor ? ' · ' + esc(it.proveedor) : '') + (dp ? ' · pagas el ' + dp : '') + (tiene(it.valor) ? ' · ' + plata(it.valor) : '') + (it.cuenta ? ' · cuenta ' + esc(it.cuenta) : ''), null, [btnAbrir('servicios')]);
    return null;
  }
  /* «la luz la pago el 20» · «el internet cuesta 30 dólares» · «pago 25 de agua» */
  function datoServicio(it, canon) {
    var dm = / (pago|pagar|se paga|vence|toca|cobran|llega|corta|cortan)\b.*? (el|los|cada) (\d{1,2})( de cada mes)? /.exec(NT) || / (el|los|cada) (\d{1,2}) (la |lo |el )?(pago|pagamos|se paga|vence) /.exec(NT);
    var dia = dm ? +(dm[3] && /^\d/.test(dm[3]) ? dm[3] : dm[2]) : null; if (!(dia >= 1 && dia <= 31)) dia = null;
    var vm = / (cuesta|cobran|me sale|sale|vale|es de|son|pago|pagamos) (de |unos |como )?\$?\s?(\d+(?:[.,]\d{1,2})?)(?! de cada)( dolares| usd)?\b/.exec(NT), val = null;
    if (vm && !(dia && +vm[3] === dia && !vm[5] && !/ (cuesta|cobran|sale|vale)/.test(vm[0]))) val = L.dinero(vm[3]);
    if (dia == null && val == null) return null;
    var nom = it ? it.servicio : canon; if (!nom) return null;
    var art = conArt(nom), etq = [];
    if (dia) etq.push('pagas el ' + dia); if (val != null) etq.push(plata(val));
    if (!it) { var f0 = nuevaFicha('servicios', { servicio: nom, aviso_dias: 2 }); if (dia) f0.dia_pago = dia; if (val != null) f0.valor = val;
      var r0 = R('💡 Anoté ' + esc(art) + ': ' + etq.join(', ') + ' ✓. Te aviso antes de cada pago.', 'Anoté ' + art + ': ' + etq.join(', ') + '.', [btnAbrir('servicios')], { gesto: 'celebra' }); r0.cambios.push(['ficha', 'guardar', f0]); return r0; }
    var nuevo = Object.assign({}, it), cambia = [], viejo = [], directo = false;
    if (dia && +it.dia_pago !== dia) { if (+it.dia_pago) { cambia.push('el ' + dia); viejo.push('el ' + it.dia_pago); } else directo = true; nuevo.dia_pago = dia; }
    if (val != null && +it.valor !== val) { if (tiene(it.valor)) { cambia.push(plata(val)); viejo.push(plata(it.valor)); } else directo = true; nuevo.valor = val; }
    if (!cambia.length && !directo) return yaLoTengo(art + ': ' + etq.join(', '));
    if (!cambia.length) { var r1 = R('💡 Anoté ' + esc(art) + ': ' + etq.join(', ') + ' ✓', null, null, { gesto: 'asiente' }); r1.cambios.push(['ficha', 'guardar', nuevo]); return r1; }
    if (cambia.length === 1 && dia && +it.dia_pago !== dia && !(val != null && +it.valor !== val && tiene(it.valor))) return confirmar('el día de pago ' + de(art), it.dia_pago, dia, [['ficha', 'guardar', nuevo]], '', ['del', 'al']);
    if (cambia.length === 1) return confirmar('el valor ' + de(art), viejo[0], cambia[0], [['ficha', 'guardar', nuevo]]);
    return confirmar(art, viejo.join(' y '), cambia.join(' y '), [['ficha', 'guardar', nuevo]]);
  }
  function nomMes(m) { var x = /^(\d{4})-(\d{2})$/.exec(m || ''); return x ? MESES[+x[2] - 1] + (+x[1] !== new Date().getFullYear() ? ' de ' + x[1] : '') : (m || ''); }
  function listaServicios(S) {
    var L0 = items(S, 'servicios'); if (!L0.length) return R('Todavía no tengo tus servicios. Dime cuáles pagas y te aviso antes de cada pago.', null, [btnAgregar('servicios'), ['🎙️ Pregúntame', 'ent-modulo', null, 'servicios']]);
    var tot = 0, mes = mesIso(new Date());
    var li = L0.map(function (it) { if (tiene(it.valor)) tot += +it.valor || 0; var pg = pagado(S, it, mes); return '<li>' + (pg ? '✅ ' : '⏳ ') + esc(cap(it.servicio)) + (it.dia_pago ? ' · el ' + it.dia_pago : '') + (tiene(it.valor) ? ' · ' + plata(it.valor) : '') + '</li>'; }).join('');
    return R('💡 Tus servicios (✅ pagado este mes):<ul class="lst">' + li + '</ul>' + (tot ? 'Total aproximado al mes: <b>' + plata(tot) + '</b>.' : ''), 'Tienes ' + L0.length + ' servicios' + (tot ? ', más o menos ' + Math.round(tot) + ' dólares al mes.' : '.'), [btnAbrir('servicios')], { gesto: 'asiente' });
  }

  /* ---------- 🚗 vehículo ---------- */
  var VTIPO = [['aceite', /\b(aceite|lubricante)\b/], ['llantas', /\b(llantas?|neumaticos?|cauchos?|gomas?)\b/], ['matricula', /\b(matricula|revision tecnica|revision vehicular|rtv|registro|registration|inspeccion|inspection|smog)\b/], ['soat', /\b(soat|seguro)\b/],
    ['mantenimiento', /\b(mantenimiento|afinamiento|afinacion|revision tecnica|servicio tecnico|abc)\b/], ['reparacion', /\b(reparacion|repare|arregle|arreglo|frenos|bateria|embrague|mecanico)\b/]];
  function vtipo(n) { for (var i = 0; i < VTIPO.length; i++) if (VTIPO[i][1].test(n)) return VTIPO[i][0]; return null; }
  function vehiculo(texto, n, t, S, pregunta) {
    var tp = vtipo(n), habla = tp || /\b(carro|auto|vehiculo|moto|camioneta|placa|kilometraje|kilometros|km)\b/.test(n);
    if (!habla) return null;
    var L0 = items(S, 'vehiculo'), it = buscarItem(S, 'vehiculo', n) || L0[0];
    /* 1.2.6 · «mi carro es un Chevrolet Aveo 2015» */
    var mm37 = /^(?:la )?marca de(?:l| mi)? (carro|auto|moto|vehiculo|camioneta) es (?:un |una )?([a-z].+)$/.exec(n); /* 3.7.1 · «la marca de mi carro es Chevrolet» */
    var mc = mm37 ? [mm37[0], 'mi ', mm37[1], '', mm37[2]] : afirma(texto, n) && /^(mi |el )?(carro|auto|moto|vehiculo|camioneta) es (un |una )?([a-z].+)$/.exec(n);
    if (mc && !/\b(placa|km|kilometros)\b/.test(n)) { var w = crudo(mc[4]).split(/\s+/), an = w.filter(function (x) { return /^(19|20)\d{2}$/.test(x); })[0]; w = w.filter(function (x) { return x !== an; });
      var marca = cap(w[0] || ''), modelo = w.slice(1).join(' '), nuevoV = Object.assign({}, it || nuevaFicha('vehiculo', { alias: /moto/.test(mc[2]) ? 'Mi moto' : 'Mi carro' }), { marca: marca, modelo: modelo }, an ? { anio: +an } : {});
      var txtV = (marca + ' ' + modelo + (an ? ' ' + an : '')).trim();
      if (it && it.marca && norm(it.marca + ' ' + (it.modelo || '')) !== norm(marca + ' ' + modelo)) return confirmar('tu carro', (it.marca + ' ' + (it.modelo || '')).trim(), txtV, [['ficha', 'guardar', nuevoV]]);
      if (it && it.marca && norm(it.marca) === norm(marca)) return yaLoTengo('tu carro es ' + txtV);
      var rm = R('🚗 Anoté: tu carro es <b>' + esc(txtV) + '</b> ✓', null, [btnAbrir('vehiculo')], { gesto: 'celebra' }); rm.cambios.push(['ficha', 'guardar', nuevoV]); return rm; }
    if (afirma(texto, n) && /\bplaca\b/.test(n) && !/^(ya )?(le )?(cambie|renove|saque|pague)\b/.test(n)) { var pl = L.placa(String(texto).replace(/placa/i, ' '));
      if (pl) { if (!it) { var fv = nuevaFicha('vehiculo', { alias: /\bmoto\b/.test(n) ? 'Mi moto' : 'Mi carro', placa: pl }); var rv = R('🚗 Anoté la placa <b>' + pl + '</b> ✓', 'Anoté la placa ' + pl.split('').join(' ') + '.', [btnAbrir('vehiculo')], { gesto: 'celebra' }); rv.cambios.push(['ficha', 'guardar', fv]); return rv; }
        if (it.placa === pl) return yaLoTengo('la placa ' + pl);
        if (!it.placa) { var rp = R('🚗 Anoté la placa <b>' + pl + '</b> ✓', null, null, { gesto: 'asiente' }); rp.cambios.push(['ficha', 'guardar', Object.assign({}, it, { placa: pl })]); return rp; }
        return confirmar('la placa', it.placa, pl, [['ficha', 'guardar', Object.assign({}, it, { placa: pl })]]); } }
    /* 2.7 · «el kilometraje es 45000» · «mi carro tiene 45 mil km» */
    var mk = !/[¿?]/.test(texto) && /^(el |mi |ya )?(kilometraje|carro|auto|moto|vehiculo|camioneta)\b.*?\b(es|esta en|tiene|marca|va en|llego a|de)\s+(\d{1,3}(?:[.,]?\d{3})*|\d+)\s*(mil)?\s*(km|kilometros)?$/.exec(n);
    if (mk && /kilometr|km|mil/.test(n) || mk && mk[2] === 'kilometraje') { var kmv = +String(mk[4]).replace(/[.,]/g, '') * (mk[5] ? 1000 : 1); if (kmv > 0 && kmv < 2000000) { var fk = it ? Object.assign({}, it, { km: kmv }) : nuevaFicha('vehiculo', { alias: /\bmoto\b/.test(n) ? 'Mi moto' : 'Mi carro', km: kmv });
      var rk = R('🚗 Anoté el kilometraje: <b>' + kmv.toLocaleString('es-EC') + ' km</b> ✓', 'Anoté el kilometraje: ' + kmv + ' kilómetros.', [btnAbrir('vehiculo')], { gesto: 'asiente' }); rk.cambios.push(['ficha', 'guardar', fk]); return rk; } }
    var hizo = /^(ya )?(le )?(cambie|cambiaron|cambio|hice|hicieron|puse|pusieron|pague|renove|saque|lleve|compre|reemplace|repare|arregle|me cambiaron)\b/.test(n) && !/[¿?]/.test(texto);
    if (!it) return (pregunta || hizo) ? R('🚗 Todavía no tengo los datos de tu vehículo. Con la placa y el kilometraje te aviso la matrícula y el cambio de aceite.', null, [btnAgregar('vehiculo'), ['🎙️ Pregúntame', 'ent-modulo', null, 'vehiculo']]) : null;
    var al = it.alias || 'tu carro';
    if (hizo && tp) {
      var km = /(\d[\d.\s]*)\s*(km|kilometros)/.exec(NT) || /a los (\d[\d.\s]*)/.exec(NT), v = /(\$\s*\d[\d.,]*|\d[\d.,]*\s*dolares|(costo|cobraron|pague|valor|por) \$?\s*\d[\d.,]*)/.exec(NT);
      var o = nuevoHist(S, 'vehiculo', it, tp, { fecha: L.fecha(n, 'pasado') || iso(new Date()) });
      if (km) o.km = L.numero(km[1]); if (v) o.valor = L.dinero(v[1].replace(/^(costo|cobraron|pague|valor|por) /, ''));
      var res = R('🔧 Anotado en la historia de ' + esc(al) + ': <b>' + tipoDe('vehiculo', tp).l.toLowerCase() + '</b> ' + elFecha(o.fecha) + (o.km ? ', a los ' + miles(o.km) + ' km' : '') + (o.valor ? ', ' + plata(o.valor) : '') + ' (Registro ' + o.n + ').', 'Anotado en la historia de ' + al + '.',
        [['✏️ Completar', 'mod-editar-hist', null, 'vehiculo|' + o.id]], { gesto: 'celebra' });
      res.cambios.push(['hist', 'guardar', o]);
      if (o.km && (!it.km || +o.km > +it.km)) res.cambios.push(['ficha', 'guardar', Object.assign({}, it, { km: o.km })]);
      if (tp === 'matricula' && it.vence_matricula && deIso(it.vence_matricula) <= masDias(hoy0(), 90)) { var nv = iso(masMeses(deIso(it.vence_matricula), 12)); res.cambios.push(['ficha', 'guardar', Object.assign({}, it, { vence_matricula: nv }, o.km ? { km: Math.max(+it.km || 0, o.km) } : {})]); res.html += '<br><small>La próxima matrícula: ' + bonitaFecha(nv) + '.</small>'; }
      if (tp === 'soat' && it.vence_soat && deIso(it.vence_soat) <= masDias(hoy0(), 90)) { var ns = iso(masMeses(deIso(it.vence_soat), 12)); res.cambios.push(['ficha', 'guardar', Object.assign({}, it, { vence_soat: ns })]); res.html += '<br><small>El próximo SOAT/seguro: ' + bonitaFecha(ns) + '.</small>'; }
      if (!o.km && tp === 'aceite') { res.html += '<br><small>¿A cuántos km? Dime, por ejemplo, «a los 45000».</small>'; res.pendiente = { tipo: 'mod-km', mod: 'vehiculo', id: o.id }; }
      return res;
    }
    var kmDicho = /\b(tiene|tengo|marca|va en|esta en|llevo)\b.*?(\d[\d.\s]*)\s*(km|kilometros)/.exec(n);
    if (kmDicho && !/[¿?]/.test(texto)) { var k2 = L.numero(kmDicho[2]); if (k2 && tiene(it.km) && +it.km === k2) return yaLoTengo(miles(k2) + ' km');
      if (k2 && tiene(it.km) && k2 < +it.km) return confirmar('el kilometraje', miles(it.km) + ' km', miles(k2) + ' km', [['ficha', 'guardar', Object.assign({}, it, { km: k2 })]], ' <small>(lo nuevo es menor)</small>');
      if (k2) { var r2 = R('📟 Listo: ' + esc(al) + ' tiene <b>' + miles(k2) + ' km</b>.', null, null, { gesto: 'asiente' }); r2.cambios.push(['ficha', 'guardar', Object.assign({}, it, { km: k2 })]);
      var ac0 = proximoAceite(S, Object.assign({}, it, { km: k2 })); if (ac0 && ac0.faltaKm != null) r2.html += ac0.faltaKm <= 0 ? '<br>🛢️ ¡Ya te toca el cambio de aceite!' : '<br><small>Faltan ' + miles(ac0.faltaKm) + ' km para el cambio de aceite.</small>'; return r2; } }
    if (!pregunta) return null;
    if (/\b(marca|modelo|que carro)\b/.test(n)) return it.marca ? R('🚗 Tu carro es <b>' + esc((it.marca + ' ' + (it.modelo || '') + (it.anio ? ' ' + it.anio : '')).trim()) + '</b>.', null, null, { gesto: 'asiente' }) : R('No tengo la marca de tu carro. Dime, por ejemplo: «mi carro es un Chevrolet Aveo 2015».');
    if (/\bplaca\b/.test(n)) return it.placa ? R('🚗 La placa de ' + esc(al) + ' es <b>' + esc(it.placa) + '</b>.', 'La placa es ' + it.placa.split('').join(' '), null, { gesto: 'asiente' }) : R('No tengo la placa de ' + esc(al) + '.', null, [['✏️ Completar', 'mod-editar', null, 'vehiculo|' + it.id]]);
    if (/\b(cuantos? (km|kilometros)|kilometraje)\b/.test(n)) return tiene(it.km) && it.km != null ? R('📟 ' + esc(al) + ' tiene <b>' + miles(it.km) + ' km</b> (lo último que me dijiste).') : R('No sé el kilometraje. Dime, por ejemplo, «el carro tiene 45000 km».');
    if (/\b(gastado|gaste|gasto|gastos|cuanto llevo)\b/.test(n)) {
      var a = new Date().getFullYear(), H = hist(S, 'vehiculo', it.id).filter(function (h) { return (!tp || h.tipo === tp) && String(h.fecha).slice(0, 4) === String(a) && h.valor !== '' && h.valor != null; }), s = 0; H.forEach(function (h) { s += +h.valor; });
      return R('💵 En ' + a + ' llevas <b>' + plata(s) + '</b> en ' + (tp ? tipoDe('vehiculo', tp).l.toLowerCase() : esc(al)) + ' (' + H.length + (H.length === 1 ? ' registro' : ' registros') + ').', null, [['📜 Ver historia', 'mod-historia', null, 'vehiculo|' + it.id]], { gesto: 'asiente' });
    }
    if (tp === 'matricula' || tp === 'soat') {
      var campo = tp === 'matricula' ? 'vence_matricula' : 'vence_soat', nom = tp === 'matricula' ? 'la matrícula' : 'el seguro';
      if (/\b(cuando (la |lo )?(pague|saque|renove)|ultima vez)\b/.test(n)) { var u0 = hist(S, 'vehiculo', it.id).filter(function (h) { return h.tipo === tp; })[0]; return u0 ? R('📄 ' + cap(nom) + ' la pagaste ' + elFecha(u0.fecha) + ' (' + cuanto(deIso(u0.fecha)) + ').') : R('No tengo anotado cuándo pagaste ' + nom + '.'); }
      if (it[campo]) return R('📅 ' + cap(nom) + ' de ' + esc(al) + ' vence <b>' + elFecha(it[campo]) + '</b> (' + cuanto(deIso(it[campo])) + ').', null, null, { gesto: 'asiente' });
      var sg = tp === 'matricula' && sugerirMatricula(it.placa);
      return R('No tengo la fecha ' + de(nom) + '.' + (sg ? ' Por tu placa terminada en ' + sg.digito + ', suele tocar en <b>' + sg.mes + '</b> (calendario general; revisa el de tu ciudad).' : ''), null, sg ? [['📅 Poner ' + sg.mes, 'mod-matricula', null, it.id + '|' + sg.fecha], ['✏️ Otra fecha', 'mod-editar', null, 'vehiculo|' + it.id]] : [['✏️ Completar', 'mod-editar', null, 'vehiculo|' + it.id]]);
    }
    if (tp) {
      var u = hist(S, 'vehiculo', it.id).filter(function (h) { return h.tipo === tp; })[0], T = tipoDe('vehiculo', tp);
      if (!u) return R('No tengo anotado ningún ' + T.l.toLowerCase() + ' de ' + esc(al) + '. Cuando lo hagas dime, por ejemplo, «cambié el aceite a los 45000 km».');
      var html = T.i + ' El último ' + T.l.toLowerCase() + ' fue <b>' + elFecha(u.fecha) + '</b>' + (Math.abs(difDias(deIso(u.fecha), hoy0())) > 1 ? ' (' + cuanto(deIso(u.fecha)) + ')' : '') + (u.km ? ', a los ' + miles(u.km) + ' km' : '') + (u.valor ? ', ' + plata(u.valor) : '') + (u.taller ? ', en ' + esc(u.taller) : '') + '.';
      if (tp === 'aceite') { var ac = proximoAceite(S, it); if (ac) html += '<br>Próximo: ' + bonitaFecha(ac.fecha) + (ac.faltaKm != null ? ' o en ' + miles(Math.max(ac.faltaKm, 0)) + ' km, lo que llegue primero' : '') + '.'; }
      return R(html, null, [['📜 Ver historia', 'mod-historia', null, 'vehiculo|' + it.id]], { gesto: 'asiente' });
    }
    return fichaVehiculo(S, it);
  }
  function fichaVehiculo(S, it) {
    it = it || items(S, 'vehiculo')[0]; if (!it) return R('🚗 Todavía no tengo los datos de tu vehículo.', null, [btnAgregar('vehiculo')]);
    var ac = proximoAceite(S, it);
    return R('🚗 <b>' + esc(it.alias) + '</b>' + (it.placa ? ' · ' + esc(it.placa) : '') + (it.marca ? ' · ' + esc(it.marca + ' ' + (it.modelo || '')) : '') + '<ul class="lst">' + (tiene(it.km) && it.km != null ? '<li>📟 ' + miles(it.km) + ' km</li>' : '') +
      (it.vence_matricula ? '<li>📄 Matrícula: ' + bonitaFecha(it.vence_matricula) + '</li>' : '') + (it.vence_soat ? '<li>🛡️ Seguro: ' + bonitaFecha(it.vence_soat) + '</li>' : '') + (ac ? '<li>🛢️ Próximo aceite: ' + bonitaFecha(ac.fecha) + '</li>' : '') + '</ul>', 'Estos son los datos de ' + it.alias + '.', [btnAbrir('vehiculo')]);
  }

  /* ---------- 🎓 académico ---------- */
  var ATIPO = [['examen', /\b(examen|examenes|parcial|final)\b/], ['prueba', /\b(prueba|pruebas|leccion|lecciones|quiz|test)\b/], ['tarea', /\b(deber|deberes|tarea|tareas|trabajo de|taller)\b/], ['proyecto', /\b(proyecto|proyectos)\b/], ['exposicion', /\b(exposicion|exponer|disertacion)\b/]];
  function atipo(n) { for (var i = 0; i < ATIPO.length; i++) if (ATIPO[i][1].test(n)) return ATIPO[i][0]; return null; }
  function academico(texto, n, t, S, pregunta, opc) {
    var L0 = items(S, 'academico'), tp = atipo(n), it = buscarItem(S, 'academico', n), nota = /\b(saque|me saque|saque un|nota|calificacion|me pusieron|obtuve)\b/.test(n);
    var clases = /\b(clases?|materias?|horario)\b/.test(n);
    if (!L0.length && !opc.entrevista) { if ((tp || clases) && pregunta && !(S.rec || []).some(function (r) { return !r.hecho && /\b(prueba|examen|deber|tarea|clase|ensayo|exposicion|leccion|trabajo final)/.test(norm(r.texto)); })) return R('🎓 Todavía no tengo tus materias. Dímelas y te aviso tus clases, pruebas y deberes.', null, [btnAgregar('academico'), ['🎙️ Pregúntame', 'ent-modulo', null, 'academico']]); return null; }
    /* «saqué 9 en física» */
    if (nota && !pregunta) {
      var cal = /\b(saque|saque un|me saque|me pusieron|obtuve|nota de|calificacion de)\s+(\d{1,3}(?:[.,]\d{1,2})?)/.exec(NT) || /(\d{1,3}(?:[.,]\d{1,2})?)\s+(en|de)\s/.exec(NT);
      var valor = cal ? +String(cal[2] && /^\d/.test(cal[2]) ? cal[2] : cal[1]).replace(',', '.') : null;
      if (valor != null && it) { var o = nuevoHist(S, 'academico', it, 'nota', { calificacion: valor, titulo: tp ? tipoDe('academico', tp).l.split(' /')[0] : '' }); delete o.estado;
        var r0 = R('💯 Anoté tu nota de ' + esc(it.materia) + ': <b>' + valor + '</b> (Registro ' + o.n + ').' + (valor >= 9 ? ' ¡Excelente! 🎉' : ''), null, [['📜 Ver notas', 'mod-historia', null, 'academico|' + it.id]], { gesto: 'celebra' }); r0.cambios.push(['hist', 'guardar', o]); return r0; }
    }
    /* «ya entregué el deber de física» */
    if (/^(ya )?(entregue|hice|termine|presente|di|rendi|ya hice)\b/.test(n) && tp && !pregunta) {
      var pend = hist(S, 'academico').filter(function (h) { return h.estado === 'pendiente' && (h.tipo === tp || (tp === 'prueba' && h.tipo === 'examen')) && (!it || h.item === it.id); }).sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); })[0];
      if (!pend) return null; /* 3.4 · si no está en estudios, lo busca en tus recordatorios */
      if (pend) { var r1 = R('👏 ¡Bien! Marqué como hecho: ' + tipoDe('academico', pend.tipo).l.split(' /')[0].toLowerCase() + ' de ' + esc(pend.item_nombre) + '.', null, null, { gesto: 'celebra' }); r1.cambios.push(['hist', 'guardar', Object.assign({}, pend, { estado: 'hecho' })]); return r1; }
    }
    /* «tengo prueba de matemáticas el viernes» · «deber de física para el jueves» */
    var registra = tp && !pregunta && (/^(tengo|hay|me (mandaron|dejaron|pusieron|toca)|nos (mandaron|dejaron|tomaran|toman)|mandaron|dejaron|(tengo que|debo|hay que) (entregar|presentar|hacer|estudiar)|anota (que tengo|una|un|el|la)?|para el|el)\b/.test(n) || opc.entrevista);
    if (registra) {
      var o2 = F.leer(n), fecha = F.tieneFecha(o2) ? iso(F.proxima(o2, '07:00')) : '';
      if (!it) { var mm = /\b(de|del)\s+([a-z]+(?:\s+[a-z]+)?)/.exec(n.replace(/\b(el|la|para|este|esta|proximo|lunes|martes|miercoles|jueves|viernes|sabado|domingo|manana|hoy|pasado)\b.*$/, ''));
        if (!mm) return R('📝 ¿De qué materia es? Dime, por ejemplo, «prueba de matemáticas el viernes».', null, [btnAgregar('academico')]);
        it = nuevaFicha('academico', { materia: cap(crudo(mm[2])) }); var nuevaMat = it; }
      var o3 = nuevoHist(S, 'academico', it, tp, { fecha: fecha || iso(new Date()), hora: o2.hora && !/^0[0-6]/.test(o2.hora) ? o2.hora : '' });
      var T = tipoDe('academico', tp), r2 = R('📝 Anotado: <b>' + T.l.split(' /')[0].toLowerCase() + ' de ' + esc(it.materia) + '</b>' + (fecha ? ' para ' + elFecha(fecha) + (o3.hora ? ' a las ' + o3.hora : '') : '') + '. Te aviso un día antes.' + (nuevaMat ? '<br><small>Agregué ' + esc(it.materia) + ' a tus materias.</small>' : ''), null, fecha ? null : [['📅 Poner fecha', 'mod-editar-hist', null, 'academico|' + o3.id]], { gesto: 'celebra' });
      if (nuevaMat) r2.cambios.push(['ficha', 'guardar', nuevaMat]); r2.cambios.push(['hist', 'guardar', o3]); return r2;
    }
    if (/\b(profe|profesor|profesora|licenciado|licenciada|docente|ingeniero|ingeniera)\b/.test(n) && it) return it.profesor ? R('👩‍🏫 ' + esc(it.materia) + ' te da <b>' + esc(it.profesor) + '</b>.') : R('No tengo el profesor de ' + esc(it.materia) + '.', null, [['✏️ Completar', 'mod-editar', null, 'academico|' + it.id]]);
    if (nota && it) { var ns = hist(S, 'academico', it.id).filter(function (h) { return h.calificacion !== '' && h.calificacion != null; });
      if (!ns.length) return R('No tengo notas de ' + esc(it.materia) + '. Dime, por ejemplo, «saqué 9 en ' + esc(it.materia.toLowerCase()) + '».');
      var pr = 0; ns.forEach(function (h) { pr += +h.calificacion; }); pr = pr / ns.length;
      return R('💯 Notas de ' + esc(it.materia) + ': ' + ns.slice(0, 6).map(function (h) { return '<b>' + h.calificacion + '</b>'; }).join(', ') + '. Promedio: <b>' + (Math.round(pr * 100) / 100) + '</b>.', null, [['📜 Ver historia', 'mod-historia', null, 'academico|' + it.id]], { gesto: 'asiente' }); }
    if (tp) {
      var P = hist(S, 'academico').filter(function (h) { return (h.tipo === tp || (tp === 'prueba' && h.tipo === 'examen') || (tp === 'examen' && h.tipo === 'prueba')) && h.estado !== 'hecho' && (!it || h.item === it.id) && (!h.fecha || h.fecha >= iso(hoy0())); }).sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); });
      if (!P.length && (S.rec || []).some(function (r) { return !r.hecho && /\b(prueba|examen|deber|tarea|ensayo|exposicion|leccion|proyecto)/.test(norm(r.texto)); })) return null; /* 3.4 · están en tus recordatorios */
      if (!P.length) return R('🎉 No tengo ' + (tp === 'tarea' ? 'deberes' : tp === 'examen' || tp === 'prueba' ? 'pruebas' : tipoDe('academico', tp).l.toLowerCase()) + ' pendientes' + (it ? ' de ' + esc(it.materia) : '') + '.', null, null, { gesto: 'celebra' });
      return R('📝 Tienes:<ul class="lst">' + P.slice(0, 8).map(function (h) { return '<li><b>' + esc(tipoDe('academico', h.tipo).l.split(' /')[0]) + ' de ' + esc(h.item_nombre) + '</b>' + (h.fecha ? ' · ' + bonitaFecha(h.fecha) : '') + (h.titulo ? ' · ' + esc(h.titulo) : '') + '</li>'; }).join('') + '</ul>',
        'Tienes ' + P.length + ' pendientes. El primero: ' + tipoDe('academico', P[0].tipo).l.split(' /')[0] + ' de ' + P[0].item_nombre + ' ' + bonitaFecha(P[0].fecha) + '.', [btnAbrir('academico')], { gesto: 'asiente' });
    }
    if (pregunta && /\b(materias|horario|que estudio|mis estudios)\b/.test(n) && !/\b(hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(n)) return listaMaterias(S); /* 3.4 */
    if (clases || (it && /\b(a que hora|cuando tengo|que dia)\b/.test(n))) {
      var d = /\bmanana\b/.test(n) ? masDias(hoy0(), 1) : hoy0(), o4 = F.leer(n); if (o4.dsem !== undefined) { d = hoy0(); while (d.getDay() !== o4.dsem) d = masDias(d, 1); }
      if (it && !/\b(hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(n)) return R('🎓 ' + esc(it.materia) + ': ' + (it.dias ? it.dias.replace(/,/g, ', ') : 'sin días anotados') + (it.hora_inicio ? ' a las ' + it.hora_inicio : '') + (it.aula ? ' · ' + esc(it.aula) : '') + '.');
      var C = delDia(S, d).filter(function (x) { return x.r.clase; }).sort(function (a, b) { return a.hora.localeCompare(b.hora); }), nom = difDias(d, hoy0()) === 0 ? 'Hoy' : difDias(d, hoy0()) === 1 ? 'Mañana' : 'El ' + NDIA[d.getDay()];
      return C.length ? R('🎓 ' + nom + ' tienes:<ul class="lst">' + C.map(function (x) { return '<li><b>' + x.hora + '</b> ' + esc(x.r.texto.replace(/^\S+ Clase de /, '')) + '</li>'; }).join('') + '</ul>', nom + ' tienes ' + C.map(function (x) { return x.r.texto.replace(/^\S+ Clase de /, '') + ' a las ' + x.hora; }).join(', ') + '.', null, { gesto: 'asiente' })
        : R('🎓 ' + nom + ' no tienes clases anotadas.');
    }
    return null;
  }
  function listaMaterias(S) {
    var L0 = items(S, 'academico'); if (!L0.length) return R('🎓 Todavía no tengo tus materias.', null, [btnAgregar('academico'), ['🎙️ Pregúntame', 'ent-modulo', null, 'academico']]);
    return R('🎓 Tus materias:<ul class="lst">' + L0.map(function (it) { return '<li><b>' + esc(it.materia) + '</b>' + (it.dias ? ' · ' + esc(it.dias.replace(/,/g, ', ')) : '') + (it.hora_inicio ? ' · ' + it.hora_inicio : '') + (it.profesor ? ' · ' + esc(it.profesor) : '') + '</li>'; }).join('') + '</ul>', 'Tienes ' + L0.length + ' materias.', [btnAbrir('academico')], { gesto: 'asiente' });
  }

  /* ---------- 💼 trabajo ---------- */
  function trabajo(texto, n, t, S, pregunta, opc) {
    var L0 = items(S, 'trabajo'), it = L0[0];
    var habla = /\b(trabajo|oficina|jefe|jefa|reunion|reuniones|junta|sueldo|quincena|me pagan|cobro|cobrar|entrega|pendientes del trabajo|contacto)\b/.test(n);
    if (!habla) { if (!it || !/\b(telefono|numero|celular) de\b/.test(n)) return null; }
    if (afirma(texto, n) && !opc.entrevista) { var dt = datoTrabajo(n, it); if (dt) return dt; }
    if (!it) { if (opc.entrevista) return null; return pregunta && /\b(trabajo|me pagan|sueldo|cobro|quincena)\b/.test(n) ? R('💼 Todavía no tengo los datos de tu trabajo.', null, [btnAgregar('trabajo'), ['🎙️ Pregúntame', 'ent-modulo', null, 'trabajo']]) : null; }
    /* «tengo reunión con el jefe el lunes a las 10» */
    var rt = /\b(reunion|junta)\b/.test(n) ? 'reunion' : /\b(entregar|entrega)\b/.test(n) ? 'entrega' : /\b(pendiente)\b/.test(n) ? 'pendiente' : null;
    if (rt && !pregunta && /^(tengo|hay|me (toca|pusieron)|nos (citaron|llamaron)|(tengo que|debo|hay que) (entregar|ir)|anota|pendiente|reunion|junta|entrega)\b/.test(n)) {
      var o = F.leer(n), con = /\bcon\s+(el |la |los |las )?([a-z ]+?)(?=\s+(el|la|para|a las|a la|en|hoy|manana|pasado|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b|$)/.exec(n);
      var que0 = rt === 'entrega' ? (/\b(entregar|entrega( de)?)\s+(el |la |los |las |un |una )?([a-z ]+?)(?=\s+(al|a la|el|para|hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b|$)/.exec(n) || [])[4] : con ? 'con ' + (con[1] || '') + crudo(con[2]) : '';
      var que = que0 && !/^con /.test(que0) ? crudo(que0) : que0;
      var fecha = F.tieneFecha(o) ? iso(F.proxima(o, '08:00')) : iso(new Date());
      var h = nuevoHist(S, 'trabajo', it, rt, { titulo: /^con /.test(que || '') ? que : cap(que || ''), fecha: fecha, hora: o.hora || '' });
      var T = tipoDe('trabajo', rt), r0 = R(T.i + ' Anotado en tu trabajo: <b>' + T.l.split(' /')[0].toLowerCase() + (h.titulo ? ' ' + esc(h.titulo.toLowerCase()) : '') + '</b> ' + elFecha(fecha) + (h.hora ? ' a las ' + h.hora : '') + '. Te aviso a la hora.', null, [['✏️ Completar', 'mod-editar-hist', null, 'trabajo|' + h.id]], { gesto: 'celebra' });
      r0.cambios.push(['hist', 'guardar', h]); return r0;
    }
    /* «me pagaron el sueldo (450)» */
    if (/^(ya )?me (pagaron|depositaron|cayo)\b/.test(n) && !pregunta) { var v = L.dinero(NT.replace(/^.*?(pagaron|depositaron|cayo)/, '')); var h2 = nuevoHist(S, 'trabajo', it, 'pago', { titulo: 'Sueldo', valor: v != null && v > 0 ? v : (tiene(it.sueldo) ? it.sueldo : '') });
      var r3 = R('💵 ¡Qué bien! Anoté el pago' + (tiene(h2.valor) ? ' de <b>' + plata(h2.valor) + '</b>' : '') + ' (Registro ' + h2.n + ').', null, null, { gesto: 'celebra' }); r3.cambios.push(['hist', 'guardar', h2]); return r3; }
    /* «el teléfono de Juan es 0991234567» */
    var tel = /^(el )?(telefono|numero|celular) de (.+?) es (.+)$/.exec(n);
    if (tel && L.telefono(tel[4])) { var h3 = nuevoHist(S, 'trabajo', it, 'contacto', { titulo: cap(crudo(tel[3])), telefono: L.telefono(tel[4]), fecha: iso(new Date()) }); var r4 = R('📇 Guardé el teléfono de <b>' + esc(cap(crudo(tel[3]))) + '</b> en tus contactos del trabajo.', null, null, { gesto: 'asiente' }); r4.cambios.push(['hist', 'guardar', h3]); return r4; }
    if (/\b(me pagan|cobro|cobrar|sueldo|quincena|dia de pago)\b/.test(n)) {
      var ds = [+it.dia_pago, +it.dia_pago2].filter(function (x) { return x >= 1 && x <= 31; }); if (!ds.length) return R('No sé qué día te pagan.', null, [['✏️ Completar', 'mod-editar', null, 'trabajo|' + it.id]]);
      var prox = null; for (var i = 0; i < 62 && !prox; i++) { var d = masDias(hoy0(), i); if (ds.some(function (x) { return iso(diaPago(d.getFullYear(), d.getMonth(), x)) === iso(d); })) prox = d; }
      return R('💵 Te pagan el <b>' + ds.join(' y el ') + '</b> de cada mes' + (prox ? '. El próximo: ' + bonitaFecha(prox) + ' (' + cuanto(prox) + ')' : '') + '.' + (tiene(it.sueldo) ? '<br><small>Sueldo anotado: ' + plata(it.sueldo) + '</small>' : ''), null, null, { gesto: 'asiente' });
    }
    var cm = /\b(telefono|numero|celular) de(l| la)? (.+)$/.exec(n);
    if (cm) { var q = norm(cm[3]).replace(/^(el|la|mi) /, ''), c = hist(S, 'trabajo').filter(function (h) { return h.tipo === 'contacto' && norm(h.titulo).indexOf(q) >= 0; })[0];
      if (c) return R('📇 ' + esc(c.titulo) + ': <b>' + esc(c.telefono) + '</b>', null, [['📞 Llamar', 'tel', 'tel:' + c.telefono]], { gesto: 'asiente' });
      if (/^(jefe|jefa)$/.test(q) && it.jefe) return R('El jefe es ' + esc(it.jefe) + (it.telefono ? ' · trabajo: ' + esc(it.telefono) : '') + '.'); if (/trabajo|oficina/.test(q) && it.telefono) return R('📞 Teléfono del trabajo: <b>' + esc(it.telefono) + '</b>', null, [['📞 Llamar', 'tel', 'tel:' + it.telefono]]);
      return R('No tengo el teléfono de ' + esc(cm[3]) + '. Dime «el teléfono de ' + esc(cm[3]) + ' es 09…».'); }
    if (/\b(reunion|reuniones|junta|pendientes?|entregas?)\b/.test(n)) {
      var P = hist(S, 'trabajo').filter(function (h) { return PEND.trabajo.indexOf(h.tipo) >= 0 && h.estado !== 'hecho' && (!h.fecha || h.fecha >= iso(hoy0()) || h.tipo !== 'reunion') && (!/reunion|junta/.test(n) || h.tipo === 'reunion'); }).sort(function (a, b) { return String(a.fecha + a.hora).localeCompare(String(b.fecha + b.hora)); });
      if (!P.length) return R('🎉 No tienes pendientes del trabajo anotados.', null, null, { gesto: 'celebra' });
      return R('💼 En tu trabajo tienes:<ul class="lst">' + P.slice(0, 8).map(function (h) { return '<li>' + tipoDe('trabajo', h.tipo).i + ' ' + esc(h.titulo || tipoDe('trabajo', h.tipo).l) + (h.fecha ? ' · ' + bonitaFecha(h.fecha) : '') + (h.hora ? ' ' + h.hora : '') + '</li>'; }).join('') + '</ul>', 'Tienes ' + P.length + ' pendientes del trabajo.', [btnAbrir('trabajo')], { gesto: 'asiente' });
    }
    if (/\b(jefe|jefa)\b/.test(n)) return it.jefe ? R('Tu jefe es <b>' + esc(it.jefe) + '</b>.') : null;
    return null;
  }
  /* «ahora trabajo en X» · «me pagan el 30» / «los 15 y 30» */
  function datoTrabajo(n, it) {
    var me = /^(ahora )?(trabajo|laboro|estoy trabajando) (en|para) (la |el |una |un )?(.{2,40})$/.exec(n);
    if (me && !/\b(casa|lunes|martes|miercoles|jueves|viernes|manana|hoy)\b/.test(me[5])) {
      var emp = cap(crudo(me[5]).replace(/[.]+$/, ''));
      if (!it) { var f = nuevaFicha('trabajo', { empresa: emp }); var r = R('💼 Anoté tu trabajo: <b>' + esc(emp) + '</b> ✓', null, [btnAbrir('trabajo')], { gesto: 'celebra' }); r.cambios.push(['ficha', 'guardar', f]); return r; }
      if (norm(it.empresa) === norm(emp)) return yaLoTengo('trabajas en ' + it.empresa);
      if (!it.empresa || it.empresa === 'Mi trabajo') { var r2 = R('💼 Anoté tu trabajo: <b>' + esc(emp) + '</b> ✓', null, null, { gesto: 'asiente' }); r2.cambios.push(['ficha', 'guardar', Object.assign({}, it, { empresa: emp })]); return r2; }
      return confirmar('tu trabajo', it.empresa, emp, [['ficha', 'guardar', Object.assign({}, it, { empresa: emp })]]);
    }
    var mp = /^(a mi )?me pagan (el |los |cada )?(\d{1,2})( y (el )?(\d{1,2}))?\b/.exec(n) || (/^me pagan a fin de mes/.test(n) ? [0, 0, 0, '30'] : null);
    if (mp) { var d1 = +mp[3], d2 = mp[6] ? +mp[6] : '';
      if (!(d1 >= 1 && d1 <= 31) || (d2 && !(d2 >= 1 && d2 <= 31))) return null;
      var txt = 'el ' + d1 + (d2 ? ' y el ' + d2 : '');
      if (!it) { var f3 = nuevaFicha('trabajo', { empresa: 'Mi trabajo', dia_pago: d1 }); if (d2) f3.dia_pago2 = d2; var r3 = R('💵 Anoté: te pagan ' + txt + ' ✓', null, null, { gesto: 'asiente' }); r3.cambios.push(['ficha', 'guardar', f3]); return r3; }
      var nv = Object.assign({}, it, { dia_pago: d1, dia_pago2: d2 }), viejo = +it.dia_pago ? 'el ' + it.dia_pago + (+it.dia_pago2 ? ' y el ' + it.dia_pago2 : '') : '';
      if (viejo === txt) return yaLoTengo('te pagan ' + txt);
      if (!viejo) { var r4 = R('💵 Anoté: te pagan ' + txt + ' ✓', null, null, { gesto: 'asiente' }); r4.cambios.push(['ficha', 'guardar', nv]); return r4; }
      return confirmar('tu día de pago', viejo, txt, [['ficha', 'guardar', nv]]);
    }
    return null;
  }
  function loQueViene(S) {
    var P = proximos(S, 14); if (!P.length) return R('🎉 En las próximas dos semanas no tengo pagos, vencimientos ni pendientes anotados.', null, [['🗂️ Mis cosas', 'mod-abrir', null, '']]);
    return R('📌 Lo que viene:<ul class="lst">' + P.slice(0, 10).map(function (x) { return '<li>' + (x.atraso ? '' : '<b>' + esc(cap(bonitaFecha(x.fecha))) + '</b> · ') + esc(x.texto) + '</li>'; }).join('') + '</ul>', 'Tienes ' + P.length + ' cosas que vienen. ' + P.slice(0, 3).map(function (x) { return x.texto.replace(/^\S+ /, '') + (x.atraso ? '' : ', ' + bonitaFecha(x.fecha)); }).join('. '), [['🗂️ Mis cosas', 'mod-abrir', null, '']], { gesto: 'asiente' });
  }

  g.AsisMods = { DEF: DEF, ORDEN: ORDEN, PEND: PEND, L: L, norm: norm, nid: nid, asegurar: asegurar, items: items, hist: hist, cuantos: cuantos, titulo: titulo, nombreItem: nombreItem, tipoDe: tipoDe, campoVisible: campoVisible,
    nuevaFicha: nuevaFicha, nuevoHist: nuevoHist, delDia: delDia, proximos: proximos, atrasados: atrasados, entender: entender, servCanon: servCanon, conArt: conArt, sugerirMatricula: sugerirMatricula,
    bonitaFecha: bonitaFecha, cuanto: cuanto, plata: plata, miles: miles, deIso: deIso, mesIso: mesIso, nomMes: nomMes, pagado: pagado, proximoAceite: proximoAceite, cap: cap, DIAS7: DIAS7, buscarItem: buscarItem, loQueViene: loQueViene };
})(window);
