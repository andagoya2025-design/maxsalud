/* IASYN · Asistente Personal · NUBE 1.3.0 (06/12/2026) · + gastos, listas y personas (esperan en el teléfono hasta el script 1.3.0)
   1.2.0 (04/12/2026) · 1.1.0 + módulos (ficha, hist), «enséñate» y aviso de script viejo
   Une la app con el script «ASISTENTE PERSONAL» que está en el Google Drive DEL CLIENTE.
   · Funciona sin internet: cada cambio va a una «cola» en el teléfono y se manda cuando vuelve la conexión.
   · Varios teléfonos: cada uno entra con la clave del dueño; el último cambio gana.
   · Tiempo límite en cada llamada (no se queda colgado). Nunca guarda la clave, solo una sesión. */
(function (g) {
  'use strict';
  var CLAVE = 'iasyn_asistente_drive_v1', RE_ID = /^[A-Za-z0-9_-]{20,}$/;
  function urlDe(id) { return 'https://script.google.com/macros/s/' + id + '/exec'; }
  function idDe(url) { var m = /^https:\/\/script\.google(?:usercontent)?\.com\/macros\/s\/([A-Za-z0-9_-]{20,})\/exec\/?(?:\?.*)?$/.exec(String(url || '').trim()); return m ? m[1] : ''; }
  function equipo() {
    var u = navigator.userAgent || '';
    var so = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? (/Mobile/.test(u) ? 'Android' : 'Tableta Android') : /Windows/.test(u) ? 'Computadora Windows' : /Mac/.test(u) ? 'Mac' : 'Otro';
    var nav = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /Firefox|FxiOS/.test(u) ? 'Firefox' : '';
    return so + (nav ? ' · ' + nav : '');
  }
  function conTiempo(prom, ms, ctrl) {
    var t; return Promise.race([prom, new Promise(function (_, no) { t = setTimeout(function () { try { ctrl && ctrl.abort(); } catch (e) {} no(new Error('tiempo')); }, ms || 30000); })])
      .then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function post(id, datos, ms) {
    var ctrl = g.AbortController ? new AbortController() : null;
    return conTiempo(fetch(urlDe(id), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(datos), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); }), ms, ctrl);
  }
  function get(id, params, ms) {
    var ctrl = g.AbortController ? new AbortController() : null;
    return conTiempo(fetch(urlDe(id) + '?' + new URLSearchParams(Object.assign({}, params || {}, { _: Date.now() })), { signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); }), ms, ctrl);
  }
  function cargar() { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { return null; } }
  function guardar(st) { try { localStorage.setItem(CLAVE, JSON.stringify(st)); return true; } catch (e) { return false; } }
  function borrar() { try { localStorage.removeItem(CLAVE); } catch (e) {} }

  /* configuración: nombres de la hoja ⇄ nombres de la app */
  function sn(v) { return /^(s[ií]|true|1)$/i.test(String(v || '')); }
  function cfgDeServidor(c, antes) {
    c = c || {}; var cr = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(c.instalado_el || '');
    return { asis: c.asistente || 'Max', nombre: c.nombre || '', levanta: c.levanta || '', entra: c.entra || '', sale: c.sale || '', color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#1f2a44',
      voz: ['hombre', 'mujer', 'no'].indexOf(c.voz) >= 0 ? c.voz : 'hombre', whatsapp: c.whatsapp || '', cal: sn(c.calendario_google), nivel: c.nivel || '',
      creado: cr ? new Date(cr[1] + '-' + cr[2] + '-' + cr[3] + 'T' + cr[4] + ':' + cr[5] + ':00-05:00').getTime() : ((antes && antes.creado) || Date.now()) };
  }
  function cfgAServidor(c) {
    var o = {}, m = { asis: 'asistente', nombre: 'nombre', levanta: 'levanta', entra: 'entra', sale: 'sale', color: 'color', voz: 'voz', whatsapp: 'whatsapp', cal: 'calendario_google' };
    Object.keys(c || {}).forEach(function (k) { if (m[k]) o[m[k]] = k === 'cal' ? (c[k] ? 'sí' : 'no') : c[k]; });
    return o;
  }

  /* cambios locales: se aplican al estado y a la cola (el último de cada id reemplaza al anterior) */
  function versionMenor(a, b) { var x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) < (y[i] || 0)) return true; if ((x[i] || 0) > (y[i] || 0)) return false; } return false; }
  var NUEVOS = { ficha: 1, hist: 1, ense: 1 }, SCRIPT_MOD = '1.2.0';
  /* ¿el script del cliente ya guarda módulos? (1.1 no: lo nuevo espera en el teléfono, no se pierde) */
  function servOk(st) { return !!(st && st.verServ && !versionMenor(st.verServ, SCRIPT_MOD)); }
  var NUEVOS13 = { gasto: 'gastos', lista: 'listas', persona: 'personas' }, SCRIPT_13 = '1.3.0';
  function enviable(st, x) { if (NUEVOS13[x.t]) return !!(st && st.verServ && !versionMenor(st.verServ, SCRIPT_13)); return !NUEVOS[x.t] || servOk(st); }
  function asegurarMod(st) { st.mod = st.mod || {}; ['servicios', 'vehiculo', 'academico', 'trabajo'].forEach(function (m) { var b = st.mod[m] = st.mod[m] || {}; b.items = b.items || []; b.hist = b.hist || []; }); st.ense = st.ense || []; }
  function aplicarLocal(st, x) {
    if (x.t === 'cfg') { Object.keys(x.o).forEach(function (k) { st.cfg[k] = x.o[k]; }); return; }
    if (NUEVOS13[x.t]) { var K = st[NUEVOS13[x.t]] = st[NUEVOS13[x.t]] || [], q = -1; K.forEach(function (z, j) { if (z.id === x.o.id) q = j; });
      if (x.op === 'borrar' || x.op === 'anular') { if (q >= 0) K.splice(q, 1); return; } if (q >= 0) K[q] = Object.assign({}, K[q], x.o); else K.push(x.o); return; }
    if (x.t === 'ficha' || x.t === 'hist' || x.t === 'ense') {
      asegurarMod(st); var L = x.t === 'ense' ? st.ense : st.mod[x.o.mod] ? st.mod[x.o.mod][x.t === 'ficha' ? 'items' : 'hist'] : null; if (!L) return;
      var k = -1; L.forEach(function (z, j) { if (z.id === x.o.id) k = j; });
      if (x.op === 'anular' || x.op === 'borrar') { if (k >= 0) L.splice(k, 1); return; }
      if (k >= 0) L[k] = Object.assign({}, L[k], x.o); else if (x.t === 'ficha' || x.t === 'ense') L.push(x.o); else L.unshift(x.o);
      return;
    }
    var lista = x.t === 'rec' ? 'rec' : 'notas', i = -1;
    st[lista].forEach(function (z, j) { if (z.id === x.o.id) i = j; });
    if (x.op === 'borrar') { if (i >= 0) st[lista].splice(i, 1); return; }
    if (i >= 0) st[lista][i] = x.o; else if (lista === 'notas') st.notas.unshift(x.o); else st.rec.push(x.o);
  }
  function encolar(st, t, op, o) {
    st.cola = st.cola || [];
    if (t === 'cfg') {
      var prev = null; st.cola.forEach(function (z) { if (z.t === 'cfg' && !z.enviando) prev = z; });
      if (prev) { Object.assign(prev.o, o); return; }
      st.cola.push({ t: 'cfg', op: 'guardar', o: Object.assign({}, o) }); return;
    }
    st.cola = st.cola.filter(function (z) { return z.enviando || !(z.t === t && z.o && z.o.id === o.id); });
    st.cola.push({ t: t, op: op, o: JSON.parse(JSON.stringify(o)) });
  }
  function aServidor(x) { return x.t === 'cfg' ? { t: 'cfg', op: 'guardar', o: cfgAServidor(x.o) } : { t: x.t, op: x.op, o: x.o }; }
  function aplicarServidor(st, r) {
    st.cfg = cfgDeServidor(r.cfg, st.cfg); st.rec = r.rec || []; st.notas = r.notas || []; st.ult = Date.now(); if (r.version) st.verServ = r.version;
    if (r.mod) { st.mod = r.mod; st.ense = r.ense || []; } asegurarMod(st);
    Object.keys(NUEVOS13).forEach(function (t) { var k = NUEVOS13[t]; if (Array.isArray(r[k])) st[k] = r[k]; else st[k] = st[k] || []; }); /* script < 1.3: se queda lo del teléfono */ /* script 1.1: no manda módulos → se queda lo del teléfono */
    (st.cola || []).forEach(function (x) { aplicarLocal(st, x); }); /* lo que se hizo mientras se enviaba no se pierde */
  }

  /* manda la cola (en lotes de 40) y trae todo. alEstado('ok'|'guardando'|'sin-internet'|'clave'|'error') */
  var enviando = false, otraVez = false;
  function sincronizar(st, al) {
    al = al || {};
    if (!st || !st.s || !st.token) return Promise.resolve(false);
    if (enviando) { otraVez = true; return Promise.resolve(false); }
    if (navigator.onLine === false) { if (al.estado) al.estado('sin-internet'); return Promise.resolve(false); }
    enviando = true; if (al.estado) al.estado('guardando');
    var lote = (st.cola || []).filter(function (x) { return enviable(st, x); }).slice(0, 40); lote.forEach(function (x) { x.enviando = 1; });
    var origen = lote.length && lote.every(function (x) { return x.o && x.o.origen === 'prueba'; }) ? 'prueba' : 'app';
    return post(st.s, { accion: 'sincronizar', token: st.token, cambios: lote.map(aServidor), origen: origen, equipo: equipo(), app: (g.ASIS_CONFIG || {}).VERSION }, 60000).then(function (r) {
      enviando = false;
      if (r && r.sesion === false) { lote.forEach(function (x) { delete x.enviando; }); if (r.version) st.verServ = r.version; st.token = ''; guardar(st); if (al.estado) al.estado('clave'); return false; }
      if (!r || !r.ok) throw new Error((r && r.mensaje) || 'respuesta');
      st.cola = (st.cola || []).filter(function (x) { return lote.indexOf(x) < 0; });
      aplicarServidor(st, r); guardar(st);
      if (al.datos) al.datos(r);
      if (st.cola.some(function (x) { return enviable(st, x); }) || otraVez) { otraVez = false; return sincronizar(st, al); }
      if (al.estado) al.estado('ok'); return true;
    }).catch(function () {
      enviando = false; lote.forEach(function (x) { delete x.enviando; }); guardar(st);
      if (al.estado) al.estado(navigator.onLine === false ? 'sin-internet' : 'error'); return false;
    });
  }

  g.AsisNube = { CLAVE: CLAVE, RE_ID: RE_ID, urlDe: urlDe, idDe: idDe, equipo: equipo, post: post, get: get, cargar: cargar, guardar: guardar, borrar: borrar,
    cfgDeServidor: cfgDeServidor, cfgAServidor: cfgAServidor, encolar: encolar, aplicarServidor: aplicarServidor, sincronizar: sincronizar,
    aplicarLocal: aplicarLocal, servOk: servOk, versionMenor: versionMenor, asegurarMod: asegurarMod, enviable: enviable,
    ocupado: function () { return enviando; } };
})(window);
