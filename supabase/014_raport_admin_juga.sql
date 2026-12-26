-- Jalankan SEKALI di Supabase > SQL Editor, setelah 012_raport_ttd.sql
-- Semester, tahun ajaran, dan nama penanda tangan diubah Admin dan Kepala Sekolah
begin;
drop policy if exists w on raport_periode;
create policy w on raport_periode to authenticated using (my_role() in ('admin','kepsek')) with check (my_role() in ('admin','kepsek'));
drop policy if exists a on raport_ttd;
drop policy if exists r on raport_ttd;
drop policy if exists w on raport_ttd;
create policy a on raport_ttd to authenticated using (manages(group_id)) with check (manages(group_id));
commit;
