---
feature: RD
updated: 2026-09-25
---

### TC-RD-POS-001 · Id khối ổn định
- br: BR-RD-POS-01
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/block.rules.test.ts
- steps: Sửa ít giữ id. Jaccard dưới 0,5 thì id cũ bị thay. Đoạn ngắn đổi ký tự thì id mới. Tách đoạn làm trùng id thì bản sau nhận id mới. Editor bỏ id nhưng chữ không đổi thì giữ id cũ.

### TC-RD-POS-002 · Khối đã mất
- br: BR-RD-POS-02
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/block.rules.test.ts
- steps: Khối mất thì đứng ở khối còn sống ngay trước. Không có khối trước thì khối đầu. Offset dài hơn đoạn thì kẹp cuối đoạn.

### TC-RD-POS-004 · Hai thiết bị
- br: BR-RD-POS-04
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/block.rules.test.ts
- steps: Lệch từ 5 giây thì bản mới hơn thắng. Lệch dưới 5 giây thì displayOrder lớn hơn thắng. Cùng chương thì order_index lớn hơn.

### TC-RD-POS-005 · Tỉ lệ ký tự
- br: BR-RD-POS-05
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/block.rules.test.ts
- steps: Thanh tiến độ đếm ký tự đã đi qua, không dùng phần trăm cuộn.

### TC-RD-POS-006 · Tần suất ghi
- br: BR-RD-POS-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/block.rules.test.ts
- steps: Đổi khối thì ghi ngay. Cùng khối thì chờ 1,5 giây.

### TC-RD-POS-008 · Đúng câu sau khi tải lại
- br: BR-RD-POS-08
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/reading.spec.ts
- steps: Đăng nhập độc giả, mở chương 2 của Gió mát biển. Câu mốc giữa hiên nhà nằm trong nửa trên khung. Đổi cỡ chữ 2xl và nền sepia, câu vẫn nằm trong nửa trên.

### TC-RD-01 · Trang truyện
- br: BR-RD-01
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/reading.spec.ts
- steps: Trang Gió mát biển hiện tóm tắt, mục lục Hiên nhà và tổng chữ lấy từ cơ sở dữ liệu.

### TC-RD-03 · Chương không đăng
- br: BR-RD-03
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/reading.spec.ts
- steps: Số chương không có trả 404. Chương đã đăng hiện nội dung.

### TC-RD-02 · Đổi cỡ chữ không mất câu
- br: BR-RD-02
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/reading.spec.ts
- steps: Trong TC-RD-POS-008, đổi cỡ 2xl và nền sepia. Câu đã lưu vẫn nằm trong nửa trên khung.

### TC-RD-POS-003 · Chưa coi là đọc xong khi chỉ mở chương
- br: BR-RD-POS-03
- type: unit
- priority: P1
- automation: planned
- test_file:
- steps: Mở chương không đặt cờ đọc xong. Chỉ khối cuối trong khung nhìn mới đặt cờ. Chưa có test tự động riêng.

### TC-RD-POS-007 · Hàng đợi khi mất mạng
- br: BR-RD-POS-07
- type: e2e
- priority: P1
- automation: planned
- test_file:
- steps: Mất mạng vẫn giữ IndexedDB và gửi lại cùng khóa. Chưa giả lập mạng đứt trong Playwright.

### TC-RD-05 · Tủ truyện và Đọc tiếp
- br: BR-RD-04
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/reading.spec.ts
- steps: Đọc tiếp hiện chương 2. Chuyển sang Đọc sau không sinh 400. Bấm tiếp tục vẫn mở đúng câu đã lưu.

### TC-RD-CHAPTERS-001 · Nhóm 50 chương và đảo thứ tự
- br: BR-RD-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/chapters.spec.ts
- steps: Truyện 120 chương trên điện thoại chỉ hiện 50 chương. Chọn nhóm 101–120 thì hiện 20 chương. Đảo thứ tự thì chương 120 lên đầu. Nút xem tiếp chuyển nhóm. Mỗi dòng cao từ 44px, trang không tràn ngang.

### TC-RD-CHAPTERS-002 · Tìm chương
- br: BR-RD-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/chapters.spec.ts
- steps: Gõ tên không dấu vẫn ra chương. Không khớp thì báo rõ. Gõ số rồi Enter thì mở đúng chương.

### TC-RD-CHAPTERS-003 · Mở đúng chỗ đang đọc
- br: BR-RD-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/chapters.spec.ts
- steps: Đang đọc chương 77 thì nút chính là Đọc tiếp chương 77, danh sách mở nhóm có chương 77 và ghi Đang đọc.

### TC-RD-CHAPTERS-004 · Ô số cho truyện không có tên chương
- br: BR-RD-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/chapters.spec.ts
- steps: Hiện ô số rộng từ 44px, trình đọc màn hình vẫn nghe Chương 12.

### TC-RD-CHAPTERS-005 · HTML danh sách chương
- br: BR-RD-06
- type: unit
- priority: P1
- automation: auto
- test_file: home-render.test.js
- steps: Bỏ phần tên trùng số chương, giữ tên thật, chặn mã HTML, đủ liên kết khi tắt JavaScript, truyện chưa có chương thì nói rõ.

### TC-RD-SETTINGS-001 · Cỡ chữ và màu nền khi đọc
- br: BR-RD-02
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/reader.spec.ts
- status: active
- steps: Đổi cỡ chữ vẫn đứng ở đoạn đang đọc. Tải lại trang vẫn giữ cỡ chữ và nền tối.

### TC-RD-SETTINGS-002 · Mở chương không có
- br: BR-RD-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/reader.spec.ts
- status: active
- steps: Báo không mở được chương và có đường về danh sách chương.

### TC-RD-POS-009 · Thay nội dung chương chỉ ghi đoạn có thay đổi
- br: BR-RD-POS-01
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/block.rules.test.ts
- status: active
- steps: Đoạn giữ nguyên không ghi lại, đoạn mới được thêm, đoạn sửa hoặc quay lại được cập nhật, đoạn mất được đánh dấu.

### TC-RD-WAKE-001 · Trang đọc chờ máy chủ thức dậy
- br: BR-RD-07
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/waking.spec.ts
- status: active
- steps: API trả 502 hai lần rồi chạy lại: chương tự hiện, không báo lỗi.
