---
id: ADMIN
name: Trang quản trị của chủ trang
status: done
version: 1.2
depends_on: [FEEDBACK, PUB, WEB-FETCH, CHANGE-VER]
source: admin-auth.js, server.js /api/admin/*, admin.html, apps/api internal-admin.controller.ts
updated: 2026-12-31
---

## 1. Mục tiêu & phạm vi
Nơi đăng nhập duy nhất của trang. Từ đây chủ trang tạo truyện, quản lý truyện, tải và đổi ver, xem log lỗi.

## 2. Vai trò & quyền
| Hành động | Guest | Admin |
|---|---|---|
| Login admin | | ✓ (đúng credential) |
| Xem /api/admin/feedback | | ✓ |
| `/tools`, `/truyen-moi`, `/truyen-cua-toi`, `/sang-tac/*` | chuyển sang `/admin?next=` | ✓ |
| `/api/story-info`, `/api/chapter`, `/api/parse-docx` | 401 | ✓ |
| Logout | | ✓ |

## 3. Business Rules
- BR-ADMIN-01: Login sai user/pass → từ chối; so sánh credential theo cách chống timing leak (timing-safe).
- BR-ADMIN-02: Session cookie HttpOnly, có chữ ký HMAC với `ADMIN_SESSION_SECRET` (không đặt thì suy ra từ `INTERNAL_ADMIN_SECRET`), hết hạn theo TTL.
- BR-ADMIN-03: Endpoint admin (me, feedback) yêu cầu session hợp lệ; Guest nhận 401/403.
- BR-ADMIN-04: Nếu chưa cấu hình `ADMIN_PASS` trên server → báo lỗi cấu hình, không cho login giả. Code không có mật khẩu mặc định.
- BR-ADMIN-05: Logout xóa cookie và hủy luôn phiên đăng truyện ở API.
- BR-ADMIN-06: Sai 10 lần trong 15 phút từ một địa chỉ → 429, kể cả khi lần sau nhập đúng. Trên Vercel số lần sai đếm trong cơ sở dữ liệu, dùng chung cho mọi bản đang chạy.
- BR-ADMIN-07: Đổi `ADMIN_PASS` làm mọi phiên cũ hết hiệu lực.
- BR-ADMIN-08: Đăng nhập xong thì về đúng trang đang mở dở (`next`), chỉ nhận đường dẫn trong chính trang này.
- BR-ADMIN-09: API đăng truyện chưa chạy thì vẫn đăng nhập, tải và đổi ver được; trang báo phần đăng truyện chưa kết nối.
- BR-ADMIN-10: Mở nhiều tab quản trị cùng lúc vẫn dùng được cả hai; mã CSRF cũ được lấy lại rồi gửi lại đúng một lần.
- BR-ADMIN-11: Trên Vercel, hoặc khi đặt `ADMIN_ORIGIN`: tải truyện từ web, đổi ver và file lớn chuyển sang địa chỉ đó. Có đủ `ADMIN_PASS` và `INTERNAL_ADMIN_SECRET` thì quản trị, tạo truyện, truyện đã tạo và Log lỗi mở tại chỗ; thiếu một trong hai thì mọi trang quản trị đều chuyển đi.
- BR-ADMIN-12: Trang ở địa chỉ kia hoặc API đang ngủ thì hiện trang chờ, tự mở khi xong; không hiện "Bad Gateway".

## 4. Luồng & trạng thái
/admin → login → Truyện (Tạo truyện, Truyện đã tạo, Tải và đổi ver) hoặc Log lỗi → logout.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| username / password | string | ✓ | Khớp env ADMIN_USER / ADMIN_PASS |
| Tên tác giả | string | ✓ | 3–30 ký tự [A-Za-z0-9_-], không trùng |

## 6. Tác động tới chức năng khác
Đọc dữ liệu FEEDBACK qua API bằng khóa nội bộ, chờ tối đa khoảng 50 giây khi API đang ngủ. Health có thể báo `adminConfigured`.

## 7. Open questions
- [ ] Có cần audit log lần xem feedback không?

## 8. Change log
- 2026-12-31 v1.2 — Mở trang quản trị trên Vercel (BR-ADMIN-11, 12).
- 2026-12-31 v1.1 — Thêm bản chỉ để đọc cho Vercel (BR-ADMIN-11).
- 2026-12-30 v1.0 — Thành trang quản trị chung, khóa công cụ tải và đổi ver, bỏ mục quản lý user.
- 2026-09-24 v0.1 — draft-from-code từ server.js / admin.html.
