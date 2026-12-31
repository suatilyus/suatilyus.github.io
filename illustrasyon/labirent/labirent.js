/* suatilyus — labirent galeri (İllüstrasyon)

   Nasıl çalışır:
   - ayarlar.json: görsel dosyaları, sesler, hız, varsayılan oda düzeni.
   - veri/site.json (Müdüriyet yazar): illustrasyon listesi (her çizimde isteğe bağlı "oda") ve
     galeri.odalar (odalar ve kapıları). galeri yoksa ayarlar.json > varsayilan kullanılır.
   - Bir oda:  {id, ad, arka?, zemin?, gizli?, kapilar:[{hedef, sira?, gizli?}]}
       sira = kapıdan önce kaç çizim var (0 = en sol, yazılmazsa en sağ).
       Kapılar iki yönlü: A'dan B'ye kapı varsa B'de A'ya dönüş kapısı kendiliğinden açılır.
       gizli oda / gizli kapı: levhası yok, GİR düğmesi çıkmaz; kapının yerine basınca ya da ↑ ile girilir.
   - İleride eklemek için kancalar: Labirent.on('adim'|'yuru'|'dur'|'oda'|'kapi'|'ac'|'kapa', fn)
     karakter animasyonu, ses, canlı panel bunlara bağlanır. */
{
const $ = id => document.getElementById(id);
const BASE = new URL('.', document.currentScript.src).href;          // .../illustrasyon/labirent/
const SITE = new URL('../../', document.currentScript.src).href;      // site kökü
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const g = yol => yol ? new URL(yol, BASE).href : '';

/* ---------- olaylar (kancalar) ---------- */
const dinleyen = {};
const on = (ad, fn) => ((dinleyen[ad] ||= []).push(fn), () => dinleyen[ad] = dinleyen[ad].filter(f => f !== fn));
const emit = (ad, veri) => (dinleyen[ad] || []).forEach(fn => { try { fn(veri); } catch (e) { console.error(e); } });

/* ---------- ses ---------- */
let AYAR = {}, sesler = {};
function ses(ad) {
  const yol = AYAR.sesler && AYAR.sesler[ad]; if (!yol) return;
  try { const a = (sesler[ad] ||= new Audio(g(yol))); a.currentTime = 0; a.play().catch(() => {}); } catch (e) {}
}

/* ---------- odaları kur ---------- */
const temizId = s => String(s || '').toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => ({ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u'}[c])).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'oda';
function odalarHazirla(D) {
  const kaynak = (D.galeri && Array.isArray(D.galeri.odalar) && D.galeri.odalar.length) ? D.galeri : AYAR.varsayilan;
  const odalar = JSON.parse(JSON.stringify(kaynak.odalar || []));
  const M = new Map();
  odalar.forEach(o => { o.id = temizId(o.id || o.ad); while (M.has(o.id)) o.id += '-2'; o.kapilar = (o.kapilar || []).filter(k => k && k.hedef); o.cizimler = []; M.set(o.id, o); });
  if (!odalar.length) { const o = {id: 'giris', ad: 'Galeri', kapilar: [], cizimler: []}; odalar.push(o); M.set(o.id, o); }
  odalar.forEach(o => o.kapilar.forEach(k => k.hedef = temizId(k.hedef)));
  odalar.forEach(o => o.kapilar = o.kapilar.filter(k => M.has(k.hedef) && k.hedef !== o.id));
  /* dönüş kapıları */
  odalar.forEach(o => o.kapilar.slice().forEach(k => { const t = M.get(k.hedef);
    if (!t.kapilar.some(x => x.hedef === o.id)) t.kapilar.push({hedef: o.id, sira: 0, gizli: !!k.gizli, donus: true}); }));
  /* çizimler: odası yazılı olanlar oraya, kalanlar görünür odalara sırayla dağılır (başlangıçtan kapı kapı gezerek) */
  const bas = M.has(temizId(kaynak.baslangic)) ? temizId(kaynak.baslangic) : odalar[0].id;
  const sira = [], gor = new Set([bas]), kuyruk = [bas];
  while (kuyruk.length) { const o = M.get(kuyruk.shift()); sira.push(o); o.kapilar.forEach(k => { if (!gor.has(k.hedef)) { gor.add(k.hedef); kuyruk.push(k.hedef); } }); }
  odalar.forEach(o => { if (!gor.has(o.id)) sira.push(o); });
  const acikOdalar = sira.filter(o => !o.gizli && gor.has(o.id));   // kapısı olmayan odaya otomatik çizim gitmez
  let n = 0;
  (D.illustrasyon || []).forEach(w => {
    const hedef = w.oda && M.get(temizId(w.oda)) || acikOdalar[n++ % Math.max(1, acikOdalar.length)] || odalar[0];
    hedef.cizimler.push({ad: String(w.ad || ''), not: w.not || '', dosya: w.dosya || '', indir: !!w.indir});
  });
  const enAz = AYAR.odaBasinaEnAz ?? 2;
  odalar.forEach(o => { while (o.cizimler.length < enAz) o.cizimler.push({ad: 'Boş duvar', bos: true}); });
  return {odalar: M, baslangic: bas};
}

/* ---------- durum ---------- */
const S = {oda: null, x: 0, yon: 1, tus: 0, hedef: null, eylem: null, durSure: 0, kare: 0, kareT: 0, yuruyor: false, yakin: null, kapatilan: null, acik: null, gecis: false};
let ODALAR, H = 400, VW = 800, SLOT = 300, PAD = 200, ODA_W = 800;
const sahne = $('sahne'), dunya = $('dunya'), perde = $('perde');
let odaEl, karEl, karImg, ogeler = [];

function olc() {
  H = sahne.clientHeight; VW = sahne.clientWidth;
  sahne.style.setProperty('--h', H + 'px');
  SLOT = Math.max(150, Math.min(H * .78, VW * .62));   // telefonda yan yana iki şey görünsün PAD = Math.max(VW * .32, H * .55);
}

function odaKur(id, girisKapisi) {
  const o = ODALAR.odalar.get(id) || ODALAR.odalar.get(ODALAR.baslangic); S.oda = o; olc();
  /* öğeleri sırala: kapılar 'sira' değerine göre çizimlerin arasına girer */
  const c = o.cizimler, sirali = [];
  const kapi = i => o.kapilar.filter(k => Math.min(k.sira ?? c.length, c.length) === i).forEach(k => sirali.push({tur: 'kapi', k}));
  for (let i = 0; i <= c.length; i++) { kapi(i); if (i < c.length) sirali.push({tur: 'cizim', w: c[i]}); }
  ODA_W = Math.max(VW, PAD * 2 + Math.max(0, sirali.length - 1) * SLOT);
  const x0 = (ODA_W - Math.max(0, sirali.length - 1) * SLOT) / 2;
  const G = AYAR.gorsel || {}, gercek = !!AYAR.gercekCizimler;
  dunya.innerHTML = '';
  odaEl = document.createElement('div'); odaEl.className = 'oda'; odaEl.dataset.oda = o.id;
  odaEl.style.width = ODA_W + 'px';
  odaEl.style.backgroundImage = `url("${o.arka ? new URL(o.arka, SITE).href : g(G.arkaPlan)}")`;
  odaEl.innerHTML = `<div class="oda-zemin" style="background-image:url('${o.zemin ? new URL(o.zemin, SITE).href : g(G.zemin)}')"></div>`;
  ogeler = sirali.map((s, i) => {
    s.x = x0 + i * SLOT; s.i = i;
    const el = document.createElement('div'); el.style.left = s.x + 'px'; el.dataset.i = i;
    if (s.tur === 'cizim') {
      const src = gercek && !s.w.bos && s.w.dosya ? new URL(s.w.dosya, SITE).href : g(G.cizimYerTutucu);
      el.className = 'cizim' + (s.w.bos ? ' bos' : '');
      el.innerHTML = `<img src="${E(src)}" alt="${E(s.w.ad)}" draggable="false"><span class="etiket">${E(s.w.ad)}</span>`;
    } else {
      const t = ODALAR.odalar.get(s.k.hedef);
      el.className = 'kapi' + (s.k.gizli ? ' gizli' : '');
      el.innerHTML = `<img src="${g(s.k.gizli ? G.kapiGizli : G.kapi)}" alt="${s.k.gizli ? '' : E('Kapı: ' + t.ad)}" draggable="false"><span class="levha">${E(t.ad)}</span>`;
    }
    s.el = el; odaEl.append(el); return s;
  });
  karEl = document.createElement('div'); karEl.className = 'karakter';
  karImg = new Image(); karImg.alt = ''; karImg.src = g(G.karakter && G.karakter.dur); karImg.draggable = false;
  karEl.append(karImg); odaEl.append(karEl); dunya.append(odaEl);
  /* nereden başlıyor? geldiği kapının önünden, yoksa en soldan */
  const gk = girisKapisi && ogeler.find(s => s.tur === 'kapi' && s.k.hedef === girisKapisi);
  S.x = gk ? gk.x : Math.min(ODA_W - PAD * .5, (ogeler[0] ? ogeler[0].x : ODA_W / 2) - SLOT * .45);
  S.hedef = null; S.eylem = null; S.yakin = null; S.kapatilan = gk ? gk.i : null; S.durSure = 0;
  $('odaAdi').textContent = o.ad || '';
  if (/^[a-z0-9-]+$/.test(o.id)) try { history.replaceState(null, '', '#' + o.id); } catch (e) {}
  ciz(); emit('oda', {oda: o.id, ad: o.ad});
}

/* ---------- kapıdan geç ---------- */
function gir(s) {
  if (!s || s.tur !== 'kapi' || S.gecis) return;
  S.gecis = true; kapat(true); ses('kapi'); emit('kapi', {nereden: S.oda.id, nereye: s.k.hedef});
  const im = s.el.querySelector('img'); if (!s.k.gizli && AYAR.gorsel.kapiAcik) im.src = g(AYAR.gorsel.kapiAcik);
  perde.classList.add('kapali');
  const nereden = S.oda.id;
  setTimeout(() => { odaKur(s.k.hedef, nereden); perde.classList.remove('kapali'); setTimeout(() => S.gecis = false, 220); }, 230);
}

/* ---------- çizimi aç / kapat ---------- */
const acik = $('acik'), kart = $('acikKart'), aImg = $('acikImg');
function ac(s) {
  if (!s || s.tur !== 'cizim' || S.acik === s) return;
  if (S.acik) kapat(true);
  const w = s.w, duvarImg = s.el.querySelector('img');
  aImg.src = duvarImg.src; aImg.alt = w.ad;
  $('acikAd').textContent = w.ad; $('acikNot').textContent = w.bos ? 'buraya çizim gelecek' : (w.not || '');
  const ind = $('acikIndir'), gercek = AYAR.gercekCizimler && !w.bos && w.dosya;
  ind.hidden = !(gercek && w.indir);
  if (!ind.hidden) { ind.href = new URL(w.dosya, SITE).href; ind.setAttribute('download', 'suatilyus-' + w.dosya.split('/').pop()); }
  acik.hidden = false; S.acik = s; S.kapatilan = null;
  /* büyüme: duvardaki yerinden ortaya */
  const r0 = duvarImg.getBoundingClientRect();
  kart.style.transition = 'none'; kart.style.opacity = '1'; kart.style.transform = '';
  aImg.style.transition = 'none'; aImg.style.transform = '';
  const r1 = aImg.getBoundingClientRect();
  if (r1.width && r0.width) aImg.style.transform = `translate(${r0.left - r1.left}px,${r0.top - r1.top}px) scale(${r0.width / r1.width})`;
  aImg.getBoundingClientRect();
  kart.style.transition = ''; aImg.style.transition = ''; aImg.style.transform = ''; acik.classList.add('goster');
  ses('ac'); emit('ac', {oda: S.oda.id, cizim: w});
  setTimeout(() => $('acikKapat').focus({preventScroll: true}), 60);
}
function kapat(hemen) {
  if (!S.acik) return;
  const s = S.acik; S.acik = null; S.kapatilan = s.i;
  acik.classList.remove('goster'); kart.style.opacity = '0'; kart.style.transform = 'scale(.85)';
  const bitir = () => { if (!S.acik) acik.hidden = true; };
  if (hemen) bitir(); else setTimeout(bitir, 220);
  ses('kapa'); emit('kapa', {oda: S.oda.id, cizim: s.w});
}
$('acikKapat').addEventListener('click', () => kapat());
acik.addEventListener('click', e => { if (e.target === acik) kapat(); });

/* ---------- döngü ---------- */
let son = 0;
function dongu(t) {
  const dt = Math.min(.05, (t - (son || t)) / 1000); son = t;
  if (!S.gecis && S.oda) {
    let yon = S.tus;
    if (yon) { S.hedef = null; S.eylem = null; }
    else if (S.hedef != null) {
      const fark = S.hedef - S.x, adim = (AYAR.hiz || .55) * H * dt;
      if (Math.abs(fark) <= adim) { S.x = S.hedef; S.hedef = null; const ey = S.eylem; S.eylem = null; if (ey) ey(); }
      else yon = Math.sign(fark);
    }
    if (yon) {
      S.x += yon * (AYAR.hiz || .55) * H * dt; S.yon = yon;
      S.x = Math.max(PAD * .35, Math.min(ODA_W - PAD * .35, S.x));
      if (S.acik) kapat();
    }
    const yuruyor = !!yon;
    if (yuruyor !== S.yuruyor) { S.yuruyor = yuruyor; emit(yuruyor ? 'yuru' : 'dur', {x: S.x}); if (yuruyor) ipucuGit(); }
    /* yürüme kareleri */
    const K = AYAR.gorsel.karakter || {}, kareler = K.yuru || [];
    if (yuruyor && kareler.length) {
      S.kareT += dt * 1000;
      if (S.kareT >= (K.kareSuresi || 140)) { S.kareT = 0; S.kare = (S.kare + 1) % kareler.length; karImg.src = g(kareler[S.kare]); ses('adim'); emit('adim', {kare: S.kare}); }
    } else if (S.kareT !== -1) { S.kareT = -1; karImg.src = g(K.dur); }
    /* en yakın öğe */
    let yakin = null, en = SLOT * .3;
    for (const s of ogeler) { const d = Math.abs(s.x - S.x); if (d < en) { en = d; yakin = s; } }
    if (yakin !== S.yakin) {
      if (S.yakin) S.yakin.el.classList.remove('yakin');
      S.yakin = yakin; if (yakin) yakin.el.classList.add('yakin');
      if (!yakin || yakin.i !== S.kapatilan) S.kapatilan = null;
      const kapiMi = yakin && yakin.tur === 'kapi' && !yakin.k.gizli;
      $('gir').hidden = !kapiMi; $('odaAdi').hidden = kapiMi;
    }
    /* çizimin önünde durunca aç */
    if (!yuruyor && yakin && yakin.tur === 'cizim' && !S.acik && yakin.i !== S.kapatilan) {
      S.durSure += dt * 1000; if (S.durSure >= (AYAR.duruncaAcMs ?? 450)) ac(yakin);
    } else S.durSure = 0;
    ciz();
  }
  requestAnimationFrame(dongu);
}
function ciz() {
  if (!karEl) return;
  karEl.style.left = S.x + 'px'; karEl.classList.toggle('sola', S.yon < 0);
  const kam = ODA_W <= VW ? (ODA_W - VW) / 2 : Math.max(0, Math.min(ODA_W - VW, S.x - VW / 2));
  dunya.style.transform = `translate3d(${-kam}px,0,0)`;
}

/* ---------- kontroller ---------- */
const ipucu = $('ipucu'); let ipucuGitti = false;
if (window.matchMedia && matchMedia('(pointer:coarse)').matches) ipucu.textContent = 'oklara bas ya da parmağınla kaydır';
function ipucuGit() { if (ipucuGitti) return; ipucuGitti = true; setTimeout(() => ipucu.classList.add('git'), 1200); }
const yakinOge = yon => { const l = ogeler.filter(s => yon > 0 ? s.x > S.x + 2 : s.x < S.x - 2); return yon > 0 ? l[0] : l[l.length - 1]; };
function yuruTo(s, eylem) { if (!s) return; S.hedef = s.x; S.eylem = eylem || (s.tur === 'cizim' ? () => ac(s) : null); }
function eylem() { const y = S.yakin; if (!y) return; if (y.tur === 'kapi') gir(y); else ac(y); }

/* klavye */
const basili = new Set();
const tusYon = () => (basili.has('r') ? 1 : 0) - (basili.has('l') ? 1 : 0);
addEventListener('keydown', e => {
  const k = e.key;
  if (k === 'ArrowRight' || k === 'd' || k === 'D') { basili.add('r'); S.tus = tusYon(); e.preventDefault(); }
  else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { basili.add('l'); S.tus = tusYon(); e.preventDefault(); }
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || ((k === 'Enter' || k === ' ') && !e.target.closest('a,button'))) { if (S.acik) kapat(); else eylem(); e.preventDefault(); }
  else if (k === 'Escape') kapat();
});
addEventListener('keyup', e => {
  const k = e.key;
  if (k === 'ArrowRight' || k === 'd' || k === 'D') basili.delete('r');
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') basili.delete('l');
  S.tus = tusYon();
});
addEventListener('blur', () => { basili.clear(); S.tus = 0; });

/* paneldeki oklar: basılı tutunca yürür, kısa basınca bir sonraki çizime gider */
[['okSol', -1], ['okSag', 1]].forEach(([id, yon]) => {
  const b = $(id); let t0 = 0, uzun;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('bas'); t0 = performance.now(); if (S.acik) kapat();
    uzun = setTimeout(() => S.tus = yon, 170); });
  const birak = () => { clearTimeout(uzun); b.classList.remove('bas'); if (S.tus === yon) S.tus = 0; else if (t0 && performance.now() - t0 < 170) yuruTo(yakinOge(yon)); t0 = 0; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, birak));
  b.addEventListener('click', e => { if (e.detail === 0) yuruTo(yakinOge(yon)); });   // klavyeyle Enter
  b.addEventListener('contextmenu', e => e.preventDefault());
});
$('gir').addEventListener('click', () => { if (S.yakin) gir(S.yakin); });

/* sahnede parmakla: kısa kaydırınca sıradaki çizime, sürükleyip tutunca yürür; dokununca o çizime/kapıya gider */
let dok = null;
sahne.addEventListener('pointerdown', e => {
  if (e.target.closest('a,button')) return;
  dok = {x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, surukle: false};
  sahne.setPointerCapture(e.pointerId);
});
sahne.addEventListener('pointermove', e => {
  if (!dok || e.pointerId !== dok.id) return;
  const dx = e.clientX - dok.x;
  if (Math.abs(dx) > 16) { dok.surukle = true; S.tus = dx < 0 ? 1 : -1; if (S.acik) kapat(); }   // dünyayı sürüklüyorsun: sola çekince sağa yürür
  else if (dok.surukle) S.tus = 0;
});
const dokBitti = e => {
  if (!dok || e.pointerId !== dok.id) return;
  const dx = e.clientX - dok.x, sure = performance.now() - dok.t, d = dok; dok = null; S.tus = 0;
  if (e.type === 'pointercancel') return;
  if (d.surukle) { if (sure < 300 && Math.abs(dx) > 30) yuruTo(yakinOge(dx < 0 ? 1 : -1)); return; }
  /* dokunma */
  const hedefEl = document.elementsFromPoint(e.clientX, e.clientY).find(el => el.closest && el.closest('.cizim,.kapi'));
  const s = hedefEl && ogeler[+hedefEl.closest('.cizim,.kapi').dataset.i];
  if (!s) return;
  if (Math.abs(s.x - S.x) < 4) { s.tur === 'kapi' ? gir(s) : ac(s); return; }
  yuruTo(s, s.tur === 'kapi' ? () => gir(s) : () => ac(s));
};
sahne.addEventListener('pointerup', dokBitti);
sahne.addEventListener('pointercancel', dokBitti);

let boyutT;
addEventListener('resize', () => { clearTimeout(boyutT); boyutT = setTimeout(() => {
  if (!S.oda || S.gecis || (sahne.clientHeight === H && sahne.clientWidth === VW)) return;
  odaKurBoyut(S.x / ODA_W); }, 150); });
function odaKurBoyut(oran) {   // ekran dönünce oda yeniden ölçülür, karakter aynı yerde kalır
  const id = S.oda.id, acikI = S.acik && S.acik.i; kapat(true);
  odaKur(id); S.x = oran * ODA_W; S.kapatilan = acikI ?? null; ciz();
}

/* ---------- başla ---------- */
async function basla() {
  const [ayar, D] = await Promise.all([
    fetch(BASE + 'ayarlar.json?' + Date.now()).then(r => r.json()).catch(() => ({})),
    (window.suat && suat.veri ? suat.veri() : Promise.resolve({})).catch(() => ({}))
  ]);
  AYAR = ayar; AYAR.gorsel ||= {};
  document.querySelectorAll('[data-g]').forEach(im => { const yol = AYAR.gorsel[im.dataset.g]; if (yol) im.src = g(yol); });
  /* karakter karelerini önceden yükle */
  const K = AYAR.gorsel.karakter || {}; [K.dur, ...(K.yuru || [])].forEach(y => { if (y) new Image().src = g(y); });
  ODALAR = odalarHazirla(D || {});
  const istenen = decodeURIComponent(location.hash.slice(1));
  odaKur(ODALAR.odalar.has(istenen) ? istenen : ODALAR.baslangic);
  requestAnimationFrame(dongu);
  emit('hazir', {odalar: [...ODALAR.odalar.keys()]});
}

window.Labirent = {on, emit, ses, durum: S, git: id => ODALAR && ODALAR.odalar.has(id) && odaKur(id), ac: () => S.yakin && ac(S.yakin), kapat, get ayar() { return AYAR; }, get odalar() { return ODALAR; }};
basla();
}
