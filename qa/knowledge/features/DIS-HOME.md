---
id: DIS-HOME
name: Trang chủ khám phá (DIS-01)
status: developing
version: 0.5
depends_on: [STO, ACC-AUTH, CHA]
source: Yêu cầu DIS-01 trong chat 2026-09-25; chốt khi triển khai cùng ngày
updated: 2026-12-31
---

## 1. Mục tiêu & phạm vi
Trang chủ là điểm vào công khai của Guest và Reader. HTML do máy chủ trả về đã có các khối truyện.

Trong phạm vi đã làm:
- DIS-01 [P1] Trang chủ: mới, hot, mới cập nhật, thể loại, banner đề cử, đọc tiếp.

Ngoài phạm vi: DIS-02, DIS-03 đầy đủ, DIS-04, DIS-05, UI quản trị banner, biểu ngữ cài PWA.

## 2. Vai trò & quyền
Ai mở trang cũng thấy như nhau, không cần tài khoản. Chủ trang đã đăng nhập thấy thêm nút Quản trị.

| Hành động | Người đọc |
|---|---|
| Xem khối công khai | ✓ |
| Xem Đọc tiếp | khi thiết bị này đã mở chương nào đó |

## 3. Business Rules
- BR-DIS-HOME-01: Mỗi khối truyện lấy tối đa 12 mục. Có lối Xem thêm tới trang danh sách. Trang chủ không cuộn vô hạn.
- BR-DIS-HOME-02: Chỉ truyện visibility công khai, chưa xóa, trạng thái đang ra / hoàn thành / tạm ngưng, đã có publishedAt.
- BR-DIS-HOME-03: Truyện mới xếp theo publishedAt giảm dần.
- BR-DIS-HOME-04: Mới cập nhật chỉ status đang ra, xếp theo thời điểm đăng chương gần nhất. Hoàn thành và tạm ngưng không vào khối này.
- BR-DIS-HOME-05: Đọc tiếp nhớ tối đa 6 truyện trên chính trình duyệt (`localStorage`), không gửi lên máy chủ. Truyện đã xóa, đã ẩn hoặc chương không còn công khai thì không hiện.
- BR-DIS-HOME-06: HTML trang `/` do máy chủ render đã chứa tên truyện công khai.
- BR-DIS-HOME-07: `/api/v1/home` có `Cache-Control: public, s-maxage=30` và ETag.
- BR-DIS-HOME-08: API chưa trả lời, trả 5xx hoặc 429 (thường vì đang ngủ) thì trang chủ, tìm kiếm, danh sách, thể loại và trang truyện hiện "Đang mở kệ truyện", hỏi lại mỗi 3 giây và tự mở khi có nội dung. Không báo hết truyện hay không tìm thấy. Chỉ 404 mới là không tìm thấy.

## 4. Luồng & trạng thái
Khách mở `/` → SSR gọi `GET /api/v1/home`. Trình duyệt tự dựng khối Đọc tiếp từ `localStorage`.

Cửa sổ hot là 7 ngày, đếm `StoryReadEvent`. Banner chỉ hiện khi active và trong khoảng ngày. Khối rỗng dùng EmptyState.

## 5. Dữ liệu & validate
Thẻ công khai có slug, title, description rút gọn, cover, status, authorDisplayName, publishedAt, lastChapterPublishedAt. Không có email, chính sách tải, HTML chương.

Dữ liệu seed nằm trong SQLite `apps/api` (truyện, chương, lượt đọc, banner, tiến độ).

## 6. Tác động tới chức năng khác
- STO: trang chủ đọc truyện công khai từ cùng bảng.
- Thể loại chỉ có Cổ trang và Hiện đại, trang chủ luôn hiện cả hai. `/the-loai/[slug]` và `/kham-pha/*` là lối ra từ trang chủ.

## 7. Open questions
- [x] N = 12, hot = 7 ngày, cache = s-maxage 30. Đã dùng khi code ngày 2026-09-25.
- [x] SSR động cho `/`. API khối công khai vẫn cache được.
- [x] `GET /api/v1/home` và `GET /api/v1/me/continue-reading` dùng cookie phiên.
- [ ] Hiến pháp chưa có file điều khoản đã ban hành. Số điều trong bản thảo và trong yêu cầu vẫn lệch nhau.

## 8. Change log
- 2026-12-31 v0.5 — Trang chờ khi máy chủ truyện đang thức dậy, thay màn hình "Chưa tải được kệ" không tự tải lại.
- 2026-12-30 v0.4 — Bỏ độ tuổi và cổng 18+. Thể loại còn Cổ trang, Hiện đại. Nút Thêm thay bằng Góp ý.
- 2026-12-30 v0.3 — Bỏ tài khoản người đọc: Đọc tiếp lưu trên thiết bị, nút Thêm có xác nhận 18+ và góp ý.
- 2026-09-25 v0.1 — Nạp yêu cầu, chưa code.
- 2026-09-25 v0.2 — Đã code trang chủ, hợp đồng OpenAPI, test Playwright và unit.
