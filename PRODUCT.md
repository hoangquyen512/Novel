# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary audiences are Vietnamese **readers** and **authors**, on the same product:

- **Readers** discover public stories, continue reading, and consume chapters.
- **Authors** create and manage stories, write or import chapters, and use author tooling before or alongside public publishing.

Guests may browse discovery surfaces. Admins manage users. Moderator exists in the role model but is not a primary design audience unless later confirmed.

## Product Purpose

QinComic is a Vietnamese web platform to **publish and read stories**, with an integrated **author studio and tooling layer** that ships ahead of (or alongside) full marketplace polish.

Success means: readers can find and finish stories comfortably; authors can get drafts in (create story, import `.docx`, edit, keep as draft) and publish when ready; the Download & Change tooling remains available as part of the author/power-user workflow on the same local surface.

## Positioning

Unlike a read-only aggregator or a standalone converter, QinComic combines **public reading/discovery** with **author ownership** (stories, chapters, import-from-Word) and **content tooling** (fetch / parse / change-version / export) on one product surface, rather than splitting “site” and “tool” into separate products.

## Operating Context

- Local primary surface: Express app at `http://localhost:3456` (home, auth, studio, import, reader chrome, tools).
- API: Nest Identity/Catalog/Discovery at `:4000`, proxied as `/api/v1` from `:3456`.
- Readers have no accounts: open the site and read. Continue reading is remembered on the device.
- Owner path (the site has one owner): sign in at `/admin` → Tạo truyện → choose a `.docx` → check the split chapters → Đăng. One submit creates the story, cover and public chapters.
- Typical reader path: home discovery → story → read chapter.
- Documents materials: Word `.docx` chapter packs; web/PDF ingest for the Download & Change module.
- Language of product UI: Vietnamese.

## Capabilities and Constraints

Confirmed capabilities (implemented or in active development):

- Sign-in: only `/admin`, with `ADMIN_USER` / `ADMIN_PASS`. It opens publishing, story management and the download/change-version tool. There is no registration and no reader login.
- Stories & chapters: one-page publish from `.docx` (auto split, preview, text cover when no image), add chapters later, draft/publish/hidden, reading surfaces.
- Discovery home sections, search, genre browsing (two genres: Cổ trang, Hiện đại).
- Author/power tools on `:3456`: download/parse, change character names, related export flows.
- Brand assets exist under `assets/brand/` (QinComic fox mark).

Constraints / must preserve:

- Product UI copy and chrome default to **Vietnamese**.
- Incumbent visual system **Warm Paper** and **QinComic fox logo** are binding brand commitments for future design work (do not invent a replacement world in init; redesign would be an explicit later decision).
- **Primary product surface for local use and design authority is Express `:3456`** (not the Next portal on `:3000`, which is not the active local stack).
- **No age ratings.** Owner decision 2026-12-30: stories carry no age label and nobody is asked for their age.
- Accessibility target: **WCAG 2.2 AA** (or equivalent) for chrome and reading surfaces.

Open / undecided (do not invent):

- Additional “other” constraints beyond the list above were not specified.
- OAuth Google/Facebook credentials and soft-delete content policy remain product open questions in ACC-AUTH.
- Beta-reader sharing and scheduled publish are out of current scope unless later confirmed.

## Brand Commitments

- **Name:** QinComic.
- **Mark:** fox logo / brand kit already in repo (`assets/brand/qincomic-logo.png` and related icons).
- **Incumbent visual system:** Warm Paper (cream paper, ink brown, fox orange CTA); dark as warm night; reading theme may stay independent of chrome. Binding until an explicit redesign/rebrand replaces it via Impeccable new-work — not during init.
- **Voice:** Vietnamese product UI; no English-first chrome unless later confirmed.

## Evidence on Hand

- Runnable app: `.\start.cmd` / Express `:3456`, API `:4000`.
- QA knowledge under `qa/knowledge/features/` (ACC-AUTH, STO, CHA, DIS-HOME, RD, tools modules).
- Design write-up: `docs/superpowers/specs/2026-09-25-warm-paper-design.md`.
- Real brand PNGs/SVGs under `assets/brand/` and `apps/web/public/brand/`.
- No fabricated testimonials, pricing, or press assets: future work must not invent social proof.

## Product Principles

1. **Serve both sides of the story:** reading comfort and author throughput on one product, without forcing authors through a separate tool silo.
2. **Draft before public:** import and edit create drafts; publishing is an explicit act.
3. **Vietnamese-first clarity:** labels, errors, and flows must be understandable without English UI.
4. **Respect the incumbent brand:** Warm Paper + fox mark are the current identity; extend coherently unless a redesign is requested.
5. **Access:** accessibility (WCAG AA) is a product requirement, not a polish extra.

## Accessibility & Inclusion

Target **WCAG 2.2 Level AA** (or equivalent) for product chrome and reading surfaces, including focus visibility, contrast on Warm Paper tokens, and usable controls on mobile touch targets. Age-restricted content must remain gated rather than silently exposed.
