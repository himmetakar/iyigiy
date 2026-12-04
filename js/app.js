// iyigiy ortak altyapı: Firebase bağlantısı, ayarlar, sepet, referans takibi, yardımcılar.
// Not: Firebase web yapılandırması gizli değildir; güvenliği firestore.rules sağlar.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {
  getFirestore, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection,
  query, where, orderBy, limit, serverTimestamp, Timestamp, writeBatch, increment, arrayUnion, arrayRemove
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
  odeme: 'Ödeme bekleniyor', alindi: 'Sipariş alındı', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda',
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

/* ---------------- ölçü -> beden ----------------
   1) Boy, kilo ve cinsiyetten harf beden bulunur (XS … 3XL). Kilo boya göre düzeltilir: aynı kiloda uzun kişi
      daha incedir (erkekte 176 cm, kadında 165 cm referans). Çok uzun kişide boy/kol uzunluğu için alt sınır var.
      Örnek: erkek 180 cm 92 kg → XL; 175 cm 80 kg → L; kadın 165 cm 60 kg → M.
   2) Harf beden, ürünün kendi beden düzenine çevrilir: harf (S, M…), EU numara (kadın 34-46, erkek 44-56),
      bel inç (kadın 25-36, erkek 29-40). Listede yoksa en yakını (eşitlikte büyüğü) seçilir.
   3) Ayakkabı numarası boy/kilodan tahmin edilmez: müşteri kendisi seçer. */
const LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const ALIAS = { '2XL': 'XXL', 'XXXL': '3XL', 'XXS': 'XS' };
const NUM = {
  kadin: { eu: [34, 36, 38, 40, 42, 44, 46], waist: [25, 26, 28, 30, 32, 34, 36] },
  erkek: { eu: [44, 46, 48, 50, 52, 54, 56], waist: [29, 30, 32, 34, 36, 38, 40] }
};
// 0 = XS … 6 = 3XL; ölçü yoksa null
export function letterIndex(h, k, gender) {
  h = +h; k = +k;
  if (!h || !k) return null;
  if (gender === 'erkek') {
    const e = k - (h - 176) * 0.6;
    let i = e < 58 ? 0 : e < 67 ? 1 : e < 78 ? 2 : e < 88 ? 3 : e < 100 ? 4 : e < 112 ? 5 : 6;
    if (h >= 188) i = Math.max(i, 3); else if (h >= 182) i = Math.max(i, 2);
    return i;
  }
  const e = k - (h - 165) * 0.5;
  let i = e < 51 ? 0 : e < 58 ? 1 : e < 66 ? 2 : e < 74 ? 3 : e < 84 ? 4 : e < 95 ? 5 : 6;
  if (h >= 178) i = Math.max(i, 2);
  return i;
}
// Eski çağrılar için: 0..4 ölçeğinde kaba gösterge
export function sizeIndex(h, k, gender) { const i = letterIndex(h, k, gender); return i === null ? 2 : Math.max(0, Math.min(4, i - 1)); }
const closest = (list, target, val) => list.reduce((best, x) => { const d = Math.abs(val(x) - target), bd = Math.abs(val(best) - target);
  return d < bd || (d === bd && val(x) > val(best)) ? x : best; });
/* sizes: ürünün bedenleri; gender: ürünün/kombinin cinsiyeti; type: ürün türü (ayakkabi, canta …). Öneri yoksa ''. */
export function recommendSize(sizes, h, k, gender, type) {
  if (!sizes?.length) return '';
  if (sizes.length === 1) return sizes[0];
  if (['ayakkabi', 'canta', 'aksesuar'].includes(type)) return '';
  const g = gender === 'erkek' || gender === 'kadin' ? gender : (localProfile().kim === 'erkek' ? 'erkek' : 'kadin');
  const i = letterIndex(h, k, g);
  if (i === null) return '';
  const norm = x => ALIAS[String(x).trim().toUpperCase()] || String(x).trim().toUpperCase();
  if (sizes.every(x => LETTERS.includes(norm(x)))) return closest(sizes, i, x => LETTERS.indexOf(norm(x)));
  const nums = sizes.map(x => parseFloat(String(x).replace(/^W/i, ''))).filter(n => !isNaN(n));
  if (nums.length !== sizes.length) return '';
  const min = Math.min(...nums), max = Math.max(...nums);
  const waist = g === 'erkek' ? (max <= 42 && min >= 26) : (max <= 36 && min >= 23 && min < 32);
  const target = (waist ? NUM[g].waist : NUM[g].eu)[i];
  return closest(sizes, target, x => parseFloat(String(x).replace(/^W/i, '')));
}

/* ---------------- profil (giriş yapmamış kullanıcı için tarayıcıda) ---------------- */
export function localProfile() { try { return JSON.parse(localStorage.getItem('iy_profile') || '{}'); } catch { return {}; } }
export function saveLocalProfile(p) { localStorage.setItem('iy_profile', JSON.stringify(p)); }

/* ---------------- favoriler ----------------
   Giriş yapmadan da kaydedilir (tarayıcıda); giriş yapılınca hesaba taşınır ve cihazlar arasında eşitlenir. */
export function getFavs() { try { return JSON.parse(localStorage.getItem('iy_favs') || '[]'); } catch { return []; } }
const setFavs = f => { localStorage.setItem('iy_favs', JSON.stringify([...new Set(f)].slice(-200))); updateFavBadge(); };
export const isFav = id => getFavs().includes(id);
export async function toggleFav(id) {
  const on = !isFav(id);
  setFavs(on ? [...getFavs(), id] : getFavs().filter(x => x !== id));
  const u = auth.currentUser;
  if (u) await setDoc(doc(db, 'users', u.uid), { favs: on ? arrayUnion(id) : arrayRemove(id) }, { merge: true }).catch(e => console.warn('fav', e));
  return on;
}
// Girişte tarayıcıdaki ve hesaptaki favorileri birleştirir.
export async function syncFavs(u) {
  if (!u) return getFavs();
  try {
    const s = await getDoc(doc(db, 'users', u.uid)), remote = s.exists() ? s.data().favs || [] : [], local = getFavs();
    const all = [...new Set([...remote, ...local])];
    setFavs(all);
    if (local.some(x => !remote.includes(x))) await setDoc(doc(db, 'users', u.uid), { favs: all }, { merge: true });
    return all;
  } catch { return getFavs(); }
}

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
/* ---------------- üst menü ----------------
   Solda i monogramı + "iyigiy" yazısı, ortada ana bağlantılar, sağda favori / hesap / sepet simgeleri.
   Telefonda orta bağlantılar sağdan açılan çekmeceye taşınır. Stil: css/nav.css. Gardırop (index.html) da aynı
   işaretlemeyi kullanır; diğer sayfalar mountNav ile #nav içine çizer. */
const ICON = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.3s-7.6-4.6-9.2-9.4C1.6 7.2 3.9 4 7.3 4c2 0 3.6 1.1 4.7 2.8C13.1 5.1 14.7 4 16.7 4c3.4 0 5.7 3.2 4.5 6.9-1.6 4.8-9.2 9.4-9.2 9.4z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.2" r="3.9"/><path d="M4.4 20.4c.9-3.9 4-6.1 7.6-6.1s6.7 2.2 7.6 6.1"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5.2 8h13.6l-1 12.2H6.2z"/><path d="M8.8 10.4V7a3.2 3.2 0 0 1 6.4 0v3.4"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 8h16M4 12.5h16M9 17h11"/></svg>'
};
const NAV_LINKS = [['home', '/', 'Gardırobum'], ['list', '/kombinler', 'Kombinler'], ['kadin', '/kombinler/kadin', 'Kadın'], ['erkek', '/kombinler/erkek', 'Erkek']];
export function navMarkup(active = '') {
  const on = k => active === k ? ' on' : '';
  return `
    <a class="brand" href="/" aria-label="iyigiy — gardırobunuza dönün"><img src="/icons/logo-mark.svg" alt="" width="38" height="38"><span class="wm"><b>iyigiy</b><small>Kişisel gardırop</small></span></a>
    <nav class="links" aria-label="Ana menü">${NAV_LINKS.map(([k, h, t]) => `<a href="${h}" class="${on(k).trim()}">${t}</a>`).join('')}</nav>
    <div class="acts">
      <a class="ic${on('fav')}" href="/hesap#favoriler" aria-label="Favorilerim" title="Favorilerim">${ICON.heart}<b data-fav-count></b></a>
      <a class="ic${on('account')}" href="/hesap" id="navAcc" aria-label="Hesabım" title="Hesabım">${ICON.user}</a>
      <a class="ic${on('cart')}" href="/sepet" aria-label="Sepet" title="Sepet">${ICON.bag}<b data-cart-count></b></a>
      <button class="ic burger" type="button" aria-label="Menüyü aç" aria-expanded="false">${ICON.menu}</button>
    </div>`;
}
// Çekmece, rozetler ve yönetici bağlantısı
export function wireNav(el, active = '') {
  const d = document.createElement('div'); d.className = 'drawer'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = `<div class="pn" role="dialog" aria-label="Menü"><div class="pt"><img src="/icons/logo-mark.svg" alt="iyigiy"><button type="button" aria-label="Menüyü kapat">✕</button></div>
    <nav>${[...NAV_LINKS, ['fav', '/hesap#favoriler', 'Favorilerim'], ['account', '/hesap', 'Hesabım'], ['cart', '/sepet', 'Sepet']].map(([k, h, t]) => `<a href="${h}" class="${active === k ? 'on' : ''}">${t}</a>`).join('')}</nav>
    <div class="ft"><a href="/sss">SSS</a><a href="/iade-ve-degisim">İade ve değişim</a><a href="/iletisim">İletişim</a><br>Her ay bir beden değişimi ücretsiz.</div></div>`;
  document.body.appendChild(d);
  const btn = el.querySelector('.burger');
  const set = v => { d.classList.toggle('on', v); d.setAttribute('aria-hidden', String(!v)); btn.setAttribute('aria-expanded', String(v)); document.documentElement.style.overflow = v ? 'hidden' : ''; };
  btn.onclick = () => set(true);
  d.onclick = e => { if (e.target === d || e.target.closest('.pt button') || e.target.closest('a')) set(false); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && d.classList.contains('on')) set(false); });
  // Hesap sayfasındayken favori bağlantısı sekmeyi değiştirsin (yalnızca # değişir, sayfa yenilenmez)
  document.querySelectorAll('a[href="/hesap#favoriler"]').forEach(a => a.addEventListener('click', () => { if (location.pathname === '/hesap') setTimeout(() => location.reload()); }));
  updateCartBadge(); updateFavBadge();
  onUser(async u => {
    const acc = el.querySelector('#navAcc'); if (!acc) return;
    acc.title = u ? 'Hesabım' : 'Giriş yap';
    const adm = isAdminUser(u) || (u && demoRole(u, await getSettings()) === 'admin');
    if (adm && !el.querySelector('.adm')) el.querySelector('.acts').insertAdjacentHTML('afterbegin', '<a class="adm" href="/admin">Yönetim</a>');
  });
}
export function updateFavBadge() {
  const n = getFavs().length;
  $$('[data-fav-count]').forEach(e => { e.textContent = n; e.style.display = n ? '' : 'none'; });
}
export function mountNav(active = '') {
  const el = document.getElementById('nav'); if (!el) return;
  el.classList.add('hdr');
  el.innerHTML = navMarkup(active);
  wireNav(el, active);
  mountFooter().catch(() => {});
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
      <div><p class="fh">Yardım</p>${list([['Teslimat ve kargo', '/teslimat'], ['İade ve değişim', '/iade-ve-degisim'], ['Gizlilik ve KVKK', '/gizlilik'], ['KVKK başvurusu', '/kvkk']])}</div>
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
  const host = document.querySelector('.hdr .acts');
  if (!host || host.querySelector('.demo-m')) return;
  if (!document.getElementById('demoCss')) document.head.insertAdjacentHTML('beforeend', `<style id="demoCss">
    .demo-m{position:relative;display:inline-flex;align-items:center;margin-right:6px;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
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
  host.prepend(el);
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
