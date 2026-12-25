-- Jalankan SEKALI di Supabase > SQL Editor
-- Guru mengubah materi kegiatan di kelas yang diajarnya
create or replace function ubah_materi_kegiatan(k text, m uuid) returns void language plpgsql security definer set search_path=public as $$
declare c uuid;
begin
  select class_id into c from kegiatan where id::text=k;
  if c is null or my_role() is distinct from 'guru' or not can_class(c) then raise exception 'Tidak berwenang'; end if;
  if m is not null and not exists(select 1 from material_classes x where x.material_id=m and x.class_id=c) then
    raise exception 'Materi ini bukan untuk kelas tersebut'; end if;
  update kegiatan set material_id=m where id::text=k;
end $$;
