/* IASYN · Asistente Personal · EXTRA 1.3.1 (06/12/2026: + numeros() para contadores y resumen de la mañana) · 1.3.0 · sin IA pagada
   Lo nuevo de la 1.3.0, en un archivo aparte (lo que ya funcionaba no se reescribe):
   · ✏️ mover y cambiar por voz: «cambia la reunión a las 5», «pásala al viernes», «cámbialo para mañana»
   · 🧵 sigue el hilo: «¿qué tengo mañana?» → «¿y el sábado?» · «recuérdame pagar el agua el 20» → «también la luz»
   · 👍 frases cortas («ya», «ok», «bueno») → «Dime» · pendientes de días pasados: «¿Ya lo hiciste?»
   · 💵 Mis gastos: «gasté 5 dólares en almuerzo», «¿cuánto gasté esta semana?», «¿en qué gasto más?»
   · 🛒 Listas: «agrega leche y pan a la lista», «¿qué me falta comprar?», «ya compré la leche», «borra la lista»
   · 🎂 Personas: «el cumpleaños de mi mamá es el 3 de mayo», «el número de mi mamá es 0991234567», «¿quién cumple este mes?»
   · 📊 Resumen: «resumen de la semana», «resumen del mes»
   Datos nuevos: S.gastos, S.listas, S.personas (prueba: teléfono · Drive: cola → script 1.3.0; con script viejo esperan en el teléfono). */
(function (g) {
  'use strict';
  g.AsisExtra = function (X) {
    var F = g.AsisFechas, MOD = g.AsisMods, esc = X.esc;
    var ctx = { tema: '', t: 0, rec: null, recT: 0 };
    function S() { return X.S(); }
    function asegurar(s) { s = s || S(); if (!s) return; s.gastos = s.gastos || []; s.listas = s.listas || []; s.personas = s.personas || []; s.preguntado = s.preguntado || {}; }
    function hoy0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
    function plata(v) { return '$' + (Math.round(+v * 100) / 100).toFixed(2); }
    function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
    function sinEmoji(t) { return String(t || '').replace(/^[^\wÁÉÍÓÚÑáéíóúñ¿¡]+/, ''); }
    function reciente(ms) { return Date.now() - ctx.t < (ms || 180000); }
    function tema(t) { ctx.tema = t; ctx.t = Date.now(); }

    /* ---------- ✏️ mover / cambiar un recordatorio ---------- */
    var NO_PAL = /^(el|la|los|las|de|del|lo|al|a|para|que|recordatorio|un|una|unos|unas|uno|mi|mis|tu|tus|su|sus|con|por|sin|mas|muy|ya|hoy|ayer|esta|este|ese|esa)$/;
    /* 1.3.4 · búsqueda estricta (palabra completa de 4+ letras) para «ya fui al banco» → «Ir al banco» */
    function buscarRecEstricto(q, hasta, verbo) { var pal = MOD.norm(q).split(' ').filter(function (w) { return w.length >= 3 && !NO_PAL.test(w); }), mejor = null, pts = 0; if (!pal.length) return null;
      S().rec.forEach(function (r) { if (r.hecho) return; var v0 = MOD.norm(sinEmoji(r.texto)).split(' ')[0]; if (verbo && /(ar|er|ir)$/.test(v0) && v0 !== verbo && /^(pagar|comprar|llamar|ir|tomar|sacar|llevar|lavar|mandar|enviar|recoger|visitar|depositar|renovar|estudiar|hacer)$/.test(v0)) return; if (hasta && new Date(r.cuando) > hasta && !r.rep) return; var t = ' ' + MOD.norm(r.texto) + ' ', sc = pal.filter(function (w) { return t.indexOf(' ' + w + ' ') >= 0; }).length; if (sc > pts) { pts = sc; mejor = r; } }); return mejor; }
    function buscarRec(q) {
      var pal = MOD.norm(q).split(' ').filter(function (w) { return w.length > 2 && !NO_PAL.test(w); }), mejor = null, pts = 0;
      if (!pal.length) return null;
      S().rec.forEach(function (r) { if (r.hecho) return; var t = ' ' + MOD.norm(r.texto) + ' ', s = pal.filter(function (w) { return t.indexOf(' ' + w) >= 0 || t.indexOf(' ' + w.slice(0, Math.max(4, w.length - 2))) >= 0; }).length; if (s > pts) { pts = s; mejor = r; } });
      return mejor;
    }
    function mover(r, n0) {
      var oh = F.leer(n0); if (!F.tieneFecha(oh) && !oh.hora) return false;
      var d0 = new Date(r.cuando), antes = { cuando: r.cuando, rep: r.rep };
      if (oh.hora && +oh.hora.slice(0, 2) < 12 && d0.getHours() >= 12 && !/\b(manana|am|madrugada)\b/.test(n0) && +oh.hora.slice(0, 2) + 12 <= 22) oh.hora = F.pad(+oh.hora.slice(0, 2) + 12) + oh.hora.slice(2); /* 1.3.4 · «es a las 6» si era de tarde = 18:00 */
      var nueva = oh.enMin ? F.proxima(oh) : F.proxima(Object.assign({ fecha: oh.fecha || (oh.dsem === undefined && !oh.dmes ? F.iso(d0) : undefined) }, oh), oh.hora || F.pad(d0.getHours()) + ':' + F.pad(d0.getMinutes()));
      if (!oh.hora && !oh.enMin && !oh.fecha && oh.dsem === undefined && !oh.dmes && nueva < new Date()) nueva.setDate(nueva.getDate() + 1);
      r.cuando = nueva.toISOString(); if (oh.rep) r.rep = oh.rep;
      X.guardarRec(r); ctx.rec = r.id; ctx.recT = Date.now(); ctx.antes = { id: r.id, a: antes };
      X.responder('👌 Listo, moví <b>' + esc(sinEmoji(r.texto)) + '</b>: ' + esc(F.bonito(nueva, r.rep)) + '.', 'Listo, lo moví: ' + F.bonito(nueva, r.rep) + '.', [['↩️ Deshacer', 'ext-desmover', null, r.id]], false, 'asiente');
      return true;
    }
    var RE_MOVER = /^(oye )?(cambia|cambiame|mueve|mueveme|pasa|pasame|aplaza|posterga|pospon|adelanta|reprograma|corre|cambiar|mover) (el recordatorio de |el recordatorio |lo de |lo del |la hora de |la hora del |la fecha de |la fecha del )?(.+?) (para el |para la |para las |para |al |a las |a la |a el |a )(.+)$/;
    var RE_MOVER_ESTO = /^(cambialo|cambiala|pasalo|pasala|muevelo|muevela|ponlo|ponla|aplazalo|aplazala|pospon(lo|la|elo|ela)|adelantalo|adelantala|mejor) (para el |para la |para las |para |al |a las |a la |a )?(.+)$/;
    function intentarMover(n) {
      /* 3.7 · «posponla 10 minutos» / «aplázalo una hora»: se suma al horario del último recordatorio */
      var mP = /^(?:pospon(?:lo|la)|aplaza(?:lo|la)|atrasa(?:lo|la)|retrasa(?:lo|la))\s+(?:para\s+|en\s+|otros\s+|otras\s+|dentro de\s+)?(media hora|una hora|\d{1,3}|cinco|diez|quince|veinte|treinta)\s*(minutos?|min|horas?|dias?)?$/.exec(n);
      if (mP && ctx.rec && Date.now() - ctx.recT < 600000) { var rP = S().rec.filter(function (x) { return x.id === ctx.rec && !x.hecho; })[0];
        if (rP) { var NMP = { cinco: 5, diez: 10, quince: 15, veinte: 20, treinta: 30 }, un = mP[2] || '', cant = mP[1] === 'media hora' ? 30 : mP[1] === 'una hora' ? 60 : (+mP[1] || NMP[mP[1]]), minP = mP[1] === 'media hora' || mP[1] === 'una hora' ? cant : cant * (/^hora/.test(un) ? 60 : /^dia/.test(un) ? 1440 : 1), antesP = { cuando: rP.cuando, rep: rP.rep }, baseP = Math.max(new Date(rP.cuando).getTime(), Date.now()), nuevaP = new Date(baseP + minP * 60000);
          rP.cuando = nuevaP.toISOString(); X.guardarRec(rP); ctx.rec = rP.id; ctx.recT = Date.now(); ctx.antes = { id: rP.id, a: antesP };
          X.responder('⏰ Listo, lo pospuse: <b>' + esc(sinEmoji(rP.texto)) + '</b>, ' + esc(F.bonito(nuevaP, rP.rep)) + '.', 'Listo, lo pospuse: ' + F.bonito(nuevaP, rP.rep) + '.', [['↩️ Deshacer', 'ext-desmover', null, rP.id]], false, 'asiente'); return true; } }
      var m = RE_MOVER_ESTO.exec(n);
      if (m && ctx.rec && Date.now() - ctx.recT < 600000) { var r0 = S().rec.filter(function (x) { return x.id === ctx.rec && !x.hecho; })[0]; if (r0 && mover(r0, (m[3] || '') + m[4])) return true; }
      m = RE_MOVER.exec(n); if (!m) return false;
      var r = buscarRec(m[4]); if (!r) return false;
      return mover(r, (m[5] || '') + m[6]);
    }

    /* ---------- 🧵 el hilo ---------- */
    var RE_Y_DIA = /^y (para )?(el |la |en la |por la |pasado )?(manana|hoy|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|\d{1,2}|tarde|noche|semana|esta semana|la semana)( \d{1,2})?( en la (manana|tarde|noche))?$/;
    var RE_Y_HORA = /^y (a las?|como a las?|tipo) (\d{1,2}|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)( (de la )?(manana|tarde|noche))?$/;
    var RE_TAMBIEN = /^(y )?(tambien|y tambien|ademas|igual) (lo de |lo del |el |la |los |las |a |al |que )?(.{2,})$/;
    function hilo(n, texto) {
      if (ctx.tema === 'agenda' && reciente()) {
        if (RE_Y_HORA.test(n)) { X.procesar('que tengo ' + n.replace(/^y /, '')); return true; }
        if (RE_Y_DIA.test(n)) { var r = n.replace(/^y (para )?/, ''); X.procesar(/semana/.test(r) ? 'que tengo esta semana' : 'que tengo ' + r); return true; }
      }
      var mt = RE_TAMBIEN.exec(n);
      if (mt && ctx.rec && Date.now() - ctx.recT < 300000) {
        var base = S().rec.filter(function (x) { return x.id === ctx.rec; })[0]; if (!base) return false;
        var verbo = /^(\S+(ar|er|ir))\b/i.exec(sinEmoji(base.texto)), resto = texto.replace(/^\s*(y\s+)?(tambi[eé]n|y tambi[eé]n|adem[aá]s|igual)\s+(que\s+)?/i, '').trim();
        var oh = F.leer(MOD.norm(resto)), q = X.queTexto(resto) || resto;
        if (verbo && !/^\S+(ar|er|ir)\b/i.test(q)) q = cap(verbo[1].toLowerCase()) + ' ' + q.charAt(0).toLowerCase() + q.slice(1);
        var o = (F.tieneFecha(oh) || oh.hora) ? oh : { fecha: F.iso(new Date(base.cuando)), hora: F.pad(new Date(base.cuando).getHours()) + ':' + F.pad(new Date(base.cuando).getMinutes()), rep: base.rep || undefined };
        if (!F.tieneFecha(oh) && !oh.hora && base.rep) { o = { rep: base.rep, hora: o.hora }; var b0 = new Date(base.cuando); if (base.rep === 'mensual') o.dmes = b0.getDate(); if (base.rep === 'semanal') o.dsem = b0.getDay(); }
        X.crearRecordatorio(q, o, texto); return true;
      }
      return false;
    }
    function alCrear(r) { ctx.rec = r.id; ctx.recT = Date.now(); tema('rec'); }

    /* ---------- 💵 gastos ---------- */
    var CAT = [['comida', '🍽️ Comida', /\b(almuerzo|almorzar|desayuno|merienda|cena|comida|comer|restaurante|cafe|snack|hamburguesa|pizza|pollo|helado|bebida|cola|jugo|pan|panaderia)\b/],
      ['transporte', '🚌 Transporte', /\b(taxi|bus|uber|didi|indriver|pasaje|gasolina|combustible|diesel|parqueadero|peaje|metro|transporte|carrera)\b/],
      ['casa', '🏠 Casa', /\b(super|supermercado|mercado|compras|tienda|viveres|despensa|limpieza|arriendo|alquiler)\b/],
      ['salud', '💊 Salud', /\b(farmacia|medicina|medicinas|pastillas|doctor|medico|consulta|dentista|laboratorio|examen de sangre)\b/],
      ['diversion', '🎉 Diversión', /\b(cine|salida|fiesta|bar|discoteca|juego|netflix|spotify|paseo|viaje)\b/],
      ['ropa', '👕 Ropa', /\b(ropa|zapatos|camisa|pantalon|vestido|zapatillas)\b/],
      ['estudios', '🎓 Estudios', /\b(libro|libros|copias|universidad|colegio|curso|matricula de la u|utiles|pension)\b/]];
    function catDe(t) { var n = MOD.norm(t); for (var i = 0; i < CAT.length; i++) if (CAT[i][2].test(n)) return CAT[i][0]; return 'otros'; }
    function catNom(c) { for (var i = 0; i < CAT.length; i++) if (CAT[i][0] === c) return CAT[i][1]; return '📦 Otros'; }
    var MOD_PAL = /\b(luz|agua|internet|telefono|celular|plan|cable|tv cable|gas|aceite|matricula|soat|seguro|carro|auto|moto|llantas|frenos|mantenimiento|taller|revision|deber|tarea|prueba|examen)\b/;
    function leerValor(texto) {
      var m = /\$\s*(\d{1,7}(?:[.,]\d{1,2})?)|(\d{1,7}(?:[.,]\d{1,2})?)\s*(?:d[oó]lares?|usd|\$|ctvs|centavos)?/i.exec(texto);
      if (m) { var s = (m[1] || m[2]).replace(',', '.'); var v = +s; if (/centavos|ctvs/i.test(m[0]) && !/[.,]/.test(s)) v = v / 100; return isNaN(v) ? null : v; }
      var v2 = MOD.L.dinero(texto); return v2 == null ? null : v2;
    }
    var RE_GASTO = /^(oye )?(anota que )?(hoy |ayer |antier |anteayer )?(gaste|me gaste|he gastado|pague|compre|invirti|invertí|di) (\$ ?)?(\d|un |una |uno |dos |tres |cuatro |cinco |seis |siete |ocho |nueve |diez |once |doce |quince |veinte |treinta |cuarenta |cincuenta |cien |mil )/;
    function gastar(texto, n) {
      if (!RE_GASTO.test(n) || MOD_PAL.test(n)) return false;
      var v = /\d/.test(texto) ? leerValor(texto.replace(/^\D*?(?=\$|\d)/, '')) : null;
      if (v == null) { var mw = /^(?:oye )?(?:anota que )?(?:hoy |ayer |antier |anteayer )?\S+(?: \S+)?? ((?:\S+ ){0,4}?)(dolares?|usd|en|de|por|para)\b/.exec(n.replace(/^(me gaste|he gastado)/, 'gaste')); if (mw) v = MOD.L.numero(mw[1]); }
      if (v == null || v <= 0) return false;
      var que = n.replace(RE_GASTO, '').replace(/^\S*\s*/, '').replace(/^(\d+\s*)?(dolares?|usd|centavos|ctvs)\s*/, '').replace(/^(con \S+ (centavos)?\s*)/, '').replace(/^((en|de|por|para|un|una|el|la|los|las)\s+)+/, '').replace(/\b(hoy|ayer|antier|anteayer)\b/g, '').replace(/\s+/g, ' ').trim();
      if (/^(\d|dolar|usd)/.test(que)) que = que.replace(/^[\d\s]+(dolares?|usd)?\s*/, '').replace(/^((en|de|por|para|un|una|el|la|los|las)\s+)+/, '');
      var qo = /(?:d[oó]lares?|usd|\$|\d|centavos)\s*(?:en|de|por|para)\s+(?:(?:un|una|unos|unas|el|la|los|las|mi|mis)\s+)*(.+?)\s*(?:\b(?:hoy|ayer|antier|anteayer)\b)?[.!¡]*$/i.exec(texto); if (qo && qo[1].length > 1) que = qo[1].trim();
      var d = new Date(); if (/\b(ayer)\b/.test(n)) d.setDate(d.getDate() - 1); if (/\b(antier|anteayer)\b/.test(n)) d.setDate(d.getDate() - 2);
      var o = { id: X.nid(), fecha: F.iso(d), valor: Math.round(v * 100) / 100, que: que.slice(0, 80), cat: catDe(que), creado: Date.now() };
      X.grabarX('gasto', 'guardar', o);
      var sem = sumar(desde(7)), html = '💵 Anoté <b>' + plata(o.valor) + '</b>' + (o.que ? ' en ' + esc(o.que) : '') + ' <small>(' + catNom(o.cat) + (/\b(ayer|antier|anteayer)\b/.test(n) ? ' · ' + (d.getDate()) + '/' + (d.getMonth() + 1) : '') + ')</small>.<br><small>Esta semana llevas ' + plata(sem.total) + '.</small>';
      tema('gastos'); X.responder(html, 'Anoté ' + o.valor + ' dólares' + (o.que ? ' en ' + o.que : '') + '.', [['↩️ Deshacer', 'ext-borrar-gasto', null, o.id], ['💵 Mis gastos', 'rapido', null, 'mis gastos']], false, 'asiente');
      return true;
    }
    function desde(dias, mesPasado) { var a = hoy0(), b = null; if (dias === 'mes') a.setDate(1); else if (dias === 'mesPasado') { a.setDate(1); b = new Date(a); a.setMonth(a.getMonth() - 1); } else if (dias === 'hoy') {} else if (dias === 'ayer') { a.setDate(a.getDate() - 1); b = hoy0(); } else if (dias === 'semana') { var dw = (a.getDay() + 6) % 7; a.setDate(a.getDate() - dw); } else a.setDate(a.getDate() - (dias - 1)); var A = F.iso(a), B = b ? F.iso(b) : '9999'; return (S().gastos || []).filter(function (x) { return x.fecha >= A && x.fecha < B; }); }
    function sumar(L) { var t = 0, c = {}; L.forEach(function (x) { t += +x.valor || 0; c[x.cat] = (c[x.cat] || 0) + (+x.valor || 0); }); return { total: Math.round(t * 100) / 100, cat: c, n: L.length }; }
    function periodo(n) { return /\bhoy\b/.test(n) ? ['hoy', 'Hoy'] : /\bayer\b/.test(n) ? ['ayer', 'Ayer'] : /\bmes pasado\b/.test(n) ? ['mesPasado', 'El mes pasado'] : /\b(semana|semanal)\b/.test(n) ? ['semana', 'Esta semana'] : ['mes', 'Este mes']; }
    var RE_Q_GASTO = /\b(cuanto|que tanto|en que|en que se me va|donde) (he |llevo |e )?(gaste|gastado|gasto|gastos|llevo gastado|se me va la plata|se me va el dinero)\b|^(mis gastos|ver mis gastos|gastos|cuanto llevo gastado|resumen de gastos|mis gastos del mes)\b|\b(en que gasto mas|en que gaste mas)\b/;
    function consultarGasto(n) {
      if (!RE_Q_GASTO.test(n) || MOD_PAL.test(n)) return false;
      var p = periodo(n), L = desde(p[0]), s = sumar(L); tema('gastos');
      var catQ = null; CAT.forEach(function (c) { if (c[2].test(n) || new RegExp('\\b' + c[0]).test(n)) catQ = c[0]; });
      if (!s.n) { X.responder('💵 ' + p[1] + ' no tienes gastos anotados. Dime, por ejemplo: «gasté 5 dólares en almuerzo».', p[1] + ' no tienes gastos anotados.', null, false, 'asiente'); return true; }
      if (catQ) { var vq = Math.round((s.cat[catQ] || 0) * 100) / 100; X.responder('💵 ' + p[1] + ' en ' + catNom(catQ) + ': <b>' + plata(vq) + '</b> de ' + plata(s.total) + '.', p[1] + ' en ' + catNom(catQ).replace(/^\S+ /, '') + ' llevas ' + vq + ' dólares.', null, false, 'asiente'); return true; }
      var cats = Object.keys(s.cat).sort(function (a, b) { return s.cat[b] - s.cat[a]; }), top = cats[0];
      var html = '💵 ' + p[1] + ' llevas <b>' + plata(s.total) + '</b> (' + s.n + (s.n === 1 ? ' gasto' : ' gastos') + '):<ul class="lst">' + cats.map(function (c) { var pc = s.total ? Math.round(s.cat[c] / s.total * 100) : 0; return '<li>' + catNom(c) + ' · <b>' + plata(s.cat[c]) + '</b> <small>(' + pc + '%)</small></li>'; }).join('') + '</ul>';
      var ult = L.slice().sort(function (a, b) { return b.creado - a.creado; }).slice(0, 5);
      html += '<small>Últimos: ' + ult.map(function (x) { return plata(x.valor) + ' ' + esc(x.que || catNom(x.cat).replace(/^\S+ /, '').toLowerCase()) + ' <button type="button" class="mini" data-a="ext-borrar-gasto" data-x="' + x.id + '">🗑️</button>'; }).join(' · ') + '</small>';
      X.responder(html, p[1] + ' llevas ' + s.total + ' dólares. En lo que más gastas es ' + catNom(top).replace(/^\S+ /, '').toLowerCase() + ', con ' + (Math.round(s.cat[top] * 100) / 100) + ' dólares.', null, false, 'asiente');
      return true;
    }

    /* ---------- 🛒 listas ---------- */
    function nomLista(n) { var m = /\blista (de |del |para (el |la )?)(compras?|super|supermercado|mercado|tareas|pendientes|la casa|casa|farmacia|viaje|[a-z]+)\b/.exec(n); if (!m) return 'compras'; var x = m[3]; return /^(compras?|super|supermercado|mercado)$/.test(x) ? 'compras' : x === 'la casa' ? 'casa' : x; }
    function itemsDe(lista, todos) { return (S().listas || []).filter(function (x) { return x.lista === lista && (todos || !x.hecho); }); }
    function partir(t) { return t.split(/\s*(?:,|;|\by\b|\btambien\b|\bademas\b)\s*/i).map(function (x) { return x.replace(/^(un|una|unos|unas|el|la|los|las|de|del)\s+/i, '').replace(/[.¡!¿?]+$/, '').trim(); }).filter(function (x) { return x && x.length > 1 && !/^(a la lista|la lista|lista)$/i.test(x); }); }
    var RE_AGREGAR = /^(oye )?(agrega|agregame|anade|anademe|pon|ponme|mete|suma|apunta|anota|incluye) (en la lista( de \w+| del \w+)?:? )?(.+?)( (a|en) (la|mi) lista( de [a-z ]+| del [a-z]+| para [a-z ]+)?)?$/;
    /* 1.7.0 · 📲 mandar la lista por WhatsApp */
    function textoLista(ln) { ln = ln || ctx.lista || 'compras'; var L = itemsDe(ln); return '🛒 Lista de ' + ln + ':\n' + (L.length ? L.map(function (x) { return '• ' + x.item; }).join('\n') : '(vacía)'); }
    X.textoLista = textoLista;
    function lista(texto, n) {
      var m;
      if (/^(manda|mandame|envia|enviame|comparte|compartir|pasa|pasame|reenvia)( mi| la)? lista( de [a-z ]+?)?( por| al| a)? (whatsapp|wasap|guasap|whats)$/.test(n)) { var lw = nomLista(n), Lw = itemsDe(lw); tema('lista');
        if (!Lw.length) { X.responder('🛒 Tu lista de ' + esc(lw) + ' está vacía.', 'Tu lista está vacía.', null, false, 'asiente'); return true; }
        X.responder('📲 Listo, toca el botón para mandar tu lista de ' + esc(lw) + ' (' + Lw.length + (Lw.length === 1 ? ' cosa' : ' cosas') + ') por WhatsApp.', 'Toca el botón para mandarla por WhatsApp.', [['📲 Enviar por WhatsApp', 'wa-lista', 'https://wa.me/?text=' + encodeURIComponent(textoLista(lw))]], false, 'asiente'); return true; }
      if (/\blista\b/.test(n) && (m = RE_AGREGAR.exec(n)) && (m[3] || m[5])) {
        var ln = nomLista(n), raw = texto.replace(/^\s*(oye\s+)?\S+\s+(en la lista( de \S+| del \S+)?:?\s*)?/i, '').replace(/\s+(a|en)\s+(la|mi)\s+lista.*$/i, ''), its = partir(raw);
        if (!its.length) return false;
        var ya = itemsDe(ln).map(function (x) { return MOD.norm(x.item); }), nuevos = [];
        its.forEach(function (it) { if (ya.indexOf(MOD.norm(it)) >= 0) return; var o = { id: X.nid(), lista: ln, item: cap(it.slice(0, 60)), hecho: false, creado: Date.now() }; X.grabarX('lista', 'guardar', o); nuevos.push(o.item); });
        var tot = itemsDe(ln).length; tema('lista'); ctx.lista = ln;
        X.responder(nuevos.length ? '🛒 Agregué <b>' + nuevos.map(esc).join(', ') + '</b> a tu lista de ' + esc(ln) + '. Tienes ' + tot + (tot === 1 ? ' cosa.' : ' cosas.') : '🛒 Eso ya estaba en tu lista de ' + esc(ln) + '.', nuevos.length ? 'Agregué ' + nuevos.join(', ') + ' a tu lista.' : 'Ya estaba en tu lista.', [['🛒 Ver lista', 'rapido', null, 'mi lista de ' + ln]], false, 'asiente');
        return true;
      }
      if (/^(que me falta (comprar|por comprar)|que tengo que comprar|que hay que comprar|que debo comprar|(ver |lee |dime |muestrame )?(mi |la )?lista( de [a-z ]+| del [a-z]+)?|mis listas|que hay en (mi |la )?lista( de [a-z ]+)?|que tengo en (mi |la )?lista( de [a-z ]+)?)$/.test(n)) {
        var ln2 = /^mis listas$/.test(n) ? null : nomLista(n), L;
        if (!ln2) { var nombres = {}; (S().listas || []).forEach(function (x) { if (!x.hecho) nombres[x.lista] = (nombres[x.lista] || 0) + 1; }); var ks = Object.keys(nombres);
          X.responder(ks.length ? '🗒️ Tus listas:<ul class="lst">' + ks.map(function (k) { return '<li>' + esc(cap(k)) + ' · ' + nombres[k] + '</li>'; }).join('') + '</ul>' : '🗒️ No tienes listas. Dime «agrega leche a la lista».', ks.length ? 'Tienes ' + ks.length + ' listas.' : 'No tienes listas.'); tema('lista'); return true; }
        L = itemsDe(ln2); tema('lista'); ctx.lista = ln2;
        if (!L.length) { X.responder('🛒 Tu lista de ' + esc(ln2) + ' está vacía. Dime, por ejemplo: «agrega leche y pan a la lista».', 'Tu lista de ' + ln2 + ' está vacía.', null, false, 'asiente'); return true; }
        X.responder('🛒 Tu lista de ' + esc(ln2) + ':<ul class="lst">' + L.map(function (x) { return '<li><button type="button" class="mini" data-a="ext-tachar" data-x="' + x.id + '">⬜</button> ' + esc(x.item) + '</li>'; }).join('') + '</ul><small>Toca ⬜ o dime «ya compré…».</small>',
          'En tu lista de ' + ln2 + ' tienes: ' + L.map(function (x) { return x.item; }).join(', ') + '.', [['📲 Enviar por WhatsApp', 'wa-lista', 'https://wa.me/?text=' + encodeURIComponent(textoLista(ln2))], ['🗑️ Vaciar lista', 'ext-vaciar', null, ln2]], false, 'asiente');
        return true;
      }
      if ((m = /^(ya )?(compre|tacha|tachame|quita|quitame|borra|saca|ya tengo|ya consegui)( de la lista)? (el |la |los |las |un |una |unos |unas )?(.{2,}?)( de la lista( de [a-z ]+)?)?$/.exec(n))) {
        var q = m[5], ln3 = /\blista\b/.test(n) ? nomLista(n) : null, hechos = [];
        var cand = (S().listas || []).filter(function (x) { return !x.hecho && (!ln3 || x.lista === ln3); });
        if (!cand.length) return false;
        partir(q).forEach(function (w) { var nw = MOD.norm(w); cand.forEach(function (x) { if (x.hecho) return; var ni = MOD.norm(x.item); if (ni === nw || ni.indexOf(nw) >= 0 || nw.indexOf(ni) >= 0 || (nw.length > 4 && ni.indexOf(nw.slice(0, -1)) >= 0)) { x.hecho = true; X.grabarX('lista', 'guardar', x); hechos.push(x.item); } }); });
        if (!hechos.length) return false;
        var quedan = itemsDe(cand[0].lista).length; tema('lista');
        X.responder('✅ Taché <b>' + hechos.map(esc).join(', ') + '</b>. ' + (quedan ? 'Te faltan ' + quedan + '.' : '¡Lista completa! 🎉'), 'Listo. ' + (quedan ? 'Te faltan ' + quedan + '.' : 'Lista completa.'), null, false, quedan ? 'asiente' : 'celebra');
        return true;
      }
      if ((m = /^(borra|vacia|limpia|elimina) (toda )?(la |mi )?lista( de [a-z ]+| del [a-z]+)?$/.exec(n))) { vaciar(nomLista(n)); return true; }
      return false;
    }
    function vaciar(ln) { var L = (S().listas || []).filter(function (x) { return x.lista === ln; }); L.forEach(function (x) { X.grabarX('lista', 'borrar', { id: x.id }); }); X.responder('🧹 Vacié tu lista de ' + esc(ln) + (L.length ? ' (' + L.length + ')' : '') + '.', 'Listo, vacié la lista.', null, false, 'asiente'); }

    /* ---------- 🎂 personas ---------- */
    var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    function persona(nom) { var q = MOD.norm(nom).replace(/^(mi|mis|el|la|a|de)\s+/, ''); return (S().personas || []).filter(function (p) { var x = MOD.norm(p.nombre).replace(/^(mi|mis|el|la)\s+/, ''); return x === q || (q.length > 3 && (x.indexOf(q) === 0 || q.indexOf(x) === 0)); })[0]; }
    function nomBonito(nom) { var t = String(nom).trim().replace(/[.,;!?¡¿]+$/, ''); return /^(mi|mis)\s/i.test(t) ? t.toLowerCase() : t.replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
    function deNom(nom) { return 'de ' + String(nom).replace(/^mis /i, 'tus ').replace(/^mi /i, 'tu '); } /* 1.7.0 · «de tu mamá» */
    function leerCumple(n) { var m = /\b(\d{1,2}|primero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veinti\w+|treinta( y uno)?) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/.exec(n) || /\b(\d{1,2})[\/-](\d{1,2})\b/.exec(n);
      if (!m) return null; var d, mes; if (m[3]) { d = /^\d/.test(m[1]) ? +m[1] : (MOD.L.numero(m[1]) || (m[1] === 'primero' ? 1 : null)); mes = MES.indexOf(m[3]) + 1; } else { d = +m[1]; mes = +m[2]; }
      if (!(d >= 1 && d <= 31 && mes >= 1 && mes <= 12)) return null; return F.pad(mes) + '-' + F.pad(d); }
    function proxCumple(p) { if (!p.cumple) return null; var h = hoy0(), mm = +p.cumple.slice(0, 2), dd = +p.cumple.slice(3), fd = function (y) { var x = new Date(y, mm - 1, dd); if (mm === 2 && dd === 29 && x.getMonth() !== 1) x = new Date(y, 1, 28); return x; }, d = fd(h.getFullYear()); if (d < h) d = fd(h.getFullYear() + 1); return d; } /* 3.7 · el 29 de febrero, en años normales, cae el 28 */
    function cuanto(d) { var k = Math.round((d - hoy0()) / 86400000); return k === 0 ? 'hoy' : k === 1 ? 'mañana' : 'en ' + k + ' días'; }
    function waLink(p) { var tel = String(p.tel || '').replace(/\D/g, ''); if (/^0\d{9}$/.test(tel)) tel = '593' + tel.slice(1); var msg = '¡Feliz cumpleaños' + (/^mi /i.test(p.nombre) ? '' : ', ' + p.nombre.split(' ')[0]) + '! 🎂🎉 Que tengas un día lleno de bendiciones.'; return 'https://wa.me/' + (tel || '') + '?text=' + encodeURIComponent(msg); }
    function guardarPersona(nom, campos) { var p = persona(nom), nuevo = !p; p = Object.assign({}, p || { id: X.nid(), nombre: nomBonito(nom), creado: Date.now() }, campos); X.grabarX('persona', 'guardar', p); return { p: p, nuevo: nuevo }; }
    function personas(texto, n) {
      var m;
      /* «el cumpleaños de mi mamá es el 3 de mayo» · «mi mamá cumple (años) el 3 de mayo» */
      var mC0 = (function () { var q = /^\s*(?:recu[eé]rdame\s+)?(?:el\s+)?(.{3,30}?)\s+(?:es|cae)\s+(?:el\s+)?(?:cumplea[ñn]os|cumple)\s+(?:de|del)\s+(.{2,40})$/i.exec(texto); return q && leerCumple(' ' + MOD.norm(q[1]) + ' ') ? q : null; })(), mA = !mC0 && /^\s*(?:el\s+)?(?:cumplea[ñn]os|cumple)\s+(?:de|del)\s+(.+?)\s+(?:es|ser[aá]|cae)\s+(.+)$/i.exec(texto), mB = !mC0 && !mA && /^\s*(?!qui[eé]n|cu[aá]ndo|qu[eé])(.{2,40}?)\s+(?:cumple(?:\s+a[ñn]os)?|naci[oó]|est[aá] de cumplea[ñn]os)\s+(.+)$/i.exec(texto);
      if (mC0) mA = [mC0[0], mC0[2], mC0[1]]; /* 3.7 · «el 29 de febrero es el cumple de mi hija» */
      var c = (mA || mB) ? leerCumple(' ' + MOD.norm((mA || mB)[2]) + ' ') : null;
      if (c && !/[¿?]/.test(texto)) {
        var nomTxt = (mA || mB)[1].replace(/^(el|la)\s+(?=mi\s)/i, '');
        var r = guardarPersona(nomTxt, { cumple: c }), d = proxCumple(r.p); tema('personas');
        X.responder('🎂 Guardé el cumpleaños ' + esc(deNom(r.p.nombre)) + ': <b>' + d.getDate() + ' de ' + MES[d.getMonth()] + '</b> (' + cuanto(d) + '). Ese día te aviso' + (r.p.tel ? ' y te dejo listo el mensaje de WhatsApp.' : '. Si me dices su número, te dejo listo el WhatsApp.'), 'Guardé el cumpleaños. Ese día te aviso.', [['↩️ Deshacer', 'ext-borrar-persona', null, r.nuevo ? r.p.id : '']].filter(function (b) { return b[3]; }), false, 'celebra');
        return true;
      }
      /* «el número de mi mamá es 0991234567» */
      if ((m = /^(el )?(numero|telefono|celular|whatsapp|cel) (de |del )(.+?) (es )?((\+?\d[\d ]{6,16}\d))$/.exec(n))) {
        var nt = texto.replace(/^.*?\b(?:n[uú]mero|tel[eé]fono|celular|whatsapp|cel)\s+(?:de|del)\s+(.+?)\s+(?:es\s+)?\+?[\d ]{7,}\s*$/i, '$1'), tel = m[6].replace(/\D/g, '');
        var r2 = guardarPersona(nt, { tel: tel }); tema('personas');
        X.responder('📇 Guardé el número ' + esc(deNom(r2.p.nombre)) + ': <b>' + esc(tel) + '</b>.', 'Guardé el número.', [['💬 WhatsApp', 'wa', 'https://wa.me/' + (tel.length === 10 && tel.charAt(0) === '0' ? '593' + tel.slice(1) : tel)]], false, 'asiente');
        return true;
      }
      /* «¿cuándo es el cumpleaños de mi mamá?» */
      if ((m = /^(y )?(cuando|que dia) (es|cae|sera) (el )?(cumpleanos|cumple) (de |del )(.+)$/.exec(n)) || (m = /^(y )?(cuando|que dia) (cumple) (anos )?(.+)$/.exec(n))) {
        var q = m[7] || m[5], p = persona(q); tema('personas');
        if (!p || !p.cumple) { X.responder('🎂 No tengo el cumpleaños ' + esc(deNom(nomBonito(texto.replace(/^.*?\b(?:de|del|cumple(?:\s+a[ñn]os)?)\s+(.+?)[?¿.!]*$/i, '$1')))) + '. Dime, por ejemplo: «el cumpleaños de mi mamá es el 3 de mayo».', 'No lo tengo. Dímelo y lo guardo.', null, false, 'piensa'); return true; }
        var d2 = proxCumple(p); X.responder('🎂 El cumpleaños ' + esc(deNom(p.nombre)) + ' es el <b>' + d2.getDate() + ' de ' + MES[d2.getMonth()] + '</b> (' + cuanto(d2) + ').', 'El cumpleaños ' + deNom(p.nombre) + ' es el ' + d2.getDate() + ' de ' + MES[d2.getMonth()] + ', ' + cuanto(d2) + '.', p.tel ? [['💬 WhatsApp', 'wa', waLink(p)]] : null, false, 'asiente'); return true;
      }
      /* «¿cuál es el número de mi mamá?» */
      if ((m = /^(cual es |dame |dime )?(el )?(numero|telefono|celular|whatsapp) (de |del )(.+)$/.exec(n)) && !/\d{6}/.test(n)) {
        var p2 = persona(m[5]); if (!p2 || !p2.tel) return false; tema('personas');
        X.responder('📇 El número ' + esc(deNom(p2.nombre)) + ' es <b>' + esc(p2.tel) + '</b>.', 'El número es ' + p2.tel.split('').join(' '), [['📞 Llamar', 'tel', 'tel:' + p2.tel], ['💬 WhatsApp', 'wa', 'https://wa.me/' + (p2.tel.length === 10 && p2.tel.charAt(0) === '0' ? '593' + p2.tel.slice(1) : p2.tel)]], false, 'asiente'); return true;
      }
      /* «¿quién cumple (años) este mes / pronto?» · «próximos cumpleaños» · «mis personas» */
      if (/^(quien|quienes) (cumple|cumplen)|^(proximos|siguientes) (cumpleanos|cumples)|^(mis )?(cumpleanos|cumples)$|^mis (personas|contactos)$|^(que )?cumpleanos (hay|vienen|tengo)/.test(n)) {
        var mes = /\b(este mes|del mes)\b/.test(n), L = (S().personas || []).filter(function (p) { return p.cumple; }).map(function (p) { return { p: p, d: proxCumple(p) }; }).sort(function (a, b) { return a.d - b.d; });
        if (mes) L = L.filter(function (x) { return x.d.getMonth() === new Date().getMonth() && x.d.getFullYear() === new Date().getFullYear(); }); else L = L.slice(0, 6);
        tema('personas');
        if (!L.length) { X.responder('🎂 ' + (mes ? 'Este mes nadie cumple años (de los que me dijiste).' : 'No tengo cumpleaños guardados.') + ' Dime, por ejemplo: «el cumpleaños de Ana es el 15 de junio».', mes ? 'Este mes nadie cumple años.' : 'No tengo cumpleaños guardados.', null, false, 'asiente'); return true; }
        X.responder('🎂 ' + (mes ? 'Este mes cumplen:' : 'Próximos cumpleaños:') + '<ul class="lst">' + L.map(function (x) { return '<li><b>' + x.d.getDate() + ' de ' + MES[x.d.getMonth()] + '</b> · ' + esc(x.p.nombre) + ' <small>(' + cuanto(x.d) + ')</small></li>'; }).join('') + '</ul>',
          (mes ? 'Este mes cumplen: ' : 'Los próximos cumpleaños son: ') + L.slice(0, 4).map(function (x) { return x.p.nombre + ', el ' + x.d.getDate() + ' de ' + MES[x.d.getMonth()]; }).join('; ') + '.', null, false, 'asiente');
        return true;
      }
      return false;
    }
    /* cumpleaños dentro de la agenda del día (08:00) */
    function delDia(dia) { var k = F.pad(dia.getMonth() + 1) + '-' + F.pad(dia.getDate()), m1 = new Date(dia); m1.setDate(m1.getDate() + 1); var k1 = F.pad(m1.getMonth() + 1) + '-' + F.pad(m1.getDate());
      return (S().personas || []).filter(function (p) { return p.cumple === k; }).map(function (p) { return { r: { id: 'cum-' + p.id, texto: '🎂 Cumpleaños ' + deNom(p.nombre), cumple: 1, persona: p.id }, hora: '08:00' }; })
        .concat((S().personas || []).filter(function (p) { return p.cumple === k1; }).map(function (p) { return { r: { id: 'cumv-' + p.id, texto: '🎁 Mañana es el cumpleaños ' + deNom(p.nombre), cumpleV: 1, persona: p.id }, hora: '19:00' }; })); } /* 1.8.0 · también la víspera */
    function botonesAviso(r) { var p = (S().personas || []).filter(function (x) { return x.id === r.persona; })[0]; return p ? [['💬 Felicitar por WhatsApp', 'wa', waLink(p)]] : null; }
    function proximosCumple(dias) { return (S().personas || []).filter(function (p) { return p.cumple; }).map(function (p) { return { p: p, d: proxCumple(p) }; }).filter(function (x) { var k = Math.round((x.d - hoy0()) / 86400000); return k >= 1 && k <= dias; }).sort(function (a, b) { return a.d - b.d; }); }

    /* ---------- 📊 resumen ---------- */
    function resumen(n) {
      if (!/^(dame (un |el )?)?(resumen|balance|como me fue|como me va|como voy)( de| del| en| esta| este)?( la| el)? ?(semana|mes|semanal|mensual|dia|hoy)?$/.test(n) && !/^(resumen|balance) (semanal|mensual|de la semana|del mes)$/.test(n)) return false;
      var mes = /\b(mes|mensual)\b/.test(n), p = mes ? ['mes', 'este mes'] : ['semana', 'esta semana'], g0 = sumar(desde(p[0])), parts = [], voz = [];
      var proxDias = mes ? 30 : 7, nAg = 0; for (var i = 0; i < proxDias; i++) { var d = hoy0(); d.setDate(d.getDate() + i); nAg += X.delDia(d).filter(function (x) { return !x.r.rutina; }).length; }
      if (g0.n) { var top = Object.keys(g0.cat).sort(function (a, b) { return g0.cat[b] - g0.cat[a]; })[0]; parts.push('💵 Gastaste <b>' + plata(g0.total) + '</b> ' + p[1] + '; lo que más: ' + catNom(top) + ' (' + plata(g0.cat[top]) + ').'); voz.push('Gastaste ' + g0.total + ' dólares ' + p[1]); }
      else parts.push('💵 ' + cap(p[1]) + ' no anotaste gastos.');
      parts.push('📅 En los próximos ' + proxDias + ' días tienes <b>' + nAg + '</b> ' + (nAg === 1 ? 'cosa' : 'cosas') + ' en tu agenda.'); voz.push('Tienes ' + nAg + ' cosas en los próximos ' + proxDias + ' días');
      try { var at = MOD.atrasados(S()); if (at.length) { parts.push('⚠️ Pendiente: ' + at.slice(0, 2).map(function (x) { return esc(sinEmoji(x.texto)); }).join(' · ')); voz.push('Ojo con ' + sinEmoji(at[0].texto)); } } catch (e) {}
      var vj = viejos(); if (vj.length) parts.push('⏳ Sin marcar de días pasados: ' + vj.length + '.');
      var lc = itemsDe('compras').length; if (lc) parts.push('🛒 En tu lista de compras: ' + lc + '.');
      var pc = proximosCumple(mes ? 30 : 7); if (pc.length) { parts.push('🎂 Cumpleaños: ' + pc.slice(0, 3).map(function (x) { return esc(x.p.nombre) + ' (' + cuanto(x.d) + ')'; }).join(' · ')); voz.push('Cumple años ' + pc[0].p.nombre + ' ' + cuanto(pc[0].d)); }
      var nn = (S().notas || []).filter(function (x) { return x.fecha >= hoy0().getTime() - (mes ? 30 : 7) * 86400000; }).length; if (nn) parts.push('📝 Notas nuevas: ' + nn + '.');
      tema('resumen'); X.responder('📊 <b>Resumen de ' + (mes ? 'tu mes' : 'tu semana') + '</b><ul class="lst">' + parts.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>', voz.join('. ') + '.', [['💵 Mis gastos', 'rapido', null, mes ? 'mis gastos' : 'cuanto gaste esta semana'], ['📅 Mi semana', 'rapido', null, 'que tengo esta semana']], false, 'asiente');
      return true;
    }

    /* ---------- ⏳ pendientes de días pasados («¿Ya lo hiciste?») ---------- */
    function viejos() { var h = hoy0().getTime(), lim = h - 14 * 86400000; return (S().rec || []).filter(function (r) { var t = new Date(r.cuando).getTime(); return !r.hecho && !r.rep && t < h && t >= lim; }).sort(function (a, b) { return new Date(b.cuando) - new Date(a.cuando); }); }
    function preguntarViejo() {
      var s = S(); asegurar(s); var k = F.iso(new Date()), L = viejos().filter(function (r) { return s.preguntado[r.id] !== k; }); if (!L.length) return false;
      var r = L[0]; s.preguntado[r.id] = k; Object.keys(s.preguntado).forEach(function (id) { if (!s.rec.some(function (x) { return x.id === id; })) delete s.preguntado[id]; }); X.guardar();
      var d = new Date(r.cuando), dn = Math.round((hoy0() - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
      X.decir('⏳ ' + (dn === 1 ? 'Ayer' : 'Hace ' + dn + ' días') + ' tenías <b>' + esc(sinEmoji(r.texto)) + '</b>. ¿Ya lo hiciste?' + (L.length > 1 ? '<br><small>Y ' + (L.length - 1) + ' más sin marcar.</small>' : ''), null,
        [['✅ Ya lo hice', 'hecho', null, r.id], ['⏰ Pásalo a mañana', 'ext-manana', null, r.id], ['🗑️ Bórralo', 'borrar', null, r.id]]);
      return true;
    }

    /* ---------- 1.3.2 · tu rutina: «¿cómo sabes que me levanto a las 6?» · «me levanto a las 7» · «ya no me despiertes» ---------- */
    var RUT = { levanta: ['levantarte', 'todos los días', /levant|despert|madrug/], entra: ['entrar al trabajo', 'de lunes a viernes', /\b(entr[oa]r?|entrada|llego)\b.*\btrabajo|\bentro\b/], sale: ['salir del trabajo', 'de lunes a viernes', /\b(sal(go|ir|ida))\b/] };
    function cual(n) { for (var k in RUT) if (RUT[k][2].test(n)) return k; return null; }
    function rutina(texto, n) {
      var c = X.S().cfg, k;
      if (/\b(como (asi )?|por que |porque |de donde )(sabes|recuerdas|te acuerdas|me recuerdas|tienes|sacaste|me avisas)\b|\bquien te (dijo|lo dijo)\b/.test(n)) {
        k = cual(n);
        if (k) { var h = c[k]; X.responder(h ? '🙂 Me lo dijiste al crearme: ' + RUT[k][0] + ' a las <b>' + esc(h) + '</b> ' + RUT[k][1] + '.<br><small>¿Cambió? Dime «' + (k === 'levanta' ? 'me levanto a las 7' : k === 'entra' ? 'entro al trabajo a las 9' : 'salgo del trabajo a las 6') + '» o «ya no me recuerdes ' + RUT[k][0].replace(/^levantarte$/, 'levantarme').replace(/^entrar/, 'entrar').replace(/^salir/, 'salir') + '».</small>' : 'No tengo esa hora anotada.', 'Me lo dijiste al crearme' + (h ? ': ' + RUT[k][0] + ' a las ' + h : '') + '. Si cambió, dímelo.', null, false, 'asiente'); tema('rutina'); return true; }
        X.responder('🙂 Todo lo que sé me lo contaste tú: al crearme, en mis preguntas o cuando me enseñas. Se guarda solo en ' + (X.modo() === 'drive' ? 'tu Google Drive' : 'este teléfono') + '. Dime «qué te enseñé» para verlo.', 'Todo lo que sé me lo contaste tú.', null, false, 'asiente'); return true;
      }
      if ((k = cual(n)) && /\b(ya no|no) (me )?(recuerdes|avises|despiertes|levantes)\b/.test(n)) { var o0 = {}; o0[k] = ''; X.setCfg(o0); X.responder('👌 Listo, ya no te recuerdo ' + RUT[k][0] + '.', 'Listo, ya no te lo recuerdo.', null, false, 'asiente'); return true; }
      if ((k = cual(n)) && /^(ahora |desde hoy |desde manana |mejor )?(me levanto|me despierto|levantarme|despertarme|entro|salgo|cambia|cambiame|mi hora de|pon|ponme|despiertame|levantame)\b/.test(n) && !/\b(recuerdame|avisame)\b/.test(n)) {
        var hh = F.leer(n).hora; if (!hh) return false;
        if (k === 'levanta' && +hh.slice(0, 2) >= 12 && !/\b(tarde|noche|pm)\b/.test(n)) hh = F.pad(+hh.slice(0, 2) - 12) + hh.slice(2);
        var o1 = {}; o1[k] = hh; X.setCfg(o1);
        X.responder('⏰ Perfecto, ahora te recuerdo ' + RUT[k][0] + ' a las <b>' + hh + '</b> ' + RUT[k][1] + '.', 'Perfecto, ' + RUT[k][0] + ' a las ' + hh + '.', null, false, 'celebra'); return true;
      }
      return false;
    }
    /* «¿cuál es la primera cosa que te enseñé?» */
    function ensenado(n) {
      var m = /\b(primera|primer|segunda|segundo|tercera|tercer|cuarta|quinta|ultima|ultimo)\b.*\b(te ensene|me ensenaste|aprendiste)\b/.exec(n); if (!m) return false;
      var L = (X.S().ense || []).slice().sort(function (a, b) { return String(a.creado).localeCompare(String(b.creado)); }), pos = { primera: 0, primer: 0, segunda: 1, segundo: 1, tercera: 2, tercer: 2, cuarta: 3, quinta: 4 }[m[1]], e = /^ultim/.test(m[1]) ? L[L.length - 1] : L[pos];
      if (!L.length) { X.responder('🧠 Todavía no me enseñas nada. Dime, por ejemplo: «enséñate: el wifi es Casa2025».', 'Todavía no me enseñas nada.'); return true; }
      if (!e) { X.responder('🧠 Solo me has enseñado ' + L.length + (L.length === 1 ? ' cosa' : ' cosas') + '.', 'Solo me has enseñado ' + L.length + '.'); return true; }
      X.responder('🧠 La ' + (/^ultim/.test(m[1]) ? 'última' : m[1].replace(/^primer$/, 'primera').replace(/^segundo$/, 'segunda').replace(/^tercer$/, 'tercera')) + ' cosa que me enseñaste: <b>' + esc(e.pregunta) + '</b> → ' + esc(e.respuesta) + '.', e.pregunta + ': ' + e.respuesta + '.', null, false, 'asiente'); return true;
    }

    /* ---------- 1.3.3 · «necesito que me digas…», «recuérdame unas cosas», «¿y la placa?» ---------- */
    function peticiones(texto, n) {
      var m;
      /* «necesito que me digas qué placa tiene mi carro» = es una PREGUNTA, no un recordatorio */
      if ((m = /^(oye )?(necesito|quiero|quisiera|me gustaria) (que me digas|saber|que me recuerdes cual|que me repitas|que me cuentes) (.{3,})$/.exec(n))) { X.procesar(texto.replace(/^.*?\b(?:digas|saber|cu[aá]l|repitas|cuentes)\s+/i, '').replace(/^(que|qu[eé])\s+/i, '¿qué ') ); return true; }
      if ((m = /^(dime|me dices|puedes decirme|me puedes decir) (.{3,})$/.exec(n)) && !/\b(recuerdame|anota)\b/.test(n)) { X.procesar(texto.replace(/^\s*(dime|me dices|puedes decirme|me puedes decir)\s+/i, '')); return true; }
      /* «necesito que me recuerdes unas cosas» → ¿qué cosas? (sin preguntar cuándo) */
      if (/^(oye )?((necesito|quiero) (que )?)?(me )?(recuerdes|recuerdame|recordarme|anotes) (unas|varias|algunas|un par de|dos|tres)? ?(cosas|cosita|cositas|pendientes|algo)$/.test(n)) { X.pedirQue(); X.responder('¡Claro! 👍 Dime qué cosas y te las recuerdo. Puedes decirme varias seguidas.', '¡Claro! Dime qué cosas y te las recuerdo.', null, true, 'asiente'); return true; }
      /* placa / matrícula del carro (la matrícula como número = la placa) */
      if (/^(y )?(cual es |dime |que |cual )?(es )?(la |mi )?(placa|matricula|numero de placa)( de mi (carro|auto|moto|vehiculo)| del (carro|auto|vehiculo))?$|\b(que|cual) (placa|matricula) tiene\b|\b(cual|que) es la (placa|matricula) de\b/.test(n) && !/\b(vence|vencer|pagar|pague|cuando|renov|saque)\b/.test(n)) {
        var v = (MOD.items(S(), 'vehiculo') || [])[0];
        if (v && v.placa) { X.responder('🚗 La placa de ' + esc(String(v.alias || 'tu carro').replace(/^mi /i, 'tu ')) + ' es <b>' + esc(v.placa) + '</b>.', 'La placa es ' + v.placa.split('').join(' ') + '.', null, false, 'asiente'); return true; }
        X.responder('🚗 Todavía no tengo la placa de ' + (v ? esc(String(v.alias || 'tu carro').replace(/^mi /i, 'tu ')) : 'tu carro') + '. Dímela así: «la placa es ABC-1234» y la guardo.', 'Todavía no tengo la placa. Dímela y la guardo.', null, true, 'piensa'); return true;
      }
      return false;
    }

    /* ======================= 1.3.4 · LENGUAJE NATURAL: presente · futuro · pasado ======================= */
    var DIAS_S = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
    var PREG = /^(y )?(que|q|cual|cuales|cuando|cuanto|cuanta|cuantos|cuantas|a que hora|donde|quien|como|tengo algo|hay algo|me toca algo|tengo pendiente|que me falta|dime que)\b/;
    var PASADO = /^(ya |ayer |anteayer |antier |anoche |hoy |esta manana |esta tarde |el (lunes|martes|miercoles|jueves|viernes|sabado|domingo) pasado |la semana pasada |el otro dia |el mes pasado )*(ya )?(me |le |les |nos )?(fui|pague|llame|compre|hice|termine|saque|tome|almorce|cene|desayune|tuve|estuve|vi|lleve|deje|entregue|mande|envie|lave|limpie|cambie|recogi|visite|sali|llegue|cobre|deposite|retire|estudie|trabaje|comi|hable|regue|bote|arregle|acabe|cumpli|resolvi|renove|saque|fuimos|pagamos|hicimos|tuvimos|terminamos|escribi|lei|corri|camine|jugue|dormi|descanse|cocine|pase|recibi|firme|revise|ordene|bañe|bane|vacune|di)\b/;
    var OBLIG = /\b(tengo que|tenemos que|debo|debemos|necesito|necesitamos|hay que|me toca|nos toca|voy a|vamos a|ire|iremos|me voy a|tendre|tendremos|viene|vienen|llega|llegan|pagare|es el cumpleanos|cumple anos|tengo (una |un |la |el |mi )?(reunion|cita|junta|examen|prueba|clase|turno|entrevista|partido|vuelo|viaje|consulta|evento|fiesta|misa|almuerzo|cena|control|terapia)|^(manana|hoy|pasado manana|el \w+|la proxima semana|esta noche|esta tarde) (pago|voy|tengo|me toca|hay|llevo|lavo|recojo|compro|llamo|veo|salgo|entrego|viajo|trabajo))\b/;
    function diaDe(n) { var d = hoy0(), m;
      if (/\bayer\b/.test(n)) { d.setDate(d.getDate() - 1); return d; } if (/\b(anteayer|antier|antes de ayer)\b/.test(n)) { d.setDate(d.getDate() - 2); return d; }
      if ((m = /\bel (lunes|martes|miercoles|jueves|viernes|sabado|domingo)( pasado)?\b/.exec(n))) { var w = DIAS_S.indexOf(m[1]); do { d.setDate(d.getDate() - 1); } while (d.getDay() !== w); return d; }
      if (/\b(la semana pasada)\b/.test(n)) { d.setDate(d.getDate() - 7); return d; }
      return d; }
    function etiqueta(d) { var k = Math.round((hoy0() - d) / 86400000); return k === 0 ? 'hoy' : k === 1 ? 'ayer' : k === 2 ? 'anteayer' : 'el ' + F.NDIA[d.getDay()] + ' ' + d.getDate(); }
    var INF = { fui: 'ir', fuimos: 'ir', pague: 'pagar', pagamos: 'pagar', llame: 'llamar', compre: 'comprar', hice: 'hacer', hicimos: 'hacer', termine: 'terminar', terminamos: 'terminar', saque: 'sacar', tome: 'tomar', lleve: 'llevar', deje: 'dejar', entregue: 'entregar', mande: 'mandar', envie: 'enviar', lave: 'lavar', limpie: 'limpiar', cambie: 'cambiar', recogi: 'recoger', visite: 'visitar', sali: 'salir', llegue: 'llegar', cobre: 'cobrar', deposite: 'depositar', retire: 'retirar', estudie: 'estudiar', regue: 'regar', bote: 'botar', arregle: 'arreglar', acabe: 'acabar', renove: 'renovar', firme: 'firmar', revise: 'revisar', recibi: 'recibir', cumpli: 'cumplir', resolvi: 'resolver' };
    function pasado(texto, n) {
      if (PREG.test(n) || /[¿?]/.test(texto) || /^(anota|anotame|apunta|apuntame|recuerdame|ensenate|aprende)\b/.test(n)) return false;
      var m = PASADO.exec(n); if (!m) return false;
      try { var rm = MOD.entender(texto, n, S()); if (rm && ((rm.cambios && rm.cambios.length) || MOD_PAL.test(n))) return false; } catch (e) {} /* luz, agua, internet, carro, aceite…: lo atiende su módulo como siempre */ /* «ya pagué la luz», «cambié el aceite»: lo hace su módulo */
      var verbo = m[5], resto = n.slice(m[0].length).trim(), d = diaDe(n);
      /* ¿había un recordatorio de eso? → ✅ hecho */
      var hasta = /\b(ayer|anteayer|antier|anoche|pasado|semana pasada|otro dia|mes pasado)\b/.test(n) ? new Date(d.getTime() + 86400000 - 1) : null;
      var r = buscarRecEstricto(resto, hasta, INF[verbo]);
      if (r && !r.hecho && resto.length > 2) {
        if (r.rep) { X.responder('👏 ¡Muy bien! <b>' + esc(sinEmoji(r.texto)) + '</b> se repite: lo dejo para la próxima vez.', 'Muy bien.', null, false, 'celebra'); return true; }
        r.hecho = true; X.guardarRec(r); tema('rec');
        X.responder(X.una('hecho', ['✅ ¡Bien hecho! ', '👏 ¡Excelente! ', '✅ ¡Listo! ']) + 'Marqué <b>' + esc(sinEmoji(r.texto)) + '</b> como hecho.', 'Bien hecho. Lo marqué como hecho.', [['↩️ Deshacer', 'deshecho', null, r.id]], false, 'celebra'); return true; }
      /* si no, queda en tu historial del día (Notas) */
      var et = etiqueta(d), frase = texto.replace(/^\s*(ya\s+)/i, '').trim(); frase = frase.charAt(0).toUpperCase() + frase.slice(1);
      X.nota('📅 ' + et.charAt(0).toUpperCase() + et.slice(1) + ' (' + d.getDate() + '/' + (d.getMonth() + 1) + '): ' + frase, d.getTime() + 12 * 3600000);
      X.responder(X.una('hist', ['👍 ¡Qué bien! ', '✅ Perfecto. ', '👌 ']) + 'Lo anoté en tu historial de <b>' + esc(et) + '</b>: «' + esc(frase) + '».', 'Lo anoté en tu historial de ' + et + '.', [['🗒️ Ver mi historial', 'rapido', null, 'que hice ' + (et === 'hoy' ? 'hoy' : et)]], false, 'asiente');
      return true;
    }
    function futuro(texto, n) {
      if (PREG.test(n) || /[¿?]/.test(texto) || /^(me voy a dormir|voy a dormir|ya me voy|me voy|vamos|voy)$/.test(n) || /^(anota|anotame|apunta|apuntame|ensenate|aprende|guarda)\b/.test(n)) return false;
      if (!OBLIG.test(n)) return false;
      var o = F.leer(n), q = X.queTexto(texto);
      q = q.replace(/^(y\s+)?(tengo que|tenemos que|debo|debemos|necesito|necesitamos|hay que|me toca|nos toca|toca|voy a|vamos a|me voy a|tendr[eé]|tendremos|es el|es la|ser[aá] el|ser[aá] la)\s+/i, '');
      q = q.replace(/^ir[eé]\s+/i, 'Ir ').replace(/^iremos\s+/i, 'Ir ').replace(/^tengo\s+(una?\s+|mi\s+|la\s+|el\s+)?/i, '').replace(/^(pago|pagar[eé])\s+/i, 'Pagar ').replace(/^(voy|vamos)\s+(a\s+)?/i, 'Ir a ').replace(/^ir\s+a\s+ir\s+/i, 'Ir ');
      q = q.trim(); if (q.length < 3) return false;
      if (/^(necesito|debo|tengo que|hay que|tengo|me toca|voy a|algo|eso|unas cosas|cosas)$/i.test(q)) { X.pedirQue(); X.responder('🙂 Claro, dime: ¿qué ' + (/^(necesito|debo|tengo|me toca|algo|cosas|unas cosas|eso)/i.test(q) ? 'necesitas' : 'tienes') + ' que te recuerde?', '¿Qué necesitas que te recuerde?', null, true, 'asiente'); return true; }
      q = q.charAt(0).toUpperCase() + q.slice(1);
      X.crearDefecto(q, o, texto); return true;
    }
    /* «¿qué tenía ayer?» · «¿qué hice el lunes?» · «¿qué tengo la próxima semana?» */
    function historial(texto, n) {
      var m;
      if ((m = /^(y )?(que|q) (tenia|tuve|hice|habia|paso|me toco|tenia que hacer|hicimos)\b(.*)$/.exec(n)) && !/\b(a las?|como a las?|tipo)\s+\d/.test(n) && !/\b(a las?)\s+(una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/.test(n)) {
        var d = diaDe(n), k = F.iso(d), L = [];
        (S().rec || []).forEach(function (r) { var c = new Date(r.cuando); if (!r.rep && F.iso(c) === k) L.push([F.pad(c.getHours()) + ':' + F.pad(c.getMinutes()), sinEmoji(r.texto) + (r.hecho ? ' ✅' : '')]); });
        (S().notas || []).forEach(function (x) { if (F.iso(new Date(x.fecha)) === k) L.push(['📝', String(x.texto).replace(/^📅[^:]*:\s*/, '')]); });
        (S().gastos || []).forEach(function (g) { if (g.fecha === k) L.push(['💵', plata(g.valor) + (g.que ? ' en ' + g.que : '')]); });
        L.sort(function (a, b) { return a[0].localeCompare(b[0]); }); var et = etiqueta(d);
        tema('agenda');
        if (!L.length) { X.responder('📅 ' + cap(et) + ' no tengo nada anotado.', cap(et) + ' no tengo nada anotado.', null, false, 'asiente'); return true; }
        X.responder('📅 ' + cap(et) + ':<ul class="lst">' + L.map(function (x) { return '<li><b>' + esc(x[0]) + '</b> ' + esc(x[1]) + '</li>'; }).join('') + '</ul>', cap(et) + ': ' + L.slice(0, 4).map(function (x) { return x[1].replace(' ✅', ', hecho'); }).join('. ') + '.', null, false, 'asiente'); return true;
      }
      if (PREG.test(n) && /\b(proxima|siguiente|otra) semana\b|\bsemana que viene\b/.test(n) && /\b(tengo|hay|toca|que)\b/.test(n)) {
        var ini = hoy0(); ini.setDate(ini.getDate() + ((8 - ini.getDay()) % 7 || 7)); var h = '', vz = [];
        for (var i = 0; i < 7; i++) { var dd = new Date(ini); dd.setDate(ini.getDate() + i); var LL = X.delDia(dd).filter(function (x) { return !x.r.rutina; }); if (LL.length) { var nom = cap(F.NDIA[dd.getDay()]) + ' ' + dd.getDate(); h += '<li><b>' + nom + ':</b> ' + LL.map(function (x) { return x.hora + ' ' + esc(x.r.texto); }).join(' · ') + '</li>'; vz.push(nom + ': ' + LL.map(function (x) { return sinEmoji(x.r.texto); }).join(', ')); } }
        tema('agenda'); X.responder(h ? '📅 La próxima semana:<ul class="lst">' + h + '</ul>' : '📅 La próxima semana todavía no tienes nada anotado.', vz.length ? 'La próxima semana: ' + vz.join('. ') : 'La próxima semana no tienes nada anotado.', null, false, 'asiente'); return true;
      }
      return false;
    }
    /* «ya no me recuerdes lo del banco» · «cancela lo del dentista» · «olvídate de lo de la farmacia» · «la reunión ya no es a las 4, es a las 6» */
    function cancelar(texto, n) {
      var m = /^(ya no me recuerdes|no me recuerdes|ya no me avises|cancela|cancelalo|cancelame|olvidate de|olvida|anula|quita|elimina|borra|ya no va|ya no hay) (lo de |lo del |lo que |el recordatorio de |la |el |los |las )?(.{3,})$/.exec(n);
      if (m) { var r = buscarRec(m[3]); if (!r) { if (/^(ya no me recuerdes|no me recuerdes|ya no me avises)/.test(m[1]) || (/^(cancela|olvidate de)/.test(m[1]) && !(S().ense || []).length)) { X.responder('👍 No tienes nada pendiente sobre «' + esc(m[3]) + '». Todo en orden.', 'No tienes nada pendiente sobre eso.', null, false, 'asiente'); return true; } return false; } X.borrarRec(r); tema('rec');
        X.responder('🗑️ Listo, quité <b>' + esc(sinEmoji(r.texto)) + '</b>. Ya no te lo recuerdo.', 'Listo, ya no te lo recuerdo.', [['↩️ Deshacer', 'ext-revivir', null, r.id]], false, 'asiente'); ctx.borrado = r; return true; }
      if ((m = /^(la |el |lo de |lo del )?(.+?) ya no es (.+?),? (sino |es |sera |ahora es |mejor )(.+)$/.exec(n))) { var r2 = buscarRec(m[2]); if (r2) return mover(r2, m[5]); }
      return false;
    }
    /* «me falta comprar arroz» · «se acabó la leche» → lista de compras */
    function falta(texto, n) {
      var m = /^(me falta|nos falta|falta|faltan|hace falta|se acabo|se acabaron|se termino|se terminaron|no hay|ya no hay) (comprar )?(el |la |los |las |un |una )?(.{2,})$/.exec(n);
      if (!m || /\b(tiempo|dinero|plata|dias|horas)\b/.test(m[4])) return false;
      return lista('agrega ' + texto.replace(/^\s*(me|nos)?\s*(falta|faltan|hace falta|se acab[oó]|se acabaron|se termin[oó]|se terminaron|ya no hay|no hay)\s+(comprar\s+)?/i, '') + ' a la lista', 'agrega ' + m[4] + ' a la lista');
    }
    /* «compré unos zapatos de 45 dólares» */
    function compra(texto, n) {
      var m = /^(ya )?(hoy |ayer )?(compre|pague|me compre) (.+?) (de|por|en|a|que costo|que costaron|que me costo|que me costaron) \$? ?(\d+(?: \d{1,2})?|\d+[.,]\d{1,2})( dolares| usd)?$/.exec(n);
      if (!m || MOD_PAL.test(n)) return false;
      return gastar('gasté ' + (texto.match(/\$?\s*\d+(?:[.,]\d{1,2})?/) || ['0'])[0].replace('$', '') + ' en ' + m[4] + (m[2] ? ' ' + m[2] : ''), 'gaste ' + m[6].replace(' ', '.') + ' en ' + m[4] + (m[2] ? ' ' + m[2].trim() : ''));
    }
    function charla(n) {
      if (/^(buenas noches|hasta manana|me voy a dormir|ya me voy a dormir|a dormir)$/.test(n)) { var nu = X.delDia(new Date(Date.now() + 86400000)).filter(function (x) { return !x.r.rutina; }).length; X.responder('🌙 Buenas noches, ' + esc(X.S().cfg.nombre) + '. Que descanses.' + (nu ? ' Mañana tienes <b>' + nu + (nu === 1 ? ' cosa' : ' cosas') + '</b>; yo te aviso.' : ''), 'Buenas noches. Que descanses.' + (nu ? ' Mañana tienes ' + nu + ' cosas, yo te aviso.' : ''), null, false, 'saluda'); return true; }
      if (/^(eres|estas|que) (muy |bien |super |lo )?(util|utiles|bueno|buena|genial|maximo|crack|inteligente|chevere|bacan|lindo|amable|pilas)\b|^(me (ayudas|sirves) (mucho|bastante))|^(te quiero|te pasaste|buen trabajo|excelente trabajo|bien hecho max)$/.test(n)) { X.responder(X.una('elogio', ['😊 ¡Gracias, ' + esc(X.S().cfg.nombre) + '! Para eso estoy.', '🙌 ¡Qué gusto leer eso! Aquí sigo para lo que necesites.', '😄 ¡Gracias! Me alegra ayudarte.']), '¡Gracias! Para eso estoy.', null, false, 'celebra'); return true; }
      return false;
    }

    /* ---------- 👍 frases cortas ---------- */
    var CORTAS = /^(ya|ok|okey|oki|okay|bueno|buena|dale|vale|listo|aja|aha|mmm|mm|ah|oh|eh|perfecto|bien|muy bien|chevere|de una|claro|entendido|si|sii|exacto|correcto|ajam)$/;
    var D_FR = ['👍 Dime.', '👍 Aquí estoy. Dime.', '🙂 ¿Qué más necesitas?', '👍 Te escucho.'], ult = '';
    function corta(n) { if (!CORTAS.test(n)) return false; var o = D_FR.filter(function (x) { return x !== ult; }), x = o[Math.floor(Math.random() * o.length)]; ult = x; X.responder(x, x.replace(/^\S+ /, ''), null, true, 'asiente'); return true; }

    /* ---------- botones ---------- */
    function accion(a, x) {
      var s = S();
      if (a === 'ext-borrar-gasto') { X.grabarX('gasto', 'borrar', { id: x }); X.decir('🗑️ Quité ese gasto.'); return; }
      if (a === 'ext-borrar-persona') { X.grabarX('persona', 'borrar', { id: x }); X.decir('↩️ Listo, lo quité.'); return; }
      if (a === 'ext-tachar') { var it = (s.listas || []).filter(function (z) { return z.id === x; })[0]; if (it && !it.hecho) { it.hecho = true; X.grabarX('lista', 'guardar', it); X.decir('✅ Taché <b>' + esc(it.item) + '</b>. Te faltan ' + itemsDe(it.lista).length + '.'); } return; }
      if (a === 'ext-vaciar') { vaciar(x); return; }
      if (a === 'ext-revivir') { if (ctx.borrado && ctx.borrado.id === x) { X.revivir(ctx.borrado); X.decir('↩️ Listo, lo volví a poner.'); ctx.borrado = null; } return; }
      if (a === 'ext-manana') { var r = s.rec.filter(function (z) { return z.id === x; })[0]; if (!r) return; mover(r, 'manana'); return; }
      if (a === 'ext-desmover') { var r2 = s.rec.filter(function (z) { return z.id === x; })[0]; if (r2 && ctx.antes && ctx.antes.id === x) { r2.cuando = ctx.antes.a.cuando; r2.rep = ctx.antes.a.rep; X.guardarRec(r2); X.decir('↩️ Lo dejé como estaba: ' + esc(F.bonito(new Date(r2.cuando), r2.rep)) + '.'); ctx.antes = null; } return; }
    }

    /* ---------- puerta única: true = ya respondí ---------- */
    function manejar(texto, n) {
      asegurar();
      try {
        if (corta(n)) return true;
        if (peticiones(texto, n)) return true;
        if (rutina(texto, n)) return true;
        if (ensenado(n)) return true;
        if (hilo(n, texto)) return true;
        if (intentarMover(n)) return true;
        if (personas(texto, n)) return true;
        if (lista(texto, n)) return true;
        if (gastar(texto, n)) return true;
        if (consultarGasto(n)) return true;
        if (resumen(n)) return true;
        /* 1.3.4 · lenguaje natural (al final: lo específico va primero) */
        if (charla(n)) return true;
        if (historial(texto, n)) return true;
        if (cancelar(texto, n)) return true;
        if (falta(texto, n)) return true;
        if (compra(texto, n)) return true;
        if (pasado(texto, n)) return true;
        if (futuro(texto, n)) return true;
      } catch (e) { try { console.error(e); } catch (e2) {} }
      return false;
    }
    function texto(s) { s = s || S(); asegurar(s); var t = '';
      if (s.gastos.length) t += '\n\nMIS GASTOS\n' + s.gastos.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).map(function (x) { return '- ' + x.fecha + ' · ' + plata(x.valor) + ' · ' + (x.que || '') + ' · ' + catNom(x.cat).replace(/^\S+ /, ''); }).join('\n');
      var ls = {}; s.listas.forEach(function (x) { if (!x.hecho) (ls[x.lista] = ls[x.lista] || []).push(x.item); }); Object.keys(ls).forEach(function (k) { t += '\n\nLISTA DE ' + k.toUpperCase() + '\n' + ls[k].map(function (x) { return '- ' + x; }).join('\n'); });
      if (s.personas.length) t += '\n\nPERSONAS\n' + s.personas.map(function (p) { return '- ' + p.nombre + (p.cumple ? ' · cumpleaños ' + (+p.cumple.slice(3)) + ' de ' + MES[+p.cumple.slice(0, 2) - 1] : '') + (p.tel ? ' · ' + p.tel : ''); }).join('\n');
      return t; }
    function cuantos(s) { asegurar(s); return s.gastos.length + s.listas.filter(function (x) { return !x.hecho; }).length + s.personas.length; }
    /* 1.3.1 · números para los contadores y el resumen de la mañana */
    function numeros() { asegurar(); var pc = proximosCumple(30), hoyC = delDia(new Date());
      return { semana: sumar(desde('semana')).total, compras: itemsDe('compras').length, cumple: hoyC.length ? { nombre: (S().personas.filter(function (p) { return 'cum-' + p.id === hoyC[0].r.id; })[0] || {}).nombre, cuanto: 'hoy' } : pc.length ? { nombre: pc[0].p.nombre, cuanto: cuanto(pc[0].d) } : null, viejos: viejos().length }; }
    return { numeros: numeros, manejar: manejar, accion: accion, delDia: delDia, botonesAviso: botonesAviso, proximosCumple: proximosCumple, preguntarViejo: preguntarViejo, alCrear: alCrear, tema: tema, asegurar: asegurar, texto: texto, cuantos: cuantos, cuanto: cuanto,
      _ctx: ctx, catDe: catDe };
  };
})(window);
