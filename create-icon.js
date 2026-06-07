const fs = require('fs');
const size = 64;
const canvas = Buffer.alloc(size * size * 4);
const cx = size / 2, cy = size / 2, r = size * 0.45;

function fillTriangle(x1, y1, x2, y2, x3, y3) {
  const minX = Math.max(0, Math.floor(Math.min(x1, x2, x3)));
  const maxX = Math.min(size - 1, Math.ceil(Math.max(x1, x2, x3)));
  const minY = Math.max(0, Math.floor(Math.min(y1, y2, y3)));
  const maxY = Math.min(size - 1, Math.ceil(Math.max(y1, y2, y3)));
  const area = Math.abs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1));
  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const a = Math.abs((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py));
      const b = Math.abs((x2 - px) * (y3 - py) - (x3 - px) * (y2 - py));
      const c = Math.abs((x3 - px) * (y1 - py) - (x1 - px) * (y3 - py));
      if (Math.abs(area - (a + b + c)) < 1) {
        const idx = (py * size + px) * 4;
        canvas[idx] = 196; canvas[idx + 1] = 64; canvas[idx + 2] = 64; canvas[idx + 3] = 255;
      }
    }
  }
}

const pts = [];
for (let i = 0; i < 10; i++) {
  const angle = (Math.PI * 2 * i) / 10 - Math.PI / 2;
  const rad = i % 2 === 0 ? r : r * 0.38;
  pts.push({ x: cx + rad * Math.cos(angle), y: cy + rad * Math.sin(angle) });
}
for (let i = 0; i < 10; i += 2) {
  fillTriangle(pts[0].x, pts[0].y, pts[i].x, pts[i].y, pts[(i + 1) % 10].x, pts[(i + 1) % 10].y);
}

const headerSize = 54;
const pixelDataSize = size * size * 4;
const fileSize = headerSize + pixelDataSize;
const bmp = Buffer.alloc(fileSize);
bmp.writeUInt16LE(0x4D42, 0);
bmp.writeUInt32LE(fileSize, 2);
bmp.writeUInt32LE(0, 6);
bmp.writeUInt32LE(54, 10);
bmp.writeUInt32LE(40, 14);
bmp.writeInt32LE(size, 18);
bmp.writeInt32LE(size, 22);
bmp.writeUInt16LE(1, 26);
bmp.writeUInt16LE(32, 28);
bmp.writeUInt32LE(0, 30);
bmp.writeUInt32LE(pixelDataSize, 34);

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const srcIdx = (y * size + x) * 4;
    const dstIdx = 54 + ((size - 1 - y) * size + x) * 4;
    bmp[dstIdx] = canvas[srcIdx + 2];
    bmp[dstIdx + 1] = canvas[srcIdx + 1];
    bmp[dstIdx + 2] = canvas[srcIdx];
    bmp[dstIdx + 3] = canvas[srcIdx + 3];
  }
}

fs.writeFileSync('public/star.png', bmp);
console.log('Created star.png');
