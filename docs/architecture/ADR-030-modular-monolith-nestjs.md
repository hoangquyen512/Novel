# ADR-030 — Modular monolith (NestJS)

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** architecture, backend

## Context

QinComic cần API nhanh cho MVP–P3, khớp FE Next/PWA, trong khi vẫn chạy Express conversion. Microservices sớm làm tăng chi phí ops.

## Options

1. Modular monolith (NestJS modules)  
2. Microservices ngay  
3. Tiếp tục chỉ Express phẳng  

## Decision

**Modular monolith NestJS** trong `apps/api`, bounded contexts rõ, cấm truy cập DB chéo. Tách service khi: conversion chiếm >40% p95, search cần cluster riêng, notification fan-out vượt ngưỡng, hoặc team/deploy cadence tách.

## Consequences

- Transaction và local reasoning dễ hơn.  
- Phải enforce boundaries bằng tooling.  
- Express legacy tồn tại song song đến khi Conversion facade đủ.  
