# Đưa API và truyện lên mạng (miễn phí)

| Phần | Đặt ở | Gói miễn phí |
|---|---|---|
| Trang đọc, trang quản trị | Vercel, xem [DEPLOYMENT.md, Cách 5](../DEPLOYMENT.md#cách-5--vercel-trang-đọc-và-quản-trị) | Không ngủ kiểu Render. File Word tối đa 4,3 MB |
| Tải truyện, đổi ver, file lớn | Render, service `qincomic`: https://qincomic.onrender.com | 512 MB RAM, ngủ sau 15 phút. Người vào đầu tiên gặp "Bad Gateway", khoảng 15 giây sau tải lại là được |
| API (`apps/api`) | Render, service `qincomic-api`: https://qincomic-api.onrender.com | 512 MB RAM, ngủ sau 15 phút không ai vào, thức dậy mất khoảng 1 phút |
| Truyện, ảnh bìa | Neon (PostgreSQL) | 1 GB, không cần thẻ, không hết hạn |

## 1. Tạo cơ sở dữ liệu trên Neon

1. Đăng ký ở https://neon.com, tạo project mới, chọn vùng **AWS Asia Pacific (Singapore)**.
2. Bấm **Connect**, chép dòng bắt đầu bằng `postgresql://`. Dòng này có mật khẩu, đừng gửi cho ai và đừng đưa lên GitHub.

## 2. Tạo API trên Render

1. Render → **New** → **Blueprint** → chọn repo `Novel`.
2. Ở ô **Blueprint Path** nhập `apps/api/render.yaml`.
3. Render hỏi hai giá trị:
   - `DATABASE_URL`: dòng vừa chép từ Neon.
   - `INTERNAL_ADMIN_SECRET`: tự đặt một chuỗi ngẫu nhiên dài, nhớ lại để dùng ở bước 3.
4. Đợi build xong, mở `https://<tên-service>.onrender.com/api/v1/health`, thấy `{"status":"ok"}` là được.

## 3. Nối trang web với API

Trên service trang web (Render → `qincomic` → **Environment**), thêm:

- `IDENTITY_API_ORIGIN` = `https://<tên-service>.onrender.com` (không có dấu `/` ở cuối)
- `INTERNAL_ADMIN_SECRET` = đúng chuỗi ở bước 2

Lưu rồi deploy lại trang web.

## 4. Đưa truyện từ máy lên

Bấm đúp `dua-truyen-len-mang.cmd` ở thư mục gốc. Lần đầu nó mở Notepad để dán dòng `postgresql://` của Neon. Công cụ liệt kê truyện rồi hỏi lại trước khi đưa lên.

- Mặc định chỉ đưa truyện **đang công khai** trên máy.
- Truyện đã có trên mạng được bỏ qua, không bao giờ bị ghi đè.
- Đứt mạng giữa chừng thì truyện đang chép bị hủy, chạy lại là được.

Sau bước này, trang online và máy bạn là hai kho riêng: đăng truyện ở `/admin` trên mạng thì máy không có, và ngược lại.

## Giới hạn cần biết

- Lần vào đầu tiên sau khi API ngủ, trang hiện "Đang mở kệ truyện" rồi tự mở khi API chạy lại (khoảng 1 phút). Trang đọc chương cũng vậy.
- File Word trên 4,3 MB phải đăng ở trang Render, tối đa 20 MB.
- Các dịch vụ miễn phí của Render dùng chung 750 giờ chạy mỗi tháng; hết giờ thì tất cả dừng tới tháng sau.
- Góp ý của người đọc lưu trong cơ sở dữ liệu, xem ở `/admin` → Log lỗi. Trang gửi góp ý tự chờ khi API đang ngủ.
- Gói miễn phí của Neon không giữ được lâu bản cũ của dữ liệu. File Word gốc nên giữ lại trên máy.

## Cho người sửa code

- Bản chạy trên máy dùng SQLite (`prisma/schema.prisma`), bản online dùng PostgreSQL (`prisma/postgres/schema.prisma`, sinh tự động).
- Đổi bảng: sửa `prisma/schema.prisma` và tạo migration SQLite như cũ. Sau đó giữ lại bản `prisma/postgres/schema.prisma` cũ, chạy `npm run prisma:postgres`, rồi tạo `prisma/postgres/migrations/<ngày>_<tên>/migration.sql` bằng `npx prisma migrate diff --from-schema-datamodel <bản cũ> --to-schema-datamodel prisma/postgres/schema.prisma --script`. Test `online.test.ts` báo lỗi nếu quên.
- `FILE_STORE=db` lưu ảnh trong bảng `StoredFile`; không đặt thì lưu ở `UPLOAD_DIR`.
