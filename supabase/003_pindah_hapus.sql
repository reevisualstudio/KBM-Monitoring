-- Jalankan SEKALI di Supabase > SQL Editor, setelah 002_akses_guru.sql
begin;

create function pindah_siswa(ids uuid[], tujuan uuid) returns void language plpgsql security definer set search_path=public as $$
declare g uuid;
begin
  select group_id into g from classes where id=tujuan;
  if g is null or not manages(g) then raise exception 'Tidak berwenang'; end if;
  if exists(select 1 from unnest(ids) i left join students s on s.id=i and s.group_id=g where s.id is null) then
    raise exception 'Murid tidak ditemukan di kelompok ini'; end if;
  update class_students set end_date=current_date where student_id=any(ids) and end_date is null and class_id<>tujuan;
  insert into class_students(group_id,class_id,student_id)
    select g,tujuan,x.i from (select distinct unnest(ids) i) x
    where not exists(select 1 from class_students c where c.student_id=x.i and c.end_date is null);
end $$;

-- Murid yang sudah punya absen, nilai, atau rapor tidak bisa dihapus (seluruh proses dibatalkan)
create function hapus_siswa(s uuid) returns void language plpgsql security definer set search_path=public as $$
declare g uuid;
begin
  select group_id into g from students where id=s;
  if g is null or not manages(g) then raise exception 'Tidak berwenang'; end if;
  delete from class_students where student_id=s;
  delete from students where id=s;
end $$;

commit;
