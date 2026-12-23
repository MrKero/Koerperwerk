'use strict';
/* Diagramme als SVG, ohne fremde Bibliothek. */
const Diagramm = (() => {
  const reg = new Map(); let nr = 0;

  function skala(min, max, n = 4) {
    const roh = (max - min) / n || 1, p = 10 ** Math.floor(Math.log10(roh)), f = roh / p;
    const s = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    const a = Math.floor(min / s + 1e-9) * s, t = [];
    for (let x = a; x < max + s * .999; x += s) t.push(+x.toFixed(8));
    return t;
  }
  // Beschriftet werden die echten Messtage; bei wenig Platz nur so viele, wie lesbar sind.
  function zeitTicks(zeiten, x, links, rechts) {
    const out = []; let frei = Infinity;
    for (let i = zeiten.length - 1; i >= 0; i--) { const n = new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'numeric',year:'2-digit'}).format(zeiten[i]), b = 50, m = Math.min(Math.max(x(zeiten[i]), links + b/2 - 8), rechts - b/2 + 8);
      if (m + b/2 + 6 <= frei) { out.push([m, n]); frei = m - b/2; } }
    return out;
  }

  // Platzhalter einfügen; gezeichnet wird, wenn die Breite bekannt ist.
  function linie(o) { o.ton ??= v => TONFARBE[bewertung(o.k, v, E.profil)?.ton] || 'ink'; const id = 'd' + (++nr); reg.set(id, {art:'linie', ...o}); return `<div class="dia" id="${id}" tabindex="0" role="img" aria-label="${esc(o.label)}"></div>`; }
  function balken(o) { const id = 'd' + (++nr); reg.set(id, {art:'balken', ...o}); return `<div class="dia" id="${id}" tabindex="0" role="img" aria-label="${esc(o.label)}"></div>`; }

  function zeichneLinie(el, o) {
    const B = Math.max(240, el.clientWidth), H = o.hoehe || 168, L = 44, R = o.reihen.length > 1 ? 56 : 14, O = 10, U = 24;
    const alle = o.reihen.flatMap(r => r.punkte), vs = alle.map(p => p.v);
    let min = Math.min(...vs), max = Math.max(...vs);
    if (o.ziel != null) { min = Math.min(min, o.ziel); max = Math.max(max, o.ziel); }
    const einzel = o.reihen.length === 1, zahlen = einzel && o.reihen[0].punkte.length <= 9;
    const luft = Math.max((max - min) * (zahlen ? .24 : .12), 10 ** -WM[o.k].d * 4); min -= luft; max += luft; if (min < 0 && Math.min(...vs) >= 0) min = 0;
    const ty = skala(min, max), y0 = ty[0], y1 = ty.at(-1);
    let t0 = Math.min(...alle.map(p => p.t)), t1 = Math.max(...alle.map(p => p.t)); if (t0 === t1) { t0 -= 864e5*7; t1 += 864e5*7; }
    const x = t => L + (t - t0) / (t1 - t0) * (B - L - R), y = v => O + (y1 - v) / (y1 - y0) * (H - O - U);
    const d = Math.max(0, ...ty.map(t => { const s = String(t); return s.includes('.') ? s.split('.')[1].length : 0; }));
    let s = '';
    if (o.norm) { const a = Math.max(o.norm[0], y0), b = Math.min(o.norm[1], y1); if (b > a) s += `<rect class="band" x="${L}" y="${y(b)}" width="${B-L-R}" height="${y(a)-y(b)}"/>`; }
    for (const t of ty) s += `<line class="gitter" x1="${L}" x2="${B-R}" y1="${y(t)}" y2="${y(t)}"/><text class="achse" x="${L-8}" y="${y(t)+4}" text-anchor="end">${zahl(t, d)}</text>`;
    for (const [m, n] of zeitTicks([...new Set(alle.map(p => p.t))].sort((a,b) => a-b), x, L, B-R)) s += `<text class="achse" x="${m}" y="${H-5}" text-anchor="middle">${n}</text>`;
    if (o.ziel != null) s += `<line class="ziel" x1="${L}" x2="${B-R}" y1="${y(o.ziel)}" y2="${y(o.ziel)}"/><text class="zieltext" x="${L+4}" y="${y(o.ziel)-5}">Ziel ${zahl(o.ziel, WM[o.k].d)}</text>`;
    const enden = [];
    for (const r of o.reihen) {
      const p = r.punkte.map(q => [x(q.t), y(q.v)]);
      s += `<path class="linie" ${r.gestrichelt ? 'stroke-dasharray="5 5"' : ''} style="stroke:var(--${einzel ? 'strang' : o.farbe})" d="M${p.map(q => q.map(z => z.toFixed(1)).join(' ')).join('L')}"/>`;
      if (einzel) { let frei = -99; if (p.length <= 40) p.forEach((q, i) => { const v = r.punkte[i].v; s += `<circle class="punkt" style="fill:var(--${o.ton(v)});stroke:var(--flaeche)" cx="${q[0]}" cy="${q[1]}" r="5.5"/>`;
        if (zahlen && q[0] - frei > 38) { frei = q[0]; s += `<text class="pzahl" x="${Math.max(q[0], L+16)}" y="${q[1]-11}" text-anchor="middle">${zahl(v, WM[o.k].d)}</text>`; } }); }
      else if (p.length <= 26) for (const q of p) s += `<circle class="punkt" style="fill:${r.gestrichelt ? 'var(--flaeche)' : `var(--${o.farbe})`};stroke:${r.gestrichelt ? `var(--${o.farbe})` : 'var(--flaeche)'}" cx="${q[0]}" cy="${q[1]}" r="4"/>`;
      if (r.name) enden.push([p.at(-1)[1], r.name]);
    }
    enden.sort((a,b) => a[0]-b[0]); for (let i = 1; i < enden.length; i++) if (enden[i][0] - enden[i-1][0] < 14) enden[i][0] = enden[i-1][0] + 14;
    for (const [yy, n] of enden) s += `<text class="ende" x="${B-R+8}" y="${yy+4}">${esc(n)}</text>`;
    el.innerHTML = `<svg width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" aria-hidden="true">${s}<g class="zeiger"></g></svg><div class="tipp" hidden></div>`;

    const zeiten = [...new Set(alle.map(p => p.t))].sort((a,b) => a-b), z = el.querySelector('.zeiger'), tipp = el.querySelector('.tipp');
    let akt = zeiten.length - 1;
    const zeige = i => {
      akt = i; const t = zeiten[i], xx = x(t);
      const tr = o.reihen.map(r => [r, r.punkte.find(p => p.t === t)]).filter(a => a[1]);
      z.innerHTML = `<line x1="${xx}" x2="${xx}" y1="${O}" y2="${H-U}"/>` + tr.map(([,p]) => `<circle cx="${xx}" cy="${y(p.v)}" r="7" style="fill:var(--${einzel ? o.ton(p.v) : o.farbe})"/>`).join('');
      tipp.innerHTML = `<b>${tr.map(([r,p]) => (r.name ? esc(r.name) + ' ' : '') + mitEinheit(p.v, o.k)).join('<br>')}</b><span>${datum(new Date(t), 'kurz')}</span>`;
      tipp.hidden = false; const b = tipp.offsetWidth; tipp.style.left = Math.min(Math.max(xx - b/2, 0), B - b) + 'px';
    };
    const weg = () => { z.innerHTML = ''; tipp.hidden = true; };
    el.onpointermove = el.onpointerdown = e => { const px = e.clientX - el.getBoundingClientRect().left; let n = 0; zeiten.forEach((t,i) => { if (Math.abs(x(t)-px) < Math.abs(x(zeiten[n])-px)) n = i; }); zeige(n); };
    el.onpointerleave = el.onblur = weg; el.onpointercancel = weg;
    el.onkeydown = e => { const r = {ArrowLeft:-1, ArrowRight:1}[e.key]; if (r) { e.preventDefault(); zeige(tipp.hidden ? akt : Math.min(Math.max(akt + r, 0), zeiten.length-1)); } if (e.key === 'Escape') weg(); };
  }

  // Veränderung je Zeitabschnitt: Fett und fettfreie Masse nebeneinander um die Nulllinie
  function zeichneBalken(el, o) {
    const B = Math.max(240, el.clientWidth), H = 190, L = 44, R = 8, O = 10, U = 24;
    const vs = o.daten.flatMap(d => [d.fett, d.frei, 0]);
    const ty = skala(Math.min(...vs) - .2, Math.max(...vs) + .2), y0 = ty[0], y1 = ty.at(-1);
    const y = v => O + (y1 - v) / (y1 - y0) * (H - O - U), fb = (B - L - R) / o.daten.length, bb = Math.min(16, (fb - 8) / 2);
    let s = ty.map(t => `<line class="${t === 0 ? 'null' : 'gitter'}" x1="${L}" x2="${B-R}" y1="${y(t)}" y2="${y(t)}"/><text class="achse" x="${L-8}" y="${y(t)+4}" text-anchor="end">${zahl(t, Number.isInteger(ty[1]-ty[0]) ? 0 : 1)}</text>`).join('');
    const stab = (x, v, f) => { const h = Math.abs(y(v) - y(0)), r = Math.min(4, h, bb/2), n = y(v), z = y(0), c = v >= 0 ? 1 : -1; return h < .3 ? '' : `<path style="fill:var(--${f})" d="M${x} ${z}V${n+r*c}Q${x} ${n} ${x+r} ${n}H${x+bb-r}Q${x+bb} ${n} ${x+bb} ${n+r*c}V${z}Z"/>`; };
    const jede = Math.ceil(o.daten.length / Math.max(1, Math.floor((B-L-R) / 58)));
    o.daten.forEach((d, i) => { const m = L + fb * (i + .5);
      s += `<g class="stab">${stab(m - bb - 1, d.fett, 'fett')}${stab(m + 1, d.frei, 'muskel')}</g>`;
      if ((o.daten.length - 1 - i) % jede === 0) s += `<text class="achse" x="${m}" y="${H-5}" text-anchor="middle">${new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'numeric',year:'2-digit'}).format(d.t)}</text>`; });
    el.innerHTML = `<svg width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" aria-hidden="true">${s}</svg><div class="tipp" hidden></div>`;
    const tipp = el.querySelector('.tipp'), g = [...el.querySelectorAll('.stab')]; let akt = o.daten.length - 1;
    const zeige = i => { akt = i; const d = o.daten[i]; g.forEach((q,j) => q.style.opacity = j === i ? 1 : .35);
      tipp.innerHTML = `<b>Fett ${diffText(d.fett,'bfm')}<br>Fettfrei ${diffText(d.frei,'lbm')}</b><span>${datum(new Date(d.von),'kurz')} bis ${datum(new Date(d.t),'kurz')}</span>`;
      tipp.hidden = false; const b = tipp.offsetWidth; tipp.style.left = Math.min(Math.max(L + fb*(i+.5) - b/2, 0), B - b) + 'px'; };
    const weg = () => { tipp.hidden = true; g.forEach(q => q.style.opacity = 1); };
    el.onpointermove = el.onpointerdown = e => zeige(Math.min(Math.max(Math.floor((e.clientX - el.getBoundingClientRect().left - L) / fb), 0), g.length-1));
    el.onpointerleave = el.onblur = el.onpointercancel = weg;
    el.onkeydown = e => { const r = {ArrowLeft:-1, ArrowRight:1}[e.key]; if (r) { e.preventDefault(); zeige(tipp.hidden ? akt : Math.min(Math.max(akt + r, 0), g.length-1)); } if (e.key === 'Escape') weg(); };
  }
  const zeichne = el => { const o = reg.get(el.id); if (o && el.clientWidth) (o.art === 'linie' ? zeichneLinie : zeichneBalken)(el, o); };
  const ro = new ResizeObserver(es => es.forEach(e => { if (e.target._b !== e.target.clientWidth) { e.target._b = e.target.clientWidth; zeichne(e.target); } }));
  function starte(wurzel) { ro.disconnect(); const da = [...document.querySelectorAll('.dia')]; for (const id of reg.keys()) if (!da.some(e => e.id === id)) reg.delete(id); da.forEach(e => { e._b = e.clientWidth; zeichne(e); ro.observe(e); }); }

  function funke(werte, farbe) {
    if (werte.length < 2) return '<span class="funke"></span>';
    const mi = Math.min(...werte), ma = Math.max(...werte), s = ma - mi || 1;
    const p = werte.map((v,i) => [3 + i/(werte.length-1)*58, 21 - (v-mi)/s*18]);
    return `<svg class="funke" width="66" height="24" viewBox="0 0 66 24" aria-hidden="true"><path style="stroke:var(--${farbe})" d="M${p.map(q => q.map(z=>z.toFixed(1)).join(' ')).join('L')}"/><circle style="fill:var(--${farbe})" cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="3"/></svg>`;
  }

  /* Körperfigur, von hinten gesehen: linke Körperseite links */
  const FORM = {
    la:'M61 72C49 73 44 84 41 100L26 172C23 184 38 189 42 178L59 126C64 110 67 88 61 72Z',
    lb:'M71 188C84 194 91 196 98 196L95 262C94 280 93 302 91 332C90 342 76 342 75 332C73 304 69 288 69 262C67 236 66 210 71 188Z',
    ru:'M67 70C78 62 122 62 133 70C140 84 135 108 130 126C127 142 129 164 129 184C112 194 88 194 71 184C71 164 73 142 70 126C65 108 60 84 67 70Z',
  };
  /* Fünfeck: jede Ecke ein Körperteil, je weiter außen, desto höher der Prozentwert zum Normalwert */
  const ECKEN = [['ru',-90],['ra',-18],['rb',54],['lb',126],['la',198]];
  function pentagon({werte, vorher, farbe, zone, muskel}) {
    const mx = 200, my = 218, R = 118, pr = ECKEN.flatMap(([s]) => [werte[s]?.p, vorher?.[s]]).filter(p => p != null);
    const lo = muskel ? 40 : 0, hi = Math.max(muskel ? 130 : 200, Math.ceil(Math.max(0, ...pr) / 20) * 20);
    const pkt = (g, p) => { const r = Math.min(Math.max((p-lo)/(hi-lo), .03), 1) * R, w = g*Math.PI/180; return [mx + r*Math.cos(w), my + r*Math.sin(w)].map(z => z.toFixed(1)).join(' '); };
    const ring = p => 'M' + ECKEN.map(([,g]) => pkt(g, p)).join('L') + 'Z';
    const fl = f => 'M' + ECKEN.map(([s,g]) => pkt(g, f(s))).join('L') + 'Z', voll = ECKEN.every(([s]) => werte[s]?.p != null);
    let o = `<path class="pring" d="${ring(hi)}"/><path class="pzone" fill-rule="evenodd" d="${fl(s => zone(s)[1])}${fl(s => zone(s)[0])}"/>` + ECKEN.map(([,g]) => `<path class="pachse" d="M${mx} ${my}L${pkt(g,hi)}"/>`).join('');
    const maennchen = Object.entries({la:FORM.la, lb:FORM.lb, ru:FORM.ru}).map(([s,d]) => `<path class="pfigur" d="${d}"/>` + (s === 'ru' ? '' : `<path class="pfigur" transform="translate(200 0) scale(-1 1)" d="${d}"/>`)).join('');
    o += `<g transform="translate(${mx-49} ${my-90}) scale(.49)"><ellipse class="pfigur" cx="100" cy="32" rx="17" ry="21"/><path class="pfigur" d="M92 50H108V64H92Z"/>${maennchen}</g><path class="pnorm" d="${ring(100)}"/>`;
    if (vorher && ECKEN.every(([s]) => vorher[s] != null)) o += `<path class="pvor" d="${fl(s => vorher[s])}"/>`;
    if (voll) o += `<path class="pwert" style="fill:var(--${farbe});stroke:var(--${farbe})" d="${fl(s => werte[s].p)}"/>` + ECKEN.map(([s,g]) => { const [x,y] = pkt(g, werte[s].p).split(' '); return `<circle class="punkt" style="fill:var(--${farbe});stroke:var(--flaeche)" cx="${x}" cy="${y}" r="5"/>`; }).join('');
    const orte = {ru:[200,18,'middle'], ra:[322,150,'start'], la:[78,150,'end'], lb:[112,336,'middle'], rb:[288,336,'middle']};
    for (const [s] of ECKEN) { const [x,y,a] = orte[s], w = werte[s] || {}, n = SEG.find(q => q[0] === s)[1];
      const bw = bewertung((muskel ? 'mp_' : 'fp_') + s, w.p), zeile = [w.kg != null ? zahl(w.kg, WM[(muskel ? 'm_' : 'f_') + s].d) + ' kg' : w.p != null ? '' : '–', w.p != null ? zahl(w.p,1) + ' %' : '', bw?.text].filter(Boolean);
      o += `<g class="pecke" data-a="segment" data-s="${s}" role="button" tabindex="0" aria-label="${n}: ${zeile.join(', ')}"><rect class="ptreff" x="${a === 'middle' ? x-62 : a === 'start' ? x-6 : x-76}" y="${y-18}" width="${a === 'middle' ? 124 : 82}" height="74"/><text class="pname" x="${x}" y="${y}" text-anchor="${a}">${n}</text>${zeile.map((t,i) => `<text class="${t === bw?.text ? 'pstat t-' + bw.ton : i ? 'pproz' : 'pkg'}" x="${x}" y="${y+19+i*17}" text-anchor="${a}">${t}</text>`).join('')}</g>`; }
    return `<svg class="pentagon" viewBox="0 0 400 392" role="group" aria-label="Segmentale Analyse">${o}</svg>`;
  }
  function kacheln(l) { const b = 408, k = b / l.length; return `<svg class="kachelbild" width="${b}" height="74" viewBox="0 0 ${b} 74">${l.map((x,i) => `<text class="achse" x="${i*k}" y="16">${x.n}</text><text class="kzahl" x="${i*k}" y="44">${x.w}</text><text class="achse" x="${i*k}" y="66">${x.d}</text>`).join('')}</svg>`; }
  function mfa(f, namen, weit) { return `<svg class="mfabild" width="408" height="104" viewBox="0 0 408 104">${f.zeilen.map((z,i) => `<text class="ptext" x="0" y="${i*32+27}">${namen[z.k][0]}</text><rect class="pzone" rx="4" x="${70+520/weit}" y="${i*32+10}" width="${520/weit}" height="24"/><rect style="fill:var(--${TONFARBE[bewertung(z.k, z.wert, namen.profil)?.ton] || 'ink'})" x="70" y="${i*32+16}" width="${z.pos/weit*260}" height="12" rx="6"/><text class="ptext" x="408" y="${i*32+27}" text-anchor="end">${mitEinheit(z.wert,z.k)}</text>`).join('')}</svg>`; }
  // Körpertyp: BMI nach oben, Körperfett nach rechts
  function typkarte(jetzt, vorher) {
    const L = 38, O = 4, B = 90, H = 70, wort = {'Schlank muskulös':['Schlank','muskulös'],'Verdeckt adipös':['Verdeckt','adipös'],'Leicht adipös':['Leicht','adipös']};
    let s = TYPEN.map(([n,x,y,b,h]) => `<rect class="${n === jetzt.name ? 'tzelle tan' : 'tzelle'}" x="${L+x*B+1}" y="${O+y*H+1}" width="${b*B-2}" height="${h*H-2}" rx="9"/>${(wort[n] || [n]).map((t,i) => `<text class="${n === jetzt.name ? 'ttext tfett' : 'ttext'}" x="${L+x*B+9}" y="${O+y*H+18+i*15}">${t}</text>`).join('')}`).join('');
    [1,2,3].forEach(i => { s += `<text class="achse" x="${L+i*B}" y="${O+4*H+17}" text-anchor="middle">${zahl(jetzt.px[i],0)}</text><text class="achse" x="${L-6}" y="${O+i*H+4}" text-anchor="end">${zahl(jetzt.py[i], jetzt.py[i] % 1 ? 1 : 0)}</text>`; });
    s += `<text class="achse" x="${L+4*B}" y="${O+4*H+34}" text-anchor="end">Körperfett in %</text><text class="achse" x="0" y="${O+12}">BMI</text>`;
    const pt = q => [L+q.x*B, O+q.y*H];
    if (vorher) { const [a,b] = pt(vorher), [c,d] = pt(jetzt); s += `<line class="tweg" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/><circle class="tvor" cx="${a}" cy="${b}" r="5"/>`; }
    const [x,y] = pt(jetzt); s += `<circle class="tpunkt" cx="${x}" cy="${y}" r="7"/>`;
    return `<svg class="typkarte" viewBox="0 0 400 326" role="img" aria-label="Körpertyp: ${jetzt.name}">${s}</svg>`;
  }
  const zeichneIn = w => w.querySelectorAll('.dia').forEach(zeichne);
  return {linie, balken, starte, zeichneIn, funke, pentagon, kacheln, mfa, typkarte};
})();
