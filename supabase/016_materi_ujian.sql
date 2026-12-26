-- Jalankan SEKALI di Supabase > SQL Editor, setelah 015_ujian.sql
begin;
-- paket materi bisa khusus satu kelompok (group_id) dan satu kelas; kosong = untuk semua
alter table ujian_paket add column group_id uuid references groups, add column kelas text;
drop policy r on ujian_paket;
create policy r on ujian_paket for select to authenticated
  using (my_role()::text in ('admin','penguji') or (my_role() is not null and (group_id is null or group_id=my_group())));

-- Kepala Sekolah membuat jadwal ujian untuk kelompoknya
create policy k on ujian to authenticated using (manages(group_id))
  with check (manages(group_id) and exists(select 1 from ujian_paket p where p.id=paket_id and (p.group_id is null or p.group_id=ujian.group_id)));
create policy k on ujian_peserta to authenticated
  using (exists(select 1 from ujian u where u.id=ujian_id and manages(u.group_id)))
  with check (exists(select 1 from ujian u join students s on s.group_id=u.group_id where u.id=ujian_id and s.id=student_id and manages(u.group_id)));

create function daftar_penguji() returns table(id uuid,full_name text,username text) language sql stable security definer set search_path=public as $$
  select p.id,p.full_name,p.username from profiles p where p.role::text='penguji' and p.status='approved' and my_role()::text in ('admin','kepsek') order by p.full_name $$;

-- buat atau ubah paket materi. Admin semua paket, Kepala Sekolah hanya paket kelompoknya
create function simpan_paket(pid int, pnama text, ptarget text, pgroup uuid, pkelas text, butir text[]) returns int
language plpgsql security definer set search_path=public as $$
declare g uuid; baru int:=pid; n int:=coalesce(array_length(butir,1),0);
begin
  if coalesce(my_role()::text not in ('admin','kepsek'),true) then raise exception 'Tidak berwenang'; end if;
  if my_role()::text='kepsek' then pgroup:=my_group(); end if;
  if n=0 or coalesce(trim(pnama),'')='' then raise exception 'Nama paket dan materi wajib diisi'; end if;
  if pid is null then
    lock table ujian_paket in exclusive mode;
    select coalesce(max(id),0)+1 into baru from ujian_paket;
    insert into ujian_paket(id,nama,target,group_id,kelas) values(baru,trim(pnama),coalesce(ptarget,''),pgroup,nullif(pkelas,''));
  else
    select group_id into g from ujian_paket where id=pid;
    if not found or (my_role()::text='kepsek' and g is distinct from my_group()) then raise exception 'Paket ini hanya bisa diubah Admin. Gunakan Salin'; end if;
    update ujian_paket set nama=trim(pnama),target=coalesce(ptarget,''),group_id=pgroup,kelas=nullif(pkelas,'') where id=pid;
  end if;
  if exists(select 1 from ujian where paket_id=baru) then
    -- sudah dipakai ujian: hanya boleh ganti nama materi, supaya nilai lama tidak berubah arti
    if n<>(select count(*) from ujian_butir where paket_id=baru) then raise exception 'Paket sudah dipakai ujian, jumlah materi tidak bisa diubah. Gunakan Salin'; end if;
    update ujian_butir set nama=butir[urutan] where paket_id=baru;
  else
    delete from ujian_butir where paket_id=baru;
    insert into ujian_butir(paket_id,urutan,nama) select baru,i,butir[i] from generate_series(1,n) i;
  end if;
  return baru;
end $$;
create function hapus_paket(pid int) returns void language plpgsql security definer set search_path=public as $$
begin
  if coalesce(my_role()::text not in ('admin','kepsek'),true) or (my_role()::text='kepsek' and (select group_id from ujian_paket where id=pid) is distinct from my_group()) then
    raise exception 'Tidak berwenang'; end if;
  if exists(select 1 from ujian where paket_id=pid) then raise exception 'Paket sudah dipakai ujian, tidak bisa dihapus'; end if;
  delete from ujian_butir where paket_id=pid; delete from ujian_paket where id=pid;
end $$;
commit;
