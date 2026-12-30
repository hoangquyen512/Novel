# Test cases: DIS-HOME

updated: 2026-12-30

### TC-DIS-HOME-001 · Gioi han khoi va trang xem them
- br: BR-DIS-HOME-01
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/home.spec.ts
- status: active

Given trang chu co du lieu seed
When khach bam Xem them o Truyen moi
Then trang danh sach giu dung thu tu, khong cuon vo han tren trang chu

### TC-DIS-HOME-002 · Khối hot bỏ truyện không có lượt đọc
- br: BR-DIS-HOME-02
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/home.rules.test.ts
- status: active

When xếp khối hot
Then theo lượt đọc trong 7 ngày, bỏ truyện riêng tư, đã xóa và truyện không có lượt đọc

### TC-DIS-HOME-003 · Truyen moi theo publishedAt
- br: BR-DIS-HOME-03
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/home.rules.test.ts
- status: active

When sap khoi Truyen moi
Then thu tu giam dan theo publishedAt, bo nhap, rieng tu, da xoa

### TC-DIS-HOME-004 · Moi cap nhat chi truyen dang ra
- br: BR-DIS-HOME-04
- type: unit
- priority: P1
- automation: auto
- test_file: apps/api/test/home.rules.test.ts
- status: active

When sap khoi Moi cap nhat
Then chi truyen dang ra, theo thoi diem dang chuong gan nhat

### TC-DIS-HOME-SHELF-002 · Đọc tiếp nhớ trên thiết bị
- br: BR-DIS-HOME-05
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/shelf.spec.ts
- status: active

When khách đã mở chương 2 rồi về trang chủ
Then thấy Đọc tiếp đúng chương 2, không thấy truyện không còn

### TC-DIS-GENRE-001 · Hai thể loại, không hỏi tuổi
- br: BR-DIS-HOME-02, BR-STO-04
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/shelf.spec.ts
- status: active

When khách mở trang chủ, trang thể loại và một truyện trước đây gắn 18+
Then chỉ có Cổ trang và Hiện đại, trang thể loại hiện tên có dấu, truyện và chương mở ngay

### TC-DIS-HOME-006 · HTML may chu da co truyen
- br: BR-DIS-HOME-06
- type: e2e
- priority: P1
- automation: auto
- test_file: e2e/home.spec.ts
- status: active

When tai HTML /
Then ten truyen cong khai co trong HTML

### TC-DIS-HOME-007 · Cache cong khai va request hong khong thanh 500
- br: BR-DIS-HOME-07
- type: api
- priority: P1
- automation: auto
- test_file: e2e/home.spec.ts
- status: active

When goi /api/v1/home
Then Cache-Control co s-maxage=30
When goi khoi khong ton tai
Then 400 VALIDATION_FAILED
When goi tiep tuc doc chua dang nhap
Then 401
