-- Seekerz araçları (audit + brief): form kaydı ve kullanım sınırı.
-- Supabase > SQL Editor'da bir kez çalıştır. En altta TOOL_DB_TOKEN değerini gösterir;
-- onu Vercel'de iki aracın ayarlarına da ekle. Tekrar çalıştırırsan kayıtlar durur, değer yenilenir.

create table if not exists public.arac_basvurulari (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  tool text not null check (tool in ('audit', 'brief')),
  name text not null,
  email text not null,
  link text not null,
  domain text not null,
  lang text not null default 'tr',
  eposta_izni boolean not null default false,
  eposta_izni_metni text,
  options jsonb not null default '{}',
  ip_hash text not null,
  durum text not null default 'basladi' check (durum in ('basladi', 'tamam', 'okunamadi', 'hata')),
  sonuc jsonb,
  kullanim jsonb
);
-- kaynak: senaryo bir testten geldiyse o testin numarası. kapi_at: senaryoyla Seekerz'e davet istendiği an.
alter table public.arac_basvurulari add column if not exists kaynak uuid;
alter table public.arac_basvurulari add column if not exists kapi_at timestamptz;
create index if not exists arac_basvurulari_gun on public.arac_basvurulari (tool, created_at desc);

-- Sınırları buradan değiştirebilirsin: Table Editor > arac_ayarlari.
create table if not exists public.arac_ayarlari (
  id int primary key check (id = 1),
  token_hash bytea not null,
  kisi_gunluk int not null default 3,
  arac_gunluk int not null default 40
);

-- Tablolar dışarıya kapalı; araçlar yalnızca aşağıdaki iki fonksiyonu kullanır.
alter table public.arac_basvurulari enable row level security;
alter table public.arac_ayarlari enable row level security;
revoke all on public.arac_basvurulari, public.arac_ayarlari from public, anon, authenticated;
-- Seekerz sitesi senaryoyu davet isteğine ekler ve e-posta izinlerini listeler; bunun için yalnızca okur ve kapi_at yazar.
grant select, update (kapi_at) on public.arac_basvurulari to service_role;
-- Araçtan gelen e-posta izinleri de sitenin izin listesinde işaretlenebilsin.
do $$ begin
  if to_regclass('public.iys_records') is not null then
    alter table public.iys_records drop constraint if exists iys_records_src_check;
    alter table public.iys_records add constraint iys_records_src_check check (src in ('door', 'lead', 'account', 'tool'));
  end if;
end $$;

create or replace function public.arac_baslat(p_token text, p_kayit jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.arac_ayarlari;
  v_tool text := p_kayit->>'tool';
  v_kisi int;
  v_kisi_tum int;
  v_gun int;
  v_id uuid;
  v_kaynak uuid := (p_kayit->>'from')::uuid;
  v_ad text := p_kayit->>'name';
  v_mail text := p_kayit->>'email';
  v_fikir jsonb;
begin
  select * into a from public.arac_ayarlari where id = 1;
  if a.token_hash is null or p_token is null or sha256(convert_to(p_token, 'UTF8')) <> a.token_hash then
    raise exception 'yetkisiz' using errcode = '42501';
  end if;

  -- Testten gelen: ad, e-posta ve ilk fikir son 24 saatteki tamamlanmış testin kaydından alınır.
  if v_kaynak is not null then
    select name, email, sonuc->'fikirler'->0 into v_ad, v_mail, v_fikir from public.arac_basvurulari
      where id = v_kaynak and tool = 'audit' and durum = 'tamam' and created_at > now() - interval '24 hours';
    if not found then return jsonb_build_object('yok', true); end if;
  end if;

  -- Aynı anda gelen istekler sınırı aşamasın.
  perform pg_advisory_xact_lock(hashtext('arac_' || v_tool));

  select count(*) into v_gun from public.arac_basvurulari
    where tool = v_tool and created_at > now() - interval '24 hours';
  if v_gun >= a.arac_gunluk then return jsonb_build_object('limit', 'gun'); end if;

  -- Sonuç alamadığı denemeler hakkından düşmez, ama onların da bir üst sınırı var.
  select count(*) filter (where durum in ('basladi', 'tamam')), count(*) into v_kisi, v_kisi_tum
    from public.arac_basvurulari
    where tool = v_tool and created_at > now() - interval '24 hours'
      and (ip_hash = p_kayit->>'ip_hash' or email = v_mail);
  if v_kisi >= a.kisi_gunluk or v_kisi_tum >= a.kisi_gunluk * 2 then
    return jsonb_build_object('limit', 'kisi');
  end if;

  insert into public.arac_basvurulari
    (tool, name, email, link, domain, lang, eposta_izni, eposta_izni_metni, options, ip_hash, kaynak)
  values
    (v_tool, v_ad, v_mail, p_kayit->>'link', p_kayit->>'domain',
     coalesce(p_kayit->>'lang', 'tr'), coalesce((p_kayit->>'consent')::boolean, false),
     p_kayit->>'consent_text', coalesce(p_kayit->'options', '{}'), p_kayit->>'ip_hash', v_kaynak)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'fikir', v_fikir);
end $$;

create or replace function public.arac_bitir(p_token text, p_id uuid, p_durum text, p_sonuc jsonb, p_kullanim jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_hash bytea;
begin
  select token_hash into v_hash from public.arac_ayarlari where id = 1;
  if v_hash is null or p_token is null or sha256(convert_to(p_token, 'UTF8')) <> v_hash then
    raise exception 'yetkisiz' using errcode = '42501';
  end if;
  update public.arac_basvurulari
    set durum = p_durum, sonuc = p_sonuc, kullanim = p_kullanim, finished_at = now()
    where id = p_id and durum = 'basladi';
  return found;
end $$;

revoke all on function public.arac_baslat(text, jsonb) from public, authenticated;
revoke all on function public.arac_bitir(text, uuid, text, jsonb, jsonb) from public, authenticated;
grant execute on function public.arac_baslat(text, jsonb) to anon;
grant execute on function public.arac_bitir(text, uuid, text, jsonb, jsonb) to anon;

-- Bu değeri Vercel'e ekle ve başka yere yazma.
with t as (
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as token
), k as (
  insert into public.arac_ayarlari (id, token_hash)
  select 1, sha256(convert_to(token, 'UTF8')) from t
  on conflict (id) do update set token_hash = excluded.token_hash
  returning id
)
select t.token as "TOOL_DB_TOKEN" from t, k;
