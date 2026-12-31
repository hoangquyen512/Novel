---
id: ACC-AUTH
updated: 2026-12-30
---

# Test cases — ACC-AUTH

### TC-ACC-VAL-001 · Bút danh
- br: BR-ACC-05
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/policy.test.ts
- status: active

### TC-AUTHZ-STORY-UPDATE-OWNER · Quyền sửa truyện theo chủ sở hữu
- br: BR-ACC-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/policy.test.ts
- status: active

### TC-ACC-GUEST-001 · Khách đi từ trang chủ tới chương, không thấy nút đăng ký hay đăng nhập, không gọi API tài khoản
- br: BR-ACC-01
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/accounts.spec.ts
- status: active

Khách đi từ trang chủ tới chương, không thấy nút đăng ký hay đăng nhập, không gọi API tài khoản.

### TC-ACC-GUEST-002 · Đường dẫn cũ chuyển đúng chỗ
- br: BR-ACC-02, BR-ACC-03
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/accounts.spec.ts
- status: active

Đường dẫn cũ chuyển đúng chỗ. API đăng ký, đăng nhập, quên mật khẩu trả 404.

### TC-ACC-GUEST-003 · Khách gửi báo lỗi từ menu Thêm, kèm trang vừa đứng
- br: BR-ACC-01, BR-FEEDBACK-04, BR-FEEDBACK-05
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/accounts.spec.ts
- status: active

Khách gửi báo lỗi từ menu Thêm, kèm trang vừa đứng. Máy chủ đang ngủ hoặc mất câu trả lời thì trang tự gửi lại, chủ trang chỉ thấy một góp ý và đánh dấu xử lý được.
