---
id: DOCX-PDF
name: Parse DOCX / PDF thành story
status: done
version: 0.1
depends_on: []
source: docx-extract.js, docx-fast.js, docx-story.js, server.js /api/parse-docx
updated: 2026-09-24
---

## 1. Mục tiêu & phạm vi
Cho phép Guest upload `.docx` (server) hoặc chọn PDF (client) để tách tiêu đề, chương, nội dung thành cùng cấu trúc story dùng cho Change Version / xuất HTML.

Ngoài phạm vi: `.doc` cũ, PDF scan không có text layer (OCR).

## 2. Vai trò & quyền
| Hành động | Guest |
|---|---|
| Upload DOCX ≤ 60MB | ✓ |
| Parse PDF phía client | ✓ |

## 3. Business Rules
- BR-DOCX-PDF-01: `/api/parse-docx` chỉ nhận file `.docx` (hoặc mimetype tương ứng); file khác bị từ chối.
- BR-DOCX-PDF-02: Giới hạn kích thước upload DOCX là 60MB; vượt quá → lỗi rõ.
- BR-DOCX-PDF-03: Heading chương được nhận diện và tách thành danh sách chapters; bỏ mục lục rỗng / heading không có nội dung.
- BR-DOCX-PDF-04: Tiêu đề story ưu tiên từ nội dung/filename an toàn; không để path traversal trong tên file tạm.
- BR-DOCX-PDF-05: PDF: chuyển text items thành paragraphs rồi story HTML cùng quy ước với DOCX.

## 4. Luồng & trạng thái
DOCX: multer → extract → docx-story → JSON story. PDF: pdf.js client → paragraphs → story.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| file | multipart | ✓ (DOCX) | .docx, ≤ 60MB |

## 6. Tác động tới chức năng khác
Đầu vào CHANGE-VER / HTML-EXPORT khi nguồn là file.

## 7. Open questions
- [ ] Có hỗ trợ chính thức PDF upload qua API server không, hay chỉ client?

## 8. Change log
- 2026-09-24 v0.1 — draft-from-code từ docx-* / pdf-sample tests.
