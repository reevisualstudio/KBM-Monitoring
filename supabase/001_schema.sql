-- KBM MONITORING: migrasi awal. Jalankan di proyek Supabase BARU/KOSONG.
create type user_role as enum ('admin','kepsek','guru');
create type user_status as enum ('pending','approved','rejected');
create type attend_status as enum ('hadir','sakit','izin','alpa');

create table villages(id uuid primary key default gen_random_uuid(), name text not null unique);
create table groups(id uuid primary key default gen_random_uuid(), village_id uuid not null references villages, name text not null, unique(village_id,name));
create table profiles(id uuid primary key references auth.users on delete cascade, username text not null unique check (username ~ '^[a-z0-9._]{3,30}$'),
  full_name text not null, phone text, photo_path text, role user_role not null default 'guru', group_id uuid references groups,
  status user_status not null default 'pending', check (role='admin' or group_id is not null));
create table classes(id uuid primary key default gen_random_uuid(), group_id uuid not null references groups, name text not null, unique(group_id,name), unique(id,group_id));
create table import_histories(id uuid primary key default gen_random_uuid(), file_name text not null, imported_by uuid references profiles, summary jsonb not null default '{}', imported_at timestamptz not null default now());
create table students(id uuid primary key default gen_random_uuid(), group_id uuid not null references groups, full_name text not null,
  gender char(1) check (gender in ('L','P')), birth_place text, birth_date date, father_name text, mother_name text, address text,
  category text check (category in ('Usia Dini','PAUD','Caberawit','PraRemaja','Remaja','PraNikah 1','PraNikah 2','PraNikah 3','PraNikah 4','Usia Nikah')),
  extra jsonb not null default '{}', import_id uuid references import_histories, unique(id,group_id));
create table class_students(id uuid primary key default gen_random_uuid(), group_id uuid not null, class_id uuid not null, student_id uuid not null,
  start_date date not null default current_date, end_date date,
  foreign key(class_id,group_id) references classes(id,group_id), foreign key(student_id,group_id) references students(id,group_id));
create unique index one_active_class on class_students(student_id) where end_date is null;
create table teacher_classes(id uuid primary key default gen_random_uuid(), teacher_id uuid not null references profiles, class_id uuid not null references classes, unique(teacher_id,class_id));
create table subjects(id uuid primary key default gen_random_uuid(), group_id uuid not null references groups, name text not null);
create table academic_periods(id uuid primary key default gen_random_uuid(), group_id uuid not null references groups, name text not null, start_date date not null, end_date date not null, is_locked boolean not null default false);
create table materials(id uuid primary key default gen_random_uuid(), group_id uuid not null references groups, subject_id uuid references subjects, period_id uuid not null references academic_periods, title text not null, description text, start_date date, target_date date);
create table material_classes(id uuid primary key default gen_random_uuid(), material_id uuid not null references materials on delete cascade, class_id uuid not null references classes, unique(material_id,class_id));
create table material_progress(id uuid primary key default gen_random_uuid(), material_class_id uuid not null references material_classes on delete cascade, student_id uuid not null references students,
  status text not null default 'belum' check (status in ('belum','sedang','selesai')), unique(material_class_id,student_id));
create table attendance_sessions(id uuid primary key default gen_random_uuid(), class_id uuid not null references classes, period_id uuid not null references academic_periods, session_date date not null, meeting_no int not null, closed_at timestamptz, unique(class_id,session_date,meeting_no));
create table attendance(id uuid primary key default gen_random_uuid(), session_id uuid not null references attendance_sessions, student_id uuid not null references students, status attend_status not null default 'hadir', recorded_by uuid not null default auth.uid() references profiles, scanned_at timestamptz not null default now(), unique(session_id,student_id));
create table grades(id uuid primary key default gen_random_uuid(), class_id uuid not null references classes, student_id uuid not null references students, material_id uuid not null references materials, score numeric(5,2) not null check (score between 0 and 100), graded_on date not null default current_date, note text, unique(student_id,material_id));
create table student_qr_codes(id uuid primary key default gen_random_uuid(), student_id uuid not null unique references students on delete cascade, token uuid not null unique default gen_random_uuid());
create table report_cards(id uuid primary key default gen_random_uuid(), student_id uuid not null references students, period_id uuid not null references academic_periods, snapshot jsonb not null, issued_by uuid references profiles, issued_at timestamptz not null default now());
create table audit_logs(id uuid primary key default gen_random_uuid(), actor uuid, table_name text, action text, old_data jsonb, new_data jsonb);

-- Helper hak akses (hanya akun approved)
create function my_role() returns user_role language sql stable security definer set search_path=public as $$ select role from profiles where id=auth.uid() and status='approved' $$;
create function my_group() returns uuid language sql stable security definer set search_path=public as $$ select group_id from profiles where id=auth.uid() and status='approved' $$;
create function manages(g uuid) returns boolean language sql stable security definer set search_path=public as $$ select coalesce(my_role()='admin' or (my_role()='kepsek' and my_group()=g),false) $$;
create function in_group(g uuid) returns boolean language sql stable security definer set search_path=public as $$ select coalesce(my_role()='admin' or my_group()=g,false) $$;
create function can_class(c uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from classes k where k.id=c and (manages(k.group_id) or (my_role()='guru' and k.group_id=my_group() and exists(select 1 from teacher_classes t where t.class_id=c and t.teacher_id=auth.uid())))) $$;
create function in_class(s uuid,c uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from class_students where student_id=s and class_id=c and end_date is null) $$;

-- updated_at, indeks, RLS, grant
create function touch() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
do $$ declare t text; begin
 foreach t in array array['villages','groups','profiles','classes','import_histories','students','class_students','teacher_classes','subjects','academic_periods','materials','material_classes','material_progress','attendance_sessions','attendance','grades','student_qr_codes','report_cards','audit_logs'] loop
  execute format('alter table %I add created_at timestamptz not null default now(), add updated_at timestamptz not null default now()',t);
  execute format('create trigger touch before update on %I for each row execute function touch()',t);
  execute format('alter table %I enable row level security',t);
  execute format('revoke all on %I from anon, authenticated',t);
  execute format('grant select,insert,update,delete on %I to authenticated, service_role',t);
 end loop; end $$;
create index on students(group_id,full_name); create index on profiles(group_id,role); create index on class_students(class_id);
create index on attendance(student_id); create index on grades(class_id);

create policy r on villages for select to authenticated using (my_role() is not null);
create policy w on villages to authenticated using (my_role()='admin') with check (my_role()='admin');
create policy r on groups for select to authenticated using (in_group(id));
create policy w on groups to authenticated using (my_role()='admin') with check (my_role()='admin');
create policy r on profiles for select to authenticated using (id=auth.uid() or manages(group_id));
revoke insert,update,delete on profiles from authenticated;
grant update(full_name,phone,photo_path) on profiles to authenticated;
create policy u on profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
do $$ declare t text; begin
 foreach t in array array['classes','students','subjects','academic_periods','materials'] loop
  execute format('create policy r on %I for select to authenticated using (in_group(group_id))',t);
  execute format('create policy w on %I to authenticated using (manages(group_id)) with check (manages(group_id))',t);
 end loop; end $$;
create policy a on class_students to authenticated using (can_class(class_id)) with check (can_class(class_id));
create policy r on teacher_classes for select to authenticated using (can_class(class_id));
create policy w on teacher_classes to authenticated using (manages((select group_id from classes where id=class_id)))
 with check (manages((select group_id from classes where id=class_id)) and exists(select 1 from profiles p join classes c on c.group_id=p.group_id where p.id=teacher_id and c.id=class_id and p.role='guru'));
create policy r on material_classes for select to authenticated using (can_class(class_id));
create policy w on material_classes to authenticated using (manages((select group_id from classes where id=class_id)))
 with check (manages((select group_id from classes where id=class_id)) and (select group_id from classes where id=class_id)=(select group_id from materials where id=material_id));
create policy a on material_progress to authenticated using (exists(select 1 from material_classes m where m.id=material_class_id and can_class(m.class_id)))
 with check (exists(select 1 from material_classes m where m.id=material_class_id and can_class(m.class_id) and in_class(student_id,m.class_id)));
create policy a on attendance_sessions to authenticated using (can_class(class_id))
 with check (can_class(class_id) and (select group_id from academic_periods where id=period_id)=(select group_id from classes where id=class_id));
create policy a on attendance to authenticated using (exists(select 1 from attendance_sessions s where s.id=session_id and can_class(s.class_id)))
 with check (recorded_by=auth.uid() and exists(select 1 from attendance_sessions s where s.id=session_id and can_class(s.class_id) and in_class(student_id,s.class_id)));
create policy a on grades to authenticated using (can_class(class_id))
 with check (can_class(class_id) and in_class(student_id,class_id) and exists(select 1 from material_classes m where m.material_id=grades.material_id and m.class_id=grades.class_id));
create policy r on student_qr_codes for select to authenticated using (exists(select 1 from students s where s.id=student_id and in_group(s.group_id)));
create policy a on report_cards to authenticated using (manages((select group_id from students where id=student_id))) with check (manages((select group_id from students where id=student_id)));
create policy a on import_histories to authenticated using (my_role()='admin') with check (my_role()='admin');
create policy r on audit_logs for select to authenticated using (my_role()='admin');

-- QR otomatis
create function new_qr() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into student_qr_codes(student_id) values(new.id); return new; end $$;
create trigger qr after insert on students for each row execute function new_qr();
-- Riwayat perubahan nilai
create function log_change() returns trigger language plpgsql security definer set search_path=public as $$ begin
 insert into audit_logs(actor,table_name,action,old_data,new_data) values(auth.uid(),tg_table_name,tg_op,to_jsonb(old),to_jsonb(new)); return coalesce(new,old); end $$;
create trigger hist after update or delete on grades for each row execute function log_change();
-- Kunci periode rapor
create function check_lock() returns trigger language plpgsql security definer set search_path=public as $$
declare r jsonb := to_jsonb(coalesce(new,old)); p uuid;
begin
 if tg_table_name='grades' then select period_id into p from materials where id=(r->>'material_id')::uuid;
 elsif tg_table_name='attendance' then select period_id into p from attendance_sessions where id=(r->>'session_id')::uuid;
 else select m.period_id into p from material_classes c join materials m on m.id=c.material_id where c.id=(r->>'material_class_id')::uuid; end if;
 if (select is_locked from academic_periods where id=p) then raise exception 'Periode rapor terkunci'; end if;
 return coalesce(new,old);
end $$;
create trigger lk before insert or update or delete on grades for each row execute function check_lock();
create trigger lk before insert or update or delete on attendance for each row execute function check_lock();
create trigger lk before insert or update or delete on material_progress for each row execute function check_lock();

insert into villages(name) values ('Taman Buah');
insert into groups(village_id,name) select id,n from villages, unnest(array['Cipenjo','Bojong Sentul','Pondok Damai','Situsari','Mekarsari']) n;
