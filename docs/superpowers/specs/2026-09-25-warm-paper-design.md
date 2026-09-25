# Warm Paper — Design System sáng cho QinComic

**Date:** 2026-09-25  
**Status:** Approved in chat — awaiting review of this written spec  
**Supersedes:** ADR-001 (Midnight Teal là hướng thị giác mặc định) và ADR-009 (UI theme mặc định = dark)  
**Keeps:** ADR-002 (token 3 tầng), ADR-003 (theme giao diện tách theme đọc), ADR-004 (họ font), ADR-005 (spacing 4px, touch 44px trên mobile), ADR-006 (density comfortable / compact), ADR-011 (tên QinComic)

## Goal

Đổi design system sang nền sáng ấm, cùng họ màu với trang đăng nhập hiện tại. Theme tối là bản đêm của bộ màu đó. Vùng đọc vẫn có giấy sáng, than ấm và sepia, độc lập với chrome.

## Non-goals

- Không tạo bộ Midnight Teal song song.
- Không tự sinh màu tối bằng cách đảo pixel.
- Không đổi họ font.
- Không vẽ lại logo cáo.
- Không thiết kế lại luồng nghiệp vụ trang chủ. Spec này chỉ đổi màu, chữ và mật độ.

## Decisions

### 1. Một bảng primitive, hai semantic chrome

Primitive thay navy/sky bằng giấy kem, mực nâu, cam cáo, xanh bìa sách.

| Vai trò | Light | Dark (bản đêm) |
|---|---|---|
| Nền app | `#FFF6EC` | `#1C1410` |
| Thẻ | `#FFFAF4` | `#2C211C` |
| Chữ chính | `#5A3026` | `#FFF6EC` |
| Chữ phụ | `#7A5348` | `#E8D5C4` |
| Nút chính, nền | `#FF7A32` | `#FF7A32` |
| Nút chính, chữ | `#1C1410` | `#1C1410` |
| Link | `#1D4E89` | `#FFB088` |
| Viền | `rgba(90,48,38,0.12)` | `rgba(255,240,221,0.14)` |

Tương phản đã tính:

- Mực nâu trên kem: 10.42:1.
- Chữ phụ `#7A5348` trên kem: 6.22:1.
- Chữ nâu `#1C1410` trên cam `#FF7A32`: 6.99:1.
- Chữ trắng trên cam `#FF7A32`: 2.60:1, không dùng.
- Kem trên than ấm: 16.98:1.
- Cam nhạt `#FFB088` trên than ấm: 10.21:1.
- Xanh minh họa `#3974BD` trên kem: 4.46:1, dưới AA. Link dùng `#1D4E89` (7.85:1).

Mặc định là `data-theme="light"`. Người dùng bật `data-theme="dark"`. Cả hai dùng cùng radius, font và spacing.

### 2. Vùng đọc

`data-reader-theme` độc lập với chrome.

| Chế độ | Nền | Chữ |
|---|---|---|
| Light | `#FFFAF4` | `#5A3026` |
| Dark | `#1C1410` | `#FFF6EC` |
| Sepia | `#F4ECD8` | `#3E3226` |

Sepia chữ trên nền đạt 10.56:1, giữ như token hiện có.

### 3. Chữ và mật độ

- Giao diện: Be Vietnam Pro, 16px, line-height 1.625.
- Tiêu đề và wordmark: Sora.
- Đọc truyện: Literata, cỡ mặc định 18px, line-height 1.8, độ dài dòng trong khoảng 60–75 ký tự. Crimson Pro vẫn là font đọc thay thế.
- Độc giả và tác giả: density `comfortable`, control cao 44px.
- Quản trị desktop: density `compact`, hàng bảng khoảng 32px, chữ bảng tối thiểu 13px.
- Quản trị trên điện thoại: vùng chạm tối thiểu 44px.

### 4. Thứ tự đưa vào sản phẩm

1. Viết lại `design-system/tokens` (JSON + `tokens/build/tokens.css`). Storybook xem được light và dark mới.
2. Portal `apps/web/app/globals.css` dùng các biến semantic đó, thay các giá trị teal gắn cứng.
3. `assets/home-feed.css` và `account/auth-kit.css` import `design-system/tokens/build/tokens.css` (app Express phục vụ từ gốc repo), rồi bỏ hex màu lặp lại.
4. `admin.html` và `tools.html` chuyển sau, một lần một file, vì CSS đang tự chứa theme tối riêng.

## Testing

- Mỗi cặp chữ/nền trong bảng trên được kiểm lại khi xuất CSS, kết quả ghi vào `design-system/docs/contrast-audit.md`.
- Storybook: nút, input, card, bảng compact, thẻ truyện ở light và dark.
- Trang chủ `:3456` và portal `:3000` mở được ở theme sáng mặc định.
- Đổi `data-theme="dark"` trên một trang portal không làm vùng đọc mất `data-reader-theme` riêng.

## Out of scope for the first implementation plan

- Sửa `admin.html` và `tools.html` (bước 4). Plan đầu dừng ở token, Storybook, portal và các CSS trang chủ/đăng nhập.
- Figma sync.
- Đổi copy hoặc cấu trúc feed.
