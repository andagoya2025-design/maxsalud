/* IASYN · Asistente Personal · VOZ 1.2.1 (04/12/2026)
   1.2.1 · Android: si terminó sin «final» pero oyó algo (voz baja), usa lo oído · 1 reintento callado si no oyó nada ·
           es-EC y, si el teléfono no lo tiene, es-MX y es-US · iPhone: copia EXACTA de Aura 1.3.2 (aura-widget.js): «Te escucho» solo al tocar 🎤; sola, 0,8 s después de la voz;
           si no oye, NO reintenta: se detiene y pide tocar 🎤 (1.2.3).
   1.0
   Habla (speechSynthesis) y escucha (SpeechRecognition) en iPhone, Android, tableta y computadora.
   iPhone: RECETA probada en Aura 1.3.2 (WebKit bug 321436):
     · reconocedor NUEVO en cada intento, continuous=false, interimResults=true, maxAlternatives=3
     · antes de escuchar dice «Te escucho» y abre el micrófono 0,4 s DESPUÉS de que termina la voz
     · NUNCA corta la sesión con stop()/abort() (deja sordo al iPhone hasta cerrar Safari)
     · un intento nuevo solo empieza cuando el anterior terminó solo («end»)
     · si el texto no cambia en 1,2 s, da la frase por terminada
     · si falla 2 veces seguidas, deja de escuchar solo y vuelve al botón
   Si no hay micrófono de página (Facebook, Instagram, WhatsApp, Firefox): se usa el dictado del teclado. */
(function (g) {
  'use strict';
  var UA = navigator.userAgent || '';
  var IOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var DENTRO_APP = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Twitter|TikTok|musical_ly|Snapchat/i.test(UA);
  var RS = DENTRO_APP ? null : (g.SpeechRecognition || g.webkitSpeechRecognition || null);
  var synth = g.speechSynthesis || null;
  var DEP = /depurar=1/.test(location.search), registro = [];
  function dep(m) { registro.push(new Date().toTimeString().slice(0, 8) + ' ' + m); if (registro.length > 80) registro.shift(); if (DEP && g.console) console.log('[voz] ' + m); if (V.onDep) V.onDep(m); }

  var voces = [], genero = 'hombre';
  function cargarVoces() { voces = synth ? synth.getVoices().filter(function (v) { return /^es/i.test(v.lang); }) : []; }
  if (synth) { cargarVoces(); try { synth.addEventListener('voiceschanged', cargarVoces); } catch (e) { synth.onvoiceschanged = cargarVoces; } }
  var RE_H = /\bmale|hombre|jorge|diego|juan|carlos|pablo|jose|miguel|andres|enrique|alvaro|raul|reed|eddy|rocko|grandpa|esd|google espa.ol$/i;
  var RE_M = /female|mujer|esc|paulina|helena|sabina|monica|laura|lucia|elena|marisol|conchita|penelope|isabela|google espa.ol de estados/i;
  /* 1.2.2 · voz de hombre: busca primero en es-EC/US/MX, luego en TODAS las voces en español (iPhone: Jorge, Juan, Diego);
     si el teléfono no tiene ninguna voz de hombre, usa la que hay con tono más grave (V.vozFalsa = true). */
  function voz() {
    if (!voces.length) cargarVoces();
    var pref = voces.filter(function (v) { return /es[-_](EC|US|MX|419|CO)/i.test(v.lang); });
    var lista = pref.length ? pref : voces, re = genero === 'mujer' ? RE_M : RE_H, otro = genero === 'mujer' ? RE_H : RE_M;
    var v = lista.find(function (x) { return re.test(x.name); }) || (IOS ? null : voces.find(function (x) { return re.test(x.name); })); /* 1.2.5 · iPhone: solo voces es-MX/US/419 como Aura (otras pueden no estar descargadas y quedar mudas) */
    V.vozFalsa = !v;
    return v || lista.find(function (x) { return !otro.test(x.name); }) || lista[0] || null;
  }

  var IDIOMAS = ['es-EC', 'es-MX', 'es-US'];
  var V = { idioma: 0, IOS: IOS, DENTRO_APP: DENTRO_APP, puedeHablar: !!synth, puedeOir: !!RS, hablando: false, oyendo: false, ocupado: false, fallosSeguidos: 0, registro: registro, onDep: null, onHabla: null };
  V.genero = function (x) { genero = x === 'mujer' ? 'mujer' : 'hombre'; };
  V.silencio = false;

  var pendiente = null, vig = null;
  V.hablar = function (texto, luego) {
    texto = String(texto || '').replace(/[\u{1F300}-\u{1FAFF}☀-➿️]/gu, '').replace(/\s+/g, ' ').trim();
    var fin = function () { V.hablando = false; if (V.onHabla) V.onHabla(false); if (luego) luego(); };
    if (V.silencio || !synth || !texto) { fin(); return; }
    if (IOS && V.ocupado) { dep('voz en espera (el micrófono sigue abierto)'); pendiente = [texto, luego]; return; }
    try {
      synth.cancel();
      var u = new SpeechSynthesisUtterance(texto), vv = voz();
      u.lang = vv ? vv.lang : 'es-MX'; if (vv) u.voice = vv; u.rate = 1; u.pitch = genero === 'mujer' ? (V.vozFalsa ? 1.15 : 1.08) : (V.vozFalsa ? 0.7 : 0.95);
      var hecho = false, terminar = function () { if (hecho) return; hecho = true; clearInterval(vig); fin(); };
      dep('voz: ' + (vv ? vv.name + ' (' + vv.lang + ')' : 'del teléfono') + (V.vozFalsa ? ' · tono grave' : ''));
      u.onstart = function () { V.hablando = true; if (V.onHabla) V.onHabla(true); };
      u.onend = terminar; u.onerror = terminar;
      synth.speak(u);
      /* respaldo: algunos teléfonos no avisan cuando termina */
      setTimeout(function () { clearInterval(vig); var q = 0; vig = setInterval(function () { if (!synth.speaking) { if (++q >= 2) terminar(); } else q = 0; }, 300); }, 800);
    } catch (e) { fin(); }
  };
  V.callar = function () { if (synth && !V.ocupado) { try { synth.cancel(); } catch (e) {} } V.hablando = false; if (V.onHabla) V.onHabla(false); };

  /* escuchar UNA frase. cb.estado(tipo, texto) · cb.final(texto, alternativas) · cb.nada(motivo) */
  V.escuchar = function (cb) {
    cb = cb || {};
    var est = cb.estado || function () {};
    if (!RS) { est('teclado', DENTRO_APP ? 'Aquí no hay micrófono: ábreme en Chrome o Safari, o usa el 🎙️ del teclado' : 'Usa el 🎙️ de tu teclado para dictarme'); if (cb.nada) cb.nada('sin-microfono'); return; }
    if (IOS) return escucharIOS(cb);
    /* Android y computadora */
    if (V.oyendo) return;
    if (synth && synth.speaking) { try { synth.cancel(); } catch (e) {} }
    var r; try { r = new RS(); } catch (e) { est('error', 'No pude abrir el micrófono'); return; }
    r.lang = IDIOMAS[V.idioma] || 'es-EC'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 3;
    var listo = false, parcial = '', palts = [], otraVez = false, sinPermiso = false;
    r.onstart = function () { V.oyendo = true; est('oye', 'Te escucho… habla'); dep('▶ escuchando (' + r.lang + ')'); };
    r.onresult = function (e) { var res = e.results[e.results.length - 1], alts = []; for (var i = 0; i < res.length; i++) alts.push(res[i].transcript);
      if (alts[0]) { parcial = alts[0]; palts = alts; } est('parcial', alts[0]); if (res.isFinal && !listo) { listo = true; V.fallosSeguidos = 0; dep('✔ ' + alts[0]); if (cb.final) cb.final(alts[0], alts); } };
    r.onerror = function (e) { dep('✖ ' + e.error);
      if (e.error === 'language-not-supported' && V.idioma < IDIOMAS.length - 1) { V.idioma++; otraVez = true; }
      else if (e.error === 'no-speech' && !cb._reintento && !parcial) { cb._reintento = true; otraVez = true; }
      if (/not-allowed|service-not-allowed/.test(e.error)) { sinPermiso = true; est('permiso', 'Android'); } };
    r.onend = function () { V.oyendo = false; dep('■ fin');
      if (listo || sinPermiso) { if (sinPermiso && cb.nada) cb.nada('permiso'); return; }
      if (parcial) { listo = true; V.fallosSeguidos = 0; dep('✔ (parcial) ' + parcial); if (cb.final) cb.final(parcial, palts.length ? palts : [parcial]); return; }
      if (otraVez) { dep('↻ otra vez, callado'); setTimeout(function () { V.escuchar(cb); }, 250); return; }
      V.fallosSeguidos++; if (cb.nada) cb.nada('no-oyo'); };
    try { r.start(); } catch (e) { V.oyendo = false; est('error', 'No pude abrir el micrófono. Toca 🎤 otra vez'); }
    V._rec = r;
  };
  V.parar = function () { if (!IOS && V._rec && V.oyendo) { try { V._rec.stop(); } catch (e) {} } /* en iPhone NUNCA se corta */ };

  var esperando = null, sesion = 0;
  function escucharIOS(cb) {
    var est = cb.estado || function () {};
    if (V.ocupado) { esperando = cb; est('espera', 'Un segundo… termino de escucharte'); return; }
    est('prepara', 'Preparándome para escucharte…');
    var ya = false, empezar = function () { if (ya) return; ya = true; setTimeout(function () { arrancarIOS(cb); }, 400); };
    /* 1.2.3 · IGUAL QUE AURA (aurosanax.com): al tocar 🎤 dice «Te escucho» y abre 0,4 s después;
       cuando sigue escuchando sola (Max acaba de hablar) NO dice nada y abre 0,8 s después de su voz. */
    if (cb.callado) { ya = true; setTimeout(function () { arrancarIOS(cb); }, 800); return; }
    if (synth && !V.silencio) {
      try { synth.cancel(); var u = new SpeechSynthesisUtterance('Te escucho'), vv = voz(); u.lang = vv ? vv.lang : 'es-MX'; if (vv) u.voice = vv; u.rate = 1.05;
        u.onend = empezar; u.onerror = empezar; synth.speak(u); dep('voz: «Te escucho»'); setTimeout(empezar, 2500); } catch (e) { empezar(); }
    } else empezar();
  }
  function arrancarIOS(cb) {
    var est = cb.estado || function () {}, mia = ++sesion, r, ult = '', alts = [], tCambio = 0, procesado = false, oyoAlgo = false, vigila = null;
    try { r = new RS(); } catch (e) { est('teclado', 'Usa el 🎙️ de tu teclado para dictarme'); return; }
    r.lang = 'es-MX'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 3;
    function procesar() { if (procesado || !ult) return; procesado = true; V.fallosSeguidos = 0; clearInterval(vigila); dep('✔ ' + ult); if (cb.final) cb.final(ult, alts.length ? alts : [ult]); }
    var arranco = false;
    r.onstart = function () { arranco = true; V.ocupado = true; V.oyendo = true; dep('▶ escuchando (iPhone)'); est('oye', 'Te escucho… habla');
      vigila = setInterval(function () { if (!procesado && ult && Date.now() - tCambio > 1800) procesar(); /* 2.3: 1,8 s de silencio (antes 1,2) para no cortar la frase */ }, 250); };
    r.onresult = function (e) { if (mia !== sesion || procesado) return; oyoAlgo = true; var res = e.results[e.results.length - 1], a = [];
      for (var i = 0; i < res.length; i++) a.push(res[i].transcript);
      if (a[0] !== ult) { ult = a[0]; alts = a; tCambio = Date.now(); } est('parcial', ult); if (res.isFinal) procesar(); };
    r.onerror = function (e) { dep('✖ ' + e.error); if (/not-allowed|service-not-allowed/.test(e.error)) { procesado = true; est('permiso', 'iPhone'); if (cb.nada) cb.nada('permiso'); } };
    r.onend = function () { clearInterval(vigila); dep('■ terminó solo'); V.ocupado = false; V.oyendo = false;
      if (!procesado && ult) procesar();
      else if (!procesado && !oyoAlgo) { V.fallosSeguidos++; if (cb.nada) cb.nada('no-oyo'); }
      if (pendiente) { var p = pendiente; pendiente = null; setTimeout(function () { V.hablar(p[0], p[1]); }, 150); }
      if (esperando) { var c = esperando; esperando = null; setTimeout(function () { escucharIOS(c); }, 300); } };
    /* 1.2.6 · si el iPhone no abre el micrófono en 4 s, no se queda «Preparándome…»: se libera (sin stop/abort) y se avisa */
    setTimeout(function () { if (arranco || mia !== sesion || procesado) return; procesado = true; sesion++; V.ocupado = false; V.oyendo = false; dep('⚠ el iPhone no abrió el micrófono en 4 s');
      if (cb.nada) cb.nada('no-abrio'); }, 4000);
    try { r.start(); dep('pidiendo micrófono (iPhone)'); } catch (e) { V.ocupado = false; est('error', 'No pude abrir el micrófono. Toca 🎤 otra vez o escríbeme'); }
  }
  g.AsisVoz = V;
})(window);
