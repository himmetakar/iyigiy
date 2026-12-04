// Sipariş ve ödeme (sunucu tarafı)
// Tarayıcı yalnızca "hangi kombin, hangi beden, hangi eşlik eden ürün" bilgisini gönderir.
// Fiyat, toplam ve influencer komisyonu burada katalogdan hesaplanır; tarayıcının yazdığı tutara güvenilmez.
//
// Ödeme: iyzico Checkout Form (ortak ödeme sayfası). Anahtarlar Firestore'da private/payment belgesindedir
// (kurallar tarayıcıya tamamen kapalı; yalnızca admin yazar, kimse okuyamaz). Anahtar yoksa site test modunda
// çalışır: sipariş "test" ödemesiyle doğrudan alınır, karttan ücret çekilmez.
//
// Sipariş durumu: odeme (iyzico sayfasında) → alindi → hazirlaniyor → kargoda → teslim | iptal | iade
const crypto = require('crypto');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { siteUrl } = require('./ssr');

const db = getFirestore();
const round2 = n => Math.round(n * 100) / 100;
const DEFAULTS = { commissions: { giyim: 10, ayakkabi: 8, canta: 8, aksesuar: 10 }, kdv: { giyim: 10, ayakkabi: 10, canta: 20, aksesuar: 20 }, offLinkRate: 5, cookieHours: 24 };
async function settings() {
  const s = (await db.doc('settings/main').get()).data() || {};
  return { ...DEFAULTS, ...s, commissions: { ...DEFAULTS.commissions, ...(s.commissions || {}) }, kdv: { ...DEFAULTS.kdv, ...(s.kdv || {}) } };
}
// js/app.js commissionLines ile aynı hesap: KDV hariç tutar üzerinden; linkteki kombin kategori oranı, diğerleri offLinkRate.
function commissionLines(items, refKombinId, s, custom = {}) {
  const lines = [];
  for (const it of items) {
    const linked = !refKombinId || refKombinId === it.kombinId;
    for (const p of it.products) {
      const kdv = s.kdv[p.category] ?? 20, net = p.price / (1 + kdv / 100);
      const rate = linked ? (custom[p.category] ?? s.commissions[p.category] ?? 0) : s.offLinkRate;
      lines.push({ kombinId: it.kombinId, kombinName: it.name, pid: p.pid, name: p.name, category: p.category,
        price: p.price, kdv, net: round2(net), rate, linked, commission: round2(net * rate / 100) });
    }
  }
  return lines;
}
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/* ---------------- sepeti katalogdan kur ---------------- */
async function buildItems(cart) {
  if (!Array.isArray(cart) || !cart.length || cart.length > 20) throw new HttpsError('invalid-argument', 'Sepet boş ya da çok büyük');
  const items = [];
  for (const c of cart) {
    const id = str(c?.kombinId, 64);
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new HttpsError('invalid-argument', 'Geçersiz kombin');
    const ks = await db.doc('kombins/' + id).get();
    const k = ks.data();
    if (!k || !['yayinda', 'magaza'].includes(k.status)) throw new HttpsError('failed-precondition', 'Sepetinizdeki bir kombin artık satışta değil. Sepeti yenileyin.');
    const extras = (Array.isArray(c.extras) ? c.extras : []).filter(x => (k.extraIds || []).includes(x));
    const pids = [...(k.productIds || []), ...extras];
    const snaps = await db.getAll(...pids.map(p => db.doc('products/' + p)));
    const products = snaps.map((s, i) => {
      const p = s.data();
      if (!p || p.active === false) throw new HttpsError('failed-precondition', `"${k.name}" kombinindeki bir ürün tükendi. Sepeti yenileyin.`);
      const sizes = p.sizes?.length ? p.sizes : ['Tek beden'];
      const want = str(c.sizes?.[s.id], 20);
      if (sizes.length > 1 && !sizes.includes(want)) throw new HttpsError('invalid-argument', `"${p.name}" için beden seçin.`);
      return { pid: s.id, name: p.name, brand: p.brand || '', category: p.category || 'giyim', price: round2(+p.price || 0),
        size: sizes.length === 1 ? sizes[0] : want, ...(i >= (k.productIds || []).length ? { extra: true } : {}) };
    });
    items.push({ kombinId: id, name: k.name, world: k.world || '', products });
  }
  const total = round2(items.reduce((s, i) => s + i.products.reduce((a, p) => a + p.price, 0), 0));
  if (!(total > 0)) throw new HttpsError('failed-precondition', 'Sipariş tutarı geçersiz');
  return { items, total };
}

/* ---------------- iyzico ---------------- */
async function paymentConfig() {
  const p = (await db.doc('private/payment').get()).data();
  if (!p?.apiKey || !p?.secretKey) return null;
  return { apiKey: p.apiKey, secretKey: p.secretKey, base: p.mode === 'live' ? 'https://api.iyzipay.com' : 'https://sandbox-api.iyzipay.com' };
}
// IYZWSv2 imzası: HMAC-SHA256(secret, randomKey + uriPath + body)
async function iyzico(cfg, path, body) {
  const rnd = Date.now() + crypto.randomBytes(4).toString('hex'), json = JSON.stringify(body);
  const sig = crypto.createHmac('sha256', cfg.secretKey).update(rnd + path + json).digest('hex');
  const auth = 'IYZWSv2 ' + Buffer.from(`apiKey:${cfg.apiKey}&randomKey:${rnd}&signature:${sig}`).toString('base64');
  const r = await fetch(cfg.base + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: auth, 'x-iyzi-rnd': rnd }, body: json, signal: AbortSignal.timeout(20000) });
  return r.json();
}
const money = n => round2(n).toFixed(2);
function splitName(full) {
  const parts = str(full, 120).split(/\s+/).filter(Boolean);
  return { name: parts.slice(0, -1).join(' ') || parts[0] || 'Müşteri', surname: parts.length > 1 ? parts[parts.length - 1] : '-' };
}

/* ---------------- sipariş kesinleşince ---------------- */
async function finalizeOrder(ref, extra = {}) {
  const res = await db.runTransaction(async tx => {
    const o = (await tx.get(ref)).data();
    if (!o || o.status !== 'odeme') return null;   // zaten işlendi
    const hist = [...(o.history || []), { status: 'alindi', at: new Date().toISOString() }];
    tx.update(ref, { status: 'alindi', history: hist, paidAt: FieldValue.serverTimestamp(), ...extra });
    return { ...o, status: 'alindi' };
  });
  if (res) await afterOrder(ref.id, res);
  return res;
}
async function afterOrder(id, o) {
  if (o.refCode && o.refInfUid) {
    const s = await settings();
    const rc = await db.doc('refCodes/' + o.refCode).get();
    const lines = commissionLines(o.items, o.refKombinId || null, s, rc.data()?.customRates || {});
    await db.doc('refSales/' + id).set({ code: o.refCode, infUid: o.refInfUid, uid: o.uid, orderNo: id.slice(0, 6).toUpperCase(), lines, total: o.total,
      net: round2(lines.reduce((a, l) => a + l.net, 0)), commission: round2(lines.reduce((a, l) => a + l.commission, 0)), status: 'beklemede',
      createdAt: FieldValue.serverTimestamp() });
  }
  await db.doc('users/' + o.uid).set({ address: o.address }, { merge: true }).catch(() => {});
}

/* ---------------- siparişi başlat ---------------- */
exports.placeOrder = onCall({ cors: true }, async req => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sipariş için giriş yapın');
  const { cart, address: a = {}, ref, consents } = req.data || {};
  if (!consents?.preInfo || !consents?.contract) throw new HttpsError('failed-precondition', 'Ön bilgilendirme ve sözleşme onayı gerekli');
  const address = { name: str(a.name, 120), phone: str(a.phone, 30), city: str(a.city, 60), district: str(a.district, 60), line: str(a.line, 400) };
  if (Object.values(address).some(v => !v)) throw new HttpsError('invalid-argument', 'Teslimat bilgileri eksik');
  const { items, total } = await buildItems(cart);
  const s = await settings();

  const order = { uid, email: req.auth.token.email || '', items, total, address, consents: { preInfo: true, contract: true, at: new Date().toISOString() },
    createdAt: FieldValue.serverTimestamp() };
  // Referans: kod gerçek olmalı, alıcı influencer'ın kendisi olmamalı, süre dolmamış olmalı.
  const code = str(ref?.code, 40).toLowerCase();
  if (code && Date.now() - (+ref.at || 0) < s.cookieHours * 3600e3) {
    const rc = await db.doc('refCodes/' + code).get();
    if (rc.exists && rc.data().uid !== uid) Object.assign(order, { refCode: code, refInfUid: rc.data().uid, refKombinId: str(ref.kombinId, 64) || null });
  }

  const cfg = await paymentConfig();
  const ref_ = db.collection('orders').doc();
  if (!cfg) {   // test modu: ödeme altyapısı bağlanana kadar
    Object.assign(order, { status: 'odeme', payment: 'test', history: [] });
    await ref_.set(order);
    await finalizeOrder(ref_);
    return { orderId: ref_.id, test: true };
  }

  Object.assign(order, { status: 'odeme', payment: 'iyzico', history: [{ status: 'odeme', at: new Date().toISOString() }] });
  await ref_.set(order);
  const site = await siteUrl();
  const { name, surname } = splitName(address.name);
  const addr = { contactName: address.name, city: address.city, country: 'Turkey', address: `${address.line} ${address.district}/${address.city}` };
  const basketItems = items.flatMap(i => i.products.map((p, j) => ({ id: `${i.kombinId}-${j}`, name: p.name.slice(0, 60), category1: p.category, category2: i.name.slice(0, 40), itemType: 'PHYSICAL', price: money(p.price) })));
  const r = await iyzico(cfg, '/payment/iyzipos/checkoutform/initialize/auth/ecom', {
    locale: 'tr', conversationId: ref_.id, price: money(total), paidPrice: money(total), currency: 'TRY', basketId: ref_.id, paymentGroup: 'PRODUCT',
    callbackUrl: `${site}/odeme/donus?o=${ref_.id}`, enabledInstallments: [1, 2, 3, 6, 9],
    buyer: { id: uid, name, surname, gsmNumber: address.phone, email: order.email || 'musteri@iyigiy.com',
      identityNumber: '11111111111',  // iyzico zorunlu alan; TCKN istenmiyorsa bu değer kabul edilir
      registrationAddress: addr.address, ip: (req.rawRequest.headers['x-forwarded-for'] || req.rawRequest.ip || '').split(',')[0].trim() || '85.34.78.112',
      city: address.city, country: 'Turkey' },
    shippingAddress: addr, billingAddress: addr, basketItems
  });
  if (r.status !== 'success' || !r.paymentPageUrl) {
    logger.error('iyzico başlatılamadı', { order: ref_.id, err: r.errorMessage, code: r.errorCode });
    await ref_.update({ status: 'iptal', payError: r.errorMessage || 'başlatılamadı' });
    throw new HttpsError('unavailable', 'Ödeme sayfası açılamadı: ' + (r.errorMessage || 'bilinmeyen hata'));
  }
  await ref_.update({ payToken: r.token });
  return { orderId: ref_.id, paymentPageUrl: r.paymentPageUrl };
});

/* ---------------- iyzico dönüşü (/odeme/donus) ----------------
   iyzico ödeme sayfası bitince tarayıcıyı buraya POST eder (token ile). Sonuç iyzico'dan imzalı istekle sorgulanır;
   tutar ve sipariş eşleşirse sipariş kesinleşir. Kullanıcı sepet sayfasına sonuçla döner. */
exports.paymentReturn = onRequest({ cors: false, invoker: 'public' }, async (req, res) => {
  const site = await siteUrl();
  const orderId = str(req.query.o, 64);
  const token = str(req.body?.token || req.query.token, 200);
  const back = q => res.redirect(303, `${site}/sepet?${q}`);
  try {
    if (!/^[A-Za-z0-9]+$/.test(orderId) || !token) return back('odeme=hata');
    const ref = db.doc('orders/' + orderId);
    const o = (await ref.get()).data();
    if (!o) return back('odeme=hata');
    if (o.status !== 'odeme') return back(o.status === 'iptal' ? 'odeme=hata' : 'siparis=' + orderId);
    if (o.payToken !== token) { logger.warn('token uyuşmuyor', { orderId }); return back('odeme=hata'); }
    const cfg = await paymentConfig();
    const r = await iyzico(cfg, '/payment/iyzipos/checkoutform/auth/ecom/detail', { locale: 'tr', conversationId: orderId, token });
    // price: sepet tutarı (bizim toplam); paidPrice taksit farkıyla bundan yüksek olabilir.
    const ok = r.status === 'success' && r.paymentStatus === 'SUCCESS' && r.basketId === orderId && Math.abs(+r.price - o.total) < 0.01;
    if (!ok) {
      logger.warn('ödeme başarısız', { orderId, status: r.status, ps: r.paymentStatus, err: r.errorMessage });
      await ref.update({ status: 'iptal', payError: r.errorMessage || r.paymentStatus || 'başarısız', history: FieldValue.arrayUnion({ status: 'iptal', at: new Date().toISOString() }) });
      return back('odeme=hata');
    }
    await finalizeOrder(ref, { paymentId: r.paymentId || '', paidPrice: +r.paidPrice || o.total, installment: +r.installment || 1, cardLast4: r.lastFourDigits || '' });
    return back('siparis=' + orderId);
  } catch (e) {
    logger.error('ödeme dönüşü', e);
    return back('odeme=hata');
  }
});

exports.commissionLines = commissionLines;
