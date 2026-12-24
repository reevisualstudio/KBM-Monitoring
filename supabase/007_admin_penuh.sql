-- Jalankan SEKALI di Supabase > SQL Editor (tidak perlu 006 lagi)
begin;

-- Admin bebas mengelola kegiatan dan absensi semua kelompok
drop policy if exists kbm_admin on kegiatan;
create policy kbm_admin on kegiatan for all to authenticated using (my_role()='admin') with check (my_role()='admin');
drop policy if exists kbm_admin on presensi;
create policy kbm_admin on presensi for all to authenticated using (my_role()='admin') with check (my_role()='admin');

-- Ubah materi kegiatan: guru di kelasnya, admin di semua kelas
create or replace function ubah_materi_kegiatan(k text, m uuid) returns void language plpgsql security definer set search_path=public as $$
declare c uuid;
begin
  select class_id into c from kegiatan where id::text=k;
  if c is null or coalesce(my_role() not in ('guru','admin'),true) or not can_class(c) then raise exception 'Tidak berwenang'; end if;
  if m is not null and not exists(select 1 from material_classes x where x.material_id=m and x.class_id=c) then
    raise exception 'Materi ini bukan untuk kelas tersebut'; end if;
  update kegiatan set material_id=m where id::text=k;
end $$;

commit;
