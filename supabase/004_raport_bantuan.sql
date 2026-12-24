-- Jalankan SEKALI di Supabase > SQL Editor
begin;

-- Akhlak dan catatan raport, satu baris per murid per semester
create table raport_catatan(
  student_id uuid not null references students on delete cascade,
  tahun text not null,
  semester smallint not null check (semester in (1,2)),
  akhlak text check (akhlak in ('A','B','C','D')),
  catatan text,
  primary key(student_id,tahun,semester));
alter table raport_catatan enable row level security;
revoke all on raport_catatan from anon, authenticated;
grant select,insert,update,delete on raport_catatan to authenticated, service_role;
create policy a on raport_catatan to authenticated
  using (manages((select group_id from students where id=student_id)))
  with check (manages((select group_id from students where id=student_id)));

-- Admin menghapus pesan bantuan yang sudah dijawab
create or replace function hapus_bantuan(b text) returns void language plpgsql security definer set search_path=public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'Hanya Admin'; end if;
  delete from bantuan where id::text=b and balasan is not null;
  if not found then raise exception 'Pesan tidak ditemukan atau belum dijawab'; end if;
end $$;

-- Tempat foto profil: setiap akun hanya bisa mengelola foldernya sendiri
insert into storage.buckets(id,name,public) values ('foto','foto',false) on conflict (id) do nothing;
drop policy if exists kbm_foto_sendiri on storage.objects;
create policy kbm_foto_sendiri on storage.objects for all to authenticated
  using (bucket_id='foto' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='foto' and (storage.foldername(name))[1]=auth.uid()::text);

commit;
