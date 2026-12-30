---
id: ACC-AUTH                 # Chữ HOA + số, ngăn cách bằng dấu gạch; trùng tên file (ACC-AUTH.md)
name: Đăng ký / đăng nhập
status: developing           # planned | developing | done | deprecated
version: 0.1
depends_on: []               # ID các feature mà feature này phụ thuộc, ví dụ [ACC-ROLE]
source:                      # Link Confluence / file BA / PR / ticket
updated: YYYY-MM-DD
---

## 1. Mục tiêu & phạm vi
(Tính năng giải quyết vấn đề gì, trong phạm vi nào, NGOÀI phạm vi là gì.)

## 2. Vai trò & quyền
| Hành động | Guest | Reader | Author | Moderator | Admin |
|---|---|---|---|---|---|
| ... | ✓ | ✓ | | | |

## 3. Business Rules
<!-- Mỗi rule một dòng, đúng định dạng "- BR-<FEATURE>-NN: nội dung". Số BR ổn định: không đổi số,
     không tái sử dụng. Bỏ rule thì thêm [DEPRECATED] vào cuối dòng. -->
- BR-ACC-AUTH-01: Email là duy nhất, không phân biệt hoa thường.
- BR-ACC-AUTH-02: Mật khẩu tối thiểu 8 ký tự, gồm chữ và số.

## 4. Luồng & trạng thái
(Luồng chính, luồng thay thế, sơ đồ trạng thái nếu có: trạng thái nào được chuyển sang trạng thái nào.)

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|

## 6. Tác động tới chức năng khác
(Feature nào đọc/ghi cùng dữ liệu, hoặc bị chặn bởi feature này.)

## 7. Open questions
- [ ] (Điểm mơ hồ cần BA/PO xác nhận. Đóng lại bằng [x] kèm câu trả lời và ngày.)

## 8. Change log
- YYYY-MM-DD v0.1 — Khởi tạo từ <nguồn>.
