---
id: ADMIN
updated: 2026-12-30
---

# Test cases — ADMIN

### TC-ADM-AUTH-001 · Đúng tài khoản thì có phiên, sai thì không
- br: BR-ADMIN-01
- type: unit
- priority: P1
- automation: auto
- test_file: admin-auth.test.js
- status: active

Đúng tài khoản thì có phiên, sai thì không.

### TC-ADM-AUTH-002 · Cookie bị sửa, hết hạn hoặc ký bằng khóa khác bị từ chối
- br: BR-ADMIN-02
- type: unit
- priority: P1
- automation: auto
- test_file: admin-auth.test.js
- status: active

Cookie bị sửa, hết hạn hoặc ký bằng khóa khác bị từ chối.

### TC-ADM-AUTH-003 · Đổi mật khẩu thì phiên cũ hết hiệu lực
- br: BR-ADMIN-07
- type: unit
- priority: P1
- automation: auto
- test_file: admin-auth.test.js
- status: active

Đổi mật khẩu thì phiên cũ hết hiệu lực.

### TC-ADM-AUTH-004 · Sai 10 lần thì chặn 15 phút, theo từng địa chỉ
- br: BR-ADMIN-06
- type: unit
- priority: P1
- automation: auto
- test_file: admin-auth.test.js
- status: active

Sai 10 lần thì chặn 15 phút, theo từng địa chỉ.

### TC-ADM-AUTH-005 · Chưa đặt mật khẩu thì không ai vào được
- br: BR-ADMIN-04
- type: unit
- priority: P1
- automation: auto
- test_file: admin-auth.test.js
- status: active

Chưa đặt mật khẩu thì không ai vào được.

### TC-ADM-HUB-001 · Một lần đăng nhập mở được Tạo truyện, Truyện đã tạo, Tải và đổi ver, Log lỗi
- br: BR-ADMIN-03, BR-ACC-08
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/admin-hub.spec.ts
- status: active

Một lần đăng nhập mở được Tạo truyện, Truyện đã tạo, Tải và đổi ver, Log lỗi.

### TC-ADM-GATE-001 · Khách vào trang hay API của chủ trang thì bị chặn; đăng nhập xong về đúng trang
- br: BR-ADMIN-03, BR-ACC-04
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/admin-hub.spec.ts
- status: active

Khách vào trang hay API của chủ trang thì bị chặn; đăng nhập xong về đúng trang.

### TC-ADM-GATE-002 · Sai mật khẩu báo lỗi
- br: BR-ADMIN-01, BR-ADMIN-08
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/admin-hub.spec.ts
- status: active

Sai mật khẩu báo lỗi. next trỏ ra ngoài bị bỏ qua.

### TC-ADM-GATE-003 · Đăng xuất thì trang và API đăng truyện đều khóa, dùng lại cookie cũ cũng không được
- br: BR-ADMIN-05
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/admin-hub.spec.ts
- status: active

Đăng xuất thì trang và API đăng truyện đều khóa, dùng lại cookie cũ cũng không được.

### TC-ADM-NAME-001 · Đổi được tên tác giả, tên trùng bị từ chối
- br: BR-ACC-05
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/admin-hub.spec.ts
- status: active

Đổi được tên tác giả, tên trùng bị từ chối.

### TC-ADM-TABS-001 · Mở nhiều tab quản trị cùng lúc
- br: BR-ADMIN-10
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/owner-pages.spec.ts
- status: active
- steps: Mở thêm tab thứ hai thì tab đầu vẫn tải file lên được, không báo lỗi mã CSRF.

### TC-ADM-READER-001 · Vercel chưa đủ mật khẩu và khóa nội bộ
- br: BR-ADMIN-11
- type: api
- priority: P1
- automation: auto
- test_file: proxy.test.js
- status: active
- steps: Trang chủ có truyện. Trang của chủ trang chuyển hướng giữ nguyên đường dẫn. Tải truyện và đăng nhập trả 404. Góp ý đi thẳng vào API, kèm địa chỉ người gửi.

### TC-ADM-VERCEL-001 · Vercel có đủ mật khẩu và khóa nội bộ
- br: BR-ADMIN-11, BR-ADMIN-12
- type: api
- priority: P1
- automation: auto
- test_file: proxy.test.js
- status: active
- steps: Đăng nhập và mở Tạo truyện, Truyện đã tạo tại chỗ. Phiên dùng được ở bản chạy khác. Đổi ver và file lớn chuyển sang trang kia, công cụ tải trả 404. API đang ngủ thì hiện trang chờ.

### TC-ADM-LIMIT-001 · Sai 10 lần thì chặn, hết 15 phút mở lại
- br: BR-ADMIN-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/login-limit.test.ts
- status: active
- steps: Chặn đúng địa chỉ đó, địa chỉ khác vẫn vào được, dòng cũ được dọn.

### TC-ADM-LIMIT-002 · Nhiều yêu cầu cùng lúc không lọt giới hạn
- br: BR-ADMIN-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/login-limit.test.ts
- status: active
- steps: 50 yêu cầu gửi cùng lúc, tối đa 10 yêu cầu được thử mật khẩu.

### TC-ADM-LIMIT-003 · Đăng nhập đúng thì xóa các lần sai
- br: BR-ADMIN-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/login-limit.test.ts
- status: active
- steps: Chỉ xóa của địa chỉ đó, không đụng dòng đăng nhập khác trong bảng.
