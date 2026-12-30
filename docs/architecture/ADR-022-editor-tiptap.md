# ADR-022 — Chapter editor = TipTap adapter

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** editor, xss, mobile

## Context

Tác giả soạn chương trên điện thoại; cần autosave, draft offline, chống XSS, và khả năng thay thư viện sau này.

## Options

1. TipTap (ProseMirror)  
2. Lexical  
3. Contenteditable tự viết / Quill  

## Decision

Dùng **TipTap** bọc sau interface `EditorPort`. Lưu JSON ProseMirror làm nguồn; HTML chỉ sau khi sanitize (client + server). Autosave debounce + queue; draft IndexedDB; conflict qua version/ETag.

## Consequences

- Ecosystem ProseMirror ổn định; mobile viewport xử lý được.  
- Adapter cho phép đổi Lexical sau mà không đụng studio containers.  
- Bundle editor lớn → bắt buộc dynamic import chỉ trên `/studio`.  
