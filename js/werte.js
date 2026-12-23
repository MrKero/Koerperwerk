'use strict';
/* Alle Messwerte, abgeleitete Werte, Normbereiche und Formatierung. */

// k=Schlüssel n=Name e=Einheit d=Nachkommastellen g=Gruppe f=Farbe [min,max]=plausibel
const W = [
  ['gewicht','Gewicht','kg',1,'basis','ink',25,300,'Dein Gesamtgewicht auf der Waage.'],
  ['smm','Skelettmuskelmasse','kg',1,'basis','muskel',5,80,'Die Muskeln, die du trainieren kannst. Organe und glatte Muskulatur zählen nicht dazu.'],
  ['bfm','Körperfettmasse','kg',1,'basis','fett',1,200,'Das gesamte Körperfett in Kilogramm.'],
  ['pbf','Körperfettanteil','%',1,'basis','fett',2,70,'Körperfett im Verhältnis zum Gewicht.'],
  ['score','InBody-Punkte','',0,'basis','ink',10,150,'Gesamtwertung der Waage. Viel Muskelmasse kann über 100 Punkte ergeben.'],

  ['icw','Intrazelluläres Wasser','l',1,'wasser','wasser',5,60,'Wasser in den Zellen. Steigt meist mit der Muskelmasse.'],
  ['ecw','Extrazelluläres Wasser','l',1,'wasser','wasser',3,45,'Wasser außerhalb der Zellen, etwa im Blut und im Gewebe.'],
  ['tbw','Gesamtkörperwasser','l',1,'wasser','wasser',10,100,'Intra- und extrazelluläres Wasser zusammen.'],
  ['ecwr','EZW-Verhältnis','',3,'wasser','wasser',0.3,0.5,'Anteil des extrazellulären Wassers am Gesamtwasser (ECW/TBW).'],

  ['lbm','Fettfreie Masse','kg',1,'aufbau','muskel',15,150,'Gewicht ohne Fett: Muskeln, Wasser, Knochen und Organe.'],
  ['dlm','Trockene Magermasse','kg',1,'aufbau','muskel',4,50,'Fettfreie Masse ohne Wasser, also vor allem Protein und Mineralien.'],
  ['slm','Weiche Magermasse','kg',1,'aufbau','muskel',14,140,'Fettfreie Masse ohne Knochenmineralien.'],
  ['protein','Protein','kg',1,'aufbau','muskel',2,30,'Proteinmasse im Körper.'],
  ['mineral','Mineralien','kg',2,'aufbau','ink',1,10,'Mineralmasse, überwiegend in den Knochen.'],

  ['bmc','Knochenmineralgehalt','kg',2,'aufbau','ink',.8,8,'Mineralien in den Knochen.'],
  ['bcm','Körperzellmasse','kg',1,'aufbau','muskel',8,90,'Masse aller Zellen, die Energie verbrauchen, vor allem Muskel- und Organzellen.'],

  ['bmi','BMI','kg/m²',1,'kennzahl','ink',10,80,'Gewicht geteilt durch Körpergröße im Quadrat. Unterscheidet nicht zwischen Muskeln und Fett.'],
  ['smi','Skelettmuskel-Index','kg/m²',1,'kennzahl','muskel',3,16,'Magermasse von Armen und Beinen geteilt durch Körpergröße im Quadrat.'],
  ['ffmi','Fettfreie-Masse-Index','kg/m²',1,'kennzahl','muskel',8,40,'Fettfreie Masse geteilt durch Körpergröße im Quadrat. Steht nicht auf dem Bogen, die App berechnet ihn.'],
  ['bmr','Grundumsatz','kcal',0,'kennzahl','ink',600,4000,'Geschätzter Energieverbrauch in völliger Ruhe pro Tag.'],
  ['vfl','Viszeralfett-Level','',0,'kennzahl','fett',1,30,'Einschätzung des Fetts um die Organe.'],
  ['vfa','Viszeralfett-Fläche','cm²',1,'kennzahl','fett',5,400,'Geschätzte Fläche des Fetts um die Organe.'],
  ['whr','Taille-Hüft-Verhältnis','',2,'kennzahl','fett',0.5,1.5,'Verhältnis von Taillen- zu Hüftumfang.'],
  ['phase','Phasenwinkel','°',1,'kennzahl','wasser',1,15,'Elektrischer Messwert, der mit dem Zustand der Zellen zusammenhängt.'],

  ['adi','Fettleibigkeitsgrad','%',0,'mess','ink',40,350,'Gewicht im Verhältnis zum Normalgewicht für deine Größe.'],
  ['au','Armumfang','cm',1,'mess','ink',12,70,'Geschätzter Umfang des Oberarms.'],
  ['amu','Armmuskelumfang','cm',1,'mess','muskel',10,65,'Geschätzter Umfang des Oberarms ohne Fett.'],
  ['kcal','Empfohlene Kalorienaufnahme','kcal',0,'mess','ink',800,6000,'Tagesempfehlung vom Bogen.'],
  ['zielg','Zielgewicht','kg',1,'rat','ink',30,200,'Gewicht, das der Bogen empfiehlt.'],
  ['kfett','Empfehlung Fett','kg',1,'rat','fett',-150,50,'Wie viel Fett du laut Bogen ab- oder aufbauen solltest.'],
  ['kmus','Empfehlung Muskeln','kg',1,'rat','muskel',-50,50,'Wie viel Muskelmasse du laut Bogen aufbauen solltest.'],
].map(([k,n,e,d,g,f,min,max,info]) => ({k,n,e,d,g,f,min,max,info}));

const SEG = [['la','Linker Arm'],['ra','Rechter Arm'],['ru','Rumpf'],['lb','Linkes Bein'],['rb','Rechtes Bein']];
for (const [s,n] of SEG) {
  const gross = s === 'ru', bein = s[1] === 'b';
  W.push({k:'m_'+s,n:n+' (Muskel)',e:'kg',d:gross?1:2,g:'segM',f:'muskel',min:gross?8:bein?2:.5,max:gross?70:bein?25:12,info:'Magermasse in diesem Körperteil.'});
  W.push({k:'mp_'+s,n:n+' (Muskel)',e:'%',d:1,g:'segMP',f:'muskel',min:30,max:250,info:'Magermasse im Verhältnis zum Normalwert.'});
  W.push({k:'f_'+s,n:n+' (Fett)',e:'kg',d:1,g:'segF',f:'fett',min:0,max:gross?100:40,info:'Fettmasse in diesem Körperteil.'});
  W.push({k:'fp_'+s,n:n+' (Fett)',e:'%',d:1,g:'segFP',f:'fett',min:0,max:1200,info:'Fettmasse im Verhältnis zum Normalwert.'});
}
const WM = Object.fromEntries(W.map(w => [w.k, w]));
const GRUPPEN = {basis:'Wichtigste Werte', wasser:'Körperwasser', aufbau:'Körperaufbau', kennzahl:'Kennzahlen', mess:'Weitere Messwerte', rat:'Empfehlung vom Bogen',
  segM:'Muskeln nach Körperteil', segMP:'Muskeln nach Körperteil, Vergleich zum Normalwert',
  segF:'Fett nach Körperteil', segFP:'Fett nach Körperteil, Vergleich zum Normalwert'};
// Reihenfolge der Diagramme im Verlauf
const VERLAUF = ['score','bmr','gewicht','smm','bfm','bmi','pbf','whr','vfl','tbw','icw','ecw','ecwr','protein','mineral','bmc','bcm','smi'];
const UMSTAENDE = ['Nüchtern','Nach dem Essen','Vor dem Training','Nach dem Training','Viel getrunken','Schlecht geschlafen','Krank'];

/* ---------- Formatierung ---------- */
const _nf = {};
function zahl(v, d) { return v == null ? '–' : (_nf[d] ??= new Intl.NumberFormat('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d})).format(v).replace('-', '−'); }
function mitEinheit(v, k) { const w = WM[k]; return zahl(v, w.d) + (w.e && v != null ? '\u00a0' + w.e : ''); }
function runde(v, d) { return Math.round((v + Number.EPSILON) * 10**d) / 10**d; }
function diffText(v, k, einheit = true) {
  const w = WM[k], r = runde(v, w.d);
  const e = !einheit || !w.e ? '' : '\u00a0' + (k === 'pbf' ? 'Prozentpunkte' : w.e);
  return (r > 0 ? '+' : r === 0 ? '±' : '') + zahl(r === 0 ? 0 : r, w.d) + e;
}
function leseZahl(t) {
  t = String(t ?? '').trim().replace(/[\s\u00a0%]/g, '').replace('−', '-');
  if (!t) return null;
  if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g,'').replace(',', '.') : t.replace(/,/g,'');
  else t = t.replace(',', '.');
  return /^-?\d*\.?\d+$|^-?\d+\.$/.test(t) ? +t : NaN;
}
function alsDatum(m) { const [j,mo,t] = m.datum.split('-').map(Number); const [h,mi] = (m.zeit || '12:00').split(':').map(Number); return new Date(j, mo-1, t, h, mi); }
function isoTag(d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
const _df = {
  lang: new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'long',year:'numeric'}),
  kurz: new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'short',year:'numeric'}),
  monat: new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}),
};
function datum(m, art = 'lang') { return _df[art].format(m instanceof Date ? m : alsDatum(m)); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* ---------- Abgeleitete Werte ---------- */
// Gibt eingetragene plus berechnete Werte zurück. b enthält die Schlüssel der berechneten.
function ergaenze(werte, profil) {
  const v = {...werte}, b = new Set(), h = profil?.groesse ? profil.groesse / 100 : null;
  const setze = (k, x) => { if (v[k] == null && x != null && Number.isFinite(x)) { v[k] = x; b.add(k); } };
  const hat = (...k) => k.every(x => v[x] != null);
  if (hat('gewicht','pbf')) setze('bfm', v.gewicht * v.pbf / 100);
  if (hat('gewicht','lbm')) setze('bfm', v.gewicht - v.lbm);
  if (hat('gewicht','bfm')) { setze('pbf', v.bfm / v.gewicht * 100); setze('lbm', v.gewicht - v.bfm); }
  if (hat('icw','ecw')) setze('tbw', v.icw + v.ecw);
  if (hat('ecw','tbw')) setze('ecwr', v.ecw / v.tbw);
  if (hat('lbm','tbw')) setze('dlm', v.lbm - v.tbw);
  if (hat('lbm')) setze('bmr', 370 + 21.6 * v.lbm);
  if (h) {
    if (hat('gewicht')) setze('bmi', v.gewicht / h**2);
    if (hat('lbm')) setze('ffmi', v.lbm / h**2);
    if (hat('m_la','m_ra','m_lb','m_rb')) setze('smi', (v.m_la + v.m_ra + v.m_lb + v.m_rb) / h**2);
  }
  return {v, b};
}

/* ---------- Normbereiche ---------- */
// Vergleichswerte wie auf dem Bogen: 100 % = Normalwert für Größe und Geschlecht.
let NORMEN_AKT = {}; // Normbereiche vom neuesten gescannten Bogen
function normal(profil) {
  if (!profil?.groesse) return null;
  const h2 = (profil.groesse/100)**2, mann = profil.geschlecht !== 'w';
  const g = h2 * (mann ? 22 : 21.5), fett = mann ? .15 : .23;
  return { gewicht: g, bfm: g*fett, smm: profil.smmNormal || (NORMEN_AKT.smm ? (NORMEN_AKT.smm[0]+NORMEN_AKT.smm[1])/2 : g*(1-fett)*(mann ? .5613 : .545)), smmGeschaetzt: !profil.smmNormal && !NORMEN_AKT.smm };
}
// Anteile an der normalen fettfreien Masse, gelten für Bögen ohne eigene Angabe
const ANTEIL = {lbm:1, slm:.944, tbw:.7345, icw:.4555, ecw:.279, protein:.1964, mineral:.068, bmc:.05595, bcm:.652};
function norm(k, profil, m) {
  if (m?.normen?.[k]) return m.normen[k];
  if (NORMEN_AKT[k]) return NORMEN_AKT[k];
  if (k.startsWith('mp_')) return k.endsWith('a') ? [85,115] : [90,110];
  if (k.startsWith('fp_')) return [80,160];
  if (!profil) return null;
  const mann = profil.geschlecht !== 'w', n = normal(profil);
  switch (k) {
    case 'gewicht': return n && [n.gewicht*.85, n.gewicht*1.15];
    case 'smm': return n && [n.smm*.9, n.smm*1.1];
    case 'bfm': return n && [n.bfm*.8, n.bfm*1.6];
    case 'adi': return [90,110];
    case 'pbf': return mann ? [10,20] : [18,28];
    case 'bmi': return [18.5,25];
    case 'ecwr': return [.36,.39];
    case 'vfl': return [1,9];
    case 'vfa': return [0,100];
    case 'whr': return mann ? [.8,.9] : [.75,.85];
  }
  if (ANTEIL[k] && n) { const x = n.gewicht * (mann ? .85 : .77) * ANTEIL[k]; return [x*.9, x*1.1]; }
  return null;
}
function lage(v, bereich) { return !bereich || v == null ? null : v < bereich[0] ? 'unter' : v > bereich[1] ? 'über' : 'im'; }
// Ist die Veränderung ein Fortschritt? true/false/null (neutral)
function fortschritt(k, von, nach, profil) {
  const w = WM[k], d = runde(nach - von, w.d);
  if (!d) return null;
  if (['gewicht','bmi','adi'].includes(k)) { const n = norm(k, profil); if (!n) return null; const ab = x => x < n[0] ? n[0]-x : x > n[1] ? x-n[1] : 0; return ab(von) ? ab(nach) < ab(von) : null; }
  if (['smm','score','lbm'].includes(k) || w.g === 'segM') return d > 0;
  if (['bfm','pbf','vfl','vfa'].includes(k)) {
    const n = norm(k, profil);
    if (n && nach < n[0] && k !== 'vfl') return null;
    return d < 0;
  }
  return null;
}

// Einordnung wie auf dem Bogen. ton: gut, acht oder neutral
const MEHR_IST_GUT = ['smm','lbm','slm','tbw','protein','mineral','bmc','bcm'];
const WENIGER_IST_GUT = ['pbf','bfm','whr','vfl','vfa','ecwr'];
function bewertung(k, v, profil, m) {
  const w = WM[k], n = norm(k, profil, m); if (!n || v == null) return null;
  const r = runde(v, w.d), a = runde(n[0], w.d), b = runde(n[1], w.d), l = r < a ? 'Unter' : r > b ? 'Über' : 'Normal';
  let ton = 'neutral';
  if (['icw','ecw'].includes(k)) ton = l === 'Normal' ? 'gut' : 'neutral';
  else if (l === 'Normal') ton = 'gut';
  else if (MEHR_IST_GUT.includes(k) || k.startsWith('mp_')) ton = l === 'Über' ? 'gut' : 'acht';
  else if (WENIGER_IST_GUT.includes(k) || k.startsWith('fp_')) ton = l === 'Über' ? 'acht' : 'neutral';
  else ton = 'acht';
  return {text:l, ton, a, b, d:w.d};
}
const TONFARBE = {gut:'gutf', acht:'achtf', neutral:'leise'};
// Position auf der Skala: 2 = Untergrenze, 4 = Obergrenze des Normbereichs
function balkenPos(k, v, profil, m) {
  const n = norm(k, profil, m); if (!n) return null;
  const nw = normal(profil), fest = {bmi:[10,15,18.5,22,25,30,35,40,45,50,55], ecwr:[.32,.34,.36,.38,.39,.4,.41,.42,.43,.44,.45],
    pbf:profil?.geschlecht === 'w' ? [8,13,18,23,28,33,38,43,48,53,58] : [0,5,10,15,20,25,30,35,40,45,50]}[k];
  const st = (s, x) => { if (x <= s[0]) return .1; for (let i = 1; i < s.length; i++) if (x <= s[i]) return i-1+(x-s[i-1])/(s[i]-s[i-1]); return 10; };
  if (fest) return st(fest, v);
  if (SKALA[k] && nw) return skalaPos(k, v/nw[k]*100);
  if (k === 'vfl' || k === 'vfa') return Math.min(v/(n[1] + (k === 'vfl' ? 1 : 0))*4, 10);
  return Math.min(Math.max(2 + (v-n[0])/(n[1]-n[0])*2, .1), 10);
}
// Körpertyp aus BMI und Körperfett
const TYPEN = [['Athletisch',0,0,2,1],['Übergewicht',2,0,1,1],['Adipös',3,0,1,1],['Muskulös',0,1,2,1],['Durchschnitt',2,1,1,2],['Leicht adipös',3,1,1,1],['Schlank muskulös',0,2,1,1],['Schlank',1,2,1,1],['Verdeckt adipös',3,2,1,2],['Dünn',0,3,1,1],['Etwas dünn',1,3,2,1]];
function koerpertyp(bmi, pbf, profil) {
  if (bmi == null || pbf == null) return null;
  const px = profil?.geschlecht === 'w' ? [8,18,23,28,38] : [0,10,15,20,30], py = [35,25,22,18.5,13];
  const pos = (s, v) => { const auf = s[1] > s[0]; for (let i = 1; i < 5; i++) if (auf ? v < s[i] : v > s[i]) return Math.max(i-1+(v-s[i-1])/(s[i]-s[i-1]), i === 1 ? .08 : 0); return 3.92; };
  const x = pos(px, pbf), y = pos(py, bmi), t = TYPEN.find(t => x >= t[1] && x < t[1]+t[3] && y >= t[2] && y < t[2]+t[4]);
  return {x, y, name:t?.[0] ?? '', px, py};
}

/* ---------- Muskel-Fett-Bild ---------- */
const SKALA = {
  gewicht:[55,70,85,100,115,130,145,160,175,190,205],
  smm:[70,80,90,100,110,120,130,140,150,160,170],
  bfm:[40,60,80,100,160,220,280,340,400,460,520],
};
function skalaPos(k, proz) { // 0..10
  const s = SKALA[k];
  if (proz <= s[0]) return .15;
  for (let i = 1; i < s.length; i++) if (proz <= s[i]) return i - 1 + (proz - s[i-1]) / (s[i] - s[i-1]);
  return 10;
}
function koerperform(v, profil) {
  const n = normal(profil);
  if (!n || v.gewicht == null || v.smm == null || v.bfm == null) return null;
  const z = ['gewicht','smm','bfm'].map(k => ({k, wert:v[k], proz:v[k]/n[k]*100}));
  z.forEach(x => x.pos = skalaPos(x.k, x.proz));
  const [g,m,f] = z.map(x => x.pos);
  const form = m > g + .2 && m > f + .2 ? 'D' : m < g - .2 && m < f - .2 ? 'C' : 'I';
  return {zeilen:z, form, titel:(g > 4 ? 'Überdurchschnittlicher' : g < 2 ? 'Unterdurchschnittlicher' : 'Normaler') + ` ${form}-Typ`, geschaetzt:n.smmGeschaetzt, text:{
    D:'Die Muskelmasse ragt heraus. Verglichen mit Gewicht und Fett hast du viel Muskulatur.',
    I:'Gewicht, Muskeln und Fett stehen in einem ausgeglichenen Verhältnis.',
    C:'Die Muskelmasse liegt hinter Gewicht und Fett. Muskelaufbau verändert dieses Bild am stärksten.'}[form]};
}

/* ---------- Trend ---------- */
function trend(punkte) { // punkte: [{t:ms, v}], Steigung pro Tag
  const n = punkte.length; if (n < 3) return null;
  const tage = (punkte[n-1].t - punkte[0].t) / 864e5; if (tage < 14) return null;
  const mx = punkte.reduce((s,p)=>s+p.t,0)/n, my = punkte.reduce((s,p)=>s+p.v,0)/n;
  let a=0,b=0; for (const p of punkte) { a += (p.t-mx)*(p.v-my); b += (p.t-mx)**2; }
  return b ? a/b*864e5 : null;
}

/* ---------- Prüfung beim Eintragen ---------- */
function pruefe(v, vorher) {
  const h = [];
  for (const k in v) { const w = WM[k]; if (v[k] < w.min || v[k] > w.max) h.push([k, `${w.n}: ${mitEinheit(v[k],k)} ist ungewöhnlich. Komma richtig gesetzt?`]); }
  const summe = (a, teile, tol, text) => { if (v[a] != null && teile.every(t => v[t] != null)) { const s = teile.reduce((x,t)=>x+v[t],0); if (Math.abs(s - v[a]) > tol) h.push([a, `${text} (${zahl(s,1)} statt ${zahl(v[a],1)}).`]); } };
  summe('tbw',['icw','ecw'],.3,'Intra- und extrazelluläres Wasser ergeben zusammen nicht das Gesamtkörperwasser');
  summe('gewicht',['lbm','bfm'],.4,'Fettfreie Masse und Fettmasse ergeben zusammen nicht das Gewicht');
  summe('lbm',['tbw','dlm'],.4,'Wasser und trockene Magermasse ergeben zusammen nicht die fettfreie Masse');
  if (v.gewicht && v.bfm != null && v.pbf != null && Math.abs(v.bfm/v.gewicht*100 - v.pbf) > .5) h.push(['pbf', `Fettmasse und Gewicht ergeben ${zahl(v.bfm/v.gewicht*100,1)} % Körperfett, eingetragen sind ${zahl(v.pbf,1)} %.`]);
  if (v.smm != null && v.gewicht && v.smm > v.gewicht*.65) h.push(['smm','Die Skelettmuskelmasse ist im Verhältnis zum Gewicht sehr hoch.']);
  if (vorher) for (const k of ['gewicht','smm']) if (v[k] != null && vorher[k] != null && Math.abs(v[k]/vorher[k]-1) > .1 && !h.some(x=>x[0]===k)) h.push([k, `${WM[k].n} weicht um mehr als 10 % von der vorigen Messung ab (${mitEinheit(vorher[k],k)}).`]);
  return h;
}

/* ---------- CSV ---------- */
const CSV_NAMEN = {
  datum:['date','datum','testdate','testdatetime','testdatumuhrzeit','messdatum','datetime','测试日期','날짜'], zeit:['time','uhrzeit','zeit','testtime'],
  gewicht:['weight','gewicht','체중'], smm:['skeletalmusclemass','smm','skelettmuskelmasse','골격근량'], bfm:['bodyfatmass','bfm','korperfettmasse','fettmasse','체지방량'],
  pbf:['percentbodyfat','pbf','bodyfatpercentage','korperfettanteil','prozentualerkorperfettanteil','체지방률'], score:['inbodyscore','inbodypunkte','inbodyergebnis','인바디점수'],
  icw:['intracellularwater','icw','intrazellulareswasser'], ecw:['extracellularwater','ecw','extrazellulareswasser'], tbw:['totalbodywater','tbw','gesamtkorperwasser'],
  ecwr:['ecwratio','ecwtbw','ecwverhaltnis','ezwverhaltnis','ecwtbwratio'], lbm:['leanbodymass','lbm','fatfreemass','ffm','fettfreiemasse'], dlm:['dryleanmass','trockenemagermasse'],
  slm:['softleanmass','slm','weichemagermasse'], protein:['protein','proteine'], mineral:['mineral','minerals','mineralien'], bmc:['bonemineralcontent','bmc','knochenmineralgehalt'], bcm:['bodycellmass','bcm','korperzellmasse'], bmi:['bmi','bodymassindex'],
  smi:['smi','skeletalmuscleindex','skelettmuskelindex'], bmr:['basalmetabolicrate','bmr','grundumsatz'], vfl:['visceralfatlevel','viszeralfettlevel'], vfa:['visceralfatarea','vfa','viszeralfettflache'],
  whr:['waisthipratio','whr','tailehuftverhaltnis','taillehuftverhaltnis'], phase:['wholebodyphaseangle','phaseangle','phasenwinkel','wholebodyphaseangle50khz'],
  geraet:['measurementdevice','device','gerat','messgerat','equip'],
  adi:['obesitydegree','fettleibigkeitsgrad'], au:['armcircumference','armumfang'], amu:['armmusclecircumference','armmuskelumfang'], zielg:['targetweight','zielgewicht'], kfett:['fatcontrol','empfehlungfett'], kmus:['musclecontrol','empfehlungmuskeln'],
  notiz:['note','notiz','notizen','memo'],
};
{ const en = {la:'leftarm',ra:'rightarm',ru:'trunk',lb:'leftleg',rb:'rightleg'};
  for (const s in en) { CSV_NAMEN['m_'+s] = [en[s]+'leanmass']; CSV_NAMEN['f_'+s] = [en[s]+'fatmass'];
    CSV_NAMEN['mp_'+s] = [en[s]+'leanmass%', en[s]+'lean%']; CSV_NAMEN['fp_'+s] = [en[s]+'fatmass%', en[s]+'fat%']; } }
function csvSchluessel(kopf) {
  const eigen = W.find(w => kopf.trim() === csvKopf(w)); if (eigen) return eigen.k;
  const roh = kopf.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC');
  const proz = /\(\s*%\s*\)/.test(roh);
  const kern = roh.replace(/[(\[].*?[)\]]/g,'').replace(/[^\p{L}\p{N}]/gu,'');
  if (proz) for (const k in CSV_NAMEN) if (CSV_NAMEN[k].includes(kern + '%')) return k;
  for (const k in CSV_NAMEN) if (CSV_NAMEN[k].includes(kern)) return proz && /^[mf]_/.test(k) ? '' : k;
  return '';
}
function csvKopf(w) { return w.n + (w.e ? ` [${w.e}]` : ''); }
function csvLesen(text) {
  text = text.replace(/^\ufeff/, '');
  const zeile1 = text.split(/\r?\n/, 1)[0];
  const tr = [';','\t',','].sort((a,b) => zeile1.split(b).length - zeile1.split(a).length)[0];
  const zeilen = []; let z = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i+1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === tr) { z.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i+1] === '\n') i++; z.push(f); f = ''; if (z.some(x => x.trim())) zeilen.push(z); z = []; }
    else f += c;
  }
  z.push(f); if (z.some(x => x.trim())) zeilen.push(z);
  return zeilen;
}
function csvDatum(t) {
  t = String(t ?? '').trim(); let m;
  const ok = (j,mo,d,h,mi) => { j=+j; mo=+mo; d=+d; const x = new Date(j,mo-1,d); return x.getMonth() === mo-1 && x.getDate() === d && j > 1990 && j < 2200 && +(h||0) < 24 && +(mi||0) < 60 ? {datum:isoTag(x), zeit: h != null && h !== '' ? String(h).padStart(2,'0')+':'+String(mi ?? 0).padStart(2,'0') : ''} : null; };
  if ((m = t.match(/^(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2})(?:\d{2})?)?$/))) return ok(m[1],m[2],m[3],m[4],m[5]);
  if ((m = t.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})\.?(?:[T ,]+(\d{1,2}):(\d{2}))?/))) return ok(m[1],m[2],m[3],m[4],m[5]);
  if ((m = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ ,]+(\d{1,2}):(\d{2}))?/))) return ok(m[3],m[2],m[1],m[4],m[5]);
  return null;
}
