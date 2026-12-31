---
id: CHANGE-VER
updated: 2026-12-31
---

# Test cases — CHANGE-VER

### TC-CHANGE-PUB-001 · Đổi ver, kiểm duyệt, đăng, rồi cập nhật
- br: BR-CHANGE-VER-13, BR-CHANGE-VER-14, BR-CHANGE-VER-15, BR-CHANGE-VER-18, BR-CHANGE-VER-21
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/tool-publish.spec.ts
- status: active
- steps: Kiểm duyệt thấy "Phi ca", đổi tiếp, đăng thì độc giả đọc thấy tên mới. Thiếu thể loại thì nhắc. Sửa ô giữ nguyên thì khóa đăng cho tới khi đổi ver lại. Đăng lại vẫn là một truyện.

### TC-CHANGE-REV-001 · Sửa tên đích, tự nhập tên, bỏ đổi, tải HTML
- br: BR-CHANGE-VER-20, BR-CHANGE-VER-13
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/tool-publish.spec.ts
- status: active
- steps: Đổi tên đích đề nghị, nhập thêm tên khác, tên không có thì báo, bỏ đổi thì cụm hiện lại. File HTML có đúng các chỗ đã đổi, không có truyện mới.

### TC-CHANGE-REV-002 · Nhận ra tên gốc còn sót
- br: BR-CHANGE-VER-18, BR-CHANGE-VER-19
- type: unit
- priority: P1
- automation: auto
- test_file: change-version.test.js
- status: active
- steps: Gọi tắt, viết hoa hết, thiếu dấu, gạch nối, dính liền, gõ sai được báo. Từ thường, tên riêng khác, tên gần giống chỉ để xem lại. Người nhà và tiếng "Dạ" không bị báo.

### TC-CHANGE-REV-003 · Đổi tiếp đúng chỗ
- br: BR-CHANGE-VER-20
- type: unit
- priority: P1
- automation: auto
- test_file: change-version.test.js
- status: active
- steps: Chỉ đổi chỗ đã liệt kê ("Hàn ca" chứ không phải "Hàn Quốc"). Cụm tự nhập khớp cả chữ đã đổi và không phá tên mới.

### TC-CHANGE-PUB-003 · Đăng lại sau khi mất kết nối
- br: BR-CHANGE-VER-16
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/tool-publish.spec.ts
- status: active
- steps: Máy chủ đã đăng nhưng mất câu trả lời: bấm Đăng lại thì báo đã đăng và chỉ có một truyện.

### TC-CHANGE-PUB-004 · Không nối được phần đăng truyện
- br: BR-CHANGE-VER-17
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/tool-publish.spec.ts
- status: active
- steps: Có thông báo, đổi ver, kiểm duyệt và tải HTML vẫn chạy. Máy chủ chạy lại thì mở lại bước 3 là đăng được.
