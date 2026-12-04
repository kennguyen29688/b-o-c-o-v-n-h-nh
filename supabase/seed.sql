-- Chạy sau schema.sql. SỬA email CEO ở dòng đầu trước khi chạy.
-- Email này phải trùng với email tài khoản CEO tạo trong Supabase > Authentication > Users.

insert into public.docs (coll, id, data) values
  ('staff', 'ceo', jsonb_build_object(
    'name', 'Nguyễn Đoàn Công An',
    'role', 'CEO',
    'email', 'DOI-EMAIL-CEO@example.com',
    'storeId', ''
  ))
on conflict (coll, id) do nothing;

insert into public.docs (coll, id, data) values
  ('config', 'app', $json$
  {
    "maxStores": 6,
    "stores": [
      {"id":"s01","name":"Dân Chủ","amId":""},
      {"id":"s02","name":"Lê Đức Thọ","amId":""},
      {"id":"s03","name":"Võ Oanh","amId":""},
      {"id":"s04","name":"Nguyễn An Ninh","amId":""},
      {"id":"s05","name":"CMT8 TDM","amId":""},
      {"id":"s06","name":"LHP TDM","amId":""},
      {"id":"s07","name":"Võ Thành Long","amId":""},
      {"id":"s08","name":"Huỳnh Văn Luỹ","amId":""},
      {"id":"s09","name":"Nguyễn Tri Phương","amId":""},
      {"id":"s10","name":"Phúc Hải","amId":""},
      {"id":"s11","name":"Ngô Quyền","amId":""},
      {"id":"s12","name":"N3t","amId":""},
      {"id":"s13","name":"Quang Vinh","amId":""},
      {"id":"s14","name":"N.Du","amId":""},
      {"id":"s15","name":"Cù Lao","amId":""},
      {"id":"s16","name":"Tân Vạn","amId":""},
      {"id":"s17","name":"Tân Mai","amId":""},
      {"id":"s18","name":"Tam Hiệp","amId":""},
      {"id":"s19","name":"Cửa hàng 19","amId":""},
      {"id":"s20","name":"Cửa hàng 20","amId":""}
    ]
  }
  $json$::jsonb)
on conflict (coll, id) do nothing;
