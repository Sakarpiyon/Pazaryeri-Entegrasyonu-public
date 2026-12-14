# AGENTS

Bu projede tüm ajanlar kullanıcıyla Türkçe konuşur ve Türkçe dokümantasyon üretir.

## Genel Kurallar

- Kod modüler tutulur; tüm pazaryerleri tek parser dosyasına eklenmez.
- Her pazaryeri kendi adaptöründe geliştirilir.
- Ortak servisler parser dosyalarına gömülmez.
- UI bileşenleri tekrar kullanılabilir olmalıdır.
- Light/dark tema, buton dili, tablo dili, tooltipler, başlıklar ve açıklamalar ortak tasarım sisteminden beslenir.
- Kişisel veri loglanmaz.
- Her davranış değişikliği için test eklenir veya mevcut test güncellenir.

## Alt Ajan Görevleri

- `analiz-ajani`: Excel formatlarını, başlıkları, veri kalitesini ve edge case'leri inceler.
- `backend-ajani`: Prisma, parser servisleri, API/server action ve veri bütünlüğünü geliştirir.
- `frontend-ajani`: modern, minimal, operasyon odaklı UI bileşenlerini geliştirir.
- `dokumantasyon-ajani`: README, teknik doküman, ihtiyaç analizi ve karar kayıtlarını günceller.
- `test-ajani`: parser, katalog eşleştirme, hesaplama, rol ve UI kabul testlerini hazırlar.

## Pazaryeri Genişletme

Yeni pazaryeri eklenirken önce adaptör sözleşmesi uygulanır. `detect`, `mapColumns`, `validate` ve `parseOrders` tamamlanmadan UI'a özel geçici mantık eklenmez.
