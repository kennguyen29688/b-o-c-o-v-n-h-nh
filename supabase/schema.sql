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
-- OM chỉ gửi QC của chính mình, đúng ngày hôm nay, và trước 22:00 giờ Việt Nam.
create policy docs_qc_insert on public.docs for insert to authenticated
  with check (
    coll = 'qc'
    and data ->> 'omId' = public.my_staff_id()
    and (now() at time zone 'Asia/Ho_Chi_Minh')::time < '22:00'::time
    and data ->> 'date' = to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')
  );
create policy docs_qc_update on public.docs for update to authenticated
  using (coll = 'qc' and public.my_staff_id() is not null)
  with check (coll = 'qc');

-- Cập nhật tức thời giữa các máy.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null;
end $$;
