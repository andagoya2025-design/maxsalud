/* IASYN · Asistente Personal · FECHAS 1.10.0 (07/12/2026: año «de 2028», rangos «hasta») · 1.3.2 (06/12/2026: + «ahorita», «en este momento», «en un rato», «más tarde» · 1.3.0: + «en 3 días», «la próxima semana», «fin de mes», «el último viernes del mes», «cada 15») · base 1.0 (04/12/2026)
   Lector de día y hora basado en leerDiaHora() de Aura 1.3.2 («mañana a las 10», «el 15», «el lunes en la tarde»,
   «16 horas», «dieciséis horas», «y media») + repeticiones («todos los días», «cada lunes», «de lunes a viernes»,
   «cada mes») + «en 10 minutos», «en una hora». Recibe texto ya normalizado (minúsculas, sin tildes). */
(function (g) {
  'use strict';
  var NUM = { una: 1, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, mediodia: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40 };
  var NUMH = { trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20 };
  var DSEM = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
  var NDIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAW = { primero: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, 'treinta y uno': 31, 'treinta y un': 31 };
  var DIAW_RE = new RegExp(' (el dia |el |dia |lunes |martes |miercoles |jueves |viernes |sabado |domingo )(' + Object.keys(DIAW).sort(function (a, b) { return b.length - a.length; }).join('|') + ')(?= )', 'g');
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  /* {fecha?, dsem?, dmes?, mes?, hora?, rep?, enMin?} */
  function leer(n) {
    var t = ' ' + String(n).replace(/\b(\d{1,2}) (\d{2})\b/g, '$1:$2') + ' ', o = {}, hoy = new Date();
    /* repeticiones */
    /* 3.6 · cada año, fines de semana, cada N días */
    var cnd = / cada (\d{1,2}|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta) dias /.exec(t), NUMD = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, treinta: 30 };
    if (cnd) { var nD = /^\d/.test(cnd[1]) ? +cnd[1] : NUMD[cnd[1]]; o.rep = nD === 1 ? 'diario' : nD === 7 ? 'semanal' : 'd' + nD; }
    else if (/ (cada ano|todos los anos|anualmente|cada aniversario) /.test(t)) o.rep = 'anual';
    else if (/ (los fines de semana|cada fin de semana|todos los fines de semana|fines de semana|el fin de semana de cada semana) /.test(t) && !/ (este|el proximo|proximo) fin de semana /.test(t)) o.rep = 'finde';
    else if (/ (todos los dias|todas las mananas|todas las noches|todas las tardes|cada dia|diario|diariamente|a diario) /.test(t)) o.rep = 'diario';
    else if (/ (de lunes a viernes|entre semana|dias laborables|todos los dias de trabajo) /.test(t)) o.rep = 'lab';
    else { var cs = / (cada|todos los|todas las) (lunes|martes|miercoles|jueves|viernes|sabados?|domingos?) /.exec(t); if (cs) { o.rep = 'semanal'; o.dsem = DSEM[cs[2].replace(/s$/, '')]; }
      else if (/ (cada mes|todos los meses|mensual|mensualmente) /.test(t)) o.rep = 'mensual';
      else if (/ (cada semana|semanal) /.test(t)) o.rep = 'semanal'; }
    /* «en 10 minutos», «en una hora», «dentro de media hora» */
    /* 1.3.2 · «ahorita», «ahora mismo», «en este momento», «ya mismo» = ahora · «en un ratito» 15 min · «en un rato» 30 min · «más tarde», «luego» 2 h */
    if (/ (ahorita|ahoritita|ahora mismo|ahora|en este momento|en este instante|ya mismo|ya ya|enseguida|en seguida|de inmediato|inmediatamente|de una|al tiro|al toque) /.test(t) && !/ (ahora|ahorita) (en la|por la|a las|el|en) /.test(t)) { o.enMin = 1; o.ahora = 1; return o; }
    var rt = / (en un ratito|en un ratico|al ratito|en un rato|dentro de un rato|al rato|mas tarde|mas tardecito|luego|despues|en un momento|en un momentito) /.exec(t);
    if (rt && !/ (a las|de la tarde|de la noche|manana|hoy|el \d)/.test(t)) { o.enMin = /ratito|ratico|momentito/.test(rt[1]) ? 15 : /rato|momento/.test(rt[1]) ? 30 : 120; return o; }
    var en = / (en|dentro de) (\d{1,3}|un|una|dos|tres|cuatro|cinco|diez|quince|veinte|treinta|cuarenta|media) (minutos?|min|horas?) /.exec(t);
    if (en) { var q = en[2] === 'media' ? 0.5 : (+en[2] || NUM[en[2]] || 1); o.enMin = /^h/.test(en[3]) ? q * 60 : q; return o; }
    /* 1.3.0 · «en 3 días», «dentro de dos semanas», «en un mes» · «la próxima semana» · «a fin de mes» · «el último viernes del mes» · «cada 15» */
    var NUMD = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, treinta: 30 };
    var ed = / (en|dentro de) (\d{1,3}|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta) (dias?|semanas?|mes|meses) /.exec(t);
    if (ed) { var qd = +ed[2] || NUMD[ed[2]] || 1, dd = new Date(); if (/^d/.test(ed[3])) dd.setDate(dd.getDate() + qd); else if (/^s/.test(ed[3])) dd.setDate(dd.getDate() + 7 * qd); else dd.setMonth(dd.getMonth() + qd); o.fecha = iso(dd); }
    else if (/ (la )?(proxima|otra|siguiente) semana | la semana que viene /.test(t)) { var ds = null; for (var k0 in DSEM) if (t.indexOf(' ' + k0 + ' ') >= 0) ds = DSEM[k0]; var dn = new Date(); dn.setDate(dn.getDate() + ((8 - dn.getDay()) % 7 || 7)); if (ds !== null) dn.setDate(dn.getDate() + (ds + 6) % 7); o.fecha = iso(dn); }
    else if (/ (a |al |para )?(fin|final|finales) de(l)? mes /.test(t)) { var fm = new Date(); fm = new Date(fm.getFullYear(), fm.getMonth() + 1, 0); o.fecha = iso(fm); }
    else { var ul = / (el )?ultimo (dia|lunes|martes|miercoles|jueves|viernes|sabado|domingo) del mes /.exec(t); if (ul) { var base = new Date(); base.setHours(0, 0, 0, 0); for (var z = 0; z < 2; z++) { var u = new Date(base.getFullYear(), base.getMonth() + 1 + z, 0); if (ul[2] !== 'dia') while (u.getDay() !== DSEM[ul[2]]) u.setDate(u.getDate() - 1); if (u >= base) { o.fecha = iso(u); break; } } } }
    if (!o.rep) { var cn = / (cada|todos los) (\d{1,2}|primero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veinti\w+|treinta) (?!(minutos?|min|horas?|dias?|semanas?|meses|anos?) )/.exec(t); if (cn) { var nd = +cn[2] || DIAW[cn[2]]; if (nd >= 1 && nd <= 31) { o.rep = 'mensual'; o.dmes = nd; } } }
    t = t.replace(DIAW_RE, function (_, pre, w) { var p = pre.trim(); return ' ' + (/^(el|dia|el dia)$/.test(p) ? pre : pre + 'el ') + DIAW[w]; });
    var mm0 = / (en|de|para) (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) /.exec(t);
    var am = / (de|en|por) la (manana|madrugada) |(levantar|despertar|madrug)/.test(t), pm = / (de|en|por) la (tarde|noche) /.test(t);
    var t2 = t.replace(/ (de|en|por) la manana /g, ' ');
    if (o.fecha) { /* 1.3.0 · ya leída arriba */ }
    else if (/ pasado manana /.test(t2)) { var d = new Date(); d.setDate(d.getDate() + 2); o.fecha = iso(d); }
    else if (/ manana /.test(t2)) { var d1 = new Date(); d1.setDate(d1.getDate() + 1); o.fecha = iso(d1); }
    else if (/ (hoy|esta tarde|esta noche|esta manana) /.test(t)) o.fecha = iso(hoy);
    else if (o.dsem === undefined) {
      for (var k in DSEM) { if (t2.indexOf(' ' + k + ' ') >= 0) { o.dsem = DSEM[k]; break; } }
      var m = / (el |dia )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) /.exec(t2) || / (el|dia) (\d{1,2}) /.exec(t2) || / (lunes|martes|miercoles|jueves|viernes|sabado|domingo) (\d{1,2}) /.exec(t2);
      if (m) { o.dmes = +m[2]; if (m[3]) o.mes = MESES.indexOf(m[3]); else if (mm0) o.mes = MESES.indexOf(mm0[2]); var an = / de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) (de |del )?(ano )?(20\d\d) /.exec(t2); if (an && o.mes >= 0) o.anio = +an[4]; if (o.mes >= 0 && o.dmes > 28) { var yy = o.anio || new Date().getFullYear(), tope = new Date(yy, o.mes + 1, 0).getDate(); if (o.mes === 1 && !o.anio) tope = 29; if (o.dmes > tope) { o.dmes = o.mes === 1 && !o.anio ? 28 : tope; o.ajustado = 1; } } } /* 1.10.0 · el año · 2.5 · «30 de febrero» → último día del mes */
      if (o.dmes && o.rep !== 'semanal') delete o.dsem;
    }
    if (/ esta noche /.test(t)) pm = true;
    t = t.replace(/ (trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce) (horas|hrs|h) /g, function (_, w, u) { return ' ' + (NUMH[w] || NUM[w]) + ' ' + u + ' '; });
    t = t.replace(/ (\d{1,2}) (y|con) (\d{2}) (horas|hrs|h) /g, ' $1:$3 ').replace(/ (\d{1,2}) (horas|hrs|h) (y|con) (media|cuarto) /g, ' a las $1 y $4 ').replace(/ (\d{1,2})(?::(\d{2}))? (horas|hrs|h) /g, function (_, a, b) { return ' a las ' + a + (b ? ':' + b : '') + ' '; });
    var h = / (a las|a la|las|tipo|como a las|alas|para las|desde las) (\d{1,2})(?::(\d{2}))? /.exec(t) || / (\d{1,2}):(\d{2}) /.exec(t) || / (\d{1,2}) ?(am|pm|a m|p m) /.exec(t);
    var hh = null, mi = 0;
    if (h) { if (h[1] && /^\d/.test(h[1])) { hh = +h[1]; if (/^\d{2}$/.test(h[2] || '')) mi = +h[2]; if (/p/.test(h[2] || '')) pm = true; if (/a/.test(h[2] || '')) am = true; } else { hh = +h[2]; mi = h[3] ? +h[3] : 0; } }
    else { var w = / (a las|a la|las|alas|para las) (una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce) /.exec(t); if (w) hh = NUM[w[2]]; else if (/ mediodia /.test(t)) hh = 12; }
    if (hh !== null && hh <= 24) {
      if (/ y media /.test(t)) mi = 30; else if (/ y cuarto /.test(t)) mi = 15; else if (/ menos cuarto /.test(t)) { hh -= 1; mi = 45; }
      if (hh === 12 && / (de la|en la|por la) noche | medianoche /.test(t)) { hh = 23; mi = 59; pm = false; am = true; } /* 2.5 · «12 de la noche» = medianoche, no mediodía */
      if (pm && hh < 12) hh += 12; else if (!am && !pm && hh >= 1 && hh <= 5) hh += 12; /* «a las 3» = 15:00; «a las 6» = 06:00 */
      /* 2.3 · «a las 6/7» sin decir mañana o tarde, para hoy: si esa hora de la mañana ya pasó, es de la tarde (salvo levantarse, gimnasio…) */
      else if (!am && !pm && (hh === 6 || hh === 7) && !/ (de la|en la|por la) (manana|madrugada) | madrugada | temprano /.test(t) && !/ (levant|despert|gimnas|madrug|trot|corr|desayun|bus|transporte|alarma)/.test(t)
        && !/ (manana|pasado|lunes|martes|miercoles|jueves|viernes|sabado|domingo|cada|todos|diario|semana|mes)\b|\d{1,2} de [a-z]/.test(t) && new Date().getHours() >= hh) hh += 12;
      o.hora = pad(hh % 24) + ':' + pad(mi);
    } else if (/ temprano /.test(t)) o.hora = '06:00'; /* 1.3.4 */
    else if (/ (en la manana|por la manana|de manana temprano) /.test(t)) o.hora = '08:00';
    else if (/ (en la tarde|por la tarde|esta tarde) /.test(t)) o.hora = '15:00';
    else if (/ (en la noche|por la noche|esta noche) /.test(t)) o.hora = '20:00';
    return o;
  }
  function tieneFecha(o) { return !!(o.fecha || o.dsem !== undefined || o.dmes || o.rep || o.enMin); }

  /* convierte lo leído en la PRÓXIMA fecha-hora (Date). horaDef si no dijo hora */
  function proxima(o, horaDef) {
    var ahora = new Date();
    if (o.enMin) return new Date(ahora.getTime() + o.enMin * 60000);
    var hm = (o.hora || horaDef || '09:00').split(':'), d = new Date(); d.setHours(+hm[0], +hm[1], 0, 0);
    if (o.fecha) { var p = o.fecha.split('-'); d.setFullYear(+p[0], +p[1] - 1, +p[2]); return d; }
    if (o.dmes) { if (o.anio && o.mes >= 0) { d.setFullYear(o.anio, o.mes, o.dmes); return d; } if (o.mes >= 0 && o.mes !== undefined) { d.setMonth(o.mes, o.dmes); if (d < ahora) d.setFullYear(d.getFullYear() + 1); } else { for (var k = 0; k <= 12; k++) { var y0 = d.getFullYear(), m0 = d.getMonth() + k; if (o.dmes <= new Date(y0, m0 + 1, 0).getDate()) { var c0 = new Date(y0, m0, o.dmes, d.getHours(), d.getMinutes(), 0, 0); if (c0 >= ahora) return c0; } } d.setDate(o.dmes); } return d; } /* 2.5 · «el 31» en un mes de 30 días va al próximo mes que tenga 31 (antes saltaba al 1) */
    if (o.dsem !== undefined) { var dif = (o.dsem - d.getDay() + 7) % 7; d.setDate(d.getDate() + dif); if (d < ahora) d.setDate(d.getDate() + 7); return d; }
    if (o.rep === 'lab') { while (d < ahora || d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; }
    if (o.rep === 'finde') { while (d < ahora || (d.getDay() !== 0 && d.getDay() !== 6)) d.setDate(d.getDate() + 1); return d; } /* 3.6 */
    if (d < ahora) d.setDate(d.getDate() + 1); /* solo hora: hoy si no pasó, si no mañana */
    return d;
  }
  /* ¿el recordatorio ocurre el día «dia» (Date)? devuelve la hora 'HH:MM' o null */
  function ocurreEl(r, dia) {
    var b = new Date(r.cuando); if (isNaN(b)) return null;
    var hora = pad(b.getHours()) + ':' + pad(b.getMinutes()), d0 = new Date(dia); d0.setHours(0, 0, 0, 0);
    var b0 = new Date(b); b0.setHours(0, 0, 0, 0); if (d0 < b0) return null;
    if (!r.rep && !r.hasta) { var mh = /\(hasta el (\d{1,2}) de ([a-zñ]+)\)/i.exec(String(r.texto || '')); if (mh) { var mi = MESES.indexOf(mh[2].toLowerCase()); if (mi >= 0) { var fh = new Date(b.getFullYear(), mi, +mh[1]); if (fh < b0) fh.setFullYear(fh.getFullYear() + 1); r.hasta = iso(fh); } } } /* 2.5 · en Drive el script no guarda «hasta»: se lee del texto */
    if (!r.rep && r.hasta) return iso(dia) <= r.hasta ? hora : null; /* 1.10.0 · «del 10 al 15» */
    if (!r.rep) return iso(b) === iso(dia) ? hora : null;
    if (r.rep === 'diario') return hora;
    if (r.rep === 'lab') return dia.getDay() >= 1 && dia.getDay() <= 5 ? hora : null;
    if (r.rep === 'semanal') return dia.getDay() === b.getDay() ? hora : null;
    if (r.rep === 'anual') return dia.getMonth() === b.getMonth() && dia.getDate() === b.getDate() ? hora : null; /* 3.6 */
    if (r.rep === 'finde') return dia.getDay() === 0 || dia.getDay() === 6 ? hora : null;
    var mN = /^d(\d{1,2})$/.exec(r.rep || ''); if (mN) return Math.round((d0 - b0) / 86400000) % (+mN[1]) === 0 ? hora : null;
    if (r.rep === 'mensual') { var ult = new Date(dia.getFullYear(), dia.getMonth() + 1, 0).getDate(); return dia.getDate() === Math.min(b.getDate(), ult) ? hora : null; } /* 2.5 · «cada 31» avisa el último día en meses cortos */
    return null;
  }
  function bonito(d, rep) {
    var hoy = new Date(), man = new Date(); man.setDate(hoy.getDate() + 1);
    var h = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (rep === 'diario') return 'todos los días a las ' + h;
    if (rep === 'lab') return 'de lunes a viernes a las ' + h;
    if (rep === 'semanal') return 'cada ' + NDIA[d.getDay()] + ' a las ' + h;
    if (rep === 'mensual') return 'cada mes, el ' + d.getDate() + ', a las ' + h;
    if (rep === 'anual') return 'cada año, el ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ', a las ' + h; /* 3.6 */
    if (rep === 'finde') return 'los fines de semana a las ' + h;
    if (/^d\d+$/.test(rep || '')) return 'cada ' + rep.slice(1) + ' días a las ' + h + ' (desde ' + (iso(d) === iso(hoy) ? 'hoy' : iso(d) === iso(man) ? 'mañana' : 'el ' + NDIA[d.getDay()] + ' ' + d.getDate()) + ')';
    var dia = iso(d) === iso(hoy) ? 'hoy' : iso(d) === iso(man) ? 'mañana' : 'el ' + NDIA[d.getDay()] + ' ' + d.getDate() + (d.getMonth() !== hoy.getMonth() || d.getFullYear() !== hoy.getFullYear() ? ' de ' + MESES[d.getMonth()] : '') + (d.getFullYear() !== hoy.getFullYear() && d - hoy > 300 * 86400000 ? ' de ' + d.getFullYear() : ''); /* 1.10.0 · año */
    return dia + ' a las ' + h;
  }
  g.AsisFechas = { leer: leer, tieneFecha: tieneFecha, proxima: proxima, ocurreEl: ocurreEl, bonito: bonito, iso: iso, pad: pad, NDIA: NDIA, MESES: MESES };
})(window);
