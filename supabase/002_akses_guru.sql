-- Jalankan SEKALI di Supabase > SQL Editor, setelah 001_schema.sql
begin;

-- Boleh melihat siswa: pengelola kelompok, atau guru dari kelas aktif siswa tersebut
create function can_student(s uuid, g uuid) returns boolean language sql stable security definer set search_path=public as $$
 select manages(g) or exists(select 1 from class_students cs where cs.student_id=s and cs.end_date is null and can_class(cs.class_id)) $$;

drop policy r on students;
create policy r on students for select to authenticated using (can_student(id,group_id));

-- Guru hanya membaca anggota kelasnya. Menambah/mengeluarkan hanya Admin/Kepala Sekolah,
-- supaya guru tidak bisa memasukkan siswa lain ke kelasnya sendiri.
drop policy a on class_students;
create policy r on class_students for select to authenticated using (can_class(class_id));
create policy w on class_students to authenticated using (manages(group_id)) with check (manages(group_id));

-- Nama guru sebuah kelas, hanya untuk yang berhak atas kelas itu
create function guru_kelas(c uuid) returns table(full_name text) language sql stable security definer set search_path=public as $$
 select p.full_name from teacher_classes t join profiles p on p.id=t.teacher_id
 where t.class_id=c and can_class(c) and p.status='approved' order by p.full_name $$;

commit;
