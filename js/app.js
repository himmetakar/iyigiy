// iyigiy ortak altyapı: Firebase bağlantısı, ayarlar, sepet, referans takibi, yardımcılar.
// Not: Firebase web yapılandırması gizli değildir; güvenliği firestore.rules sağlar.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {
  getFirestore, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection,
  query, where, orderBy, limit, serverTimestamp, Timestamp, writeBatch, increment
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

export const firebaseConfig = {
  apiKey: 'AIzaSyBgrJmBcUPxe7XqBRe-eNdOLaF41Kjp4ug',
  authDomain: 'iyigiy-39c89.firebaseapp.com',
  projectId: 'iyigiy-39c89',
  storageBucket: 'iyigiy-39c89.firebasestorage.app',
  messagingSenderId: '1026977206207',
  appId: '1:1026977206207:web:7c886d16d6c31bcb101b0a'
};

export const fbApp = initializeApp(firebaseConfig);
export const auth = getAuth(fbApp);
export const db = getFirestore(fbApp);
export const fs = { doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection, query, where, orderBy, limit, serverTimestamp, Timestamp, writeBatch, increment };
export const authApi = { onAuthStateChanged, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendPasswordResetEmail };

export const ADMIN_EMAILS = ['himmet.akarr@gmail.com', 'himmettakarr@gmail.com'];
export const isAdminUser = u => !!u && u.emailVerified && ADMIN_EMAILS.includes(u.email);

/* ---------------- sabitler ---------------- */
export const WORLDS = { kesif: 'Keşif', tanidik: 'Tanıdık', imza: 'İmza' };
export const WORLD_FABRIC = { kesif: 'keten', tanidik: 'pamuk', imza: 'kadife' };
export const CATEGORIES = { giyim: 'Giyim', ayakkabi: 'Ayakkabı', canta: 'Çanta', aksesuar: 'Aksesuar' };
export const TYPES = {
  ust: { label: 'Üst (gömlek, kazak, tişört)', cat: 'giyim' },
  alt: { label: 'Alt (pantolon, etek, şort)', cat: 'giyim' },
  dis: { label: 'Dış giyim (ceket, mont, kaban)', cat: 'giyim' },
  elbise: { label: 'Elbise / tulum', cat: 'giyim' },
  ayakkabi: { label: 'Ayakkabı', cat: 'ayakkabi' },
  canta: { label: 'Çanta', cat: 'canta' },
  aksesuar: { label: 'Aksesuar (şapka, kemer, atkı)', cat: 'aksesuar' }
};
/* ---------------- satış ortağı rolleri ve kişisel mağaza ---------------- */
export const ROLES = { influencer: 'Influencer', stilist: 'Modacı / stilist' };
// Kişisel mağaza adresi: iyigiy.com/irem-derici. Site sayfalarıyla çakışan adlar kullanılamaz.
export const RESERVED_SLUGS = ['index', 'admin', 'hesap', 'sepet', 'kombin', 'kombinler', 'influencer', 'magaza', 'studyo',
  'css', 'js', 'assets', 'api', 'giris', 'iyigiy', 'yardim', 'iletisim', 'kvkk', 'gizlilik', 'sayfa', 'icons', 'sitemap', 'robots', 'manifest',
  'sw', 'offline', 'favicon', 'hakkimizda', 'sss', 'teslimat', 'iade', 'iade-ve-degisim', 'mesafeli-satis', 'kadin', 'erkek'];
export const slugify = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
  .replace(/ö/g, 'o').replace(/ç/g, 'c').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const validSlug = s => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length >= 3 && !RESERVED_SLUGS.includes(s);
// Görseli tarayıcıda küçültüp JPEG data URL'e çevirir (dosya ya da data URL alır).
export function compressImage(src, max = 1000, q = .84) {
  return new Promise((res, rej) => {
    const go = url => { const im = new Image(); im.onload = () => {
      const sc = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); }; im.onerror = rej; im.src = url; };
    if (typeof src === 'string') go(src);
    else { const r = new FileReader(); r.onload = () => go(r.result); r.onerror = rej; r.readAsDataURL(src); }
  });
}

export const STYLES = ['Günlük', 'Ofis', 'Klasik', 'Sokak', 'Spor şık', 'Minimal', 'Davet'];
export const OCCASIONS = ['Günlük', 'Ofis', 'Hafta sonu', 'Akşam ve davet', 'Seyahat', 'Spor'];
export const STATUS = {
  alindi: 'Sipariş alındı', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda',
  teslim: 'Teslim edildi', iptal: 'İptal edildi', iade: 'İade edildi'
};
export const RET_STATUS = { talep: 'Talep alındı', onay: 'Onaylandı', red: 'Reddedildi', tamam: 'Tamamlandı' };

export const DEFAULT_SETTINGS = {
  commissions: { giyim: 10, ayakkabi: 8, canta: 8, aksesuar: 10 },   // %
  kdv: { giyim: 10, ayakkabi: 10, canta: 20, aksesuar: 20 },          // %
  offLinkRate: 5,          // linkteki kombin dışındaki alışverişler için %
  cookieHours: 24,         // referans geçerlilik süresi
  stopaj: 15,              // 20/B istisna belgeli influencerlar için %
  returnFee: 79,           // ücretsiz hak dolduktan sonra her iade/değişim için TL
  freeReturnsPerMonth: 1,
  returnWindowDays: 14,
  dailyCount: 9,           // günlük öneride gösterilecek kombin sayısı
  queueSize: 6             // admin kuyruğunda cinsiyet başına bekleyen öneri sayısı
};

let _settings = null;
export async function getSettings() {
  if (_settings) return _settings;
  try {
    const s = await getDoc(doc(db, 'settings', 'main'));
    _settings = deepMerge(structuredClone(DEFAULT_SETTINGS), s.exists() ? s.data() : {});
  } catch { _settings = structuredClone(DEFAULT_SETTINGS); }
  return _settings;
}
export function resetSettingsCache() { _settings = null; }
function deepMerge(a, b) {
  for (const k in b) a[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) ? deepMerge(a[k] || {}, b[k]) : b[k];
  return a;
}

/* ---------------- biçimlendirme ---------------- */
export const tl = n => '₺' + (Math.round((+n || 0) * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = n => '%' + (+n).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const toDate = t => t?.toDate ? t.toDate() : (t instanceof Date ? t : (t ? new Date(t) : null));
export const fmtDate = (t, withTime) => { const d = toDate(t); if (!d) return '-';
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }) + (withTime ? ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : ''); };
export const monthKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const uid8 = () => Math.random().toString(36).slice(2, 10);

export function toast(msg, kind = '') {
  // Demo hesapta kurallar yazmayı reddeder; teknik hata yerine anlaşılır bir not göster.
  if (_demoActive && /insufficient permissions|permission-denied/i.test(String(msg))) { msg = 'Demo hesapta değişiklikler kaydedilmez'; kind = ''; }
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show ' + kind;
  clearTimeout(t._h); t._h = setTimeout(() => t.className = '', 3200);
}

/* ---------------- kombin yardımcıları ---------------- */
export function kombinTotal(k, products) {
  return (k.productIds || []).reduce((s, id) => s + (+(products[id]?.price) || 0), 0);
}
/* Kombin görselleri Cloud Storage'da: k/<id>/480.webp (kart, mobil), 960.webp (detay), og.jpg (paylaşım).
   Kombin belgesinde 'st:<id>' olarak durur. Eski kayıtlar ('img:<id>') Firestore kombinImages'tan okunur. */
export const storageUrl = path => `https://firebasestorage.googleapis.com/v0/b/${firebaseConfig.storageBucket}/o/${encodeURIComponent(path)}?alt=media`;
// w: 480 (kart) | 960 (detay). Verilmezse ekrana göre seçilir.
export function kombinImageUrl(k, w) {
  if (!k) return '';
  const im = k.image || '';
  if (im.startsWith('st:')) return storageUrl(`k/${im.slice(3)}/${w === 'og' ? 'og.jpg' : (w || (innerWidth * (devicePixelRatio || 1) > 1100 ? 960 : 480)) + '.webp'}`);
  if (im.startsWith('img:')) return null; // eski kayıt: kombinImages koleksiyonundan okunur
  return im;
}
const _imgCache = {};
export async function loadKombinImage(k, w) {
  const direct = kombinImageUrl(k, w); if (direct !== null) return direct;
  const id = k.image.slice(4);
  if (_imgCache[id]) return _imgCache[id];
  try { const s = await getDoc(doc(db, 'kombinImages', id)); return (_imgCache[id] = s.exists() ? s.data().data : ''); }
  catch { return ''; }
}
/* Kategori sayfaları (sunucu: functions/ssr.js ile aynı adresler): /kombinler/kadin, /kombinler/ofis, /kombinler/kadin/ofis */
export const GENDER_NAMES = { kadin: 'Kadın', erkek: 'Erkek' };
export const categoryUrl = (g, occ) => '/kombinler' + (g ? '/' + g : '') + (occ ? '/' + slugify(occ) : '');
const lowTr = s => String(s || '').toLocaleLowerCase('tr');
// Sayfa yolu: iyigiy › Kombinler › Kadın kombinleri › Kadın ofis kombinleri
export function kombinCrumbs(k) {
  const list = [['iyigiy', '/'], ['Kombinler', '/kombinler']], g = GENDER_NAMES[k.gender];
  if (g) list.push([g + ' kombinleri', categoryUrl(k.gender)]);
  if (g && OCCASIONS.includes(k.occ)) list.push([g + ' ' + lowTr(k.occ) + ' kombinleri', categoryUrl(k.gender, k.occ)]);
  return list;
}
export const crumbsHtml = list => `<nav class="crumbs" aria-label="Sayfa yolu"><ol>${list.map(([n, h], i) =>
  i === list.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${esc(h)}">${esc(n)}</a></li>`).join('')}</ol></nav>`;
// Görsel arama için açıklayıcı alt metin
export const kombinAlt = k => [k.name, [GENDER_NAMES[k.gender], OCCASIONS.includes(k.occ) ? lowTr(k.occ) : ''].filter(Boolean).join(' ')].filter(Boolean).join(': ') + ' kombini';
// Kombinin kalıcı, paylaşılabilir adresi: /kombin/<slug>. Adres henüz yoksa eski biçim sunucuda yönlendirilir.
export const kombinUrl = k => k?.slug ? '/kombin/' + k.slug : '/kombin?id=' + encodeURIComponent(k?.id || '');
// Görseli sunucuya gönderir; WebP boyutları ve paylaşım kartı Storage'a yazılır. Dönen 'st:<id>' kombine yazılır.
export async function saveKombinImage(kombinId, dataUrl, kind) {
  const { getFunctions, httpsCallable } = await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js');
  const r = await httpsCallable(getFunctions(fbApp, 'europe-west3'), 'kombinImageSave', { timeout: 120000 })({ kombinId, data: dataUrl, kind });
  return r.data.image;
}
// Giydirme sonucu: onay bekleyen görsel gizli Storage klasöründe (yalnızca sahibi ve admin), onaylanan herkese açık.
export async function tryonImageUrl(r) {
  if (!r) return '';
  if (r.startsWith('st:')) return kombinImageUrl({ image: r }, 960);
  if (r.startsWith('tryon/')) {
    const { getStorage, ref, getDownloadURL } = await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js');
    return getDownloadURL(ref(getStorage(fbApp), r)).catch(() => '');
  }
  return loadKombinImage({ image: 'img:' + r });
}
export async function loadCatalog({ includeAll = false } = {}) {
  const [ps, ks] = await Promise.all([
    getDocs(collection(db, 'products')),
    includeAll ? getDocs(collection(db, 'kombins')) : getDocs(query(collection(db, 'kombins'), where('status', '==', 'yayinda')))
  ]);
  const products = {}; ps.forEach(d => products[d.id] = { id: d.id, ...d.data() });
  const kombins = []; ks.forEach(d => kombins.push({ id: d.id, ...d.data() }));
  return { products, kombins };
}

/* ---------------- ölçü -> beden ---------------- */
export function sizeIndex(h, k) {
  if (!h || !k) return 2;
  const b = k / ((h / 100) ** 2);
  return b < 19 ? 0 : b < 22 ? 1 : b < 25 ? 2 : b < 28 ? 3 : 4;
}
export function recommendSize(sizes, h, k) {
  if (!sizes?.length) return '';
  if (sizes.length === 1) return sizes[0];
  const i = Math.min(sizes.length - 1, Math.round(sizeIndex(h, k) * (sizes.length - 1) / 4));
  return sizes[i];
}

/* ---------------- profil (giriş yapmamış kullanıcı için tarayıcıda) ---------------- */
export function localProfile() { try { return JSON.parse(localStorage.getItem('iy_profile') || '{}'); } catch { return {}; } }
export function saveLocalProfile(p) { localStorage.setItem('iy_profile', JSON.stringify(p)); }

/* ---------------- sepet ---------------- */
export function getCart() { try { return JSON.parse(localStorage.getItem('iy_cart') || '[]'); } catch { return []; } }
export function setCart(c) { localStorage.setItem('iy_cart', JSON.stringify(c)); updateCartBadge(); }
export function addToCart(kombinId, sizes, extras = []) {
  const c = getCart().filter(x => x.kombinId !== kombinId);
  c.push({ kombinId, sizes, extras, at: Date.now() }); setCart(c);
}
// Kombine eşlik eden (fiyata dahil olmayan) ürünler
export const extrasOf = (k, products) => (k.extraIds || []).map(id => products[id]).filter(Boolean);
export function pairingText(extras) {
  if (!extras.length) return '';
  const names = extras.map(p => p.name.toLocaleLowerCase('tr'));
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' ve ' + names.at(-1) : names[0];
  return `Bu kombinle ${list} harika görünür. Birlikte almak ister misiniz?`;
}
export function updateCartBadge() {
  const n = getCart().length;
  $$('[data-cart-count]').forEach(e => { e.textContent = n; e.style.display = n ? '' : 'none'; });
}

/* ---------------- referans (influencer) takibi ---------------- */
export function visitorId() {
  let v = localStorage.getItem('iy_vid');
  if (!v) { v = uid8() + uid8(); localStorage.setItem('iy_vid', v); }
  return v;
}
// URL'de ?ref=KOD varsa kaydeder, tıklamayı yazar. Son tıklayan influencer geçerlidir.
export async function captureRef() {
  const p = new URLSearchParams(location.search);
  const code = (p.get('ref') || '').trim().toLowerCase();
  if (!code) return;
  const kombinId = p.get('k') || null;
  try {
    const r = await getDoc(doc(db, 'refCodes', code));
    if (r.exists()) await recordRef(code, r.data().uid, kombinId);
  } catch (e) { console.warn('ref', e); }
  p.delete('ref'); p.delete('k');
  history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash);
}
// Referansı tarayıcıya yazar ve günde bir kez tıklama kaydeder (kişisel mağaza sayfası da bunu kullanır).
export async function recordRef(code, infUid, kombinId = null) {
  localStorage.setItem('iy_ref', JSON.stringify({ code, infUid, kombinId, at: Date.now() }));
  const key = 'iy_click_' + code + '_' + (kombinId || '') + '_' + new Date().toDateString();
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, '1');
  try { await addDoc(collection(db, 'clicks'), { code, infUid, vid: visitorId(), kombinId, at: serverTimestamp() }); } catch (e) { console.warn('click', e); }
}
export async function activeRef() {
  try {
    const r = JSON.parse(localStorage.getItem('iy_ref') || 'null');
    if (!r) return null;
    const s = await getSettings();
    if (Date.now() - r.at > s.cookieHours * 3600e3) { localStorage.removeItem('iy_ref'); return null; }
    return r;
  } catch { return null; }
}

/* ---------------- komisyon hesabı ----------------
   Komisyon KDV hariç tutar üzerinden hesaplanır.
   Linkteki kombin: kategori oranı. Aynı ziyarette alınan diğer kombinler: offLinkRate. */
export function commissionLines(orderItems, ref, s, custom = {}) {
  const lines = [];
  for (const it of orderItems) {
    const linked = !ref.kombinId || ref.kombinId === it.kombinId;
    for (const p of it.products) {
      const kdv = s.kdv[p.category] ?? 20;
      const net = p.price / (1 + kdv / 100);
      const rate = linked ? (custom[p.category] ?? s.commissions[p.category] ?? 0) : s.offLinkRate;
      lines.push({ kombinId: it.kombinId, kombinName: it.name, pid: p.pid, name: p.name, category: p.category,
        price: p.price, kdv, net: round2(net), rate, linked, commission: round2(net * rate / 100) });
    }
  }
  return lines;
}
export const round2 = n => Math.round(n * 100) / 100;

/* ---------------- iade / değişim ücreti ---------------- */
export async function returnFeeFor(uidv) {
  const s = await getSettings();
  const q = query(collection(db, 'returns'), where('uid', '==', uidv), where('month', '==', monthKey()));
  const snap = await getDocs(q);
  let used = 0; snap.forEach(d => { if (d.data().status !== 'red') used++; });
  const free = used < s.freeReturnsPerMonth;
  return { used, free, fee: free ? 0 : s.returnFee, freeLeft: Math.max(0, s.freeReturnsPerMonth - used), settings: s };
}

/* ---------------- oturum ---------------- */
export function onUser(cb) { return onAuthStateChanged(auth, cb); }
export async function googleSignIn() { return signInWithPopup(auth, new GoogleAuthProvider()); }
export async function logout() { await signOut(auth); }

/* ---------------- ortak üst menü ---------------- */
export function mountNav(active = '') {
  const el = document.getElementById('nav'); if (!el) return;
  el.innerHTML = `
    <a class="logo" href="/">iyigiy</a>
    <nav class="links">
      <a href="/" class="home ${active === 'home' ? 'on' : ''}">Gardırobum</a>
      <a href="/kombinler" class="${active === 'list' ? 'on' : ''}"><span class="lg">Tüm kombinler</span><span class="sh">Kombinler</span></a>
      <a href="/hesap" class="${active === 'account' ? 'on' : ''}" id="navAcc">Hesabım</a>
      <a href="/sepet" class="cart ${active === 'cart' ? 'on' : ''}">Sepet <b data-cart-count></b></a>
    </nav>`;
  updateCartBadge();
  mountFooter().catch(() => {});
  onUser(async u => {
    const a = document.getElementById('navAcc'); if (!a) return;
    const adm = isAdminUser(u) || (u && demoRole(u, await getSettings()) === 'admin');
    if (adm && !document.getElementById('navAdm')) a.insertAdjacentHTML('afterend', '<a href="/admin" id="navAdm">Admin</a>');
  });
}

/* ---------------- alt bilgi ----------------
   Sunucuda hazırlanan sayfalarda (kombin, kategoriler) alt bilgi dolu gelir; diğer sayfalarda burada çizilir.
   Şirket bilgisi (unvan, adres, MERSİS, e-posta, telefon) admin > Ayarlar'dan gelir. */
export async function mountFooter() {
  const f = document.getElementById('foot'); if (!f) return;
  const s = await getSettings(), c = s.company || {};
  const legal = [c.name, c.address, c.mersis ? 'MERSİS: ' + c.mersis : '', c.email, c.phone].filter(Boolean).map(esc).join(' · ');
  if (!f.querySelector('.cols')) {
    const list = items => `<ul>${items.map(([t, h]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>`;
    f.innerHTML = `<div class="cols">
      <div><p class="fh">Kombinler</p>${list([['Tüm kombinler', '/kombinler'], ['Kadın kombinleri', '/kombinler/kadin'], ['Erkek kombinleri', '/kombinler/erkek']])}</div>
      <div><p class="fh">Gardırop</p>${list([['Gardırobum', '/'], ['Sepet', '/sepet'], ['Hesabım', '/hesap']])}</div>
      <div><p class="fh">iyigiy</p>${list([['Hakkımızda', '/hakkimizda'], ['Sıkça sorulan sorular', '/sss'], ['Satış ortaklığı', '/influencer'], ['İletişim', '/iletisim']])}</div>
      <div><p class="fh">Yardım</p>${list([['Teslimat ve kargo', '/teslimat'], ['İade ve değişim', '/iade-ve-degisim'], ['Gizlilik ve KVKK', '/gizlilik']])}</div>
    </div><div class="legal"><span>© ${new Date().getFullYear()} iyigiy</span><span data-company></span></div>`;
  }
  f.querySelectorAll('[data-company]').forEach(e => { if (legal) e.innerHTML = legal; });
  // Kurumsal sayfalardaki ayara bağlı değerler: <span data-s="returnFee">, <span data-c="email">
  document.querySelectorAll('[data-s]').forEach(e => { const v = s[e.dataset.s]; if (v != null) e.textContent = e.dataset.s === 'returnFee' ? tl(v) : v; });
  document.querySelectorAll('[data-c]').forEach(e => { const v = c[e.dataset.c]; if (v) { e.textContent = v; if (e.tagName === 'A') e.href = (e.dataset.c === 'email' ? 'mailto:' : 'tel:') + v.replace(/\s/g, ''); e.closest('[hidden]')?.removeAttribute('hidden'); } });
}

/* ---------------- demo hesaplar ----------------
   Ana sayfadaki "Demo" menüsünden tek tıkla girilir. Şifre bilerek herkese açıktır.
   Demo yönetici kurallar gereği yalnızca okur; influencer ve müşteri kendi verileriyle sınırlıdır.
   Hesaplar admin panelindeki Araçlar > "Demo hesaplarını kur" ile oluşturulur; menü oradan kapatılır. */
export const DEMO_PASSWORD = 'iyigiy-demo-2026';
export const DEMO_ACCOUNTS = {
  admin: { email: 'demo-yonetici@iyigiy.com', name: 'Demo Yönetici', label: 'Yönetici', note: 'salt okunur', next: '/admin' },
  influencer: { email: 'demo-influencer@iyigiy.com', name: 'Deniz Demo', label: 'Influencer', note: 'panel ve kişisel mağaza', next: '/influencer' },
  musteri: { email: 'demo-musteri@iyigiy.com', name: 'Ece Demo', label: 'Müşteri', note: 'sipariş ve iade', next: '/hesap' }
};
// Kullanıcı bir demo hesabıysa rolünü döndürür ('admin' | 'influencer' | 'musteri'), değilse null.
export function demoRole(u, s) {
  const d = s?.demo || {};
  if (!u || !d.enabled) return null;
  return Object.keys(DEMO_ACCOUNTS).find(r => d[r + 'Uid'] && d[r + 'Uid'] === u.uid) || null;
}
let _demoActive = false;
async function mountDemoMenu() {
  const s = await getSettings();
  // Yerel önizlemede (localhost) kurulmamış olsa da görünür, sitede yalnızca admin açınca.
  if (!s.demo?.enabled && !['localhost', '127.0.0.1'].includes(location.hostname)) return;
  const host = document.querySelector('#nav .links') || document.querySelector('#top .tl');
  if (!host || host.querySelector('.demo-m')) return;
  if (!document.getElementById('demoCss')) document.head.insertAdjacentHTML('beforeend', `<style id="demoCss">
    .demo-m{position:relative;display:inline-flex;align-items:center}
    .demo-m>button{all:unset;cursor:pointer;font:inherit;letter-spacing:inherit;color:var(--gold2,#e8d09a);border:1px solid var(--line,rgba(201,164,92,.35));border-radius:20px;padding:4px 12px}
    .demo-m>button:hover{border-color:var(--gold,#c9a45c)}
    .demo-p{display:none;position:absolute;right:0;top:calc(100% + 10px);z-index:100;min-width:230px;padding:8px;border-radius:12px;
      background:#17130e;border:1px solid var(--line,rgba(201,164,92,.35));box-shadow:0 18px 40px rgba(0,0,0,.5);text-align:left}
    .demo-m.open .demo-p{display:block}
    .demo-p .h{font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--gold,#c9a45c);padding:8px 10px 6px}
    .demo-p button{all:unset;box-sizing:border-box;display:block;width:100%;cursor:pointer;padding:9px 10px;border-radius:8px;color:var(--paper,#f2ece1);font-size:13px;letter-spacing:0}
    .demo-p button:hover{background:rgba(201,164,92,.12)}
    .demo-p button span{display:block;font-size:11.5px;color:var(--mute,#9a917f);margin-top:2px}
    .demo-p [hidden]{display:none!important}
    .demo-p strong{font-weight:600}
    .demo-p button.on strong::after{content:' ✓';color:var(--gold2,#e8d09a)}
    .demo-p .out{border-top:1px solid rgba(242,236,225,.08);margin-top:6px;border-radius:0 0 8px 8px;color:var(--mute,#9a917f)}</style>`);
  const el = document.createElement('div'); el.className = 'demo-m';
  el.innerHTML = `<button type="button" aria-haspopup="true">Demo</button><div class="demo-p" role="menu"><div class="h">Demo hesapla gez</div>
    ${Object.entries(DEMO_ACCOUNTS).map(([r, a]) => `<button type="button" role="menuitem" data-demo="${r}"><strong>${a.label}</strong><span>${a.note}</span></button>`).join('')}
    <button type="button" class="out" data-demo-out hidden>Demo hesaptan çık</button></div>`;
  host.appendChild(el);
  const btn = el.firstElementChild;
  btn.onclick = e => { e.stopPropagation(); el.classList.toggle('open'); };
  document.addEventListener('click', e => { if (!el.contains(e.target)) el.classList.remove('open'); });
  el.querySelectorAll('[data-demo]').forEach(b => b.onclick = async () => {
    const acc = DEMO_ACCOUNTS[b.dataset.demo];
    b.querySelector('span').textContent = 'Giriş yapılıyor…';
    try {
      if (auth.currentUser) await signOut(auth);
      await signInWithEmailAndPassword(auth, acc.email, DEMO_PASSWORD);
      location.href = acc.next;
    } catch (e) {
      console.error(e); b.querySelector('span').textContent = acc.note;
      toast(e.code === 'auth/invalid-credential' ? 'Demo hesap henüz kurulmamış' : 'Demo girişi yapılamadı: ' + e.message, 'bad');
    }
  });
  el.querySelector('[data-demo-out]').onclick = () => signOut(auth).then(() => location.href = '/');
  onUser(u => {
    const r = demoRole(u, s); _demoActive = !!r;
    btn.textContent = r ? 'Demo · ' + DEMO_ACCOUNTS[r].label : 'Demo';
    el.querySelectorAll('[data-demo]').forEach(b => b.classList.toggle('on', b.dataset.demo === r));
    el.querySelector('[data-demo-out]').hidden = !r;
  });
}

captureRef();
// Ana ekrana eklenen uygulama (PWA): çevrimdışı sayfası için service worker.
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
mountDemoMenu().catch(e => console.warn('demo menü', e));
