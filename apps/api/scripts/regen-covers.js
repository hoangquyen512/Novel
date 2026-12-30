/**
 * Regenerate Warm Paper placeholder covers for seeded stories.
 * Usage: node scripts/regen-covers.js  (from apps/api)
 */
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const uploadRoot = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'));

const PALETTES = [
  { a: '#FFF6EC', b: '#FFB088', c: '#FF7A32', ink: '#5A3026' },
  { a: '#FFF6EC', b: '#F4E8D6', c: '#E85E25', ink: '#5A3026' },
  { a: '#FFF6EC', b: '#FFD98A', c: '#1D4E89', ink: '#5A3026' },
  { a: '#FFF6EC', b: '#E8D5C4', c: '#7A5348', ink: '#5A3026' },
];

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapTitle(title, max = 12) {
  const words = String(title || 'Truyện').split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
    if (lines.length >= 3) break;
  }
  if (cur && lines.length < 3) lines.push(cur);
  return lines;
}

async function writeCover(id, title, palette) {
  const coverDir = path.join(uploadRoot, 'covers', id);
  fs.mkdirSync(coverDir, { recursive: true });
  const lines = wrapTitle(title);
  const textNodes = lines
    .map((line, i) => {
      const y = 380 + i * 64;
      return `<text x="48" y="${y}" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="48" font-weight="700" fill="${palette.ink}">${escapeXml(line)}</text>`;
    })
    .join('\n');
  const svg = Buffer.from(`<svg width="480" height="720" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.a}"/>
      <stop offset="55%" stop-color="${palette.b}"/>
      <stop offset="100%" stop-color="${palette.c}"/>
    </linearGradient>
  </defs>
  <rect width="480" height="720" fill="url(#g)"/>
  <circle cx="400" cy="120" r="140" fill="${palette.c}" fill-opacity="0.22"/>
  <circle cx="80" cy="600" r="120" fill="${palette.b}" fill-opacity="0.35"/>
  <text x="48" y="88" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="22" font-weight="600" fill="${palette.ink}" fill-opacity="0.7">QinComic</text>
  ${textNodes}
</svg>`);

  const master = await sharp(svg).png().toBuffer();
  await sharp(master).resize(120, 180).webp({ quality: 86 }).toFile(path.join(coverDir, 'thumb.webp'));
  await sharp(master).resize(240, 360).webp({ quality: 86 }).toFile(path.join(coverDir, 'card.webp'));
  await sharp(master).resize(480, 720).webp({ quality: 86 }).toFile(path.join(coverDir, 'header.webp'));
}

async function main() {
  const stories = await prisma.story.findMany({
    select: { id: true, title: true, coverCardPath: true },
    orderBy: { createdAt: 'asc' },
  });
  let i = 0;
  for (const story of stories) {
    const palette = PALETTES[i % PALETTES.length];
    await writeCover(story.id, story.title, palette);
    const rel = `covers/${story.id}/card.webp`;
    if (!story.coverCardPath) {
      await prisma.story.update({
        where: { id: story.id },
        data: {
          coverThumbPath: `covers/${story.id}/thumb.webp`,
          coverCardPath: rel,
          coverHeaderPath: `covers/${story.id}/header.webp`,
        },
      });
    }
    console.log('cover', story.title, '→', rel);
    i += 1;
  }
  console.log('done', stories.length);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
