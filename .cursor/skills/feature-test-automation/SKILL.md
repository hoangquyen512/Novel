---
name: feature-test-automation
description: Chạy automation test theo đúng nghiệp vụ sau khi phát triển hoặc sửa một tính năng, đồng thời nạp và cập nhật liên tục kho tri thức nghiệp vụ, test case, scenario của các chức năng đã và đang phát triển. Dùng skill này khi vừa code xong hoặc sửa xong feature, user story, bug fix; khi user nói "test lại", "chạy test", "viết test case", "sinh scenario", "regression", "kiểm tra theo nghiệp vụ", "cập nhật test case theo spec mới"; khi user dán tài liệu nghiệp vụ (spec, user story, guideline) cần nạp vào kho tri thức; hoặc khi cần biết chức năng nào chưa có test, test nào đã lệch nghiệp vụ. Use whenever a feature was just built or changed and must be verified against its business rules, even if the user does not say "automation".
---

# Feature Test Automation

Biến nghiệp vụ thành test chạy được, và giữ cho **nghiệp vụ ↔ test case ↔ code test ↔ kết quả** luôn khớp nhau qua từng lần phát triển.

Đường dẫn `scripts/`, `references/`, `assets/` bên dưới là tương đối so với thư mục chứa SKILL.md này.

Gọi script kho tri thức (ưu tiên theo môi trường):
- Có Python: `python <thư-mục-skill>/scripts/kb.py <lệnh>` (Windows có thể dùng `py`)
- Không có Python / repo Node: `node <thư-mục-skill>/scripts/kb.mjs <lệnh>`

Gọi tắt trong hướng dẫn dưới: `kb` (tức `kb.py` hoặc `kb.mjs`).

## 1. Nguyên tắc bắt buộc

1. **Kỳ vọng đến từ nghiệp vụ, không đến từ code.** Mỗi assertion phải truy về một Business Rule (BR-ID). Không đọc code rồi viết test xác nhận đúng những gì code đang làm, vì như vậy test luôn pass và vô nghĩa.
2. **Truy vết đủ chuỗi:** BR → TC → test code → kết quả chạy. Tên test luôn chứa TC-ID, ví dụ `[TC-ACC-AUTH-001]`.
3. **Không bịa nghiệp vụ.** Chỗ spec mơ hồ hoặc thiếu: ghi vào mục Open questions của spec và hỏi user. Không tự đoán rồi viết vào expected.
4. **Không sửa test cho pass.** Test fail thì phân loại theo mục 6 trước khi đụng vào code hay assertion.
5. **An toàn môi trường.** Chỉ chạy trên local/dev/staging. Không trỏ vào production, không commit secret, không xóa dữ liệu không do test tạo ra. Dữ liệu test tự tạo và tự dọn.
6. **Kho tri thức là nguồn sự thật sống.** Cuối mỗi lần chạy phải cập nhật spec, test case, kết quả rồi `stamp`.
7. **ID ổn định.** Không đổi số, không tái sử dụng BR-ID / TC-ID. Bỏ nghiệp vụ thì thêm `[DEPRECATED]`; bỏ test thì `status: obsolete`.

## 2. Cấu trúc kho tri thức (`qa/` ở gốc repo)

```
qa/
├── INDEX.md                    # tự sinh: mỗi feature bao nhiêu BR/TC, độ phủ, lần chạy gần nhất, lệch spec
├── knowledge/
│   ├── _glossary.md            # thuật ngữ, vai trò
│   ├── _environments.md        # stack test, lệnh chạy, cách nạp dữ liệu (KHÔNG chứa secret)
│   └── features/<ID>.md        # nghiệp vụ từng feature: vai trò, BR, luồng, dữ liệu, open questions, change log
├── testcases/<ID>.md           # test case + scenario Given/When/Then, mỗi TC gắn BR
├── runs/                       # kết quả mỗi lần chạy (JSON, do kb ghi)
├── templates/                  # bản chép của assets/*.template.md
└── .state/                     # br-hashes.json (mốc đã rà soát), last-run.json
```

Định dạng chi tiết: `assets/feature-spec.template.md` và `assets/testcases.template.md`. Code test nằm trong thư mục test sẵn có của dự án, không nhét vào `qa/`.

## 3. Chuẩn bị lần đầu

1. Nếu chưa có thư mục `qa/`: chạy `kb init`.
2. Nhận diện stack test theo `references/frameworks.md`; ghi lệnh chạy, lệnh xuất JUnit, cách nạp dữ liệu vào `qa/knowledge/_environments.md`. Chưa có framework thì đề xuất và chờ user đồng ý, không tự cài.
3. Nếu repo hoặc user đã có tài liệu nghiệp vụ, chuyển sang chế độ INGEST (mục 4) để nạp trước khi viết test.

## 4. Chế độ INGEST: nạp nghiệp vụ vào kho tri thức

Dùng khi user đưa tài liệu (Spec, User Story, Guideline, Confluence, mô tả PR, nội dung chat) hoặc khi nghiệp vụ của feature đang phát triển thay đổi.

1. Chọn/tạo `qa/knowledge/features/<ID>.md` từ template. ID dạng chữ hoa có gạch nối, ví dụ `ACC-AUTH`; nên dùng lại mã chức năng trong function list nếu có.
2. Tách nghiệp vụ thành BR đánh số `- BR-<ID>-NN: nội dung`, mỗi dòng một quy tắc kiểm chứng được. Giữ nguyên ý của tài liệu gốc, ghi link nguồn vào `source`.
3. Điền vai trò/quyền, luồng và trạng thái, dữ liệu và validate, tác động chéo (`depends_on`).
4. Điểm mơ hồ, thiếu, mâu thuẫn: ghi vào Open questions, không tự chốt.
5. Ghi Change log (ngày, phiên bản, thay đổi gì, từ nguồn nào). Với nghiệp vụ đổi: sửa đúng dòng BR (giữ ID) để `kb check` phát hiện được lệch.
6. Chạy `kb check`: phần "LỆCH SPEC vs TEST CASE" cho biết BR nào mới/đổi/bỏ và TC nào cần rà soát. Cập nhật `qa/testcases/<ID>.md` tương ứng, rồi `kb stamp <ID>`.

Nếu chưa có tài liệu nghiệp vụ mà user vẫn muốn test: có thể bóc bản nháp từ code/PR nhưng đánh `status: draft-from-code` ở frontmatter, đưa user xác nhận. Test viết từ bản nháp chưa xác nhận phải để `status: needs-review`.

## 5. Chế độ VERIFY: kiểm thử sau khi phát triển một tính năng

1. **Xác định phạm vi.** Lấy feature ID từ user, hoặc suy ra từ `git diff --stat` / nhánh / commit gần nhất và `qa/INDEX.md`. Không rõ thì hỏi một câu.
2. **Nạp nghiệp vụ.** Đọc spec `qa/knowledge/features/<ID>.md`. Chưa có thì chuyển INGEST.
3. **So khớp nghiệp vụ với thay đổi.** Đọc diff, liệt kê: (a) hành vi mới/đổi mà spec chưa nói, (b) điều spec nói mà code chưa làm. Báo user; cập nhật spec khi user xác nhận.
4. **Thiết kế scenario** theo `references/test-design.md`. Cập nhật `qa/testcases/<ID>.md`: thêm TC mới, sửa TC theo BR đổi, đánh dấu obsolete. Mỗi BR có ít nhất một TC; mỗi TC ghi `br`, `type`, `priority`, `automation`.
5. **Viết hoặc cập nhật code test** cho các TC `automation: auto`, dùng framework sẵn có và quy ước mục 7. Điền `test_file` cho TC.
6. **Chạy test.** Chạy phần của feature trước, xuất JUnit XML (lệnh trong `_environments.md` hoặc `references/frameworks.md`). Sau đó `kb record-run --junit <file> --feature <ID>`.
7. **Phân loại lỗi** theo mục 6. Không sửa cho qua.
8. **Hồi quy.** `kb impact <ID>` cho danh sách feature bị ảnh hưởng; chạy test của chúng, `record-run` lại. Feature chưa khai báo `depends_on` mà rõ ràng có liên quan thì bổ sung.
9. **Chốt kho tri thức.** Cập nhật Change log và Open questions trong spec, cập nhật `updated` của test case, chạy `kb stamp <ID>`, `kb index`, `kb check`.
10. **Báo cáo** theo mục 8.

Feature còn `developing`: chỉ chạy test cho phần đã làm xong; TC của phần chưa làm giữ `automation: planned`, không viết test rồi để fail.

## 6. Phân loại lỗi (triage)

| Dấu hiệu | Kết luận | Hành động |
|---|---|---|
| Kết quả thực tế vi phạm BR rõ ràng | Bug sản phẩm | Báo user kèm BR-ID, TC-ID, bước tái hiện, kết quả thực tế vs mong đợi. Không sửa test. Sửa code chỉ khi user yêu cầu, rồi chạy lại |
| BR không đổi, test sai do selector/dữ liệu/thời gian/setup | Lỗi test | Sửa test, giữ nguyên expected |
| Spec không nói, hoặc hai BR mâu thuẫn | Spec mơ hồ | Ghi Open question, hỏi user, TC → `needs-review`. Không đoán |
| Lỗi kết nối, thiếu seed, sai cấu hình, thiếu quyền | Môi trường / dữ liệu | Sửa setup, ghi cách xử lý vào `_environments.md` |
| Lúc pass lúc fail | Flaky | Tìm nguyên nhân (chờ bất đồng bộ, phụ thuộc thứ tự, dữ liệu dùng chung). Không dùng sleep cố định hay retry để che |

## 7. Quy ước code test

- Tên test chứa TC-ID (xem `references/frameworks.md` cho từng framework).
- Mỗi test độc lập, không phụ thuộc thứ tự chạy; tự tạo dữ liệu, tự dọn; dùng tiền tố/định danh riêng để không đụng dữ liệu thật.
- Chờ theo điều kiện (element xuất hiện, response về), không `sleep` cố định.
- Assertion nêu rõ kỳ vọng nghiệp vụ; message lỗi có BR-ID khi framework cho phép.
- Chọn tầng đúng: unit cho rule thuần, API/integration cho quyền và dữ liệu, E2E chỉ cho luồng lõi P1.
- Thông tin đăng nhập, khóa, URL nhạy cảm lấy từ biến môi trường; không hard-code, không ghi vào `qa/`.
- Dùng lại helper/fixture/page object có sẵn của dự án trước khi viết mới.

## 8. Báo cáo cuối

Trả lời user gọn, theo mẫu:

```
## Kết quả kiểm thử: <FEATURE> (<commit/nhánh>)
- Tổng: X test | pass A | fail B | skip C
- Độ phủ nghiệp vụ: BR có TC a/b · TC đã automation c/d
- Lỗi và phân loại: (bảng TC-ID | BR-ID | phân loại | mô tả ngắn)
- Thay đổi kho tri thức: BR mới/đổi/bỏ, TC mới/sửa/obsolete
- Open questions cần bạn quyết định: ...
- Hồi quy: feature bị ảnh hưởng đã chạy và kết quả
- Việc chưa làm được và lý do (nếu có)
```

Không nói "đã test xong" nếu chưa chạy test thật; nói rõ phần nào chưa chạy được và vì sao.

## 9. Chế độ AUDIT / REGRESSION toàn hệ thống

Khi user hỏi "chức năng nào chưa có test", "kiểm tra tổng thể", hoặc trước khi phát hành:
1. `kb index` rồi đọc `qa/INDEX.md`; `kb check`.
2. Báo: BR chưa có TC, TC chưa automation, spec lệch test case, open question tồn đọng, feature chưa từng chạy.
3. Nếu user muốn chạy toàn bộ: chạy toàn bộ test, `record-run` không kèm `--feature`, rồi tổng hợp theo feature.
4. CI: `kb check --strict` trả mã thoát khác 0 khi còn lỗi truy vết hoặc lệch spec.

## 10. Không được làm

- Tự nới/sửa assertion, xóa test, hoặc thêm `skip` để pipeline xanh.
- Suy ra kỳ vọng từ code hiện tại khi spec đã có quy định khác.
- Chạy test có ghi/xóa dữ liệu trên production hoặc dữ liệu thật.
- Ghi mật khẩu, token, thông tin cá nhân vào kho tri thức hoặc file test.
- Đổi số BR-ID / TC-ID đã tồn tại.
