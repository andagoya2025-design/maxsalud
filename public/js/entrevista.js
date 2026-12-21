/* IASYN · Asistente Personal · ENTREVISTA DE BIENVENIDA 1.2.1 (04/12/2026)
   Max pregunta UNA cosa a la vez (por voz o escribiendo) y va llenando los módulos: servicios, vehículo, estudios, trabajo.
   Cada respuesta se graba al momento (si la persona se va a la mitad, lo dicho no se pierde).
   «saltar» / «no sé» pasa a la siguiente · «terminar» la deja para después · «sigamos» la retoma.
   1.2.1 · NO repite: 1.º no entendí → repregunta corta y distinta (y escucha) · 2.º → no abre el micrófono, aviso en letras + botones ·
           3.º → «lo dejamos para después» y sigue · eco natural de lo entendido («Luz el 15 ✓») ·
           NO pregunta lo que ya sabe: lo salta y lo resume («Ya tengo: placa PBX-1234, 45.000 km ✓») · acepta(t) para elegir la mejor de 3 alternativas. */
(function (g) {
  'use strict';
  var M = g.AsisMods, L = M.L;
  function quitar(h) { return String(h || '').replace(/<[^>]+>/g, ''); }
  var ult = {};
  function una(k, lista) { var o = lista.filter(function (x) { return x !== ult[k]; }), x = o[Math.floor(Math.random() * o.length)] || lista[0]; ult[k] = x; return x; }
  function ejemplo(res) { var m = /por ejemplo[:,]?\s*(<b>)?«?([^»<]+)»?/i.exec(res || ''); return m ? ' Por ejemplo: ' + m[2].replace(/[.]+$/, '') + '.' : ''; }
  g.AsisEntrevista = function (api) {
    var E = { activa: false, pausada: false, cola: [], actual: null, sel: {}, ctx: {}, hechos: {}, intentos: 0, eco: '', sabe: [], sabeMod: '' };
    function S() { return api.S(); }
    function grabar(t, o) { api.grabar(t, 'guardar', o); return o; }
    function ok(eco) { E.eco = eco ? String(eco) : ''; }
    function botonesDe(p) { return (p.botones || []).concat(E.sabe.length && E.sabeMod ? [['✏️ Cambiar algo', 'mod-abrir', null, E.sabeMod]] : []).concat([['⏭️ Saltar', 'ent-saltar'], ['✋ Terminar', 'ent-fin']]); }
    /* antes de la pregunta: lo que entendió (eco) y lo que ya sabía (resumen) */
    function prefijo() {
      var h = '', v = '';
      if (E.eco) { h += '<span class="eco">✓ ' + api.esc(E.eco) + '</span><br>'; v += una('ok', ['Listo', 'Perfecto', 'Anotado', 'Muy bien', 'Bien']) + ': ' + E.eco + '. '; }
      if (E.sabe.length) { h += '🧠 Ya tengo: <b>' + api.esc(E.sabe.join(' · ')) + '</b> ✓<br>'; v += 'Ya tengo ' + E.sabe.join(', ') + '. '; }
      return { h: h, v: v };
    }
    function preguntar(p, sinPrefijo) {
      E.actual = p; E.intentos = 0;
      var pf = sinPrefijo ? { h: '', v: '' } : prefijo(), b = botonesDe(p);
      E.eco = ''; E.sabe = []; E.sabeMod = '';
      api.preguntar(pf.h + p.html, pf.v + (p.voz || quitar(p.html)), b);
    }
    function siguiente() {
      for (;;) {
        var p = E.cola[0]; if (p && p.dinamico) E.cola[0] = p = p.dinamico();
        p = E.cola.shift(); if (!p) return fin(true);
        var y = p.ya ? p.ya() : null;
        if (y) { E.sabe.push(y); if (p.mod) E.sabeMod = p.mod; continue; } /* ya lo sé: no lo pregunto */
        return preguntar(p);
      }
    }
    function antes(pasos) { E.cola = pasos.concat(E.cola); }

    /* ---------- módulos que nombra ---------- */
    function modsDe(n) {
      if (/\b(todo|todos|todas|de todo)\b/.test(n)) return M.ORDEN.slice();
      var o = [];
      if (/\b(servicio|servicios|pago|pagos|luz|agua|internet|cuentas|planillas|basicos)\b/.test(n)) o.push('servicios');
      if (/\b(carro|auto|vehiculo|moto|camioneta|matricula|aceite|placa)\b/.test(n)) o.push('vehiculo');
      if (/\b(estudio|estudios|universidad|colegio|clases|materias|escuela|academico|u|deberes|pruebas)\b/.test(n)) o.push('academico');
      if (/\b(trabajo|oficina|empleo|reuniones|sueldo|chamba|laburo)\b/.test(n)) o.push('trabajo');
      return o;
    }
    function agregarModulo(m) { if (E.hechos[m]) return; E.hechos[m] = 1; E.cola = E.cola.concat(PASOS[m]()); }

    /* ---------- pasos ---------- */
    function pasoElegir() {
      E.sel = {};
      return { html: '¿Con qué quieres que te ayude? Toca uno o varios y luego <b>Listo</b>. También puedes decírmelo: «servicios y carro».',
        voz: '¿Con qué quieres que te ayude? Tus servicios básicos, tu vehículo, tus estudios o tu trabajo. Puedes decirme varios.',
        botones: M.ORDEN.map(function (m) { return [M.DEF[m].icono + ' ' + M.DEF[m].corto, 'ent-sel', null, m]; }).concat([['Listo ➜', 'ent-listo']]),
        acepta: function (t) { return modsDe(M.norm(t)).length > 0; },
        responder: function (t, n) { var s = modsDe(n); if (!s.length) return 'Dime, por ejemplo: «servicios y carro», o toca los botones y luego <b>Listo</b>.'; s.forEach(agregarModulo); } };
    }
    function artDe(nom) { var art = M.conArt(nom); return { art: art, de: /^el /.test(art) ? 'del ' + art.slice(3) : 'de ' + art }; }
    function pasosServicio(f) {
      var nom = f.servicio, a = artDe(nom);
      return [{ mod: 'servicios', html: '📅 ¿Qué día del mes pagas <b>' + api.esc(a.art) + '</b>?', voz: '¿Qué día del mes pagas ' + a.art + '?', botones: [['El 5', 'ent-usar', null, '5'], ['El 15', 'ent-usar', null, '15'], ['El 30', 'ent-usar', null, '30']],
          ya: function () { return +f.dia_pago ? M.cap(nom) + ' el ' + f.dia_pago : null; },
          acepta: function (t) { var v = L.numero(t); return v >= 1 && v <= 31; },
          responder: function (t2) { var v = L.numero(t2); if (!(v >= 1 && v <= 31)) return 'Dime un número del 1 al 31, por ejemplo «el 15».'; f.dia_pago = Math.round(v); grabar('ficha', f); ok(M.cap(nom) + ' el ' + f.dia_pago); } },
        { mod: 'servicios', html: '💵 ¿Cuánto pagas más o menos ' + api.esc(a.de) + '?', voz: '¿Cuánto pagas ' + a.de + ', más o menos?',
          ya: function () { return f.valor !== '' && f.valor != null ? M.cap(nom) + ' ' + M.plata(f.valor) : null; },
          acepta: function (t) { var v = L.dinero(t); return v != null && v >= 0; },
          responder: function (t2) { var v = L.dinero(t2); if (v == null || v < 0) return 'Dime el valor, por ejemplo «25 dólares» o «18,50».'; f.valor = v; grabar('ficha', f); ok(M.cap(nom) + ' ' + M.plata(v)); } }];
    }
    function pasoMaterias(hay) {
      return { mod: 'academico', html: hay ? '🎓 ¿Tienes <b>otra materia</b>? Dímela, o di «no».' : '🎓 ¿Qué <b>materias</b> tienes? Dímelas separadas por coma.', voz: hay ? '¿Tienes otra materia? Si no, di no.' : '¿Qué materias tienes? Dímelas separadas por coma.',
        botones: hay ? [['No, son esas', 'ent-usar', null, 'no']] : [], alSaltar: hay ? function () { antes([pasoPendientes('academico')]); } : null,
        acepta: function (t) { return L.lista(t).length > 0; },
        responder: function (t) {
          if (hay && L.sino(t) === false) { antes([pasoPendientes('academico')]); return; }
          if (/\b(tarea|tareas|deber|deberes|proyecto|proyectos|entregar|prueba|examen)\b/.test(M.norm(t)) && !/\b(materia|clase)\b/.test(M.norm(t))) return 'Tus deberes los anotamos enseguida 👍. Primero dime el <b>nombre de tu materia</b>, por ejemplo: «Marketing digital».'; /* 1.3.2 */
          /* 1.2.6 · «ya tengo maestría los lunes a las 6» → materia Maestría, lunes, 18:00 (sin volver a preguntar) */
          var limpio = String(t).replace(/^\s*(ya\s+)?(tengo|estudio|curso|veo|llevo|mis materias son|son|es)\s+/i, '');
          var L0 = [];
          L.lista(limpio).forEach(function (x) { var ds = L.dias(x), h = /\b(a las?|desde las?)\b/i.test(x) ? L.hora(x) : null;
            var nom = M.cap(x.replace(/\b(los|las|el|la|cada)?\s*(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?)\b/gi, ' ').replace(/\b(a|desde)\s+las?\s+\S+(\s+(de la|en la)\s+(ma[nñ]ana|tarde|noche))?/gi, ' ').replace(/\s+/g, ' ').trim());
            if (nom.length > 1 && !/^(hola|buenas|buenos dias|si|sí|no|ok|ya|nada|gracias)$/i.test(M.norm(nom))) L0.push({ nom: nom, ds: ds, h: h }); });
          if (!L0.length) return 'Dime tus materias, por ejemplo: <b>Matemáticas, Inglés, Física</b>.';
          var pasos = [];
          L0.forEach(function (z) {
            var ya = M.items(S(), 'academico').filter(function (it) { return M.norm(it.materia) === M.norm(z.nom); })[0];
            var f = ya ? Object.assign({}, ya) : M.nuevaFicha('academico', { materia: z.nom });
            if (z.ds) f.dias = L.diasTexto(z.ds); if (z.h) f.hora_inicio = z.h; grabar('ficha', f);
            pasos.push(pasoDias(f));
          });
          L0 = L0.map(function (z) { return z.nom + (z.ds ? ' ' + L.diasTexto(z.ds).replace(/,/g, ' y ') : '') + (z.h ? ' ' + z.h : ''); });
          pasos.push(pasoPendientes('academico')); antes(pasos); ok(L0.join(', '));
        } };
    }
    function pasoDias(f) {
      var nom = f.materia;
      return { mod: 'academico', html: '🗓️ ¿Qué días y a qué hora tienes <b>' + api.esc(nom) + '</b>? Por ejemplo: «lunes y miércoles a las 7».', voz: '¿Qué días y a qué hora tienes ' + nom + '?',
        ya: function () { return f.dias ? nom + ' ' + f.dias.replace(/,/g, ', ') + (f.hora_inicio ? ' ' + f.hora_inicio : '') : null; },
        acepta: function (t) { return !!(L.dias(t) || L.hora(t)); },
        responder: function (t2) { var ds = L.dias(t2), h = L.hora(t2); if (!ds && !h) return 'Dime los días y la hora, por ejemplo «martes y jueves a las 10».'; if (ds) f.dias = L.diasTexto(ds); if (h) f.hora_inicio = h; grabar('ficha', f);
          ok(nom + (f.dias ? ' ' + f.dias.replace(/,/g, ' y ') : '') + (h ? ' a las ' + h : '')); } };
    }
    var PASOS = {
      servicios: function () {
        var hay = M.items(S(), 'servicios').map(function (it) { return Object.assign({}, it); }), pasos = [];
        hay.forEach(function (f) { pasos = pasos.concat(pasosServicio(f)); });
        pasos.push({ mod: 'servicios', html: hay.length ? '💡 ¿Pagas <b>otro servicio</b>? Dímelo, o di «no».' : '💡 ¿Qué servicios pagas cada mes? Dime, por ejemplo: <b>luz, agua e internet</b>.',
          voz: hay.length ? '¿Pagas otro servicio? Si no, di no.' : '¿Qué servicios pagas cada mes? Por ejemplo: luz, agua e internet.', botones: hay.length ? [['No, son esos', 'ent-usar', null, 'no']] : [],
          acepta: function (t) { return L.lista(t).length > 0; },
          responder: function (t) {
            if (hay.length && L.sino(t) === false) return;
            if (/^(listo|ya|ya esta|nada|ninguno|ninguna|eso es todo|nada mas|no se|ok|bueno|siguiente)$/.test(M.norm(t).trim())) return; /* 2.7 · «Listo» no es un servicio */
            var nombres = []; L.lista(t).forEach(function (x) { var c = M.servCanon(x) || M.cap(x); if (nombres.indexOf(c) < 0 && c.length > 1) nombres.push(c); });
            if (!nombres.length) return 'Dime los servicios separados por coma, por ejemplo: <b>luz, agua, internet</b>.';
            var nuevos = [];
            nombres.forEach(function (nom) {
              var ya = M.items(S(), 'servicios').filter(function (it) { return M.norm(it.servicio) === M.norm(nom); })[0];
              nuevos = nuevos.concat(pasosServicio(ya ? Object.assign({}, ya) : grabar('ficha', M.nuevaFicha('servicios', { servicio: nom, aviso_dias: 2 }))));
            });
            antes(nuevos); ok(nombres.join(', '));
          } });
        return pasos;
      },
      vehiculo: function () {
        var PLPARC = null; /* 3.7.2 · letras de la placa que llegaron solas */
    function veh() { if (!E.ctx.veh) { var ya = M.items(S(), 'vehiculo')[0]; E.ctx.veh = ya ? Object.assign({}, ya) : M.nuevaFicha('vehiculo', { alias: 'Mi carro' }); } return E.ctx.veh; }
        function tiene(v) { return v !== '' && v != null; }
        return [
          { mod: 'vehiculo', html: '🚗 ¿Cuál es la <b>placa</b> de tu vehículo?', voz: '¿Cuál es la placa de tu vehículo?',
            ya: function () { return veh().placa ? 'placa ' + veh().placa : null; }, acepta: function (t) { return !!L.placa(t); },
            responder: function (t, n) { var p = L.placa(t), uL = String(t || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]/g, '');
              /* 3.7.2 · por voz a veces llegan las letras y los números por separado, o falta una letra */
              if (!p && /^[A-Z]{3}$/.test(uL)) { PLPARC = uL; return 'Tengo las letras <b>' + uL + '</b>. Ahora dime los <b>números</b>.'; }
              if (!p && PLPARC && /^\d{3,4}$/.test(uL)) { p = PLPARC + '-' + uL; }
              if (p && /^[A-Z]{2}-/.test(p) && !/\bmoto\b/.test(n)) { PLPARC = null; return 'Entendí <b>' + p + '</b>, pero las placas llevan <b>3 letras</b>. Dímela completa otra vez, por ejemplo <b>GSZ 5626</b>.'; }
              PLPARC = null; if (!p) return 'No entendí la placa. Escríbela así: <b>ABC-1234</b>.'; var v = veh(); v.placa = p; if (/\bmoto\b/.test(n)) v.alias = 'Mi moto'; grabar('ficha', v); ok('placa ' + p); } },
          { mod: 'vehiculo', html: '¿Qué <b>marca y modelo</b> es? Por ejemplo: «Chevrolet Aveo 2015».', voz: '¿Qué marca y modelo es?',
            ya: function () { return veh().marca ? (veh().marca + ' ' + (veh().modelo || '')).trim() : null; },
            responder: function (t) { var w = String(t).replace(/[.,]/g, ' ').trim().split(/\s+/).filter(Boolean); if (!w.length) return '¿Qué marca es?'; var v = veh(), a = w.filter(function (x) { return /^(19|20)\d{2}$/.test(x); })[0];
              w = w.filter(function (x) { return x !== a && !/^(es|un|una|el|la|marca|modelo|del|de)$/i.test(x); }); v.marca = M.cap(w[0] || ''); v.modelo = w.slice(1).join(' '); if (a) v.anio = +a; grabar('ficha', v); ok((v.marca + ' ' + v.modelo + (a ? ' ' + a : '')).trim()); } },
          { mod: 'vehiculo', html: '📟 ¿Cuántos <b>kilómetros</b> marca ahora?', voz: '¿Cuántos kilómetros marca ahora?',
            ya: function () { return tiene(veh().km) ? M.miles(veh().km) + ' km' : null; }, acepta: function (t) { var k = L.numero(t); return k != null && k >= 0; },
            responder: function (t) { var k = L.numero(t); if (k == null || k < 0) return 'Dime el número, por ejemplo «45000».'; var v = veh(); v.km = Math.round(k); grabar('ficha', v); ok(M.miles(v.km) + ' km'); } },
          { mod: 'vehiculo', html: '🛢️ ¿Cuándo fue el último <b>cambio de aceite</b>? Por ejemplo: «hace 2 meses» o «el 10 de octubre».', voz: '¿Cuándo fue el último cambio de aceite?',
            ya: function () { var h = M.hist(S(), 'vehiculo', veh().id).filter(function (x) { return x.tipo === 'aceite'; })[0]; return h ? 'aceite ' + M.bonitaFecha(h.fecha) : null; },
            acepta: function (t) { return !!L.fecha(t, 'pasado'); },
            responder: function (t) { var f = L.fecha(t, 'pasado'); if (!f) return 'Dime cuándo, por ejemplo «hace 2 meses» o «el 10 de octubre».'; var v = veh(); if (!v.placa && !v.km) grabar('ficha', v);
              var km = /(\d[\d.\s]*)\s*(km|kilometros)/i.exec(M.norm(t)); grabar('hist', M.nuevoHist(S(), 'vehiculo', v, 'aceite', { fecha: f, km: km ? L.numero(km[1]) : '' })); ok('aceite ' + M.bonitaFecha(f)); } },
          { dinamico: function () { var v = veh(), sg = M.sugerirMatricula(v.placa);
              return { mod: 'vehiculo', html: '📄 ¿Cuándo vence la <b>matrícula</b>?' + (sg ? ' Por tu placa terminada en ' + sg.digito + ', suele tocar en <b>' + sg.mes + '</b> (revisa el calendario de tu ciudad).' : ' Por ejemplo: «en mayo».'),
                voz: '¿Cuándo vence la matrícula?' + (sg ? ' Por tu placa, suele tocar en ' + sg.mes + '.' : ''), botones: sg ? [['📅 ' + M.cap(sg.mes), 'ent-usar', null, sg.fecha]] : [],
                ya: function () { return veh().vence_matricula ? 'matrícula ' + M.bonitaFecha(veh().vence_matricula) : null; }, acepta: function (t) { return !!L.fecha(t, 'futuro'); },
                responder: function (t) { var f = L.fecha(t, 'futuro'); if (!f) return 'Dime el mes o la fecha, por ejemplo «en mayo» o «el 31 de mayo».'; var v2 = veh(); v2.vence_matricula = f; grabar('ficha', v2); ok('matrícula ' + M.bonitaFecha(f)); } }; } }
        ];
      },
      academico: function () {
        var hay = M.items(S(), 'academico').map(function (it) { return Object.assign({}, it); });
        return hay.map(pasoDias).concat([pasoMaterias(hay.length > 0)]);
      },
      trabajo: function () {
        function emp() { if (!E.ctx.emp) { var ya = M.items(S(), 'trabajo')[0]; E.ctx.emp = ya ? Object.assign({}, ya) : null; } return E.ctx.emp; }
        return [
          { mod: 'trabajo', html: '💼 ¿En qué <b>empresa o lugar</b> trabajas?', voz: '¿En qué empresa o lugar trabajas?',
            ya: function () { var f = emp(); return f && f.empresa && f.empresa !== 'Mi trabajo' ? f.empresa : null; },
            responder: function (t) { var x = String(t).replace(/^\s*(trabajo|laboro|estoy)\s+(en|para)\s+/i, '').replace(/^(en|la|el)\s+/i, '').replace(/[.]+$/, '').trim(); if (x.length < 2) return '¿Cómo se llama la empresa o el lugar?';
              var f = emp(); if (f) f.empresa = M.cap(x); else f = E.ctx.emp = M.nuevaFicha('trabajo', { empresa: M.cap(x) }); grabar('ficha', f); ok(M.cap(x)); } },
          { mod: 'trabajo', html: '💵 ¿Qué día del mes te pagan? Si es por quincena, dime «15 y 30».', voz: '¿Qué día del mes te pagan?', botones: [['15 y 30', 'ent-usar', null, '15 y 30'], ['Fin de mes', 'ent-usar', null, '30']],
            ya: function () { var f = emp(); return f && +f.dia_pago ? 'te pagan el ' + f.dia_pago + (+f.dia_pago2 ? ' y el ' + f.dia_pago2 : '') : null; },
            acepta: function (t) { return /\d/.test(M.norm(t)) || L.numero(t) != null || /fin de mes|ultimo/.test(M.norm(t)); },
            responder: function (t) { var ns = (M.norm(t).match(/\d{1,2}/g) || []).map(Number).filter(function (x) { return x >= 1 && x <= 31; }); if (!ns.length) { var w = L.numero(t); if (w >= 1 && w <= 31) ns = [w]; else if (/fin de mes|ultimo/.test(M.norm(t))) ns = [30]; }
              if (!ns.length) return 'Dime el día, por ejemplo «el 30» o «15 y 30».'; var f = emp() || (E.ctx.emp = M.nuevaFicha('trabajo', { empresa: 'Mi trabajo' })); f.dia_pago = ns[0]; if (ns[1]) f.dia_pago2 = ns[1]; grabar('ficha', f); ok('te pagan el ' + ns.slice(0, 2).join(' y el ')); } },
          pasoPendientes('trabajo')
        ];
      }
    };
    function pasoPendientes(m, otra) {
      var ac = m === 'academico';
      return { mod: m, html: (otra ? '¿Algo más? ' : (ac ? '📝 ¿Tienes alguna <b>prueba o deber</b> pronto? ' : '👥 ¿Tienes alguna <b>reunión o entrega</b> pronto? ')) + 'Dime, por ejemplo: «' + (ac ? 'prueba de matemáticas el viernes' : 'reunión con el jefe el lunes a las 10') + '». Si no, di «no».',
        voz: otra ? '¿Algo más? Si no, di no.' : (ac ? '¿Tienes alguna prueba o deber pronto? Si no, di no.' : '¿Tienes alguna reunión o entrega pronto? Si no, di no.'), botones: [['No, nada más', 'ent-usar', null, 'no']],
        responder: function (t, n) {
          if (L.sino(t) === false) return;
          /* 1.3.2 · «si no, tengo una clase asincrónica», «tengo una clase, no un deber», «ninguno» = no hay */
          if (/^si no\b|\b(no tengo|ninguna|ninguno|nada pendiente|no hay|no es (un )?deber|no es (una )?prueba|solo (tengo )?(una )?clase|tengo (una )?clases?|es (una )?clase|solo clases|clases? (asincronicas?|virtual(es)?|sincronicas?|en linea|online))\b/.test(n || M.norm(t))) { api.decir('👍 Entendido, no hay deberes por ahora.'); return; }
          if (m === 'trabajo' && !M.items(S(), 'trabajo').length) grabar('ficha', E.ctx.emp = M.nuevaFicha('trabajo', { empresa: 'Mi trabajo' }));
          var r = M.entender(t, n, S(), { entrevista: true });
          if (!r || !r.cambios || !r.cambios.length) return 'No entendí. Dime, por ejemplo: «' + (ac ? 'deber de inglés para el jueves' : 'entrega del informe el viernes') + '», o «no».';
          api.aplicar(r); antes([pasoPendientes(m, true)]);
        } };
    }

    /* ---------- control ---------- */
    function empezar(mods, porVoz) {
      E.activa = true; E.pausada = false; E.cola = []; E.hechos = {}; E.ctx = {}; E.eco = ''; E.sabe = []; api.porVoz(!!porVoz);
      if (mods && mods.length) mods.forEach(agregarModulo); else E.cola.push(pasoElegir());
      S().entrevista = 'empezada'; api.guardar(); api.gesto('asiente');
      siguiente();
    }
    function fin(completo) {
      var era = E.activa, pf = completo ? prefijo() : { h: '', v: '' }; E.activa = false; E.pausada = false; E.actual = null; E.cola = []; E.eco = ''; E.sabe = [];
      if (!era) return;
      S().entrevista = 'hecha'; api.guardar();
      if (!completo) { api.responder('👍 Está bien. Seguimos cuando quieras: dime <b>«pregúntame»</b> o toca 🗂️ <b>Mis cosas</b>.', 'Está bien. Seguimos cuando quieras.'); return; }
      var tips = [], h = E.hechos;
      if (h.servicios) tips.push('«¿cuánto pago de luz?»'); if (h.vehiculo) tips.push('«¿cuándo cambié el aceite?»'); if (h.academico) tips.push('«¿qué pruebas tengo?»'); if (h.trabajo) tips.push('«¿cuándo me pagan?»');
      api.responder(pf.h + '🎉 ¡Listo, ' + api.esc(api.nombre()) + '! Ya te conozco mejor y te voy a avisar a tiempo.' + (tips.length ? '<br>Pregúntame, por ejemplo: ' + tips.join(' · ') + '.' : ''),
        pf.v + '¡Listo, ' + api.nombre() + '! Ya te conozco mejor y te voy a avisar a tiempo.', [['🗂️ Ver mis cosas', 'mod-abrir', null, '']]);
      api.gesto('celebra'); api.pintar();
    }
    /* respuesta que no entendí: nunca la misma frase dos veces; máximo 2 intentos con micrófono */
    function noEntendi(res) {
      var p = E.actual; E.intentos++;
      if (E.intentos === 1) {
        api.preguntar('🤔 ' + res, una('rep', ['¿Me lo repites?', 'Perdón, no te entendí. ¿Otra vez?', 'No te escuché bien. ¿Me lo dices otra vez?']) + ejemplo(res), botonesDe(p));
      } else if (E.intentos === 2) {
        decir0('👍 No pasa nada, esta la dejamos para después. Sigamos.'); E.intentos = 0; siguiente(); return; /* 1.3.2 · no se apaga el micrófono: sigue con la próxima pregunta */
      } else {
        decir0('👍 Lo dejamos para después. Sigamos.'); siguiente();
      }
    }
    function decir0(h) { api.decir(h); }
    function manejar(texto, n) {
      if (!E.activa || E.pausada || !E.actual) return false;
      if (L.terminar(texto)) { fin(false); return true; }
      if (L.saltar(texto)) { if (E.actual.alSaltar) E.actual.alSaltar(); siguiente(); return true; }
      if (/^(hola|ola|buenas|buenos dias|buenas tardes|buenas noches|hey)\b\W*$/.test(M.norm(texto))) { var p0 = E.actual; api.preguntar('👋 ¡Hola! Sigamos: ' + p0.html, '¡Hola! ' + (p0.voz || quitar(p0.html)), botonesDe(p0)); return true; } /* 1.2.6 · un saludo no es respuesta */
      /* 3.3 · «la placa es GSZ-7626» en otra pregunta del vehículo = corrige la placa y repite la pregunta */
      if (E.actual.mod === 'vehiculo' && /\bplaca\b/.test(n) && M.L.placa(texto) && !/placa/.test(E.actual.html || '') && E.ctx.veh) { var pz = M.L.placa(texto); E.ctx.veh.placa = pz; grabar('ficha', E.ctx.veh); var p1 = E.actual; api.preguntar('✓ Placa <b>' + pz + '</b>. ' + p1.html, 'Placa anotada. ' + (p1.voz || quitar(p1.html)), botonesDe(p1)); return true; }
      var res = E.actual.responder(texto, n);
      if (typeof res === 'string') { noEntendi(res); return true; }
      api.gesto('asiente'); siguiente(); return true;
    }
    function accion(a, x, boton) {
      if (a === 'ent-si') { empezar(null, false); return true; }
      if (a === 'ent-voz') { empezar(null, true); return true; }
      if (a === 'ent-no') { S().entrevista = 'no'; api.guardar(); api.responder('Está bien 👍. Cuando quieras dime <b>«pregúntame»</b> y te hago las preguntas.', 'Está bien. Cuando quieras, dime pregúntame.'); return true; }
      if (a === 'ent-modulo') { empezar([x], false); return true; }
      if (!E.activa) { api.aviso('Esa pregunta ya pasó. Dime «pregúntame» para empezar otra vez.'); return true; }
      if (a === 'ent-sel') { E.sel[x] = !E.sel[x]; if (boton) boton.classList.toggle('on', !!E.sel[x]); return true; }
      if (a === 'ent-listo') { var s = M.ORDEN.filter(function (m) { return E.sel[m]; }); if (!s.length) { api.aviso('Toca uno o varios: 💡 🚗 🎓 💼'); return true; } api.yo(s.map(function (m) { return M.DEF[m].corto; }).join(', ')); s.forEach(agregarModulo); siguiente(); return true; }
      if (a === 'ent-saltar') { api.yo('Saltar'); if (E.actual && E.actual.alSaltar) E.actual.alSaltar(); siguiente(); return true; }
      if (a === 'ent-fin') { api.yo('Terminar'); fin(false); return true; }
      if (a === 'ent-usar') { api.procesar(x); return true; }
      return false;
    }
    function ofrecer() {
      var st = S(); if (st.entrevista || M.cuantos(st) > 0 || E.activa) return false;
      st.entrevista = 'ofrecida'; api.guardar();
      api.responder('🤝 ' + api.esc(api.nombre()) + ', ¿quieres que te conozca mejor? Te hago unas preguntas cortas y así te aviso tus <b>pagos</b>, lo de tu <b>carro</b>, tus <b>clases</b> o tu <b>trabajo</b>.',
        api.nombre() + ', ¿quieres que te conozca mejor? Te hago unas preguntas cortas.', (api.puedeOir() ? [['🎙️ Sí, por voz', 'ent-voz']] : []).concat([['⌨️ Sí, escribiendo', 'ent-si'], ['Después', 'ent-no']]));
      return true;
    }
    /* de 3 alternativas que oyó el teléfono, la primera que sirve para la pregunta actual */
    function elegir(alts) { var p = E.activa && !E.pausada && E.actual; if (!p || !p.acepta) return null; for (var i = 0; i < alts.length; i++) if (p.acepta(alts[i])) return alts[i]; return null; }
    return { empezar: empezar, manejar: manejar, accion: accion, ofrecer: ofrecer, elegir: elegir, activa: function () { return E.activa && !E.pausada; },
      pausar: function () { if (E.activa) E.pausada = true; }, pausada: function () { return E.activa && E.pausada; },
      reanudar: function () { if (!E.activa) return false; E.pausada = false; if (E.actual) preguntar(E.actual, true); else siguiente(); return true; } };
  };
})(window);
