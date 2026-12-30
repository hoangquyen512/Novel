---
id: ACC-AUTH
title: Tài khoản & Phân quyền
status: active
updated: 2026-12-30
---

# ACC-AUTH — Tài khoản & Phân quyền

## Roles
- guest: mọi người đọc. Không có tài khoản người đọc.
- admin: chủ trang, đăng nhập ở `/admin` (xem ADMIN).
- reader, author, moderator: chỉ còn ở tài khoản cũ đứng tên truyện, không đăng nhập được.

## Business rules
- BR-ACC-01: Mở trang là đọc được ngay. Không có đăng ký, đăng nhập, hồ sơ hay quên mật khẩu cho người đọc; trang công khai không hiện các nút này.
- BR-ACC-02: `/register`, `/profile`, `/forgot-password`, `/reset-password`, `/verify-email`, `/become-author` chuyển về trang chủ. `/login` chuyển sang `/admin` và giữ `next`.
- BR-ACC-03: API không còn đăng ký, đăng nhập bằng email, quên và đặt lại mật khẩu (404).
- BR-ACC-04: Phiên API của chủ trang chỉ mở được qua `/admin`, bằng `INTERNAL_ADMIN_SECRET`; proxy `/api/v1` bỏ header này nếu trình duyệt gửi lên.
- BR-ACC-05: Bút danh duy nhất, 3–30 ký tự [A-Za-z0-9_-].
- BR-ACC-06: Quyền theo permission code + ownership cho story mutations
- BR-ACC-07: Admin-only admin.users.manage
- BR-ACC-08: Chủ trang quản lý được mọi truyện, kể cả truyện của tài khoản cũ.
- BR-ACC-09: Soft-delete user; content handling configurable (open)

## Flows
Người đọc: trang chủ → truyện → chương.
Chủ trang: `/admin` → đăng nhập → tạo truyện, truyện đã tạo, tải và đổi ver.

## depends_on
[]

## Open questions
- Soft-delete content policy chờ product

## Change log
- 2026-12-30: Xóa các trang tài khoản cũ và mã đăng nhập email, gửi mail trong API.
- 2026-12-30: Bỏ toàn bộ tài khoản người đọc; chỉ còn đăng nhập ở `/admin`.
- 2026-12-30: Bỏ đăng ký và duyệt tác giả theo yêu cầu chủ trang.
- 2026-09-24: Initial ingest from ACC design + ADR-030/032 + OpenAPI
