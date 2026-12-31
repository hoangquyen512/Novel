---
id: CHANGE-VER
name: Đổi tên nhân vật (Change Version)
status: done
version: 0.3
depends_on: [WEB-FETCH, DOCX-PDF, PUB]
source: change-version.js, tools.html, account/tool-publish.js, change-version.test.js
updated: 2026-12-31
---

## 1. Mục tiêu & phạm vi
Thay họ/tên nhân vật trong nội dung truyện theo mapping user nhập, tôn trọng ranh giới từ (tiếng Việt có dấu), không phá từ thường trùng chữ.

## 2. Vai trò & quyền
| Hành động | Chủ trang |
|---|---|
| Nhập mapping cũ → mới và áp dụng | ✓ |

## 3. Business Rules
- BR-CHANGE-VER-01: Thay tên riêng theo word-boundary (Unicode chữ Việt); không thay substring nằm trong từ khác.
- BR-CHANGE-VER-02: Phân biệt họ / tên đệm+tên; hỗ trợ biến thể viết HOA của họ tên đầy đủ.
- BR-CHANGE-VER-03: `properNameReplace` chỉ thay đúng kiểu chữ hoa/thường của tên riêng, không đụng từ thường (ví dụ không đổi "vô dụng").
- BR-CHANGE-VER-04: Nếu old === new hoặc chuỗi trống → không thay, count = 0.
- BR-CHANGE-VER-05: Sau khi đổi, user có thể xuất draft HTML với nội dung đã thay.
- BR-CHANGE-VER-06: Trước khi đổi, tên gốc A/B phải tìm thấy trong truyện. Chỉ sai hoa/thường → tự sửa. Sai chữ, sai thứ tự, thiếu dấu hoặc chỉ nhập một phần tên → không xuất file; hiện gợi ý với nút "Dùng …" và "Vẫn dùng …" (tên không có trong truyện thì chỉ có "Vẫn dùng …").
- BR-CHANGE-VER-07: Tên một âm tiết (VD "Thần" của "Tiêu Thần") không đổi khi nằm trong tên riêng khác ("Tử Thần Điện") hoặc là từ thường ở đầu câu ("Thần tuân chỉ"). Ngoại lệ: "Diễm Môn" vẫn đổi nếu truyện cũng viết "Diễm môn". Việc phân biệt dựa trên khảo sát cả truyện (`analyzeStory`), không theo từng chương.
- BR-CHANGE-VER-08: Chuỗi đã đổi không bị bước sau đổi tiếp (Lăng → Vương không thành Tiêu khi họ cũ của B là Vương).
- BR-CHANGE-VER-09: Cụm nhập ở ô "Giữ nguyên, không đổi" (cách nhau bằng dấu phẩy) không bị đổi.
- BR-CHANGE-VER-10: Họ được đổi ở mọi tên cùng họ; kết quả phải liệt kê các tên khác đã đổi họ theo và số chỗ đã giữ nguyên.
- BR-CHANGE-VER-11: Tên nhập và nội dung được chuẩn hoá Unicode NFC, bỏ khoảng trắng thừa trước khi so.
- BR-CHANGE-VER-12: Tên gọi tắt cũng được đổi: "Dạ Hàn" → "Nhất Bác", "Tiểu Hàn" → "Tiểu Bác", "Văn Văn" → "Bác Bác"; họ tên ba chữ bị viết thiếu chữ cuối ("Lăng Dạ") → họ tên mới đầy đủ.
- BR-CHANGE-VER-13: Ô "Đổi ver xong thì đăng truyện luôn" bật sẵn: đổi tên thành công thì các chương đã đổi được đăng công khai ngay, không tạo file trung gian. File HTML vẫn tải được bằng nút ở phần kết quả. Bỏ chọn thì chỉ tải HTML như trước.
- BR-CHANGE-VER-14: Phải có tên truyện (3–100 ký tự, điền sẵn theo truyện vừa tải) và thể loại trước khi đổi và đăng.
- BR-CHANGE-VER-15: Đổi ver lại cùng một truyện vừa đăng thì cập nhật truyện đó, không tạo truyện thứ hai.
- BR-CHANGE-VER-16: Đăng lỗi thì giữ kết quả đổi tên và có nút Đăng lại; gửi lại không làm trùng truyện.
- BR-CHANGE-VER-17: Chưa nối được với phần đăng truyện thì có thông báo; đổi ver và tải HTML vẫn dùng được.

## 4. Luồng & trạng thái
Có draft → tab Đổi ver → nhập tên gốc A/B (và cụm giữ nguyên) → chọn thể loại → kiểm tra tên → đổi → đăng lên trang (hoặc tải HTML) → xem danh sách tên cùng họ/chỗ giữ nguyên → Xem truyện / Bìa và chương / Tải file HTML.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| Tên gốc A / B | string | ✓ | Không rỗng; phải có trong truyện (BR-06) |
| Tên đích A / B | string | ✓ | Cố định, không sửa được |
| Giữ nguyên | string | – | Nhiều cụm, cách nhau bằng dấu phẩy |

## 6. Tác động tới chức năng khác
Phụ thuộc nội dung từ WEB-FETCH hoặc DOCX-PDF. Ảnh hưởng HTML-EXPORT. Đăng truyện theo luật của PUB (BR-PUB-08, 09).

## 7. Open questions
- [x] Mapping chồng lấn (A→B rồi B→C): không đổi tiếp, xem BR-08.
- [ ] Tên truyện trong file xuất vẫn là tên gốc, có cần đổi theo không?

## 8. Change log
- 2026-12-31 v0.3 — đổi ver xong thì đăng truyện luôn (BR-13…17).
- 2026-09-24 v0.1 — draft-from-code từ change-version.js (chưa có file test riêng).
- 2026-12-25 v0.2 — sửa lỗi ra "Vương Dạ Hàn" và "Tử Chiến Điện"; thêm kiểm tra tên gốc, ô giữ nguyên, `change-version.test.js` (BR-06…12).
