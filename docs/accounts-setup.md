# Quản trị và API đăng truyện — cấu hình môi trường

## Yêu cầu

- Node.js ≥ 18
- API: NestJS trong `apps/api` (SQLite local / PostgreSQL prod)
- Web: Next.js trong `apps/web`

## Biến môi trường API (`apps/api/.env`)

| Biến | Mô tả |
|------|--------|
| `DATABASE_URL` | Local: `file:./dev.db`. Online: `postgresql://...`, xem [dua-api-len-mang.md](dua-api-len-mang.md) |
| `SESSION_SECRET` | Chuỗi ≥ 32 ký tự |
| `FILE_STORE` | `db` để lưu ảnh trong cơ sở dữ liệu (máy chủ không giữ file). Bỏ trống thì lưu ở `UPLOAD_DIR` |
| `COOKIE_SECURE` | `true` trên HTTPS |
| `CORS_ORIGIN` | Địa chỉ trang web được gọi API |
| `INTERNAL_ADMIN_SECRET` | Giống hệt giá trị trong `.env` ở gốc repo. Trang web dùng nó để mở phiên đăng truyện sau khi `/admin` đăng nhập đúng |

## Chạy local

```bash
cd apps/api
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run start:dev

cd apps/web
npm install
npm run dev
```

Seed tạo vài tài khoản mẫu (`@qincomic.local`) để đứng tên truyện mẫu. Không tài khoản nào đăng nhập được, vì trang chỉ còn đăng nhập ở `/admin`.

## Chủ trang

Đăng nhập ở `/admin` bằng `ADMIN_USER` / `ADMIN_PASS` (`.env` ở gốc repo). Lần đầu, API tự tạo tài khoản `chu-trang@qincomic.local` không có mật khẩu, quyền admin, để đứng tên truyện đăng mới. Tên hiện dưới truyện mặc định là `QinComic`, đổi được ngay trong `/admin`. Chủ trang quản lý được mọi truyện, kể cả truyện do tài khoản cũ đăng.

## Test

```bash
cd apps/api && npm test
# Terminals: API :4000 + Web :3000
npx playwright install chromium
npx playwright test
```

Screenshots: `qa/runs/screenshots/`.
