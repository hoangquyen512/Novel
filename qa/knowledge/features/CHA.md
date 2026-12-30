---
id: CHA
name: Quản lý chương và soạn thảo
status: developing
version: 0.1
depends_on: [STO, ACC-AUTH, DIS-HOME]
source: Yêu cầu module CHA trong chat 2026-09-25; chốt cùng ngày về số chương duy nhất, id nội bộ, job import riêng, trạng thái draft|published|hidden
updated: 2026-12-30
---

## 1. Mục tiêu & phạm vi
Author soạn, sắp xếp và nhập chương của truyện mình. Độc giả chỉ thấy chương đã đăng của truyện mình được xem.

Trong phạm vi P1:
- CHA-01 Soạn rich text: đậm, nghiêng, ảnh, ngắt cảnh, đếm từ.
- CHA-02 Tự động lưu bản nháp và giữ bản trên máy khi mất mạng.
- CHA-03 Đăng, gỡ (ẩn), không tự động đăng.
- CHA-04 Tập/quyển tùy chọn và kéo đổi thứ tự hiển thị.
- CHA-07 Nhập .docx, xem trước, xác nhận → chương đủ dài được đăng (truyện chưa tự công khai).

Ngoài phạm vi lần này (đã ghi để không làm nửa vời):
- CHA-05 hẹn giờ đăng (P2).
- CHA-06 lịch sử phiên bản (P2) — bảng chưa tạo.
- CHA-08 ghi chú tác giả (P2).
- CHA-09 chia sẻ bản nháp cho beta reader (P3): chỉ thiết kế, chưa migration.
- File .doc (OLE) — trả lỗi định dạng. Chỉ .docx.

## 2. Vai trò & quyền
Quyền hiệu lực đi qua Policy. Nút trên giao diện chỉ phản ánh quyền, không thay cho kiểm tra API.

| Hành động | Guest | Reader | Author (không phải chủ) | Author (chủ truyện) | Moderator | Admin |
|---|---|---|---|---|---|---|
| Xem chương đã đăng khi được xem truyện | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Xem nháp / đã ẩn / đã xóa mềm | | | | ✓ | | ✓ |
| Tạo, sửa, sắp xếp, nhập file, xóa mềm, khôi phục | | | | ✓ | | ✓ |
| Đăng hoặc ẩn | | | | ✓ | | ✓ |

Người chưa đăng nhập mà gọi API ghi thì 401 `AUTH_REQUIRED`. Đã đăng nhập nhưng không phải chủ và không phải admin thì 403 `FORBIDDEN`.

## 3. Business Rules
- BR-CHA-01: Tiêu đề chương bắt buộc, 1–150 ký tự sau khi bỏ trắng hai đầu. Khi chuyển sang `published`, văn thường của nội dung phải đủ 50 ký tự. Bản nháp được lưu ngắn hơn, kể cả rỗng.
- BR-CHA-02: Tự động lưu 3 giây sau khi ngừng gõ, và khi rời trang hoặc trang bị ẩn. Trạng thái đúng một trong ba câu: "Đang lưu", "Đã lưu lúc HH:mm", "Lỗi lưu — thử lại". Mất mạng thì bản trên IndexedDB còn nguyên và được đưa lại vào ô soạn khi mở lại.
- BR-CHA-03: Trạng thái là `draft`, `published`, `hidden`. Chỉ các cạnh draft→published, published→hidden, hidden→published. Đăng thường là hành động riêng khi soạn tay. **Ngoại lệ:** xác nhận nhập Word (BR-CHA-IMP-09) đăng chương đạt độ dài tối thiểu. Độc giả chỉ nhận chương `published` chưa xóa. `publishedAt` được ghi tại thời điểm chuyển sang `published`. Khối "Mới cập nhật" chỉ tính chương đang `published`.
- BR-CHA-04: Chương có thể thuộc một tập (`volume`), tập có thể trống. `display_order` là thứ tự do kéo thả hoặc nút lên/xuống. Số chương hiển thị cho người đọc là `number`. Kéo thả không đổi `number` và không đổi `id`.
- BR-CHA-05: Sửa nội dung hoặc tiêu đề bắt buộc `If-Match` hoặc `version`. Lệch thì 409 `CONFLICT_VERSION` kèm bản `current` trên máy chủ.
- BR-CHA-06: Xóa chương là xóa mềm. Hạn khôi phục 30 ngày, cùng `RESTORE_DAYS` của STO. Quá hạn thì không khôi phục. Chương đã xóa không xuất hiện ở danh sách đọc.
- BR-CHA-07: Mỗi truyện không có hai chương cùng `number` (kể cả chương đã xóa mềm còn trong hạn, để khôi phục không đụng số). Danh sách và URL đọc dùng `number`. API sửa dùng `id`.
- BR-CHA-08: Chủ truyện xác định bằng `stories.owner_id`. Admin (`admin.users.manage`) được sửa. Author khác và moderator không ghi chương.
- BR-CHA-IMP-01: Một đoạn văn là tiêu đề khi cả dòng, sau khi gom khoảng trắng, có dạng `Chương` + số + phần tên tùy chọn. Số là số thường (cho phép 0 đứng đầu, giá trị là số nguyên ≥ 1) hoặc số La Mã chuẩn không phân biệt hoa thường. Dấu nối tên chỉ được là `-`, `–`, `—`, `:`, `：`. Không có tên thì dòng kết thúc ngay sau số. Không nhận `Chuong`, `Chapter`, `Ch.`, số viết bằng chữ. Danh mục mã gốc: P-AR, P-RO, S-NONE, S-HY, S-EN, S-EM, S-COL; phần mở rộng ở BR-CHA-IMP-12.
- BR-CHA-IMP-02: Mỗi dòng khớp tạo một chương. Nội dung là các đoạn từ sau dòng đó đến trước dòng tiêu đề kế hoặc hết file. Nguồn đoạn gồm cả đoạn thân (`<p>`) và tiêu đề Word Heading (đọc thẳng từ `word/document.xml` và `styles.xml`).
- BR-CHA-IMP-03: Đoạn đứng trước tiêu đề đầu là phần mở đầu. Không xóa, không gộp vào chương 1. Tác giả chọn giữ (còn trên kết quả import để tự xử lý) hoặc bỏ. Không ghi vào tóm tắt truyện.
- BR-CHA-IMP-04: `number` lấy từ dòng tiêu đề, không đánh lại. Trùng số trong file hoặc số nhảy cóc chỉ là cảnh báo. Xác nhận bị từ chối nếu chương được chọn còn trùng số với nhau hoặc với chương đã có, trừ khi chương đó được đánh dấu bỏ qua hoặc ghi đè đúng số đã có.
- BR-CHA-IMP-05: Giữ đậm, nghiêng, ngắt đoạn. Bảng, ảnh nhúng, chú thích, đầu trang, chân trang bị bỏ và liệt kê trong cảnh báo.
- BR-CHA-IMP-06: HTML import đi qua cùng bộ lọc với nội dung soạn tay. Script, thuộc tính sự kiện, `javascript:` không còn trong `content_html`.
- BR-CHA-IMP-07: Tối đa 20MB và 2000 chương mỗi lần. Vượt dung lượng thì 413 `PAYLOAD_TOO_LARGE` ngay khi tải lên. Vượt 2000 chương thì job `failed` với `IMPORT_LIMIT_CHAPTERS`. Job nằm ở bảng `import_jobs`, không dùng `/jobs`. `POST` trả 202; máy khách poll `GET /imports/{id}`.
- BR-CHA-IMP-08: Chưa xác nhận thì không có chương mới. Ở bước xem trước, tác giả được gộp, tách, sửa số, sửa tên, bỏ chọn.
- BR-CHA-IMP-09: Xác nhận nhập tạo/ghi đè chương với `status = published` và ghi `publishedAt` (nếu nội dung đủ 50 ký tự văn thường). Chương quá ngắn vẫn là `draft`. Ghi đè chương đang `hidden` giữ `hidden`. **Không** đổi `visibility` / công khai của truyện — tác giả vẫn phải công khai truyện riêng.
- BR-CHA-IMP-10: Số đã có trong truyện được cảnh báo ở xem trước. Lựa chọn là ghi đè hoặc bỏ qua. Không có lựa chọn tạo thêm cùng số.
- BR-CHA-IMP-11: Không có dòng tiêu đề thì job vẫn sang xem trước, không lỗi cứng. Tác giả chọn coi cả file là một chương, hoặc tự ngắt bằng cách tách ở xem trước.

- BR-CHA-IMP-12: Nhận thêm `Chương12` (không dấu cách), `Chương 5. Tên`, `Chương 6 (thượng)`, `Chương 7 Tên` khi dòng là Heading hoặc in đậm cả dòng, và `Phiên ngoại`/`Ngoại truyện` đánh số nối tiếp. `Chương 1.5` không phải tiêu đề. Mục lục không tạo chương. Chi tiết: `docs/api/cha-import-headings.md`.
- BR-CHA-IMP-13: Tên truyện gợi ý lấy từ dòng đầu file khi dòng đó là Heading, in đậm, hoặc là dòng duy nhất trước chương đầu; không lấy dòng tiêu đề chương hay câu kết thúc bằng dấu câu.

## 4. Luồng & trạng thái
Soạn: mở chương theo `id` → gõ → lưu cục bộ → sau 3 giây `PATCH /chapters/{id}` với `If-Match` → trạng thái đã lưu. Lỗi mạng giữ bản cục bộ.

Đăng: `PATCH /chapters/{id}/status` với `published`. Ẩn: `hidden`.

Nhập file: Danh sách chương → Nhập từ file → chọn .docx → 202 → poll đến `needs_review` → sửa danh sách → `POST /imports/{id}/confirm` với `Idempotency-Key` → các chương mới (đủ dài) là `published`; truyện vẫn giữ visibility hiện tại (chưa tự công khai).

Trạng thái import: `processing`, `needs_review`, `confirmed`, `cancelled`, `failed`. Chỉ `needs_review` mới sửa xem trước hoặc xác nhận. `processing` và `needs_review` mới hủy được.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| chapters.id | ULID | có | khóa sửa |
| chapters.number | int | có | ≥ 1, unique theo story, kể cả xóa mềm còn hạn |
| chapters.display_order | int | có | không suy ra từ number |
| chapters.title | string | có | 1–150 |
| chapters.content_json | JSON ProseMirror rút gọn | có | nguồn sự thật |
| chapters.content_html | string | có | chỉ do server sinh sau lọc |
| chapters.word_count | int | có | đếm từ theo khoảng trắng |
| chapters.status | enum | có | draft, published, hidden |
| chapters.version | int | có | tăng mỗi lần sửa nội dung hoặc tiêu đề |
| volumes | bảng | không | title, order_index theo story |
| import_jobs | bảng riêng | khi nhập | status, detected, warnings, preamble |

Thiết kế P3 chưa tạo bảng: `chapter_draft_shares(id, chapter_id, token_hash, expires_at, created_by)`.

Chương xóa mềm quá 30 ngày không còn trong danh sách khôi phục. Dọn vĩnh viễn cùng tác vụ nền của STO, chưa có worker riêng trong lần này.

## 6. Tác động tới chức năng khác
- STO: truyện chỉ được chuyển công khai khi có ít nhất một chương `published`. Import Word (đủ dài) tạo chương `published` nên đủ điều kiện chương; vẫn cần ảnh bìa và chọn Công khai thủ công.
- DIS-HOME: "Mới cập nhật" dùng thời điểm đăng chương `published`. Import Word (đủ dài) ghi `publishedAt` nên có thể làm mới xếp hạng nếu truyện đã công khai. Bản nháp / chương ẩn không đổi thứ hạng.
- Đọc / tiến độ: URL vẫn là `number`. Vị trí trong chương nằm ở `block_id` do lần lưu chương cấp. Thứ tự đọc dùng `display_order`.
- Đổi ver / `/jobs`: không đụng runner cũ. Import không ghi vào bảng job chuyển đổi.

## 7. Open questions
- [x] 2026-09-25: Số chương không trùng khi lưu.
- [x] 2026-09-25: Người dùng thấy số; sửa theo id.
- [x] 2026-09-25: Job import là bảng và API riêng, không dùng `/jobs`.
- [x] 2026-09-25: Trạng thái draft, published, hidden.
- [x] 2026-09-25: .docx qua mammoth; .doc trả UNSUPPORTED_MEDIA. 20MB, 500 chương, autosave 3 giây, 50 ký tự chỉ khi đăng.
- [ ] Hẹn giờ đăng, lịch sử phiên bản, ghi chú tác giả chưa làm (P2).
- [ ] Beta reader chưa có bảng (P3).

## 8. Change log
- 2026-12-30 v0.7 — Bỏ mammoth, tự đọc .docx (file 104 chương: hơn 90 giây xuống khoảng 2–4 giây khi máy rảnh). Thêm BR-CHA-IMP-12, 13. Luồng đăng truyện mới ở PUB.
- 2026-10-05 v0.6 — BR-CHA-IMP-09: confirm import tự đăng chương (published); không đổi visibility truyện. Thêm publish-drafts cho chương nháp cũ.
- 2026-10-05 v0.5 — Confirm import: tăng timeout transaction 180s + bulk createMany block (tránh P2028/5s khi nhập ~100 chương).
- 2026-10-05 v0.4 — Xác nhận nhập: gửi metadata nhẹ thay vì full HTML (~1.6MB bị Nest 100KB từ chối); nút có loading; tăng JSON body limit 5MB.
- 2026-10-05 v0.3 — Sửa tách chương: nhận Heading Word (`h1`–`h6`), không chỉ `<p>`; poll UI chịu lỗi tạm thời. File BJYX thực tế tách ~104 chương.
- 2026-09-25 v0.1 — Nạp yêu cầu sau khi chốt số duy nhất, id, job riêng, ba trạng thái.
- 2026-09-25 v0.2 — Lưu chương giữ `block_id` cho module đọc.
