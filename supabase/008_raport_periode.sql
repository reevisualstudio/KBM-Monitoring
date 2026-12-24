-- Jalankan SEKALI di Supabase > SQL Editor, setelah 004_raport_bantuan.sql
begin;

alter table raport_catatan add column if not exists catatan_materi jsonb not null default '{}';

-- Satu pengaturan semester dan tahun ajaran untuk semua raport
create table raport_periode(
  id smallint primary key default 1 check (id=1),
  tahun text not null check (tahun ~ '^\d{4}/\d{4}$'),
  semester smallint not null check (semester in (1,2)));
alter table raport_periode enable row level security;
revoke all on raport_periode from anon, authenticated;
grant select,insert,update on raport_periode to authenticated, service_role;
create policy r on raport_periode for select to authenticated using (my_role() is not null);
create policy w on raport_periode to authenticated using (my_role() in ('admin','kepsek')) with check (my_role() in ('admin','kepsek'));

commit;
