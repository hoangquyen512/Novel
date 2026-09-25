# Trang chủ kệ truyện — QinComic

**Date:** 2026-09-25
**Status:** Approved in chat, awaiting review of this file
**Surface:** `GET /` do Express phục vụ, hiện là `landing.html` (poster cáo). Đây là màn người dùng thấy sau đăng nhập trên cổng công cụ.
**Related:** `GET /api/v1/home`, `GET /api/v1/me/continue-reading`, design-system Style C Midnight Teal, `qa/knowledge/features/DIS-HOME.md`

## Quyết định đã chốt

- Trang chủ là kệ truyện cho cả khách và người đã đăng nhập. Cáo chỉ là logo nhỏ.
- Bố cục kiểu kệ Wattpad. Màu theo Midnight Teal, không đổi sang nền trắng Wattpad và không giữ da cream–cam của poster.
- Điện thoại: Hồ sơ, Tải truyện, Góp ý, Admin, Đăng xuất nằm ở thanh đáy cạnh Khám phá.
- Máy tính: cùng các mục đó trong menu avatar góc phải. Không có thanh đáy.
- Không đưa những mục đó thành lưới nút giữa trang.

## Ngoài phạm vi

- Không thiết kế lại trang đọc chương, trang tìm kiếm đầy đủ, hay công cụ tải/đổi ver.
- Không đổi quy tắc lọc truyện đã có: công khai, chưa xóa, 18+ chỉ khi đã xác nhận tuổi, tối đa 12 mục mỗi hàng, hot 7 ngày, mới cập nhật chỉ truyện đang ra.
- Không đụng trang Next trên cổng riêng. Màn được sửa là `/` của Express.

## Khung trang

Nền tối Midnight Teal. Logo trái. Không còn ảnh nền toàn màn hình.

Thân trang cuộn dọc. Mỗi khối là một hàng bìa 2:3 trượt ngang. Thứ tự:

1. Đọc tiếp, chỉ khi đã đăng nhập và còn chương đang đọc.
2. Đề cử, chỉ khi API trả về banner.
3. Truyện mới.
4. Truyện hot.
5. Mới cập nhật.
6. Chip thể loại.

Điện thoại: thanh đáy cố định. Mục cao tối thiểu 44px, có chữ. Người đã đăng nhập: Khám phá (đang chọn), Tải truyện, Tôi. Khách: mục thứ ba là Đăng nhập, không có Tôi. Cuối nội dung có khoảng trống bằng chiều cao thanh đáy.

Máy tính: không thanh đáy. Ô tìm kiếm nằm giữa thanh trên. Avatar góc phải mở menu.

## Tìm kiếm và hàng bìa

Ô tìm kiếm dính khi cuộn. Gợi ý: "Tìm truyện, tác giả". Có từ khóa thì sang `/tim-kiem?q=`. Ô trống không điều hướng. `/tim-kiem` lấy kết quả từ `GET /api/v1/discovery/search`.

Thẻ là StoryCard dọc: bìa 2:3, tên tối đa hai dòng, tác giả, nhãn Đang ra / Hoàn / Tạm dừng. Truyện 18+ có nhãn chữ "18+", không làm mờ. Xác nhận tuổi nằm trong tấm Tôi (điện thoại) và menu avatar (máy tính).

Mỗi hàng: tên bên trái, "Xem thêm" bên phải, tối đa 12 thẻ, cùng thứ tự với API. Điện thoại vuốt ngang. Máy tính vẫn là hàng ngang, nhìn thấy khoảng sáu bìa và nút sang phải, không đổi thành lưới.

Đọc tiếp dùng thẻ ngang: bìa nhỏ, tên truyện, "Đang đọc chương n". Bấm mở `/truyen/{slug}`. Ẩn với khách và khi không còn tiến độ hợp lệ. Thẻ trên các hàng kia cũng mở `/truyen/{slug}`. Trang đó đọc `GET /api/v1/stories/{slug}`.

Đề cử là một ảnh ngang, bấm tới đúng liên kết banner. Không có banner thì không vẽ hàng.

Chip thể loại mở `/the-loai/{slug}`. "Xem thêm" mở `/kham-pha/moi`, `/kham-pha/hot`, hoặc `/kham-pha/cap-nhat`. Ba trang này và trang thể loại do Express trả, dữ liệu từ API khối tương ứng, cùng thứ tự với hàng trên trang chủ.

Nếu cả kệ trống: một câu trạng thái rỗng. Nếu chỉ một hàng trống: ẩn hàng đó.

## Tài khoản

Tấm Tôi, từ dưới lên, gồm: Hồ sơ, Báo lỗi góp ý, Nội dung 18+, Đăng xuất. Quản trị thêm Quản lý user và Admin góp ý.

Tải truyện mở `/tools`. Chưa đăng nhập thì qua `/login` rồi mới vào công cụ.

Menu avatar máy tính chứa đúng các mục trên. Bấm ra ngoài thì đóng.

## Dữ liệu và lỗi

HTML lần đầu của `/` do Express dựng từ `GET /api/v1/home`, để tên truyện có trong HTML trả về. Người đã đăng nhập, trình duyệt gọi thêm `GET /api/v1/me/continue-reading`. Cookie tuổi đã ký vẫn quyết định truyện 18+ có vào kệ hay không.

API lỗi: không trang trắng, không hiện chữ "500". Một câu tiếng Việt. Thanh điều hướng vẫn dùng được.

## Kiểm tra

- Khách thấy các hàng truyện khi có dữ liệu, không thấy Đọc tiếp, không thấy poster toàn màn hình.
- Người đã đăng nhập thấy Đọc tiếp đúng chương. Truyện đã xóa hoặc đã ẩn không hiện.
- Xác nhận 18+ đưa truyện mature về đúng vị trí trong hàng.
- Điện thoại có thanh đáy ba mục. Máy tính có menu avatar, không thanh đáy.
- Ô tìm trống không chuyển trang. Có từ khóa thì sang trang kết quả.
