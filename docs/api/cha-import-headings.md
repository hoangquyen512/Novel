# Nhận diện tiêu đề chương khi nhập .docx

Một đoạn văn là tiêu đề chỉ khi **cả dòng** khớp, sau khi cắt trắng hai đầu và gom khoảng trắng liên tiếp thành một dấu cách. Không khớp giữa câu.

Tiền tố: `Chương` (không phân biệt hoa thường theo locale `vi`), có hoặc không có dấu cách trước số (`Chương12`). Không nhận `Chuong`, `Chapter`, `Ch.` Ngoài ra có `Phiên ngoại` / `Ngoại truyện`, xem mã P-EX.

"Dòng tiêu đề" trong bảng dưới là dòng dùng style Heading của Word hoặc in đậm cả dòng.

## Danh mục mẫu

| Mã | Ý nghĩa | Ví dụ đúng | Ví dụ sai |
|---|---|---|---|
| P-AR | Số thường, `0` đứng đầu được bỏ khi lấy giá trị | `Chương 1`, `Chương 01`, `Chương 12` | `Chương một`, `Chương 0` |
| P-RO | Số La Mã chuẩn, hoa hoặc thường | `Chương I`, `Chương iv`, `Chương IX` | `Chương IIII`, `Chương XD` |
| S-NONE | Hết dòng ngay sau số | `Chương 5` | `Chương 5 là một buổi sáng` |
| S-HY | Tên sau dấu `-` | `Chương 1 - Gặp lại` | |
| S-EN | Tên sau dấu `–` | `Chương 2 – Mưa` | |
| S-EM | Tên sau dấu `—` | `Chương 3 — Đêm` | |
| S-COL | Tên sau `:` hoặc `：` | `Chương 4: Sáng`, `Chương 4：Sáng` | |
| S-DOT | Tên sau dấu `.` | `Chương 5. Trưa` | `Chương 1.5` (số lẻ) |
| S-PAR | Tên nằm trọn trong ngoặc tròn | `Chương 6 (thượng)` | `Chương 6 (thượng) còn tiếp` |
| S-STY | Tên cách số một dấu cách, chỉ nhận ở dòng tiêu đề | **`Chương 7 Gặp lại`** | `Chương 7 là một buổi sáng` gõ như đoạn thường |
| P-EX | Phiên ngoại, ngoại truyện; đánh số nối tiếp chương đứng trước | `Phiên ngoại 1: Đám cưới` | |

Thứ tự kiểm tra số: nếu token đầu là toàn chữ số thì P-AR, ngược lại thử P-RO. Không khớp thì cả dòng không phải tiêu đề.

Giá trị `number` là số nguyên của token đó (`01` → 1, `IV` → 4). Hệ thống không tự đánh lại số cho liên tục; trang Tạo truyện có nút “Đánh số lại” khi số bị trùng hoặc thiếu.

Mục lục: đoạn dùng style TOC của Word bị bỏ, dòng mục lục gõ tay trùng với tiêu đề chương phía sau cũng bị bỏ.

Muốn thêm một dạng tiêu đề sau này: thêm một mã vào bảng này và một nhánh trong `matchChapterHeading` (`apps/api/src/catalog/chapter-import.rules.ts`). Không nhét thêm dạng vào regex của module đổi ver.
