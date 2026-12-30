# Nguyên tắc thiết kế — Story Platform DS

Hướng thị giác đã chốt: **C — Midnight Teal** (dark hiện đại, accent sky/teal, Be Vietnam Pro + Sora + Literata).

## 7 nguyên tắc

1. **Nội dung là trung tâm** — Chrome UI mỏng; vùng đọc dùng `--reader-*` và measure 60–75 ký tự.
2. **Một hệ thống, ba ngữ cảnh** — Cùng token; Reader/Author dùng `data-density="comfortable"`; Admin dùng `compact`.
3. **Mobile-first, nhẹ** — Touch ≥44px; font subset; skeleton ưu tiên hơn spinner.
4. **Không mất bản thảo** — Mọi surface soạn thảo bắt buộc có SaveStatus (pattern sẽ có ở bước e).
5. **WCAG 2.2 AA** — Xem `contrast-audit.md`; không chỉ dùng màu.
6. **Nhất quán trước, sáng tạo sau** — Biến thể trang phải vào thư viện hoặc bị từ chối.
7. **Kiểm thử được** — `data-testid` dạng `{domain}-{element}` (vd. `story-card`, `reader-settings-open`).

## Theme

| Layer | Attribute | Values | Ghi chú |
|---|---|---|---|
| UI app | `data-theme` | `light` \| `dark` | Mặc định sản phẩm: `dark` (đúng Style C) |
| Vùng đọc | `data-reader-theme` | `light` \| `dark` \| `sepia` | Độc lập UI — user có thể UI sáng + đọc tối |

## Token layers

```
primitive  →  semantic  →  component  →  UI code
   JSON         JSON         JSON        chỉ semantic/component CSS vars
```

## Icon

- Bộ đề xuất: **Lucide** (outline 1.5–2px), kích thước `--size-icon-sm|md|lg`.
- Icon kèm chữ: gap `--space-2`; không thay thế nhãn chỉ bằng icon trừ khi có `aria-label`.

## Ngân sách hiệu năng (mục tiêu)

| Tài nguyên | Ngân sách |
|---|---|
| CSS tokens + base | ≤ 25 KB gzip |
| Font UI (2 weights) | ≤ 60 KB woff2 |
| Font đọc (1 family, 2 weights) | ≤ 80 KB woff2 |
| Ảnh bìa list | placeholder aspect 2:3 + `width`/`height` chống CLS |
