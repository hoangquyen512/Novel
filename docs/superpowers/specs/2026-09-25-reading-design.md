# Đọc truyện — vị trí đọc theo khối nội dung

**Date:** 2026-09-25
**Status:** Chốt trong chat, chờ đọc lại file này
**Surface:** Trang truyện, trang đọc `/stories/{slug}/read/{number}`, Đọc tiếp, tủ truyện
**Related:** Module chương (CHA), `docs/api/openapi-v1.yaml`, design system `ReaderView`, `ReaderToolbar`, `ReaderSettingsPanel`, `ChapterNavigator`, `ReadingProgress`, `ResumeBanner`

Hiến pháp kỹ thuật chưa có file điều khoản đánh số trong repo. Spec này bám code chương đã chạy và các quyết định đã chốt trong chat, không gán số điều khoản.

## Quyết định đã chốt

- Vị trí đọc là `(chapter_id, block_id, char_offset)` trong nội dung chương. `block_id` nằm trên từng khối của `contentJson`.
- Thanh tiến độ là tỉ lệ ký tự đã đi qua trong các đoạn. Khi còn `block_id` hợp lệ, thanh này không được dùng để cuộn.
- Thứ tự đọc của độc giả và quy tắc “chương xa hơn” dùng `displayOrder` của các chương `published` chưa xóa mềm. `number` vẫn là số hiện trên URL và trên nhãn “Chương n”.
- Hai máy lệch `client_updated_at` từ 5 giây trở lên: bản mới hơn thắng. Lệch dưới 5 giây: `displayOrder` lớn hơn thắng; cùng chương thì `order_index` lớn hơn; cùng khối thì `char_offset` lớn hơn.
- Giữ id khi sửa ít: đoạn từ 10 ký tự trở lên, Jaccard theo từ tối thiểu 0,5. Đoạn ngắn hơn 10 ký tự: lệch một ký tự là id mới.
- Ghi cục bộ khi cuộn: nhiều nhất mỗi 1,5 giây, ghi ngay khi đổi khối ở mốc đọc, và ghi nốt khi ẩn trang.
- Đọc thành tiếng không thuộc sản phẩm. Không làm ở lần này và không xếp vào việc sau.

## Ngoài phạm vi

- Lịch sử đọc.
- Đánh dấu một câu trong chương.
- Tải cả chương để đọc khi không có mạng. Hàng đợi tiến độ vẫn ghi được khi mất mạng.
- Đọc thành tiếng.

## Khối nội dung

Nguồn sự thật vẫn là `contentJson` của CHA: `paragraph`, `sceneBreak`, `image`. Mỗi khối có `id` kiểu ULID.

Server cấp id khi tạo chương, sửa nội dung, hoặc xác nhận nhập file, cho mọi khối chưa có id. Ba đường phải giữ id khi ghi lại, nếu không mỗi lần tự lưu sẽ xóa vị trí đọc:

- Lọc JSON ở `chapter.rules.ts`.
- Vòng soạn web `doc.ts` và thuộc tính TipTap.
- Xác nhận nhập file.

TipTap khi tách đoạn sẽ copy id. Trong một chương, lần xuất hiện đầu giữ id, các bản sao nhận id mới.

`content_hash` không gồm id.

- Đoạn văn: NFC, gom khoảng trắng thành một dấu cách, bỏ trắng hai đầu, rồi hash chuỗi đó.
- Ảnh: hash `src` và `alt`.
- Ngắt cảnh: hash hằng số `scene-break`.

Khi lưu lại một id đã có:

- Văn bản sau chuẩn hóa giống hệt: giữ id, cập nhật hash nếu cần.
- Đoạn từ 10 ký tự trở lên (đếm trên chuỗi đã chuẩn hóa): giữ id nếu Jaccard tập từ (tách theo khoảng trắng, cùng cách đếm từ của CHA) so với bản cũ đạt từ 0,5. Dưới 0,5: id cũ có `superseded_at`, khối nhận id mới.
- Đoạn ngắn hơn 10 ký tự: khác một ký tự thì id mới.
- Ảnh đổi `src`: id mới. Đổi mỗi `alt`: giữ id, cập nhật hash.
- Khối không còn trong tài liệu: id cũ có `superseded_at`.

`chapter_blocks` là bản chiếu, không phải nguồn sự thật:

| Trường | Ý nghĩa |
|---|---|
| id | `block_id` |
| chapter_id | chương |
| order_index | thứ tự trong lần lưu cuối cùng mà id còn sống hoặc vừa bị thay |
| content_hash | hash hiện tại nếu còn sống; hash cuối nếu đã thay |
| created_at | lần đầu cấp id |
| superseded_at | lúc id bị thay; rỗng nếu còn sống |

`contentHtml` vẫn do server sinh cho chỗ khác cần HTML. Trang đọc dùng danh sách khối, không tự tách HTML.

`char_offset` đếm code point trên chuỗi `text` của đoạn đã NFC. Ngắt cảnh và ảnh có offset 0. Offset âm hoặc dài hơn đoạn được kẹp vào `[0, độ dài]` trước khi ghi.

## Khôi phục vị trí

1. Khối còn sống, đúng id: cuộn để ký tự `char_offset` nằm trong nửa trên của khung đọc. Offset dài hơn đoạn mới thì kẹp về cuối đoạn.
2. Id đã bị thay: lấy `order_index` lưu trên dòng tiến độ. Chọn khối đang sống có `order_index` lớn nhất mà vẫn nhỏ hơn hoặc bằng chỉ số đó. Có mạng thì server tính từ `chapter_blocks` và trả `resolved_block_id`. Chỉ cuộn thêm khi vị trí này khác vị trí đang hiện.
3. Không còn khối nào ở chỉ số đó hoặc phía trước: khối đầu chương. Không báo lỗi.

Đã đọc xong chương khi khối cuối cùng hiện trong khung nhìn. Mở chương không đặt cờ này.

Chương trước và sau chỉ gồm chương `published` chưa xóa mềm, xếp theo `displayOrder`.

Độc giả xem trang truyện và trang đọc khi STO đã cho xem truyện đó, và chương đang `published`, chưa xóa mềm. Truyện hoặc chương đã xóa mềm: 404 với độc giả. Nháp và đã ẩn: 404 với độc giả. Truyện 18+ dùng cổng tuổi hiện có, chặn trước khi trả chữ.

## Tiến độ

Một dòng mới nhất cho mỗi cặp tài khoản và truyện. Thay `chapterNumber` + `position` (0 đến 1).

| Trường | Ý nghĩa |
|---|---|
| user_id, story_id | duy nhất theo cặp |
| chapter_id | chương |
| block_id | khối |
| char_offset | ký tự trong khối |
| order_index | thứ tự khối lúc ghi, để khôi phục khi id đã mất và đang ngoại tuyến |
| content_hash | hash lúc ghi |
| scroll_percentage_fallback | tỉ lệ ký tự đã đi qua (các đoạn trước cộng offset) trên tổng ký tự các đoạn; ngắt cảnh và ảnh tính 0; chỉ để vẽ thanh tiến độ |
| is_chapter_finished | đã tới khối cuối |
| device_id | ULID sinh một lần trên thiết bị |
| client_updated_at | thời điểm máy khách ghi |

IndexedDB lưu cùng các trường, thêm `synced`. Khách chưa đăng nhập vẫn ghi cục bộ. Sau đăng nhập, bản đó đưa lên tài khoản theo quy tắc thời điểm bên dưới.

Lúc cuộn: ghi nhiều nhất mỗi 1,5 giây. Đổi khối đang cắt qua khoảng giữa khung thì ghi ngay. Ẩn trang thì ghi nốt bản đang chờ. Ghi chạy ngoài bước vẽ.

Lên server chỉ gửi bản mới nhất của mỗi truyện. Máy khách sinh `Idempotency-Key` cho lần đưa một bản lên; thử lại cùng bản thì dùng lại cùng key. Hàng đợi giữ bản cho tới khi dòng đó được nhận, rồi thử lại với khoảng cách tăng dần. Có mạng lại thì tự gửi.

Dòng thiếu trường, hoặc truyện hay chương không tồn tại, bị từ chối riêng trong lô. `block_id` không còn trong chương vẫn được nhận, vì khôi phục đi theo id đã bị thay.

So hai bản:

- Lệch `client_updated_at` từ 5 giây trở lên: bản mới hơn thắng, kể cả khi chương đó có `displayOrder` nhỏ hơn. `displayOrder` lấy tại thời điểm so, trên chương `published`.
- Lệch dưới 5 giây: `displayOrder` lớn hơn thắng. Cùng chương thì `order_index` lớn hơn. Cùng khối thì `char_offset` lớn hơn.

`PUT` và lô không trả lỗi chỉ vì hai máy cùng ghi. Server chọn một bản và trả bản thắng. Trong một lô, từng truyện có kết quả riêng. Dòng được nhận thì `synced`. Dòng bị từ chối thì ở lại IndexedDB và được thử lại. Mất mạng không xóa hàng đợi.

Mở chương: đọc IndexedDB trước, áp cỡ chữ, font, giãn dòng và theme, dựng khối ở trạng thái chưa hiện, cuộn tới đúng ký tự, rồi hiện. Sau đó mới hỏi server. Server thắng và khác vị trí cục bộ thì cuộn thêm một lần. Giống nhau thì giữ nguyên.

Chương đã ẩn, đã xóa, hoặc truyện không còn được xem: khối Đọc tiếp biến mất. Bản trên máy vẫn còn.

## API

`GET /api/v1/stories/{slug}/chapters/{number}` thêm, với độc giả:

- `blocks[]`: `id`, `type`, `orderIndex`, `text`, `html`
- `prev`, `next`: chương `published` kề theo `displayOrder`

`GET /api/v1/me/reading-progress?story_id=` trả một dòng, kèm `resolved_block_id` khi id gốc không còn sống.

`PUT /api/v1/me/reading-progress` nhận `story_id`, `chapter_id`, `block_id`, `char_offset`, `order_index`, `is_chapter_finished`, `device_id`, `client_updated_at`. Bắt buộc `Idempotency-Key`. Áp quy tắc 5 giây. Server lưu `order_index` máy khách gửi, vì đó là thứ tự lúc người đọc dừng.

`POST /api/v1/me/reading-progress/batch` gửi nhiều truyện. Mỗi truyện một bản mới nhất. Hợp đồng cũ `position` từ 0 đến 1 được thay bằng các trường ở mục Tiến độ.

Tủ truyện: `GET` và `POST /api/v1/me/library`, `PATCH /api/v1/me/library/{story_id}`. Nhóm `reading`, `later`, `finished`. Chưa có dòng mà đã có tiến độ thì tạo `reading`. Người dùng đổi nhóm thì giữ tới khi họ đổi tiếp. Chương `published` cuối cùng được đánh dấu đọc xong và nhóm đang là `reading` thì chuyển `finished`.

## Giao diện

Trang truyện: bìa, tóm tắt, thể loại, mục lục chương đã đăng theo `displayOrder`, số chương và tổng chữ.

Đọc tiếp trên trang chủ và trên trang truyện: “Đọc tiếp — Chương {number}”, mở `/stories/{slug}/read/{number}` đúng khối đã lưu.

`ReaderView` render mỗi khối với `data-block-id`. Mốc ghi tiến độ là khối cắt qua khoảng giữa khung. Khôi phục đặt ký tự đã lưu vào nửa trên khung.

`ReaderSettingsPanel` dùng đúng lựa chọn đã có trên `ReaderView`: cỡ `sm`, `md`, `lg`, `xl`, `2xl`; font `literata`, `crimson`, `system`; giãn dòng `snug`, `reader`, `loose`; theme `light`, `dark`, `sepia`. Lấy trên máy và áp trước khi vẽ. Đã đăng nhập thì đồng bộ theo tài khoản. Sau khi đổi, cuộn lại đúng `block_id` và offset.

`ChapterNavigator`: chương trước, sau, và mục lục. Mỗi vùng bấm cao tối thiểu 44px. Gần hai khối cuối thì tải trước chương kế.

## Kiểm tra

Test chạy tự động. Mã `TC-RD-…` và `TC-RD-POS-…`.

- Cấp id. Giữ id khi sửa ít. Id mới khi Jaccard dưới 0,5, khi đoạn ngắn dưới 10 ký tự đổi ký tự, khi tách đoạn làm trùng id, khi xóa khối.
- Id còn sống thì đúng offset. Id mất thì khối còn sống ngay phía trước. Không có khối phía trước thì khối đầu. Không lỗi cho người đọc.
- Lệch trên 5 giây: bản mới hơn thắng. Lệch dưới 5 giây: `displayOrder` lớn hơn. Cùng chương: `order_index` lớn hơn.
- Trang đọc: đưa một câu vào mốc giữa, ghi IndexedDB, tải lại như ứng dụng bị tắt. Lần hiện đầu, câu đó nằm trong nửa trên khung đọc. Đổi cỡ chữ rồi tải lại vẫn đúng câu. Chưa tới khối cuối thì chưa đánh dấu đọc xong. Tới khối cuối thì có cờ.
- Xóa đúng đoạn đang đọc trong lúc còn tiến độ: không đứng ở đầu chương nếu phía trước còn khối.
- Nhiều sự kiện cuộn chỉ tạo các lần ghi cách nhau ít nhất 1,5 giây. Lần ghi không nằm trong bước vẽ.
- Tự lưu chương vẫn giữ `blockId`. Nhập file vẫn tạo nháp. Đọc tiếp mở đúng chương đã đăng. Chương `hidden` không còn trong Đọc tiếp.

Trước khi viết test, nạp nghiệp vụ vào `qa/knowledge/features/RD.md`. Lịch sử, bookmark, tải chương offline và đọc thành tiếng không có test trong lần này.
