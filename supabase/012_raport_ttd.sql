-- Jalankan SEKALI di Supabase > SQL Editor
-- Nama penanda tangan raport: id = kelompok (PJP) atau kelas (Wali Kelas)
begin;
create table raport_ttd(id uuid primary key, group_id uuid not null references groups on delete cascade, nama text not null);
alter table raport_ttd enable row level security;
revoke all on raport_ttd from anon, authenticated;
grant select,insert,update,delete on raport_ttd to authenticated, service_role;
create policy a on raport_ttd to authenticated using (manages(group_id)) with check (manages(group_id));
commit;
