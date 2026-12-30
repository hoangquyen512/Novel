---
id: STO
name: Quản lý truyện (Author)
status: developing
version: 0.1
depends_on: [ACC-AUTH]
source: Yêu cầu module Quản lý truyện (Author) trong chat 2026-09-25; đối chiếu docs/api/openapi-v1.yaml, docs/api/permission-matrix.md, docs/superpowers/specs/2026-09-24-backend-architecture-api-design.md, design-system/docs/principles.md
updated: 2026-12-30
---

## 1. Mục tiêu & phạm vi
Author tạo, cấu hình, sửa, xóa mềm và khôi phục truyện của mình. Truyện là thực thể gốc cho chương, đọc, khám phá và dashboard tác giả.

Trong phạm vi đã nêu (chưa code, chờ chốt xung đột ở mục 7):
- STO-01 [P1] Tạo truyện: tên, tóm tắt, ảnh bìa, thể loại, tag, ngôn ngữ.
- STO-02 [P1] Thiết lập: trạng thái phát hành, hiển thị.
- STO-03 [P1] Sửa, xóa mềm, ẩn, khôi phục.
- STO-04 [P1] Upload và cắt ảnh bìa.
- STO-06 [P2] Giấy phép bản quyền — mới mô tả, chưa có API/UI trong pha P1.
- STO-05 [P3] Đồng tác giả — chỉ bảng dữ liệu, không API/UI.
- DL-01 [P1] Cấu hình quyền tải trên màn thiết lập truyện; áp quyền tải thuộc module Conversion/Download, không đổi hành vi endpoint tải cũ khi truyện chưa có cấu hình.

Ngoài phạm vi pha này: soạn chương, đọc truyện, khám phá đầy đủ, dashboard tác giả.

## 2. Vai trò & quyền
Ma trận dưới đây là yêu cầu trong tài liệu nguồn. Một số ô đang mâu thuẫn với `docs/api/permission-matrix.md` và với nhau — xem mục 7, chưa chốt.

| Hành động | Guest | Reader | Author (không sở hữu) | Author (chủ truyện) | Moderator | Admin |
|---|---|---|---|---|---|---|
| Xem truyện công khai | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Xem truyện riêng tư / chỉ link | | | | ✓ | ✓ | ✓ |
| Tạo truyện mới | | | ✓ | ✓ | ✓ | ✓ |
| Sửa / xóa / ẩn truyện | | | | ✓ | | ✓ |
| Khôi phục truyện đã xóa mềm | | | | ✓ (trong hạn) | | ✓ |
| Cấu hình quyền tải, bản quyền | | | | ✓ | | ✓ |
| Gỡ / ẩn truyện vi phạm | | | | | ✓ | ✓ |

Quyền sở hữu phải được kiểm tra ở backend cho mọi sửa/xóa/cấu hình. Frontend ẩn nút không thay thế kiểm tra đó.

## 3. Business Rules
- BR-STO-01: Tên truyện bắt buộc, 3–100 ký tự (số là giá trị đề xuất, chưa chốt). Slug tự sinh từ tên, duy nhất toàn hệ thống; trùng thì thêm hậu tố số. Đổi tên không tự đổi slug, trừ khi chủ truyện chủ động đổi slug và được cảnh báo ảnh hưởng SEO/link.
- BR-STO-02: Tóm tắt tối đa 1000 ký tự (đề xuất, chưa chốt), hiển thị rút gọn trên StoryCard.
- BR-STO-03: Ảnh bìa bắt buộc khi công khai truyện lần đầu. Tỉ lệ và dung lượng gốc là giá trị đề xuất (nguồn ghi ví dụ 3:4 và 10MB), chưa chốt. Hệ thống tự resize các cỡ card, header, thumbnail.
- BR-STO-04: Bắt buộc 1 thể loại chính, chỉ có Cổ trang hoặc Hiện đại. Tối đa 5 tag phụ (đề xuất, chưa chốt). Tag tự do có kiểm duyệt nhẹ và danh sách gợi ý.
- BR-STO-05: Trạng thái phát hành có Đang ra, Hoàn thành, Tạm ngưng. Chuyển Hoàn thành yêu cầu xác nhận, không tự động theo số chương. Truyện Tạm ngưng vẫn đọc được và có nhãn cảnh báo.
- BR-STO-06: Hiển thị có Công khai (có ở khám phá/tìm kiếm), Riêng tư (chỉ chủ truyện xem), Chỉ link (không ở khám phá). Truyện cần ít nhất 1 chương Đã đăng mới được chuyển Công khai. Ý nghĩa “ai có link đều xem được” đang mâu thuẫn với hàng ma trận “Guest không xem chỉ link” — xem mục 7.
- BR-STO-07: Truyện không có nhãn độ tuổi. Danh sách công khai chỉ gồm truyện công khai, chưa xóa, đang ra / hoàn thành / tạm ngưng.
- BR-STO-08: Xóa truyện là xóa mềm. Hạn khôi phục nguồn đề xuất 30 ngày rồi xóa vĩnh viễn bằng tác vụ nền — chưa chốt vì SLA xóa nằm ngoài điểm đã chốt pháp lý. Truyện đã xóa mềm ẩn khỏi mọi hiển thị công khai; chương bên trong không đọc được kể cả qua link cũ.
- BR-STO-09: Ẩn truyện do Author khác xóa mềm: chương và tương tác giữ nguyên, chỉ ẩn khỏi hiển thị công khai; Author xem được bình thường.
- BR-STO-10: Quyền tải mặc định là Không cho tải khi tạo truyện. Author phải chủ động bật. Giá trị: cho tất cả / chỉ người theo dõi / không cho tải.
- BR-STO-11: Một truyện có đúng một chủ sở hữu ở giai đoạn này. Trường đồng tác giả có trong dữ liệu, để trống, không có API ghi ở P1.

## 4. Luồng & trạng thái
Tạo truyện → chỉnh thông tin, hiển thị, quyền tải → (khi đã có chương đã đăng và đủ ảnh bìa) chuyển Công khai → sửa có khóa lạc quan → ẩn hoặc xóa mềm → khôi phục trong hạn → hết hạn thì tác vụ nền xóa vĩnh viễn.

Trạng thái phát hành: Đang ra, Hoàn thành, Tạm ngưng. Hiển thị tách riêng: Công khai, Riêng tư, Chỉ link. Xóa mềm dùng `deleted_at`, không trộn vào trạng thái phát hành. Ẩn do Author là trạng thái hiển thị riêng, khác gỡ vi phạm của Moderator.

Hợp đồng OpenAPI hiện tại gộp `draft` và `taken_down` vào cùng enum trạng thái và chưa có trường visibility. Chưa sửa hợp đồng cho đến khi mục 7 được chốt.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| title | string | có | 3–100 ký tự, đề xuất chưa chốt |
| slug | string | hệ thống | unique; không đổi khi đổi tên trừ khi Author đổi có chủ đích |
| summary | string | không | tối đa 1000 ký tự, đề xuất chưa chốt |
| cover | ảnh nhiều cỡ | khi công khai lần đầu | tỉ lệ và dung lượng đề xuất chưa chốt |
| primary genre | id danh mục Admin | có khi lưu đủ để công khai | không cho Author tạo genre mới |
| tags | nhiều-nhiều | không | tối đa 5, đề xuất chưa chốt |
| publication status | enum | có | đang ra / hoàn thành / tạm ngưng |
| visibility | enum | có | công khai / riêng tư / chỉ link |
| download_policy | enum | có | mặc định không cho tải |
| license_type | enum | P2 | chưa có danh mục chốt |
| owner_id | tham chiếu user | có | đúng một owner |
| version | số | có | khóa lạc quan |
| deleted_at | thời điểm | khi xóa mềm | hạn khôi phục chưa chốt |
| published_at | thời điểm | khi công khai lần đầu | |

Định danh dùng ULID như các bảng identity hiện có. Chỉ mục dự kiến: slug unique, bộ lọc khám phá theo trạng thái/hiển thị, owner_id cho “Truyện của tôi”. Bảng `story_co_authors` tạo sẵn, không API ghi.

Hiện trạng code: bảng Story, Genre, Tag, Chapter, StoryCoAuthor, IdempotencyRecord trên SQLite local. Ảnh bìa local trong `uploads/covers` (object storage khi có S3). Quyền hiệu lực đọc owner thật.

## 6. Tác động tới chức năng khác
- ACC-AUTH: vai trò và policy tập trung. Sửa/xóa truyện phải đi qua Policy, không tin UI.
- Chương (chưa có module): điều kiện “ít nhất 1 chương đã đăng” trước khi công khai. Chưa có chương thì không chuyển Công khai.
- Khám phá/tìm kiếm: truyện riêng tư, chỉ link, đã xóa mềm và đã ẩn không nằm trong danh sách mặc định.
- Đọc: chương của truyện xóa mềm không đọc được qua link cũ.
- Conversion/Download (DL-01): chỉ thêm cấu hình theo truyện. Endpoint tải cũ giữ hành vi hiện tại khi chưa có cấu hình.
- Gỡ vi phạm (moderation): hành động riêng với sửa/xóa của chủ truyện. Chưa map vào `story.update`/`story.delete` đang cấp cho Moderator trong ma trận quyền đã chốt.

## 7. Open questions
- [x] 2026-09-25: Theo ma trận quyền đã chốt. Moderator có story.update và story.delete. Gỡ vi phạm là POST /stories/{slug}/takedown.
- [x] 2026-09-25: Chỉ link thì ai có link cũng xem. Riêng tư và ẩn chỉ chủ, moderator, admin.
- [x] 2026-09-25: Quyền hiệu lực là GET /me/capabilities, đọc owner trong CSDL.
- [x] 2026-09-25: GET /stories phân trang offset. Ảnh bìa 2:3, tối đa 10MB. Tên 3–100, tóm tắt 1000, tối đa 5 tag, khôi phục 30 ngày.
- [x] 2026-12-30: Bỏ độ tuổi. status có draft và taken_down. visibility public | private | unlisted | hidden.
- [ ] Endpoint tải cũ chưa đọc download_policy. Cột đã lưu trên truyện, mặc định none.

## 8. Change log
- 2026-12-30 v0.5 — Bỏ độ tuổi (cột ageRating đã xóa). Thể loại còn Cổ trang, Hiện đại, đổi được ở trang Bìa và chương.
- 2026-12-30 v0.4 — Tạo truyện chuyển sang một trang đăng từ file Word, công khai ngay trong một lần gọi. Xem PUB. Form tạo truyện rỗng cũ đã bỏ.
- 2026-09-25 v0.1 — Nạp yêu cầu.
- 2026-09-25 v0.2 — Đã code catalog và chạy Playwright.
- 2026-10-05 v0.3 — Làm rõ UX BR-STO-06 + sau đó BR-CHA-IMP-09: nhập Word tự đăng chương; công khai truyện vẫn thủ công (ảnh bìa + chọn Công khai).
