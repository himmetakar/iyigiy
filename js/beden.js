// "Kombini sepete ekle" öncesi beden seçimi: kombindeki her parça liste halinde, her birinin bedeni ayrı seçilir.
// Boy/kiloya göre önerilen beden işaretli gelir (app.js · recommendSize). Ayakkabı ve önerisi olmayan parçada
// müşteri seçmeden sepete eklenmez. Boy/kilo burada değiştirilirse öneriler hemen yenilenir ve profile yazılır.
import { recommendSize, localProfile, saveLocalProfile, tl, esc } from './app.js';

/* items: [{ id, name, price, sizes, img, gender, type, extra }]; onDone(sizes: {id: beden}) */
export function pickSizes({ title, items, current = {}, onDone }) {
  const prof = localProfile();
  let h = +prof.h || '', k = +prof.k || '';
  const picked = { ...current }, manual = new Set(Object.keys(current).filter(id => current[id]));
  const w = document.createElement('div'); w.className = 'bz';
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('on'));
  const close = () => { w.classList.remove('on'); setTimeout(() => w.remove(), 250); removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', esc_);
  w.onclick = e => { if (e.target === w) close(); };

  const rec = it => recommendSize(it.sizes, h, k, it.gender, it.type);
  // öneri varsa ve müşteri daha önce elle seçmediyse öneriyi işaretle
  const fill = () => items.forEach(it => { if (it.sizes.length === 1) picked[it.id] = it.sizes[0]; else if (!manual.has(it.id)) picked[it.id] = rec(it); });
  const val = x => (x && x !== 'undefined' ? String(x) : '');

  function draw() {
    fill();
    const missing = items.filter(it => !val(picked[it.id]));
    w.innerHTML = `<div class="bzb" role="dialog" aria-modal="true" aria-label="Beden seçimi"><button class="x" aria-label="Kapat">✕</button>
      <div class="lab">Beden seçimi</div><h2>${esc(title)}</h2>
      <div class="bzm"><label>Boy <input class="in" id="bzh" type="number" inputmode="numeric" min="140" max="210" value="${h}" placeholder="cm"></label>
        <label>Kilo <input class="in" id="bzk" type="number" inputmode="numeric" min="35" max="180" value="${k}" placeholder="kg"></label>
        <span>${h && k ? 'Önerilerimiz bu ölçülere göre işaretlendi; dilediğinizi değiştirin.' : 'Boy ve kilonuzu yazın, her parça için beden önerelim.'}</span></div>
      <div class="bzl">${items.map(it => { const r = it.sizes.length > 1 ? rec(it) : '';
        return `<div class="bzi"><img src="${esc(it.img || '')}" alt=""><div class="bzn"><b>${esc(it.name)}</b><span>${it.extra ? '+' : ''}${tl(it.price)}${it.type === 'ayakkabi' ? ' · numaranızı seçin' : ''}</span>
          <div class="bzs">${it.sizes.map(s => `<button data-i="${esc(it.id)}" data-s="${esc(s)}" class="${val(picked[it.id]) === s ? 'on' : ''}">${esc(s)}${s === r ? '<i>önerimiz</i>' : ''}</button>`).join('')}</div></div></div>`; }).join('')}</div>
      <p class="bzf">Bedeni uymazsa her ay bir beden değişimi ücretsiz.</p>
      <button class="btn" id="bzok" ${missing.length ? 'disabled' : ''}>${missing.length ? `${missing.length} parçanın bedenini seçin` : 'Sepete ekle'}</button></div>`;
    w.querySelector('.x').onclick = close;
    w.querySelectorAll('.bzs button').forEach(b => b.onclick = () => { picked[b.dataset.i] = b.dataset.s; manual.add(b.dataset.i); draw(); });
    const upd = () => {
      h = +w.querySelector('#bzh').value || ''; k = +w.querySelector('#bzk').value || '';
      if (h >= 140 && h <= 210 && k >= 35 && k <= 180) { saveLocalProfile({ ...localProfile(), h, k }); const f = document.activeElement?.id; draw(); if (f) w.querySelector('#' + f)?.focus(); }
    };
    w.querySelector('#bzh').onchange = upd; w.querySelector('#bzk').onchange = upd;
    w.querySelector('#bzok').onclick = () => { const out = {}; items.forEach(it => out[it.id] = val(picked[it.id])); close(); onDone(out); };
  }
  draw();
}

if (!document.getElementById('bzCss')) document.head.insertAdjacentHTML('beforeend', `<style id="bzCss">
.bz{position:fixed;inset:0;z-index:95;background:rgba(5,5,4,.78);backdrop-filter:blur(6px);display:grid;place-items:center;padding:14px;opacity:0;transition:opacity .25s}
.bz.on{opacity:1}
.bzb{position:relative;width:min(600px,100%);max-height:92vh;overflow:auto;background:#14110c;border:1px solid rgba(201,164,92,.35);border-radius:18px;padding:26px;color:#f2ece1;font-family:'Hanken Grotesk',sans-serif}
.bzb .x{position:absolute;top:12px;right:14px;font-size:16px;color:#9a917f;background:none;border:0;cursor:pointer}
.bzb h2{font-family:'Playfair Display',serif;font-weight:400;font-size:26px;margin:6px 0 16px}
.bzb .lab{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#c9a45c}
.bzm{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:12px 14px;border:1px solid rgba(242,236,225,.08);border-radius:12px;background:rgba(201,164,92,.05)}
.bzm label{display:flex;align-items:center;gap:8px;font-size:13px;color:#cfc6b4}
.bzm .in{width:78px;padding:8px 10px;font-size:16px;background:#0b0a09;border:1px solid rgba(242,236,225,.12);border-radius:8px;color:#f2ece1}
.bzm span{flex:1 1 200px;font-size:12.5px;color:#9a917f;line-height:1.5}
.bzl{margin-top:8px}
.bzi{display:grid;grid-template-columns:64px minmax(0,1fr);gap:14px;padding:14px 0;border-bottom:1px solid rgba(242,236,225,.08)}
.bzi img{width:64px;aspect-ratio:3/4;object-fit:cover;border-radius:8px;background:#1c1a17}
.bzn b{display:block;font-weight:500;font-size:15px}.bzn>span{display:block;font-size:12.5px;color:#9a917f;margin-top:3px}
.bzs{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.bzs button{position:relative;min-width:48px;min-height:40px;padding:8px 12px;border:1px solid rgba(242,236,225,.16);border-radius:10px;background:transparent;color:#f2ece1;font:inherit;font-size:14px;cursor:pointer;transition:.15s}
.bzs button:hover{border-color:#c9a45c}
.bzs button.on{background:#c9a45c;border-color:#c9a45c;color:#14110c;font-weight:600}
.bzs button i{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);font-style:normal;font-size:9px;letter-spacing:.06em;white-space:nowrap;background:#14110c;color:#e8d09a;padding:0 4px;border-radius:4px}
.bzs button.on i{color:#e8d09a}
.bzf{font-size:12.5px;color:#9a917f;margin:16px 0 0}
.bzb .btn{width:100%;margin-top:14px}
.bzb .btn[disabled]{opacity:.45;pointer-events:none}
@media (max-width:560px){.bzb{padding:20px 16px}.bzi{grid-template-columns:52px minmax(0,1fr);gap:12px}.bzi img{width:52px}}
</style>`);
