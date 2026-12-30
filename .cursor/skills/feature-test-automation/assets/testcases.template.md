---
feature: ACC-AUTH            # trùng id của spec (và tên file)
updated: YYYY-MM-DD
---

# Test case – ACC-AUTH

<!-- Quy ước:
     - ID: TC-<FEATURE>-NNN, luôn 3 chữ số, ổn định (không đổi số, không tái sử dụng).
     - Các dòng "- br / type / priority / automation / test_file / status" được script đọc, giữ đúng tên khóa.
     - type: functional | negative | boundary | permission | state | data | integration | security | regression
     - priority: P1 (tiền, quyền, mất dữ liệu, luồng lõi) | P2 | P3
     - automation: auto | manual | planned
     - status: active | obsolete | needs-review
     - Test tự động PHẢI chứa TC-ID trong tên test, ví dụ "[TC-ACC-AUTH-001] Đăng nhập thành công". -->

### TC-ACC-AUTH-001 · Đăng ký thành công với email hợp lệ
- br: BR-ACC-AUTH-01, BR-ACC-AUTH-02
- type: functional
- priority: P1
- automation: planned
- test_file:
- status: active
- given: Chưa có tài khoản nào dùng email test01@example.com
- when: Guest gửi form đăng ký với email đó và mật khẩu "Abcd1234"
- then: Tạo tài khoản vai trò Reader; hệ thống gửi email xác minh; mật khẩu lưu dạng băm

### TC-ACC-AUTH-002 · Từ chối đăng ký khi email đã tồn tại (khác hoa thường)
- br: BR-ACC-AUTH-01
- type: negative
- priority: P1
- automation: planned
- test_file:
- status: active
- given: Đã có tài khoản email test01@example.com
- when: Guest đăng ký với email TEST01@Example.com
- then: Đăng ký bị từ chối, thông báo email đã được sử dụng; không tạo bản ghi mới
