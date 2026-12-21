/* Max Salud · pantalla del médico (simula el envío desde el ERP). No guarda nada. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  var F = window.AsisFechas, HORAS = { '8': '06:00, 14:00, 22:00', '12': '08:00, 20:00', '1': '08:00', 'n': '22:00', 'x': '' };
  function fila(d) {
    d = d || {}; var n = document.querySelectorAll('#meds fieldset').length + 1, f = document.createElement('fieldset');
    f.innerHTML = '<legend>Medicina ' + n + '</legend><label>Nombre</label><input data-k="n" maxlength="60" placeholder="Ej.: Paracetamol 500 mg"><label>Dosis</label><input data-k="d" maxlength="40" placeholder="Ej.: 1 tableta">'
      + '<label>¿Cada cuánto?</label><select data-k="f"><option value="8">Cada 8 horas</option><option value="12">Cada 12 horas</option><option value="1">1 vez al día (mañana)</option><option value="n">1 vez al día (noche)</option><option value="x">Las horas que yo escriba</option></select>'
      + '<div class="dos"><div><label>Horas</label><input data-k="h"></div><div><label>Días</label><input data-k="t" type="number" inputmode="numeric" min="1" max="366" value="3"></div></div>'
      + '<label>Indicaciones (opcional)</label><input data-k="i" maxlength="160">';
    function q(k) { return f.querySelector('[data-k="' + k + '"]'); }
    q('f').onchange = function () { q('h').value = HORAS[this.value]; };
    q('n').value = d.n || ''; q('d').value = d.d || ''; q('f').value = d.f || '8'; q('h').value = d.h || HORAS[d.f || '8']; q('t').value = d.t || 3; q('i').value = d.i || '';
    $('#meds').appendChild(f);
  }
  function hora(masMin) { var x = new Date(Date.now() + masMin * 60000); return F.pad(x.getHours()) + ':' + F.pad(x.getMinutes()); }
  $('#otra').onclick = function () { if (document.querySelectorAll('#meds fieldset').length < 8) fila(); };
  $('#ejemplo').onclick = function () {
    $('#cons').value = 'Centro Médico de Demostración'; $('#med').value = 'Dr. Carlos Mendoza (ejemplo)'; $('#pac').value = 'María López (ejemplo)'; $('#meds').innerHTML = ''; $('#salida').hidden = true;
    /* la primera medicina suena en 2 minutos, para probar el aviso */
    fila({ n: 'Paracetamol 500 mg', d: '1 tableta', f: 'x', h: [hora(2), hora(482), hora(962)].join(', '), t: 3, i: 'Con un vaso de agua' });
    fila({ n: 'Omeprazol 20 mg', d: '1 cápsula', f: '1', h: '07:00', t: 7, i: 'En ayunas' });
  };
  function b64(t) { var u = new TextEncoder().encode(t), s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  var rid = '', rpac = null, DIAS_ENLACE = 7;
  $('#f').onsubmit = function (e) {
    e.preventDefault(); var hoy = F.iso(new Date()), falta = '';
    var meds = [].map.call(document.querySelectorAll('#meds fieldset'), function (f) {
      function v(k) { return f.querySelector('[data-k="' + k + '"]').value.trim(); }
      if (!(+v('t') >= 1)) falta = 'Pon cuántos días son ' + (v('n') || 'la medicina') + '.';
      return { n: v('n'), d: v('d'), horas: v('h').split(/[,;\s]+/).filter(Boolean).map(function (h) { return /^\d:/.test(h) ? '0' + h : h; }), dias: +v('t'), ind: v('i') };
    }).filter(function (m) { return m.n || m.d; });
    /* mismo paciente en la misma pantalla = corrección de la misma receta */
    var pac = $('#pac').value.trim(); if (pac !== rpac) { rpac = pac; rid = 'r' + Date.now().toString(36) + window.MaxCandado.codigo(); }
    var fin = new Date(); fin.setDate(fin.getDate() + DIAS_ENLACE);
    var receta = { v: 1, tipo: 'receta-inteligente', id: rid, vence: F.iso(fin), paciente: pac, medico: $('#med').value.trim(), consultorio: $('#cons').value.trim(), fecha: hoy, meds: meds };
    var cod = b64(JSON.stringify(receta));
    var x = meds.length ? window.MaxSalud.leerReceta(cod) : { error: 'Agrega al menos una medicina.' };
    var error = falta || x.error || (!$('#acepta').checked ? 'Marque que el paciente acepta.' : '');
    $('#err').textContent = error; $('#err').hidden = !error; if (error) { $('#salida').hidden = true; return; }
    var clave = window.MaxCandado.codigo();
    window.MaxCandado.cerrar(receta, clave).then(function (cifrado) { mostrar(new URL('./', location.href).href + '#segura=' + cifrado, clave, fin); });
  };
  function mostrar(url, clave, fin) {
    var error = '', qr;
    if (!error) try { qr = window.qrcode(0, 'L'); qr.addData(url); qr.make(); } catch (z) { error = 'La receta es muy larga para un QR. Quita indicaciones o medicinas.'; }
    $('#err').textContent = error; $('#err').hidden = !error; $('#salida').hidden = !!error; if (error) return;
    $('#salida').innerHTML = '<h2>Receta lista</h2><p>Código para el paciente. Dígaselo en persona:</p><p class="clave">' + clave.slice(0, 3) + ' ' + clave.slice(3) + '</p>' + qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true })
      + '<p>El paciente escanea el QR y escribe el código. El enlace vence el ' + fin.getDate() + ' de ' + F.MESES[fin.getMonth()] + '.</p><a class="boton btn" id="wa" target="_blank" rel="noopener">💬 Enviar por WhatsApp</a><button type="button" id="copiar">📋 Copiar enlace</button><a class="boton" id="ver" target="_blank" rel="noopener">👁️ Ver como paciente</a>';
    $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent('Su receta para Max Salud (prueba). Le pedirá el código que le dio su médico: ' + url);
    $('#ver').href = url;
    $('#copiar').onclick = function () { var b = this; navigator.clipboard.writeText(url).then(function () { b.textContent = '✅ Copiado'; }, function () { window.prompt('Copia el enlace:', url); }); };
    $('#salida').scrollIntoView({ behavior: 'smooth' });
  }
  fila();
})();
