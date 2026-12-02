// Sunucuda hazırlanan sayfalar: Google ve paylaşım önizlemeleri (WhatsApp, Instagram, Facebook, X) için.
//   /kombin/<slug>      kombin sayfası (Product + Offer JSON-LD)
//   /kombin?id=<id>     eski adres -> 301 /kombin/<slug>  (ref, k gibi parametreler korunur)
//   /kombinler          katalog listesi (ItemList)
//   /<slug>             influencer / stilist kişisel mağazası
//   /sitemap.xml
// Sayfa iskeleti Hosting'deki /sayfa/*.html dosyalarından alınır; etkileşim için aynı JS aynen yüklenir.
// Hosting CDN'i yanıtı önbelleğe alır (s-maxage); Firestore'a dakikada en fazla birkaç kez gidilir.
const { getFirestore, FieldPath } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');
const { fileUrl, kombinImagePath } = require('./images');

const ORIGIN = 'https://iyigiy-39c89.web.app';        // iskeletin alındığı yer (her zaman çalışan adres)
const DEFAULT_SITE = 'https://iyigiy-39c89.web.app';  // canonical; settings/main.siteUrl ile değiştirilir (ör. https://iyigiy.com)
const PUBLIC = ['yayinda', 'magaza'];
const WORLDS = { kesif: 'Keşif', tanidik: 'Tanıdık', imza: 'İmza' };
const ROLES = { influencer: 'Influencer', stilist: 'Modacı / stilist' };
const RESERVED = ['index', 'admin', 'hesap', 'sepet', 'kombin', 'kombinler', 'influencer', 'magaza', 'studyo', 'css', 'js', 'assets', 'api',
  'giris', 'iyigiy', 'yardim', 'iletisim', 'kvkk', 'gizlilik', 'sayfa', 'icons', 'sitemap', 'robots', 'manifest', 'sw', 'offline', 'favicon'];
const CACHE_OK = 'public, max-age=120, s-maxage=900, stale-while-revalidate=86400';
const CACHE_404 = 'public, max-age=60, s-maxage=3600';
const CACHE_PRIVATE = 'private, no-store';

const db = () => getFirestore();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = n => '₺' + (Math.round((+n || 0) * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const slugify = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
  .replace(/ö/g, 'o').replace(/ç/g, 'c').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
const validSlug = s => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length >= 3 && s.length <= 80;
const jsonLd = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
function genitive(name) {
  const n = String(name || '').trim(); if (!n) return '';
  const low = n.toLocaleLowerCase('tr'), vs = low.match(/[aeıioöuü]/g) || ['e'], v = vs.at(-1);
  const h = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[v];
  return n + "'" + (/[aeıioöuü]$/.test(low) ? 'n' : '') + h + 'n';
}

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
    if (q.empty || q.docs[0].id === ref.id) break;
    slug = `${base}-${n}`;
  }
  await ref.update({ slug });
  return slug;
}

/* ---------------- HTML yardımcıları ---------------- */
function head({ title, desc, canonical, image, imageAlt, type = 'website', noindex = false, extra = '' }) {
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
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
// İskelette <!--seo-->…<!--/seo--> başlık bloğunu, <!--ssr-->…<!--/ssr--> gövde bloğunu değiştirir.
function fill(tpl, { headHtml, body, bodyAttrs = '' }) {
  let out = tpl.replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, headHtml);
  if (body != null) out = out.replace(/<!--ssr-->[\s\S]*?<!--\/ssr-->/, body);
  if (bodyAttrs) out = out.replace(/<body([^>]*)>/, `<body$1 ${bodyAttrs}>`);
  return out;
}
function send(res, status, html, cache = CACHE_OK) {
  res.set('Cache-Control', cache).set('Content-Type', 'text/html; charset=utf-8').status(status).send(html);
}
async function notFound(res, site, what = 'Sayfa') {
  const tpl = await template('magaza');
  send(res, 404, fill(tpl, { headHtml: head({ title: `${what} bulunamadı · iyigiy`, desc: 'Aradığınız sayfa bulunamadı ya da artık yayında değil.', noindex: true }),
    bodyAttrs: 'data-nf="1"' }), CACHE_404);
}
const orgLd = site => ({ '@type': 'Organization', '@id': site + '/#org', name: 'iyigiy', url: site + '/', logo: site + '/icons/icon-512.png' });

/* ---------------- /kombin/<slug> ---------------- */
async function kombinPage(req, res, site, slug) {
  let snap = (await db().collection('kombins').where('slug', '==', slug).limit(1).get()).docs[0];
  if (!snap) {
    // Adres bir belge kimliğiyse doğru adrese yönlendir.
    if (/^[A-Za-z0-9]{15,30}$/.test(slug)) return kombinRedirect(req, res, site, slug);
    return notFound(res, site, 'Kombin');
  }
  const k = { id: snap.id, ...snap.data() };
  if (!publicKombin(k)) return notFound(res, site, 'Kombin');
  const products = await productsByIds([...(k.productIds || []), ...(k.extraIds || [])]);
  const ps = (k.productIds || []).map(id => products[id]).filter(Boolean);
  const ex = (k.extraIds || []).map(id => products[id]).filter(Boolean);
  const total = kombinTotal(k, products);
  const canonical = site + kombinPath(k);
  const og = kombinImg(k, 'og', site) || productImg(ps[0], site);
  const big = kombinImg(k, 960, site) || productImg(ps[0], site);
  const world = WORLDS[k.world] || '';
  const pieces = ps.map(p => p.name).filter(Boolean);
  const desc = clip(k.desc || `${pieces.join(', ')}. ${world ? world + ' dünyasından ' : ''}${ps.length} parçalık hazır kombin, ${tl(total)}.`, 158);
  const title = `${k.name} · ${tl(total)} · iyigiy`;
  const inStock = ps.length > 0 && ps.every(p => p.active !== false);
  const audience = k.gender === 'erkek' ? 'male' : k.gender === 'kadin' ? 'female' : null;
  const s = await settings();
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Product', '@id': canonical + '#urun',
    name: k.name, description: clip(k.desc || desc, 500), sku: k.id, url: canonical,
    image: [big, og].filter(Boolean), brand: { '@type': 'Brand', name: 'iyigiy' },
    category: 'Giyim ve Aksesuar > Giyim > Kombin',
    ...(audience ? { audience: { '@type': 'PeopleAudience', suggestedGender: audience } } : {}),
    ...(k.occ ? { keywords: [k.occ, world, ...(k.styles || [])].filter(Boolean).join(', ') } : {}),
    offers: {
      '@type': 'Offer', url: canonical, priceCurrency: 'TRY', price: (Math.round(total * 100) / 100).toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition', seller: { '@id': site + '/#org' },
      hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'TR',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: +(s.returnWindowDays || 14),
        returnMethod: 'https://schema.org/ReturnByMail' }
    }
  }, { '@context': 'https://schema.org', ...orgLd(site) }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'iyigiy', item: site + '/' },
      { '@type': 'ListItem', position: 2, name: 'Tüm kombinler', item: site + '/kombinler' },
      { '@type': 'ListItem', position: 3, name: k.name, item: canonical }]
  }];
  const pcard = (p, plus) => `<div class="pc">${productImg(p, site) ? `<img src="${esc(productImg(p, site))}" alt="${esc(p.name)}" loading="lazy">` : '<img alt="">'}<div><b>${esc(p.name)}</b><div class="muted" style="font-size:13px;margin-top:4px">${plus ? '+' : ''}${tl(p.price)}</div></div></div>`;
  const body = `<div class="kd"><div class="hero" id="hero" role="img" aria-label="${esc(k.name)}"${big ? ` style="background-image:url('${esc(big)}')"` : ''}></div><div>
    <a class="link" href="/kombinler" style="font-size:13px">← Tüm kombinler</a>
    <div class="lab" style="margin-top:22px">${esc(world)}${k.occ ? ' · ' + esc(k.occ) : ''}</div><h1 style="margin:10px 0 14px">${esc(k.name)}</h1>
    <p class="muted" style="line-height:1.7;max-width:560px">${esc(k.desc || '')}</p>
    ${k.ownerSlug && k.ownerName ? `<p style="font-size:13px;margin-top:10px"><a class="link" href="/${esc(k.ownerSlug)}">${esc(genitive(k.ownerName))} gardırobu</a></p>` : ''}
    <div class="pcs">${ps.map(p => pcard(p)).join('')}</div>
    ${ex.length ? `<div class="pair card gold" style="margin-top:22px"><div class="lab">Birlikte iyi gider</div><div class="pcs" style="margin-top:12px">${ex.map(p => pcard(p, 1)).join('')}</div></div>` : ''}
    <div class="between buybar" style="margin-top:26px"><div><b class="serif" style="font-size:34px;color:var(--gold2)" id="tot">${tl(total)}</b></div><span class="btn" aria-disabled="true">Kombini sepete ekle</span></div>
    <p class="muted" style="font-size:12.5px;margin-top:14px">Her ay 1 iade ya da beden değişimi ücretsiz.</p></div></div>`;
  const tpl = await template('kombin');
  send(res, 200, fill(tpl, {
    headHtml: head({ title, desc, canonical, image: og, imageAlt: k.name, type: 'product',
      extra: `<meta property="product:price:amount" content="${(Math.round(total * 100) / 100).toFixed(2)}">\n<meta property="product:price:currency" content="TRY">\n<meta property="product:availability" content="${inStock ? 'in stock' : 'out of stock'}">\n${big ? `<link rel="preload" as="image" href="${esc(big)}">` : ''}\n${ld.map(jsonLd).join('\n')}` }),
    body, bodyAttrs: `data-kid="${esc(k.id)}"`
  }));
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
  send(res, k ? 200 : 404, fill(tpl, { headHtml: head({ title: 'Kombin · iyigiy', desc: 'iyigiy kombin önizlemesi', noindex: true }) }), CACHE_PRIVATE);
}

/* ---------------- /kombinler ---------------- */
async function listPage(req, res, site) {
  const ks = await db().collection('kombins').where('status', '==', 'yayinda').get();
  const kombins = ks.docs.map(d => ({ id: d.id, ...d.data() })).filter(k => k.slug)
    .sort((a, b) => (b.publishedAt?.seconds || 0) - (a.publishedAt?.seconds || 0));
  const products = await productsByIds(kombins.flatMap(k => k.productIds || []));
  const canonical = site + '/kombinler';
  const first = kombins.find(k => kombinImg(k, 'og', site));
  const title = 'Tüm kombinler · Hazır kombin kataloğu · iyigiy';
  const desc = `Stilistlerin hazırladığı ${kombins.length} hazır kombin: kadın ve erkek, günlük, ofis, davet ve hafta sonu için baştan ayağa tamamlanmış görünümler. Ölçünüze göre beden önerisi.`;
  const cards = kombins.map(k => {
    const img = kombinImg(k, 480, site);
    const n = (k.productIds || []).filter(id => products[id]).length;
    return `<a class="kcard" href="${esc(kombinPath(k))}"><div class="ph"${img ? ` style="background-image:url('${esc(img)}')"` : ''}><span class="w">${esc(WORLDS[k.world] || '')}</span></div>
      <div class="meta"><span class="lab">${esc(k.occ || '')}</span><b>${esc(k.name)}</b><div class="p">${tl(kombinTotal(k, products))} <span class="muted" style="font-size:12px">· ${n} parça</span></div></div></a>`;
  }).join('');
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Tüm kombinler', url: canonical, description: desc,
    mainEntity: { '@type': 'ItemList', numberOfItems: kombins.length,
      itemListElement: kombins.slice(0, 100).map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: site + kombinPath(k), name: k.name })) } },
  { '@context': 'https://schema.org', ...orgLd(site) }];
  const tpl = await template('kombinler');
  send(res, 200, fill(tpl, {
    headHtml: head({ title, desc, canonical, image: first ? kombinImg(first, 'og', site) : site + '/assets/img/og-iyigiy.jpg', extra: ld.map(jsonLd).join('\n') }),
    body: cards || '<div class="spin"></div>'
  }));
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
  const title = `${genitive(st.name)} gardırobu · ${role} · iyigiy`;
  const desc = clip(st.bio ? `${st.name}: ${st.bio}` : `${st.name} için hazırlanmış ${kombins.length || ''} hazır kombin. ${genitive(st.name)} gardırobundaki kombinleri tek tıkla alın.`, 158);
  const links = kombins.map(k => `<li><a href="${esc(kombinPath(k))}">${esc(k.name)}</a></li>`).join('');
  const sameAs = Object.values(st.socials || {}).map(v => String(v || '').trim()).filter(v => /^https:\/\//.test(v));
  const ld = [{ '@context': 'https://schema.org', '@type': 'ProfilePage', url: canonical, name: title,
    mainEntity: { '@type': 'Person', name: st.name, description: clip(st.bio || '', 300) || undefined, url: canonical, ...(sameAs.length ? { sameAs } : {}) },
    hasPart: kombins.length ? { '@type': 'ItemList', itemListElement: kombins.slice(0, 100).map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: site + kombinPath(k), name: k.name })) } : undefined },
  { '@context': 'https://schema.org', ...orgLd(site) }];
  // Hakkında paneli sunucuda da dolu gelir (bot ve JS'siz okuyucu için); JS aynı içeriği yeniden çizer.
  const about = `<div class="lab">${esc(role)}</div><h2>${esc(st.name)}</h2>${st.bio ? `<p>${esc(st.bio)}</p>` : ''}
    ${links ? `<div class="kl"><div class="lab">Gardıroptaki kombinler</div><ul>${links}</ul></div>` : ''}`;
  const tpl = await template('magaza');
  send(res, 200, fill(tpl, {
    headHtml: head({ title, desc, canonical, image: first ? kombinImg(first, 'og', site) : site + '/assets/img/og-iyigiy.jpg', type: 'profile', extra: ld.map(jsonLd).join('\n') }),
    body: about, bodyAttrs: `data-store="${esc(slug)}"`
  }));
}

/* ---------------- sitemap.xml (robots.txt Hosting'te durağan dosya) ---------------- */
async function sitemap(req, res, site) {
  const [ks, ss] = await Promise.all([
    db().collection('kombins').where('status', 'in', PUBLIC).get(),
    db().collection('stores').where('active', '==', true).get()]);
  const iso = t => (t?.toDate ? t.toDate() : null)?.toISOString().slice(0, 10);
  const lastOf = d => iso(d.updatedAt) || iso(d.publishedAt) || iso(d.createdAt);
  const urls = [`<url><loc>${site}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${site}/kombinler</loc><changefreq>daily</changefreq><priority>0.9</priority></url>`];
  for (const d of ss.docs) {
    const s = d.data(); if (!validSlug(d.id) || RESERVED.includes(d.id)) continue;
    urls.push(`<url><loc>${site}/${esc(d.id)}</loc>${lastOf(s) ? `<lastmod>${lastOf(s)}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.7</priority></url>`);
  }
  for (const d of ks.docs) {
    const k = d.data(); if (!k.slug) continue;
    const img = kombinImg(k, 960, site);
    urls.push(`<url><loc>${site}/kombin/${esc(k.slug)}</loc>${lastOf(k) ? `<lastmod>${lastOf(k)}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.8</priority>${img ? `<image:image><image:loc>${esc(img)}</image:loc></image:image>` : ''}</url>`);
  }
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
  const path = decodeURIComponent(req.path || '/').replace(/\/+$/, '') || '/';
  if (path === '/sitemap.xml') return sitemap(req, res, site);
  if (path === '/kombin') return kombinRedirect(req, res, site, String(req.query.id || ''));
  let m = /^\/kombin\/([^/]+)$/.exec(path);
  if (m) return validSlug(m[1]) || /^[A-Za-z0-9]{15,30}$/.test(m[1]) ? kombinPage(req, res, site, m[1]) : notFound(res, site, 'Kombin');
  if (path === '/kombinler') return listPage(req, res, site);
  m = /^\/([^/.]+)$/.exec(path);
  if (m) { const slug = m[1].toLowerCase(); if (validSlug(slug) && !RESERVED.includes(slug)) return storePage(req, res, site, slug); }
  return notFound(res, site);
}
async function ssr(req, res) {
  try { await handle(req, res); }
  catch (e) {
    logger.error('ssr', { path: req.path, err: e.message });
    res.set('Cache-Control', 'no-store').status(500).send('Geçici bir sorun oluştu. Lütfen sayfayı yenileyin.');
  }
}

module.exports = { ssr, ensureSlug, slugify };
