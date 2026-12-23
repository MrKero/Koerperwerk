'use strict';
/* Ausgewählte Grafiken als Bild. Alles entsteht auf dem Gerät. */
const Bild = (() => {
  const B = 440, RAND = 18;
  // Zeichnet ein SVG aus der Seite mit den Farben und Schriften der Seite auf eine Leinwand.
  function svg(ctx, el, x0, y0) {
    const basis = el.getBoundingClientRect(), s = getComputedStyle;
    const geh = (n, op) => { for (const e of n.children) {
      const c = s(e); if (c.display === 'none') continue; const o = op * +c.opacity;
      if (e.tagName === 'g') { geh(e, o); continue; }
      const m = e.getScreenCTM(); if (!m) continue;
      ctx.save(); ctx.transform(m.a, m.b, m.c, m.d, m.e - basis.left + x0, m.f - basis.top + y0); ctx.globalAlpha = o;
      const z = k => +e.getAttribute(k) || 0;
      if (e.tagName === 'text') { ctx.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; ctx.textAlign = {middle:'center', end:'right'}[c.textAnchor] || 'left'; ctx.fillStyle = c.fill; ctx.fillText(e.textContent, z('x'), z('y')); ctx.restore(); continue; }
      const p = new Path2D();
      if (e.tagName === 'path') p.addPath(new Path2D(e.getAttribute('d'))); else if (e.tagName === 'line') { p.moveTo(z('x1'),z('y1')); p.lineTo(z('x2'),z('y2')); }
      else if (e.tagName === 'circle') p.arc(z('cx'),z('cy'),z('r'),0,7); else if (e.tagName === 'ellipse') p.ellipse(z('cx'),z('cy'),z('rx'),z('ry'),0,0,7); else if (e.tagName === 'rect') (z('rx') && p.roundRect ? p.roundRect(z('x'),z('y'),z('width'),z('height'),z('rx')) : p.rect(z('x'),z('y'),z('width'),z('height')));
      if (c.fill !== 'none' && e.tagName !== 'line') { ctx.fillStyle = c.fill; ctx.globalAlpha = o * +c.fillOpacity; ctx.fill(p, c.fillRule); ctx.globalAlpha = o; }
      if (c.stroke !== 'none') { ctx.strokeStyle = c.stroke; ctx.lineWidth = parseFloat(c.strokeWidth) || 1; ctx.lineJoin = c.strokeLinejoin; ctx.lineCap = c.strokeLinecap; ctx.setLineDash(c.strokeDasharray === 'none' ? [] : c.strokeDasharray.split(/[ ,]+/).map(parseFloat)); ctx.stroke(p); }
      ctx.restore(); } };
    geh(el, 1);
  }
  // karten: [{titel, rechts, html}] ; liefert Leinwände
  async function baue(karten, {dunkel, einzeln, unter}) {
    await document.fonts.ready;
    const buehne = document.createElement('div'); buehne.className = 'buehne ' + (dunkel ? 'dunkelbild' : 'hellbild'); buehne.setAttribute('aria-hidden','true');
    buehne.innerHTML = karten.map(k => `<div class="bk">${k.html}</div>`).join(''); document.body.append(buehne);
    try {
      Diagramm.zeichneIn(buehne);
      const f = n => getComputedStyle(buehne).getPropertyValue('--' + n).trim(), el = [...buehne.children].map((d,i) => { const v = d.querySelector('svg'), r = v.getBoundingClientRect(); return {...karten[i], v, h:r.height + 52}; });
      const male = liste => {
        const sp = liste.length > 5 ? 2 : 1, hoehe = Array(sp).fill(0), pos = liste.map(k => { const s = hoehe.indexOf(Math.min(...hoehe)), y = hoehe[s]; hoehe[s] += k.h + 14; return [s,y]; });
        const b = sp*(B+RAND) + RAND, h = 62 + Math.max(...hoehe) + 30, sk = Math.min(2.4, Math.sqrt(15e6 / (b*h)), 8000/h);
        const c = document.createElement('canvas'); c.width = Math.round(b*sk); c.height = Math.round(h*sk); const x = c.getContext('2d'); x.scale(sk, sk);
        x.fillStyle = f('grund'); x.fillRect(0,0,b,h); x.fillStyle = f('ink'); x.font = '600 24px "Barlow Semi",sans-serif'; x.fillText('Meine Körperanalyse', RAND, 38);
        x.font = '500 15px Barlow,sans-serif'; x.fillStyle = f('leise'); x.textAlign = 'right'; x.fillText(unter, b-RAND, 37); x.textAlign = 'left';
        liste.forEach((k,i) => { const px = RAND + pos[i][0]*(B+RAND), py = 56 + pos[i][1]; x.fillStyle = f('flaeche'); x.beginPath(); x.roundRect ? x.roundRect(px,py,B,k.h,20) : x.rect(px,py,B,k.h); x.fill();
          x.fillStyle = f('ink'); x.font = '600 18px "Barlow Semi",sans-serif'; x.fillText(k.titel, px+16, py+28); if (k.rechts) { x.textAlign = 'right'; x.fillText(k.rechts, px+B-16, py+28); x.textAlign = 'left'; } svg(x, k.v, px+16, py+42); });
        x.fillStyle = f('leise'); x.font = '500 13px Barlow,sans-serif'; x.fillText('Körperwerk', RAND, h-12); return c; };
      const l = einzeln ? el.map(k => male([k])) : [male(el)];
      return await Promise.all(l.map((c,i) => new Promise((ok,no) => c.toBlob(b => b ? ok(new File([b], `Koerperanalyse-${isoTag(new Date())}${einzeln ? '-' + (i+1) : ''}.png`, {type:'image/png'})) : no(new Error('Bild zu groß')), 'image/png'))));
    } finally { buehne.remove(); }
  }
  return {baue};
})();
