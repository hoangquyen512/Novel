---
id: FEEDBACK
name: Gửi & lưu feedback
status: done
version: 0.1
depends_on: []
source: feedback-store.js, server.js /api/feedback
updated: 2026-12-30
---

## 1. Mục tiêu & phạm vi
Guest gửi góp ý ở `/gop-y` (menu Thêm trên trang đọc); server lưu vào store local; chống spam bằng rate limit theo IP.

## 2. Vai trò & quyền
| Hành động | Guest | Admin |
|---|---|---|
| Gửi feedback | ✓ | ✓ |
| Xem danh sách | | ✓ (ADMIN) |

## 3. Business Rules
- BR-FEEDBACK-01: Message bắt buộc, độ dài tối đa 5000 ký tự.
- BR-FEEDBACK-02: Rate limit theo IP — vượt ngưỡng bị từ chối với message rõ.
- BR-FEEDBACK-03: Feedback được lưu bền (file store) kèm metadata thời gian / IP (không lưu secret).
- BR-FEEDBACK-04: Không yêu cầu đăng nhập để gửi feedback.

## 4. Luồng & trạng thái
Mở `/gop-y` → nhập → POST `/api/feedback` → thông báo thành công/lỗi.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| message | string | ✓ | 1–5000 ký tự |

## 6. Tác động tới chức năng khác
ADMIN đọc cùng store.

## 7. Open questions
- [ ] Ngưỡng rate limit cụ thể (số request / cửa sổ thời gian) cần ghi rõ cho QC?

## 8. Change log
- 2026-12-30 — Trang `/gop-y` cho người đọc, vì `/tools` nay chỉ dành cho chủ trang.
- 2026-09-24 v0.1 — draft-from-code từ server.js / feedback-store.js.
