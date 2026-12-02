# Arama motoru görünürlüğü (SEO) ve alan adı (iyigiy.com) kontrol listesi

## Bugün nasıl çalışıyor

### Sunucuda hazırlanan sayfalar (Cloud Function `ssr`, europe-west3)
- `/kombin/<slug>`: kombin sayfası. Başlık "Gri Kaban Günü · Kadın ofis kombini | iyigiy" biçiminde; açıklamada fiyat ve ücretsiz kargo;
  görünür sayfa yolu (iyigiy › Kombinler › Kadın kombinleri › Kadın ofis kombinleri › kombin); **benzer kombinler** (iç link ağı).
- `/kombinler`, `/kombinler/kadin`, `/kombinler/erkek`, `/kombinler/<kullanım>`, `/kombinler/<cinsiyet>/<kullanım>`:
  kategori sayfaları (kullanımlar: gunluk, ofis, hafta-sonu, aksam-ve-davet, seyahat, spor). Her birinin kendi başlığı, H1'i,
  açıklama metni ve kombin ipuçları vardır. **Kombini olmayan kategori `noindex`** olur ve sitemap'e girmez; ilk kombin yayına
  çıkınca kendiliğinden açılır. Kategori bağlantıları ve alt bilgi yalnızca dolu kategorilere link verir.
- `/<influencer-slug>`: kişisel mağaza (ProfilePage + Person).
- Eski `/kombin?id=...` linkleri `ref` parametresi korunarak 301 ile `/kombin/<slug>`'a; sondaki `/` ve büyük harfli adresler tek adrese yönlenir.
- Hosting CDN önbelleği 15 dakika (`s-maxage=900`, `stale-while-revalidate`).

### Yapısal veri (schema.org JSON-LD)
- Kombin: **Product + Offer** (TRY fiyat, stok, `priceValidUntil`, ücretsiz kargo `shippingDetails`, 14 gün iade `hasMerchantReturnPolicy`,
  renk, hedef cinsiyet), **BreadcrumbList**, **Organization**. Google Zengin Sonuçlar Testi: 3 geçerli öğe
  (Ürün snippet'leri, Satıcı girişleri, İçerik haritaları).
  - Kalan isteğe bağlı uyarılar: `deliveryTime` (admin > Ayarlar > Teslimat süresi doldurulunca eklenir) ve `returnFees`
    (iade ücreti "ayda 1 ücretsiz, sonrası kesinti" olduğu için tek bir değerle doğru ifade edilemiyor; bilerek boş).
- Kategori: CollectionPage + ItemList + BreadcrumbList. Kurumsal sayfalar: AboutPage, FAQPage, ContactPage.
- Organization; admin > Ayarlar > Şirket bilgileri doldurulunca unvan, e-posta, telefon, adres ve Instagram eklenir.

### Görseller
- Cloud Storage'da WebP 480/960 + `og.jpg` paylaşım kartı, 1 yıllık önbellek.
- Kombin görselleri `<img>` olarak (Google Görseller indeksler), açıklayıcı alt metinle ("Gri Kaban Günü: Kadın ofis kombini"),
  `srcset` ile ekrana uygun boyut, ilk görsel öncelikli (`fetchpriority`), diğerleri kaydırınca yüklenir. Sitemap'te görsel adresleri var.

### Tarama ve dizine ekleme
- `/sitemap.xml`: kombinler, dolu kategoriler, mağazalar ve kurumsal sayfalar; kendiliğinden güncellenir.
- `/robots.txt` durağan dosya (Google, Cloud Functions'a giden `/robots.txt` isteğini kendisi yanıtlıyor).
- **IndexNow**: bir kombin yayına çıkınca, değişince ya da yayından kalkınca Bing ve **Yandex** (Türkiye'de yaygın) anında bilgilendirilir.
  Anahtar dosyası: `/f65677f42b45a90eae7bfd89db2a6e86.txt`. Google IndexNow kullanmaz; sitemap'i okur.
- `noindex`: admin, hesap, sepet, influencer paneli, stüdyo, çevrimdışı sayfası ve boş kategoriler.

### Kurumsal sayfalar (güven sinyali)
`/hakkimizda`, `/sss`, `/iletisim`, `/teslimat`, `/iade-ve-degisim`, `/gizlilik`. Metinler `tools/seo-sayfalar.js` içinde;
düzenleyip `node tools/seo-sayfalar.js` ile yeniden üretin. İade ücreti ve şirket bilgileri sayfada admin ayarlarından gelir.
**Gizlilik/KVKK metni genel bir aydınlatma metnidir; yayından önce hukuk danışmanına okutun.**

## Sizin yapmanız gerekenler (bugün)
1. Admin > Ayarlar > **Şirket bilgileri**: ticari unvan, MERSİS, müşteri hizmetleri e-postası, telefon, adres, Instagram.
   (Alt bilgi, İletişim sayfası, KVKK metni ve Google'daki işletme bilgisi bunları kullanır. Boşken iletişim sayfası eksik görünür.)
2. Admin > Ayarlar > **Teslimat süresi** (iş günü): hazırlık ve kargo süresi en az / en çok.
3. İçerik: her kombine 1-2 cümlelik özgün **açıklama** yazın (arama sonucundaki metin ve sayfa içeriği olur) ve kullanım alanını seçin
   (kategori sayfalarına bu yolla girer). Her kategoride en az 6-8 kombin olması sıralama için iyi bir eşiktir.

## iyigiy.com alındığında yapılacaklar

### 1. Alan adını Firebase Hosting'e bağla
1. Firebase Console > Hosting > **Özel alan adı ekle** > `iyigiy.com`. Firebase'in verdiği **TXT** ve **A** kayıtlarını Turhost DNS paneline girin.
2. `www.iyigiy.com`, `iyigiy.com.tr` ve `www.iyigiy.com.tr` adreslerini de ekleyin, hepsini **iyigiy.com'a yönlendirin**.
3. SSL'i Firebase kendisi verir (birkaç saat - 24 saat). Turhost'tan SSL almanıza gerek yok; Turhost'taki yönlendirme / park sayfasını kapatın.

### 2. Sitenin adresini değiştir
1. Admin > Ayarlar > **Site adresi**: `https://iyigiy.com` > Kaydet. Kombin, kategori ve mağaza sayfalarının canonical adresi,
   paylaşım etiketleri, sitemap ve IndexNow yeni adresi kullanır; web.app'teki bu sayfalar yeni adrese 301 ile yönlenir.
2. Durağan dosyalar için proje klasöründe çalıştırıp deploy edin (ana sayfa, robots.txt ve kurumsal sayfaların adresleri):

```powershell
D:\tools\node\node.exe tools\seo-sayfalar.js https://iyigiy.com
```

### 3. Google Search Console
1. https://search.google.com/search-console > **Mülk ekle** > **Alan adı** > `iyigiy.com`; TXT kaydını Turhost DNS'e ekleyip doğrulayın.
2. **Site haritaları** > `https://iyigiy.com/sitemap.xml` gönderin.
3. **URL denetimi**: ana sayfa, `/kombinler`, `/kombinler/kadin`, `/kombinler/erkek`, birkaç kombin ve mağaza için "Dizine eklenmesini iste".
4. Birkaç gün sonra **Sayfalar** (dizine ekleme), **Alışveriş > Ürün snippet'leri / Satıcı girişleri**, **İçerik haritaları** ve
   **Önemli Web Verileri** raporlarını kontrol edin.
5. **Google Merchant Center** (ücretsiz ürün listelemeleri, Google Alışveriş sekmesi): hesabı açın, iyigiy.com'u doğrulayın,
   kargo (ücretsiz, Türkiye) ve iade politikasını (14 gün) girin; ürünler sayfalardaki yapısal veriden otomatik okunabilir.
6. **Google İşletme Profili**: fiziksel adres ya da hizmet bölgesi varsa açın (marka aramalarında bilgi paneli).

### 4. Bing ve Yandex
- **Bing Webmaster Tools** (https://www.bing.com/webmasters): "Search Console'dan içe aktar" ile tek tıkla; sitemap'i gönderin.
- **Yandex Webmaster** (https://webmaster.yandex.com.tr): siteyi ekleyin (meta etiket ya da DNS ile doğrulama), sitemap'i gönderin.
  IndexNow zaten bağlı; yeni kombinler Bing ve Yandex'e anında bildirilir.

### 5. Paylaşım önizlemeleri
- Eski bir linkin kartını yenilemek için https://developers.facebook.com/tools/debug/ adresinde "Yeniden Kazı".
- Google Zengin Sonuçlar Testi: https://search.google.com/test/rich-results

## Sıralamayı en çok etkileyen, kod dışı işler
- **İçerik**: düzenli yeni kombin, özgün açıklamalar, dolu kategoriler. Her yeni kombin kendiliğinden kategoriye, sitemap'e,
  "benzer kombinler" listelerine ve IndexNow'a girer.
- **Bağlantılar**: influencer'ların Instagram/TikTok biyografilerinde ve YouTube açıklamalarında mağaza linkleri; moda blogları ve
  basında iyigiy'den söz edilmesi. Bu, alan adının otoritesini en hızlı artıran şeydir.
- **Marka aramaları**: "iyigiy" araması arttıkça Google siteye daha çok güvenir; sosyal medya hesaplarını Organization verisine
  (admin > Şirket bilgileri > Instagram) bağlayın.
- **Yorumlar**: ileride sipariş sonrası ürün/kombin yorumları eklenirse `aggregateRating` ile arama sonucunda yıldızlar görünür.

## Kontrol komutları (JS çalıştırmadan, botların gördüğü gibi)

```powershell
curl.exe -s -A "facebookexternalhit/1.1" https://iyigiy.com/kombinler | Select-String "og:|canonical|ld\+json"
```

```powershell
curl.exe -sI https://iyigiy.com/sitemap.xml
```
