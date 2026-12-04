// Sunucuda hazırlanan sayfalar: Google, Bing, Yandex ve paylaşım önizlemeleri (WhatsApp, Instagram, Facebook, X) için.
//   /kombin/<slug>                 kombin sayfası (Product + Offer, Breadcrumb JSON-LD, benzer kombinler)
//   /kombin?id=<id>                eski adres -> 301 /kombin/<slug>  (ref, k gibi parametreler korunur)
//   /kombinler                     katalog
//   /kombinler/<kadin|erkek>       cinsiyet sayfası
//   /kombinler/<kullanım>          ör. /kombinler/ofis
//   /kombinler/<cinsiyet>/<kullanım>  ör. /kombinler/kadin/ofis
//   /<slug>                        influencer / stilist kişisel mağazası
//   /sitemap.xml                   (robots.txt Hosting'te durağan dosya: Google /robots.txt isteğini fonksiyona iletmiyor)
// Sayfa iskeleti Hosting'deki /sayfa/*.html dosyalarından alınır; etkileşim için aynı JS aynen yüklenir.
// Hosting CDN'i yanıtı önbelleğe alır (s-maxage); Firestore'a dakikada en fazla birkaç kez gidilir.
// Kombin eklendikçe kategori sayfaları, iç linkler, sitemap ve arama motoru bildirimleri kendiliğinden güncellenir.
const { getFirestore } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');
const { fileUrl, kombinImagePath } = require('./images');

const ORIGIN = 'https://iyigiy-39c89.web.app';        // iskeletin alındığı yer (her zaman çalışan adres)
const DEFAULT_SITE = 'https://iyigiy-39c89.web.app';  // canonical; settings/main.siteUrl ile değiştirilir (ör. https://iyigiy.com)
const PUBLIC = ['yayinda', 'magaza'];
const WORLDS = { kesif: 'Keşif', tanidik: 'Tanıdık', imza: 'İmza' };
const ROLES = { influencer: 'Influencer', stilist: 'Modacı / stilist' };
const RESERVED = ['index', 'admin', 'hesap', 'sepet', 'kombin', 'kombinler', 'influencer', 'magaza', 'studyo', 'css', 'js', 'assets', 'api',
  'giris', 'iyigiy', 'yardim', 'iletisim', 'kvkk', 'gizlilik', 'sayfa', 'icons', 'sitemap', 'robots', 'manifest', 'sw', 'offline', 'favicon',
  'hakkimizda', 'sss', 'teslimat', 'iade', 'iade-ve-degisim', 'mesafeli-satis', 'kadin', 'erkek'];
const CACHE_OK = 'public, max-age=120, s-maxage=900, stale-while-revalidate=86400';
const CACHE_404 = 'public, max-age=60, s-maxage=3600';
const CACHE_PRIVATE = 'private, no-store';

const db = () => getFirestore();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = n => '₺' + (Math.round((+n || 0) * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const price2 = n => (Math.round((+n || 0) * 100) / 100).toFixed(2);
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const slugify = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
  .replace(/ö/g, 'o').replace(/ç/g, 'c').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
const validSlug = s => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length >= 3 && s.length <= 80;
const jsonLd = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const lower = s => String(s || '').toLocaleLowerCase('tr');
const cap = s => { s = String(s || ''); return s ? s[0].toLocaleUpperCase('tr') + s.slice(1) : s; };
// Başlık biçimi: her kelimenin ilk harfi büyük, bağlaçlar küçük ("Kadın Akşam ve Davet Kombinleri")
const titleCase = s => String(s || '').split(' ').map(w => ['ve', 'ile', 'için'].includes(w) ? w : cap(w)).join(' ');
function genitive(name) {
  const n = String(name || '').trim(); if (!n) return '';
  const low = n.toLocaleLowerCase('tr'), vs = low.match(/[aeıioöuü]/g) || ['e'], v = vs.at(-1);
  const h = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[v];
  return n + "'" + (/[aeıioöuü]$/.test(low) ? 'n' : '') + h + 'n';
}

/* ---------------- kategoriler: metinler arama niyetine göre yazıldı ---------------- */
const GENDERS = {
  kadin: { name: 'Kadın', aud: 'female',
    intro: 'Stilistlerin ve influencerların kadınlar için hazırladığı, baştan ayağa tamamlanmış kombinler. Her kombindeki üst, alt, dış giyim, çanta ve aksesuar birbirine göre seçildi; tek tek parça aramadan, uyumu hazır bir görünümü tek tıkla alırsınız. Boy ve kilonuzu girdiğinizde her parça için ayrı beden öneririz.' },
  erkek: { name: 'Erkek', aud: 'male',
    intro: 'Erkekler için stilistlerin hazırladığı, baştan ayağa tamamlanmış kombinler. Gömlek, triko, pantolon, ceket ve aksesuarlar renk ve kesim olarak birbirine göre seçildi; mağaza mağaza dolaşmadan uyumlu bir görünümü tek seferde alırsınız. Boy ve kilonuzu girdiğinizde her parça için ayrı beden öneririz.' }
};
const OCCS = [
  { name: 'Günlük', slug: 'gunluk', intro: 'Gün boyu rahat ama özenli görünmek için hazırlanmış kombinler: işe, kahveye ya da alışverişe aynı görünümle çıkabilirsiniz. Kot, triko, sade gömlek ve rahat ayakkabılar uyumlu bir bütün olarak seçildi.',
    tips: ['Nötr bir temel (lacivert, gri, bej, siyah) üzerine tek bir renkli parça ekleyin.', 'Ayakkabının rengini çanta ya da kemerde tekrar edin; kombin bütünleşir.', 'Sabah ve akşam serinliği için ince bir katman (hırka, gömlek ceket) ekleyin.'] },
  { name: 'Ofis', slug: 'ofis', intro: 'Toplantıdan akşam yemeğine değiştirmeden geçebileceğiniz, iş ortamına uygun kombinler. Kumaş pantolon, gömlek, blazer ve kaban gibi parçalar; kurumsal ofisten serbest ofise kadar farklı kıyafet kurallarına göre seçildi.',
    tips: ['Ofiste iki nötr renk ve bir vurgu rengiyle sınırlı kalın.', 'Blazer ya da ceket kombini tek başına toparlar; omuz oturuşu en önemli ölçüdür.', 'Dar ve bilekte biten paça, sade ayakkabıyla boyu uzun gösterir.'] },
  { name: 'Hafta sonu', slug: 'hafta-sonu', intro: 'Şehirde yürüyüş, brunch, sergi ya da kısa bir kaçamak için rahat ve canlı kombinler. Tüm gün giyilebilen kesimler ve yürümeye uygun ayakkabılar bir arada.',
    tips: ['Rahat kesimli bir üstü daha düzgün bir altla dengeleyin.', 'Tüm gün yürüyebileceğiniz bir taban seçin: sneaker ya da loafer.', 'Hafif bir dış katman (trençkot, ceket) havanın değişimine karşı hazırlıklı tutar.'] },
  { name: 'Akşam ve davet', slug: 'aksam-ve-davet', intro: 'Akşam yemeği, düğün, nişan ve özel davetler için şık kombinler. Dokulu kumaşlar, net kesimler ve davete uygun aksesuarlarla tamamlanmış görünümler.',
    tips: ['Davetin kıyafet kuralına uyun; kararsız kalırsanız bir derece daha şık olanı seçin.', 'Tek bir parlak ya da dokulu parça yeterli; geri kalanını sade tutun.', 'Ayakkabı ve çantayı aynı tonda seçmek görünümü bütünleştirir.'] },
  { name: 'Seyahat', slug: 'seyahat', intro: 'Yolculukta rahat, varınca şık; az parçayla çok kombin çıkaran seyahat görünümleri. Kırışmayan kumaşlar ve birbiriyle eşleşen temel parçalar seçildi.',
    tips: ['Kırışmayan kumaşları (triko, jarse, yün karışımı) tercih edin.', 'Birbirine uyan üç dört temel parçayla bavulu hafif tutun.', 'Uçak ve otobüste katmanlı giyinin; sıcaklık farkına hazırlıklı olursunuz.'] },
  { name: 'Spor', slug: 'spor', intro: 'Antrenmandan günlük hayata geçebilen spor şık kombinler. Nefes alan kumaşlar, rahat kalıplar ve spor ayakkabılarla tamamlanmış görünümler.',
    tips: ['Nefes alan kumaş ve doğru beden hareket özgürlüğü sağlar.', 'Spor parçaları sade bir dış katmanla gün içine taşıyın.', 'Ayakkabıyı üst parçadaki bir tonla eşleştirin.'] }
];
const OCC_BY_SLUG = Object.fromEntries(OCCS.map(o => [o.slug, o]));
const occOf = k => OCC_BY_SLUG[slugify(k.occ)] || null;
const catPath = (g, o) => '/kombinler' + (g ? '/' + g : '') + (o ? '/' + o : '');
const catName = (g, o) => {
  const parts = [g ? GENDERS[g].name : '', o ? lower(OCC_BY_SLUG[o].name) : ''].filter(Boolean).join(' ');
  return parts ? cap(parts) + ' kombinleri' : 'Hazır kombinler';
};

/* ---------------- ayarlar ve iskelet (örnek başına kısa süreli bellek önbelleği) ---------------- */
const mem = {};
async function cached(key, ttlMs, fn) {
  const c = mem[key]; if (c && Date.now() - c.at < ttlMs) return c.v;
  const v = await fn(); mem[key] = { v, at: Date.now() }; return v;
}
const settings = () => cached('settings', 60e3, async () => { const s = await db().doc('settings/main').get(); return s.exists ? s.data() : {}; });
async function siteUrl() { const u = String((await settings()).siteUrl || '').trim().replace(/\/+$/, ''); return /^https:\/\/[a-z0-9.-]+$/i.test(u) ? u : DEFAULT_SITE; }
const template = name => cached('tpl:' + name, 300e3, async () => {
  const r = await fetch(`${ORIGIN}/sayfa/${name}.html`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('iskelet alınamadı: ' + name + ' HTTP ' + r.status);
  return r.text();
});
// Ana katalog (yayındaki kombinler) ve ürünleri: kategori sayfaları, benzer kombinler ve alt bilgi aynı veriyi kullanır.
const catalog = () => cached('catalog', 120e3, async () => {
  const ks = await db().collection('kombins').where('status', '==', 'yayinda').get();
  const kombins = ks.docs.map(d => ({ id: d.id, ...d.data() })).filter(k => k.slug)
    .sort((a, b) => (b.publishedAt?.seconds || 0) - (a.publishedAt?.seconds || 0));
  const products = await productsByIds(kombins.flatMap(k => [...(k.productIds || []), ...(k.extraIds || [])]));
  const counts = {};
  for (const k of kombins) {
    const o = occOf(k)?.slug, g = GENDERS[k.gender] ? k.gender : null;
    for (const key of [g && catPath(g), o && catPath(null, o), g && o && catPath(g, o)].filter(Boolean)) counts[key] = (counts[key] || 0) + 1;
  }
  return { kombins, products, counts };
});

/* ---------------- görsel adresleri ---------------- */
function kombinImg(k, size, site) {
  const im = String(k.image || '');
  if (im.startsWith('st:')) return fileUrl(kombinImagePath(im.slice(3), size));
  if (im.startsWith('/')) return site + im;
  if (/^https:\/\//.test(im)) return im;
  return '';
}
const productImg = (p, site) => { const s = String(p?.images?.[0] || ''); return s.startsWith('/') ? site + s : /^https:\/\//.test(s) ? s : ''; };
const kombinTotal = (k, products) => (k.productIds || []).reduce((s, id) => s + (+(products[id]?.price) || 0), 0);
const kombinPath = k => '/kombin/' + (k.slug || '');
// Görsel arama için açıklayıcı alt metin: "Gri Kaban Günü: kadın ofis kombini"
const kombinAlt = k => [k.name, [GENDERS[k.gender]?.name, occOf(k) ? lower(occOf(k).name) : ''].filter(Boolean).join(' ')].filter(Boolean).join(': ') + ' kombini';

/* ---------------- veri ---------------- */
async function productsByIds(ids) {
  ids = [...new Set(ids.filter(Boolean))]; const out = {};
  for (let i = 0; i < ids.length; i += 100) {
    const snaps = await db().getAll(...ids.slice(i, i + 100).map(id => db().doc('products/' + id)));
    snaps.forEach(s => { if (s.exists) out[s.id] = { id: s.id, ...s.data() }; });
  }
  return out;
}
const publicKombin = k => k && PUBLIC.includes(k.status);

// Yayındaki kombine okunabilir, benzersiz ve kalıcı bir adres verir (ad değişse de adres değişmez).
async function ensureSlug(ref, k) {
  if (k.slug) return k.slug;
  const base = slugify(k.name) || 'kombin';
  let slug = base;
  for (let n = 2; n < 50; n++) {
    const q = await db().collection('kombins').where('slug', '==', slug).limit(1).get();
    if ((q.empty || q.docs[0].id === ref.id) && !RESERVED.includes(slug)) break;
    slug = `${base}-${n}`;
  }
  await ref.update({ slug });
  return slug;
}

/* ---------------- HTML yardımcıları ---------------- */
function head({ title, desc, canonical, image, imageAlt, type = 'website', noindex = false, extra = '' }) {
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">'}
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
<link rel="preconnect" href="https://firebasestorage.googleapis.com" crossorigin>
<meta property="og:site_name" content="iyigiy">
<meta property="og:locale" content="tr_TR">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">` : ''}
${image ? `<meta property="og:image" content="${esc(image)}">
<meta property="og:image:secure_url" content="${esc(image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt || title)}">` : ''}
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
${image ? `<meta name="twitter:image" content="${esc(image)}">` : ''}
${extra}`;
}
// İskeletteki <!--ad-->…<!--/ad--> bloklarını değiştirir: seo (başlık), ssr (ana gövde), ve sayfaya özel diğerleri.
function fill(tpl, blocks, bodyAttrs = '') {
  let out = tpl;
  for (const [name, html] of Object.entries(blocks)) if (html != null) out = out.replace(new RegExp(`<!--${name}-->[\\s\\S]*?<!--\\/${name}-->`), () => html);
  if (bodyAttrs) out = out.replace(/<body([^>]*)>/, (m, a) => `<body${a} ${bodyAttrs}>`);
  return out;
}
function send(res, status, html, cache = CACHE_OK) {
  res.set('Cache-Control', cache).set('Content-Type', 'text/html; charset=utf-8').status(status).send(html);
}
async function notFound(res, site, what = 'Sayfa') {
  const tpl = await template('magaza');
  send(res, 404, fill(tpl, { seo: head({ title: `${what} bulunamadı · iyigiy`, desc: 'Aradığınız sayfa bulunamadı ya da artık yayında değil.', noindex: true }) }, 'data-nf="1"'), CACHE_404);
}
async function orgLd(site) {
  const c = (await settings()).company || {};
  const sameAs = [c.instagram, c.tiktok, c.youtube].map(v => String(v || '').trim()).filter(v => /^https:\/\//.test(v));
  return { '@type': 'Organization', '@id': site + '/#org', name: 'iyigiy', ...(c.name ? { legalName: c.name } : {}), url: site + '/',
    logo: { '@type': 'ImageObject', url: site + '/icons/icon-512.png', width: 512, height: 512 },
    ...(c.email || c.phone ? { contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', areaServed: 'TR', availableLanguage: 'Turkish',
      ...(c.email ? { email: c.email } : {}), ...(c.phone ? { telephone: c.phone } : {}) } } : {}),
    ...(c.address ? { address: { '@type': 'PostalAddress', streetAddress: c.address, addressCountry: 'TR' } } : {}),
    ...(sameAs.length ? { sameAs } : {}) };
}
const crumbsLd = (site, list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: list.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site + path })) });
const crumbsHtml = list => `<nav class="crumbs" aria-label="Sayfa yolu"><ol>${list.map(([name, path], i) =>
  i === list.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${esc(path)}">${esc(name)}</a></li>`).join('')}</ol></nav>`;
function kombinCrumbs(k) {
  const list = [['iyigiy', '/'], ['Kombinler', '/kombinler']];
  const g = GENDERS[k.gender] ? k.gender : null, o = occOf(k)?.slug;
  if (g) list.push([catName(g), catPath(g)]);
  if (g && o) list.push([catName(g, o), catPath(g, o)]);
  return list;
}
// Kombin kartı (liste, kategori, benzer kombinler). İlk kartlar hemen, diğerleri kaydırınca yüklenir.
function kcard(k, products, site, i = 9) {
  const img = kombinImg(k, 480, site), big = kombinImg(k, 960, site);
  const n = (k.productIds || []).filter(id => products[id]).length;
  return `<a class="kcard" href="${esc(kombinPath(k))}"><div class="ph">${img ? `<img class="cv" src="${esc(img)}"${big ? ` srcset="${esc(img)} 480w, ${esc(big)} 960w" sizes="(max-width:600px) 92vw, (max-width:900px) 46vw, 380px"` : ''} alt="${esc(kombinAlt(k))}" width="480" height="853"${i < 2 ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>` : ''}<span class="w">${esc(WORLDS[k.world] || '')}</span></div>
      <div class="meta"><span class="lab">${esc(k.occ || '')}</span><b>${esc(k.name)}</b><div class="p">${tl(kombinTotal(k, products))} <span class="muted" style="font-size:12px">· ${n} parça</span></div></div></a>`;
}
// Alt bilgi: kategori ve kurumsal sayfalara iç linkler (yalnızca dolu kategoriler), şirket bilgisi.
async function footer(site) {
  const { counts } = await catalog(), c = (await settings()).company || {};
  const col = g => [[catName(g), catPath(g)], ...OCCS.filter(o => counts[catPath(g, o.slug)]).map(o => [cap(lower(o.name)) + ' kombinleri', catPath(g, o.slug)])];
  const list = items => `<ul>${items.map(([t, h]) => `<li><a href="${esc(h)}">${esc(t)}</a></li>`).join('')}</ul>`;
  const legal = [c.name, c.address, c.mersis ? 'MERSİS: ' + c.mersis : '', c.email, c.phone].filter(Boolean).map(esc).join(' · ');
  return `<div class="cols">
    <div><p class="fh">Kadın</p>${list(col('kadin'))}</div>
    <div><p class="fh">Erkek</p>${list(col('erkek'))}</div>
    <div><p class="fh">iyigiy</p>${list([['Tüm kombinler', '/kombinler'], ['Hakkımızda', '/hakkimizda'], ['Sıkça sorulan sorular', '/sss'], ['Satış ortaklığı', '/influencer'], ['İletişim', '/iletisim']])}</div>
    <div><p class="fh">Yardım</p>${list([['Teslimat ve kargo', '/teslimat'], ['İade ve değişim', '/iade-ve-degisim'], ['Gizlilik ve KVKK', '/gizlilik'], ['KVKK başvurusu', '/kvkk'], ['Hesabım', '/hesap']])}</div>
  </div><div class="legal"><span>© ${new Date().getFullYear()} iyigiy</span><span data-company>${legal}</span></div>`;
}

// Teslimat süresi admin > Ayarlar'da girildiyse (iş günü) Google ürün sonucuna eklenir.
function deliveryLd(d) {
  const ok = d && ['handlingMin', 'handlingMax', 'transitMin', 'transitMax'].every(k => Number.isFinite(d[k]) && d[k] >= 0) && d.handlingMax >= d.handlingMin && d.transitMax >= d.transitMin;
  if (!ok) return {};
  const q = (a, b) => ({ '@type': 'QuantitativeValue', minValue: a, maxValue: b, unitCode: 'DAY' });
  return { deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: q(d.handlingMin, d.handlingMax), transitTime: q(d.transitMin, d.transitMax) } };
}

/* ---------------- /kombin/<slug> ---------------- */
async function kombinPage(req, res, site, slug) {
  const snap = (await db().collection('kombins').where('slug', '==', slug).limit(1).get()).docs[0];
  if (!snap) {
    // Adres bir belge kimliğiyse doğru adrese yönlendir.
    if (/^[A-Za-z0-9]{15,30}$/.test(slug)) return kombinRedirect(req, res, site, slug);
    return notFound(res, site, 'Kombin');
  }
  const k = { id: snap.id, ...snap.data() };
  if (!publicKombin(k)) return notFound(res, site, 'Kombin');
  const [products, cat, s, org, foot] = await Promise.all([productsByIds([...(k.productIds || []), ...(k.extraIds || [])]), catalog(), settings(), orgLd(site), footer(site)]);
  const ps = (k.productIds || []).map(id => products[id]).filter(Boolean);
  const ex = (k.extraIds || []).map(id => products[id]).filter(Boolean);
  const total = kombinTotal(k, products);
  const canonical = site + kombinPath(k);
  const og = kombinImg(k, 'og', site) || productImg(ps[0], site);
  const big = kombinImg(k, 960, site) || productImg(ps[0], site);
  const small = kombinImg(k, 480, site);
  const world = WORLDS[k.world] || '';
  const g = GENDERS[k.gender] ? k.gender : null, occ = occOf(k);
  const kind = [g ? GENDERS[g].name : '', occ ? lower(occ.name) : ''].filter(Boolean).join(' ');
  const pieces = ps.map(p => lower(p.name)).filter(Boolean);
  const pieceText = pieces.length > 1 ? pieces.slice(0, -1).join(', ') + ' ve ' + pieces.at(-1) : pieces[0] || '';
  // Arama sonucundaki açıklama: fiyat ve ücretsiz kargo her zaman sığsın diye sona değil, kısa açıklamanın hemen arkasına.
  const tail = `${ps.length} parça, ${tl(total)}, ücretsiz kargo.`;
  const desc = k.desc
    ? clip(k.desc.replace(/\.?\s*$/, '.'), 158 - tail.length - 1) + ' ' + tail
    : clip(`${cap(pieceText)}${pieceText ? ' ile ' : ''}${kind ? lower(kind) + ' ' : ''}kombini: ${tail} Bedeninize göre öneri.`, 158);
  const title = `${k.name} · ${kind ? cap(lower(kind)) + ' kombini' : 'Hazır kombin'} | iyigiy`;
  const inStock = ps.length > 0 && ps.every(p => p.active !== false);
  const colors = [...new Set(ps.flatMap(p => p.colors || []).filter(Boolean))];
  const validUntil = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const crumbs = kombinCrumbs(k).concat([[k.name, kombinPath(k)]]);
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Product', '@id': canonical + '#urun',
    name: k.name, description: clip([k.desc, pieceText && `Kombindeki parçalar: ${pieceText}.`].filter(Boolean).join(' '), 500) || desc,
    sku: k.id, url: canonical, image: [big, og, small].filter(Boolean), brand: { '@type': 'Brand', name: 'iyigiy' },
    category: 'Apparel & Accessories > Clothing',
    ...(colors.length ? { color: colors.join(', ') } : {}),
    ...(g ? { audience: { '@type': 'PeopleAudience', suggestedGender: GENDERS[g].aud } } : {}),
    keywords: [kind && kind + ' kombini', k.occ, world, ...(k.styles || [])].filter(Boolean).join(', '),
    ...(k.rating?.count ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: k.rating.avg, reviewCount: k.rating.count, bestRating: 5, worstRating: 1 } } : {}),
    ...(k.ownerName ? { additionalProperty: [{ '@type': 'PropertyValue', name: 'Hazırlayan', value: k.ownerName }] } : {}),
    offers: {
      '@type': 'Offer', url: canonical, priceCurrency: 'TRY', price: price2(total), priceValidUntil: validUntil,
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition', seller: { '@id': site + '/#org' },
      shippingDetails: { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'TRY' },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'TR' }, ...deliveryLd(s.delivery) },
      hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'TR',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: +(s.returnWindowDays || 14),
        returnMethod: 'https://schema.org/ReturnByMail' }
    }
  }, { '@context': 'https://schema.org', ...org }, crumbsLd(site, crumbs)];
  // Benzer kombinler: aynı cinsiyet ve kullanım önce, sonra aynı cinsiyet; güçlü iç link ağı.
  const others = cat.kombins.filter(x => x.id !== k.id && (!g || x.gender === g));
  const related = [...others.filter(x => occ && occOf(x)?.slug === occ.slug), ...others.filter(x => !occ || occOf(x)?.slug !== occ.slug)].slice(0, 6);
  const moreLink = g && occ && cat.counts[catPath(g, occ.slug)] ? catPath(g, occ.slug) : g && cat.counts[catPath(g)] ? catPath(g) : '/kombinler';
  const rel = related.length ? `<div class="between"><h2 style="font-size:clamp(24px,2.6vw,34px)">Benzer kombinler</h2><a class="link" href="${esc(moreLink)}" style="font-size:13px">Tümünü gör →</a></div>
    <div class="grid g3" style="margin-top:20px">${related.map((x, i) => kcard(x, cat.products, site, 9 + i)).join('')}</div>` : '';
  const pcard = (p, plus) => `<div class="pc">${productImg(p, site) ? `<img src="${esc(productImg(p, site))}" alt="${esc(p.name)}" width="84" height="110" loading="lazy" decoding="async">` : '<img alt="">'}<div><b>${esc(p.name)}</b><div class="muted" style="font-size:13px;margin-top:4px">${plus ? '+' : ''}${tl(p.price)}</div></div></div>`;
  const body = `<div class="kd"><div class="hero" id="hero">${big ? `<img src="${esc(big)}"${small ? ` srcset="${esc(small)} 480w, ${esc(big)} 960w" sizes="(max-width:860px) 92vw, 45vw"` : ''} alt="${esc(kombinAlt(k))}" width="540" height="960" fetchpriority="high">` : ''}</div><div>
    ${crumbsHtml(crumbs)}
    <div class="lab" style="margin-top:22px">${esc(world)}${k.occ ? ' · ' + esc(k.occ) : ''}</div><h1 style="margin:10px 0 14px">${esc(k.name)}</h1>
    ${k.rating?.count ? `<p class="stars" style="margin:-4px 0 12px"><span aria-hidden="true">${'★'.repeat(Math.round(k.rating.avg))}${'☆'.repeat(5 - Math.round(k.rating.avg))}</span> <b>${String(k.rating.avg).replace('.', ',')}</b> · ${k.rating.count} yorum</p>` : ''}
    <p class="muted" style="line-height:1.7;max-width:560px">${esc(k.desc || '')}</p>
    ${k.ownerSlug && k.ownerName ? `<p style="font-size:13px;margin-top:10px"><a class="link" href="/${esc(k.ownerSlug)}">${esc(genitive(k.ownerName))} gardırobu</a></p>` : ''}
    <div class="pcs">${ps.map(p => pcard(p)).join('')}</div>
    ${ex.length ? `<div class="pair card gold" style="margin-top:22px"><div class="lab">Birlikte iyi gider</div><div class="pcs" style="margin-top:12px">${ex.map(p => pcard(p, 1)).join('')}</div></div>` : ''}
    <div class="between buybar" style="margin-top:26px"><div><b class="serif" style="font-size:34px;color:var(--gold2)" id="tot">${tl(total)}</b></div><span class="btn" aria-disabled="true">Kombini sepete ekle</span></div>
    <p class="muted" style="font-size:12.5px;margin-top:14px">Ücretsiz kargo. Her ay 1 iade ya da beden değişimi ücretsiz.</p></div></div>`;
  const tpl = await template('kombin');
  send(res, 200, fill(tpl, {
    seo: head({ title, desc, canonical, image: og, imageAlt: kombinAlt(k), type: 'product',
      extra: `<meta property="product:price:amount" content="${price2(total)}">\n<meta property="product:price:currency" content="TRY">\n<meta property="product:availability" content="${inStock ? 'in stock' : 'out of stock'}">\n<meta property="product:condition" content="new">\n${big ? `<link rel="preload" as="image" href="${esc(big)}"${small ? ` imagesrcset="${esc(small)} 480w, ${esc(big)} 960w" imagesizes="(max-width:860px) 92vw, 45vw"` : ''} fetchpriority="high">` : ''}\n${ld.map(jsonLd).join('\n')}` }),
    ssr: body, rel, foot
  }, `data-kid="${esc(k.id)}"`));
}

/* ---------------- /kombin?id=  (eski adres) ---------------- */
async function kombinRedirect(req, res, site, id) {
  const ref = db().doc('kombins/' + id);
  const s = id && /^[A-Za-z0-9_-]{1,64}$/.test(id) ? await ref.get() : null;
  const k = s?.exists ? s.data() : null;
  if (publicKombin(k)) {
    const slug = await ensureSlug(ref, k);
    const q = new URLSearchParams(req.query); q.delete('id');
    res.set('Cache-Control', CACHE_OK);
    return res.redirect(301, '/kombin/' + slug + (q.toString() ? '?' + q : ''));
  }
  // Taslak ya da gizli kombin: sahibi/admin tarayıcıda görebilsin diye iskelet aynen verilir (dizine eklenmez).
  const tpl = await template('kombin');
  send(res, k ? 200 : 404, fill(tpl, { seo: head({ title: 'Kombin · iyigiy', desc: 'iyigiy kombin önizlemesi', noindex: true }) }), CACHE_PRIVATE);
}

/* ---------------- /kombinler ve kategori sayfaları ---------------- */
async function listPage(req, res, site, g = null, o = null) {
  const [cat, org, foot] = await Promise.all([catalog(), orgLd(site), footer(site)]);
  const occ = o ? OCC_BY_SLUG[o] : null;
  const kombins = cat.kombins.filter(k => (!g || k.gender === g) && (!o || occOf(k)?.slug === o));
  const path = catPath(g, o), canonical = site + path;
  const name = catName(g, o);
  const first = kombins.find(k => kombinImg(k, 'og', site));
  const n = kombins.length;
  const minPrice = n ? Math.min(...kombins.map(k => kombinTotal(k, cat.products))) : 0;
  const title = path === '/kombinler' ? 'Hazır Kombinler: Kadın ve Erkek Kombin Önerileri | iyigiy' : `${titleCase(name)}: Hazır Kombin Önerileri | iyigiy`;
  const what = path === '/kombinler' ? 'kadın ve erkek için günlük, ofis, hafta sonu ve davet' : lower(name.replace(/ kombinleri$/, ''));
  const desc = clip(`${n ? n + ' ' : ''}hazır ${what} kombini: stilistlerin baştan ayağa tamamladığı görünümler${minPrice ? ', ' + tl(minPrice) + "'den başlayan fiyatlarla" : ''}. Ölçünüze göre beden önerisi, ücretsiz kargo.`, 158);
  // Sayfa yolu ve kategori bağlantıları (yalnızca dolu kategoriler)
  const crumbs = [['iyigiy', '/'], ['Kombinler', '/kombinler']];
  if (g) crumbs.push([catName(g), catPath(g)]);
  if (o) crumbs.push([g ? catName(g, o) : catName(null, o), path]);
  if (crumbs.at(-1)[1] !== path) crumbs.push([name, path]);
  const links = [];
  if (!g && !o) { for (const x of Object.keys(GENDERS)) links.push([catName(x), catPath(x)]); for (const x of OCCS) links.push([catName(null, x.slug), catPath(null, x.slug)]); }
  else if (g && !o) for (const x of OCCS) links.push([cap(lower(x.name)), catPath(g, x.slug)]);
  else if (!g && o) for (const x of Object.keys(GENDERS)) links.push([catName(x, o), catPath(x, o)]);
  else { for (const x of OCCS.filter(x => x.slug !== o)) links.push([cap(lower(x.name)), catPath(g, x.slug)]); const og = g === 'kadin' ? 'erkek' : 'kadin'; links.push([catName(og, o), catPath(og, o)]); }
  const catLinks = links.filter(([, h]) => cat.counts[h]);
  const headHtml = `${crumbsHtml(crumbs.slice(1))}<h1 style="margin-top:8px">${esc(path === '/kombinler' ? 'Hazır kombinler' : name)}</h1>`;
  const nav = catLinks.length ? `<nav class="catnav chips" aria-label="Kategoriler">${catLinks.map(([t, h]) => `<a class="chip" href="${esc(h)}">${esc(t)} <span>${cat.counts[h]}</span></a>`).join('')}</nav>` : '';
  const introText = [g && GENDERS[g].intro, occ && occ.intro, !g && !o && 'iyigiy\'de her kombin bir stilist ya da influencer tarafından baştan ayağa hazırlanır: üst, alt, dış giyim, ayakkabı ve aksesuar birbirine göre seçilir. Kombini tek seferde, ölçünüze göre önerilen bedenlerle alırsınız. Markalar ödeme adımında açıklanır; kargo ücretsizdir ve her ay bir iade ya da beden değişimi ücretsizdir.'].filter(Boolean);
  const intro = `<section class="intro"><h2>${esc(path === '/kombinler' ? 'Hazır kombin nedir?' : name + ' nasıl seçilir?')}</h2>${introText.map(t => `<p>${esc(t)}</p>`).join('')}
    ${occ ? `<h3>Kombin ipuçları</h3><ul>${occ.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</section>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name, url: canonical, description: desc, inLanguage: 'tr-TR',
    isPartOf: { '@type': 'WebSite', '@id': site + '/#site', url: site + '/', name: 'iyigiy' },
    mainEntity: { '@type': 'ItemList', numberOfItems: n,
      itemListElement: kombins.slice(0, 100).map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: site + kombinPath(k), name: k.name })) } },
  { '@context': 'https://schema.org', ...org }, crumbsLd(site, crumbs)];
  const tpl = await template('kombinler');
  send(res, 200, fill(tpl, {
    seo: head({ title, desc, canonical, noindex: n === 0, image: first ? kombinImg(first, 'og', site) : site + '/assets/img/og-iyigiy.jpg',
      extra: ld.map(jsonLd).join('\n') }),
    lhead: headHtml, cats: nav,
    ssr: kombins.map((k, i) => kcard(k, cat.products, site, i)).join('') || '<div class="empty" style="grid-column:1/-1">Bu kategoriye yakında yeni kombinler eklenecek. <a class="link" href="/kombinler">Tüm kombinler</a></div>',
    intro, foot
  }, `data-g="${esc(g || '')}" data-occ="${esc(occ?.name || '')}"`));
}

/* ---------------- /<slug>  kişisel mağaza ---------------- */
async function storePage(req, res, site, slug) {
  const ss = await db().doc('stores/' + slug).get();
  const st = ss.exists ? ss.data() : null;
  if (!st?.active) return notFound(res, site, 'Gardırop');
  const ks = await db().collection('kombins').where('ownerUid', '==', st.uid).where('status', 'in', PUBLIC).get();
  const kombins = ks.docs.map(d => ({ id: d.id, ...d.data() })).filter(k => k.slug)
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const canonical = site + '/' + slug;
  const role = ROLES[st.role] || 'Influencer';
  const first = kombins.find(k => kombinImg(k, 'og', site));
  const title = `${genitive(st.name)} gardırobu: ${kombins.length ? kombins.length + ' hazır kombin' : 'hazır kombinler'} | iyigiy`;
  const desc = clip(st.bio ? `${st.name} (${lower(role)}): ${st.bio}` : `${role} ${st.name}'in hazırladığı ${kombins.length || ''} hazır kombin. ${genitive(st.name)} gardırobundaki kombinleri tek tıkla alın.`, 158);
  const links = kombins.map(k => `<li><a href="${esc(kombinPath(k))}">${esc(k.name)}</a></li>`).join('');
  const sameAs = Object.values(st.socials || {}).map(v => String(v || '').trim()).filter(v => /^https:\/\//.test(v));
  const org = await orgLd(site);
  const ld = [{ '@context': 'https://schema.org', '@type': 'ProfilePage', url: canonical, name: title, inLanguage: 'tr-TR',
    mainEntity: { '@type': 'Person', name: st.name, jobTitle: role, description: clip(st.bio || '', 300) || undefined, url: canonical, ...(sameAs.length ? { sameAs } : {}) },
    hasPart: kombins.length ? { '@type': 'ItemList', itemListElement: kombins.slice(0, 100).map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: site + kombinPath(k), name: k.name })) } : undefined },
  { '@context': 'https://schema.org', ...org }];
  // Hakkında paneli sunucuda da dolu gelir (bot ve JS'siz okuyucu için); JS aynı içeriği yeniden çizer.
  const about = `<div class="lab">${esc(role)}</div><h2>${esc(st.name)}</h2>${st.bio ? `<p>${esc(st.bio)}</p>` : ''}
    ${links ? `<div class="kl"><div class="lab">Gardıroptaki kombinler</div><ul>${links}</ul></div>` : ''}`;
  const tpl = await template('magaza');
  send(res, 200, fill(tpl, {
    seo: head({ title, desc, canonical, image: first ? kombinImg(first, 'og', site) : site + '/assets/img/og-iyigiy.jpg', type: 'profile', extra: ld.map(jsonLd).join('\n') }),
    ssr: about, h1: `<h1 id="ttl">${esc(genitive(st.name))} gardırobunda <em>neler var?</em></h1>`
  }, `data-store="${esc(slug)}"`));
}

/* ---------------- sitemap.xml ---------------- */
const STATIC_PAGES = [['/hakkimizda', 0.4], ['/sss', 0.5], ['/iletisim', 0.3], ['/teslimat', 0.3], ['/iade-ve-degisim', 0.3], ['/gizlilik', 0.2], ['/kvkk', 0.2], ['/influencer', 0.4]];
async function sitemap(req, res, site) {
  const [ks, ss, cat] = await Promise.all([
    db().collection('kombins').where('status', 'in', PUBLIC).get(),
    db().collection('stores').where('active', '==', true).get(), catalog()]);
  const iso = t => (t?.toDate ? t.toDate() : null)?.toISOString().slice(0, 10);
  const lastOf = d => iso(d.updatedAt) || iso(d.publishedAt) || iso(d.createdAt);
  const newest = cat.kombins.map(lastOf).filter(Boolean).sort().at(-1);
  const u = (path, pri, freq, last, extra = '') => `<url><loc>${site}${esc(path)}</loc>${last ? `<lastmod>${last}</lastmod>` : ''}<changefreq>${freq}</changefreq><priority>${pri}</priority>${extra}</url>`;
  const urls = [u('/', '1.0', 'daily', newest), u('/kombinler', '0.9', 'daily', newest)];
  for (const [path, n] of Object.entries(cat.counts)) if (n > 0) urls.push(u(path, path.split('/').length > 3 ? '0.8' : '0.85', 'daily', newest));
  for (const d of ss.docs) {
    const s = d.data(); if (!validSlug(d.id) || RESERVED.includes(d.id)) continue;
    urls.push(u('/' + d.id, '0.7', 'weekly', lastOf(s)));
  }
  for (const d of ks.docs) {
    const k = d.data(); if (!k.slug) continue;
    const img = kombinImg(k, 960, site);
    urls.push(u('/kombin/' + k.slug, '0.8', 'weekly', lastOf(k), img ? `<image:image><image:loc>${esc(img)}</image:loc></image:image>` : ''));
  }
  for (const [path, pri] of STATIC_PAGES) urls.push(u(path, pri.toFixed(1), 'monthly'));
  res.set('Cache-Control', 'public, max-age=600, s-maxage=3600').set('Content-Type', 'application/xml; charset=utf-8')
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`);
}

/* ---------------- yönlendirici ---------------- */
async function handle(req, res) {
  const site = await siteUrl();
  // Alan adı bağlandıktan sonra (settings/main.siteUrl) web.app / firebaseapp.com adresleri kalıcı olarak yeni adrese yönlenir.
  const host = String(req.get('x-forwarded-host') || req.hostname || '').toLowerCase();
  if (site !== DEFAULT_SITE && /\.(web\.app|firebaseapp\.com)$/.test(host)) {
    res.set('Cache-Control', 'private, no-store'); // CDN önbelleği alan adları arasında paylaşılırsa döngü olmasın
    return res.redirect(301, site + req.originalUrl);
  }
  const raw = decodeURIComponent(req.path || '/');
  // Sondaki eğik çizgi ve büyük harf tek adrese toplanır (yinelenen içerik olmasın)
  const path = raw.replace(/\/+$/, '') || '/';
  if (path !== raw || (/^\/kombin/.test(path) && path !== path.toLowerCase())) {
    const q = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.set('Cache-Control', CACHE_OK); return res.redirect(301, (/^\/kombin/.test(path) ? path.toLowerCase() : path) + q);
  }
  if (path === '/sitemap.xml') return sitemap(req, res, site);
  if (path === '/kombin') return kombinRedirect(req, res, site, String(req.query.id || ''));
  let m = /^\/kombin\/([^/]+)$/.exec(path);
  if (m) return validSlug(m[1]) || /^[A-Za-z0-9]{15,30}$/.test(m[1]) ? kombinPage(req, res, site, m[1]) : notFound(res, site, 'Kombin');
  if (path === '/kombinler') return listPage(req, res, site);
  m = /^\/kombinler\/([a-z-]+)(?:\/([a-z-]+))?$/.exec(path);
  if (m) {
    const [, a, b] = m;
    if (GENDERS[a] && !b) return listPage(req, res, site, a, null);
    if (GENDERS[a] && OCC_BY_SLUG[b]) return listPage(req, res, site, a, b);
    if (OCC_BY_SLUG[a] && !b) return listPage(req, res, site, null, a);
    return notFound(res, site);
  }
  m = /^\/([^/.]+)$/.exec(path);
  if (m) {
    const slug = m[1].toLowerCase();
    if (validSlug(slug) && !RESERVED.includes(slug)) {
      if (slug !== m[1]) { res.set('Cache-Control', CACHE_OK); return res.redirect(301, '/' + slug); }
      return storePage(req, res, site, slug);
    }
  }
  return notFound(res, site);
}
async function ssr(req, res) {
  try { await handle(req, res); }
  catch (e) {
    logger.error('ssr', { path: req.path, err: e.message });
    res.set('Cache-Control', 'no-store').status(500).send('Geçici bir sorun oluştu. Lütfen sayfayı yenileyin.');
  }
}

// Kombinin kategori adresleri (arama motoru bildirimi için)
const kombinCategoryPaths = k => { const g = GENDERS[k.gender] ? k.gender : null, o = occOf(k)?.slug;
  return ['/kombinler', g && catPath(g), o && catPath(null, o), g && o && catPath(g, o)].filter(Boolean); };

module.exports = { ssr, ensureSlug, slugify, siteUrl, kombinCategoryPaths };
