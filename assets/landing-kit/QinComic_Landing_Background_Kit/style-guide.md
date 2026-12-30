# QinComic Landing Background — Style Guide

## 1. Asset structure

assets/
├── desktop/
│   ├── qincomic-landing-bg-desktop.png
│   └── qincomic-landing-bg-desktop@2x.png
├── mobile/
│   ├── qincomic-landing-bg-mobile.png
│   └── qincomic-landing-bg-mobile@2x.png
└── illustrations/

The `illustrations/` folder is reserved for future separated mascot/decorative assets.

## 2. Visual direction

- Brand: QinComic
- Style: Kawaii + Comic + Cozy Reading
- Main mascot: sleepy orange fox reading a blue comic book
- Environment: warm reading nook, bookshelves, plants, soft sunlight, blue cushion
- UI should remain HTML/CSS rather than baked into the background.

## 3. Suggested CSS

Desktop:
```css
.hero {
  background-image: url('/assets/desktop/qincomic-landing-bg-desktop.png');
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
```

Mobile:
```css
@media (max-width: 768px) {
  .hero {
    background-image: url('/assets/mobile/qincomic-landing-bg-mobile.png');
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
  }
}
```

## 4. Responsive rules

- Do not stretch the desktop image into the mobile layout.
- Switch to the mobile asset at the mobile breakpoint.
- Keep the Hero copy and CTA in a clean readable area.
- Do not bake navigation, buttons, comic cards, or text into the background.
- Add a subtle overlay/gradient only when needed to maintain text contrast.
- The mascot/decorative elements may later be separated for parallax or animation.

## 5. Recommended breakpoints

- Desktop: >= 1024px
- Tablet: 769px–1023px
- Mobile: <= 768px

## 6. Brand colors

- Fox Orange: #FF7A32
- Deep Orange: #E85E25
- Cream: #FFF0DD
- Book Blue: #3974BD
- Cushion Blue: #78AEDD
- Warm Yellow: #FFD98A
- Brown / Ink: #5A3026
- Cheek Pink: #F5B7A6

## 7. Cursor implementation note

The background is an illustration layer only. Build the QinComic landing-page structure separately:
Header → Hero → Hot Comics → Features → Community/CTA → Footer.

Keep all text, buttons, search, cards and navigation as real components so the page remains responsive and accessible.
