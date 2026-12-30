const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

const bannerDir = path.join(__dirname, '..', 'uploads', 'covers', 'banners');
fs.mkdirSync(bannerDir, { recursive: true });
const out = path.join(bannerDir, 'tuan-le.webp');
const bannerSvg = Buffer.from(`<svg width="1200" height="450" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF6EC"/>
      <stop offset="45%" stop-color="#FFE0C2"/>
      <stop offset="100%" stop-color="#FF7A32"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="450" fill="url(#g)"/>
  <circle cx="980" cy="120" r="160" fill="#FFB088" fill-opacity="0.35"/>
  <circle cx="1080" cy="340" r="120" fill="#E85E25" fill-opacity="0.22"/>
  <text x="72" y="188" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="54" font-weight="700" fill="#5A3026">Tuần lễ truyện biển</text>
  <text x="72" y="250" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="28" fill="#7A5348">Đề cử Gió mát biển trên QinComic</text>
  <rect x="72" y="290" width="220" height="48" rx="24" fill="#FF7A32"/>
  <text x="182" y="322" text-anchor="middle" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="20" font-weight="700" fill="#1C1410">Đọc ngay</text>
</svg>`);

sharp(bannerSvg)
  .webp({ quality: 86 })
  .toFile(out)
  .then((info) => {
    console.log('wrote', out, info);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
