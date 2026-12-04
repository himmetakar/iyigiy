// Hesap silme (KVKK m.7 ve App Store 5.1.1(v)): kullanıcı hesabını Hesabım sayfasından kendisi siler.
// Silinen: profil, ölçü/tercih, adres, boydan fotoğraf, giydirme talepleri ve görselleri, giriş kaydı.
// Saklanan: siparişler ve iade kayıtları (vergi/ticaret mevzuatı), ad-telefon-adres-e-postadan arındırılarak.
const { getFirestore } = require('firebase-admin/firestore');
// firebase-admin/auth yalnızca çağrıda yüklenir: Firebase CLI'nin kod analizi (eski Node) bu paketi yükleyemiyor.
const { getStorage } = require('firebase-admin/storage');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const db = getFirestore();

const OPEN_ORDER = ['alindi', 'hazirlaniyor', 'kargoda'];
const OPEN_RETURN = ['talep', 'onay'];

exports.deleteAccount = onCall({ cors: true, timeoutSeconds: 120 }, async req => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Giriş gerekli');
  if (req.data?.confirm !== 'SİL') throw new HttpsError('invalid-argument', 'Onay metni eksik');

  const inf = (await db.doc('influencers/' + uid).get()).data();
  if (inf && inf.status === 'aktif')
    throw new HttpsError('failed-precondition', 'Satış ortağı hesapları, bekleyen komisyon ödemeleri nedeniyle bizimle iletişime geçilerek kapatılır.');
  const [orders, returns, tryons] = await Promise.all([
    db.collection('orders').where('uid', '==', uid).get(),
    db.collection('returns').where('uid', '==', uid).get(),
    db.collection('tryons').where('uid', '==', uid).get()
  ]);
  if (orders.docs.some(d => OPEN_ORDER.includes(d.data().status)))
    throw new HttpsError('failed-precondition', 'Teslim edilmemiş siparişiniz var. Sipariş tamamlandıktan sonra hesabınızı silebilirsiniz.');
  if (returns.docs.some(d => OPEN_RETURN.includes(d.data().status)))
    throw new HttpsError('failed-precondition', 'Açık bir iade ya da değişim talebiniz var. Talep sonuçlandıktan sonra hesabınızı silebilirsiniz.');

  const batch = db.batch();
  // Siparişler ve iadeler: kişisel bilgiler çıkarılır, kayıt kalır.
  orders.docs.forEach(d => batch.update(d.ref, { email: '', address: { city: d.data().address?.city || '' }, anonymized: true }));
  returns.docs.forEach(d => batch.update(d.ref, { email: '', reason: '', anonymized: true }));
  tryons.docs.forEach(d => batch.delete(d.ref));
  ['users/', 'bodyPhotos/'].forEach(p => batch.delete(db.doc(p + uid)));
  if (inf) batch.delete(db.doc('influencers/' + uid));   // yalnızca onaylanmamış başvuru
  await batch.commit();
  // Müşteri giydirme sonuçları ve kişiye ait görseller
  const ct = await db.collection('customerTryons').where('uid', '==', uid).get();
  if (!ct.empty) { const b2 = db.batch(); ct.docs.forEach(d => b2.delete(d.ref)); await b2.commit(); }
  await getStorage().bucket().deleteFiles({ prefix: `tryon/${uid}/` }).catch(() => {});
  await getStorage().bucket().deleteFiles({ prefix: `body/${uid}/` }).catch(() => {});
  await require('firebase-admin/auth').getAuth().deleteUser(uid);
  logger.info('hesap silindi', { uid, orders: orders.size });
  return { ok: true };
});
