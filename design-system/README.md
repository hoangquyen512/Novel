# Design System — QinComic

**Hướng:** C — Midnight Teal · **Version:** 0.3.0

## Chạy Storybook

```bash
cd design-system
npm install
npm run storybook
```

Mở http://localhost:6006

## Cấu trúc

```text
design-system/
  brand/                 # Logo SVG + quy tắc
  tokens/                # primitive / semantic / component + CSS
  components/            # Button, Input, Card, Modal, Toast, Tabs, Logo…
  src/index.ts           # public exports
  docs/                  # principles, contrast, decisions, previews
  .storybook/
```

## Dùng component

```tsx
import { Button, Card, Logo, ToastProvider } from "@qincomic/design-system";
import "@qincomic/design-system/tokens.css";
```

## Tiến độ

- [x] (a) Tokens
- [x] (b) Component lõi (+ Logo QinComic)
- [x] (c) Story / Reader
- [ ] (d) Editor / Data
- [ ] (e) Patterns
- [ ] (f) Templates
- [ ] (g) Governance hoàn chỉnh
- [ ] Chốt logo (1/10 proposals)
