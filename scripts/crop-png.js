// PNG-г хоёр хүрээний хоосон зурвасаас тайрч, агуулгад нь ойртуулна.
// Хэрэглээ: bun scripts/crop-png.js public/guide/*.png
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, deflateSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function readPNG(file) {
  const buf = readFileSync(file);
  let pos = 8;
  let ihdr = null;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      ihdr = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        interlace: data[12],
      };
    } else if (type === 'IDAT') {
      idat.push(data);
    }
    pos += 12 + len;
  }
  if (!ihdr) throw new Error(`${file}: IHDR олдсонгүй`);
  if (ihdr.bitDepth !== 8 || ihdr.interlace !== 0) {
    throw new Error(`${file}: зөвхөн 8-бит, interlace-гүй PNG дэмжинэ`);
  }
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[ihdr.colorType];
  if (!channels) throw new Error(`${file}: colorType ${ihdr.colorType} дэмэгдэхгүй`);

  const raw = inflateSync(Buffer.concat(idat));
  const stride = ihdr.width * channels;
  const out = Buffer.alloc(stride * ihdr.height);
  let rp = 0;
  for (let y = 0; y < ihdr.height; y++) {
    const filter = raw[rp++];
    const line = raw.subarray(rp, rp + stride);
    rp += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? cur[x - channels] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= channels ? prev[x - channels] : 0;
      let val = line[x];
      if (filter === 1) val += a;
      else if (filter === 2) val += b;
      else if (filter === 3) val += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        val += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = val & 0xff;
    }
  }
  return { ...ihdr, channels, stride, pixels: out };
}

function rowIsFlat(img, y) {
  const { stride, channels, pixels } = img;
  const base = y * stride;
  const r0 = pixels[base];
  const g0 = pixels[base + 1];
  const b0 = pixels[base + 2];
  let flat = true;
  let nearWhite = r0 > 245 && g0 > 245 && b0 > 245;
  for (let x = 0; x < stride; x += channels) {
    const r = pixels[base + x];
    const g = pixels[base + x + 1];
    const b = pixels[base + x + 2];
    if (r < 245 || g < 245 || b < 245) nearWhite = false;
    if (Math.abs(r - r0) > 8 || Math.abs(g - g0) > 8 || Math.abs(b - b0) > 8) flat = false;
    if (!flat && !nearWhite) return false;
  }
  return flat || nearWhite;
}

function encodePNG(img, x0, y0, w, h) {
  const { channels, stride, pixels } = img;
  const outStride = w * channels;
  const raw = Buffer.alloc((outStride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (outStride + 1)] = 0;
    pixels.copy(
      raw,
      y * (outStride + 1) + 1,
      (y0 + y) * stride + x0 * channels,
      (y0 + y) * stride + x0 * channels + outStride,
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = img.colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([len, body, crc]);
  };

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const PAD = 10;
const args = process.argv.slice(2);
const boxArg = args.find((a) => a.startsWith('--box='));
const files = args.filter((a) => !a.startsWith('--'));

for (const file of files) {
  const img = readPNG(file);
  if (boxArg) {
    const [bx, by, bw, bh] = boxArg.replace('--box=', '').split(',').map(Number);
    const x = Math.max(0, Math.min(bx, img.width - 1));
    const y = Math.max(0, Math.min(by, img.height - 1));
    const w = Math.min(bw, img.width - x);
    const h = Math.min(bh, img.height - y);
    writeFileSync(file, encodePNG(img, x, y, w, h));
    console.log(`${file}: ${img.width}x${img.height} → ${w}x${h}`);
    continue;
  }
  let top = 0;
  let bottom = img.height - 1;
  while (top < bottom && rowIsFlat(img, top)) top++;
  while (bottom > top && rowIsFlat(img, bottom)) bottom--;
  top = Math.max(0, top - PAD);
  bottom = Math.min(img.height - 1, bottom + PAD);
  const h = bottom - top + 1;
  if (h >= img.height) {
    console.log(`${file}: бүтэн (${img.width}x${img.height})`);
    continue;
  }
  writeFileSync(file, encodePNG(img, 0, top, img.width, h));
  console.log(`${file}: ${img.width}x${img.height} → ${img.width}x${h}`);
}
