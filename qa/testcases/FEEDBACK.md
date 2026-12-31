---
id: FEEDBACK
updated: 2026-12-31
---

# Test cases — FEEDBACK

### TC-FEEDBACK-001 · Góp ý được dọn khoảng trắng, sai thì nói rõ ô nào
- br: BR-FEEDBACK-01
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/feedback.test.ts
- status: active

Góp ý được dọn khoảng trắng, sai thì nói rõ ô nào.

### TC-FEEDBACK-002 · Địa chỉ trang không bao giờ thành liên kết chạy mã
- br: BR-FEEDBACK-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/feedback.test.ts
- status: active

Địa chỉ trang không bao giờ thành liên kết chạy mã.

### TC-FEEDBACK-003 · Lọc theo ngày Việt Nam, loại, trạng thái; giá trị lạ bị bỏ qua
- br: BR-FEEDBACK-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/feedback.test.ts
- status: active

Lọc theo ngày Việt Nam, loại, trạng thái; giá trị lạ bị bỏ qua.

### TC-FEEDBACK-004 · Lấy đúng địa chỉ người gửi khi đi qua nhiều máy chủ
- br: BR-FEEDBACK-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/feedback.test.ts
- status: active

Lấy đúng địa chỉ người gửi khi đi qua nhiều máy chủ.

### TC-FEEDBACK-005 · Gửi lại cùng mã không trùng; quá 8 lần một giờ thì chặn đúng người đó
- br: BR-FEEDBACK-02, BR-FEEDBACK-05
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/feedback.test.ts
- status: active

Gửi lại cùng mã không trùng; quá 8 lần một giờ thì chặn đúng người đó.

### TC-FEEDBACK-006 · Cả trang nhận tối đa 100 góp ý một giờ
- br: BR-FEEDBACK-02
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/feedback.test.ts
- status: active

Cả trang nhận tối đa 100 góp ý một giờ.

### TC-FEEDBACK-007 · Đánh dấu xử lý ghi giờ, mở lại thì xóa giờ, mã lạ báo không thấy
- br: BR-FEEDBACK-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/feedback.test.ts
- status: active

Đánh dấu xử lý ghi giờ, mở lại thì xóa giờ, mã lạ báo không thấy.

### TC-FEEDBACK-008 · Trang quản trị đọc góp ý từ API, chờ khi API đang ngủ, và chỉ mở cho chủ trang
- br: BR-FEEDBACK-06
- type: integration
- priority: P1
- automation: auto
- test_file: proxy.test.js
- status: active

Chưa đăng nhập thì nhận 401 và API không bị gọi. Đăng nhập rồi thì bộ lọc và khóa nội bộ được chuyển nguyên vẹn; API trả 502 lần đầu thì chờ và hỏi lại.
