# iyigiy mobil uygulama planı (App Store ve Google Play)

Durum: **plan**. Uygulama henüz yapılmadı. Bugün site, telefonda tarayıcıdan ve "Ana ekrana ekle" ile (PWA) uygulama gibi açılıyor.
Bu belge, ileride aynı kod tabanını **Capacitor** ile iOS ve Android uygulamasına sarmanın adımlarını ve mağaza kurallarını toplar.

## 1. Bugün hazır olanlar (PWA)

- `manifest.webmanifest`: ad, siyah-altın ikonlar (192, 512, maskable), `display: standalone`, kısayollar (Kombinler, Sepet).
- `apple-touch-icon.png` (180 px), `favicon.ico`, `icons/icon.svg`, `theme-color` #0b0a09.
- iOS: `apple-mobile-web-app-capable`, `black-translucent` durum çubuğu; sayfalar `viewport-fit=cover` ve `env(safe-area-inset-*)` ile çentik/ada ve ana ekran çubuğuna göre boşluk bırakır.
- `sw.js`: bağlantı yoksa `offline.html` gösterir. Sayfaları önbelleğe almaz (fiyat ve stok her zaman güncel).
- Mobil düzeltmeler: 16 px giriş alanları (iOS yakınlaştırması yok), 44 px dokunma hedefleri, `svh/dvh` yükseklikler, telefonda sabit "sepete ekle" çubuğu, katalogda açılır filtre.

PWA'nın sınırları: iOS'ta web push yalnızca ana ekrana eklenmiş uygulamada (iOS 16.4+) ve kullanıcı izin verirse çalışır; mağazada görünmez; App Store araması ve "uygulama" güveni yoktur. Bu yüzden mağaza uygulaması ikinci adımdır.

## 2. Neden Capacitor

- Site derleme adımı olmayan düz HTML + ES modülleri. Capacitor bu dosyaları olduğu gibi `www/` klasörüne alıp iOS (WKWebView) ve Android (WebView) içinde çalıştırır. Kodu yeniden yazmak gerekmez.
- Gerektiğinde yerel eklentiler: push bildirimi, paylaşım menüsü, titreşim (haptics), kamera/galeri, Apple ile giriş, durum çubuğu.
- React Native / Flutter'a göre çok daha az iş; tek kod tabanı web + iOS + Android.

## 3. Mimari karar: dosyalar uygulamanın içinde

İki yol var:

| Yol | Nasıl | Artı | Eksi |
|---|---|---|---|
| **A. Paketli (önerilen)** | HTML/JS/CSS `www/` içinde gelir; veri yine Firebase'den | Hızlı açılır, çevrimdışı iskelet, Apple incelemesinde "gerçek uygulama" | Arayüz değişikliği için mağaza güncellemesi (ya da Capgo/Appflow ile canlı güncelleme) |
| B. Uzak adres (`server.url`) | Uygulama iyigiy.com'u açar | Her deploy anında uygulamada | Apple 4.2 (yalnızca web sitesi) reddi riski yüksek; çevrimdışı boş ekran |

Öneri **A**. Sayfa yönlendirmesi uygulama içinde de çalışır: `sayfa/kombin.html` kombini adresteki slug'dan bulur (`js/kombin.js` → `kombinId()`), mağaza sayfası slug'ı adresten alır. Sunucuda hazırlanan (SSR) sayfalar Google ve paylaşım içindir; uygulama onlara ihtiyaç duymaz.

Hazırlık işleri:
1. Ortak adres sabiti: `js/app.js` içine `SITE = 'https://iyigiy.com'` (uygulama içinde `location.origin` `capacitor://localhost` olur; paylaşım linkleri ve referans linkleri SITE ile kurulmalı).
2. `capacitor.config.json`: `appId: com.iyigiy.app`, `appName: iyigiy`, `webDir: www`, `ios.contentInset: always`, arka plan #0b0a09.
3. `tools/build-app.ps1`: site dosyalarını (`index.html`, `sayfa/`, `js/`, `css/`, `assets/img`, `icons/`) `www/` içine kopyalar; `sayfa/*.html` dosyalarını `kombin.html` vb. adlarla da koyar.
4. Firebase Auth alan adları: `capacitor://localhost` ve `https://localhost` Firebase Console > Authentication > Yetkili alan adlarına eklenir.

## 4. Uygulamaya özgü gereksinimler

### Giriş
- WKWebView içinde Google açılır penceresi (`signInWithPopup`) çalışmaz. **@capacitor-firebase/authentication** eklentisiyle yerel Google girişi yapılır, dönen kimlik bilgisi web SDK'sına `signInWithCredential` ile verilir.
- **Apple ile Giriş zorunlu** (App Store kuralı 4.8): uygulamada Google ile giriş varsa Apple ile giriş de sunulmalı. Firebase Auth'ta Apple sağlayıcısı açılır, Apple Developer'da "Sign in with Apple" anahtarı oluşturulur.
- **Hesap silme** (kural 5.1.1(v)): hesabı oluşturan kullanıcı uygulama içinden hesabını silebilmeli. `hesap.html`'e "Hesabımı sil" eklenmeli (Cloud Function ile kullanıcı, profil, boydan fotoğraf ve giydirme dosyaları silinir; siparişler yasal süre boyunca anonim tutulur).

### Ödeme
- Fiziksel ürün (giyim) satıldığı için **Apple uygulama içi satın alma (IAP) zorunlu değildir** (kural 3.1.3(e) / 3.1.5(a)). iyzico / PayTR gibi kendi ödeme altyapımız kullanılabilir. Google Play için de aynı (fiziksel ürün, Play Billing gerekmez).
- 3D Secure sayfası uygulama içinde açılmalı (in-app browser: `@capacitor/browser`) ve dönüş adresi uygulamaya geri gelmeli (deep link).

### Push bildirimleri
- **@capacitor/push-notifications** + **Firebase Cloud Messaging (FCM)**. iOS için Apple Developer'da APNs Auth Key (.p8) oluşturulup Firebase Console > Cloud Messaging'e yüklenir.
- Belirteçler Firestore `users/{uid}.fcmTokens` altında tutulur; gönderim Cloud Functions'tan (`firebase-admin/messaging`).
- Bildirim türleri (izin kullanıcıdan, ilk anlamlı anda istenir, açılışta değil):
  - Sipariş: hazırlanıyor, kargoda, teslim edildi; iade sonucu.
  - Influencer: giydirme görseli hazır / onaylandı / reddedildi; yeni satış ve komisyon.
  - Pazarlama (ayrı izin ve KVKK/ETK ticari ileti onayı ile): favori influencer'ın gardırobuna yeni kombin asıldı.
- iOS'ta izin metni Türkçe ve açık olmalı; reddedilirse uygulama aynen çalışmalı.

### Derin bağlantılar (influencer linkleri uygulamada açılsın)
- iOS **Universal Links**: `https://iyigiy.com/.well-known/apple-app-site-association` (Team ID + `com.iyigiy.app`, yollar `/kombin/*`, `/*`).
- Android **App Links**: `https://iyigiy.com/.well-known/assetlinks.json` (paket adı + imza SHA-256).
- Not: `firebase.json` hosting `ignore` listesindeki `"**/.*"` kuralı `.well-known` klasörünü dışarıda bırakır; bu iki dosya için istisna eklenmeli ya da dosyalar Cloud Function'dan verilmeli. `Content-Type: application/json`.
- Referans takibi (`?ref=`) uygulamada da aynı çalışır; `captureRef()` açılan derin bağlantının adresini okumalı (`@capacitor/app` → `appUrlOpen`).

### İzinler ve gizlilik
- iOS `Info.plist`: `NSPhotoLibraryUsageDescription` ve `NSCameraUsageDescription` (influencer boydan fotoğraf ve profil fotoğrafı yüklerken), Türkçe açıklama.
- App Store "Gizlilik etiketleri" (Privacy Nutrition Labels) ve Google Play "Veri güvenliği" formu: e-posta, ad, adres, sipariş geçmişi, fotoğraf (yalnızca influencer, açık rızayla), cihaz belirteci (push).
- Uygulamalar arası izleme / reklam kimliği kullanılmıyorsa **ATT** izni gerekmez; analitik eklenirse yeniden değerlendirilmeli.
- Gizlilik politikası ve KVKK aydınlatma metni herkese açık bir adreste olmalı (mağaza formu ister): `/gizlilik`, `/kvkk` sayfaları (adlar `RESERVED_SLUGS` içinde ayrılmış durumda).
- Apple 1.2 / 5.1: kullanıcı içeriği (influencer kombinleri, biyografi) için şikâyet ve engelleme yolu, iletişim adresi.

## 5. Apple'ın web sarmalayıcı kuralları (red riskleri)

- **4.2 Minimum işlevsellik**: "yalnızca web sitesini gösteren" uygulamalar reddedilir. Uygulamanın web'den fazlası olmalı:
  - Yerel push bildirimleri (sipariş ve giydirme durumu),
  - Paylaşım menüsü (`@capacitor/share`) ve haptics,
  - Apple ile Giriş, Face ID ile hızlı giriş (isteğe bağlı),
  - Uygulama içi dosyalar (paketli mimari, çevrimdışı açılış),
  - Kamera ile boydan fotoğraf çekme (influencer).
- **4.2.2**: yalnızca katalog/pazarlama içeriği olan uygulamalar reddedilir; sepet, sipariş takibi, iade, influencer paneli ve stüdyo bu kuralı karşılar.
- **2.5.6**: web içeriği WebKit ile gösterilmeli (Capacitor WKWebView kullanır, uyumlu).
- **4.0 Tasarım**: tarayıcı hissi vermemeli: alt sekme çubuğu (Gardırop, Kombinler, Sepet, Hesap), geri hareketleri, yükleme sırasında boş beyaz ekran olmamalı (açılış ekranı #0b0a09).
- **2.1 Uygulama bütünlüğü**: inceleme için çalışan demo hesaplar verilmeli (sitedeki Demo hesapları kullanılabilir) ve ödeme test modunda açıklanmalı.
- **3.1.1**: dijital içerik/abonelik satılırsa (ör. influencer'a ücretli kombin hakkı) IAP gerekir. Bugünkü model (ücretsiz hak, satışla artan) uygundur; ücretli hak satılacaksa yeniden bakılmalı.

## 6. Google Play gereksinimleri

- Hedef API düzeyi: Play'in güncel zorunluluğu (her yıl yükselir; yükleme anında kontrol edin).
- İmzalama: Play App Signing; `assetlinks.json` için Play Console'daki uygulama imza SHA-256'sı kullanılır.
- Veri güvenliği formu, içerik derecelendirmesi anketi, hedef kitle (13+), gizlilik politikası adresi.
- Yeni kişisel geliştirici hesaplarında yayın öncesi kapalı test (12+ test kullanıcısı, 14 gün) şartı olabilir; şirket hesabıyla açılması önerilir.

## 7. Yol haritası

1. **Hazırlık (1 hafta)**: `SITE` sabiti, hesap silme, `/gizlilik` ve `/kvkk` sayfaları, `.well-known` dosyaları, alt sekme çubuğu (yalnızca uygulamada görünür: `Capacitor.isNativePlatform()`).
2. **Capacitor kurulumu (2-3 gün)**: `npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android`, `npx cap init`, `tools/build-app.ps1`, `npx cap add ios android`, ikon ve açılış ekranı (`@capacitor/assets`, kaynak: `icons/icon-512.png`).
3. **Yerel özellikler (1-2 hafta)**: yerel Google + Apple girişi, push (FCM + APNs), paylaşım, derin bağlantılar, kamera izinleri.
4. **Test**: gerçek iPhone (Safari çentikli/adalı model) ve Android (orta segment) cihazlarda; TestFlight ve Play kapalı test.
5. **Mağaza**: Apple Developer Program (yıllık 99 USD, şirket için D-U-N-S numarası), Google Play Console (tek seferlik 25 USD), ekran görüntüleri (6.7" ve 6.5" iPhone, Android telefon), açıklamalar, gizlilik formları, inceleme notu ve demo hesap.

Gerekenler (bilgisayar): iOS derlemesi için **macOS + Xcode** şart (Mac yoksa bulut derleme: Ionic Appflow, Codemagic). Android için Android Studio (Windows'ta çalışır).
