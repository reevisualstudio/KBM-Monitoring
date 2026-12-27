-- Jalankan SEKALI di Supabase > SQL Editor: peran Owner dan aturan Admin
begin;
-- Owner = akun admin bertanda owner. Tanda ini tidak bisa diubah dari aplikasi
alter table profiles add column if not exists owner boolean not null default false;
create or replace function saya_owner() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from profiles where id=auth.uid() and owner and status='approved') $$;

-- Akun admin hanya terlihat oleh dirinya sendiri dan Owner
drop policy if exists sembunyi_admin on profiles;
create policy sembunyi_admin on profiles as restrictive for select to authenticated
  using (role::text<>'admin' or id=auth.uid() or saya_owner());

-- Bantuan: semua akun mengirim dan melihat pesannya sendiri, hanya Owner membaca semua dan membalas
do $$ declare kol text; p record; begin
  select a.attname into kol from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
   where c.conrelid='bantuan'::regclass and c.contype='f' and c.confrelid='profiles'::regclass limit 1;
  if kol is null then raise exception 'Kolom pengirim pada tabel bantuan tidak ditemukan'; end if;
  for p in select policyname from pg_policies where schemaname='public' and tablename='bantuan' loop
    execute format('drop policy %I on bantuan',p.policyname); end loop;
  execute 'alter table bantuan enable row level security';
  execute format('create policy kirim on bantuan for insert to authenticated with check (%I=auth.uid() and balasan is null)',kol);
  execute format('create policy lihat on bantuan for select to authenticated using (%I=auth.uid() or saya_owner())',kol);
  execute 'create policy balas on bantuan for update to authenticated using (saya_owner()) with check (saya_owner())';
end $$;
grant select,insert,update on bantuan to authenticated;

create or replace function hapus_bantuan(b text) returns void language plpgsql security definer set search_path=public as $$
begin
  if not saya_owner() then raise exception 'Hanya Owner'; end if;
  delete from bantuan where id::text=b and balasan is not null;
  if not found then raise exception 'Pesan tidak ditemukan atau belum dijawab'; end if;
end $$;

-- Setelan (penyimpanan dan ping) hanya Owner
do $$ begin
  if to_regclass('ping_log') is not null then
    drop policy if exists r on ping_log;
    create policy r on ping_log for select to authenticated using (saya_owner());
  end if;
end $$;
create or replace function info_penyimpanan() returns json language plpgsql security definer set search_path=public as $$
begin
  if not saya_owner() then raise exception 'Hanya Owner'; end if;
  return json_build_object('database',pg_database_size(current_database()),
    'file',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects));
end $$;
commit;
