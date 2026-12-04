// Kurumsal sayfaları (hakkımızda, sss, iletişim, teslimat, iade, gizlilik, kvkk) üretir ve
// durağan dosyalardaki site adresini (ana sayfa, robots.txt) günceller.
//
// Kullanım (proje klasöründe):
//   node tools/seo-sayfalar.js                       -> mevcut adresle (web.app) üretir
//   node tools/seo-sayfalar.js https://iyigiy.com    -> alan adı bağlanınca: tüm durağan adresleri değiştirir
// Ardından deploy edin. Kombin/kategori/mağaza sayfaları adresi admin > Ayarlar > Site adresi'nden alır.
//
// Metinlerdeki iade ücreti ve şirket bilgileri sayfada admin ayarlarından doldurulur (data-s, data-c).
// Not: Gizlilik/KVKK metni genel bir aydınlatma metnidir; yayına almadan önce hukuk danışmanına okutun.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OLD = 'https://iyigiy-39c89.web.app';
const SITE = (process.argv[2] || readSite()).replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9.-]+$/i.test(SITE)) throw new Error('Adres https:// ile başlamalı: ' + SITE);
function readSite() { const m = /Sitemap: (https:\/\/[^/\s]+)/.exec(fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8')); return m ? m[1] : OLD; }

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HEAD = `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0a09">
<meta name="color-scheme" content="dark">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="iyigiy">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`;

const FAQ = [
  ['iyigiy nedir?', 'iyigiy, stilistlerin ve influencerların baştan ayağa hazırladığı kombinleri satan bir moda sitesidir. Tek tek parça aramak yerine, birbirine göre seçilmiş üst, alt, dış giyim ve aksesuardan oluşan bir kombini tek seferde alırsınız.'],
  ['Bedenimi nasıl seçerim?', 'Boy ve kilonuzu girdiğinizde kombindeki her parça için ayrı beden öneririz. Öneriyi kombin sayfasında ya da sepette değiştirebilirsiniz; beden uymazsa her ay bir beden değişimi ücretsizdir.'],
  ['Markaları neden ödeme adımında görüyorum?', 'Kombinleri markaya göre değil, uyuma göre seçmenizi istiyoruz. Bu yüzden markalar "mühürlü"dür ve siparişi onaylamadan önce, ödeme adımında açıklanır.'],
  ['Kombinin parçalarını ayrı ayrı alabilir miyim?', 'Kombinler bütün olarak satılır; fiyat kombindeki parçaların toplamıdır. "Birlikte iyi gider" bölümündeki parçalar fiyata dahil değildir, isterseniz kombine ekleyebilirsiniz.'],
  ['Kargo ücreti ne kadar?', 'Türkiye\'nin her yerine kargo ücretsizdir. Siparişinizin durumunu (alındı, hazırlanıyor, kargoda, teslim edildi) Hesabım sayfasından izleyebilirsiniz.'],
  ['İade ve değişim nasıl yapılır?', 'Teslimattan itibaren 14 gün içinde Hesabım > Siparişlerim üzerinden iade ya da beden değişimi talebi oluşturabilirsiniz. Her ay bir iade ya da değişim ücretsizdir; aynı ay içindeki sonraki talepler için <span data-s="returnFee">₺79,00</span> kesinti uygulanır.'],
  ['Influencer ya da stilist olarak nasıl katılırım?', 'Satış ortaklığı sayfasından başvurabilirsiniz. Onaylandığınızda kendi gardırop sayfanız açılır, kombinlerinizi stüdyoda hazırlarsınız ve linkinizden gelen her satıştan komisyon kazanırsınız.'],
  ['Siparişimi nasıl takip ederim?', 'Giriş yaptıktan sonra Hesabım sayfasında tüm siparişlerinizi ve güncel durumlarını görürsünüz.']
];

const PAGES = {
  hakkimizda: {
    title: 'Hakkımızda: Stilistlerin Hazırladığı Kombinler | iyigiy', h1: 'Hakkımızda', type: 'AboutPage',
    desc: 'iyigiy, stilistlerin ve influencerların baştan ayağa hazırladığı kombinleri tek tıkla, ölçünüze göre bedenlerle sunan moda sitesidir.',
    body: `<p class="lead">Saatlerce ürün aramak yerine, size yakışan kombini hazır bulmanız için buradayız.</p>
<p>iyigiy'de her kombin bir stilist ya da influencer tarafından baştan ayağa hazırlanır. Üst, alt, dış giyim, ayakkabı ve aksesuar renk, kesim ve kullanım alanına göre birbirine göre seçilir. Siz de tek tek parça aramadan, uyumu hazır bir görünümü tek seferde alırsınız.</p>
<h2>Nasıl çalışır?</h2>
<ol><li>Kimin için kombin aradığınızı, ölçülerinizi ve tarzınızı birkaç soruyla öğreniriz.</li>
<li>Size uygun kombinleri gardırobunuza asarız; her gün yeni öneriler gelir.</li>
<li>Beğendiğiniz kombini ölçünüze göre önerilen bedenlerle sepete eklersiniz.</li>
<li>Markalar ödeme adımında açıklanır; kombininiz ücretsiz kargoyla gelir.</li></ol>
<h2>Kombinleri kimler hazırlıyor?</h2>
<p>Kombinleri iyigiy stil ekibi ve onaylı influencer ile stilistler hazırlar. Her influencerın kendi gardırop sayfası vardır; orada yalnızca onun seçtiği kombinler bulunur. Yeni kombinler yayına çıkmadan önce ekibimiz tarafından kontrol edilir.</p>
<h2>Sözümüz</h2>
<ul><li>Ölçünüze göre beden önerisi</li><li>Türkiye geneli ücretsiz kargo</li><li>Her ay bir ücretsiz iade ya da beden değişimi</li><li>14 gün içinde iade hakkı</li></ul>
<p style="margin-top:28px"><a class="btn" href="/kombinler">Kombinlere göz atın</a></p>`
  },
  sss: {
    title: 'Sıkça Sorulan Sorular: Beden, Kargo, İade | iyigiy', h1: 'Sıkça sorulan sorular', type: 'FAQPage',
    desc: 'iyigiy hakkında merak edilenler: beden seçimi, ücretsiz kargo, iade ve değişim, markaların açıklanması ve satış ortaklığı.',
    body: FAQ.map(([q, a], i) => `<details${i < 2 ? ' open' : ''}><summary>${esc(q)}</summary><p>${a}</p></details>`).join('\n'),
    ld: { mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) }
  },
  iletisim: {
    title: 'İletişim | iyigiy', h1: 'İletişim', type: 'ContactPage',
    desc: 'iyigiy müşteri hizmetleri ve satış ortaklığı iletişim bilgileri.',
    body: `<p class="lead">Siparişiniz, iade ya da değişim talebiniz veya iş birliği için bize ulaşın.</p>
<h2>Müşteri hizmetleri</h2>
<ul><li hidden>E-posta: <a data-c="email" href="#"></a></li><li hidden>Telefon: <a data-c="phone" href="#"></a></li><li hidden>Adres: <span data-c="address"></span></li></ul>
<p>Sipariş ve iade işlemlerinizi <a href="/hesap">Hesabım</a> sayfasından hızlıca başlatabilirsiniz. Merak edilenlerin yanıtları için <a href="/sss">Sıkça sorulan sorular</a> sayfasına bakın.</p>
<h2>Influencer ve stilistler</h2>
<p>iyigiy'de kendi gardırobunuzu açmak ve komisyon kazanmak için <a href="/influencer">Satış ortaklığı</a> sayfasından başvurun.</p>
<h2>Şirket bilgileri</h2>
<p data-company></p>`
  },
  teslimat: {
    title: 'Teslimat ve Ücretsiz Kargo | iyigiy', h1: 'Teslimat ve kargo', type: 'WebPage',
    desc: 'iyigiy siparişleri Türkiye\'nin her yerine ücretsiz kargoyla gönderilir. Sipariş durumunu Hesabım sayfasından izleyin.',
    body: `<p class="lead">Türkiye'nin her yerine kargo ücretsizdir.</p>
<h2>Sipariş süreci</h2>
<ol><li><b>Sipariş alındı:</b> ödemeniz onaylandığında siparişiniz oluşturulur.</li>
<li><b>Hazırlanıyor:</b> kombindeki parçalar markalardan toplanır ve tek pakette hazırlanır.</li>
<li><b>Kargoda:</b> paketiniz kargoya verilir.</li>
<li><b>Teslim edildi:</b> paketiniz size ulaşır; iade ve değişim süresi bu tarihten başlar.</li></ol>
<p>Siparişinizin güncel durumunu <a href="/hesap">Hesabım</a> sayfasından izleyebilirsiniz.</p>
<h2>Teslimat adresi</h2>
<p>Teslimat adresinizi ödeme adımında girersiniz. Sipariş "Hazırlanıyor" aşamasına geçmeden önce adres değişikliği için bizimle <a href="/iletisim">iletişime</a> geçin.</p>`
  },
  'iade-ve-degisim': {
    title: 'İade ve Beden Değişimi: Her Ay 1 Ücretsiz | iyigiy', h1: 'İade ve değişim', type: 'WebPage',
    desc: 'Teslimattan itibaren 14 gün içinde iade ya da beden değişimi. Her ay bir iade veya değişim ücretsiz.',
    body: `<p class="lead">Teslimattan itibaren <b>14 gün</b> içinde iade ya da beden değişimi talep edebilirsiniz. Her ay bir iade ya da değişim ücretsizdir.</p>
<h2>Nasıl iade ederim?</h2>
<ol><li><a href="/hesap">Hesabım</a> > Siparişlerim bölümünden ilgili siparişi seçin.</li>
<li>İade ya da beden değişimi seçeneğini ve nedenini işaretleyin.</li>
<li>Talebiniz onaylandığında ürünleri etiketleri sökülmemiş ve kullanılmamış halde, orijinal paketiyle gönderin.</li></ol>
<h2>Ücretler</h2>
<ul><li>Her takvim ayında ilk iade ya da beden değişimi ücretsizdir.</li>
<li>Aynı ay içindeki sonraki her iade ya da değişim için <span data-s="returnFee">₺79,00</span> kesinti uygulanır.</li></ul>
<h2>Para iadesi</h2>
<p>İade edilen ürünler bize ulaşıp kontrol edildikten sonra ödeme, kullandığınız ödeme yöntemine yasal süre içinde iade edilir.</p>
<h2>Cayma hakkı</h2>
<p>6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği kapsamındaki cayma hakkınız saklıdır.</p>`
  },
  gizlilik: {
    title: 'Gizlilik Politikası ve KVKK Aydınlatma Metni | iyigiy', h1: 'Gizlilik ve KVKK', type: 'WebPage',
    desc: 'iyigiy kişisel verilerin korunması aydınlatma metni: hangi verileri, hangi amaçla işlediğimiz ve haklarınız.',
    body: `<p class="lead">Kişisel verilerinizi 6698 sayılı Kişisel Verilerin Korunması Kanunu'na (KVKK) uygun olarak işliyoruz.</p>
<h2>Veri sorumlusu</h2>
<p>Veri sorumlusu: <span data-company>iyigiy</span>.</p>
<h2>İşlediğimiz veriler</h2>
<ul><li><b>Kimlik ve iletişim:</b> ad soyad, e-posta, telefon, teslimat adresi.</li>
<li><b>Sipariş:</b> sepet, sipariş, iade ve değişim kayıtları.</li>
<li><b>Tercih ve ölçü:</b> boy, kilo, yaş aralığı, tarz ve renk tercihleri (beden ve kombin önerisi için).</li>
<li><b>Satış ortakları:</b> influencer ve stilistlerin profil bilgileri, ödeme bilgileri ve açık rızaları ile yükledikleri boydan fotoğraflar.</li>
<li><b>Tarayıcı verisi:</b> sepet, tercihler ve satış ortağı linkinden gelindiğini gösteren kayıt tarayıcınızda (yerel depolama) tutulur.</li></ul>
<h2>Amaçlar ve hukuki sebepler</h2>
<p>Verileriniz siparişin kurulması ve ifası (KVKK m.5/2-c), yasal yükümlülüklerin yerine getirilmesi (m.5/2-ç), size uygun kombin ve beden önerisi sunulması ile satış ortağı komisyonlarının hesaplanması (meşru menfaat, m.5/2-f) amaçlarıyla işlenir. Boydan fotoğrafların görsel üretimi için işlenmesi yalnızca açık rızaya (m.5/1) dayanır ve rıza her an geri alınabilir.</p>
<h2>Aktarım</h2>
<p>Veriler, hizmetin sunulması için altyapı sağlayıcılarımıza (barındırma ve veri tabanı: Google Firebase), kargo ve ödeme hizmeti sağlayıcılarına ve yasal zorunluluk halinde yetkili kurumlara aktarılabilir. Kart bilgileriniz iyigiy'e hiç ulaşmaz; ödemeyi lisanslı ödeme kuruluşu iyzico kendi güvenli sayfasında alır. Sipariş e-postaları e-posta gönderim sağlayıcımız üzerinden iletilir. Boydan fotoğraflar, açık rızayla görsel üretim hizmeti sağlayıcısına (Google Gemini) aktarılır. Bu sağlayıcıların bir kısmı yurt dışındadır.</p>
<h2>Saklama süreleri</h2>
<p>Hesap ve tercih bilgileriniz hesabınız açık olduğu sürece saklanır. Hesabınızı sildiğinizde profiliniz, ölçüleriniz, adresiniz, fotoğraflarınız ve üretilen görselleriniz hemen silinir. Sipariş ve fatura kayıtları vergi ve ticaret mevzuatı gereği 10 yıl, ad ve iletişim bilgilerinden arındırılmış olarak saklanır.</p>
<h2>Haklarınız</h2>
<p>KVKK'nın 11. maddesi uyarınca verilerinizin işlenip işlenmediğini öğrenme, bilgi isteme, düzeltilmesini ya da silinmesini isteme, aktarıldığı kişileri öğrenme ve itiraz etme haklarına sahipsiniz. Başvuru yollarını <a href="/kvkk">KVKK başvuru</a> sayfasında bulabilirsiniz. Hesabınızı Hesabım &gt; Profil sayfasından dilediğiniz an kendiniz silebilirsiniz.</p>
<h2>Çerezler ve yerel depolama</h2>
<p>Sitemiz reklam ya da izleme çerezi kullanmaz. Oturumunuzu sürdürmek, sepetinizi ve tercihlerinizi hatırlamak için zorunlu tarayıcı depolaması kullanılır.</p>`
  },
  kvkk: {
    title: 'KVKK Başvurusu ve Hesap Silme | iyigiy', h1: 'KVKK başvurusu', type: 'WebPage',
    desc: 'iyigiy kişisel veri başvurusu: verilerinizi öğrenme, düzeltme, silme ve hesabınızı kapatma yolları.',
    body: `<p class="lead">Kişisel verileriniz üzerindeki haklarınızı nasıl kullanacağınız.</p>
<h2>Hesabınızı kendiniz silin</h2>
<p>Giriş yaptıktan sonra <a href="/hesap#profil">Hesabım &gt; Profil ve ölçüler</a> sayfasının altındaki <b>Hesabımı sil</b> düğmesiyle hesabınızı hemen kapatabilirsiniz. Silme işlemiyle:</p>
<ul><li>Profiliniz, ölçüleriniz, tarz tercihleriniz ve kayıtlı adresiniz silinir.</li>
<li>Boydan fotoğrafınız ve sizin için üretilen tüm görseller silinir.</li>
<li>Giriş bilgileriniz silinir; aynı e-postayla yeniden kayıt olabilirsiniz.</li>
<li>Siparişleriniz yasal saklama süresi boyunca ad, telefon, adres ve e-postadan arındırılarak tutulur.</li></ul>
<p>Devam eden (teslim edilmemiş) siparişiniz ya da açık iade talebiniz varsa, işlem tamamlanana kadar hesap silinemez. Satış ortaklarının hesabı, bekleyen komisyon ödemeleri nedeniyle bizimle iletişime geçilerek kapatılır.</p>
<h2>Diğer talepler</h2>
<p>KVKK'nın 11. maddesindeki haklarınız (verilerinizin işlenip işlenmediğini öğrenme, bilgi isteme, düzeltme, silme, aktarıldığı kişileri öğrenme, itiraz) için kimliğinizi doğrulayabileceğimiz şekilde, hesabınıza kayıtlı e-posta adresinden <a data-c="email" href="/iletisim">iletişim adresimize</a> yazın. Başvurunuz en geç 30 gün içinde ücretsiz yanıtlanır.</p>
<h2>Veri sorumlusu</h2>
<p><span data-company>iyigiy</span>. Ayrıntılı aydınlatma metni: <a href="/gizlilik">Gizlilik ve KVKK</a>.</p>`
  }
};

function page(slug, p) {
  const url = `${SITE}/${slug}`;
  const ld = [{ '@context': 'https://schema.org', '@type': p.type, name: p.h1, url, description: p.desc, inLanguage: 'tr-TR',
    isPartOf: { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE + '/', name: 'iyigiy' }, ...(p.ld || {}) },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'iyigiy', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: p.h1, item: url }] }];
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
${HEAD}
<!-- Bu dosya tools/seo-sayfalar.js ile üretilir; metni orada düzenleyin. -->
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="iyigiy">
<meta property="og:locale" content="tr_TR">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/img/og-iyigiy.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,500;1,400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/ui.css">
${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<div id="nav"></div>
<main class="wrap"><article class="doc">
<nav class="crumbs" aria-label="Sayfa yolu"><ol><li><a href="/">iyigiy</a></li><li aria-current="page">${esc(p.h1)}</li></ol></nav>
<h1>${esc(p.h1)}</h1>
${p.body}
</article></main>
<footer id="foot"></footer>
<script type="module">import { mountNav } from '/js/app.js'; mountNav('');</script>
</body>
</html>
`;
}

for (const [slug, p] of Object.entries(PAGES)) fs.writeFileSync(path.join(ROOT, slug + '.html'), page(slug, p));

// Durağan adresler: ana sayfa ve robots.txt
for (const f of ['index.html', 'robots.txt']) {
  const file = path.join(ROOT, f);
  const s = fs.readFileSync(file, 'utf8').replace(/https:\/\/(iyigiy-39c89\.web\.app|[a-z0-9.-]*iyigiy\.com(\.tr)?)(?=[/"\s<]|$)/g, SITE);
  fs.writeFileSync(file, s);
}
console.log('Üretildi:', Object.keys(PAGES).map(s => '/' + s).join(', '), '· adres:', SITE);
