/* IASYN · Asistente Personal · MOTOR DE ENTENDIMIENTO 1.0 (04/12/2026) · basado en el motor 0.3 de Aura (sin IA)
   Entiende la pregunta aunque falten letras o tildes: normaliza, usa sinónimos,
   compara palabras parecidas (distancia de edición) y da más peso a las palabras raras. */
(function(g){
  const VACIAS = new Set(('el la los las un una unos unas de del al a y o u e que en mi mis me te se es son por para con como cual cuales '+
    'cuanto cuanta cuantos cuantas cuando quiero quisiera tengo tiene hay le les lo su sus yo tu ti mas muy pero si no ya hola buenas buenos dias tardes noches '+
    'favor puedo puede debo hago hacer ser estar soy esta estoy ustedes usted saber decir dime digame oye oiga disculpa disculpe porfa porfavor gracias '+
    'necesito ayuda ayudame algo alguna algun sobre acerca este esta eso esa ese ahi aqui donde que').split(' '));
  const CLAVE = new Set(['donde','cuanto','cuando','no','gracias','hola','adios','chao']);
  function norm(t){ return String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
  function fon(w){ return w.replace(/ll/g,'y').replace(/v/g,'b').replace(/z/g,'s').replace(/c([ei])/g,'s$1').replace(/(^|[^c])h/g,'$1').replace(/([a-z])\1+/g,'$1'); }
  const CORTESIA = new Set(['gracias','grasias','chao','adios','porfa','porfavor','bendiciones','saludos','hey','oye','muchas','mucha','mil','informacion','info','todo','bien','ok','listo','perfecto','excelente','super','hasta','luego','pronto','vemos','nos','amable','muy','bueno','buenisimo','vale','dale','okey','oki'].map(fon));
  function lev(a,b){ if(a===b) return 0; const m=a.length,n=b.length; if(!m) return n; if(!n) return m;
    const d=[]; for(let i=0;i<=m;i++){ d[i]=[i]; } for(let j=0;j<=n;j++) d[0][j]=j;
    for(let i=1;i<=m;i++) for(let j=1;j<=n;j++){ const c=a[i-1]===b[j-1]?0:1;
      d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1); }
    return d[m][n]; }
  function raiz(w){ if(w.length>5) w=w.replace(/(ciones|cion|mente|es|s)$/,''); return w; }
  g.AsisMotor = function(BASE, URG, SIN){
    SIN = SIN || {};
    const SINF = {}; Object.keys(SIN).forEach(k=>SINF[fon(k)]=fon(SIN[k]));
    const VACF = new Set([...VACIAS].map(fon)), CLAF = new Set([...CLAVE].map(fon));
    const canon = w => SINF[w] || w;
    function toks(t, conClave){ return norm(t).split(' ').map(fon).filter(w=>w && (!VACF.has(w) || (conClave && CLAF.has(w)))).map(w=>raiz(canon(w))); }
    const URGF = (URG||[]).map(u=>norm(u).split(' ').map(fon));
    const VOCU = [...new Set(URGF.flat())];
    function cerca(w,v){ const d0 = w.length<=3?0:(w.length<=6?1:2); return Math.abs(w.length-v.length)<=d0 && lev(w,v)<=d0; }
    function esUrgente(n){
      const ws = n.split(' ').map(fon).map(w=>{ if(VOCU.includes(w)) return w; const v=VOCU.find(v=>cerca(w,v)); return v||w; });
      const t = ' '+ws.join(' ')+' ';
      if (URGF.some(u=>t.includes(' '+u.join(' ')+' '))) return true;
      return false;
    }
    // índice y pesos (palabras raras pesan más)
    const IDX = BASE.map(b=>({b, fr:b.p.map(x=>toks(x,true)).filter(f=>f.length)}));
    const df = {}; let N=0; IDX.forEach(it=>{ const vistos=new Set(); it.fr.forEach(f=>f.forEach(w=>vistos.add(w))); vistos.forEach(w=>df[w]=(df[w]||0)+1); N++; });
    const VOC = Object.keys(df);
    const peso = w => Math.log(1 + N/((df[w]||0)+0.5));
    // corrige cada palabra de la pregunta hacia el vocabulario conocido
    const cacheC = {};
    function corregir(w){
      if (df[w] || w.length<4 || /^(tabla|tablas|mesa|carta|cartas)$/.test(w)) return w; /* 3.7 · «tabla» no es «habla» */
      if (cacheC[w]!==undefined) return cacheC[w];
      let mejor=w, d0 = w.length<=5 ? 1 : (w.length<=8 ? 2 : 3);
      for (const v of VOC){ if (Math.abs(v.length-w.length)>d0) continue; if (v[0]!==w[0] && lev(w,v)>1) continue;
        const d=lev(w,v); if (d<d0 || (d===d0 && mejor===w)){ if(d<=d0){ mejor=v; d0=d; } } }
      // también prefijo común (conjugaciones: agendar/agendo)
      if (mejor===w){ for (const v of VOC){ if (v.length>=6 && w.length>=6 && v.slice(0,6)===w.slice(0,6)){ mejor=v; break; } } }
      return (cacheC[w]=mejor);
    }
    function buscar(q){
      const n = norm(q).replace(/^(oye |hola |disculpa |una pregunta )+/,'').trim() || norm(q);
      if (!n) return null;
      if (esUrgente(n)) return {urgente:true};
      const palabras = n.split(' ');
      if (palabras.length<=3 && /^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|ola)\b/.test(n)) return {saludo:true};
      const esCort = x=>CORTESIA.has(x)||CORTESIA.has(x+'s')||CORTESIA.has(x+'es');
      const crudos = toks(n,true);
      const contenido = [...new Set(crudos.filter(x=>!esCort(x)).map(corregir))].filter(x=>!esCort(x));
      const soloCortesia = !contenido.length;
      let w = soloCortesia ? [...new Set(crudos)] : contenido;
      if (!w.length) return null;
      let mejor=null, pts=0; const porTema={};
      for (const it of IDX){
        if ((it.b.s==='-') !== soloCortesia) continue;   // gracias/adiós solo si no hay otra pregunta
        for (const f of it.fr){
          let tot=0, hit=0, nhit=0;
          for (const x of f){ const p=peso(x); tot+=p; if (w.includes(x)){ hit+=p; nhit++; } }
          if (!nhit) continue;
          const cobertura = hit/tot;                         // cuánto de la frase está en la pregunta
          const precision = nhit/Math.max(w.length,1);        // cuánto de la pregunta explica la frase
          const s = cobertura*0.75 + precision*0.25 + (nhit>=2?0.05:0);
          if (s>pts){ pts=s; mejor=it.b; }
          if (!porTema[it.b.id] || s>porTema[it.b.id].s) porTema[it.b.id]={s, b:it.b};
        }
      }
      if (pts>=0.55) return Object.assign({puntaje:+pts.toFixed(2)}, mejor);
      const cand = Object.values(porTema).filter(x=>x.s>=0.38 && x.b.s!=='-').sort((a,b)=>b.s-a.s).slice(0,3).map(x=>x.b);
      if (cand.length) return {dudas:cand};
      return null;
    }
    return {buscar, norm, _toks:toks, _corregir:corregir};
  };
})(typeof window!=='undefined'?window:globalThis);
