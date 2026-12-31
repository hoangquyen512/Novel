---
id: PUB
name: Tạo truyện từ file Word
status: done
version: 1.3
depends_on: [ACC-AUTH, STO, CHA]
source: Yêu cầu chủ trang 2026-12-30 (chỉ cần menu Tạo truyện, tải Word, tự tách chương, đăng; không duyệt tác giả)
updated: 2026-12-31
---

## 1. Mục tiêu & phạm vi
Chủ trang biến một file Word thành một truyện công khai trên một trang duy nhất (`/truyen-moi`).

Ngoài phạm vi: sửa tên, giới thiệu, tình trạng sau khi đăng (API có, chưa có màn hình; thể loại đổi được ở trang Bìa và chương); file .doc cũ.

## 2. Vai trò & quyền
| Hành động | Guest | Reader | Author | Moderator | Admin |
|---|---|---|---|---|---|
| Xem trước, đăng (API) | | | ✓ | ✓ | ✓ |
| Thấy menu Tạo truyện | | | ✓ | | ✓ |

## 3. Business Rules
- BR-PUB-01: Đăng là một gói: truyện, bìa, chương và công khai cùng thành công, hoặc không để lại gì. Gửi lại cùng Idempotency-Key và cùng nội dung thì không tạo truyện thứ hai.
- BR-PUB-02: Ở bước xem lại chỉ đổi được số, tên và việc chọn chương. Nội dung chương luôn lấy từ file, không nhận từ trình duyệt. (Riêng trang Đổi ver gửi thẳng chương đã đổi tên, xem BR-PUB-08.)
- BR-PUB-03: Phải có ít nhất một chương được chọn đủ 50 ký tự. Chương ngắn hơn lưu nháp. Số chương được chọn không được trùng hay trống.
- BR-PUB-04: Phần trước chương đầu không được đăng, trừ khi chủ trang chọn đưa vào đầu chương đầu tiên.
- BR-PUB-05: Không chọn ảnh bìa thì hệ thống tạo bìa chữ từ tên truyện.
- BR-PUB-06: File không có dòng “Chương n” thì cả file là một chương và có thông báo.
- BR-PUB-07: Thêm file Word vào truyện đã có mà trùng số chương thì phải chọn bỏ qua hoặc thay bản cũ, không tự ghi đè.
- BR-PUB-08: Chương từ trang Đổi ver (`POST /publishing/text`) giữ số ghi trong tên chương. Phần không có số (văn án, thông báo) và phần chia đôi cùng số được gộp vào chương bên cạnh; phần đứng sau chương cuối nhận số tiếp theo. Số bị đảo ngược thì đánh lại từ 1. Nội dung được làm sạch ở máy chủ.
- BR-PUB-09: Gửi kèm `slug` thì thay nội dung truyện đó: chương trùng số bị ghi đè, chương mới được thêm. Lỗi giữa chừng không xóa truyện đang có.
- BR-PUB-10: Trang đặt ở nơi giới hạn cỡ yêu cầu (Vercel, 4,3MB) báo ngay khi chọn file quá lớn, kèm liên kết sang trang nhận tới 20MB. Ảnh bìa trên 0,5MB được cắt về 600×900 trước khi gửi.

## 4. Luồng & trạng thái
Chọn hoặc kéo thả file → `POST /publishing/preview` (không lưu gì) → xem lại chương, điền thông tin → `POST /publishing` → truyện công khai → Xem truyện / Bìa và chương / Tạo truyện khác.

## 5. Dữ liệu & validate
| Trường | Bắt buộc | Ràng buộc |
|---|---|---|
| file | ✓ | .docx, ≤ 20MB, ≤ 2000 chương |
| title | ✓ | 3–100 ký tự, điền sẵn từ file hoặc tên file |
| primaryGenreId | ✓ | Cổ trang hoặc Hiện đại |
| status | ✓ | ongoing, completed |
| summary | | ≤ 1000 ký tự |
| cover | | JPEG, PNG, WebP ≤ 10MB |

## 6. Tác động tới chức năng khác
- DIS-HOME: truyện vừa đăng lên đầu “Truyện mới” ngay.
- CHA: dùng chung bộ đọc Word và luật tách chương với trang thêm chương.

## 7. Open questions
- [ ] Có cần màn hình sửa tên, giới thiệu, tình trạng sau khi đăng không?

## 8. Change log
- 2026-12-31 v1.3 — Đăng truyện được trên Vercel (BR-PUB-10).
- 2026-12-31 v1.2 — Nhận chương đã đổi ver từ trang công cụ (BR-PUB-08, 09). Ghi đè chương chỉ ghi đoạn văn có thay đổi.
- 2026-12-30 v1.1 — Nhận file dài tới đủ 20MB: đọc Word theo từng khúc, nâng giới hạn 500 lên 2000 chương.
- 2026-12-30 v1.0 — Làm mới.
