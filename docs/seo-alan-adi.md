# Google görünürlüğü ve alan adı (iyigiy.com) kontrol listesi

## Bugün nasıl çalışıyor

- `/kombin/<slug>`, `/kombinler` ve `/<influencer-slug>` sayfaları **sunucuda** (Cloud Function `ssr`, europe-west3) hazırlanır:
  başlık, açıklama, canonical, Open Graph / Twitter etiketleri (Storage'daki `og.jpg` paylaşım kartı), schema.org JSON-LD
  (kombinde Product + Offer, TRY fiyat, stok; listede ItemList; mağazada ProfilePage). Etkileşim için aynı JS yüklenir.
- Hosting CDN bu sayfaları 15 dakika önbellekte tutar (`s-maxage=900`, `stale-while-revalidate`), yani Firestore'a nadiren gidilir.
- Eski `/kombin?id=...` linkleri (influencer'ların paylaştıkları dahil) `ref` parametresi korunarak `/kombin/<slug>` adresine 301 ile yönlenir.
- `/sitemap.xml` yayındaki kombinleri ve aktif mağazaları otomatik listeler (görsellerle). `/robots.txt` (durağan dosya) sitemap adresini verir.
- Admin, hesap, sepet, influencer paneli ve stüdyo `noindex` (meta etiket + `X-Robots-Tag`).
- Kombin görselleri Cloud Storage'da: `k/<id>/480.webp`, `960.webp`, `og.jpg` (1 yıllık önbellek).

## iyigiy.com alındığında yapılacaklar

### 1. Alan adını Firebase Hosting'e bağla
1. Firebase Console > Hosting > **Özel alan adı ekle** > `iyigiy.com`. Firebase'in verdiği **TXT** (doğrulama) ve **A** kayıtlarını Turhost DNS paneline gir.
2. Aynı şekilde `www.iyigiy.com` ekle ve "iyigiy.com'a yönlendir" seçeneğini işaretle.
3. `iyigiy.com.tr` ve `www.iyigiy.com.tr` için de ekle, ikisini de **iyigiy.com'a yönlendir**.
4. SSL sertifikasını Firebase kendisi verir (birkaç saat - 24 saat). Turhost'tan SSL almanıza gerek yok.
   Turhost'ta alan adı için "yönlendirme / park sayfası" açıksa kapatın; yalnızca DNS kayıtları kalsın.

### 2. Sitenin adresini değiştir (tek ayar)
- Admin paneli > **Ayarlar** > "Alan adı" > Site adresi: `https://iyigiy.com` > Kaydet.
- Bundan sonra kombin, katalog ve mağaza sayfalarının canonical adresi, paylaşım etiketleri ve sitemap yeni adresi kullanır;
  `iyigiy-39c89.web.app` üzerindeki bu sayfalar yeni adrese **301** ile yönlenir. CDN önbelleği yüzünden 15 dakikaya kadar sürebilir.
- Ana sayfa (`index.html`) durağan bir dosya: içinde `https://iyigiy-39c89.web.app` geçen her yeri (canonical, og, twitter, JSON-LD) `https://iyigiy.com` yapıp deploy edin. Aynısını `robots.txt` içindeki Sitemap satırı için de yapın (Google, Cloud Functions'a giden /robots.txt isteğini kendisi yanıtladığı için bu dosya durağandır).
- Influencer paneli linkleri otomatik olarak tarayıcıdaki adresi kullanır; influencer'lar yeni adresten girince linkler iyigiy.com olur.

### 3. Google Search Console
1. https://search.google.com/search-console > **Mülk ekle** > **Alan adı** > `iyigiy.com`. Verilen TXT kaydını Turhost DNS'e ekle, doğrula.
   (Alan adı mülkü www, http/https ve alt alan adlarının hepsini kapsar.)
2. **Site haritaları** > `https://iyigiy.com/sitemap.xml` gönder.
3. **URL denetimi**: ana sayfa, `/kombinler`, birkaç `/kombin/...` ve bir mağaza adresi için "Dizine eklenmesini iste".
4. **Geliştirmeler / Alışveriş**: "Ürün snippet'leri" ve "Satıcı girişleri" raporlarında hata olmadığını kontrol et.
5. İsteğe bağlı: eski `iyigiy-39c89.web.app` için URL öneki mülkü ekleyip **Adres değişikliği** aracını kullanmaya gerek yok
   (web.app Google'da hiç yerleşmediyse 301 yönlendirmesi yeterli).
6. Google Merchant Center (ücretsiz listelemeler): istenirse mağaza bilgileri, iade politikası (14 gün) ve kargo ayarı girilip
   site doğrulanır; ürün bilgisi sayfalardaki JSON-LD'den okunabilir.

### 4. Paylaşım önizlemelerini tazele
- Facebook / Instagram / WhatsApp önizlemeyi önbelleğe alır. Yeni adresle paylaşılan linkler zaten yeni kart gösterir;
  eski bir linkin kartını yenilemek için https://developers.facebook.com/tools/debug/ adresinde linki "Yeniden Kazı".
- Google Zengin Sonuçlar Testi: https://search.google.com/test/rich-results ile bir kombin sayfasını test et.

## Kontrol komutları (JS çalıştırmadan, botların gördüğü gibi)

```powershell
curl.exe -s -A "facebookexternalhit/1.1" https://iyigiy.com/kombinler | Select-String "og:|canonical|ld\+json"
```

```powershell
curl.exe -sI https://iyigiy.com/sitemap.xml
```
