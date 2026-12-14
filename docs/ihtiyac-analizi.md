# İhtiyaç Analizi

## Amaç

Kullanıcı, pazaryerlerinden aldığı sipariş Excel dosyalarını yerel web paneline yükleyerek siparişleri standart forma dönüştürmek, kontrol etmek, arşivlemek ve çıktı/gönderim işlemlerini tekrarlanabilir hale getirmek ister.

## Kullanıcı Rolleri

- Admin: kullanıcı, katalog, varsayılan KDV ve sistem ayarlarını yönetir.
- Operatör: sipariş dosyası yükler, önizleme yapar, satıcı notu ekler, çıktı alır.
- Görüntüleyici: geçmiş siparişleri arar ve önizler.

## Ana İş Akışları

- Sipariş dosyası yükleme: dosya seçme veya sürükle-bırak ile Excel yüklenir, platform algılanır, siparişler parse edilir.
- Sipariş önizleme: platform, sipariş numarası, tarihler, müşteri, adresler, kalemler, toplamlar ve satıcı notu gösterilir.
- Geçmiş sipariş: sipariş numarası, platform, tarih, müşteri ve ürün bilgisiyle arama yapılır.
- Ürün katalog yükleme: platform bazlı ürün kodu, ürün adı, satış URL'si, fiyat ve KDV bilgisi saklanır.
- Kontrol notları: sipariş kalemi ile katalog arasında fiyat veya açıklama farkı varsa kullanıcıya uyarı üretilir.

## Kapsam

İlk sürümde Trendyol tam çalışır. Ticimax ürünlü sipariş listesi de sipariş üst bilgileri ve ürün kalemleriyle parse edilir. N11, Hepsiburada, İkas, İdeasoft ve T-Soft adaptör mimarisinde yer alır, gerçek dosya formatları geldikçe tamamlanır.

## Kapsam Dışı

- SMTP ile uygulama içi e-posta gönderimi.
- ERP'ye gerçek zamanlı entegrasyon.
- Çok firma/tenant yapısı.
