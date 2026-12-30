# ADR-024 — PWA with Workbox/Serwist

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** pwa, offline, ios

## Context

Người dùng VN chủ yếu mobile; cần “Thêm vào MH chính”, đọc offline có chọn lọc, không mất draft khi cập nhật SW. iOS không có `beforeinstallprompt` (xác nhận tài liệu 2025–26).

## Options

1. Serwist/Workbox trong Next  
2. Manual service worker  
3. PWA tối thiểu (manifest only)  

## Decision

Manifest đầy đủ + **Serwist or next-compatible Workbox**. Cache matrix: precache shell; SWR images/lists; network-first chapters; network-only auth APIs; purge private caches on logout. Custom install UX: Android via deferred `beforeinstallprompt`; iOS via in-app Vietnamese Share guide + apple meta/icons. Update prompt must respect dirty editor.

## Consequences

- Đạt installability Chrome; UX iOS rõ ràng.  
- Phải test thực tế Android + iOS Home Screen mỗi milestone.  
- Quota IndexedDB cần UI quản lý (RD-08).  
