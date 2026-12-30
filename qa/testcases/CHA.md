---
feature: CHA
updated: 2026-10-05
---

### TC-CHA-001 · Tiêu đề và độ dài khi đăng
- br: BR-CHA-01
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter.rules.test.ts
- status: active
- steps: Tiêu đề rỗng hoặc dài hơn 150 bị từ chối. Bản nháp ngắn được. Đăng cần ít nhất 50 ký tự.

### TC-CHA-002 · Tự động lưu và bản nháp trên máy
- br: BR-CHA-02
- type: e2e
- priority: P1
- automation: planned
- test_file:
- status: active
- steps: Ngừng gõ 3 giây thì thấy Đã lưu. Cắt mạng thì câu là Lỗi lưu — thử lại và mở lại vẫn còn chữ.

### TC-CHA-003 · Ba trạng thái
- br: BR-CHA-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter.rules.test.ts
- status: active
- steps: Chỉ draft→published, published→hidden, hidden→published. Độc giả không thấy nháp, chương ẩn, chương đã xóa.

### TC-CHA-007 · Số chương là duy nhất, sửa theo id
- br: BR-CHA-07
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Không tạo thêm cùng một số. Người đọc thấy number. API sửa dùng id.

### TC-CHA-004 · Kéo thứ tự không đổi số
- br: BR-CHA-04
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter.rules.test.ts
- status: active
- steps: display_order đổi, number của từng id giữ nguyên.

### TC-CHA-005 · Khóa lạc quan
- br: BR-CHA-05
- type: api
- priority: P1
- automation: planned
- test_file:
- status: active
- steps: If-Match lệch trả 409 CONFLICT_VERSION kèm current.

### TC-CHA-006 · Xóa mềm 30 ngày
- br: BR-CHA-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter.rules.test.ts
- status: active
- steps: Trong 30 ngày thì khôi phục được. Sau 30 ngày thì không.

### TC-CHA-008 · Người không phải chủ
- br: BR-CHA-08
- type: e2e
- priority: P1
- automation: planned
- test_file:
- status: active
- steps: Author khác không thấy nút nhập/sửa. API trả 403.

### TC-CHA-IMP-001 · Mẫu tiêu đề
- br: BR-CHA-IMP-01
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Nhận Chương 1, 01, số La Mã, các dấu - – — : ：. Không nhận Chuong, Chapter, số chữ.

### TC-CHA-IMP-002 · Tách thân chương
- br: BR-CHA-IMP-02
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Nội dung nằm giữa hai tiêu đề thuộc chương phía trên.

### TC-CHA-IMP-003 · Phần trước chương 1
- br: BR-CHA-IMP-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Lời tựa không nằm trong chương 1 và có cảnh báo PREAMBLE.

### TC-CHA-IMP-004 · Trùng số và nhảy số
- br: BR-CHA-IMP-04
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Không đánh lại số. Xác nhận bị chặn cho tới khi bỏ chương trùng.

### TC-CHA-IMP-005 · Giữ đậm nghiêng
- br: BR-CHA-IMP-05
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: strong và em còn trong HTML chương.

### TC-CHA-IMP-006 · Lọc XSS
- br: BR-CHA-IMP-06
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter.rules.test.ts
- status: active
- steps: Script và onerror biến mất. Chữ đậm còn.

### TC-CHA-IMP-007 · Giới hạn 20MB và 2000 chương
- br: BR-CHA-IMP-07
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: .doc và file quá 20MB bị từ chối. 2001 chương trả IMPORT_LIMIT_CHAPTERS.

### TC-CHA-IMP-008 · Sửa xem trước
- br: BR-CHA-IMP-08
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Gộp và tách đổi danh sách xem trước, chưa tạo chương.

### TC-CHA-IMP-009 · Xác nhận đăng chương, không công khai truyện
- br: BR-CHA-IMP-09
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Chương mới resolution create. Confirm đặt status published khi đủ dài; ngắn thì draft. Truyện không tự công khai.

### TC-CHA-IMP-013 · Đăng hàng loạt chương nháp còn lại
- br: BR-CHA-IMP-09
- type: api
- priority: P1
- automation: planned
- status: active
- steps: POST /stories/{slug}/chapters/publish-drafts đăng mọi draft đủ 50 ký tự; bỏ qua quá ngắn; không đổi visibility truyện.

### TC-CHA-IMP-010 · Số đã có
- br: BR-CHA-IMP-10
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Cảnh báo EXISTING_NUMBER. Tạo thêm cùng số bị chặn. Ghi đè thì qua.

### TC-CHA-IMP-011 · Không có tiêu đề
- br: BR-CHA-IMP-11
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: fallback choose, không lỗi cứng. Có thể nhận cả file thành một chương.

### TC-CHA-IMP-012 · Script trong đoạn văn
- br: BR-CHA-IMP-02
- type: unit
- priority: P0
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Thẻ script trong đoạn văn không còn trong nội dung chương.

### TC-CHA-IMP-013 · File docx mẫu
- br: BR-CHA-IMP-05
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-docx.test.ts
- status: active
- steps: File docx thật tách đúng và giữ chữ đậm. Có file mẫu trùng số, nhảy số, không tiêu đề.

### TC-CHA-IMP-014 · Bộ đọc .docx
- br: BR-CHA-IMP-02, BR-CHA-IMP-05
- type: unit
- priority: P0
- automation: auto
- test_file: apps/api/test/docx-reader.test.ts
- status: active
- steps: Gộp run, giữ đậm nghiêng, nhận Heading qua styles.xml, bỏ mục lục và chữ đã xóa. File hỏng báo lỗi rõ.

### TC-CHA-IMP-015 · Dạng tiêu đề mở rộng
- br: BR-CHA-IMP-12
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter-import.rules.test.ts
- status: active
- steps: Nhận dấu chấm, ngoặc tròn, dòng in đậm, phiên ngoại, không dấu cách. Không nhận Chương 1.5.

### TC-CHA-IMP-016 · Tên truyện gợi ý
- br: BR-CHA-IMP-13
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/docx-reader.test.ts
- status: active
- steps: Lấy dòng đầu là Heading, in đậm hoặc đứng một mình. Không lấy tiêu đề chương hay câu văn.

### TC-CHA-IMP-017 · File Word dài
- br: BR-CHA-IMP-07
- type: unit
- priority: P0
- automation: auto
- test_file: apps/api/test/docx-reader.test.ts
- status: active
- steps: Đọc theo từng khúc cho cùng kết quả ở mọi chỗ cắt. File nhỏ nhưng bung ra hơn 200MB XML vẫn đọc được. Vượt trần an toàn thì báo file quá lớn.

### TC-CHA-REG-001 · Nháp không làm mới trang chủ
- br: BR-CHA-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/chapter.rules.test.ts
- status: active
- steps: lastPublishedAt bỏ qua draft và hidden.

### TC-CHA-005-P2 · Lịch sử phiên bản
- br: BR-CHA-03
- type: unit
- priority: P2
- automation: planned
- test_file:
- status: active
- steps: Chưa làm. Không có bảng chapter_versions.
