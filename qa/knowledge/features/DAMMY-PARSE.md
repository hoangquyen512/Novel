---
id: DAMMY-PARSE
name: Dammy – mở khóa & trích nội dung chương
status: done
version: 0.1
depends_on: [WEB-FETCH]
source: dammy.js, dammy.test.js
updated: 2026-09-24
---

## 1. Mục tiêu & phạm vi
Xử lý nội dung chương dammy.me/cc: mở khóa text bị ẩn CSS, loại watermark/quảng cáo, trả nội dung đọc được.

## 2. Vai trò & quyền
| Hành động | Guest |
|---|---|
| Tải chương dammy qua API | ✓ |

## 3. Business Rules
- BR-DAMMY-PARSE-01: Nội dung bị ẩn bằng CSS (pseudo / visibility) phải được unlock thành text thật trước khi xuất.
- BR-DAMMY-PARSE-02: Watermark/quảng cáo kiểu dammy, Team Bé Bi, Shopee, SEO keyword stuffing phải bị loại; không xóa đoạn văn nội dung truyện.
- BR-DAMMY-PARSE-03: Kết quả chapter content giữ dạng đoạn văn HTML sạch (`<p>`), không còn aria-hidden che nội dung chính.

## 4. Luồng & trạng thái
fetch chapter HTML → unlockDammyChapterContent / extractDammyChapterContent → strip noise → trả content.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| HTML chương | string | ✓ | Markup dammy hợp lệ |

## 6. Tác động tới chức năng khác
Được WEB-FETCH gọi khi `site === 'dammy'`.

## 7. Open questions
- [ ] Markup dammy mới (sau chuyển .cc) còn biến thể ẩn text nào chưa cover?

## 8. Change log
- 2026-09-24 v0.1 — draft-from-code từ dammy.js / dammy.test.js.
