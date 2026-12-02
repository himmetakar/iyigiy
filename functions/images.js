// Kombin görselleri: Cloud Storage'da WebP (mobil/masaüstü) + paylaşım önizlemesi (og.jpg, 1200x630).
//
// Yerleşim (storage.rules ile aynı):
//   k/{id}/480.webp   kart, mobil
//   k/{id}/960.webp   detay, masaüstü
//   k/{id}/og.jpg     WhatsApp / Instagram / Facebook / X önizlemesi
//   tryon/{uid}/{id}.webp   onay bekleyen giydirme sonucu (gizli: yalnızca sahibi ve admin)
// Kombin belgesinde görsel 'st:{id}' olarak tutulur. Dosya adları değişmez (yeni görsel = yeni id),
// bu yüzden bir yıllık, değişmez önbellek güvenlidir.
const { getStorage } = require('firebase-admin/storage');
const sharp = require('sharp');
const crypto = require('node:crypto');

const IMMUTABLE = 'public, max-age=31536000, immutable';
const SIZES = [480, 960];
const OG_W = 1200, OG_H = 630;

const bucket = () => getStorage().bucket();
const rid = () => crypto.randomBytes(6).toString('hex');
// Kurallar herkese okuma izni verdiği için jeton gerekmez; adres hiç değişmez.
const fileUrl = (path, b = bucket().name) => `https://firebasestorage.googleapis.com/v0/b/${b}/o/${encodeURIComponent(path)}?alt=media`;
const kombinImagePath = (id, size) => `k/${id}/${size === 'og' ? 'og.jpg' : size + '.webp'}`;

// data URL ya da ham Buffer -> Buffer
function toBuffer(src) {
  if (Buffer.isBuffer(src)) return src;
  const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(src || ''));
  if (!m) throw new Error('Geçersiz görsel verisi');
  return Buffer.from(m[2], 'base64');
}

// Paylaşım kartı: görsel ortada, arkada aynı görselin karartılmış, bulanık hali ve ince altın çerçeve.
async function ogImage(buf) {
  const base = sharp(buf, { failOn: 'none' }).rotate();
  const bg = await base.clone().resize(OG_W, OG_H, { fit: 'cover' }).blur(28).modulate({ brightness: 0.32, saturation: 0.8 }).toBuffer();
  const fg = await base.clone().resize({ width: OG_W - 80, height: OG_H - 50, fit: 'inside' }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = fg.info;
  const left = Math.round((OG_W - w) / 2), top = Math.round((OG_H - h) / 2);
  const frame = Buffer.from(`<svg width="${OG_W}" height="${OG_H}" xmlns="http://www.w3.org/2000/svg">
    <rect x="${left - 6.5}" y="${top - 6.5}" width="${w + 13}" height="${h + 13}" fill="none" stroke="#c9a45c" stroke-opacity=".75" stroke-width="1.5"/></svg>`);
  return sharp(bg).composite([{ input: fg.data, left, top }, { input: frame, left: 0, top: 0 }])
    .jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

// Görseli Storage'a yayınlar, kimliği döndürür ('st:' + id kombin belgesine yazılır).
async function publishKombinImage(src, { kombinId = '', kind = '' } = {}) {
  const buf = toBuffer(src);
  const meta = await sharp(buf, { failOn: 'none' }).metadata();
  if (!meta.width || !meta.height) throw new Error('Görsel okunamadı');
  const id = (kombinId ? kombinId + '-' : '') + rid();
  const files = [];
  for (const w of SIZES) {
    const out = await sharp(buf, { failOn: 'none' }).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toBuffer();
    files.push([kombinImagePath(id, w), out, 'image/webp']);
  }
  files.push([kombinImagePath(id, 'og'), await ogImage(buf), 'image/jpeg']);
  await Promise.all(files.map(([p, data, contentType]) => bucket().file(p).save(data, {
    resumable: false, contentType, metadata: { cacheControl: IMMUTABLE, metadata: { kombinId, kind } }
  })));
  return id;
}

async function deleteKombinImage(id) {
  if (!id || /[/.]/.test(id)) return;
  await bucket().deleteFiles({ prefix: `k/${id}/` }).catch(() => {});
}

// Onay bekleyen giydirme sonucu: gizli klasör. Tarayıcı getDownloadURL ile (kurallar denetler) okur.
async function saveTryonResult(uid, kombinId, src) {
  const buf = toBuffer(src);
  const out = await sharp(buf, { failOn: 'none' }).rotate().resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  const path = `tryon/${uid}/${kombinId}-${Date.now().toString(36)}.webp`;
  await bucket().file(path).save(out, { resumable: false, contentType: 'image/webp',
    metadata: { cacheControl: 'private, max-age=3600', metadata: { kombinId, firebaseStorageDownloadTokens: crypto.randomUUID() } } });
  return path;
}
async function readFile(path) { const [b] = await bucket().file(path).download(); return b; }
async function deleteFile(path) { if (path) await bucket().file(path).delete({ ignoreNotFound: true }).catch(() => {}); }

module.exports = { publishKombinImage, deleteKombinImage, saveTryonResult, readFile, deleteFile, fileUrl, kombinImagePath, toBuffer };
