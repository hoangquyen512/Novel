# Permission matrix (MVP) — QinComic

**Source of truth for authorization.** Frontend `useCan` only reflects; backend Policy enforces on every request.

Roles: `guest`, `reader`, `author`, `moderator`, `admin`.  
Người đọc luôn là `guest`: không có đăng ký hay đăng nhập. Chủ trang đăng nhập ở `/admin` và dùng API với quyền `admin`. Các vai trò khác chỉ còn ở tài khoản cũ đứng tên truyện.  
`author` implies `reader`. `admin` implies `moderator`.

Legend: `Y` allow · `N` deny · `O` allow if **owner** of resource · `A` allow if age/ToS gates passed

| Action | guest | reader | author | moderator | admin | BR-ID (draft) |
|--------|-------|--------|--------|-----------|-------|---------------|
| `me.read` | N | Y | Y | Y | Y | BR-ACC-03 |
| `me.update` | N | Y | Y | Y | Y | BR-ACC-04 |
| `story.create` (gồm `/publishing`) | N | N | Y | Y | Y | BR-CAT-01 |
| `story.read_public` | A | A | A | Y | Y | BR-CAT-02 |
| `story.update` | N | N | O | Y | Y | BR-CAT-03 |
| `story.delete` | N | N | O | Y | Y | BR-CAT-04 |
| `chapter.read_public` | A | A | A | Y | Y | BR-ATH-01 |
| `chapter.draft.write` | N | N | O | N | Y | BR-ATH-02 |
| `chapter.publish` | N | N | O | N | Y | BR-ATH-03 |
| `chapter.version.restore` | N | N | O | N | Y | BR-ATH-04 |
| `library.write` | N | Y | Y | Y | Y | BR-RD-01 |
| `progress.write` | N | Y | Y | Y | Y | BR-RD-02 |
| `search.public` | Y | Y | Y | Y | Y | BR-DIS-01 |
| `comment.create` | N | Y | Y | Y | Y | BR-COM-01 |
| `vote.cast` | N | Y | Y | Y | Y | BR-COM-02 |
| `follow.write` | N | Y | Y | Y | Y | BR-COM-03 |
| `report.create` | N | Y | Y | Y | Y | BR-MOD-01 |
| `report.moderate` | N | N | N | Y | Y | BR-MOD-02 |
| `job.create` | N | Y* | Y | Y | Y | BR-CV-01 |
| `job.read_own` | N | O | O | Y | Y | BR-CV-02 |
| `export.download` | N | policy | policy | Y | Y | BR-CV-03 |
| `admin.users.manage` | N | N | N | N | Y | BR-ADM-01 |
| `audit.read` | N | N | N | Y | Y | BR-ADM-02 |
| `feature_flags.read` | Y | Y | Y | Y | Y | BR-META-01 |

\* Tải và đổi ver (`/tools`, `/api/story-info`, `/api/chapter`, `/api/parse-docx`) chỉ dành cho chủ trang đã đăng nhập `/admin`.

### Story download policy (author-configured)

Stored on story: `download_policy = public | followers | none`.  
`export.download` evaluates policy + follow relationship.

### Capabilities endpoint

`GET /api/v1/me/capabilities?resourceType=story&resourceId={id}` returns granted action strings for UI. Always re-check server-side.

### Test requirement

Every cell above must have a parameterized test named like `[TC-AUTHZ-STORY-UPDATE-OWNER]`.  
