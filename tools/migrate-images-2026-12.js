// ARŞİV: 2 Aralık 2026'da Cloud Function (imagesMigrate) olarak bir kez çalıştırıldı ve fonksiyon silindi.
// TEK SEFERLİK: Firestore'daki base64 kombin görsellerini Cloud Storage'a taşır.
// Çalıştırıldıktan sonra index.js'ten çıkarılır ve fonksiyon silinir.
// Tekrar çalıştırmak güvenlidir: yalnızca taşınmamış olanlara dokunur.
//  - kombins.image 'img:X'  -> kombinImages/X verisi -> Storage -> 'st:<id>'
//  - kombins.image '/assets/...' (örnek veriler) -> Storage -> 'st:<id>'
//  - tryons.resultImage (onay/kontrol bekleyen, eski belge) -> gizli tryon/ klasörü
//  - yayındaki kombinlere adres (slug)
// kombinImages belgeleri silinmez; 'migrated' alanı eklenir (kurallarla okuma yalnızca admine kapatılır).
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { publishKombinImage, saveTryonResult, toBuffer } = require('../functions/images');
const { ensureSlug } = require('../functions/ssr');

const SITE = 'https://iyigiy-39c89.web.app';

async function migrateImages() {
  const db = getFirestore();
  const report = { kombins: 0, assets: 0, tryons: 0, slugs: 0, missing: [], errors: [] };
  const ks = await db.collection('kombins').get();
  for (const d of ks.docs) {
    const k = d.data(), im = String(k.image || '');
    try {
      let buf = null, from = null;
      if (im.startsWith('img:')) {
        const s = await db.doc('kombinImages/' + im.slice(4)).get();
        if (!s.exists) { report.missing.push(d.id); continue; }
        buf = toBuffer(s.data().data); from = s.ref;
      } else if (im.startsWith('/assets/')) {
        const r = await fetch(SITE + im); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + im);
        buf = Buffer.from(await r.arrayBuffer());
      }
      if (buf) {
        const id = await publishKombinImage(buf, { kombinId: d.id, kind: 'tasima' });
        await d.ref.update({ image: 'st:' + id, imageMigratedFrom: im });
        if (from) await from.update({ migrated: 'st:' + id, migratedAt: FieldValue.serverTimestamp() });
        report[from ? 'kombins' : 'assets']++;
      }
      if (['yayinda', 'magaza'].includes(k.status) && !k.slug) { await ensureSlug(d.ref, k); report.slugs++; }
    } catch (e) { report.errors.push(d.id + ': ' + e.message); }
  }
  const ts = await db.collection('tryons').get();
  for (const d of ts.docs) {
    const t = d.data(), r = String(t.resultImage || '');
    if (!r || r.startsWith('tryon/') || r.startsWith('st:')) continue;
    try {
      const s = await db.doc('kombinImages/' + r).get();
      if (!s.exists) continue;
      if (['onay', 'kontrol', 'red', 'hata'].includes(t.status)) {
        const path = await saveTryonResult(t.uid, t.kombinId || d.id, toBuffer(s.data().data));
        await d.ref.update({ resultImage: path });
        await s.ref.update({ migrated: path, migratedAt: FieldValue.serverTimestamp() });
        report.tryons++;
      }
    } catch (e) { report.errors.push('tryon ' + d.id + ': ' + e.message); }
  }
  return report;
}

module.exports = { migrateImages };
