// eslint-disable-next-line @typescript-eslint/no-require-imports
const sharp = require('sharp') as typeof import('sharp');

/** Bảng màu Warm Paper, cùng họ với scripts/regen-covers.js. */
const PALETTES = [
  { from: '#FFF6EC', mid: '#FFB088', to: '#FF7A32' },
  { from: '#FFF6EC', mid: '#F4E8D6', to: '#E85E25' },
  { from: '#FFF6EC', mid: '#FFD98A', to: '#FF7A32' },
  { from: '#FFF6EC', mid: '#E8D5C4', to: '#7A5348' },
];
const INK = '#5A3026';
const MAX_LINES = 6;
const TEXT_WIDTH = 488;

/** Bề rộng ước tính của một dòng chữ đậm, tính theo cỡ chữ 1px. Chữ hoa rộng hơn chữ thường. */
export function coverLineWidth(line: string): number {
  return [...line].reduce((sum, char) => {
    if (/\s/.test(char)) return sum + 0.3;
    if (/[MW@]/.test(char)) return sum + 0.95;
    return sum + (char !== char.toLowerCase() ? 0.74 : 0.6);
  }, 0);
}

export function wrapCoverTitle(title: string): { lines: string[]; fontSize: number } {
  const length = title.length;
  const [perLine, maxSize] = length <= 24 ? [11, 72] : length <= 56 ? [15, 56] : [19, 44];
  const lines: string[] = [];
  let line = '';
  for (const word of title.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && next.length > perLine) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  const shown = lines.length <= MAX_LINES ? lines : [...lines.slice(0, MAX_LINES - 1), `${lines[MAX_LINES - 1]}…`];
  const widest = Math.max(1, ...shown.map(coverLineWidth));
  return { lines: shown, fontSize: Math.min(maxSize, Math.floor(TEXT_WIDTH / widest)) };
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Bìa chữ dùng khi chủ trang chưa có ảnh, để truyện vẫn công khai được ngay. */
export async function defaultCover(title: string): Promise<Buffer> {
  const palette = PALETTES[[...title].reduce((sum, char) => sum + (char.codePointAt(0) || 0), 0) % PALETTES.length];
  const { lines, fontSize } = wrapCoverTitle(title);
  const step = Math.round(fontSize * 1.25);
  const top = 470 - ((lines.length - 1) * step) / 2;
  const text = lines
    .map((line, index) => `<text x="56" y="${top + index * step}" font-size="${fontSize}" font-weight="700">${escapeXml(line)}</text>`)
    .join('');
  const svg = `<svg width="600" height="900" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${palette.from}"/><stop offset="0.55" stop-color="${palette.mid}"/><stop offset="1" stop-color="${palette.to}"/>
  </linearGradient></defs>
  <rect width="600" height="900" fill="url(#g)"/>
  <circle cx="500" cy="150" r="175" fill="${palette.to}" fill-opacity="0.2"/>
  <circle cx="100" cy="760" r="150" fill="${palette.from}" fill-opacity="0.35"/>
  <g font-family="Sora, 'Be Vietnam Pro', 'Segoe UI', 'Noto Sans', sans-serif" fill="${INK}">
    <text x="56" y="110" font-size="28" font-weight="600" fill-opacity="0.75">QinComic</text>${text}
  </g>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
