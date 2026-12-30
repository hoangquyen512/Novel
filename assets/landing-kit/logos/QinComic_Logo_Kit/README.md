# QinComic Logo Kit

Bộ nhận diện SVG cho ứng dụng đọc truyện **QinComic**.

## Concept

Mascot chính bám theo artwork được cung cấp:
- Cáo cam kawaii, mắt lim dim, biểu cảm lười biếng.
- Nằm thư giãn trên gối/cushion xanh.
- Đuôi lớn cuộn phía sau.
- Hai chân ôm/quanh quyển sách.
- Sách mở màu xanh.
- Background kem + halo vàng ấm.
- Ngôn ngữ thị giác: **Kawaii + Comic + Cozy Reading**.

## Files

- `qincomic-app-icon-1024.svg` — app icon master
- `qincomic-icon-512.svg`
- `qincomic-icon-192.svg` — PWA / launcher
- `qincomic-icon-96.svg`
- `qincomic-favicon-48.svg`
- `qincomic-favicon-32.svg`
- `qincomic-mascot-transparent.svg` — mascot nền trong suốt
- `qincomic-icon-dark.svg`
- `qincomic-icon-monochrome-dark.svg`
- `qincomic-icon-monochrome-light.svg`
- `qincomic-logo-horizontal.svg` — logo + wordmark QinComic
- `qincomic-logo-horizontal-dark.svg` — bản dùng trên nền tối

## Brand palette

- Fox Orange: #FF7A32
- Fox Deep Orange: #E85E25
- Cream: #FFF0DD
- Book Blue: #3974BD
- Cushion Blue: #78AEDD
- Warm Yellow: #FFD98A
- Brown / Ink: #5A3026
- Cheek Pink: #F5B7A6

## Cursor integration

Đặt thư mục `svg/` vào:
`src/assets/logo/`

Khuyến nghị:
- Navigation/Header: `qincomic-logo-horizontal.svg`
- Mobile/App icon: `qincomic-icon-512.svg`
- PWA: `qincomic-icon-192.svg`
- Favicon: `qincomic-favicon-32.svg` hoặc `qincomic-favicon-48.svg`
- Avatar/mascot: `qincomic-mascot-transparent.svg`

## Lưu ý

SVG là vector thuần, không embed PNG/base64.
Wordmark dùng font stack:
`Baloo 2 → Fredoka → Nunito → Arial → sans-serif`

Nếu cần đồng nhất tuyệt đối giữa mọi môi trường, có thể convert phần wordmark sang outlines trong Figma/Illustrator ở bước branding final.
