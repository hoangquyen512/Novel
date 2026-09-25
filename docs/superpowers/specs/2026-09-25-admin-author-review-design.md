# Duyệt tác giả và khu admin — QinComic

**Date:** 2026-09-25  
**Status:** Approved in chat, pending review of this file  
**Surface:** Express `http://localhost:3456`

## Goal

Bỏ cổng xác minh email khi đăng ký tác giả. Độc giả gửi một đơn, admin duyệt hoặc từ chối trên trang `/admin`. Trang đó gồm ba mục: Log lỗi, Duyệt tác giả, Quản lý user, sau một lần đăng nhập bằng mật khẩu admin hiện có.

## Non-goals

- Không xóa API xác minh email. Chỉ không còn là điều kiện để thành tác giả, và không còn nút dẫn trên đường đăng ký tác giả.
- Không lưu lịch sử nhiều lần gửi đơn.
- Không thêm lý do từ chối.
- Không khóa thời gian trước khi gửi lại.
- Không đổi module tải / đổi ver.
- Không đưa các mục này sang cổng 3000.

## Decisions

| ID | Quyết định |
|----|------------|
| D-01 | Một trạng thái đơn trên hồ sơ: `none`, `pending`, `approved`, `rejected`. |
| D-02 | Gửi đơn: tick điều khoản là đủ. Không kiểm tra email đã xác minh. |
| D-03 | Đang `pending` thì không nhận đơn thứ hai. |
| D-04 | Duyệt thì cấp quyền `author` và ghi nhận đồng ý điều khoản đúng phiên bản lúc gửi. |
| D-05 | Từ chối thì không có quyền tác giả, trạng thái `rejected`. Gửi lại được ngay, ghi đè đơn cũ. |
| D-06 | Người đã có quyền `author` không tạo đơn mới. Quyền là nguồn sự thật "đã là tác giả". |
| D-07 | Ba mục admin nằm trong `/admin`, cổng 3456. |
| D-08 | Đăng nhập admin vẫn là cookie HMAC và mật khẩu `ADMIN_USER` / `ADMIN_PASS`. Không dùng phiên QinComic cho trang này. |
| D-09 | Trình duyệt chỉ gọi `/api/admin/...`. Express kiểm tra cookie rồi gọi API nền tảng bằng bí mật nội bộ. |
| D-10 | `/account-admin` chuyển hướng tới `/admin`. |

## Luồng độc giả

Trang `/become-author`:

- Chưa có đơn, hoặc đơn `rejected`: hiện form tick điều khoản và nút gửi. Nếu vừa bị từ chối, thêm một câu: đơn trước đã bị từ chối.
- `pending`: chỉ hiện "Đang chờ admin duyệt". Không có form gửi thêm.
- Đã là tác giả: hiện "Bạn đã là tác giả". Không có form.

Trang chủ, khi đã đăng nhập và chưa là tác giả:

- `none` hoặc `rejected`: nút **Đăng ký tác giả**.
- `pending`: nút **Đang chờ duyệt**, trỏ về trang đơn.
- Gỡ nút **Xác minh email** khỏi đường này.

## Dữ liệu

Thêm trên hồ sơ người dùng:

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| authorApplicationStatus | string | `none` (mặc định), `pending`, `approved`, `rejected` |
| authorApplicationAt | thời điểm, có thể trống | cập nhật mỗi lần gửi đơn mới |
| authorApplicationTos | string, có thể trống | phiên bản điều khoản lúc gửi |

`AuthorAgreement` chỉ được tạo khi duyệt, với `termsVersion` bằng `authorApplicationTos`. Tác giả tạo bởi seed giữ quyền `author` dù trạng thái đơn là `none`, và không xuất hiện trong danh sách chờ.

## API độc giả

`POST /api/v1/me/become-author` với `{ tosVersion }`, phiên QinComic và CSRF như hiện tại.

- Chưa đăng nhập: 401.
- `tosVersion` khác `AUTHOR_TOS_VERSION`: 403 `TOS_REQUIRED`.
- Đã là tác giả: trả hồ sơ hiện tại, không đổi đơn.
- `pending`: 409 `APPLICATION_PENDING`.
- `none` hoặc `rejected`: chuyển `pending`, lưu thời điểm và phiên bản điều khoản, không cấp quyền.

Không còn lỗi "cần xác minh email".

## Khu admin

`GET /admin` mở `admin.html`. Sau khi cookie admin hợp lệ, thanh mục gồm:

1. **Log lỗi** — danh sách góp ý và đổi trạng thái như `/admin` đang làm. Mở sẵn mục này.
2. **Duyệt tác giả** — chỉ đơn `pending`: bút danh, email, thời điểm gửi. Nút Duyệt và Từ chối.
3. **Quản lý user** — cùng nội dung trang quản lý user hiện có: tìm email hoặc bút danh, xem vai trò và trạng thái. Không thêm thao tác khóa hay đổi vai trò ở bước này.

`GET /account-admin` trả 302 tới `/admin`.

## Cổng Express

Cookie admin là cookie HMAC hiện có. Thiếu hoặc hết hạn: 401, cả ba mục không gọi tiếp.

Express, sau khi cookie hợp lệ:

| Việc trình duyệt gọi | Express gọi tiếp API nền tảng |
|---|---|
| `GET /api/admin/author-applications` | danh sách đơn `pending` |
| `POST /api/admin/author-applications/:userId/approve` | duyệt |
| `POST /api/admin/author-applications/:userId/reject` | từ chối |
| `GET /api/admin/users?q=` | danh sách user hiện có |

Lời gọi tiếp mang header `X-Internal-Admin` bằng `INTERNAL_ADMIN_SECRET`, đặt cùng giá trị trên Express và API nền tảng. Bí mật không ra trình duyệt và không ghi log.

API nền tảng chỉ nhận header đó trên các route nội bộ phục vụ cổng này. Header sai: 403, không đổi quyền. Thiếu cấu hình bí mật: 500 `ADMIN_GATEWAY_UNCONFIGURED`, không cấp quyền.

Duyệt hoặc từ chối khi đơn không còn `pending`: 409 `APPLICATION_NOT_PENDING`. Trang tải lại danh sách.

Log lỗi giữ nguyên `/api/admin/feedback`. Không đi qua cổng bí mật, vì dữ liệu nằm ở Express.

## Kiểm thử

- Gửi đơn khi email chưa xác minh: trạng thái `pending`, chưa có quyền tác giả.
- Gửi lần hai khi đang chờ: 409, vẫn một đơn.
- Từ chối: không có quyền tác giả, trạng thái `rejected`, gửi lại được và thành `pending`.
- Duyệt: có quyền `author`, có bản ghi điều khoản đúng phiên bản đã gửi, trạng thái `approved`, khỏi danh sách chờ.
- Cookie admin sai: 401 cho cả ba mục.
- Header nội bộ sai: 403, quyền không đổi.
- Duyệt đơn không còn chờ: 409.
- Tác giả seed không nằm trong danh sách chờ.
