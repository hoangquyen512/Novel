# Button

**Mục đích:** Hành động chính trên UI (đăng nhập, đăng chương, xác nhận…).  
**data-testid:** `button-primary` | `button-secondary` | `button-ghost` | `button-danger` | `button-icon`

## Anatomy
`[spinner?] + label` · Icon-only: chỉ icon + `aria-label` bắt buộc.

## Variants
| Variant | Khi dùng |
|---|---|
| primary | CTA chính / trang |
| secondary | Hành động phụ |
| ghost | Thanh công cụ, hủy nhẹ |
| danger | Xóa, từ chối kiểm duyệt |
| icon | Toolbar (cần `aria-label`) |

## States
default · hover · focus-visible · active · disabled · loading

## Props
`variant`, `size` (`sm|md|lg`), `loading`, `disabled`, `asChild`, `testId`, + HTML button attrs.

## Keyboard / ARIA
- Enter / Space kích hoạt
- `aria-busy` khi loading; không mất focus
- Icon button: `aria-label` bắt buộc

## Làm / Không làm
- **Làm:** một primary duy nhất trong một nhóm hành động
- **Không:** dùng danger cho điều hướng thường

## Responsive
md mặc định ≥44px chiều cao (touch).
