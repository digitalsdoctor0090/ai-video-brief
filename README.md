# AI video scripti (brief)

Bir marka linkinden ücretsiz AI video scripti yazan sayfa, Türkçe ve İngilizce (`/en`). Seekerz'a giriş kapısı.

- `public/`: sayfa. Fiyat ve linkler `public/config.js` içinde.
- `api/brief.js`: istem. `api/_lib/`: form denetimi, kayıt, Claude çağrısı (audit aracıyla aynı).
- `db/kurulum.sql`: kayıt tablosu ve günlük sınırlar. Audit ve brief için bir kez çalıştırılır.

## Vercel ayarları

| Ad | Nereden |
|---|---|
| `ANTHROPIC_API_KEY` | platform.claude.com |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | zaten ekli |
| `TOOL_DB_TOKEN` | `db/kurulum.sql` çalışınca en altta görünür |

Biri eksikse araç kapalı kalır ve ziyaretçiye söyler.

Kayıtlar Supabase'de `arac_basvurulari` tablosunda. `kullanim` sütunu her testin token sayısını tutar. Günlük sınırlar `arac_ayarlari` tablosunda (kişi başı 3, araç başı 40).

Test: `npm test` (paket kurulumu gerekmez, gerçek servislere gitmez).
