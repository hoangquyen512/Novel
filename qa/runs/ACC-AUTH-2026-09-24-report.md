# ACC-AUTH Test Report — 2026-09-24

## Kết quả

| Suite | Kết quả |
|-------|---------|
| Unit (policy + crypto) | **10/10 passed** |
| Playwright e2e adversarial + regression | **7/7 passed** (~55s) |

## Tiêu chí nghiệm thu

| # | Tiêu chí | Kết quả |
|---|----------|---------|
| 1 | UX/UI không lỗi | Pass — screenshots `qa/runs/screenshots/01…08` |
| 2 | Data từ CSDL thật | Pass — seed SQLite; admin bảng 4 users; profile email/bio từ DB |
| 3 | Logic nghiệp vụ | Pass — login, forbidden admin, become-author, forgot non-enumeration |
| 4 | Không 400/500 ngoài luồng lỗi nghiệp vụ | Pass — sai MK → message VI; không INTERNAL_ERROR trên luồng e2e |

## Screenshots

- `01-home.png` … `08-forgot-password.png` trong `qa/runs/screenshots/`
- HTML report: `qa/runs/playwright-report/`

## Còn mở

- OAuth Google/Facebook: endpoint 501 đến khi có credentials (xem `docs/accounts-setup.md`)
- Re-seed sau e2e become-author nếu cần reset role `reader@`
