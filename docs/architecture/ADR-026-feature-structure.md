# ADR-026 — Feature modules + FSD-lite boundaries

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** structure, lint, testing

## Context

Nhiều module (accounts, stories, reader, studio, admin, downloads…). Cần độc lập để test theo TC-ID và tránh import chéo.

## Options

1. Feature folders + FSD-lite (layers + public API)  
2. Full Feature-Sliced Design  
3. Classic MVC / pages-only  

## Decision

**Feature-based modules** under `src/modules/*` with `public.ts`, plus `entities` / `features` / `widgets` / `shared`. Enforce with `eslint-plugin-boundaries` (+ TS path rules). Layers: ui → hooks → api → model.

## Consequences

- Dễ viết test và gắn TC-ID theo module.  
- Chi phí học luật import; CI fail khi vi phạm.  
- Không overhead đầy đủ của full FSD.  
