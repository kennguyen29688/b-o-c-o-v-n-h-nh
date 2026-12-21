-- Báo cáo vận hành: chạy file này một lần trong Supabase > SQL Editor.
-- Dữ liệu lưu trong một bảng docs(coll, id, data). Quyền truy cập do RLS quyết định,
-- vai trò được xác định từ email đăng nhập khớp với bản ghi nhân sự (coll = 'staff').

create table if not exists public.docs (
  coll        text        not null,
  id          text        not null,
  data        jsonb       not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (coll, id)
);

alter table public.docs enable row level security;
alter table public.docs replica identity full;

-- Cấp quyền gọi API cho người đã đăng nhập (cần khi project không tự động mở bảng mới ra API).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

create or replace function public.jwt_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.is_ceo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.docs
    where coll = 'staff'
      and data ->> 'role' = 'CEO'
      and coalesce(data ->> 'email', '') <> ''
      and lower(data ->> 'email') = public.jwt_email()
  )
$$;

create or replace function public.my_staff_id() returns text
language sql stable security definer set search_path = public as $$
  select id from public.docs
  where coll = 'staff'
    and coalesce(data ->> 'email', '') <> ''
    and lower(data ->> 'email') = public.jwt_email()
  limit 1
$$;

drop policy if exists docs_select on public.docs;
drop policy if exists docs_ceo_all on public.docs;
drop policy if exists docs_reports_insert on public.docs;
drop policy if exists docs_reports_update on public.docs;
drop policy if exists docs_qc_insert on public.docs;
drop policy if exists docs_qc_update on public.docs;

-- Chỉ người có trong danh sách nhân sự mới đọc được dữ liệu.
create policy docs_select on public.docs for select to authenticated
  using (public.is_ceo() or public.my_staff_id() is not null);

-- CEO được làm mọi thứ: cấu hình, nhân sự, xóa bản ghi.
create policy docs_ceo_all on public.docs for all to authenticated
  using (public.is_ceo()) with check (public.is_ceo());

-- Mỗi người chỉ nộp và sửa báo cáo của chính mình.
create policy docs_reports_insert on public.docs for insert to authenticated
  with check (coll = 'reports' and data ->> 'staffId' = public.my_staff_id());
create policy docs_reports_update on public.docs for update to authenticated
  using (coll = 'reports' and data ->> 'staffId' = public.my_staff_id())
  with check (coll = 'reports' and data ->> 'staffId' = public.my_staff_id());

-- OM tạo phiếu QC dưới tên mình. Phản hồi, đóng lỗi, làm lại là cập nhật phiếu đã có.
create policy docs_qc_insert on public.docs for insert to authenticated
  with check (coll = 'qc' and data ->> 'omId' = public.my_staff_id());
create policy docs_qc_update on public.docs for update to authenticated
  using (coll = 'qc' and public.my_staff_id() is not null)
  with check (coll = 'qc');

-- Cập nhật tức thời giữa các máy.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null;
end $$;

-- ===== Báo cáo ngày theo cửa hàng (dr: báo cáo, di: việc tồn, tg: chỉ tiêu tuần) + kho ảnh =====
create or replace function public.vn_today() returns text
language sql stable as $$ select to_char(now() at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD') $$;

create or replace function public.stamp_dr() returns trigger
language plpgsql as $$
begin
  if new.coll = 'dr' then
    if tg_op = 'INSERT' then
      new.data := jsonb_set(new.data, '{serverAt}', to_jsonb(to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"')));
    else
      new.data := jsonb_set(jsonb_set(new.data, '{serverAt}', coalesce(old.data->'serverAt', to_jsonb(to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"')))), '{editedAt}', to_jsonb(to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"')));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_stamp_dr on public.docs;
create trigger trg_stamp_dr before insert or update on public.docs for each row execute function public.stamp_dr();

drop policy if exists docs_dr_insert on public.docs;
drop policy if exists docs_dr_update on public.docs;
drop policy if exists docs_di_ins on public.docs;
drop policy if exists docs_di_upd on public.docs;
create policy docs_dr_insert on public.docs for insert to authenticated
  with check (coll = 'dr' and data->>'staffId' = public.my_staff_id() and data->>'date' = public.vn_today());
create policy docs_dr_update on public.docs for update to authenticated
  using (coll = 'dr' and data->>'staffId' = public.my_staff_id() and data->>'date' = public.vn_today())
  with check (coll = 'dr' and data->>'staffId' = public.my_staff_id() and data->>'date' = public.vn_today());
create policy docs_di_ins on public.docs for insert to authenticated
  with check (coll in ('di','tg') and public.my_staff_id() is not null);
create policy docs_di_upd on public.docs for update to authenticated
  using (coll in ('di','tg') and public.my_staff_id() is not null)
  with check (coll in ('di','tg'));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('photos','photos',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists photos_ins on storage.objects;
drop policy if exists photos_sel on storage.objects;
create policy photos_ins on storage.objects for insert to authenticated
  with check (bucket_id='photos' and (public.is_ceo() or public.my_staff_id() is not null));
create policy photos_sel on storage.objects for select to authenticated
  using (bucket_id='photos' and (public.is_ceo() or public.my_staff_id() is not null));

update public.docs set data = jsonb_set(data,'{perms,AM}','["weekly"]'::jsonb) where coll='config' and id='app' and data->'perms' ? 'AM';

-- ===== Tài khoản cửa hàng: checklist (ck), xác nhận việc tồn (di) =====
create or replace function public.my_store_id() returns text
language sql stable security definer set search_path = public as $$
  select data->>'storeId' from public.docs
  where coll='staff' and data->>'role'='CH' and coalesce(data->>'email','')<>'' and lower(data->>'email')=public.jwt_email()
  limit 1
$$;

create or replace function public.stamp_dr() returns trigger
language plpgsql as $$
declare ts text := to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if new.coll in ('dr','ck') then
    if tg_op = 'INSERT' then
      new.data := jsonb_set(new.data, '{serverAt}', to_jsonb(ts));
    else
      new.data := jsonb_set(new.data, '{serverAt}', coalesce(old.data->'serverAt', to_jsonb(ts)));
      if new.coll = 'dr' then new.data := jsonb_set(new.data, '{editedAt}', to_jsonb(ts)); end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.guard_di() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.coll='di' and tg_op='UPDATE'
     and coalesce(new.data->>'status','')='done' and coalesce(old.data->>'status','')<>'done' then
    if not (public.is_ceo() or old.data->>'staffId' = public.my_staff_id()) then
      raise exception 'Chỉ người tạo việc mới được xác nhận hoàn thành';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_di on public.docs;
create trigger trg_guard_di before update on public.docs for each row execute function public.guard_di();

drop policy if exists docs_ck_ins on public.docs;
drop policy if exists docs_ck_upd on public.docs;
drop policy if exists docs_ck_del on public.docs;
create policy docs_ck_ins on public.docs for insert to authenticated
  with check (coll='ck' and data->>'storeId'=public.my_store_id()
    and data->>'date' between to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date-3,'YYYY-MM-DD') and public.vn_today());
create policy docs_ck_upd on public.docs for update to authenticated
  using (coll='ck' and data->>'storeId'=public.my_store_id())
  with check (coll='ck' and data->>'storeId'=public.my_store_id()
    and data->>'date' between to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date-3,'YYYY-MM-DD') and public.vn_today());
create policy docs_ck_del on public.docs for delete to authenticated
  using (coll='ck' and data->>'storeId'=public.my_store_id() and data->>'date'=public.vn_today());

-- Cho phép cửa hàng/AM gửi phản hồi lỗi QC: app ghi bằng upsert nên cần cho "insert" lên phiếu đã tồn tại.
create or replace function public.qc_exists(p text) returns boolean
language sql stable security definer set search_path = public as $$ select exists(select 1 from public.docs where coll='qc' and id=p) $$;
drop policy if exists docs_qc_upsert on public.docs;
create policy docs_qc_upsert on public.docs for insert to authenticated
  with check (coll='qc' and public.my_staff_id() is not null and public.qc_exists(id));

-- Khóa checklist: quá 12 giờ sau giờ hạn thì cửa hàng không tick/sửa/hoàn tác được nữa.
drop policy if exists docs_ck_ins on public.docs;
drop policy if exists docs_ck_upd on public.docs;
drop policy if exists docs_ck_del on public.docs;
create policy docs_ck_ins on public.docs for insert to authenticated
  with check (coll='ck' and data->>'storeId'=public.my_store_id()
    and data->>'date' between to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date-3,'YYYY-MM-DD') and public.vn_today()
    and now() <= ((data->>'date')||' '||(data->>'due'))::timestamp at time zone 'Asia/Ho_Chi_Minh' + interval '12 hours');
create policy docs_ck_upd on public.docs for update to authenticated
  using (coll='ck' and data->>'storeId'=public.my_store_id()
    and now() <= ((data->>'date')||' '||(data->>'due'))::timestamp at time zone 'Asia/Ho_Chi_Minh' + interval '12 hours')
  with check (coll='ck' and data->>'storeId'=public.my_store_id()
    and data->>'date' between to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date-3,'YYYY-MM-DD') and public.vn_today()
    and now() <= ((data->>'date')||' '||(data->>'due'))::timestamp at time zone 'Asia/Ho_Chi_Minh' + interval '12 hours');
create policy docs_ck_del on public.docs for delete to authenticated
  using (coll='ck' and data->>'storeId'=public.my_store_id() and data->>'date'=public.vn_today()
    and now() <= ((data->>'date')||' '||(data->>'due'))::timestamp at time zone 'Asia/Ho_Chi_Minh' + interval '12 hours');
