# ADR-034 — Search via PostgreSQL FTS (P1)

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** search

## Context

Cần tìm tiếng Việt có/không dấu, typo nhẹ, sync theo sự kiện; ops tối giản ở mức M.

## Options

1. PostgreSQL unaccent + tsvector + trigram  
2. Meilisearch/Typesense ngay  
3. Elasticsearch  

## Decision

**Postgres FTS P1** with `search_normalized` and trigram. Revisit Meilisearch at P2 if p95/relevance miss targets.

## Consequences

- Một hệ thống ít hơn.  
- Relevance kém hơn search chuyên dụng — chấp nhận MVP/M.  
- Outbox bắt buộc để giữ index khớp.  
