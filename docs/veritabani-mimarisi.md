# Veritabanı Mimarisi

## Ana Modeller

- `User`: kullanıcı, rol ve aktiflik bilgisi.
- `Marketplace`: Trendyol, N11, Hepsiburada, Ticimax, İkas, İdeasoft ve T-Soft.
- `UploadedFile`: yüklenen Excel dosyasının adı, hash'i, boyutu, platformu ve parse durumu.
- `Order`: sipariş üst bilgileri, müşteri, adresler, tarihler ve satıcı notu.
- `OrderItem`: ürün kodu, barkod, ad, miktar, fiyat, indirim, KDV ve net tutar.
- `OrderTotals`: ara toplam, indirim, komisyon, KDV matrahı, KDV tutarı ve genel toplam.
- `ProductCatalog`: platform bazlı yüklenen ürün listesi.
- `Product`: ürün kodu, barkod, ad, satış URL'si, görsel URL'si, fiyat ve KDV oranı.
- `ProductMatchNote`: katalog ve sipariş farklarından oluşan kullanıcı uyarıları.
- `OrderActionLog`: önizleme, PDF, yazdırma, e-posta ve not güncelleme kayıtları.

## İndeksler

Arama ve filtreleme için sipariş numarası, müşteri adı, sipariş tarihi, teslim tarihi, ürün kodu, barkod ve ürün adı indekslenir.

## Tekillik

Sipariş tekilliği `marketplaceId + orderNumber + packageNumber` ile sağlanır. Ürün tekilliği `marketplaceId + productCode` ile sağlanır.

## KDV Politikası

Öncelik ürün kataloğundaki KDV oranıdır. Üründe KDV yoksa firma varsayılan KDV oranı kullanılır.
