-- Jalankan SEKALI di Supabase > SQL Editor
-- Absensi pengajian muda/i tingkat kelompok, desa, dan daerah
begin;

-- satu daftar murid yang dipakai ketiga tingkat
create table pengajian_anggota(student_id uuid primary key references students on delete cascade);

create table pengajian(
  id uuid primary key default gen_random_uuid(),
  tingkat text not null check (tingkat in ('kelompok','desa','daerah')),
  group_id uuid references groups,
  tanggal date not null,
  check ((tingkat='kelompok')=(group_id is not null)));
create unique index pengajian_sekali on pengajian(tingkat,coalesce(group_id,'00000000-0000-0000-0000-000000000000'::uuid),tanggal);

create table pengajian_hadir(
  pengajian_id uuid not null references pengajian on delete cascade,
  student_id uuid not null references students,
  status char(1) not null check (status in ('H','I','S','A')),
  primary key(pengajian_id,student_id));

alter table pengajian_anggota enable row level security;
alter table pengajian enable row level security;
alter table pengajian_hadir enable row level security;
revoke all on pengajian_anggota,pengajian,pengajian_hadir from anon, authenticated;
grant select,insert,update,delete on pengajian_anggota,pengajian,pengajian_hadir to authenticated, service_role;

-- kepala sekolah hanya mengelola murid kelompoknya, admin semuanya
create policy a on pengajian_anggota to authenticated
  using (manages((select group_id from students where id=student_id)))
  with check (manages((select group_id from students where id=student_id)));

-- jadwal desa dan daerah dipakai bersama; hanya admin yang boleh menghapusnya
create policy r on pengajian for select to authenticated using (my_role() in ('admin','kepsek') and (group_id is null or manages(group_id)));
create policy i on pengajian for insert to authenticated with check (my_role() in ('admin','kepsek') and (group_id is null or manages(group_id)));
create policy d on pengajian for delete to authenticated using (my_role()='admin' or (group_id is not null and manages(group_id)));

create policy a on pengajian_hadir to authenticated
  using (manages((select group_id from students where id=student_id)))
  with check (manages((select group_id from students where id=student_id))
    and exists(select 1 from pengajian p join students s on s.id=student_id where p.id=pengajian_id and (p.group_id is null or p.group_id=s.group_id)));

commit;
