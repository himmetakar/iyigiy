// "Kombini üzerinde görmek ister misin?" (müşteri)
// Kayıtlı boydan fotoğraf varsa üretim hemen başlar; yoksa fotoğraf ve açık rıza istenir. Üretim sunucuda
// (functions/index.js · customerTryon / customerTryonGenerate); beklerken "Prensi Rapunzel'e ulaştır" oyunu açılır.
// Aynı kombin kişi başına bir kez üretilir, sonuç saklanır ve yalnızca kişiye görünür.
import { auth, db, fbApp, onUser, tryonImageUrl, toast, esc } from './app.js';
import { getBodyPhoto, photoForm, CUSTOMER_CONSENT_TEXT } from './bodyphoto.js';
import { doc, getDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const call = async (name, data) => {
  const { getFunctions, httpsCallable } = await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js');
  return (await httpsCallable(getFunctions(fbApp, 'europe-west3'), name)(data)).data;
};

export function mountTryOn(el, k) {
  const draw = async u => {
    const t = u ? (await getDoc(doc(db, 'customerTryons', `${u.uid}_${k.id}`)).catch(() => null))?.data() : null;
    el.innerHTML = `<div class="uz"><div><b>${t?.status === 'hazir' ? 'Bu kombini üzerinizde gördünüz' : 'Kombini üzerinde görmek ister misin?'}</b>
      <span>${t?.status === 'hazir' ? 'Görseliniz saklandı; yalnızca siz görebilirsiniz.' : 'Boydan bir fotoğrafınızla, bu kombinin size nasıl durduğunu görün.'}</span></div>
      <button class="btn ghost" id="uzgo">${t?.status === 'hazir' ? 'Görseli aç' : 'Üzerimde gör'}</button></div>`;
    el.querySelector('#uzgo').onclick = () => start(u);
  };
  onUser(draw);

  async function start(u) {
    if (!u) { location.href = '/hesap?next=' + encodeURIComponent(location.pathname); return; }
    const ov = overlay();
    const body = await getBodyPhoto(u.uid).catch(() => null);
    if (!body) {
      ov.box.innerHTML = `<div class="lab">Kombini üzerinde gör</div><h2 style="margin:8px 0 6px">Önce boydan bir fotoğraf</h2>
        <p class="muted" style="font-size:13.5px;line-height:1.6">Fotoğrafınız bir kez kaydedilir; sonraki kombinlerde hemen kullanılır.</p><div id="uzpf"></div>`;
      photoForm(ov.box.querySelector('#uzpf'), u.uid, () => run(u, ov), null, CUSTOMER_CONSENT_TEXT);
    } else run(u, ov);
  }

  async function run(u, ov) {
    ov.box.innerHTML = '<div class="uzw"><i class="spin"></i></div>';
    try { await call('customerTryon', { kombinId: k.id }); }
    catch (e) { ov.box.innerHTML = `<h2>Şu an olmadı</h2><p class="muted" style="margin-top:10px;line-height:1.6">${esc(e.message || 'Bilinmeyen hata')}</p>`; return; }
    let game = null;
    const stop = onSnapshot(doc(db, 'customerTryons', `${u.uid}_${k.id}`), async s => {
      const t = s.data(); if (!t) return;
      if (t.status === 'bekliyor' || t.status === 'uretiliyor') {
        if (!game) {
          ov.box.innerHTML = `<div class="uzg"><div class="uzh"><span class="lab">Kombininiz üzerinize giydiriliyor</span><b id="uzsc">0 m</b></div>
            <canvas id="uzc"></canvas><p class="muted uzt">Üretim sırasında sıkılmanızı istemeyiz: prensin alışveriş paketlerini Rapunzel'e götürmesine yardım edin.
            <b>Dokunun ya da boşluk tuşuna basın:</b> prens bir üst çıkıntıya zıplar.</p></div>`;
          game = rapunzel(ov.box.querySelector('#uzc'), m => { const e = ov.box.querySelector('#uzsc'); if (e) e.textContent = m + ' m'; });
          ov.onClose = () => { game?.stop(); stop(); };
        }
      } else if (t.status === 'hazir') {
        const src = await tryonImageUrl(t.resultImage);
        const show = () => { ov.box.innerHTML = `<div class="uzr"><img src="${esc(src)}" alt="${esc(k.name)} üzerinizde">
          <div><div class="lab">${esc(k.name)}</div><h2 style="margin:8px 0 10px">Üzerinizde böyle duruyor</h2>
          <p class="muted" style="font-size:13px;line-height:1.6">Görsel yapay zekâyla üretildi; renk ve kalıp gerçekte küçük farklar gösterebilir. Yalnızca siz görebilirsiniz.</p>
          <button class="btn" id="uzadd" style="margin-top:16px">Kombini sepete ekle</button></div></div>`;
          ov.box.querySelector('#uzadd').onclick = () => { ov.close(); document.getElementById('add')?.click(); }; };
        if (game) game.finish(show); else show();
        stop(); draw(u);
      } else if (t.status === 'hata') {
        game?.stop(); stop();
        ov.box.innerHTML = `<h2>Görsel üretilemedi</h2><p class="muted" style="margin-top:10px;line-height:1.6">${esc(t.error || '')}</p>
          <button class="btn" id="uzre" style="margin-top:16px">Yeniden dene</button>`;
        ov.box.querySelector('#uzre').onclick = () => { game = null; run(u, ov); };
      }
    }, e => { console.warn(e); toast('Bağlantı sorunu', 'bad'); });
    ov.onClose = () => { game?.stop(); stop(); };
  }
}

function overlay() {
  const w = document.createElement('div'); w.className = 'uzo';
  w.innerHTML = '<div class="uzb"><button class="x" aria-label="Kapat">✕</button><div class="uzi"></div></div>';
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('on'));
  const o = { box: w.querySelector('.uzi'), onClose: null, close() { o.onClose?.(); w.remove(); } };
  w.querySelector('.x').onclick = o.close;
  return o;
}

/* ---------------- bekleme oyunu: "Prensi Rapunzel'e ulaştır" ----------------
   Kale duvarında sağa sola kayan çıkıntılar var. Dokununca prens bir üsttekine zıplar; çıkıntı altında değilse
   bir alttakine geri düşer. Rapunzel kule penceresinden saçını sarkıtır ama yol hiç bitmez (Sisifos):
   prens tırmandıkça kule uzar. Görsel hazır olunca paketler teslim edilir. */
export function rapunzel(cv, onScore) {
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  let W = 0, H = 0;
  const fit = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  fit(); addEventListener('resize', fit);
  const GAP = 74, LW = 112;
  const ledges = [];
  const ledge = i => { while (ledges.length <= i) { const n = ledges.length;
    ledges.push({ y: -n * GAP, x: n === 0 ? 0.5 : Math.random(), v: n === 0 ? 0 : (0.18 + Math.min(.32, n * .012)) * (Math.random() < .5 ? -1 : 1) }); }
    return ledges[i]; };
  let at = 0, jump = null, cam = 0, best = 0, msg = '', msgT = 0, done = null, alive = true, last = performance.now();
  const lx = l => 30 + l.x * (W - 60 - LW);          // çıkıntının sol kenarı
  const MSG = ['Az kaldı!', 'Rapunzel el sallıyor…', 'Kule biraz daha uzadı.', 'Paketler sağlam!', 'Bir kat daha…', 'Saçı hâlâ yetişmiyor.'];
  const tap = e => { if (e.type === 'keydown' && e.code !== 'Space') return; e.preventDefault?.(); if (!jump && !done) jump = { from: at, t: 0 }; };
  cv.addEventListener('pointerdown', tap); addEventListener('keydown', tap);

  function step(now) {
    if (!alive) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (let i = Math.max(0, at - 2); i < at + 8; i++) { const l = ledge(i); l.x += l.v * dt; if (l.x < 0 || l.x > 1) { l.v *= -1; l.x = Math.max(0, Math.min(1, l.x)); } }
    const cur = ledge(at), px = () => lx(cur) + LW / 2;
    let princeX = px(), princeY = cur.y;
    if (jump) {
      jump.t += dt / .42; const nx = ledge(jump.from + 1), k = Math.min(1, jump.t);
      princeY = cur.y + (nx.y - cur.y) * k - Math.sin(k * Math.PI) * 34;
      if (k >= 1) {
        const ok = Math.abs(lx(nx) + LW / 2 - princeX) < LW / 2 + 10;
        if (ok) { at++; best = Math.max(best, at); onScore(at * 3); if (at % 6 === 0) { msg = MSG[(at / 6 | 0) % MSG.length]; msgT = 1.6; } }
        else { at = Math.max(0, at - 1); msg = at ? 'Hop! Bir kat aşağı' : 'Hop! Tekrar dene'; msgT = 1; }
        jump = null; princeX = lx(ledge(at)) + LW / 2; princeY = ledge(at).y;
      }
    }
    cam += ((princeY - H * .8) - cam) * Math.min(1, dt * 6);
    draw(princeX, princeY, now / 1000);
    if (done) { done.t += dt; if (done.t > 1.8) { alive = false; done.cb(); return; } }
    msgT -= dt; requestAnimationFrame(step);
  }
  function draw(px, py, t) {
    const Y = y => y - cam;
    ctx.fillStyle = '#100e0b'; ctx.fillRect(0, 0, W, H);
    // taş duvar
    ctx.strokeStyle = 'rgba(201,164,92,.09)'; ctx.lineWidth = 1;
    const off = ((-cam) % 34 + 34) % 34;
    for (let y = off - 34; y < H; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      const row = Math.round((y - off + cam) / 34); for (let x = (row % 2 ? 0 : 30); x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke(); } }
    // Rapunzel: hep birkaç kat yukarıda, saçı hep biraz kısa
    const ry = Y(ledge(at + 3).y - 34), rx = W / 2;
    ctx.fillStyle = '#1d1913'; ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(rx - 34, ry + 40); ctx.lineTo(rx - 34, ry - 8); ctx.arc(rx, ry - 8, 34, Math.PI, 0); ctx.lineTo(rx + 34, ry + 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2ece1'; ctx.beginPath(); ctx.arc(rx, ry + 6, 10, 0, 7); ctx.fill();                    // yüz
    ctx.fillStyle = '#e8c35a'; ctx.beginPath(); ctx.arc(rx, ry + 2, 12, Math.PI, 0); ctx.fill();               // saç
    ctx.strokeStyle = '#e8c35a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(rx + 10, ry + 8);
    const braid = Y(ledge(at + 2).y - 20);
    for (let y = ry + 8; y < braid; y += 8) ctx.lineTo(rx + 12 + Math.sin(y / 14 + t * 2) * 5, y);
    ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#8b2c2c'; ctx.fillRect(rx - 9, ry + 16, 18, 22);                                          // elbise
    // çıkıntılar
    for (let i = Math.max(0, at - 3); i < at + 7; i++) { const l = ledge(i), y = Y(l.y); if (y < -20 || y > H + 20) continue;
      ctx.fillStyle = '#3a3122'; ctx.fillRect(lx(l), y, LW, 10); ctx.fillStyle = '#c9a45c'; ctx.fillRect(lx(l), y, LW, 2); }
    // prens (sarışın, elinde alışveriş paketleri)
    const x = px, y = Y(py);
    ctx.fillStyle = '#26324a'; ctx.fillRect(x - 8, y - 30, 16, 20);                                             // ceket
    ctx.fillStyle = '#1a1712'; ctx.fillRect(x - 7, y - 10, 5, 10); ctx.fillRect(x + 2, y - 10, 5, 10);          // bacaklar
    ctx.fillStyle = '#f2d9bd'; ctx.beginPath(); ctx.arc(x, y - 38, 8, 0, 7); ctx.fill();                         // yüz
    ctx.fillStyle = '#f0d27a'; ctx.beginPath(); ctx.arc(x, y - 41, 8.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); // sarı saç
    ctx.fillStyle = '#c9a45c'; ctx.fillRect(x - 6, y - 52, 12, 4); ctx.fillRect(x - 6, y - 56, 3, 4); ctx.fillRect(x - 1.5, y - 57, 3, 5); ctx.fillRect(x + 3, y - 56, 3, 4); // taç
    const bag = (bx, c) => { ctx.fillStyle = c; ctx.fillRect(bx, y - 22, 11, 13); ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx + 5.5, y - 22, 3.5, Math.PI, 0); ctx.stroke(); };
    bag(x - 21, '#c9a45c'); bag(x + 10, '#8b2c2c');
    if (msgT > 0) { ctx.globalAlpha = Math.min(1, msgT); ctx.fillStyle = '#e8d09a'; ctx.font = 'italic 17px "Playfair Display", serif'; ctx.textAlign = 'center'; ctx.fillText(msg, W / 2, 34); ctx.globalAlpha = 1; }
    if (done) { ctx.fillStyle = `rgba(11,10,9,${Math.min(.8, done.t)})`; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e8d09a'; ctx.font = '26px "Playfair Display", serif'; ctx.textAlign = 'center'; ctx.fillText('Paketler teslim edildi!', W / 2, H / 2);
      ctx.font = '13px "Hanken Grotesk", sans-serif'; ctx.fillStyle = '#cfc6b4'; ctx.fillText(`${best * 3} metre tırmandınız. Görseliniz hazır.`, W / 2, H / 2 + 28); }
  }
  requestAnimationFrame(step);
  const cleanup = () => { cv.removeEventListener('pointerdown', tap); removeEventListener('keydown', tap); removeEventListener('resize', fit); };
  return { stop() { alive = false; cleanup(); }, finish(cb) { cleanup(); done = { t: 0, cb }; } };
}

if (!document.getElementById('uzCss')) document.head.insertAdjacentHTML('beforeend', `<style id="uzCss">
.uz{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:22px;padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:rgba(201,164,92,.05)}
.uz b{display:block;font-family:var(--serif);font-weight:400;font-size:19px}.uz span{display:block;font-size:13px;color:var(--soft);margin-top:4px;line-height:1.5}
.uz .btn{flex:none}
@media (max-width:560px){.uz{flex-direction:column;align-items:stretch}}
.uzo{position:fixed;inset:0;z-index:90;background:rgba(5,5,4,.78);backdrop-filter:blur(6px);display:grid;place-items:center;padding:16px;opacity:0;transition:opacity .3s}
.uzo.on{opacity:1}
.uzb{position:relative;width:min(560px,100%);max-height:92vh;overflow:auto;background:var(--card,#14110c);border:1px solid var(--line);border-radius:18px;padding:26px}
.uzb .x{position:absolute;top:12px;right:14px;font-size:16px;color:var(--soft);z-index:2}
.uzw{display:grid;place-items:center;min-height:240px}
.uzg canvas{display:block;width:100%;height:min(58vh,460px);border-radius:12px;border:1px solid var(--line2,rgba(242,236,225,.08));touch-action:manipulation;cursor:pointer}
.uzh{display:flex;justify-content:space-between;align-items:baseline;margin:0 30px 12px 0}.uzh b{font-family:var(--serif);font-weight:400;font-size:22px;color:var(--gold2)}
.uzt{font-size:12.5px;line-height:1.6;margin-top:12px}.uzt b{color:var(--paper);font-weight:500}
.uzr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:center}
.uzr img{width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:12px;background:#1c1a17}
@media (max-width:560px){.uzr{grid-template-columns:1fr}.uzb{padding:20px}}
</style>`);
