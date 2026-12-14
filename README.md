# Pazaryeri Entegrasyonu

Pazaryeri sipariş Excel dosyalarını yerel makinede parse eden, önizleyen, kaydeden, aratan ve çıktı işlemlerine hazırlayan Next.js uygulaması.

## Teknoloji

- Next.js App Router
- TypeScript
- Prisma + SQLite
- Tailwind CSS
- Vitest
- Modüler pazaryeri adaptörleri

## Kurulum

```powershell
npm install
Copy-Item .env.example .env
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Uygulama varsayılan olarak `http://localhost:3000` adresinde çalışır.

## Mevcut Kapsam

- Trendyol Excel dosyasını otomatik algılama.
- Trendyol başlık satırı ikinci satırda olan dosyaları parse etme.
- Ticimax ürünlü sipariş listesi Excel dosyasını otomatik algılama, siparişleri gruplama ve ürün kalemlerini parse etme.
- Aynı sipariş numarası ve paket numarası altındaki kalemleri tek siparişte gruplama.
- Sipariş önizleme, satıcı notu alanı, PDF/yazdır/e-posta aksiyonlarının UI iskeleti.
- Geçmiş siparişleri arama ve listeleme.
- Çok kullanıcılı ve rollü veri modeli.
- N11, Hepsiburada, İkas, İdeasoft ve T-Soft için adaptör iskeletleri.

## Komutlar

```powershell
npm run dev
npm run build
npm run test
npm run db:push
npm run db:studio
```

## GitHub

Hedef private repo: `sakarpiyon/Pazaryeri-Entegrasyonu`.

```powershell
git init
git add .
git commit -m "İlk proje iskeleti"
gh repo create sakarpiyon/Pazaryeri-Entegrasyonu --private --source . --remote origin --push
```

## Geliştirme İlkeleri

- Tüm kullanıcı iletişimi ve dokümantasyon Türkçe yürütülür.
- Her pazaryeri kendi adaptör dosyasında geliştirilir.
- Ortak UI dili korunur: butonlar, tablolar, tooltipler, tema, başlıklar ve açıklamalar aynı sistemden beslenir.
- Parser, katalog eşleştirme, hesaplama, PDF ve aksiyon log servisleri ayrı tutulur.
- Kişisel veri içeren Excel verileri loglara yazılmaz.

Ticimax katalog dosyanızda göreli ürün veya görsel adresleri varsa kendi mağaza adresinizi TICIMAX_BASE_URL ortam değişkenine yazın.
