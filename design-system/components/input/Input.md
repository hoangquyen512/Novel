# Input

**Mục đích:** Nhập một dòng (email, tiêu đề chương, tìm kiếm đơn…).  
**data-testid:** `input` (hoặc `input-{name}` qua `testId`)

## Anatomy
Native `<input>` · lỗi thể hiện bằng `aria-invalid` + border danger · ghép với FormField (bước sau).

## States
default · hover · focus · disabled · error · (readonly)

## Props
`error`, `inputSize`, `testId`, + HTML input attrs.

## Keyboard / ARIA
- Tab focus; `aria-invalid`, `aria-describedby` (khi có FormField)
- Không chỉ dùng màu đỏ — FormField sẽ thêm text lỗi

## Làm / Không làm
- **Làm:** `type` đúng (`email`, `password`, `search`)
- **Không:** placeholder thay cho label
