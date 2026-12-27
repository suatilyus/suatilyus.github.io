/* Karavan kalıbı: aynı kadrajdan çekilmiş 4 fotoğrafı tanır, karavanı keser, Suat'ın siyah konturunu,
   gölgesini ve kapalı plakayı oturtur; sitenin kullandığı bütün dosyaları üretir. Panel kullanır. */
window.KALIP = (() => {
  const SIRA = ['sag', 'on', 'sol', 'arka'], AD = {sag: 'sağ taraf', on: 'ön', sol: 'sol taraf', arka: 'arka'};
  let K = null, KOK = '';
  const resim = u => new Promise((r, j) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => j(new Error('Görsel açılamadı: ' + String(u).split('/').pop().slice(0, 40))); i.src = u; });
  const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
  const ctx = c => { const x = c.getContext('2d', {willReadFrequently: false}); x.imageSmoothingQuality = 'high'; return x; };
  const b64 = (c, t, q) => { const u = c.toDataURL(t, q); if (u.length < 100) throw new Error('Görsel hazırlanamadı, sekmeleri kapatıp tekrar dene.'); return u.split(',')[1]; };

  async function hazir(kok) {
    if (K) return K; KOK = kok;
    K = await fetch(kok + 'kalip.json').then(r => { if (!r.ok) throw new Error('Kalıp okunamadı.'); return r.json(); });
    for (const n of SIRA) { const b = atob(K.yuz[n].resim); K.yuz[n].alan = i => (b.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1; }
    return K;
  }
  /* which side is this photo? compares only the background around the van */
  async function tani(file) {
    const url = URL.createObjectURL(file), img = await resim(url);
    if (Math.abs(img.naturalWidth / img.naturalHeight - 4 / 3) > .02) return {img, url, yuz: null, fark: 999};
    let c = img; for (let w = 800; w >= 40; w /= 2.115) { const n = tuval(Math.max(40, w), Math.max(30, w * .75)); ctx(n).drawImage(c, 0, 0, n.width, n.height); c = n; }
    const k = tuval(40, 30); ctx(k).drawImage(c, 0, 0, 40, 30);
    const d = k.getContext('2d').getImageData(0, 0, 40, 30).data; let en = null, fark = 999;
    for (const n of SIRA) { let t = 0, s = 0; K.yuz[n].iz.forEach((v, i) => { if (v < 0) return; s++; t += Math.abs((d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3 - v); }); if (t / s < fark) { fark = t / s; en = n; } }
    return {img, url, yuz: fark < 14 ? en : null, fark};
  }
  /* lift a side that was shot in shadow: only lightness changes, colours stay */
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, fi = t => t > .206893 ? t * t * t : (t - 16 / 116) / 7.787;
  const LIN = Float32Array.from({length: 256}, (_, i) => { i /= 255; return i <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4; });
  const GAM = Uint8Array.from({length: 4097}, (_, i) => { i /= 4096; return Math.round(255 * (i <= .0031308 ? 12.92 * i : 1.055 * i ** (1 / 2.4) - .055)); });
  function isik(c, [taban, kat]) {
    const x = c.getContext('2d'), I = x.getImageData(0, 0, c.width, c.height), d = I.data;
    const T = Float32Array.from({length: 1025}, (_, i) => { const y = i / 1024, L = (116 * f(y) - 16) * 2.55, M = Math.max(0, Math.min(255, (L - taban) * kat)) / 2.55; return fi((M + 16) / 116); });
    for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]], y = .2126 * r + .7152 * g + .0722 * b, k = y > 1e-5 ? T[Math.round(y * 1024)] / y : 0;
      d[i] = GAM[Math.min(4096, r * k * 4096 | 0)]; d[i + 1] = GAM[Math.min(4096, g * k * 4096 | 0)]; d[i + 2] = GAM[Math.min(4096, b * k * 4096 | 0)]; }
    x.putImageData(I, 0, 0);
  }
  /* photo → cut-out van with outline, trimmed with a 40 px margin. olcek 1 = PNG size, 1.25 = zoom size */
  async function kes(img, n, olcek) {
    const Y = K.yuz[n], [x0, y0, x1, y1] = Y.kutu, w = x1 - x0 + 80, h = y1 - y0 + 80, s = olcek;
    const [mas, kon] = await Promise.all([resim(KOK + n + '-maske.png'), resim(KOK + n + '-kontur.png')]);
    const c = tuval(w * s, h * s), x = ctx(c), [a, b, tx, d, e, ty] = Y.m, k = 1600 / img.naturalWidth, ox = 40 - x0, oy = 40 - y0;
    x.setTransform(a * k * s, d * k * s, b * k * s, e * k * s, (tx + ox) * s, (ty + oy) * s); x.drawImage(img, 0, 0);
    x.setTransform(s, 0, 0, s, ox * s, oy * s); x.globalCompositeOperation = 'destination-in'; x.drawImage(mas, 0, 0);
    x.globalCompositeOperation = 'source-over'; x.setTransform(1, 0, 0, 1, 0, 0);
    if (Y.isik) isik(c, Y.isik);
    x.setTransform(s, 0, 0, s, ox * s, oy * s); x.drawImage(kon, 0, 0);
    return c;
  }
  const beyaz = (w, h) => { const c = tuval(w, h), x = ctx(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return [c, x]; };
  /* the 6 colours of the artwork (not of the windows, tyres or street) */
  function renkler(imgs) {
    /* the sunny right side gives the truest colours; only flat areas count, so outlines don't muddy them */
    const P = [], kaynak = imgs.sag ? ['sag'] : SIRA.filter(n => imgs[n]);
    for (const n of kaynak) { const c = tuval(640, 480), Y = K.yuz[n]; ctx(c).drawImage(imgs[n], 0, 0, 640, 480); if (Y.isik) isik(c, Y.isik);
      const d = c.getContext('2d').getImageData(0, 0, 640, 480).data, fark = (i, j) => Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]);
      for (let y = 2; y < 478; y += 2) for (let x = 2; x < 638; x += 2) { if (!Y.alan((y >> 2) * 160 + (x >> 2))) continue; const i = (y * 640 + x) * 4;
        if (Math.max(d[i], d[i + 1], d[i + 2]) > 95 && fark(i, i + 8) < 30 && fark(i, i - 8) < 30 && fark(i, i + 5120) < 30 && fark(i, i - 5120) < 30) P.push([d[i], d[i + 1], d[i + 2]]); } }
    if (P.length < 50) return ['#E4C99C', '#E8712A', '#F2A01E', '#F08AA0', '#8A9A2E', '#1F6E93'];
    const D = (a, b) => 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2;
    let C = [P[P.length >> 1]]; const uz = P.map(p => D(p, C[0]));
    while (C.length < 14) { let m = 0; uz.forEach((v, i) => { if (v > uz[m]) m = i; }); C.push(P[m]); P.forEach((p, i) => { uz[i] = Math.min(uz[i], D(p, P[m])); }); }
    let N;
    for (let t = 0; t < 14; t++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of P) { let m = 0, e = 1e9; C.forEach((c, i) => { const v = D(p, c); if (v < e) { e = v; m = i; } }); const s = S[m]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
      C = C.map((c, i) => S[i][3] ? S[i].slice(0, 3).map(v => v / S[i][3]) : c); N = S.map(s => s[3]); }
    const canli = c => (Math.max(...c) - Math.min(...c)) / 255, sec = [];
    const aday = C.map((c, i) => ({c, p: Math.sqrt(N[i] / P.length) * (.25 + canli(c) * 1.3)})).filter((a, i) => N[i] > P.length * .003);
    while (sec.length < 6 && aday.length) { let m = 0, e = -1; aday.forEach((a, i) => { const u = sec.length ? Math.min(...sec.map(s => D(a.c, s))) : 1e5, v = a.p * Math.min(1, u / 28000) ** 1.2; if (v > e) { e = v; m = i; } }); sec.push(aday.splice(m, 1)[0].c); }
    while (sec.length < 6) sec.push(sec[sec.length - 1]);
    const hue = c => { const [r, g, b] = c, M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m || 1; return M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; };
    return sec.sort((a, b) => (canli(a) < .22 ? -1 : hue(a)) - (canli(b) < .22 ? -1 : hue(b))).map(c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase());
  }
  /* everything the site needs. yeni: {sag: Image,…} new photos; eski: {on: Image,…} transparent PNGs already on the site */
  async function paket(g, yeni, eski, renk, adim) {
    const out = {}, kesik = {}, y = 'karavan/img/' + g + '-', say = Object.keys(yeni).length + 2; let i = 0;
    for (const n of SIRA) {
      if (yeni[n]) {
        adim(AD[n] + ' kesiliyor', ++i / say); await new Promise(r => setTimeout(r, 30));
        const c = kesik[n] = await kes(yeni[n], n, 1); out[y + n + '.png'] = b64(c, 'image/png');
        const h = await kes(yeni[n], n, 1.25), [b, bx] = beyaz(h.width + 50, h.height + 50); bx.drawImage(h, 25, 25); out[y + n + '-buyuk.jpg'] = b64(b, 'image/jpeg', .9); h.width = b.width = 0;
      } else kesik[n] = eski[n];
      const [x0, y0] = K.yuz[n].kutu, [v, vx] = beyaz(1260, 685), k = 1260 / K.cerceve[0]; vx.setTransform(k, 0, 0, k, 0, 0); vx.drawImage(kesik[n], x0 - 40, y0 - 40); out[y + n + '.jpg'] = b64(v, 'image/jpeg', .88);
    }
    adim('4 açı sayfası', ++i / say); await new Promise(r => setTimeout(r, 30));
    out[y + '4aci.jpg'] = await sayfa(kesik, renk);
    const s = kesik.sag, w = s.width || s.naturalWidth, h = s.height || s.naturalHeight, a = tuval(760, 760 * (h - 80) / (w - 80)); ctx(a).drawImage(s, 40, 40, w - 80, h - 80, 0, 0, a.width, a.height); out[y + 'ana.png'] = b64(a, 'image/png');
    return {dosyalar: out, anaH: a.height};
  }
  async function sayfa(kesik, renk) {
    const bg = await resim(KOK + 'sayfa.jpg'), c = tuval(bg.naturalWidth, bg.naturalHeight), x = ctx(c); x.drawImage(bg, 0, 0);
    for (const [n, cx, alt] of [['sag', 880, 1760], ['arka', 1960, 1760], ['on', 450, 2720], ['sol', 1520, 2720]]) { const s = kesik[n], w = (s.naturalWidth || s.width) * .93, h = (s.naturalHeight || s.height) * .93; x.drawImage(s, cx - w / 2, alt - h + 37, w, h); }
    for (let i = 0; i < 6; i++) { const r = await resim(KOK + '../img/halka-' + (i + 1) + '.webp'), cx = 212 + i * 165; x.fillStyle = renk[i]; x.beginPath(); x.arc(cx, 3064, 60, 0, 7); x.fill(); x.drawImage(r, cx - 70, 3064 - 69, 140, 138); }
    return b64(c, 'image/jpeg', .88);
  }
  return {SIRA, AD, hazir, tani, kes, renkler, paket, sayfa, resim, isik};
})();
