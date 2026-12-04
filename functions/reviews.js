// Kombin yorumları: yalnızca kombini teslim almış müşteri yazar (kişi başına kombin başına bir yorum, düzenlenebilir).
// Kombinin ortalama puanı (kombins/{id}.rating) her yorum değişiminde yeniden hesaplanır; sunucuda hazırlanan
// kombin sayfası bunu görünür puan ve Google için aggregateRating olarak gösterir. Admin uygunsuz yorumu siler.
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const db = getFirestore();

// Görünen ad: "Ayşe K." (soyadın baş harfi)
const shortName = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return p.length ? p[0] + (p.length > 1 ? ' ' + p[p.length - 1][0].toLocaleUpperCase('tr') + '.' : '') : 'iyigiy müşterisi'; };

exports.submitReview = onCall({ cors: true }, async req => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Giriş yapın');
  const kombinId = String(req.data?.kombinId || ''), rating = Math.round(+req.data?.rating), text = String(req.data?.text || '').trim().slice(0, 600);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(kombinId) || !(rating >= 1 && rating <= 5)) throw new HttpsError('invalid-argument', 'Puan 1 ile 5 arasında olmalı');
  if (text && text.length < 10) throw new HttpsError('invalid-argument', 'Yorum en az 10 karakter olmalı');
  const orders = await db.collection('orders').where('uid', '==', uid).where('status', '==', 'teslim').get();
  const o = orders.docs.map(d => d.data()).find(x => (x.items || []).some(i => i.kombinId === kombinId));
  if (!o) throw new HttpsError('permission-denied', 'Yalnızca bu kombini teslim almış müşteriler yorum yazabilir');
  const ref = db.doc(`reviews/${kombinId}_${uid}`), prev = await ref.get();
  await ref.set({ kombinId, uid, name: shortName(o.address?.name), rating, text, status: 'yayinda',
    createdAt: prev.exists ? prev.data().createdAt : FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

exports.reviewWritten = onDocumentWritten('reviews/{id}', async event => {
  const r = event.data?.after?.data() || event.data?.before?.data();
  if (!r?.kombinId) return;
  const all = (await db.collection('reviews').where('kombinId', '==', r.kombinId).get()).docs.map(d => d.data()).filter(x => x.status === 'yayinda');
  const count = all.length, avg = count ? Math.round(all.reduce((s, x) => s + x.rating, 0) / count * 10) / 10 : 0;
  await db.doc('kombins/' + r.kombinId).update({ rating: count ? { avg, count } : FieldValue.delete() }).catch(() => {});
});
