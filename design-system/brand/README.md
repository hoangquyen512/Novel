# QinComic Brand

**Nguồn chính thức:** Logo Kit do bạn thiết kế — `brand/svg/` (+ `LOGO-KIT.md`).

## Assets

| File | Dùng khi |
|---|---|
| `svg/qincomic-logo-horizontal.svg` | Header / nav (nền sáng) |
| `svg/qincomic-logo-horizontal-dark.svg` | Header trên nền tối |
| `svg/qincomic-icon-96.svg` … `512` / `app-icon-1024` | Icon app / launcher |
| `svg/qincomic-icon-192.svg` | PWA |
| `svg/qincomic-favicon-32.svg` / `48` | Favicon |
| `svg/qincomic-icon-dark.svg` | Icon trên nền tối |
| `svg/qincomic-icon-monochrome-*.svg` | Một màu |
| `svg/qincomic-mascot-transparent.svg` | Mascot / empty state |

## React

```tsx
import { Logo } from "@qincomic/design-system";

<Logo variant="mark" size="lg" />
<Logo variant="lockup" onDark />
<Logo variant="mascot" size="xl" />
```

## Palette logo (kit)

Fox Orange `#FF7A32` · Deep `#E85E25` · Cream `#FFF0DD` · Book Blue `#3974BD` · Cushion `#78AEDD` · Warm Yellow `#FFD98A` · Ink `#5A3026` · Cheek `#F5B7A6`

> UI theme Midnight Teal vẫn dùng cho chrome app; mascot/logo giữ palette cozy của kit (không trộn màu cáo vào token semantic trừ khi brand quyết định đổi accent).

## Lưu ý

- Không dùng lại các mock cũ trong `brand/proposals/` hay `logo-mark-panel.svg` (đã deprecated).
- Chi tiết quy tắc: `LOGO-KIT.md`.
