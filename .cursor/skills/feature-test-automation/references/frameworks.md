# Nhận diện stack test, đặt tên test, xuất JUnit XML

Mục lục: 1. Nhận diện · 2. Quy tắc đặt tên gắn TC-ID · 3. Lệnh chạy và xuất JUnit · 4. Chưa có framework

Lệnh và tùy chọn có thể khác theo phiên bản: chạy thử một lần, nếu lỗi thì đọc tài liệu của framework rồi ghi lệnh đúng vào `qa/knowledge/_environments.md`.

## 1. Nhận diện

| Dấu hiệu trong repo | Framework |
|---|---|
| `playwright.config.*` | Playwright |
| `cypress.config.*` | Cypress |
| `jest.config.*` hoặc `jest` trong package.json | Jest |
| `vitest.config.*` hoặc `vitest` trong package.json | Vitest |
| `node --test` trong scripts `test`, hoặc file `*.test.js` với `node:test` | Node.js test runner |
| `phpunit.xml` / `phpunit.xml.dist` | PHPUnit (Laravel dùng thêm Dusk cho E2E) |
| `pestphp/pest` trong composer.json | Pest |
| `pytest.ini`, `pyproject.toml` có pytest | pytest |

Ưu tiên dùng framework và thư mục test ĐÃ CÓ trong repo, theo đúng phong cách file test hiện tại. Đọc `qa/knowledge/_environments.md` trước, nếu đã điền thì dùng luôn.

## 2. Quy tắc đặt tên gắn TC-ID

Script `kb.py record-run` tìm TC-ID trong tên test (dạng `TC-ACC-AUTH-001` hoặc `TC_ACC_AUTH_001`, viết HOA, số cuối đúng 3 chữ số).

| Framework | Cách đặt |
|---|---|
| Playwright / Jest / Vitest / Cypress / Mocha | `test('[TC-ACC-AUTH-001] Đăng nhập thành công', ...)` |
| pytest | `def test_TC_ACC_AUTH_001_dang_nhap_thanh_cong():` hoặc id tham số chứa TC-ID |
| PHPUnit | `public function test_TC_ACC_AUTH_001_dang_nhap_thanh_cong()` (JUnit ghi tên method) |
| Pest | `it('[TC-ACC-AUTH-001] đăng nhập thành công', ...)` |

Test tham số hóa (ma trận quyền): đặt TC-ID vào tên test cha hoặc vào nhãn từng ca. Sau lần chạy đầu tiên, kiểm tra `record-run` có map được TC-ID; nếu báo "không gắn TC-ID" thì chỉnh cách đặt tên.

## 3. Lệnh chạy và xuất JUnit

| Framework | Chạy + xuất JUnit XML | Chạy riêng một feature/TC |
|---|---|---|
| Playwright | `PLAYWRIGHT_JUNIT_OUTPUT_FILE=qa/runs/junit.xml npx playwright test --reporter=junit` | `--grep "TC-ACC-AUTH"` |
| Jest | cài `jest-junit`; `npx jest --reporters=default --reporters=jest-junit` (đặt đường dẫn qua biến `JEST_JUNIT_OUTPUT_FILE`) | `-t "TC-ACC-AUTH"` |
| Vitest | `npx vitest run --reporter=junit --outputFile=qa/runs/junit.xml` | `-t "TC-ACC-AUTH"` |
| Node.js `node --test` | Chưa có JUnit sẵn; ghi kết quả vào `qa/runs/junit.xml` bằng reporter ngoài (khi user đồng ý) hoặc map thủ công sau `npm test` | `--test-name-pattern="TC-ACC-AUTH"` |
| Cypress | `npx cypress run --reporter junit --reporter-options mochaFile=qa/runs/junit.xml` | cần plugin grep, hoặc chạy theo file spec |
| PHPUnit / Dusk | `vendor/bin/phpunit --log-junit qa/runs/junit.xml` | `--filter TC_ACC_AUTH` |
| Pest | `vendor/bin/pest --log-junit qa/runs/junit.xml` | `--filter TC_ACC_AUTH` |
| pytest | `pytest --junitxml=qa/runs/junit.xml` | `-k TC_ACC_AUTH` |

Sau khi chạy: `python <skill>/scripts/kb.py record-run --junit qa/runs/junit.xml --feature <ID>`.
File `junit.xml` là tệp tạm, có thể thêm vào `.gitignore`; kết quả đã chuẩn hóa được lưu ở `qa/runs/*.json`.

## 4. Chưa có framework

Không tự ý cài đặt. Đề xuất cho user rồi chờ đồng ý:
- Web JS/TS: Playwright cho E2E + Vitest hoặc Jest cho unit/API.
- PHP (Laravel): Pest hoặc PHPUnit cho feature/API test; Playwright hoặc Dusk cho E2E.
- Python: pytest (+ Playwright for Python nếu cần E2E).

Sau khi user chọn, ghi lựa chọn và lệnh chạy vào `qa/knowledge/_environments.md`.
