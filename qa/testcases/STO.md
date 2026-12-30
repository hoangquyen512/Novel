---
feature: STO
updated: 2026-09-25
---

### TC-STO-001 · Tên và slug
- br: BR-STO-01
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/story.rules.test.ts
- steps: Tên rỗng hoặc ngắn hơn 3 ký tự bị từ chối. Gió mát biển thành slug gio-mat-bien. Đổi tên trên UI không đổi slug.

### TC-STO-002 · Tóm tắt
- br: BR-STO-02
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/story.rules.test.ts
- steps: Tóm tắt trên 1000 ký tự bị từ chối. Thẻ truyện rút còn tối đa 160 ký tự.

### TC-STO-004 · Tag
- br: BR-STO-04
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/story.rules.test.ts
- steps: Quá 5 tag hoặc tag chứa URL bị từ chối.

### TC-STO-006 · Công khai và tỉ lệ ảnh
- br: BR-STO-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/story.rules.test.ts
- steps: Không công khai khi thiếu ảnh 2:3 hoặc chưa có chương đã đăng. Thông báo hướng dẫn đăng chương nháp còn lại / nhập Word tự đăng.

### TC-STO-007 · Danh sách công khai
- br: BR-STO-07
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/story.rules.test.ts
- steps: Truyện nháp, chỉ link và đã xóa không vào khám phá.

### TC-STO-008 · Hạn khôi phục
- br: BR-STO-08
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/story.rules.test.ts
- steps: Trong 30 ngày thì khôi phục được. Sau 30 ngày thì không.

### TC-STO-UI-001 · Khách xem truyện công khai từ CSDL
- br: BR-STO-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/stories.spec.ts
- steps: Khám phá hiện Gió mát biển, Đêm cuối cùng, Mùa hè ngưng. Không hiện riêng tư, chỉ link.

### TC-STO-UI-002 · Riêng tư, chỉ link, tạm ngưng
- br: BR-STO-05
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/stories.spec.ts
- steps: Khách không mở nhật ký riêng. Mở được đường chỉ link. Tạm ngưng có cảnh báo.

### TC-STO-UI-003 · Chủ sửa, người khác không sửa
- br: BR-STO-11
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/stories.spec.ts
- steps: Bản nháp không công khai khi chưa có chương. Đổi tên giữ slug. Tác giả khác không thấy nút lưu.

### TC-STO-UI-004 · Tạo, xóa mềm, khôi phục
- br: BR-STO-08
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/stories.spec.ts
- steps: Form tạo truyện lưu CSDL. Xóa mềm vẫn ở danh sách của tôi. Khôi phục thành công.

### TC-STO-API-001 · Sửa đồng thời
- br: BR-STO-01
- type: api
- priority: P1
- automation: auto
- test_file: e2e/stories.spec.ts
- steps: Hai PATCH cùng version: một 200 và một 409 kèm bản hiện tại.

### TC-STO-API-002 · Reader không tạo truyện
- br: BR-STO-11
- type: api
- priority: P1
- automation: auto
- test_file: e2e/stories.spec.ts
- steps: Reader vừa đăng ký gọi POST /stories nhận 403.

### TC-STO-MINE-001 · Tìm, xóa, hoàn tác, khôi phục ở Truyện đã tạo
- br: BR-STO-08
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/owner-pages.spec.ts
- status: active
- steps: Tìm được tên không dấu. Xóa phải xác nhận. Hoàn tác ngay thì truyện công khai trở lại, khôi phục từ mục Đã xóa thì ở chế độ riêng tư.

### TC-STO-STUDIO-001 · Xóa từ trang Bìa và chương
- br: BR-STO-08
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/owner-pages.spec.ts
- status: active
- steps: Hỏi xác nhận và nói rõ 30 ngày, xóa xong về Truyện đã tạo, khách không mở được truyện nữa.
