# Môi trường & cách chạy test

> KHÔNG ghi mật khẩu/secret ở đây. Chỉ ghi tên biến môi trường.

- Stack test: Node.js built-in test runner (`node --test`) — các file `*.test.js` ở gốc repo
- Lệnh chạy toàn bộ: `npm test` (tương đương `node --test wordpress.test.js docx-story.test.js pdf-sample.test.js dammy.test.js docx-extract.test.js docx-fast.test.js`)
- Lệnh chạy theo tên/tag TC: `node --test --test-name-pattern="TC-FEATURE"` (sau khi tên test đã gắn TC-ID)
- Lệnh xuất JUnit XML: chưa có sẵn với `node --test`. Tạm thời: chạy `npm test`, rồi ghi kết quả thủ công hoặc dùng reporter ngoài khi user đồng ý cài. File JUnit đặt tại `qa/runs/junit.xml` rồi `node .cursor/skills/feature-test-automation/scripts/kb.mjs record-run --junit qa/runs/junit.xml`
- URL môi trường test: `http://localhost:3456` (local via `.\dev.cmd` / `npm run dev`). Không trỏ production Render trừ khi user yêu cầu kiểm tra read-only health.
- Cách nạp dữ liệu mẫu / reset DB: feedback lưu ở bảng `Feedback` trong cơ sở dữ liệu của API. Test không được ghi đè production data; dùng file tạm hoặc thư mục test riêng.
- Tài khoản test theo vai trò: biến môi trường `ADMIN_USER`, `ADMIN_PASS`, `ADMIN_SESSION_SECRET` (xem `.env.example`). Không hard-code vào `qa/` hoặc test.
- Kho tri thức CLI: `node .cursor/skills/feature-test-automation/scripts/kb.mjs <init|index|check|stamp|impact|record-run>`
- Skill path (project): `.cursor/skills/feature-test-automation/`
- Skill path (personal): `%USERPROFILE%\.cursor\skills\feature-test-automation\`
