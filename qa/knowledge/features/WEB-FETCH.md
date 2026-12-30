---
id: WEB-FETCH
name: Tải truyện từ web
status: done
version: 0.4
depends_on: []
source: server.js, wordpress.js, change-version.js, wattpad.js, dammy.js, docs/superpowers/specs/2026-08-09-wordpress-com-downloader-design.md
updated: 2026-12-30
---

## 1. Mục tiêu & phạm vi
Cho phép chủ trang dán URL truyện, lấy mục lục và từng chương qua API `/api/story-info` và `/api/chapter`, hỗ trợ các site: truyenfull, dammy (me/cc), truyen66, wordpress.com, wattpad.com (truyện miễn phí).

Ngoài phạm vi: truyện trả phí (paywalled) trên Wattpad; self-hosted WordPress không phải `*.wordpress.com` (một phần đã cover qua truyen66); vượt JS challenge HTML bằng browser automation.

## 2. Vai trò & quyền
| Hành động | Guest | Admin |
|---|---|---|
| Gọi story-info / chapter | 401 | ✓ |

## 3. Business Rules
- BR-WEB-FETCH-01: `detectSite` nhận diện host `*.wordpress.com` → `wordpress`; `dammy.me`/`dammy.cc` → `dammy`; `truyen66.com` → `truyen66`; host chứa `truyenfull` → `truyenfull`.
- BR-WEB-FETCH-02: WordPress.com lấy mục lục/chương qua Public REST API `public-api.wordpress.com`, không scrape HTML (tránh 403 challenge).
- BR-WEB-FETCH-03: Story-info trả `{ title, totalChapters, chapters: [{ title, url }] }` với thứ tự chương giữ đúng thứ tự trong mục lục; không tự sinh slug.
- BR-WEB-FETCH-04: Chapter trả `{ title, content }` với content là chuỗi đoạn `<p>…</p>`, đã lọc chrome/quảng cáo/watermark theo site.
- BR-WEB-FETCH-05: Khi site tạm chặn (HTTP 429/503), retry có backoff; sau hết retry báo lỗi rõ ràng cho user.
- BR-WEB-FETCH-06: URL không hợp lệ hoặc không tìm thấy post/mục lục → lỗi có message tiếng Việt rõ ràng (không trả HTML thô của site nguồn).
- BR-WEB-FETCH-07: `*.wattpad.com` → `wattpad`. Link nhập có thể là trang truyện (`/story/{id}-…`) hoặc trang chương (`/{partId}-…`); với link chương, server tra `groupId` qua `/api/v3/story_parts/{id}` rồi lấy mục lục qua `/api/v3/stories/{id}` (bỏ chương nháp/đã xoá, giữ thứ tự).
- BR-WEB-FETCH-08: Nội dung chương Wattpad lấy từ trang đọc, ghép đủ mọi trang `/page/2…N` (N = `pages` trong `window.prefetched`; không có thì dừng ở trang không còn đoạn mới, tối đa 60), bỏ đoạn trùng theo `data-p-id`.
- BR-WEB-FETCH-09: Truyện Wattpad `isPaywalled` → từ chối với thông báo "truyện trả phí", không cố vượt paywall.
- BR-WEB-FETCH-10: Kết nối tới Wattpad hay bị reset/treo (mạng VN) → server dùng keep-alive, timeout 12s, retry tối đa 8 lần cho lỗi mạng/429/5xx (404 không retry); UI tiếp tục retry khi gặp thông báo "Không kết nối được" và giãn 800ms giữa các chương.
- BR-WEB-FETCH-11: Gọi API WordPress.com bằng User-Agent của công cụ, không giả trình duyệt (UA Chrome bị trả 403 "Checking your browser..."). Lỗi mạng/429/5xx retry tối đa 4 lần; 403/404 báo ngay.
- BR-WEB-FETCH-12: Chương WordPress bị tác giả đặt mật khẩu → báo rõ tên chương, không cố vượt khoá.
- BR-WEB-FETCH-13: Số đoạn bản nháp phải khớp nguồn: chỉ ghép dòng khi là chữ bị chèn dấu chấm ("g.i." + "ế t"), không ghép đoạn mở đầu bằng từ một chữ cái như "Y", "Ý".
- BR-WEB-FETCH-14: Chú thích WordPress dạng `<sup>1</sup>` + `<details><summary>[1]</summary>…` → trong câu ghi "gạch[1]", nội dung chú thích thành đoạn "[1] …" ngay sau đó. Số mũ không có chú thích tương ứng ("m²") giữ như cũ.
- BR-WEB-FETCH-15: Đoạn WordPress chỉ gồm link sang bài khác cùng blog ("Chương 6", "Trước | Sau") là điều hướng → bỏ. Link nằm trong câu văn → giữ chữ.
- BR-WEB-FETCH-16: Chỉ thêm khoảng trắng sau dấu hết câu bị dính chữ ("rồi.Hắn"). Giữ nguyên "v.v", đuôi tệp/tên miền ("thở dài.jpg") và dấu lửng mở đầu câu nói ("“…Ừ"). Ngoặc kép thẳng: chỉ thêm khoảng trắng sau ngoặc đóng bị dính chữ, bỏ khoảng trắng sau ngoặc mở (`" Ừ"` → `"Ừ"`). Server và `/tools` dùng chung `ChangeVersion.addSentenceSpacing`.
- BR-WEB-FETCH-17: Chữ bị chèn dấu chấm ở giữa ("ch.ó", "T.ử", "ng.ự.c") → ghép lại khi các mảnh dính liền, có mảnh toàn phụ âm và ghép ra âm tiết tiếng Việt hợp lệ (`ChangeVersion.joinSplitSyllables`). Không ghép hai câu dính nhau ("rồi.Tôi"), tên viết tắt ("K. Hiện"), "v.v", đuôi tệp, đơn vị ("5m.anh").

## 4. Luồng & trạng thái
UI paste URL → ensureServerUp → story-info → lặp chapter (có delay nhẹ) → ghép draft HTML.

## 5. Dữ liệu & validate
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| url | string (query) | ✓ | URL hợp lệ, thuộc site được hỗ trợ |

## 6. Tác động tới chức năng khác
Đầu vào cho CHANGE-VER và HTML-EXPORT. Dammy unlock logic nằm trong DAMMY-PARSE.

## 7. Open questions
- [ ] Danh sách domain truyenfull biến thể nào được chính thức hỗ trợ ngoài `truyenfull.live`?
- [ ] Có cần giới hạn tốc độ/chapter phía server ngoài delay UI không?

## 8. Change log
- 2026-09-24 v0.1 — Khởi tạo draft-from-code từ server.js / wordpress design / tests hiện có.
- 2026-12-21 v0.2 — Thêm Wattpad (BR-07…10). Kiểm thử thật: truyện 351425189, 84/84 chương, ~225s.
- 2026-12-25 v0.3 — Sửa lỗi 403 của WordPress.com (BR-11, BR-12). Kiểm thử thật: giobacnho.wordpress.com "Cẩm nang sinh tồn sau khi tái sinh của Hầu gia", 123/123 chương, 84s.
- 2026-12-27 v0.4 — Sửa định dạng chú thích, link điều hướng, khoảng trắng, ngoặc kép thẳng và chữ bị chèn dấu chấm (BR-14…17). Kiểm thử thật: tieuvandinh.wordpress.com "Rot and philistine", 73/73 chương, so từng dòng với nguồn.
