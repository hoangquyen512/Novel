# QinComic

Nền tảng đăng & đọc truyện. Module hiện tại: **Download and Change** — tải nội dung từ web / `.docx` / `.pdf` → đổi tên nhân vật → xuất HTML.

## Chạy local

```powershell
.\install.bat   # lần đầu
.\dev.cmd       # http://localhost:3456
```

## Đăng truyện

Người đọc mở trang là đọc được ngay, không có đăng ký hay đăng nhập.

Chủ trang vào `/admin`, đăng nhập bằng `ADMIN_USER` / `ADMIN_PASS` trong `.env`, rồi chọn:

- **Tạo truyện:** chọn file `.docx` → xem lại các chương đã tách → **Đăng truyện**.
- **Truyện đã tạo:** đổi bìa, thêm chương, xóa, khôi phục.
- **Tải và đổi ver:** tải từ web, Word, PDF, đổi tên nhân vật, xuất HTML.

Muốn đăng truyện thì `INTERNAL_ADMIN_SECRET` trong `.env` và `apps/api/.env` phải giống nhau.

## Deploy production (Render)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/hoangquyen512/Novel)

Hoặc xem chi tiết: [DEPLOYMENT.md](./DEPLOYMENT.md)

## Repo

https://github.com/hoangquyen512/Novel
