-- Jalankan SEKALI di Supabase > SQL Editor
-- Guru memilih sendiri kelas yang diajar, hanya di kelompoknya
create or replace function atur_kelas_saya(ids uuid[]) returns void language plpgsql security definer set search_path=public as $$
begin
  if my_role() is distinct from 'guru' then raise exception 'Khusus Guru'; end if;
  if exists(select 1 from unnest(ids) i where not exists(select 1 from classes k where k.id=i and k.group_id=my_group())) then
    raise exception 'Kelas tidak ada di kelompok Anda'; end if;
  delete from teacher_classes where teacher_id=auth.uid() and not (class_id=any(coalesce(ids,'{}')));
  insert into teacher_classes(teacher_id,class_id) select auth.uid(),i from unnest(ids) i on conflict (teacher_id,class_id) do nothing;
end $$;
