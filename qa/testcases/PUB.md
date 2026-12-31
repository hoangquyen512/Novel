---
id: PUB
updated: 2026-12-30
---

# Test cases — PUB

### TC-PUB-001 · Sửa ở bước xem lại
- br: BR-PUB-02
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/publishing.rules.test.ts
- status: active
- steps: Đổi số, tên, bỏ chọn được. Nội dung gửi kèm bị bỏ qua.

### TC-PUB-002 · Phải có chương đăng được
- br: BR-PUB-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/publishing.rules.test.ts
- status: active
- steps: Không chọn chương nào, hoặc toàn chương quá ngắn, thì bị chặn.

### TC-PUB-003 · Phần trước chương đầu
- br: BR-PUB-04
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/publishing.rules.test.ts
- status: active
- steps: Chọn thì nối vào đầu chương được đăng đầu tiên.

### TC-PUB-004 · Bìa chữ
- br: BR-PUB-05
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/publishing.rules.test.ts
- status: active
- steps: Tên dài hoặc viết hoa vẫn nằm trong bìa.

### TC-PUB-UI-001 · Một file Word thành truyện công khai
- br: BR-PUB-01, BR-PUB-02, BR-PUB-03
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/publishing.spec.ts
- status: active
- steps: Trùng số thì báo; sửa số, bỏ một chương, đăng; khách đọc được, không thấy chương đã bỏ.

### TC-PUB-UI-002 · Lời mở đầu và chương ngắn
- br: BR-PUB-03, BR-PUB-04
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/publishing.spec.ts
- status: active
- steps: Lời mở đầu vào chương 1 khi chọn. Chương dưới 50 ký tự lưu nháp.

### TC-PUB-UI-003 · File sai
- br: BR-PUB-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/publishing.spec.ts
- status: active
- steps: Chưa chọn file, .doc, file hỏng đều có câu hướng dẫn. File không có “Chương n” thành một chương.

### TC-PUB-UI-004 · Điện thoại
- br: BR-PUB-01
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/publishing.spec.ts
- status: active
- steps: Nút Đăng luôn trong tầm nhìn, trang không tràn ngang.

### TC-PUB-UI-005 · Thêm chương sau khi đăng
- br: BR-PUB-01
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/publishing.spec.ts
- status: active
- steps: Từ truyện vừa đăng, nhập thêm file Word thì chương mới hiện cho độc giả.

### TC-PUB-IMPORT-001 · Chương trùng số với truyện đã có
- br: BR-PUB-07
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/owner-pages.spec.ts
- status: active
- steps: Chưa chọn cách xử lý thì không thêm được. Bỏ qua thì giữ chương cũ, thay thì lấy bản trong file. Gõ sửa tên không mất chỗ đang gõ.

### TC-PUB-005 · Số chương của truyện đổi ver
- br: BR-PUB-08
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/publishing.rules.test.ts
- status: active
- steps: Nhiều kiểu tên chương, văn án, thông báo, chương chia đôi, ngoại truyện, số bị đảo. Không mất chữ, mã độc bị bỏ.

### TC-PUB-LIMIT-001 · File Word quá lớn với nơi đặt trang
- br: BR-PUB-10
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/small-uploads.spec.ts
- status: active
- steps: Báo ngay khi chọn file, không tải lên, có liên kết mở trang nhận file lớn.

### TC-PUB-LIMIT-002 · Ảnh bìa nặng và máy chủ đang ngủ
- br: BR-PUB-10
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/small-uploads.spec.ts
- status: active
- steps: Ảnh chụp vượt giới hạn được cắt nhỏ rồi đăng kèm truyện. API đang ngủ thì trang tự gửi lại file Word.
