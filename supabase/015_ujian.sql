-- Jalankan SEKALI di Supabase > SQL Editor: akun Penguji dan ujian (evaluasi pembelajaran)
alter type user_role add value if not exists 'penguji';

-- akun penguji tidak terikat kelompok
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid='profiles'::regclass and contype='c' and pg_get_constraintdef(oid) like '%group_id%' loop
    execute format('alter table profiles drop constraint %I',c); end loop; end $$;
alter table profiles add constraint profiles_kelompok check (role::text in ('admin','penguji') or group_id is not null);

create table ujian_paket(id int primary key, nama text not null, target text not null default '');
create table ujian_butir(id int generated always as identity primary key, paket_id int not null references ujian_paket, urutan int not null, nama text not null);
create table ujian(
  id uuid primary key default gen_random_uuid(), paket_id int not null references ujian_paket,
  group_id uuid not null references groups, kelas text not null, penguji_id uuid not null references profiles,
  lokasi text, waktu timestamptz not null, durasi int check (durasi>0));
create table ujian_peserta(
  ujian_id uuid not null references ujian on delete cascade, student_id uuid not null references students,
  klasifikasi text, keterangan text, primary key(ujian_id,student_id));
create table ujian_nilai(
  ujian_id uuid not null, student_id uuid not null, butir_id int not null references ujian_butir,
  nilai smallint not null check (nilai between 0 and 4), primary key(ujian_id,student_id,butir_id),
  foreign key(ujian_id,student_id) references ujian_peserta on delete cascade);

-- isi: admin dan penguji yang ditugaskan. lihat: ditambah kepala sekolah kelompoknya
create function boleh_isi(u uuid) returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(my_role()::text='admin' or exists(select 1 from ujian where id=u and penguji_id=auth.uid() and my_role()::text='penguji'),false) $$;
create function boleh_lihat(u uuid) returns boolean language sql stable security definer set search_path=public as $$
  select boleh_isi(u) or exists(select 1 from ujian where id=u and manages(group_id)) $$;

alter table ujian_paket enable row level security;
alter table ujian_butir enable row level security;
alter table ujian enable row level security;
alter table ujian_peserta enable row level security;
alter table ujian_nilai enable row level security;
revoke all on ujian_paket,ujian_butir,ujian,ujian_peserta,ujian_nilai from anon, authenticated;
grant select on ujian_paket,ujian_butir to authenticated;
grant select,insert,update,delete on ujian,ujian_peserta,ujian_nilai to authenticated;
grant select,insert,update,delete on ujian_paket,ujian_butir,ujian,ujian_peserta,ujian_nilai to service_role;

create policy r on ujian_paket for select to authenticated using (my_role() is not null);
create policy r on ujian_butir for select to authenticated using (my_role() is not null);
create policy a on ujian to authenticated using (my_role()::text='admin') with check (my_role()::text='admin');
create policy r on ujian for select to authenticated using (boleh_lihat(id));
create policy r on ujian_peserta for select to authenticated using (boleh_lihat(ujian_id));
create policy a on ujian_peserta to authenticated using (my_role()::text='admin') with check (my_role()::text='admin');
create policy u on ujian_peserta for update to authenticated using (boleh_isi(ujian_id)) with check (boleh_isi(ujian_id));
create policy r on ujian_nilai for select to authenticated using (boleh_lihat(ujian_id));
create policy w on ujian_nilai to authenticated using (boleh_isi(ujian_id)) with check (boleh_isi(ujian_id)
  and exists(select 1 from ujian u join ujian_butir b on b.paket_id=u.paket_id where u.id=ujian_id and b.id=butir_id));

-- daftar jadwal beserta progres; penguji tidak perlu akses ke data kelompok dan siswa lain
create function ujian_daftar() returns table(id uuid,paket_id int,paket text,kelas text,kelompok text,penguji_id uuid,penguji text,lokasi text,waktu timestamptz,durasi int,total bigint,sudah bigint)
language sql stable security definer set search_path=public as $$
  select u.id,u.paket_id,k.nama,u.kelas,g.name,u.penguji_id,p.full_name,u.lokasi,u.waktu,u.durasi,
    (select count(*) from ujian_peserta x where x.ujian_id=u.id),
    (select count(*) from ujian_peserta x where x.ujian_id=u.id and
      (select count(*) from ujian_nilai n where n.ujian_id=u.id and n.student_id=x.student_id)>=(select count(*) from ujian_butir b where b.paket_id=u.paket_id))
  from ujian u join ujian_paket k on k.id=u.paket_id join groups g on g.id=u.group_id join profiles p on p.id=u.penguji_id
  where boleh_lihat(u.id) order by u.waktu desc $$;
create function ujian_murid(u uuid) returns table(student_id uuid,nama text,klasifikasi text,keterangan text)
language sql stable security definer set search_path=public as $$
  select x.student_id,s.full_name,x.klasifikasi,x.keterangan from ujian_peserta x join students s on s.id=x.student_id
  where x.ujian_id=u and boleh_lihat(u) order by s.full_name $$;

insert into ujian_paket(id,nama,target) values
(1,'PAUD 1',''),
(2,'PAUD 2',''),
(3,'CABERAWIT 1',''),
(4,'CABERAWIT 2',''),
(5,'CABERAWIT 3',''),
(6,'CABERAWIT 4',''),
(7,'CABERAWIT 5',''),
(8,'CABERAWIT 6',''),
(9,'PRAREMAJA 1','Al-Quran: Juz 21, Al-ankabut ayat 45 s/d Al-ahzab ayat 31
Al-Quran: Juz 27 (10 hal awal) Ad-dzariat ayat 31 s/d Ar-rohman ayat 16
Al-Hadist: K. Sholah hal 1 - 75'),
(10,'PRAREMAJA 2','Al-Quran: Juz 23, Yasin ayat 22 s/d Az-Zumar ayat 31
Al-Quran: Juz 28 (10 Hal Awal), Al-Mujadalah ayat 1 s/d As-Shoff ayat 5
Al-Hadist: K. Adab 96 Halaman'),
(11,'PRAREMAJA 3','Al-Quran: Juz 25, Fussilat ayat 47 s/d Al-Ahqof 37
Al-Quran: Juz 29 (10 Hal Awal), Al-Mulk Ayat 1 s/d Nuh Ayat 28
Al-Hadist: K.Jannah Wannar 83 Halaman'),
(12,'REMAJA 1','Al-Quran: Juz 9 - 10, Al-Akrof 88 s/d At-Taubah Ayat 93
Al-Hadist: K.Janaiz 78 Halaman
Al-Hadist: K.Soum 98 Halaman'),
(13,'REMAJA 2','Al-Quran: Juz 13 - 14, Yusuf Ayat 53 s/d An-Nahl Ayat 128
Al-Hadist: K.Ahkam 124 Halaman'),
(14,'REMAJA 3','Al-Quran: Juz 17 - 18, Al-Anbiya'' Ayat 1 s/d Al-Furqon Ayat 20
Al-Hadist: H.Khutbah 331 Halaman'),
(15,'PRANIKAH 1','Al-Quran: Juz 1, Al-fatihah Ayat 1 s/d Al-Baqoroh Ayat 141
Al-Hadist: K.Toharoh 149 Halaman
Al-Hadist: Ibnu Majah 1'),
(16,'PRANIKAH 2','Al-Quran: Juz 3 Al-Baqoroh Ayat 253 s/d Ali-Imron Ayat 91
Al-Hadist: K.Manasik Haji 113 Halaman
Al-Hadist: Ibnu Majah 2'),
(17,'PRANIKAH 3','Al-Quran: Juz 5 An-Nisa'' Ayat 24 s/d An-Nisa'' Ayat 147
Al-Hadist: K.Zakat 80 Halaman
Al-Hadist: Ibnu Majah 3'),
(18,'PRANIKAH 4','Al-Quran: Juz 7 Al-Maidah Ayat 83 s/d Al-An''am Ayat 110
Al-Hadist: Kanzil umal Halaman 61 - 116
Al-Hadist: Ibnu Majah 4');
insert into ujian_butir(paket_id,urutan,nama) values
(1,1,'Melafalkan Huruf Hijaiah dan 2 Huruf Berharakat Fathah'),
(1,2,'Menulis Huruf Tunggal Hijaiah dan Angka Arab'),
(1,3,'Praktek Wudlu Beserta Doa Sebelum dan Sesudah'),
(1,4,'Asmaul Husna: 1 s/d 5'),
(1,5,'Surat: Al - Fatihah'),
(1,6,'Hafalan Doa: Kedua Orang Tua'),
(1,7,'Akan dan Sesudah Makan'),
(2,1,'Melafalkan Huruf Hijaiah dan 2 Huruf Berharakat Fathah'),
(2,2,'Menulis Huruf Tunggal Hijaiah dan Angka Arab'),
(2,3,'Praktek Wudlu beserta Doa Sebelum dan Sesudah'),
(2,4,'Asmaul Husna: 11 s/d 15'),
(2,5,'Surat: Al - Lahab'),
(2,6,'Surat: An Nashr'),
(2,7,'Hafalan Doa: Kebaikan Dunia Akherot'),
(3,1,'Iqro/Tilawati 1'),
(3,2,'Menulis Huruf Sambung dan Angka Arab'),
(3,3,'Praktik Sholat'),
(3,4,'Doa & Dzikir setelah sholat'),
(3,5,'Asmaul Husna: 21 s/d 30'),
(3,6,'Hafalan Surat Pendek: Al Kautsar'),
(3,7,'Hafalan Surat Pendek: Al Maa''un'),
(3,8,'Hafalan Surat Pendek: Al Quroisy'),
(3,9,'Hafalan Doa Harian: Ketetapan Iman'),
(3,10,'Hafalan Doa Harian: Ilmu yg Bermanfaat'),
(3,11,'Hafalan Doa Harian: Minta Ilham yg Baik'),
(4,1,'Iqro/Tilawati 3'),
(4,2,'Menulis Rangkaian Kata Pegon'),
(4,3,'Praktik Sholat'),
(4,4,'Mengenal Menjaga Kesucian'),
(4,5,'Asmaul Husna: 41 s/d 50'),
(4,6,'Hafalan Surat Pendek: At Takatsur'),
(4,7,'Hafalan Surat Pendek: Al- Qoriah'),
(4,8,'Hafalan Doa Harian: Minta Kesabaran'),
(4,9,'Hafalan Doa Harian: Minta Kesehatan'),
(5,1,'Iqro/Tilawati 5'),
(5,2,'Menulis Rangkaian Kata Pegon'),
(5,3,'Mempraktekan Sholat'),
(5,4,'Mempraktekan Mensucikan BAK dan BAB'),
(5,5,'Asmaul Husna: 61 s/d 70'),
(5,6,'Hafalan Surat: Al Bayyinah'),
(5,7,'Hafalan Doa Harian: Menjenguk Orang Sakit'),
(5,8,'Hafalan Doa Harian: Memakai Pakaian Baru'),
(5,9,'Hafalan Doa Harian: Naik Kendaraan'),
(6,1,'Tadarus Al Qur''an Juz 30'),
(6,2,'Makna Pegon'),
(6,3,'Memperaktikan Menjaga Pergaulan Antara Laki-laki dan Perempuan'),
(6,4,'Mempraktekan Mensucikan BAK dan BAB'),
(6,5,'Asmaul Husna: 81 s/d 90'),
(6,6,'Hafalan Surat: Al - Alaq'),
(6,7,'Hafalan Doa Harian: Sujud Al-Quran'),
(6,8,'Hafalan Doa Harian: Kumpulan doa Nabi Muhammad'),
(6,9,'Hafalan Doa Harian: Berlindung dari Sifat Munafiq'),
(7,1,'Tadarus Al Qur''an Juz 3,4'),
(7,2,'Terampil Menulis Arab dan Makna Pegon'),
(7,3,'Memperaktikan Menjaga Pergaulan Antara Laki-laki dan Perempuan'),
(7,4,'Memperaktikan Mandi Junub'),
(7,5,'Makna Al-Balad s/d An-Nas'),
(7,6,'Hafalan Surat: Ad-Dhuha'),
(7,7,'Hafalan Surat: Al-Lail'),
(7,8,'Hafalan Doa: Minta Dimudahkan dalam Segala Urusan'),
(7,9,'Hafalan Doa: Minta Dipilihkan Suatu yang Baik'),
(7,10,'Kewajiban Beribadah kpd Allah, Beragama Islam dan Menetapi QHJ'),
(7,11,'Hafalan Dalil 5 BAB: Mengaji'),
(7,12,'Hafalan Dalil 5 BAB: Mengamal'),
(7,13,'Hafalan Dalil 5 BAB: Membela'),
(7,14,'Hafalan Dalil 5 BAB: Sambung Jamaah'),
(7,15,'Hafalan Dalil 5 BAB: Thoat'),
(8,1,'Tadarus Al Qur''an Juz 7,8'),
(8,2,'Memperaktikan Mandi Junub'),
(8,3,'Memperaktekan Berpakaian Yang Syar''i'),
(8,4,'Makna Qur''an An Naba s/d Al-Fajr'),
(8,5,'Hafalan Surat: Al-Fajr'),
(8,6,'Hafalan Surat: Al - Ghossyiah'),
(8,7,'Hafalan Doa: Perlindungan dari Penganiayaan'),
(8,8,'Hafalan Doa: Ketika Takut pada Orang Kafir'),
(8,9,'Hafalan Doa: Ketika Bertempat di Tempat yang Baru'),
(8,10,'Hafalan Dalil Tri Sukses: Akhlaqul Karimah'),
(8,11,'Hafalan Dalil Tri Sukses: Alim Faqih'),
(8,12,'Hafalan Dalil Tri Sukses: Mandiri'),
(9,1,'Tadarus Al Quran Juz 12-14'),
(9,2,'Al - Quran: Makna Juz 21'),
(9,3,'Al - Quran: Makna Juz 27 (10 Hal)'),
(9,4,'Makna K.Sholah (1-75)'),
(9,5,'Hafalan Surat: Al-Buruj'),
(9,6,'Hafalan Surat: Al-Insyiqoq'),
(9,7,'PR 13 (1-3)'),
(9,8,'Dalil Wajibnya Berjamaah'),
(9,9,'Mempraktekkan sholat tasbih'),
(10,1,'Tadarus Al-Quran Juz 18-20'),
(10,2,'Al - Quran: Makna Juz 23'),
(10,3,'Al - Quran: Makna Juz 28 (10 Hal Awal)'),
(10,4,'Makna K. Adab'),
(10,5,'Hafalan: Al - Mutoffifin'),
(10,6,'Hafalan: Al - Infitor'),
(10,7,'Hafalan: Dalil 5 Syarat Kerukunan'),
(10,8,'PR 13 (6-7)'),
(10,9,'Praktek Sholat Tasbih'),
(11,1,'Tadarus Al Qur''an Juz 24-26'),
(11,2,'Al - Quran: Makna Juz 25'),
(11,3,'Al - Quran: Makna Juz 29 (10 Hal awal)'),
(11,4,'Makna K. Jannah Wannar'),
(11,5,'Hafalan: Surat Abasa'),
(11,6,'Hafalan: Surat An-Naziat'),
(11,7,'Hafalan: Dalil 4 Roda Berputar'),
(11,8,'PR 13 (10-11)'),
(11,9,'Praktek Sholat Tasbih'),
(12,1,'Tadarus Al Qur''an Juz 1-3'),
(12,2,'Al - Quran: Makna Al-Quran Juz 9-10'),
(12,3,'Dalil 5 Bab'),
(12,4,'Hadist: K. Janaiz'),
(12,5,'Hadist: K. Soum'),
(12,6,'Praktik Sholat Hajat'),
(13,1,'Tadarus Al Qur''an Juz 7-9'),
(13,2,'Al - Quran: Makna Al Quran Juz 13-14'),
(13,3,'Dalil 6 Thobiat Luhur'),
(13,4,'Hafalan Surat: Al-Mukminun (1-11)'),
(13,5,'Hafalan Surat: Al-Mukminun (115-118)'),
(13,6,'Makna K. Ahkam'),
(13,7,'Praktik Sholat Hajat'),
(14,1,'Tadarus Al Qur''an juz 13-15'),
(14,2,'Al - Quran: Makna Al-Quran Juz 17-18'),
(14,3,'Dalil 6 Thobiat Luhur'),
(14,4,'Hafalan Surat: AL-Mulk'),
(14,5,'Makna K. Khotbah'),
(14,6,'Praktik Sholat Hajat'),
(15,1,'Tadarus Al Qur''an juz 19-20'),
(15,2,'Al - Quran: Makna Al-Quran Juz 1'),
(15,3,'Kewajiban ibadah kpd Allah,beragama islam & menetapi QHJ'),
(15,4,'Hafalan Surat: An - Nas'),
(15,5,'Hafalan Surat: Al-Falaq'),
(15,6,'Hafalan Surat: Al - Ikhlas'),
(15,7,'Hafalan Surat: Al - Lahab'),
(15,8,'Hafalan Surat: An - Nasr'),
(15,9,'Hafalan Surat: Al - Kafirun'),
(15,10,'Hafalan Surat: Al - Kaustar'),
(15,11,'Hafalan Surat: Al - Maun'),
(15,12,'Hafalan Surat: Al - Kurais'),
(15,13,'Hafalan Surat: Al - Fil'),
(15,14,'Hafalan Surat: Al - Humazah'),
(15,15,'Hafalan Surat: Al - Asr'),
(15,16,'Dalil 5 Bab'),
(15,17,'H.ibnu Majjah 1'),
(15,18,'Al - Hadist: K. Toharoh'),
(16,1,'Tadarus Al Qur''an juz 23-24'),
(16,2,'Al - Quran: Makna Juz 3'),
(16,3,'Hafalan Surat: Al Alaq'),
(16,4,'Hafalan Surat: At - Tin'),
(16,5,'Hafalan Surat: As - Srh'),
(16,6,'Hafalan Surat: Ad - Dhuha'),
(16,7,'Hafalan Surat: Al - Lail'),
(16,8,'Hafalan Surat: As - Syamsi'),
(16,9,'Dalil 6 Thobiat Luhur'),
(16,10,'H. Ibnu Majjah 2'),
(16,11,'Al - Hadist: K.Manasik Haji'),
(17,1,'Tadarus Al Qur''an Juz 27-28'),
(17,2,'Al - Quran: Makna Al-Quran Juz 5'),
(17,3,'Hafalan Surat: Al A''la'),
(17,4,'Hafalan Surat: At - Toriq'),
(17,5,'Hafalan Surat: Al - Buruj'),
(17,6,'Hafalan Surat: Al - Insiqoq'),
(17,7,'Dalil 5 Syarat Kerukunan'),
(17,8,'H. Ibnu Majjah 3'),
(17,9,'Al - Hadist: K. Zakat'),
(18,1,'Tadarus Al Qur''an Juz 1-2'),
(18,2,'Al - Quran: Makna Al-Quran Juz 7'),
(18,3,'Hafalan Surat: At - Takwir'),
(18,4,'Hafalan Surat: Abasa'),
(18,5,'Dalil 4 Roda Berputar'),
(18,6,'H. Ibnu Majjah 4'),
(18,7,'Al - Hadist: k.Kanzil Umal 61-116');
