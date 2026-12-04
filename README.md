# Báo cáo vận hành Burger Việt

Ứng dụng web cho CEO, OM, AM và cửa hàng: báo cáo ngày, tuần, tháng, QC cửa hàng, xử lý lỗi.
Trang tĩnh (không cần build), dữ liệu và đăng nhập dùng Supabase, đăng lên Vercel.

## 1. Tạo Supabase (khoảng 10 phút)

1. Vào supabase.com, tạo project mới, chọn vùng gần Việt Nam (Singapore).
2. Vào **SQL Editor**, chạy toàn bộ `supabase/schema.sql`.
3. Mở `supabase/seed.sql`, đổi `DOI-EMAIL-CEO@example.com` thành email thật của CEO, rồi chạy file đó.
   File này tạo tài khoản CEO trong danh sách nhân sự và 20 cửa hàng.
4. Vào **Authentication > Users > Add user**, tạo tài khoản cho CEO (đúng email ở bước 3) và đặt mật khẩu.
   Tích "Auto Confirm User". Làm tương tự cho từng AM, OM và cửa hàng khi cần.
5. Vào **Authentication > Sign In / Providers > Email**, tắt "Allow new users to sign up"
   để người lạ không tự tạo tài khoản.
6. Vào **Project Settings > API**, chép **Project URL** và **anon public key**, dán vào `config.js`.

## 2. Đưa lên GitHub và Vercel

1. Đẩy thư mục này lên một repo GitHub (nên để riêng tư).
2. Vào vercel.com, **Add New > Project**, chọn repo. Framework chọn **Other**, để trống Build Command
   và Output Directory, bấm **Deploy**.
3. Mỗi lần sửa mã và push lên GitHub, Vercel tự triển khai lại.

## 3. Dùng lần đầu

1. CEO mở trang, đăng nhập, vào **Quản trị**.
2. Thêm nhân sự theo dòng `Tên | email`. Email phải trùng email tài khoản đã tạo ở Supabase.
3. Chọn AM phụ trách cho từng cửa hàng, bấm **Lưu thay đổi**.
4. Gửi link Vercel kèm email và mật khẩu cho từng người.

## Phân quyền

- Ai không có trong danh sách nhân sự thì không đọc được dữ liệu.
- Mỗi người chỉ nộp và sửa báo cáo của chính mình. OM chỉ tạo phiếu QC dưới tên mình.
- Cấu hình, nhân sự và việc xóa chỉ CEO làm được.
- Phản hồi, đóng lỗi, yêu cầu làm lại là cập nhật phiếu QC. Giao diện chỉ hiện nút cho đúng vai trò,
  còn ở tầng dữ liệu mọi nhân viên đều cập nhật được phiếu QC.

## Chưa có

Thông báo Zalo hoặc đẩy, ảnh đính kèm lỗi, check-in vị trí, đổi mật khẩu trong app (đổi trong Supabase),
xuất Excel.

## Cập nhật tự động

Kho này đã nối với Vercel. Mỗi lần đẩy thay đổi lên nhánh `main`, Vercel tự đưa bản mới lên https://operationbgv.vercel.app.

Các tệp chính: `index.html`, `app.js` (giao diện và dữ liệu), `patch.js` (giờ đến/giờ rời, khóa QC sau 22:00, xuất Excel và sao lưu), `config.js` (địa chỉ Supabase), `supabase/schema.sql` (bảng và quyền).
