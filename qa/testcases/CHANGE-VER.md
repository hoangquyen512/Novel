---
id: CHANGE-VER
updated: 2026-12-31
---

# Test cases — CHANGE-VER

### TC-CHANGE-PUB-001 · Đổi ver xong thì đăng luôn, đổi lại thì cập nhật
- br: BR-CHANGE-VER-13, BR-CHANGE-VER-14, BR-CHANGE-VER-15
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/tool-publish.spec.ts
- status: active
- steps: Thiếu thể loại thì nhắc. Đủ thì truyện công khai, độc giả đọc thấy tên mới. Đổi lại với cụm giữ nguyên và tên truyện mới thì vẫn cùng một truyện.

### TC-CHANGE-PUB-002 · Bỏ chọn đăng thì chỉ tải HTML
- br: BR-CHANGE-VER-13
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/tool-publish.spec.ts
- status: active
- steps: Bỏ chọn ô đăng, bấm đổi ver thì tải file HTML, không có truyện mới.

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
- steps: Có thông báo, ô đăng bị khóa, đổi ver và tải HTML vẫn chạy.
