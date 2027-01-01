# Video senaryosu (brief)

Linkten dört sahnelik video senaryosu yazar. Ücretsiz. Adresi script.seekerz.app olacak.

Yol: link, iki soru, ad ve e-posta, senaryo. Testten gelen kişiye yalnız iki soru sorulur. Senaryonun altındaki "davet iste" Seekerz'in kapısına gider; adreste yalnız kaydın numarası durur, kişisel bilgi bulunmaz.

## Sayfa

`public/`: `tr.html` ve `en.html` giriş ekranı. `arac.js` soru akışı ve `arac.css` görünüm, iki araçta da aynı dosya. Sorular ve sonuç ekranı `sayfa.js`, linkler ve izin cümlesi `config.js` içinde. Yazı tipi Plus Jakarta Sans (`yazi/`, açık lisans).

Dil: linkte `?lang=tr` ya da `?lang=en` varsa o, yoksa Türkiye'den gelene Türkçe, kalana İngilizce. Sayfada çerez ve ölçüm yok.

`api/`: istem, form denetimi, kayıt ve Claude çağrısı. `api/_lib/` iki araçta da aynı. `db/kurulum.sql` iki araç için bir kez çalıştırılır.

## Vercel ayarları

| Ad | Nereden |
|---|---|
| `ANTHROPIC_API_KEY` | platform.claude.com |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Seekerz'in Supabase projesi |
| `TOOL_DB_TOKEN` | `db/kurulum.sql` çalışınca en altta görünür |

Biri eksikse araç kapalı kalır ve ziyaretçiye söyler.

Kayıtlar Supabase'de `arac_basvurulari` tablosunda. `kullanim` sütunu her kullanımın token sayısını tutar. Günlük sınırlar `arac_ayarlari` tablosunda (kişi başı 3, araç başı 40).

Test: `npm test` (paket kurulumu gerekmez, gerçek servislere gitmez).
