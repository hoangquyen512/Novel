# Thiết kế scenario từ Business Rule

Mục lục: 1. Checklist theo từng BR · 2. Ma trận phân quyền · 3. Chuyển trạng thái · 4. Chọn tầng test · 5. Ưu tiên · 6. Ví dụ

## 1. Checklist theo từng BR

Với MỖI business rule, tự hỏi lần lượt (bỏ mục không liên quan, không tạo test cho đủ số lượng):

1. **Happy path**: điều kiện đúng thì kết quả đúng là gì.
2. **Negative / validation**: thiếu trường, sai định dạng, trùng dữ liệu, sai kiểu.
3. **Boundary**: min, max, min-1, max+1, rỗng, toàn khoảng trắng, chuỗi rất dài, tiếng Việt có dấu, emoji.
4. **Phân quyền**: từng vai trò được / không được làm gì; người dùng A thao tác lên dữ liệu của B (ownership).
5. **Trạng thái**: chuyển hợp lệ, chuyển không hợp lệ, thao tác lặp lại khi đã ở trạng thái đích.
6. **Toàn vẹn dữ liệu**: dữ liệu trong DB sau thao tác, xóa mềm, ràng buộc unique, audit log.
7. **Tác dụng phụ**: email, thông báo, bộ đếm, cache, webhook.
8. **Đồng thời / lặp**: bấm hai lần, hai người cùng sửa, gửi lại request (idempotency).
9. **Bảo mật** (khi BR nói tới): XSS/injection ở trường văn bản, rate limit, khóa tạm thời, hết hạn token.
10. **Ảnh hưởng chéo**: feature nào dùng chung dữ liệu hoặc quyền này (xem `depends_on`, `kb.py impact`).

Mỗi TC chỉ kiểm MỘT ý chính, gắn ít nhất một BR. Một BR có thể có nhiều TC.

## 2. Ma trận phân quyền

Khi spec có bảng "vai trò × hành động", sinh test theo bảng chứ không viết tay từng ô:
- Mỗi ô có ✓ → 1 dòng dữ liệu "được phép"; ô trống → 1 dòng "bị từ chối".
- Viết MỘT test dạng tham số hóa (table-driven) nhận (vai trò, hành động, kết quả mong đợi), tên chứa TC-ID của nhóm, ví dụ `[TC-ACC-ROLE-010] ma trận quyền`.
- Phân biệt chưa đăng nhập (401 / chuyển hướng đăng nhập) và đã đăng nhập nhưng không đủ quyền (403). Hỏi user nếu spec không nói rõ.
- Kiểm cả API lẫn giao diện: nút bị ẩn không có nghĩa là API bị chặn.
- Ownership: tác giả A không sửa/xóa truyện của tác giả B; Admin là ngoại lệ nếu spec nói vậy.

## 3. Chuyển trạng thái

Với máy trạng thái (ví dụ chương: Nháp → Đã đăng → Đã ẩn):
- Mỗi cạnh hợp lệ trong sơ đồ: 1 TC.
- Mỗi cạnh KHÔNG hợp lệ quan trọng: 1 TC negative (dùng bảng tham số).
- Kiểm tác dụng phụ ở từng cạnh (thông báo, đếm, hiển thị công khai).

## 4. Chọn tầng test

| Loại kiểm tra | Tầng nên dùng | Lý do |
|---|---|---|
| Rule thuần (validate, tính toán) | Unit | Nhanh, ít lỗi vặt |
| Quyền, dữ liệu, trạng thái, tích hợp DB | API / integration | Ổn định, phủ rộng |
| Luồng người dùng lõi P1, kiểm tra hiển thị theo quyền | E2E | Xác nhận đầu-cuối, giữ số lượng ít |

E2E đắt và dễ flaky: chỉ dùng cho luồng lõi; phần còn lại đẩy xuống API/unit.

## 5. Ưu tiên

- **P1**: liên quan tiền, quyền truy cập, mất/lộ dữ liệu, luồng lõi mà hỏng là dừng dịch vụ.
- **P2**: luồng phụ thường dùng, validate quan trọng.
- **P3**: hiển thị, tiện ích, trường hợp hiếm.

Feature `developing`: ưu tiên phủ P1 trước; phần chưa làm xong giữ `automation: planned`, không viết test cho chức năng chưa tồn tại rồi để fail.

## 6. Ví dụ (Given / When / Then)

BR-ACC-ROLE-03: "Reader phải đồng ý điều khoản sáng tác mới bật được chế độ Author."

```
### TC-ACC-ROLE-003 · Không bật Author nếu chưa đồng ý điều khoản
- br: BR-ACC-ROLE-03
- type: negative
- priority: P1
- automation: auto
- test_file: tests/api/author-registration.spec.ts
- status: active
- given: Reader đã đăng nhập, đã xác minh email
- when: Gửi yêu cầu đăng ký Author với agree_terms=false
- then: Bị từ chối (422), vai trò vẫn là Reader, không tạo bản ghi đồng ý điều khoản

### TC-ACC-ROLE-004 · Bật Author khi đồng ý điều khoản
- br: BR-ACC-ROLE-03
- type: functional
- priority: P1
- automation: auto
- test_file: tests/api/author-registration.spec.ts
- status: active
- given: Reader đã đăng nhập, đã xác minh email
- when: Gửi yêu cầu đăng ký Author với agree_terms=true
- then: Có vai trò Author; lưu thời điểm và phiên bản điều khoản đã đồng ý
```
