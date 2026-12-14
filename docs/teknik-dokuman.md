# Teknik Doküman

## Mimari

Uygulama Next.js App Router üzerinde çalışır. Excel parse işlemleri sunucu tarafında yapılır. Prisma SQLite veritabanına sipariş, kalem, katalog, kullanıcı ve aksiyon log kayıtları yazılır.

## Modüller

- `src/lib/orders/adapters`: pazaryeri bazlı parser adaptörleri.
- `src/lib/orders/parser.ts`: dosyadan workbook okuma, pazaryeri algılama ve ilgili adaptörü çağırma.
- `src/lib/orders/calculations.ts`: toplam, KDV matrahı ve KDV tutarı hesapları.
- `src/lib/products/catalog.ts`: ürün katalog eşleştirme ve fark notu üretimi.
- `src/lib/products/adapters`: platform bazlı ürün katalog Excel parser adaptörleri.
- `src/lib/actions`: server action katmanı.
- `src/components`: ortak UI ve ekran bileşenleri.

## Adaptör Sözleşmesi

Her pazaryeri adaptörü şu fonksiyonları sağlar:

- `detect`: workbook yapısından pazaryerini algılar.
- `mapColumns`: başlıkları kolon indekslerine çevirir.
- `validate`: eksik veya hatalı yapı için uyarı üretir.
- `parseOrders`: satırları normalize sipariş modeline dönüştürür.

Merkez parser tüm pazaryeri parse kodlarını tek dosyada toplamaz. Önce hafif başlık analiziyle platform tespit edilir, ardından yalnızca ilgili pazaryerinin adaptör modülü yüklenip çalıştırılır.

## Yükleme Onay Akışı

Sipariş ve katalog Excel dosyaları doğrudan veritabanına yazılmaz. Önce dosya analiz edilir, platform ve aktarılacak kayıt sayısı kullanıcıya uygulama içi modal ile gösterilir. Mevcut kayıtlar varsa kullanıcı `Üzerine Yaz ve Güncelle` veya `Vazgeç` kararını verir.

## Trendyol Formatı

Trendyol dosyasında ilk satır müşteri verisi uyarısıdır. İkinci satır başlık satırıdır. Üçüncü satırdan itibaren her satır bir sipariş kalemidir. Aynı `Sipariş Numarası` ve `Paket No` değerine sahip satırlar tek sipariş altında gruplanır.

## Ticimax Formatı

Ticimax ürünlü sipariş dosyasında `model` sayfasının ilk satırı başlık satırıdır. Sonraki her satır bir sipariş kalemidir. Aynı `Sipariş No` ve `Sipariş ID` değerine sahip satırlar tek sipariş altında gruplanır. Sipariş üst bilgileri ilk satırdan, ürün kalemleri `Ürün Adı`, `Stok Kodu`, `Marka`, `Barkod`, `Adet`, `Tutar`, `Ürün KDV Oranı` ve `Adetli Tutar` kolonlarından normalize edilir.

## Katalog Formatları

Trendyol katalog dosyasında `Ürünler` sayfasındaki ürün kodu, barkod, ad, satış fiyatı, KDV, görsel ve Trendyol linki kolonları okunur. Ticimax katalog anahtar dosyasında `Sorgu Url` ve `Hedef ID` kolonları ürün URL ve ürün kodu için kullanılır; fiyat, KDV ve görsel alanları bu dosyada bulunmadığı için boş bırakılır.

## Platform Grupları

Filtre ve platform listeleri önce pazaryerlerini, sonra e-ticaret platformlarını gösterir. Her grup kendi içinde Türkçe alfabetik sırayla listelenir.

## UI Yaklaşımı

Arayüz modern, minimal ve operasyon odaklıdır. Ortak bileşen dili kullanılır. Light/dark tema CSS değişkenleriyle desteklenir. Yoğun veri tabloları yatay kaydırma ve stabil kolon yapısıyla gösterilir.

## ERP Hazırlığı

ERP entegrasyonu parser veya UI içine gömülmeyecek. İleride ayrı `integrations/erp` katmanı üzerinden sipariş aktarımı, durum senkronizasyonu ve hata takibi eklenecek.
