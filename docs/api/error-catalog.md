# API Error Catalog — QinComic `/api/v1`

Stable machine-readable `code` values for RFC 9457 Problem Details.  
`detail` / field `message` are localized (default `vi`); **do not** branch FE logic on localized text.

## Envelope

| Field | Required | Description |
|-------|----------|-------------|
| `type` | yes | URL identifying problem class |
| `title` | yes | Short English title |
| `status` | yes | HTTP status |
| `detail` | yes | Human message (localized) |
| `code` | yes | Stable enum below |
| `instance` | no | Request path |
| `requestId` | yes | Echo of `X-Request-Id` |
| `errors` | no | Field errors for validation |
| `current` | no | Current resource on `CONFLICT_VERSION` |
| `retryAfter` | no | Seconds (also `Retry-After` header) |

## Codes

| code | HTTP | When |
|------|------|------|
| `AUTH_REQUIRED` | 401 | No/invalid session |
| `AUTH_INVALID_CREDENTIALS` | 401 | Bad login |
| `AUTH_SESSION_REVOKED` | 401 | Session revoked/expired |
| `AUTH_LOCKED` | 403 | Temporary lockout |
| `CSRF_FAILED` | 403 | CSRF token missing/invalid |
| `FORBIDDEN` | 403 | Authenticated but not allowed |
| `FEATURE_DISABLED` | 403 | Flag off |
| `VALIDATION_FAILED` | 400 | Input/schema |
| `NOT_FOUND` | 404 | Resource missing or not visible |
| `CONFLICT_VERSION` | 409 | Optimistic lock failure |
| `CONFLICT_IDEMPOTENCY` | 409 | Same key, different body |
| `RATE_LIMITED` | 429 | Quota exceeded |
| `PAYLOAD_TOO_LARGE` | 413 | Upload/body too large |
| `UNSUPPORTED_MEDIA` | 415 | Bad content type / magic bytes |
| `JOB_NOT_READY` | 409 | Download before success |
| `JOB_FAILED` | 409 | Terminal failure |
| `JOB_CANCELLED` | 409 | Cancelled |
| `TOS_REQUIRED` | 403 | Author ToS not accepted |
| `IMPORT_LIMIT_CHAPTERS` | 413 | Docx import exceeds 2000 chapters |
| `IMPORT_PARSE_FAILED` | on failed import job | Docx could not be read (job status `failed`, not a hard HTTP error) |
| `IMPORT_NOT_READY` | 409 | Import preview or confirm used in the wrong state |
| `IMPORT_CONFLICT_NUMBER` | 409 | Selected chapter numbers still collide |
| `INTERNAL_ERROR` | 500 | Unexpected |

## Field error `code` (inside `errors[]`)

`REQUIRED` | `INVALID` | `TOO_SHORT` | `TOO_LONG` | `NOT_UNIQUE` | `INVALID_FORMAT`

## FE mapping notes

- 401 → session probe / login; preserve drafts (FE ADR).  
- 403 `FORBIDDEN` vs `FEATURE_DISABLED` vs `TOS_REQUIRED` — distinct UX.  
- 409 `CONFLICT_VERSION` → show `current` and merge UI.  
- 429 → honor `Retry-After`.  
