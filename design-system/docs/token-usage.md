# Token usage guide

## Vì sao 3 tầng?

| Tầng | Ai được dùng? | Ví dụ |
|---|---|---|
| Primitive | Chỉ trong file token / theme map | `--primitive-sky-400` |
| Semantic | UI sản phẩm, stories | `--color-text-primary` |
| Component | Spec component / variants | `--button-primary-bg` (map từ semantic) |

## Ví dụ đúng / sai

### Màu
```css
/* Đúng */
.title { color: var(--color-text-primary); }
.card { background: var(--color-surface-raised); border-color: var(--color-border-subtle); }
.btn-primary { background: var(--color-brand-default); color: var(--color-text-on-brand); }

/* Sai */
.title { color: #38bdf8; }
.card { background: var(--primitive-navy-800); }
```

### Theme đọc vs UI
```html
<!-- Đúng: UI sáng, đọc tối -->
<html data-theme="light">
  <main>…chrome…</main>
  <article data-reader-theme="dark" class="reader-scope">…</article>
</html>
```

### Typography
```css
/* Đúng — UI */
body { font-family: var(--font-ui); line-height: var(--line-height-relaxed); }

/* Đúng — đọc */
.reader-body {
  font-family: var(--font-serif);
  font-size: var(--font-size-reader-lg);
  line-height: var(--line-height-reader);
  max-width: var(--container-reader);
}

/* Sai — line-height quá thấp với tiếng Việt */
h1 { line-height: 1.05; }
```

### Spacing
```css
/* Đúng — thang 4px */
.stack { gap: var(--space-4); }

/* Sai */
.stack { gap: 13px; }
```
