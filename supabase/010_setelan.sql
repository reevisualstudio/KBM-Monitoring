-- Jalankan SEKALI di Supabase > SQL Editor
begin;

-- catatan ping terakhir (juga menjadi aktivitas database)
create table ping_log(id smallint primary key default 1 check (id=1), waktu timestamptz not null default now());
alter table ping_log enable row level security;
revoke all on ping_log from anon, authenticated;
grant select on ping_log to authenticated;
grant select,insert,update on ping_log to service_role;
create policy r on ping_log for select to authenticated using (my_role()='admin');

-- ukuran database dan file, hanya untuk admin
create function info_penyimpanan() returns json language plpgsql security definer set search_path=public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'Hanya Admin'; end if;
  return json_build_object('database',pg_database_size(current_database()),
    'file',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects));
end $$;

commit;
