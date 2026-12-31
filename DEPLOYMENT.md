# Deploy Production — Novel Downloader

Tool gồm Express API (scrape truyện) + frontend tĩnh (`index.html`, `change-version.js`).

| Môi trường | Cách chạy | URL |
|------------|-----------|-----|
| **Dev** | `.\dev.cmd` hoặc `npm run dev` | http://localhost:3456 |
| **Prod** | Render / Railway / Docker / VPS | URL public do bạn đặt |

---

## Chuẩn bị (bắt buộc)

### 1. Đẩy code lên GitHub

```powershell
cd D:\OneDrive\TOOL_AI\Change_Version
git init
git add .
git commit -m "feat: novel downloader tool"
git branch -M main
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```

**Không commit** `node_modules/` (đã có trong `.gitignore`).

---

## Cách 1 — Render (khuyên dùng, miễn phí)

Phù hợp app Node.js chạy liên tục, có scrape HTTP ra ngoài.

**Trang đang chạy:** https://qincomic.onrender.com, service `qincomic`, tạo tay trên Render ngày 31/12/2026. Service cũ `novel-downloader` đã tạm dừng.

Các bước dưới đây dành cho lúc cần dựng một trang mới từ `render.yaml`. Đừng đổi `name` trong file đó thành `qincomic`: Blueprint cũ sẽ tự tạo thêm một service trùng tên.

1. Đăng nhập https://render.com → **New** → **Blueprint**
2. Kết nối repo GitHub vừa push
3. Render đọc file `render.yaml` và tạo service `novel-downloader`
4. Chờ build xong → nhận URL dạng `https://novel-downloader-xxxx.onrender.com`
5. Kiểm tra:
   - `https://<url>/api/health` → `{"ok":true,...}`
   - Mở `https://<url>/` → dùng tool

**Lưu ý gói Free:**
- Sau ~15 phút không ai truy cập, server **ngủ** — lần mở đầu có thể chờ 30–60 giây
- Tải truyện dài (50+ chương) mất vài phút — giữ tab mở, không refresh giữa chừng

**Feedback log (admin):** trang `/gop-y` lưu vào cơ sở dữ liệu của API (bảng `Feedback`), nên cần API đang chạy. Xem tại `/admin` → Log lỗi.

**Trang quản trị:** `/admin` là nơi đăng nhập duy nhất, dùng để tải truyện, đổi ver, đăng truyện và xem log. Người đọc không cần tài khoản.

1. Đặt biến môi trường:
   - `ADMIN_USER` = `admin`
   - `ADMIN_PASS` = mật khẩu admin (local: file `.env`; production: Render Environment)
   - `ADMIN_SESSION_SECRET` = chuỗi ngẫu nhiên dài. Để trống thì mỗi lần server khởi động lại phải đăng nhập lại
   - `INTERNAL_ADMIN_SECRET` = chuỗi ngẫu nhiên dài, đặt giống nhau ở web và `apps/api`. Thiếu thì không đăng truyện được, tải và đổi ver vẫn dùng bình thường
2. Local: copy `.env.example` → `.env` và điền mật khẩu
3. Render: Environment → điền `ADMIN_PASS` + `ADMIN_SESSION_SECRET` (blueprint đánh dấu `sync: false`). Không có mật khẩu mặc định: thiếu `ADMIN_PASS` thì `/admin` khóa
4. Đổi `ADMIN_PASS` rồi khởi động lại server là mọi phiên quản trị cũ phải đăng nhập lại

**Lưu ý Render free:** filesystem tạm — log có thể mất khi redeploy/sleep.

**Tùy chọn:** Đổi region trong `render.yaml` (`singapore` / `oregon`).

---

## Cách 2 — Railway

1. https://railway.app → **New Project** → **Deploy from GitHub repo**
2. Chọn repo, Railway tự nhận `npm start`
3. **Settings** → **Networking** → **Generate Domain**
4. Biến môi trường (tùy chọn): `NODE_ENV=production`

Railway tự gán `PORT` — không cần cấu hình thêm.

---

## Cách 3 — Docker (VPS, NAS, bất kỳ host nào)

```bash
docker build -t novel-downloader .
docker run -d -p 3456:3456 --name novel-downloader novel-downloader
```

Truy cập: `http://<ip-server>:3456`

Production nên đặt **Nginx/Caddy** phía trước + HTTPS (Let's Encrypt).

---

## Cách 4 — VPS + PM2

Trên server Linux (Ubuntu):

```bash
# Cài Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

git clone https://github.com/<user>/<repo>.git
cd <repo>
npm ci --omit=dev

sudo npm install -g pm2
NODE_ENV=production pm2 start server.js --name novel-downloader
pm2 save
pm2 startup
```

Mở port firewall (ví dụ 3456) hoặc reverse proxy qua Nginx.

---

## Cách 5 — Vercel (trang đọc và quản trị)

Trang trên Render ngủ sau 15 phút, người vào đầu tiên gặp "Bad Gateway". Vercel không ngủ kiểu đó, nên đặt **trang đọc** và **trang quản trị** ở Vercel. Tải truyện từ web và đổi ver vẫn chạy ở trang Render.

1. Vào https://vercel.com/signup → **Continue with GitHub** → chọn gói **Hobby** (miễn phí).
2. **Add New…** → **Project** → chọn repo `Novel` → **Import**.
3. **Project Name**: đặt `qincomic` (thành địa chỉ `qincomic.vercel.app` nếu chưa ai dùng). Giữ nguyên Framework và Root Directory.
4. Trên Vercel, trang tự lấy truyện từ `qincomic-api` và trỏ phần tải, đổi ver sang `qincomic` trên Render. Đổi địa chỉ thì đặt `IDENTITY_API_ORIGIN` và `ADMIN_ORIGIN`, rồi **Redeploy**.
5. Bấm **Deploy**, đợi 1–2 phút rồi mở địa chỉ Vercel đưa ra.

Từ đó mỗi lần đẩy code lên `main`, cả Render và Vercel tự cập nhật.

### Mở trang quản trị trên Vercel

Chưa làm bước này thì `/admin` trên Vercel tự chuyển sang trang Render, có trang chờ khi Render đang ngủ.

1. Render → service `qincomic` → **Environment** → bấm hình con mắt ở `INTERNAL_ADMIN_SECRET` rồi chép giá trị.
2. Vercel → project `qincomic` → **Settings** → **Environment Variables**, thêm cho môi trường **Production**, bật **Sensitive**:
   - `INTERNAL_ADMIN_SECRET`: giá trị vừa chép, phải giống hệt.
   - `ADMIN_PASS`: mật khẩu quản trị, nên dài từ 12 ký tự và không dùng ở nơi khác.
   - `ADMIN_USER`: chỉ cần khi tên tài khoản không phải `admin`.
3. **Deployments** → bản mới nhất → **⋯** → **Redeploy**.

| Việc | Chạy ở |
|---|---|
| Tạo truyện từ Word (file dưới 4,3 MB), truyện đã tạo, thêm chương, đổi bìa, Log lỗi | Vercel |
| Tải truyện từ web, đổi ver, file Word từ 4,3 MB tới 20 MB | Render, đăng nhập riêng |

- Công cụ tải truyện từ web khác bị tắt trên Vercel, vì điều khoản Vercel không cho chạy ở đó.
- Xóa `ADMIN_PASS` hoặc `INTERNAL_ADMIN_SECRET` trên Vercel rồi Redeploy là trang quản trị quay về Render.
- **Đừng đặt `ADMIN_ORIGIN` trên Render**: trang Đổi ver sẽ tự chuyển về chính nó mãi.

Gói Hobby chỉ dành cho mục đích cá nhân, phi thương mại.

---

## Biến môi trường

| Biến | Mặc định | Mô tả |
|------|----------|--------|
| `PORT` | `3456` | Port (Render/Railway tự gán) |
| `HOST` | `0.0.0.0` | Bind address |
| `NODE_ENV` | — | Đặt `production` khi deploy |

Phần tải và đổi ver không cần database. Đọc và đăng truyện cần API: [docs/dua-api-len-mang.md](docs/dua-api-len-mang.md).

---

## Checklist sau deploy

- [ ] `/api/health` trả về `ok: true`
- [ ] Trang chủ load được CSS/JS
- [ ] Tải thử 1 truyện ngắn (vài chương)
- [ ] Chuyển version + tải file `.html` thành công

---

## Lưu ý vận hành

- Tool scrape nội dung từ trang truyện bên thứ ba — chỉ dùng cho mục đích cá nhân/nội bộ; tuân thủ điều khoản trang nguồn.
- Không đặt rate limit phía server hiện tại — nếu public rộng, cân nhắc giới hạn IP hoặc auth sau.
- File `Change_Version_Novel_v2.html` là bản standalone cũ — **không** cần deploy (logic đã gộp vào `index.html`).
