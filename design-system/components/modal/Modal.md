# Modal

**Mục đích:** Hộp thoại tập trung (xác nhận, form ngắn, báo cáo…).  
**Nền:** Radix Dialog  
**data-testid:** `modal`, `modal-overlay`, `modal-title`, `modal-body`, `modal-footer`, `modal-close`

## Anatomy
Overlay · Content (Title, Description?, Body, Footer, Close)

## Keyboard / ARIA
- Esc đóng · focus trap · trả focus về trigger
- `Dialog.Title` bắt buộc; Description khuyến nghị

## Làm / Không làm
- **Làm:** hành động cần ngữ cảnh / xác nhận
- **Không:** thông báo thành công đơn giản — dùng Toast
- **Không:** xếp chồng nhiều modal
