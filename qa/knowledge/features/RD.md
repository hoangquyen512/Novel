---
id: RD
name: Đọc truyện
status: developing
version: 0.2
depends_on: [CHA, STO, DIS-HOME, ACC-AUTH]
source: docs/superpowers/specs/2026-09-25-reading-design.md
updated: 2026-12-31
---

## 1. Mục tiêu & phạm vi
Độc giả đọc chương đã đăng, được khôi phục đúng khối nội dung đã dừng, kể cả khi đổi cỡ chữ. Tủ truyện có ba nhóm.

Ngoài phạm vi: lịch sử đọc, bookmark câu, tải chương offline, đọc thành tiếng.

## 2. Vai trò & quyền
| Hành động | Guest | Reader | Author không phải chủ | Chủ truyện | Admin |
|---|---|---|---|---|---|
| Đọc chương published của truyện được xem | ✓ | ✓ | ✓ | ✓ | ✓ |
| Ghi tiến độ và tủ truyện | | ✓ | ✓ | ✓ | ✓ |
| Thấy nháp / đã ẩn | | | | ✓ | ✓ |

## 3. Business Rules
- BR-RD-01: Trang truyện và trang đọc chỉ mở khi STO cho xem truyện. Đã xóa mềm là 404 với độc giả.
- BR-RD-02: Cỡ chữ, font, giãn dòng, theme lấy trên máy trước khi hiện chữ. Đã đăng nhập thì lưu theo tài khoản. Đổi cài đặt không mất khối đang đọc.
- BR-RD-03: Chương trước sau và mục lục đọc chỉ gồm chương published chưa xóa, xếp theo displayOrder.
- BR-RD-04: Chưa có dòng tủ truyện mà đã có tiến độ thì vào nhóm reading. Người dùng đổi nhóm thì giữ. Chương published cuối đọc xong và nhóm đang reading thì chuyển finished.
- BR-RD-06: Danh sách chương ở trang truyện chia nhóm 50 chương (trên 1000 chương thì 100), mở sẵn nhóm có chương đang đọc. Tìm theo số hoặc tên, không cần dấu. Tên chương không lặp lại số chương. Truyện mà chương nào cũng chỉ có số thì hiện ô số. Tắt JavaScript vẫn thấy đủ chương.
- BR-RD-07: API đang ngủ hoặc mất mạng thì trang đọc hiện "Đang mở chương…", hỏi lại mỗi 3 giây rồi tự hiện chương. Lỗi 4xx mới báo không mở được chương.
- BR-RD-POS-01: Mỗi khối paragraph, sceneBreak, image có id ULID cấp khi lưu. Sửa ít thì giữ id. Đoạn từ 10 ký tự, Jaccard dưới 0,5 thì id mới. Đoạn ngắn hơn 10 ký tự, lệch một ký tự thì id mới. Id trùng trong một lần lưu thì bản sau nhận id mới.
- BR-RD-POS-02: Khôi phục đúng khối còn sống. Khối mất thì lấy khối còn sống có order_index lớn nhất nhưng không lớn hơn order_index đã lưu. Không còn khối phía trước thì khối đầu. Không báo lỗi.
- BR-RD-POS-03: Đã đọc xong chương chỉ khi khối cuối nằm trong khung nhìn. Mở chương không đặt cờ này.
- BR-RD-POS-04: Hai bản lệch từ 5 giây trở lên thì bản client_updated_at mới hơn thắng. Lệch dưới 5 giây thì displayOrder lớn hơn thắng, rồi order_index, rồi char_offset.
- BR-RD-POS-05: Thanh tiến độ là tỉ lệ ký tự đã đi qua. Không dùng phần trăm cuộn để khôi phục khi còn block id.
- BR-RD-POS-06: Ghi cục bộ ngay khi đổi khối, và nhiều nhất mỗi 1,5 giây khi cùng khối. Ghi không nằm trên bước vẽ.
- BR-RD-POS-07: Mất mạng vẫn giữ hàng đợi. Có mạng thì gửi lại cùng Idempotency-Key của bản đó. Bản bị từ chối không đánh dấu đã đồng bộ.
- BR-RD-POS-08: Tải lại trang phải đưa đúng câu đã lưu vào nửa trên khung đọc.

## 4. Luồng & trạng thái
Mở chương: đọc IndexedDB, áp cài đặt, dựng khối, cuộn, rồi hiện. Sau đó hỏi server. Server thắng và khác vị trí thì cuộn thêm một lần.

## 5. Dữ liệu & validate
chapter_blocks là bản chiếu của id trong contentJson. reading_progress một dòng cho mỗi user và truyện. library_entries.shelf là reading, later hoặc finished.

## 6. Tác động tới chức năng khác
- CHA: lưu chương phải giữ block id.
- DIS-HOME: Đọc tiếp mở đúng chương đã lưu.
- STO: trang truyện hiện mục lục published.

## 7. Open questions
- [x] 2026-09-25: Jaccard 0,5 và đoạn ngắn dưới 10 ký tự.
- [x] 2026-09-25: Cửa sổ xung đột 5 giây, ghi cục bộ 1,5 giây.
- [x] 2026-09-25: Bỏ đọc thành tiếng.

## 8. Change log
- 2026-12-31 v0.2 — Trang đọc chờ máy chủ thức dậy thay vì báo lỗi (BR-RD-07).
- 2026-09-25 v0.1 — Nạp từ đặc tả đã chốt.
