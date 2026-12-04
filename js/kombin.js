// Kombin detay sayfası (paylaşılabilir link): /kombin/<slug>
// Sayfa sunucuda (functions/ssr.js) başlık, önizleme etiketleri ve içerikle hazırlanır; bu dosya etkileşimi ekler.
import { db, fs, fbApp, onUser, isAdminUser, isFav, toggleFav, syncFavs, mountNav, loadKombinImage, kombinImageUrl, kombinUrl, kombinCrumbs, crumbsHtml, kombinAlt, kombinTotal, addToCart, localProfile, recommendSize, pairingText, WORLDS, tl, esc, toast, $, $$ } from './app.js';
const { doc, getDoc, getDocs, collection, query, where, limit } = fs;
mountNav('list');
const root = $('#root');
// Kombin kimliği: sunucu <body data-kid> ile verir; yerel önizlemede adresteki slug ya da ?id= ile bulunur.
async function kombinId() {
  if (document.body.dataset.kid) return document.body.dataset.kid;
  const q = new URLSearchParams(location.search).get('id'); if (q) return q;
  const slug = decodeURIComponent((location.pathname.match(/^\/kombin\/([^/]+)/) || [])[1] || '');
  if (!slug) return null;
  const r = await getDocs(query(collection(db, 'kombins'), where('slug', '==', slug), where('status', 'in', ['yayinda', 'magaza']), limit(1)));
  return r.docs[0]?.id || null;
}
const prof = localProfile();
const stars = n => `<span class="st" aria-label="5 üzerinden ${n}">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span>`;

/* ---------- yorumlar: herkes okur; kombini teslim alan müşteri yazar (functions · submitReview) ---------- */
async function reviews(k) {
  const el = $('#rev'); if (!el) return;
  const snap = await getDocs(query(collection(db, 'reviews'), where('kombinId', '==', k.id), where('status', '==', 'yayinda'), limit(30))).catch(() => null);
  const list = (snap?.docs || []).map(d => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const u = await new Promise(r => { let off = null; off = onUser(x => { r(x); if (off) off(); }); });
  let mine = null, canWrite = false;
  if (u) {
    mine = list.find(r => r.uid === u.uid) || null;
    const os = await getDocs(query(collection(db, 'orders'), where('uid', '==', u.uid), where('status', '==', 'teslim'))).catch(() => null);
    canWrite = (os?.docs || []).some(d => (d.data().items || []).some(i => i.kombinId === k.id));
  }
  const avg = k.rating?.count ? `<div class="stars">${stars(k.rating.avg)} <b>${String(k.rating.avg).replace('.', ',')}</b> / 5</div>` : '';
  const form = canWrite ? `<div class="card rf"><div class="lab">${mine ? 'Yorumunuzu düzenleyin' : 'Bu kombini aldınız: nasıldı?'}</div>
      <div class="rs" id="rs">${[1, 2, 3, 4, 5].map(i => `<button data-r="${i}" aria-label="${i} yıldız" class="${i <= (mine?.rating || 0) ? 'on' : ''}">★</button>`).join('')}</div>
      <textarea class="in" id="rt" maxlength="600" placeholder="Kalıp, kumaş, bedenler… Diğer müşterilere yol gösterin (isteğe bağlı)">${esc(mine?.text || '')}</textarea>
      <button class="btn sm" id="rgo" style="margin-top:10px">${mine ? 'Güncelle' : 'Yorumu gönder'}</button></div>` : '';
  const items = list.length ? list.map(r => `<div class="ri"><div class="between"><b>${esc(r.name)}</b>${stars(r.rating)}</div>${r.text ? `<p>${esc(r.text)}</p>` : ''}<span class="muted">Kombini satın aldı${isAdminUser(u) ? ` · <button class="link" data-rdel="${esc(k.id + '_' + r.uid)}">Yorumu kaldır</button>` : ''}</span></div>`).join('')
    : '<p class="muted" style="font-size:14px;margin-top:12px">Henüz yorum yok. Yorumları yalnızca kombini satın alıp teslim alan müşteriler yazabilir.</p>';
  el.innerHTML = `<div class="between"><h2>Yorumlar${list.length ? ` <span class="muted" style="font-size:.6em">${list.length}</span>` : ''}</h2>${avg}</div>${form}${items}`;
  $$('[data-rdel]').forEach(b => b.onclick = async () => { if (!confirm('Yorum kaldırılsın mı?')) return; await fs.deleteDoc(doc(db, 'reviews', b.dataset.rdel)); toast('Yorum kaldırıldı'); setTimeout(() => reviews(k), 1200); });
  if (!canWrite) return;
  let rating = mine?.rating || 0;
  $$('#rs button').forEach(b => b.onclick = () => { rating = +b.dataset.r; $$('#rs button').forEach(x => x.classList.toggle('on', +x.dataset.r <= rating)); });
  $('#rgo').onclick = async () => {
    if (!rating) return toast('Puan seçin', 'bad');
    const b = $('#rgo'); b.disabled = true;
    try {
      const { getFunctions, httpsCallable } = await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js');
      await httpsCallable(getFunctions(fbApp, 'europe-west3'), 'submitReview')({ kombinId: k.id, rating, text: $('#rt').value });
      toast('Teşekkürler! Yorumunuz yayında.'); setTimeout(() => reviews(k), 1200);
    } catch (e) { toast(e.message || 'Gönderilemedi', 'bad'); b.disabled = false; }
  };
}

// Parça listesinde bedenler ve öneri gösterilir; seçim "Kombini sepete ekle"de açılan pencerede yapılır (js/beden.js).
const sizeInfo = (p, g) => { const r = recommendSize(p.sizes, prof.h, prof.k, p.gender === 'unisex' ? g : p.gender || g, p.type);
  return `<div class="szi">${esc((p.sizes?.length ? p.sizes : ['Tek beden']).join(' · '))}${r && p.sizes.length > 1 ? `<b>Önerimiz: ${esc(r)}</b>` : ''}</div>`; };

try {
  const id = await kombinId();
  const ks = await getDoc(doc(db, 'kombins', id || '-'));
  if (!ks.exists()) throw new Error('yok');
  const k = { id: ks.id, ...ks.data() };
  const load = ids => Promise.all((ids || []).map(pid => getDoc(doc(db, 'products', pid)))).then(a => a.filter(s => s.exists()).map(s => ({ id: s.id, ...s.data() })));
  const [ps, ex] = await Promise.all([load(k.productIds), load(k.extraIds)]);
  const products = Object.fromEntries([...ps, ...ex].map(p => [p.id, p]));
  const base = kombinTotal(k, products);
  // Sunucuda hazırlanan sayfada başlık arama için optimize edildi; yalnızca yerel önizlemede değiştirilir.
  if (!document.body.dataset.kid) document.title = k.name + ' | iyigiy';
  // Sunucunun koyduğu kahraman görseli korunur (yeniden indirilmez, sayfa kaymaz).
  const heroImg = $('#hero img')?.outerHTML || '';
  root.innerHTML = `<div class="kd"><div class="hero" id="hero">${heroImg}</div><div>
    <div class="between">${crumbsHtml(kombinCrumbs(k).concat([[k.name, kombinUrl(k)]]))}</div>
    <div class="lab" style="margin-top:22px">${WORLDS[k.world]} · ${esc(k.occ || '')}</div><h1 style="margin:10px 0 14px">${esc(k.name)}</h1>
    ${k.rating?.count ? `<p class="stars" style="margin:-4px 0 12px"><a href="#rev">${stars(k.rating.avg)} <b>${String(k.rating.avg).replace('.', ',')}</b> · ${k.rating.count} yorum</a></p>` : ''}
    <p class="muted" style="line-height:1.7;max-width:560px">${esc(k.desc || '')}</p>
    <div class="pcs">${ps.map(p => `<div class="pc"><img src="${esc(p.images?.[0] || '')}" data-g="${p.id}" alt="${esc(p.name)}"><div><b>${esc(p.name)}</b><div class="muted" style="font-size:13px;margin-top:4px">${tl(p.price)}</div>
      </div>${sizeInfo(p, k.gender)}</div>`).join('')}</div>
    ${ex.length ? `<div class="pair card gold" style="margin-top:22px"><div class="lab">Birlikte iyi gider</div><p style="margin:8px 0 4px;font-family:var(--serif);font-size:19px">${esc(pairingText(ex))}</p>
      <p class="muted" style="font-size:12.5px">Kombin fiyatına dahil değildir; isterseniz ekleyin.</p>
      <div class="pcs" style="margin-top:12px">${ex.map(p => `<div class="pc"><img src="${esc(p.images?.[0] || '')}" data-g="${p.id}" alt="${esc(p.name)}"><div><b>${esc(p.name)}</b><div class="muted" style="font-size:13px;margin-top:4px">+${tl(p.price)}</div>
        <label class="check" style="margin-top:8px"><input type="checkbox" data-x="${p.id}"> Kombine ekle</label></div>${sizeInfo(p, k.gender)}</div>`).join('')}</div></div>` : ''}
    <div class="seal"><i></i><span>Markalar mühürlü. Ödeme adımında, siparişi onaylamadan önce açıklanır.</span></div>
    <div class="between buybar" style="margin-top:26px"><div><b class="serif" style="font-size:34px;color:var(--gold2)" id="tot">${tl(base)}</b><div class="muted" style="font-size:12px" id="totx"></div></div><div class="row" style="gap:10px"><button class="btn ghost fav" id="fav" aria-pressed="false">♡ Kaydet</button><button class="btn" id="add">Kombini sepete ekle</button></div></div>
    <p class="muted" style="font-size:12.5px;margin-top:14px">Her ay 1 iade ya da beden değişimi ücretsiz.</p>
    <div id="uzm"></div></div></div>
    <section id="rev" class="rev"></section>`;
  reviews(k);
  import('./uzerimde.js').then(m => m.mountTryOn($('#uzm'), k)).catch(e => console.warn('uzerimde', e));
  const favUi = () => { const on = isFav(k.id); $('#fav').textContent = on ? '♥ Kaydedildi' : '♡ Kaydet'; $('#fav').classList.toggle('on', on); $('#fav').setAttribute('aria-pressed', on); };
  favUi(); onUser(u => syncFavs(u).then(favUi));
  $('#fav').onclick = async () => { const on = await toggleFav(k.id); favUi(); toast(on ? 'Favorilerinize eklendi' : 'Favorilerden çıkarıldı'); };
  const chosen = () => $$('[data-x]').filter(c => c.checked).map(c => c.dataset.x);
  const upd = () => { const xs = chosen(), add = xs.reduce((s, i) => s + (+products[i].price || 0), 0);
    $('#tot').textContent = tl(base + add); $('#totx').textContent = xs.length ? `Kombin ${tl(base)} + eşlik eden ${tl(add)}` : ''; };
  $$('[data-x]').forEach(c => c.onchange = upd);
  if ($('#share')) $('#share').onclick = () => navigator.share({ title: k.name + ' · iyigiy', url: location.origin + kombinUrl(k) + location.search }).catch(() => {});
  if (!heroImg) loadKombinImage(k, 960).then(s => { const src = s || ps[0]?.images?.[0] || ''; if (!src) return;
    const small = kombinImageUrl(k, 480), srcset = String(k.image || '').startsWith('st:') ? ` srcset="${esc(small)} 480w, ${esc(src)} 960w" sizes="(max-width:860px) 92vw, 45vw"` : '';
    $('#hero').innerHTML = `<img src="${esc(src)}"${srcset} alt="${esc(kombinAlt(k))}" width="540" height="960">`; });
  $('#add').onclick = async () => {
    const { pickSizes } = await import('./beden.js');
    const xs = chosen();
    pickSizes({ title: k.name, items: [...ps, ...ex.filter(p => xs.includes(p.id))].map(p => ({ id: p.id, name: p.name, price: +p.price || 0, img: p.images?.[0],
      sizes: p.sizes?.length ? p.sizes : ['Tek beden'], gender: p.gender === 'unisex' ? k.gender : p.gender || k.gender, type: p.type, extra: xs.includes(p.id) })),
      onDone: sizes => { addToCart(k.id, sizes, xs); toast('Sepete eklendi'); $('#add').outerHTML = '<a class="btn" href="/sepet">Sepete git →</a>'; } });
  };
  $$('[data-g]').forEach(i => i.onclick = () => { const p = products[i.dataset.g];
    $('#mbody').innerHTML = `<div class="lab">${esc(k.name)}</div><h2 style="margin:8px 0 16px">${esc(p.name)}</h2><div class="gal">${(p.images || []).map(s => `<img src="${esc(s)}" alt="">`).join('')}</div>`;
    $('#modal').classList.add('on'); });
} catch (e) {
  console.warn(e);
  root.innerHTML = `<div class="empty">Bu kombin bulunamadı ya da artık yayında değil. <a class="link" href="/kombinler">Tüm kombinler</a></div>`;
}
