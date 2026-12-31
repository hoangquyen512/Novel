---
id: FEEDBACK
name: Gửi & lưu feedback
status: done
version: 1.0
depends_on: []
source: apps/api/src/feedback, account/feedback.html, server.js /api/admin/feedback
updated: 2026-12-31
---

## 1. Mục tiêu & phạm vi
Guest gửi góp ý ở `/gop-y` (menu Thêm trên trang đọc). API lưu vào bảng `Feedback`, nên góp ý còn nguyên khi trang web ngủ hoặc cập nhật.

## 2. Vai trò & quyền
| Hành động | Guest | Admin |
|---|---|---|
| Gửi feedback | ✓ | ✓ |
| Xem danh sách, đánh dấu đã xử lý | | ✓ (ADMIN) |

## 3. Business Rules
- BR-FEEDBACK-01: Message bắt buộc, độ dài tối đa 5000 ký tự; loại là `bug` hoặc `idea`.
- BR-FEEDBACK-02: Mỗi IP gửi tối đa 8 góp ý một giờ, cả trang tối đa 100 góp ý một giờ; vượt ngưỡng trả 429 với message rõ.
- BR-FEEDBACK-03: Feedback lưu trong cơ sở dữ liệu kèm thời gian, IP, trình duyệt, trang vừa đứng (chỉ nhận địa chỉ http/https).
- BR-FEEDBACK-04: Không yêu cầu đăng nhập để gửi feedback.
- BR-FEEDBACK-05: Trang tự gửi lại khi API đang ngủ hoặc mất mạng, tối đa khoảng 90 giây; cùng một mã thì chỉ lưu một lần. Gửi không được thì nội dung vẫn còn trên trang.
- BR-FEEDBACK-06: Danh sách chỉ đọc được qua khóa nội bộ của trang quản trị, hiện 500 góp ý mới nhất; lọc ngày theo giờ Việt Nam.

## 4. Luồng & trạng thái
Mở `/gop-y` → nhập → POST `/api/v1/feedback` → thông báo thành công/lỗi. Trạng thái: `open` ↔ `done` (ghi `resolvedAt`).

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| id | string | ✓ | 32 ký tự hex, trang tự tạo |
| type | string | ✓ | bug, idea |
| message | string | ✓ | 1–5000 ký tự |
| contact | string | | tối đa 200 ký tự |
| pageUrl | string | | tối đa 500 ký tự, http/https |

## 6. Tác động tới chức năng khác
ADMIN đọc và đổi trạng thái qua `/api/v1/internal/admin/feedback`. Trang Đổi ver dẫn tới `/gop-y`, không còn khung góp ý riêng.

## 7. Change log
- 2026-12-31 v1.0 — Chuyển từ file `data/feedback.json` sang cơ sở dữ liệu, một đường gửi duy nhất.
- 2026-12-30 — Trang `/gop-y` cho người đọc, vì `/tools` nay chỉ dành cho chủ trang.
- 2026-09-24 v0.1 — draft-from-code từ server.js / feedback-store.js.
